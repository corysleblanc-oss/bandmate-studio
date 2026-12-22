import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";
import { signedUploadUrl } from "@/lib/band.server";

export const Route = createFileRoute("/api/public/songs/$id/click")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "createClickUpload",
        input: z.object({ id: z.uuid() }),
        output: z.object({ uploadUrl: z.string() }),
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase.from("songs").select("band_id").eq("id", input.id).single();
          if (error) throw error;
          return { uploadUrl: await signedUploadUrl(supabase, `${data.band_id}/songs/${input.id}/click.wav`) };
        },
      }),
    ),
  },
});
