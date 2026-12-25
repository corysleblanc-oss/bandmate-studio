import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod/v4";

import type { Database } from "@/integrations/supabase/types";

import { KeyChange, TempoPoint } from "./api-schemas/band";
import { signedUrls } from "./band.server";

export const SONG_COLUMNS =
  "id, title, mime, created_at, duration_seconds, song_key, key_changes, bpm, tempo_map, analyzed_at, file_path, click_path, time_signature, tuning, capo, arrangement_notes, lyrics";

type SongRow = Pick<
  Database["public"]["Tables"]["songs"]["Row"],
  | "id"
  | "title"
  | "mime"
  | "created_at"
  | "duration_seconds"
  | "song_key"
  | "key_changes"
  | "bpm"
  | "tempo_map"
  | "analyzed_at"
  | "file_path"
  | "click_path"
  | "time_signature"
  | "tuning"
  | "capo"
  | "arrangement_notes"
  | "lyrics"
>;

export async function toSongs(supabase: SupabaseClient<Database>, rows: SongRow[]) {
  const urls = await signedUrls(
    supabase,
    rows.flatMap((r) => [r.file_path, r.click_path]),
  );
  return rows.map((r) => {
    const keyChanges = z.array(KeyChange).safeParse(r.key_changes);
    const tempoMap = z.array(TempoPoint).safeParse(r.tempo_map);
    return {
      id: r.id,
      title: r.title,
      mime: r.mime,
      createdAt: new Date(r.created_at).toISOString(),
      durationSeconds: r.duration_seconds,
      key: r.song_key,
      keyChanges: keyChanges.success ? keyChanges.data : [],
      bpm: r.bpm,
      tempoMap: tempoMap.success ? tempoMap.data : [],
      analyzed: r.analyzed_at !== null,
      url: urls.get(r.file_path) ?? null,
      clickUrl: r.click_path ? (urls.get(r.click_path) ?? null) : null,
      timeSignature: r.time_signature,
      tuning: r.tuning,
      capo: r.capo,
      notes: r.arrangement_notes,
      lyrics: r.lyrics,
    };
  });
}
