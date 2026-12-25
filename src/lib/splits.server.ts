import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

import { BUCKET, signedUrls } from "./band.server";

/** The tracks a split song comes back as, in the order the mixer shows them. */
export const STEMS = ["vocals", "bass", "drums", "guitar", "other"] as const;
export const MAX_SPLIT_SECONDS = 600;
// A split that has said nothing for this long is taken as lost.
const LOST_AFTER_MS = 30 * 60 * 1000;

export const stemFolder = (bandId: string, songId: string, jobId: string) => `${bandId}/songs/${songId}/stems/${jobId}`;
export const stemPath = (bandId: string, songId: string, jobId: string, stem: string) =>
  `${stemFolder(bandId, songId, jobId)}/${stem}.mp3`;

/** Where the splitter runs and the phrase it shares with BandBase, or null until both are set. */
export function splitterConfig(): { url: string; secret: string } | null {
  const url = process.env["MODAL_SPLIT_URL"]?.trim();
  const secret = process.env["BANDBASE_SPLIT_SECRET"]?.trim();
  return url && secret ? { url, secret } : null;
}

const FAILURES: Record<string, string> = {
  too_long: "Songs longer than 10 minutes can't be split.",
  download_failed: "The splitter couldn't open this song's file.",
  upload_failed: "The tracks were made but couldn't be saved. Try again.",
  unreachable: "The splitter didn't answer. Try again in a minute.",
  lost: "The split took too long and was stopped. Try again.",
};
const failureText = (code: string | null) => FAILURES[code ?? ""] ?? "The split didn't work this time. Try again.";

const REFUSALS: Record<string, { status: number; message: string }> = {
  not_found: { status: 404, message: "Song not found" },
  already_split: { status: 409, message: "This song is already split into tracks." },
  in_progress: { status: 409, message: "This song is being split right now." },
  too_long: { status: 400, message: "Songs longer than 10 minutes can't be split." },
  band_limit: { status: 429, message: "Your band has used all of this month's splits. They come back on the 1st." },
  app_limit: { status: 429, message: "BandBase has reached this month's splitting limit. It resets on the 1st." },
};
export const refusal = (reason: string) => REFUSALS[reason] ?? { status: 400, message: "This song can't be split right now." };

/** Where a song's split stands, its tracks once ready, and how many splits the band has left this month. */
export async function splitState(supabase: SupabaseClient<Database>, songId: string) {
  const { data: song, error } = await supabase
    .from("songs")
    .select("id, band_id, duration_seconds, stem_status, stem_error, stem_job_id")
    .eq("id", songId)
    .single();
  if (error) throw error;

  let status = song.stem_status;
  let failure = song.stem_error;
  if ((status === "queued" || status === "splitting") && song.stem_job_id) {
    const job = await supabase.from("song_splits").select("status, created_at").eq("id", song.stem_job_id).maybeSingle();
    if (job.error) throw job.error;
    const lost = !job.data || job.data.status !== "running" || Date.now() - new Date(job.data.created_at).getTime() > LOST_AFTER_MS;
    if (lost) {
      status = "failed";
      failure = "lost";
    }
  }

  const allowance = await supabase.rpc("split_allowance", { _band: song.band_id });
  if (allowance.error) throw allowance.error;
  const used = allowance.data[0] ?? { band_used: 0, band_limit: 15, all_used: 0, all_limit: 100 };
  const splitsLeft = Math.max(0, used.band_limit - used.band_used);

  let blocked: string | null = null;
  if (!splitterConfig()) blocked = "Track splitting isn't switched on for BandBase yet.";
  else if ((song.duration_seconds ?? 0) > MAX_SPLIT_SECONDS) blocked = refusal("too_long").message;
  else if (splitsLeft === 0) blocked = refusal("band_limit").message;
  else if (used.all_used >= used.all_limit) blocked = refusal("app_limit").message;

  let tracks: { name: string; url: string | null }[] = [];
  if (status === "ready" && song.stem_job_id) {
    const jobId = song.stem_job_id;
    const urls = await signedUrls(
      supabase,
      STEMS.map((stem) => stemPath(song.band_id, song.id, jobId, stem)),
    );
    tracks = STEMS.map((stem) => ({ name: stem, url: urls.get(stemPath(song.band_id, song.id, jobId, stem)) ?? null }));
  }

  return {
    status,
    message: status === "failed" ? failureText(failure) : null,
    tracks,
    splitsLeft,
    splitsLimit: used.band_limit,
    blocked: status === "none" || status === "failed" ? blocked : null,
  };
}

/**
 * Records what the splitter reports for one split. Runs with the service role, so call it only after the
 * caller is verified: the splitter's signature, or a signed-in member whose start just failed.
 */
export async function recordSplit(
  admin: SupabaseClient<Database>,
  jobId: string,
  outcome: { status: "splitting" } | { status: "ready" } | { status: "failed"; error: string },
): Promise<void> {
  const job = await admin.from("song_splits").select("id, band_id, song_id, status").eq("id", jobId).maybeSingle();
  if (job.error) throw job.error;
  // A split that already ended, or was replaced by a retry, keeps its ending.
  if (!job.data || job.data.status !== "running") return;
  const { band_id: bandId, song_id: songId } = job.data;

  if (outcome.status === "splitting") {
    if (!songId) return;
    const { error } = await admin
      .from("songs")
      .update({ stem_status: "splitting" })
      .eq("id", songId)
      .eq("stem_job_id", jobId)
      .eq("stem_status", "queued");
    if (error) throw error;
    return;
  }

  let result = outcome;
  if (result.status === "ready" && songId) {
    const files = await admin.storage.from(BUCKET).list(stemFolder(bandId, songId, jobId), { limit: 20 });
    const saved = new Set((files.data ?? []).map((file) => file.name));
    if (files.error || !STEMS.every((stem) => saved.has(`${stem}.mp3`))) result = { status: "failed", error: "upload_failed" };
  }
  const ready = result.status === "ready";
  const ended = await admin
    .from("song_splits")
    .update({ status: ready ? "done" : "failed", finished_at: new Date().toISOString() })
    .eq("id", jobId)
    .eq("status", "running");
  if (ended.error) throw ended.error;
  if (!songId) return;
  const { error } = await admin
    .from("songs")
    .update({
      stem_status: ready ? "ready" : "failed",
      stem_error: result.status === "failed" ? result.error.slice(0, 40) : null,
      stems_ready_at: ready ? new Date().toISOString() : null,
    })
    .eq("id", songId)
    .eq("stem_job_id", jobId);
  if (error) throw error;
}

/** The hex HMAC-SHA256 of a message under the shared phrase; the splitter signs its reports the same way. */
export async function sign(secret: string, message: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(message)));
  return [...digest].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
