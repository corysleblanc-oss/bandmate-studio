import { describe, expect, it, vi } from "vitest";

import { CHECKOUT_ID, formFields, paidTip, payoutStatus } from "@/lib/tips";

const BAND = "11111111-1111-4111-8111-111111111111";
const checkout = { id: "cs_test_a1B2c3D4e5F6", payment_status: "paid", amount_total: 1000, currency: "usd", created: 1798675200, metadata: { band_id: BAND } };

describe("a band's payout status", () => {
  it("follows BandBase's key first, then the band's own Stripe account", () => {
    expect(payoutStatus(false, { ready: true })).toBe("unavailable");
    expect(payoutStatus(true, null)).toBe("none");
    expect(payoutStatus(true, { ready: false })).toBe("pending");
    expect(payoutStatus(true, { ready: true })).toBe("ready");
  });
});

describe("a tip counted in the band's money", () => {
  it("is a paid dollar checkout for that band", () => {
    expect(paidTip(checkout, BAND)).toEqual({ amountCents: 1000, paidAt: "2026-12-31T00:00:00.000Z" });
  });

  it("is not counted while unpaid", () => {
    expect(paidTip({ ...checkout, payment_status: "unpaid" }, BAND)).toBeNull();
  });

  it("is not counted for another band", () => {
    expect(paidTip(checkout, "22222222-2222-4222-8222-222222222222")).toBeNull();
    expect(paidTip({ ...checkout, metadata: null }, BAND)).toBeNull();
  });

  it("stays between $1 and $500, in dollars", () => {
    expect(paidTip({ ...checkout, amount_total: 99 }, BAND)).toBeNull();
    expect(paidTip({ ...checkout, amount_total: 50_001 }, BAND)).toBeNull();
    expect(paidTip({ ...checkout, amount_total: 50_000 }, BAND)?.amountCents).toBe(50_000);
    expect(paidTip({ ...checkout, currency: "eur" }, BAND)).toBeNull();
  });
});

describe("what is sent to Stripe", () => {
  it("only accepts a checkout id in a return address", () => {
    expect(CHECKOUT_ID.test("cs_test_a1B2c3D4e5F6")).toBe(true);
    expect(CHECKOUT_ID.test("cs_test_a1/../accounts")).toBe(false);
    expect(CHECKOUT_ID.test("acct_123456789012")).toBe(false);
  });

  it("writes nested values as bracketed fields and leaves out empty ones", () => {
    expect(formFields({ mode: "payment", created: { gte: 5 }, line_items: { 0: { quantity: 1 } }, starting_after: undefined })).toEqual([
      ["mode", "payment"],
      ["created[gte]", "5"],
      ["line_items[0][quantity]", "1"],
    ]);
  });
});

describe("a call to Stripe for a band", () => {
  it("is made on the band's own account, with BandBase's key and form fields", async () => {
    const { stripe } = await import("@/lib/stripe.server");
    const { z } = await import("zod/v4");
    const calls: { url: string; init: RequestInit | undefined }[] = [];
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      calls.push({ url, init });
      return Response.json({ url: "https://checkout.stripe.com/c/pay/x" });
    });
    try {
      const out = await stripe({
        key: "sk_test_x",
        method: "POST",
        path: "/checkout/sessions",
        output: z.object({ url: z.string() }),
        account: "acct_band",
        params: { mode: "payment", metadata: { band_id: BAND } },
      });
      expect(out.url).toBe("https://checkout.stripe.com/c/pay/x");
      const call = calls[0];
      expect(call?.url).toBe("https://api.stripe.com/v1/checkout/sessions");
      expect(call?.init?.headers).toMatchObject({ Authorization: "Bearer sk_test_x", "Stripe-Account": "acct_band" });
      expect(String(call?.init?.body)).toBe(`mode=payment&metadata%5Bband_id%5D=${BAND}`);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("fails when Stripe refuses, without passing Stripe's answer on", async () => {
    const { stripe, StripeError } = await import("@/lib/stripe.server");
    const { z } = await import("zod/v4");
    vi.stubGlobal("fetch", async () => Response.json({ error: { code: "account_invalid", message: "No such account" } }, { status: 403 }));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      await expect(stripe({ key: "sk_test_x", method: "GET", path: "/accounts/acct_x", output: z.object({ id: z.string() }) })).rejects.toBeInstanceOf(StripeError);
    } finally {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    }
  });
});
