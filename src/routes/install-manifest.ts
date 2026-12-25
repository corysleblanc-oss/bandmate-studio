import { createFileRoute } from "@tanstack/react-router";

import { inviteCode } from "@/lib/invite-link";

import manifest from "../../public/manifest.webmanifest?raw";

// The install manifest for a join link: the same as public/manifest.webmanifest, but the Home Screen icon
// opens with the band's invite code so the join screen is already filled in.
export const Route = createFileRoute("/install-manifest")({
  server: {
    handlers: {
      GET: ({ request }) => {
        const code = inviteCode(new URL(request.url).searchParams.get("join"));
        const body = { ...(JSON.parse(manifest) as Record<string, unknown>), ...(code ? { start_url: `/?join=${code}` } : {}) };
        return new Response(JSON.stringify(body), {
          headers: { "content-type": "application/manifest+json", "cache-control": "no-cache" },
        });
      },
    },
  },
});
