import { createFileRoute, notFound, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { z } from "zod/v4";

import { Stage } from "@/components/Stage";
import { STAGE_FONT_LINKS } from "@/lib/stage-fonts";
import { MAX_TIP_CENTS, MIN_TIP_CENTS } from "@/lib/api-schemas/tip-page";
import { getPublicTipPage, startTip } from "@/lib/tip-page.functions";

const LINK_LABELS: Record<string, string> = {
  instagram: "Instagram",
  tiktok: "TikTok",
  youtube: "YouTube",
  spotify: "Spotify",
  "apple-music": "Apple Music",
  bandcamp: "Bandcamp",
  facebook: "Facebook",
  website: "Website",
};

const dollars = (cents: number) => `$${cents % 100 === 0 ? cents / 100 : (cents / 100).toFixed(2)}`;

/** A fan's own amount as typed ("7", "$7.50", "7,50") in cents, or null when it is not $1 to $500. */
function ownAmount(text: string): number | null {
  const typed = text.replace(/[\s$]/g, "").replace(",", ".");
  if (!/^\d{1,3}(\.\d{0,2})?$/.test(typed)) return null;
  const cents = Math.round(Number(typed) * 100);
  return cents >= MIN_TIP_CENTS && cents <= MAX_TIP_CENTS ? cents : null;
}

export const Route = createFileRoute("/tip/$slug")({
  // `paid` is the checkout Stripe sends a fan back from.
  validateSearch: z.object({ paid: z.string().optional().catch(undefined) }),
  loaderDeps: ({ search }) => ({ paid: search.paid }),
  loader: async ({ params, deps }) => {
    const paid = deps.paid?.slice(0, 300);
    const page = await getPublicTipPage({ data: { slug: params.slug.slice(0, 100), ...(paid ? { paid } : {}) } });
    if (!page) throw notFound();
    return page;
  },
  head: ({ loaderData }) => {
    const title = loaderData ? `Tip ${loaderData.bandName} · BandBase` : "Tip page · BandBase";
    const description = loaderData
      ? `Leave ${loaderData.bandName} a tip and find them online.`
      : "A band's tip page on BandBase.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
        ...(loaderData ? [] : [{ name: "robots", content: "noindex" }]),
      ],
      links: STAGE_FONT_LINKS,
    };
  },
  component: TipPage,
  notFoundComponent: () => (
    <Stage>
      <h1 className="font-display text-5xl leading-none uppercase">No tip page here</h1>
      <p className="mt-4 text-lg text-stage-muted">Check the link, or scan the band's code again.</p>
    </Stage>
  ),
  errorComponent: TipPageError,
});

function TipPageError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <Stage>
      <h1 className="font-display text-5xl leading-none uppercase">This page didn't load</h1>
      <p className="mt-4 text-lg text-stage-muted">Check your connection and try again.</p>
      <button
        type="button"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
        className="mt-8 min-h-14 w-full rounded-xl bg-amber px-5 text-lg font-semibold text-amber-ink outline-hidden focus-visible:ring-3 focus-visible:ring-stage-ink"
      >
        Try again
      </button>
    </Stage>
  );
}

