import { createClient } from "@supabase/supabase-js";
import { z } from "zod/v4";

import type { Database } from "@/integrations/supabase/types";

import { isWebAddress, SLUG, TipLink } from "./api-schemas/tip-page";

const Row = z.object({
  band_name: z.string(),
  slug: z.string(),
  amounts_cents: z.array(z.number()),
  links: z.array(TipLink).catch([]),
  thank_you: z.string().nullish(),
  tips_open: z.boolean().catch(false),
});

// The publishable key is sent as `apikey` only: it is not a bearer token.
function publicFetch(key: string): typeof fetch {
  return (input, init) => {
    const headers = new Headers(input instanceof Request ? input.headers : undefined);
    if (init?.headers) new Headers(init.headers).forEach((value, name) => headers.set(name, value));
    if (headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
    headers.set("apikey", key);
    return fetch(input, { ...init, headers });
  };
}

/** What a fan may see of a band's tip page, or null when no page has that link name. Nobody is signed in here. */
export async function publicTipPage(typed: string) {
  const slug = typed.toLowerCase();
  if (!SLUG.test(slug)) return null;
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("The backend is not set up");
  const supabase = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: publicFetch(key) },
  });
  // The function hands out the band's name and page only; the bands table itself stays closed to visitors.
  const { data, error } = await supabase.rpc("public_tip_page", { _slug: slug });
  if (error) throw error;
  if (!data) return null;
  const row = Row.parse(data);
  return {
    bandName: row.band_name,
    slug: row.slug,
    amountsCents: row.amounts_cents,
    links: row.links.filter((link) => isWebAddress(link.url)),
    thankYou: row.thank_you ?? null,
    // The band's Stripe account is ready; BandBase's own key is checked where the page is served.
    tipsOpen: row.tips_open,
  };
}
