/** What money came from or went to; the first of each list is the one bands log most. */
export const CATEGORIES = {
  income: ["Gig", "Merch", "Streaming", "Members", "Other"],
  expense: ["Gear", "Rehearsal space", "Travel", "Recording", "Merch stock", "Other"],
} as const;

export type MoneyKind = keyof typeof CATEGORIES;

export const MAX_CENTS = 100_000_000;

/**
 * Reads an amount the way people type it ("$40", "1,200", "12.5", "12,50") into cents.
 * Undefined when it is not an amount a band could log: nothing, zero, a minus, or more than a million.
 */
export function parseAmount(text: string): number | undefined {
  let s = text.replace(/[\s$]/g, "");
  if (!s || !/^[\d.,]+$/.test(s)) return undefined;
  if (!s.includes(".")) {
    // A comma before one or two final digits is a decimal comma; before three digits it groups thousands.
    const decimal = /^(\d+),(\d{1,2})$/.exec(s);
    if (decimal) s = `${decimal[1]}.${decimal[2]}`;
  }
  s = s.replace(/,/g, "");
  if (!/^\d+(\.\d{0,2})?$|^\.\d{1,2}$/.test(s)) return undefined;
  const [whole = "", part = ""] = s.split(".");
  const cents = Number(whole || "0") * 100 + Number(part.padEnd(2, "0") || "0");
  return cents >= 1 && cents <= MAX_CENTS ? cents : undefined;
}

/** "$1,240.50", and "−$40.00" for a balance below zero. */
export function formatMoney(cents: number): string {
  const abs = Math.abs(Math.round(cents));
  const dollars = Math.floor(abs / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${cents < 0 ? "−" : ""}$${dollars}.${String(abs % 100).padStart(2, "0")}`;
}

export type Totals = { balanceCents: number; monthInCents: number; monthOutCents: number };

/** The totals with one entry added (sign 1) or taken away (sign -1); month totals move only for an entry in that month. */
export function withEntry(totals: Totals, entry: { kind: string; amountCents: number; day: string }, month: string, sign: 1 | -1): Totals {
  const income = entry.kind === "income";
  const inMonth = entry.day.startsWith(month);
  return {
    balanceCents: totals.balanceCents + sign * (income ? entry.amountCents : -entry.amountCents),
    monthInCents: totals.monthInCents + (income && inMonth ? sign * entry.amountCents : 0),
    monthOutCents: totals.monthOutCents + (!income && inMonth ? sign * entry.amountCents : 0),
  };
}

const two = (n: number) => String(n).padStart(2, "0");
/** A date as the calendar day on this phone: YYYY-MM-DD. */
export const dayOf = (date: Date) => `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
