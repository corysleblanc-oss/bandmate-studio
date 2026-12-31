import { z } from "zod/v4";

/** The places a band can point fans to from its tip page. */
export const LINK_KINDS = ["instagram", "tiktok", "youtube", "spotify", "apple-music", "bandcamp", "facebook", "website"] as const;

/** A suggested tip is between $1 and $500. */
export const MIN_TIP_CENTS = 100;
export const MAX_TIP_CENTS = 50_000;

const HOST = /^([a-z0-9-]+\.)+[a-z]{2,}$/i;

/** Fans tap these links on a public page, so only a plain https address of a real site is kept. */
export function isWebAddress(text: string): boolean {
  try {
    const url = new URL(text);
    return url.protocol === "https:" && HOST.test(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

// The end of the page's address: 3 to 30 lowercase letters, digits and hyphens.
export const SLUG = /^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/;

export const TipPageInput = z.object({
  slug: z.string().regex(SLUG),
  thankYou: z.string().trim().max(200).optional(),
  amountsCents: z.array(z.number().int().min(MIN_TIP_CENTS).max(MAX_TIP_CENTS)).min(1).max(4),
  links: z.array(z.object({ kind: z.enum(LINK_KINDS), url: z.string().max(300).refine(isWebAddress) })).max(LINK_KINDS.length),
});

export const TipLink = z.object({ kind: z.string(), url: z.string() });

export const TipPage = z.object({
  slug: z.string(),
  // The page's full public address, for the QR code and the share button.
  url: z.string(),
  thankYou: z.string().nullable(),
  amountsCents: z.array(z.number()),
  links: z.array(TipLink),
});
