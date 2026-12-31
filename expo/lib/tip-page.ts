import { parseAmount } from "./money";

/** The places a band can point fans to, in the order the form lists them. */
export const LINKS = [
  { kind: "instagram", label: "Instagram", placeholder: "@yourband" },
  { kind: "tiktok", label: "TikTok", placeholder: "@yourband" },
  { kind: "youtube", label: "YouTube", placeholder: "@yourband" },
  { kind: "spotify", label: "Spotify", placeholder: "open.spotify.com/artist/…" },
  { kind: "apple-music", label: "Apple Music", placeholder: "music.apple.com/artist/…" },
  { kind: "bandcamp", label: "Bandcamp", placeholder: "yourband.bandcamp.com" },
  { kind: "facebook", label: "Facebook", placeholder: "facebook.com/yourband" },
  { kind: "website", label: "Website", placeholder: "yourband.com" },
] as const;

export type LinkKind = (typeof LINKS)[number]["kind"];

/** A suggested tip is between $1 and $500. */
export const MIN_TIP_CENTS = 100;
export const MAX_TIP_CENTS = 50_000;

// Where a bare name ("@paperdollfire") lives on the services people know by handle.
const HANDLE_BASE: Partial<Record<LinkKind, string>> = {
  instagram: "https://instagram.com/",
  tiktok: "https://tiktok.com/@",
  youtube: "https://youtube.com/@",
  facebook: "https://facebook.com/",
};

const ADDRESS = /^https:\/\/([a-z0-9-]+\.)+[a-z]{2,}([/?#]\S*)?$/i;

/**
 * Reads a link the way people type it ("@name", "yourband.com", "http://…") into a full https address.
 * Null when the field is empty, undefined when it is not a link fans could open.
 */
export function cleanLink(kind: LinkKind, text: string): string | null | undefined {
  const typed = text.trim();
  if (!typed) return null;
  const base = HANDLE_BASE[kind];
  if (base && /^@?[A-Za-z0-9._]{1,60}$/.test(typed) && (typed.startsWith("@") || !typed.includes("."))) {
    return base + typed.replace(/^@/, "");
  }
  let rest = typed;
  if (/^https?:\/\//i.test(typed)) rest = typed.replace(/^https?:\/\//i, "");
  // Anything else with a scheme (mailto:, javascript:) is not a page.
  else if (/^[a-z][a-z0-9+-]*:/i.test(typed)) return undefined;
  const url = `https://${rest}`;
  return url.length <= 300 && ADDRESS.test(url) ? url : undefined;
}

/**
 * Turns what was typed, or a band's name, into the end of a web address: lowercase letters, digits and hyphens.
 * Undefined when fewer than 3 characters are left.
 */
export function cleanSlug(text: string): string | undefined {
  const slug = text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30)
    .replace(/-+$/, "");
  return slug.length >= 3 ? slug : undefined;
}

/** The suggested tips from the form's fields, smallest first; undefined when one is not $1 to $500 or all are empty. */
export function tipAmounts(texts: string[]): number[] | undefined {
  const amounts = new Set<number>();
  for (const text of texts) {
    if (!text.trim()) continue;
    const cents = parseAmount(text);
    if (cents === undefined || cents < MIN_TIP_CENTS || cents > MAX_TIP_CENTS) return undefined;
    amounts.add(cents);
  }
  return amounts.size > 0 ? [...amounts].sort((a, b) => a - b) : undefined;
}

/** A saved amount as it goes back into its field: "5", "12.50". */
export const amountText = (cents: number) => (cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2));
