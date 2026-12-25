import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/band/switch")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "switchBand",
        summary: "Opens another band the caller already belongs to.",
        input: z.object({ bandId: z.uuid() }),
        output: z.object({ bandId: z.uuid() }),
        handler: async ({ input, supabase, userId }) => {
          const { data, error } = await supabase
            .from("band_members")
            .update({ selected_at: new Date().toISOString() })
            .eq("band_id", input.bandId)
            .eq("user_id", userId)
            .select("band_id");
          if (error) throw error;
          if (data.length === 0) throw apiError(404, "You are not in that band");
          return { bandId: input.bandId };
        },
      }),
    ),
  },
});