function TipPage() {
  const page = Route.useLoaderData();
  const [picked, setPicked] = useState<number | null>(page.amountsCents[Math.min(1, page.amountsCents.length - 1)] ?? null);
  const [own, setOwn] = useState("");
  const typed = own.trim() !== "";
  const amount = typed ? ownAmount(own) : picked;
  const openCheckout = useServerFn(startTip);
  const [leaving, setLeaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const tip = async () => {
    if (amount === null || leaving) return;
    setLeaving(true);
    setFailed(false);
    try {
      const { url } = await openCheckout({ data: { slug: page.slug, amountCents: amount } });
      if (url) {
        // Stripe's page takes the card; the fan comes back here afterwards.
        window.location.assign(url);
        return;
      }
    } catch {
      // Falls through to the message below.
    }
    setFailed(true);
    setLeaving(false);
  };

  return (
    <Stage>
      <h1 className="font-display text-6xl leading-[0.95] tracking-tight break-words uppercase">{page.bandName}</h1>
      {page.thanked ? (
        <div role="status" className="mt-6 rounded-xl bg-stage-raised p-5">
          <p className="font-display text-4xl leading-none text-amber uppercase">Thank you</p>
          <p className="mt-3 text-lg text-stage-ink">{page.thankYou ?? `Your tip is on its way to ${page.bandName}.`}</p>
        </div>
      ) : null}
      <p className="mt-4 text-lg text-stage-muted">{page.thanked ? "Feeling generous? You can tip again." : "Enjoyed the show? Leave the band a tip."}</p>

      <div role="radiogroup" aria-label="Tip amount" className={`mt-8 grid gap-3 ${page.amountsCents.length === 3 ? "grid-cols-3" : page.amountsCents.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
        {page.amountsCents.map((cents) => {
          const selected = !typed && picked === cents;
          return (
            <button
              key={cents}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => {
                setOwn("");
                setPicked(cents);
              }}
              className={`min-h-20 rounded-xl font-display text-4xl outline-hidden focus-visible:ring-3 focus-visible:ring-stage-ink ${
                selected ? "bg-amber text-amber-ink" : "bg-stage-raised text-stage-ink active:bg-stage-line"
              }`}
            >
              {dollars(cents)}
            </button>
          );
        })}
      </div>

      <label className="mt-6 block">
        <span className="text-sm font-semibold tracking-wide text-stage-muted uppercase">Or your own amount</span>
        <span className="mt-2 flex min-h-14 items-center rounded-xl bg-stage-raised px-4 focus-within:ring-3 focus-within:ring-amber">
          <span className="text-xl text-stage-muted">$</span>
          <input
            value={own}
            onChange={(event) => setOwn(event.target.value)}
            inputMode="decimal"
            placeholder="0.00"
            maxLength={7}
            className="min-w-0 flex-1 bg-transparent px-2 py-3 text-xl text-stage-ink outline-hidden placeholder:text-stage-muted"
          />
        </span>
      </label>
      {typed && amount === null ? (
        <p role="alert" className="mt-2 text-sm text-stage-muted">
          Tips can be from {dollars(MIN_TIP_CENTS)} to {dollars(MAX_TIP_CENTS)}.
        </p>
      ) : null}

      {/* Paying is open once the band's payout account is ready. */}
      <button
        type="button"
        disabled={!page.tipsOpen || amount === null || leaving}
        onClick={() => void tip()}
        className="mt-6 min-h-14 w-full rounded-xl bg-amber px-5 text-lg font-semibold text-amber-ink outline-hidden focus-visible:ring-3 focus-visible:ring-stage-ink disabled:opacity-40"
      >
        {leaving ? "Opening secure checkout…" : amount === null ? "Tip" : `Tip ${dollars(amount)}`}
      </button>
      {page.tipsOpen ? (
        failed ? (
          <p role="alert" className="mt-3 text-sm text-stage-ink">
            Checkout didn't open. Check your connection and try again.
          </p>
        ) : (
          <p className="mt-3 text-sm text-stage-muted">You'll pay on Stripe's secure page. Your tip goes straight to {page.bandName}.</p>
        )
      ) : (
        <p className="mt-3 text-sm text-stage-muted">
          {page.bandName} is still setting up payouts, so tips aren't open yet. Check back soon.
        </p>
      )}

      {page.links.length > 0 ? (
        <section className="mt-12">
          <h2 className="text-sm font-semibold tracking-wide text-stage-muted uppercase">Find {page.bandName}</h2>
          <ul className="mt-3 grid gap-3">
            {page.links.map((link) => (
              <li key={`${link.kind}:${link.url}`}>
                <a
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl bg-stage-raised px-4 text-lg font-semibold outline-hidden focus-visible:ring-3 focus-visible:ring-amber active:bg-stage-line"
                >
                  <span className="truncate">{LINK_LABELS[link.kind] ?? "Link"}</span>
                  <ArrowUpRight aria-hidden className="size-5 shrink-0 text-amber" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <p className="mt-12 text-sm text-stage-muted">Made with BandBase</p>
    </Stage>
  );
}
