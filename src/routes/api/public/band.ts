import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";

const Band = z.object({ id: z.uuid(), name: z.string(), inviteCode: z.string() });
const Member = z.object({ userId: z.uuid(), displayName: z.string(), isMe: z.boolean() });

export const Route = createFileRoute("/api/public/band")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getBand",
        // `band` is the one open now; `bands` is every band the caller belongs to.
        output: z.object({ band: Band.nullable(), bands: z.array(Band), members: z.array(Member), myUserId: z.uuid() }),
        handler: async ({ supabase, userId }) => {
          const mine = await supabase
            .from("band_members")
            .select("band_id")
            .eq("user_id", userId)
            .order("selected_at", { ascending: false })
            .order("joined_at", { ascending: false });
          if (mine.error) throw mine.error;
          const bandId = mine.data[0]?.band_id;
          if (!bandId) return { band: null, bands: [], members: [], myUserId: userId };
          const all = await supabase
            .from("bands")
            .select("id, name, invite_code")
            .in("id", mine.data.map((m) => m.band_id))
            .order("name")
            .order("id");
          if (all.error) throw all.error;
          const bands = all.data.map((b) => ({ id: b.id, name: b.name, inviteCode: b.invite_code }));
          const band = bands.find((b) => b.id === bandId);
          if (!band) throw apiError(404, "Band not found");
          const members = await supabase
            .from("band_members")
            .select("user_id, display_name, joined_at")
            .eq("band_id", bandId)
            .order("joined_at", { ascending: true });
          if (members.error) throw members.error;
          return {
            band,
            bands,
            members: members.data.map((m) => ({
              userId: m.user_id,
              displayName: m.display_name,
              isMe: m.user_id === userId,
            })),
            myUserId: userId,
          };
        },
      }),
      apiPost({
        name: "createBand",
        input: z.object({ name: z.string().trim().min(1).max(60), displayName: z.string().trim().min(1).max(40) }),
        output: z.object({ bandId: z.uuid() }),
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase.rpc("create_band", {
            band_name: input.name,
            member_name: input.displayName,
          });
          if (error) throw error;
          return { bandId: data };
        },
      }),
    ),
  },
});
