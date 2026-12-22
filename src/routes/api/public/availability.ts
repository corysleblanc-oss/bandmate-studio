import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { Day } from "@/lib/api-schemas/band";
import { apiHandlers, apiPut } from "@/lib/api-route";
import { bandIdFor } from "@/lib/band.server";

export const Route = createFileRoute("/api/public/availability")({
  server: {
    handlers: apiHandlers(
      apiPut({
        name: "setAvailability",
        // "clear" removes the caller's answer for the day.
        input: z.object({ day: Day, status: z.enum(["free", "busy", "clear"]) }),
        output: z.object({ ok: z.boolean() }),
        handler: async ({ input, supabase, userId }) => {
          const bandId = await bandIdFor(supabase, userId);
          if (input.status === "clear") {
            const { error } = await supabase
              .from("availability")
              .delete()
              .eq("band_id", bandId)
              .eq("user_id", userId)
              .eq("day", input.day);
            if (error) throw error;
          } else {
            const { error } = await supabase.from("availability").upsert(
              {
                band_id: bandId,
                user_id: userId,
                day: input.day,
                status: input.status,
                updated_at: new Date().toISOString(),
              },
              { onConflict: "band_id,day,user_id" },
            );
            if (error) throw error;
          }
          return { ok: true };
        },
      }),
    ),
  },
});
