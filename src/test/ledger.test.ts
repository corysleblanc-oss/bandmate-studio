import { describe, expect, it } from "vitest";

import { monthRange } from "@/lib/ledger.server";

describe("ledger month totals", () => {
  it("cover the whole month and nothing after it", () => {
    expect(monthRange("2026-12")).toEqual({ from: "2026-12-01", to: "2027-01-01" });
    expect(monthRange("2026-02")).toEqual({ from: "2026-02-01", to: "2026-03-01" });
    expect(monthRange("2026-09")).toEqual({ from: "2026-09-01", to: "2026-10-01" });
  });
});
