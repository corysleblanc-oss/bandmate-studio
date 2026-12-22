import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiHandlers } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/events/$id")({
  server: {
    handlers: apiHandlers(
      apiDelete({
        name: "deleteEvent",
        input: z.object({ id: z.uuid() }),
        output: z.object({ ok: z.boolean() }),
        handler: async ({ input, supabase }) => {
          const { error } = await supabase.from("band_events").delete().eq("id", input.id);
          if (error) throw error;
          return { ok: true };
        },
      }),
    ),
  },
});
