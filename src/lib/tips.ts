import { z } from "zod/v4";

import { MAX_TIP_CENTS, MIN_TIP_CENTS } from "./api-schemas/tip-page";

/** Where a band stands with taking tips. */
export type PayoutStatus = "unavailable" | "none" | "pending" | "ready";

/** unavailable: BandBase has no Stripe key yet. none: the band has not started. pending: Stripe still needs details. */
export function payoutStatus(hasKey: boolean, account: { ready: boolean } | null): PayoutStatus {
  if (!hasKey) return "unavailable";
  if (!account) return "none";
  return account.ready ? "ready" : "pending";
}

// What a Stripe checkout looks like in a redirect address or a list.
export const CHECKOUT_ID = /^cs_(test|live)_[A-Za-z0-9]{10,250}$/;

export const Checkout = z.object({
  id: z.string(),
  payment_status: z.string().nullish(),
  amount_total: z.number().nullish(),
  currency: z.string().nullish(),
  created: z.number(),
  metadata: z.record(z.string(), z.string()).nullish(),
});

/** The tip a finished checkout paid this band, or null when it is unpaid, for another band, or not a dollar tip. */
export function paidTip(checkout: z.infer<typeof Checkout>, bandId: string): { amountCents: number; paidAt: string } | null {
  if (checkout.payment_status !== "paid") return null;
  if (checkout.metadata?.["band_id"] !== bandId) return null;
  if (checkout.currency !== "usd") return null;
  const cents = checkout.amount_total;
  if (typeof cents !== "number" || !Number.isInteger(cents) || cents < MIN_TIP_CENTS || cents > MAX_TIP_CENTS) return null;
  return { amountCents: cents, paidAt: new Date(checkout.created * 1000).toISOString() };
}

/** Stripe wants nested values as bracketed form fields: { a: { b: 1 } } becomes a[b]=1. */
export function formFields(value: Record<string, unknown>, prefix = ""): [string, string][] {
  const out: [string, string][] = [];
  for (const [key, item] of Object.entries(value)) {
    if (item === undefined || item === null) continue;
    const name = prefix ? `${prefix}[${key}]` : key;
    if (typeof item === "object") out.push(...formFields(item as Record<string, unknown>, name));
    else out.push([name, String(item)]);
  }
  return out;
}
