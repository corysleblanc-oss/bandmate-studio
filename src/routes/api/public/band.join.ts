import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { lineUpReminders } from "@/lib/push-reminders.server";

export const Route = createFileRoute("/api/public/band/join")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "joinBand",
        input: z.object({ code: z.string().trim().min(4).max(12), displayName: z.string().trim().min(1).max(40) }),
        output: z.object({ bandId: z.uuid() }),
        handler: async ({ input, supabase, userId }) => {
          const { data, error } = await supabase.rpc("join_band", {
            code: input.code,
            member_name: input.displayName,
          });
          if (error) throw error;
          if (!data) throw apiError(404, "No band has that invite code");
          // A member who already has reminders on gets them for the new band's dates too.
          await lineUpReminders({ bandId: data, userId });
          return { bandId: data };
        },
      }),
    ),
  },
});
