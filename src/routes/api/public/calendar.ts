import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { Day, Timestamp } from "@/lib/api-schemas/band";
import { apiGet, apiHandlers } from "@/lib/api-route";
import { bandIdFor } from "@/lib/band.server";

export const Route = createFileRoute("/api/public/calendar")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getCalendar",
        input: z.object({ from: Day, to: Day }),
        output: z.object({
          // status is free or busy.
          availability: z.array(z.object({ day: Day, userId: z.uuid(), status: z.string() })),
          notes: z.array(
            z.object({ id: z.uuid(), day: Day, userId: z.uuid(), body: z.string(), createdAt: Timestamp }),
          ),
          // kind is practice or show.
          events: z.array(
            z.object({ id: z.uuid(), day: Day, kind: z.string(), title: z.string(), startTime: z.string().nullable() }),
          ),
        }),
        handler: async ({ input, supabase, userId }) => {
          const bandId = await bandIdFor(supabase, userId);
          const [availability, notes, events] = await Promise.all([
            supabase
              .from("availability")
              .select("day, user_id, status")
              .eq("band_id", bandId)
              .gte("day", input.from)
              .lte("day", input.to)
              .order("day")
              .order("user_id")
              .limit(1000),
            supabase
              .from("day_notes")
              .select("id, day, user_id, body, created_at")
              .eq("band_id", bandId)
              .gte("day", input.from)
              .lte("day", input.to)
              .order("created_at")
              .order("id")
              .limit(1000),
            supabase
              .from("band_events")
              .select("id, day, kind, title, start_time")
              .eq("band_id", bandId)
              .gte("day", input.from)
              .lte("day", input.to)
              .order("day")
              .order("id")
              .limit(1000),
          ]);
          if (availability.error) throw availability.error;
          if (notes.error) throw notes.error;
          if (events.error) throw events.error;
          return {
            availability: availability.data.map((a) => ({ day: a.day, userId: a.user_id, status: a.status })),
            notes: notes.data.map((n) => ({
              id: n.id,
              day: n.day,
              userId: n.user_id,
              body: n.body,
              createdAt: new Date(n.created_at).toISOString(),
            })),
            events: events.data.map((e) => ({
              id: e.id,
              day: e.day,
              kind: e.kind,
              title: e.title,
              startTime: e.start_time,
            })),
          };
        },
      }),
    ),
  },
});
