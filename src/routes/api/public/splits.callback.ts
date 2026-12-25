import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { recordSplit, sameText, sign, splitterConfig } from "@/lib/splits.server";

// The splitter reports here when a split starts, finishes or fails. Not called by the phone app.
const Report = z.object({
  jobId: z.uuid(),
  status: z.enum(["splitting", "ready", "failed"]),
  error: z.string().max(40).optional(),
});

export const Route = createFileRoute("/api/public/splits/callback")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const splitter = splitterConfig();
        if (!splitter) return new Response("Not set up", { status: 503 });
        // The signature covers the raw body, so it is checked before anything is parsed.
        const body = await request.text();
        const signature = request.headers.get("x-bandbase-signature") ?? "";
        if (!sameText(signature, await sign(splitter.secret, body))) return new Response("Invalid signature", { status: 401 });
        let json: unknown;
        try {
          json = JSON.parse(body);
        } catch {
          return new Response("Invalid report", { status: 400 });
        }
        const report = Report.safeParse(json);
        if (!report.success) return new Response("Invalid report", { status: 400 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { jobId, status, error } = report.data;
        await recordSplit(supabaseAdmin, jobId, status === "failed" ? { status, error: error ?? "split_failed" } : { status });
        return Response.json({ ok: true });
      },
    },
  },
});
