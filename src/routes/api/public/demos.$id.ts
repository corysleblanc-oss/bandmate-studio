import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiHandlers } from "@/lib/api-route";
import { BUCKET } from "@/lib/band.server";

export const Route = createFileRoute("/api/public/demos/$id")({
  server: {
    handlers: apiHandlers(
      apiDelete({
        name: "deleteSongDemo",
        input: z.object({ id: z.uuid() }),
        output: z.object({ ok: z.boolean() }),
        handler: async ({ input, supabase }) => {
          const current = await supabase.from("song_demos").select("file_path").eq("id", input.id).single();
          if (current.error) throw current.error;
          const removed = await supabase.storage.from(BUCKET).remove([current.data.file_path]);
          if (removed.error) console.warn("[api] deleteSongDemo: file not removed", removed.error);
          const { error } = await supabase.from("song_demos").delete().eq("id", input.id);
          if (error) throw error;
          return { ok: true };
        },
      }),
    ),
  },
});
