import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod/v4";

import type { Database } from "@/integrations/supabase/types";

import { stripe } from "./stripe.server";
import { Checkout, paidTip } from "./tips";

type Db = SupabaseClient<Database>;

const Account = z.object({
  id: z.string(),
  charges_enabled: z.boolean().nullish(),
  details_submitted: z.boolean().nullish(),
  settings: z.object({ dashboard: z.object({ timezone: z.string().nullish() }).nullish() }).nullish(),
});
const Link = z.object({ url: z.string() });
const CheckoutList = z.object({ data: z.array(Checkout), has_more: z.boolean() });

// How long a band's tips are trusted before Stripe is asked again for ones the fan's return trip missed.
const RECHECK_MS = 10 * 60 * 1000;
// Each check looks back this far past the last one, so a checkout that finished late is still found.
const OVERLAP_SECONDS = 24 * 60 * 60;
const PAGES = 5;

export async function adminDb(): Promise<Db> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** The address people open the site at. A phone's request arrives on the backend-only host, which shows a browser no page. */
export function siteUrl(request: Request): string {
  return (process.env["LOVABLE_SITE_URL"]?.trim() || new URL(request.url).origin).replace(/\/+$/, "");
}

/** Asks Stripe whether the band's account can take payments yet, and keeps the answer. */
export async function refreshPayouts(admin: Db, key: string, bandId: string, accountId: string): Promise<boolean> {
  const account = await stripe({ key, method: "GET", path: `/accounts/${accountId}`, output: Account });
  const ready = account.charges_enabled === true && account.details_submitted === true;
  const zone = account.settings?.dashboard?.timezone;
  const { error } = await admin
    .from("band_payouts")
    .update({ ready, ...(zone ? { time_zone: zone } : {}) })
    .eq("band_id", bandId);
  if (error) throw error;
  return ready;
}

/** A Stripe-hosted setup page for the band's account, creating the account the first time. */
export async function payoutSetupLink(admin: Db, key: string, band: { id: string; name: string }, userId: string, site: string): Promise<string> {
  const existing = await admin.from("band_payouts").select("stripe_account_id").eq("band_id", band.id).maybeSingle();
  if (existing.error) throw existing.error;
  let accountId = existing.data?.stripe_account_id;
  if (!accountId) {
    // A standard account: the band owns it, pays Stripe's card fee itself and answers for its own refunds.
    const account = await stripe({
      key,
      method: "POST",
      path: "/accounts",
      output: Account,
      params: { type: "standard", business_profile: { name: band.name, product_description: "Tips from fans at shows" }, metadata: { app: "bandbase", band_id: band.id } },
    });
    const saved = await admin.from("band_payouts").insert({ band_id: band.id, stripe_account_id: account.id, started_by: userId });
    if (saved.error?.code === "23505") {
      // A bandmate started setup at the same moment; theirs is the band's account.
      const theirs = await admin.from("band_payouts").select("stripe_account_id").eq("band_id", band.id).single();
      if (theirs.error) throw theirs.error;
      accountId = theirs.data.stripe_account_id;
    } else if (saved.error) {
      throw saved.error;
    } else {
      accountId = account.id;
    }
  }
  const link = await stripe({
    key,
    method: "POST",
    path: "/account_links",
    output: Link,
    params: { account: accountId, type: "account_onboarding", return_url: `${site}/payouts`, refresh_url: `${site}/payouts?again=1` },
  });
  return link.url;
}

async function record(admin: Db, bandId: string, checkout: z.infer<typeof Checkout>): Promise<boolean> {
  const tip = paidTip(checkout, bandId);
  if (!tip) return false;
  const { error } = await admin.rpc("record_tip", { _session: checkout.id, _band: bandId, _amount: tip.amountCents, _paid: tip.paidAt });
  if (error) throw error;
  return true;
}

/** Stripe's checkout page for one tip, paid straight to the band's account. Null when the band is not taking tips. */
export async function tipCheckoutUrl(key: string, slug: string, amountCents: number, site: string): Promise<string | null> {
  const admin = await adminDb();
  const page = await admin.from("band_tip_pages").select("band_id, bands(name)").eq("slug", slug).maybeSingle();
  if (page.error) throw page.error;
  if (!page.data) return null;
  const payouts = await admin.from("band_payouts").select("stripe_account_id, ready").eq("band_id", page.data.band_id).maybeSingle();
  if (payouts.error) throw payouts.error;
  if (!payouts.data?.ready) return null;
  const bandName = page.data.bands?.name ?? "the band";
  const checkout = await stripe({
    key,
    method: "POST",
    path: "/checkout/sessions",
    output: z.object({ url: z.string().nullish() }),
    account: payouts.data.stripe_account_id,
    params: {
      mode: "payment",
      submit_type: "donate",
      line_items: { 0: { quantity: 1, price_data: { currency: "usd", unit_amount: amountCents, product_data: { name: `Tip for ${bandName}` } } } },
      metadata: { app: "bandbase", band_id: page.data.band_id },
      success_url: `${site}/tip/${slug}?paid={CHECKOUT_SESSION_ID}`,
      cancel_url: `${site}/tip/${slug}`,
    },
  });
  return checkout.url ?? null;
}

/** Whether the checkout a fan came back from was paid to this page's band; a paid one is logged once. */
export async function confirmTip(key: string, slug: string, checkoutId: string): Promise<boolean> {
  const admin = await adminDb();
  const page = await admin.from("band_tip_pages").select("band_id").eq("slug", slug).maybeSingle();
  if (page.error) throw page.error;
  if (!page.data) return false;
  const payouts = await admin.from("band_payouts").select("stripe_account_id").eq("band_id", page.data.band_id).maybeSingle();
  if (payouts.error) throw payouts.error;
  if (!payouts.data) return false;
  const checkout = await stripe({ key, method: "GET", path: `/checkout/sessions/${checkoutId}`, output: Checkout, account: payouts.data.stripe_account_id });
  return record(admin, page.data.band_id, checkout);
}

/** Picks up paid tips whose fan never came back to the page, at most once every ten minutes per band. */
export async function catchUpTips(key: string, payouts: { band_id: string; stripe_account_id: string; checked_at: string | null; created_at: string }): Promise<void> {
  const now = Date.now();
  if (payouts.checked_at && now - Date.parse(payouts.checked_at) < RECHECK_MS) return;
  const admin = await adminDb();
  const since = Math.floor(Date.parse(payouts.checked_at ?? payouts.created_at) / 1000) - OVERLAP_SECONDS;
  let after: string | undefined;
  for (let page = 0; page < PAGES; page += 1) {
    const list = await stripe({
      key,
      method: "GET",
      path: "/checkout/sessions",
      output: CheckoutList,
      account: payouts.stripe_account_id,
      params: { limit: 100, status: "complete", created: { gte: since }, starting_after: after },
    });
    for (const checkout of list.data) await record(admin, payouts.band_id, checkout);
    after = list.data.at(-1)?.id;
    if (!list.has_more || !after) break;
  }
  const { error } = await admin.from("band_payouts").update({ checked_at: new Date(now).toISOString() }).eq("band_id", payouts.band_id);
  if (error) throw error;
}
