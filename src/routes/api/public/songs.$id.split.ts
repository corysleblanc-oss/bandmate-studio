import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { SongSplit } from "@/lib/api-schemas/band";
import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { signedUploadUrl, signedUrls } from "@/lib/band.server";
import { MAX_SPLIT_SECONDS, recordSplit, refusal, splitState, splitterConfig, stemPath, STEMS } from "@/lib/splits.server";

const Started = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), job_id: z.uuid(), band_id: z.uuid(), file_path: z.string() }),
  z.object({ ok: z.literal(false), reason: z.string() }),
]);

export const Route = createFileRoute("/api/public/songs/$id/split")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getSongSplit",
        summary: "Where a song's split into separate tracks stands, and how many splits the band has left this month.",
        input: z.object({ id: z.uuid() }),
        output: SongSplit,
        handler: async ({ input, supabase }) => splitState(supabase, input.id),
      }),
      apiPost({
        name: "startSongSplit",
        summary: "Sends a song to the splitter. The tracks arrive a few minutes later; read them with getSongSplit.",
        input: z.object({ id: z.uuid() }),
        output: SongSplit,
        handler: async ({ input, supabase, request }) => {
          const splitter = splitterConfig();
          if (!splitter) throw apiError(503, "Track splitting isn't switched on for BandBase yet.");
          // The database decides: band membership, one split per song, and the monthly limits.
          const started = await supabase.rpc("start_song_split", { _song: input.id });
          if (started.error) throw started.error;
          const job = Started.parse(started.data);
          if (!job.ok) {
            const { status, message } = refusal(job.reason);
            throw apiError(status, message);
          }
          try {
            const source = (await signedUrls(supabase, [job.file_path])).get(job.file_path);
            if (!source) throw new Error("song file has no link");
            const uploads: Record<string, string> = {};
            for (const stem of STEMS) {
              uploads[stem] = await signedUploadUrl(supabase, stemPath(job.band_id, input.id, job.job_id, stem));
            }
            const response = await fetch(splitter.url, {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({
                secret: splitter.secret,
                jobId: job.job_id,
                sourceUrl: source,
                uploads,
                callbackUrl: `${new URL(request.url).origin}/api/public/splits/callback`,
                maxSeconds: MAX_SPLIT_SECONDS,
              }),
              signal: AbortSignal.timeout(25_000),
            });
            if (!response.ok) throw new Error(`splitter answered ${response.status}`);
          } catch (error) {
            console.error("[api] startSongSplit: the splitter was not reached", error);
            // The caller is a verified member whose own start just failed; a failed split does not count.
            const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
            await recordSplit(supabaseAdmin, job.job_id, { status: "failed", error: "unreachable" });
          }
          return splitState(supabase, input.id);
        },
      }),
    ),
  },
});
