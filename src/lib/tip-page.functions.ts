import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod/v4";

import { MAX_TIP_CENTS, MIN_TIP_CENTS, SLUG } from "./api-schemas/tip-page";
import { confirmTip, tipCheckoutUrl } from "./payouts.server";
import { stripeKey } from "./stripe.server";
import { publicTipPage } from "./tip-page.server";
import { CHECKOUT_ID } from "./tips";

// Any string may arrive in the address; one that names no page answers null and the page shows not-found.
// `paid` is the checkout a fan has just come back from, when there is one.
export const getPublicTipPage = createServerFn({ method: "GET" })
  .inputValidator((data) => z.object({ slug: z.string().max(100), paid: z.string().max(300).optional() }).parse(data))
  .handler(async ({ data }) => {
    const page = await publicTipPage(data.slug);
    if (!page) return null;
    const key = stripeKey();
    let thanked = false;
    if (key && data.paid && CHECKOUT_ID.test(data.paid)) {
      try {
        thanked = await confirmTip(key, page.slug, data.paid);
      } catch (problem) {
        // The page still opens; the tip is picked up the next time the band looks at its money.
        console.error("Could not confirm a tip", problem);
      }
    }
    return { ...page, tipsOpen: page.tipsOpen && key !== null, thanked };
  });

// Sends a fan to Stripe's checkout. The amount is checked here again: the page's own check can be skipped.
export const startTip = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z.object({ slug: z.string().regex(SLUG), amountCents: z.number().int().min(MIN_TIP_CENTS).max(MAX_TIP_CENTS) }).parse(data),
  )
  .handler(async ({ data }): Promise<{ url: string | null }> => {
    const key = stripeKey();
    if (!key) return { url: null };
    const here = new URL(getRequest().url);
    // The fan returns to the address they tipped from; a local preview has none the fan's phone can open.
    const site = here.hostname === "localhost" ? (process.env["LOVABLE_SITE_URL"]?.trim() || here.origin) : here.origin;
    try {
      return { url: await tipCheckoutUrl(key, data.slug, data.amountCents, site.replace(/\/+$/, "")) };
    } catch (problem) {
      console.error("Could not open a tip checkout", problem);
      return { url: null };
    }
  });
