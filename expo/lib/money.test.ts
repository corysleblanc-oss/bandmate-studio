import { describe, expect, test } from "bun:test";

import { formatMoney, parseAmount, withEntry } from "./money";

describe("parseAmount", () => {
  test("takes amounts the way people type them", () => {
    expect(parseAmount("40")).toBe(4000);
    expect(parseAmount("$40")).toBe(4000);
    expect(parseAmount("12.5")).toBe(1250);
    expect(parseAmount("12,50")).toBe(1250);
    expect(parseAmount("1,200")).toBe(120000);
    expect(parseAmount("1,200.75")).toBe(120075);
    expect(parseAmount(" .99 ")).toBe(99);
  });
  test("refuses what is not an amount to log", () => {
    expect(parseAmount("")).toBeUndefined();
    expect(parseAmount("0")).toBeUndefined();
    expect(parseAmount("-20")).toBeUndefined();
    expect(parseAmount("12.345")).toBeUndefined();
    expect(parseAmount("forty")).toBeUndefined();
    expect(parseAmount("1000000.01")).toBeUndefined();
  });
});

describe("formatMoney", () => {
  test("groups thousands and always shows cents", () => {
    expect(formatMoney(124050)).toBe("$1,240.50");
    expect(formatMoney(0)).toBe("$0.00");
    expect(formatMoney(-4000)).toBe("−$40.00");
  });
});

describe("the balance", () => {
  const start = { balanceCents: 10000, monthInCents: 10000, monthOutCents: 0 };
  test("money in raises it and money out lowers it", () => {
    expect(withEntry(start, { kind: "income", amountCents: 30000, day: "2026-12-20" }, "2026-12", 1)).toEqual({
      balanceCents: 40000,
      monthInCents: 40000,
      monthOutCents: 0,
    });
    expect(withEntry(start, { kind: "expense", amountCents: 2500, day: "2026-12-21" }, "2026-12", 1)).toEqual({
      balanceCents: 7500,
      monthInCents: 10000,
      monthOutCents: 2500,
    });
  });
  test("an entry from another month moves the balance but not this month's totals", () => {
    expect(withEntry(start, { kind: "expense", amountCents: 2500, day: "2026-11-30" }, "2026-12", 1)).toEqual({
      balanceCents: 7500,
      monthInCents: 10000,
      monthOutCents: 0,
    });
  });
  test("removing an entry puts the totals back", () => {
    const entry = { kind: "expense", amountCents: 2500, day: "2026-12-21" };
    expect(withEntry(withEntry(start, entry, "2026-12", 1), entry, "2026-12", -1)).toEqual(start);
  });
});
