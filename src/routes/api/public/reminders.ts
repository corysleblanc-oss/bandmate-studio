import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { Day } from "@/lib/api-schemas/band";
import { apiGet, apiHandlers, apiPut } from "@/lib/api-route";
import { bandIdFor } from "@/lib/band.server";
import { lineUpReminders } from "@/lib/push-reminders.server";

// Which reminders one member wants on their own phone.
const Settings = z.object({
  practices: z.boolean(),
  shows: z.boolean(),
  dayBefore: z.boolean(),
  sameDay: z.boolean(),
  // When each reminder arrives: minutes after midnight in the phone's own time.
  dayBeforeMinutes: z.number().int().min(0).max(1439),
  sameDayMinutes: z.number().int().min(0).max(1439),
});

const COLUMNS = "remind_practices, remind_shows, remind_day_before, remind_same_day, remind_day_before_minutes, remind_same_day_minutes";
const toSettings = (row: {
  remind_practices: boolean;
  remind_shows: boolean;
  remind_day_before: boolean;
  remind_same_day: boolean;
  remind_day_before_minutes: number;
  remind_same_day_minutes: number;
}) => ({
  practices: row.remind_practices,
  shows: row.remind_shows,
  dayBefore: row.remind_day_before,
  sameDay: row.remind_same_day,
  dayBeforeMinutes: row.remind_day_before_minutes,
  sameDayMinutes: row.remind_same_day_minutes,
});

export const Route = createFileRoute("/api/public/reminders")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getReminders",
        // from is today on the caller's phone; the server does not know its time zone.
        input: z.object({ from: Day }),
        output: z.object({
          settings: Settings,
          // The band's next practices and shows, soonest first. kind is practice or show.
          events: z.array(z.object({ id: z.uuid(), day: Day, kind: z.string(), title: z.string() })),
        }),
        handler: async ({ input, supabase, userId }) => {
          const bandId = await bandIdFor(supabase, userId);
          const [mine, events] = await Promise.all([
            supabase.from("band_members").select(COLUMNS).eq("band_id", bandId).eq("user_id", userId).single(),
            supabase
              .from("band_events")
              .select("id, day, kind, title")
              .eq("band_id", bandId)
              .gte("day", input.from)
              .order("day")
              .order("id")
              .limit(60),
          ]);
          if (mine.error) throw mine.error;
          if (events.error) throw events.error;
          return { settings: toSettings(mine.data), events: events.data };
        },
      }),
      apiPut({
        name: "setReminderSettings",
        input: Settings.partial(),
        output: Settings,
        handler: async ({ input, supabase, userId }) => {
          const bandId = await bandIdFor(supabase, userId);
          const patch: {
            remind_practices?: boolean;
            remind_shows?: boolean;
            remind_day_before?: boolean;
            remind_same_day?: boolean;
            remind_day_before_minutes?: number;
            remind_same_day_minutes?: number;
          } = {};
          if (input.practices !== undefined) patch.remind_practices = input.practices;
          if (input.shows !== undefined) patch.remind_shows = input.shows;
          if (input.dayBefore !== undefined) patch.remind_day_before = input.dayBefore;
          if (input.sameDay !== undefined) patch.remind_same_day = input.sameDay;
          if (input.dayBeforeMinutes !== undefined) patch.remind_day_before_minutes = input.dayBeforeMinutes;
          if (input.sameDayMinutes !== undefined) patch.remind_same_day_minutes = input.sameDayMinutes;
          const query =
            Object.keys(patch).length > 0
              ? supabase.from("band_members").update(patch).eq("band_id", bandId).eq("user_id", userId).select(COLUMNS).single()
              : supabase.from("band_members").select(COLUMNS).eq("band_id", bandId).eq("user_id", userId).single();
          const { data, error } = await query;
          if (error) throw error;
          // New choices mean new times: line the member's reminders up again.
          if (Object.keys(patch).length > 0) await lineUpReminders({ bandId, userId });
          return toSettings(data);
        },
      }),
    ),
  },
});
