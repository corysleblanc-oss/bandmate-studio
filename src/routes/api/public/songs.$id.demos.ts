import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { SongDemo } from "@/lib/api-schemas/band";
import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { safeFileName, signedUploadUrl, signedUrls } from "@/lib/band.server";

const AUDIO = /\.(mp3|wav|m4a|aac)$/i;
const COLUMNS = "id, title, mime, file_path, created_at, created_by";

export const Route = createFileRoute("/api/public/songs/$id/demos")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listSongDemos",
        input: z.object({ id: z.uuid() }),
        output: z.object({ demos: z.array(SongDemo) }),
        handler: async ({ input, supabase }) => {
          const song = await supabase.from("songs").select("band_id").eq("id", input.id).single();
          if (song.error) throw song.error;
          const [demos, members] = await Promise.all([
            supabase
              .from("song_demos")
              .select(COLUMNS)
              .eq("song_id", input.id)
              .order("created_at", { ascending: false })
              .order("id")
              .limit(100),
            supabase.from("band_members").select("user_id, display_name").eq("band_id", song.data.band_id),
          ]);
          if (demos.error) throw demos.error;
          if (members.error) throw members.error;
          const names = new Map(members.data.map((m) => [m.user_id, m.display_name]));
          const urls = await signedUrls(
            supabase,
            demos.data.map((d) => d.file_path),
          );
          return {
            demos: demos.data.map((d) => ({
              id: d.id,
              title: d.title,
              mime: d.mime,
              url: urls.get(d.file_path) ?? null,
              createdAt: new Date(d.created_at).toISOString(),
              addedBy: names.get(d.created_by) ?? "Former member",
            })),
          };
        },
      }),
      apiPost({
        name: "createSongDemo",
        input: z.object({
          id: z.uuid(),
          title: z.string().trim().min(1).max(120),
          fileName: z.string().min(1).max(200),
          mime: z.string().max(100),
        }),
        output: z.object({ demoId: z.uuid(), uploadUrl: z.string() }),
        handler: async ({ input, supabase, userId }) => {
          if (!AUDIO.test(input.fileName)) throw apiError(400, "Demos must be MP3, WAV or M4A files");
          const song = await supabase.from("songs").select("band_id").eq("id", input.id).single();
          if (song.error) throw song.error;
          const demoId = crypto.randomUUID();
          const path = `${song.data.band_id}/songs/${input.id}/demos/${demoId}/${safeFileName(input.fileName)}`;
          const uploadUrl = await signedUploadUrl(supabase, path);
          const { error } = await supabase.from("song_demos").insert({
            id: demoId,
            song_id: input.id,
            band_id: song.data.band_id,
            title: input.title,
            file_path: path,
            mime: input.mime || "audio/mpeg",
            created_by: userId,
          });
          if (error) throw error;
          return { demoId, uploadUrl };
        },
      }),
    ),
  },
});
