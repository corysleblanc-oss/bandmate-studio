import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { KeyChange, Song, TempoPoint, TimeSignature } from "@/lib/api-schemas/band";
import { apiDelete, apiError, apiHandlers, apiPatch, apiPut, withoutUndefined } from "@/lib/api-route";
import { BUCKET } from "@/lib/band.server";
import { SONG_COLUMNS, toSongs } from "@/lib/songs.server";
import { stemPath, STEMS } from "@/lib/splits.server";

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
      apiPut({
        name: "saveSongDetails",
        summary: "What the band writes on a song card. A field left out keeps its value; null clears it.",
        input: z.object({
          id: z.uuid(),
          title: z.string().trim().min(1).max(120).optional(),
          timeSignature: TimeSignature.nullable().optional(),
          tuning: z.string().trim().max(60).nullable().optional(),
          capo: z.number().int().min(0).max(12).nullable().optional(),
          notes: z.string().max(5000).nullable().optional(),
          lyrics: z.string().max(20000).nullable().optional(),
        }),
        output: Song,
        handler: async ({ input, supabase }) => {
          const blank = (text: string | null | undefined) => (text === undefined ? undefined : text?.trim() ? text : null);
          const patch = withoutUndefined({
            title: input.title,
            time_signature: input.timeSignature,
            tuning: blank(input.tuning),
            // No capo is stored as nothing rather than fret 0.
            capo: input.capo === 0 ? null : input.capo,
            arrangement_notes: blank(input.notes),
            lyrics: blank(input.lyrics),
          });
          const query =
            Object.keys(patch).length > 0
              ? supabase.from("songs").update(patch).eq("id", input.id).select(SONG_COLUMNS).single()
              : supabase.from("songs").select(SONG_COLUMNS).eq("id", input.id).single();
          const { data, error } = await query;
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
          const current = await supabase
            .from("songs")
            .select("band_id, file_path, click_path, stem_job_id")
            .eq("id", input.id)
            .single();
          if (current.error) throw current.error;
          const demos = await supabase.from("song_demos").select("file_path").eq("song_id", input.id).limit(1000);
          if (demos.error) throw demos.error;
          const { band_id: bandId, stem_job_id: jobId } = current.data;
          const stems = jobId ? STEMS.map((stem) => stemPath(bandId, input.id, jobId, stem)) : [];
          const paths = [current.data.file_path, current.data.click_path, ...demos.data.map((d) => d.file_path), ...stems].filter(
            (p): p is string => Boolean(p),
          );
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
