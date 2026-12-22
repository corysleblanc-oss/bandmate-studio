import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";
import { bandIdFor } from "@/lib/band.server";

export const Route = createFileRoute("/api/public/band/leave")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "leaveBand",
        output: z.object({ ok: z.boolean() }),
        handler: async ({ supabase, userId }) => {
          const bandId = await bandIdFor(supabase, userId);
          const cleared = await supabase.from("availability").delete().eq("band_id", bandId).eq("user_id", userId);
          if (cleared.error) throw cleared.error;
          const left = await supabase.from("band_members").delete().eq("band_id", bandId).eq("user_id", userId);
          if (left.error) throw left.error;
          return { ok: true };
        },
      }),
    ),
  },
});
