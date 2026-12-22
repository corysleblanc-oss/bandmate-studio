import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { KeyChange, Song, TempoPoint } from "@/lib/api-schemas/band";
import { apiDelete, apiError, apiHandlers, apiPatch } from "@/lib/api-route";
import { BUCKET } from "@/lib/band.server";
import { SONG_COLUMNS, toSongs } from "@/lib/songs.server";

export const Route = createFileRoute("/api/public/songs/$id")({
  server: {
    handlers: apiHandlers(
      apiPatch({
        name: "saveSongAnalysis",
        input: z.object({
          id: z.uuid(),
          durationSeconds: z.number().positive(),
          key: z.string().max(20),
          keyChanges: z.array(KeyChange).max(200),
          // 0 when the song has no steady beat.
          bpm: z.number().min(0),
          tempoMap: z.array(TempoPoint).max(500),
          hasClick: z.boolean(),
        }),
        output: Song,
        handler: async ({ input, supabase }) => {
          const current = await supabase.from("songs").select("band_id").eq("id", input.id).single();
          if (current.error) throw current.error;
          const { data, error } = await supabase
            .from("songs")
            .update({
              duration_seconds: input.durationSeconds,
              song_key: input.key,
              key_changes: input.keyChanges,
              bpm: input.bpm,
              tempo_map: input.tempoMap,
              click_path: input.hasClick ? `${current.data.band_id}/songs/${input.id}/click.wav` : null,
              analyzed_at: new Date().toISOString(),
            })
            .eq("id", input.id)
            .select(SONG_COLUMNS)
            .single();
          if (error) throw error;
          const [song] = await toSongs(supabase, [data]);
          if (!song) throw apiError(500, "Song was not saved");
          return song;
        },
      }),
      apiDelete({
        name: "deleteSong",
        input: z.object({ id: z.uuid() }),
        output: z.object({ ok: z.boolean() }),
        handler: async ({ input, supabase }) => {
          const current = await supabase.from("songs").select("file_path, click_path").eq("id", input.id).single();
          if (current.error) throw current.error;
          const paths = [current.data.file_path, current.data.click_path].filter((p): p is string => Boolean(p));
          const removed = await supabase.storage.from(BUCKET).remove(paths);
          if (removed.error) console.warn("[api] deleteSong: files not removed", removed.error);
          const { error } = await supabase.from("songs").delete().eq("id", input.id);
          if (error) throw error;
          return { ok: true };
        },
      }),
    ),
  },
});
