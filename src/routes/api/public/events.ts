import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { Day } from "@/lib/api-schemas/band";
import { apiHandlers, apiPost } from "@/lib/api-route";
import { bandIdFor } from "@/lib/band.server";
import { lineUpReminders } from "@/lib/push-reminders.server";

export const Route = createFileRoute("/api/public/events")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "addEvent",
        input: z.object({
          day: Day,
          kind: z.enum(["practice", "show"]),
          title: z.string().trim().min(1).max(120),
          startTime: z.string().trim().max(20).optional(),
        }),
        output: z.object({
          id: z.uuid(),
          day: Day,
          kind: z.string(),
          title: z.string(),
          startTime: z.string().nullable(),
        }),
        handler: async ({ input, supabase, userId }) => {
          const bandId = await bandIdFor(supabase, userId);
          const { data, error } = await supabase
            .from("band_events")
            .insert({
              band_id: bandId,
              day: input.day,
              kind: input.kind,
              title: input.title,
              start_time: input.startTime ? input.startTime : null,
              created_by: userId,
            })
            .select("id, day, kind, title, start_time")
            .single();
          if (error) throw error;
          // Members on the Home Screen version get their reminders from the backend.
          await lineUpReminders({ bandId, eventId: data.id });
          return { id: data.id, day: data.day, kind: data.kind, title: data.title, startTime: data.start_time };
        },
      }),
    ),
  },
});
