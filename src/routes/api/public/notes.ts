import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { Day, Timestamp } from "@/lib/api-schemas/band";
import { apiHandlers, apiPost } from "@/lib/api-route";
import { bandIdFor } from "@/lib/band.server";

export const Route = createFileRoute("/api/public/notes")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "addDayNote",
        input: z.object({ day: Day, body: z.string().trim().min(1).max(2000) }),
        output: z.object({ id: z.uuid(), day: Day, userId: z.uuid(), body: z.string(), createdAt: Timestamp }),
        handler: async ({ input, supabase, userId }) => {
          const bandId = await bandIdFor(supabase, userId);
          const { data, error } = await supabase
            .from("day_notes")
            .insert({ band_id: bandId, day: input.day, body: input.body, user_id: userId })
            .select("id, day, user_id, body, created_at")
            .single();
          if (error) throw error;
          return {
            id: data.id,
            day: data.day,
            userId: data.user_id,
            body: data.body,
            createdAt: new Date(data.created_at).toISOString(),
          };
        },
      }),
    ),
  },
});
