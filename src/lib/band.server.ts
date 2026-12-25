import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

import { apiError } from "./api-route";

export const BUCKET = "band-files";
const SIGNED_URL_SECONDS = 60 * 60 * 6;

// The band the caller has open: a person can be in several, and works in the one they opened last.
export async function bandIdFor(supabase: SupabaseClient<Database>, userId: string): Promise<string> {
  const { data, error } = await supabase
    .from("band_members")
    .select("band_id")
    .eq("user_id", userId)
    .order("selected_at", { ascending: false })
    .order("joined_at", { ascending: false })
    .limit(1);
  if (error) throw error;
  const row = data[0];
  if (!row) throw apiError(404, "You are not in a band yet");
  return row.band_id;
}

// Where a song's click track is kept; the upload link and the saved song must name the same file.
export function clickPath(bandId: string, songId: string): string {
  return `${bandId}/songs/${songId}/click.wav`;
}

// Short-lived links to private files, keyed by storage path.
export async function signedUrls(
  supabase: SupabaseClient<Database>,
  paths: (string | null)[],
): Promise<Map<string, string>> {
  const wanted = [...new Set(paths.filter((p): p is string => Boolean(p)))];
  const out = new Map<string, string>();
  if (wanted.length === 0) return out;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(wanted, SIGNED_URL_SECONDS);
  if (error) throw error;
  for (const entry of data) {
    if (entry.path && entry.signedUrl) out.set(entry.path, entry.signedUrl);
  }
  return out;
}

export async function signedUploadUrl(supabase: SupabaseClient<Database>, path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(path, { upsert: true });
  if (error) throw error;
  return data.signedUrl;
}

export function safeFileName(name: string): string {
  const cleaned = name.replace(/[^A-Za-z0-9._-]+/g, "_").slice(-80);
  return cleaned || "file";
}
