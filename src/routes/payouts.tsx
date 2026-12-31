import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { Stage } from "@/components/Stage";
import { STAGE_FONT_LINKS } from "@/lib/stage-fonts";

// Where Stripe sends a band member after its setup pages; `again` means the setup link had run out.
export const Route = createFileRoute("/payouts")({
  validateSearch: z.object({ again: z.coerce.string().optional().catch(undefined) }),
  head: () => ({
    meta: [
      { title: "Payout setup · BandBase" },
      { name: "description", content: "Back from setting up your band's tip payouts with Stripe." },
      { property: "og:title", content: "Payout setup · BandBase" },
      { property: "og:description", content: "Back from setting up your band's tip payouts with Stripe." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
    links: STAGE_FONT_LINKS,
  }),
  component: PayoutsReturn,
});

function PayoutsReturn() {
  const { again } = Route.useSearch();
  return (
    <Stage>
      <h1 className="font-display text-5xl leading-none uppercase">{again ? "That setup link ran out" : "Back from Stripe"}</h1>
      <p className="mt-4 text-lg text-stage-muted">
        {again
          ? "Open BandBase, go to Band, then Tip jar, and tap Finish setup to pick up where you left off."
          : "Open BandBase, go to Band, then Tip jar. It shows whether your band is ready for tips or Stripe still needs something."}
      </p>
      {/* A plain link: the app is not part of this page's router. */}
      <a
        href="/"
        className="mt-8 flex min-h-14 w-full items-center justify-center rounded-xl bg-amber px-5 text-lg font-semibold text-amber-ink outline-hidden focus-visible:ring-3 focus-visible:ring-stage-ink"
      >
        Open BandBase
      </a>
    </Stage>
  );
}
