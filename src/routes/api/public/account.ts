import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiHandlers } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/account")({
  server: {
    handlers: apiHandlers(
      apiDelete({
        name: "deleteAccount",
        output: z.object({ ok: z.boolean() }),
        handler: async ({ supabase, userId }) => {
          // The caller's own rows go first, as the caller, so row-level security scopes them.
          const availability = await supabase.from("availability").delete().eq("user_id", userId);
          if (availability.error) throw availability.error;
          const notes = await supabase.from("day_notes").delete().eq("user_id", userId);
          if (notes.error) throw notes.error;
          const membership = await supabase.from("band_members").delete().eq("user_id", userId);
          if (membership.error) throw membership.error;
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
          if (error) throw error;
          return { ok: true };
        },
      }),
    ),
  },
});
