import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { Song } from "@/lib/api-schemas/band";
import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { bandIdFor, safeFileName, signedUploadUrl } from "@/lib/band.server";
import { SONG_COLUMNS, toSongs } from "@/lib/songs.server";

const AUDIO = /\.(mp3|wav)$/i;

export const Route = createFileRoute("/api/public/songs")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listSongs",
        output: z.object({ songs: z.array(Song) }),
        handler: async ({ supabase, userId }) => {
          const bandId = await bandIdFor(supabase, userId);
          const { data, error } = await supabase
            .from("songs")
            .select(SONG_COLUMNS)
            .eq("band_id", bandId)
            .order("created_at", { ascending: false })
            .order("id")
            .limit(500);
          if (error) throw error;
          return { songs: await toSongs(supabase, data) };
        },
      }),
      apiPost({
        name: "createSong",
        input: z.object({
          title: z.string().trim().min(1).max(120),
          fileName: z.string().min(1).max(200),
          mime: z.string().max(100),
        }),
        output: z.object({ song: Song, uploadUrl: z.string() }),
        handler: async ({ input, supabase, userId }) => {
          if (!AUDIO.test(input.fileName)) throw apiError(400, "Songs must be MP3 or WAV files");
          const bandId = await bandIdFor(supabase, userId);
          const id = crypto.randomUUID();
          const path = `${bandId}/songs/${id}/${safeFileName(input.fileName)}`;
          const uploadUrl = await signedUploadUrl(supabase, path);
          const { data, error } = await supabase
            .from("songs")
            .insert({
              id,
              band_id: bandId,
              title: input.title,
              file_path: path,
              mime: input.mime || (/\.wav$/i.test(input.fileName) ? "audio/wav" : "audio/mpeg"),
              uploaded_by: userId,
            })
            .select(SONG_COLUMNS)
            .single();
          if (error) throw error;
          const [song] = await toSongs(supabase, [data]);
          if (!song) throw apiError(500, "Song was not saved");
          return { song, uploadUrl };
        },
      }),
    ),
  },
});
