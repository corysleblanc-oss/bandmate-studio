import { describe, expect, it } from "vitest";

import { TipPageInput } from "@/lib/api-schemas/tip-page";

const page = {
  slug: "paperdoll-fire",
  amountsCents: [500, 1000, 2000],
  links: [{ kind: "instagram", url: "https://instagram.com/paperdollfire" }],
};
const ok = (patch: object) => TipPageInput.safeParse({ ...page, ...patch }).success;

describe("tip page details", () => {
  it("accepts a normal page", () => {
    expect(ok({})).toBe(true);
    expect(ok({ thankYou: "Thanks for keeping us on the road!" })).toBe(true);
  });

  it("keeps only plain https links, since fans tap them on a public page", () => {
    expect(ok({ links: [{ kind: "website", url: "javascript:alert(1)" }] })).toBe(false);
    expect(ok({ links: [{ kind: "website", url: "http://paperdollfire.com" }] })).toBe(false);
    expect(ok({ links: [{ kind: "website", url: "https://user:pw@paperdollfire.com" }] })).toBe(false);
    expect(ok({ links: [{ kind: "website", url: "https://localhost/x" }] })).toBe(false);
    expect(ok({ links: [{ kind: "myspace", url: "https://myspace.com/x" }] })).toBe(false);
  });

  it("allows one to four suggested tips between $1 and $500", () => {
    expect(ok({ amountsCents: [100, 50_000] })).toBe(true);
    expect(ok({ amountsCents: [] })).toBe(false);
    expect(ok({ amountsCents: [99] })).toBe(false);
    expect(ok({ amountsCents: [50_001] })).toBe(false);
    expect(ok({ amountsCents: [100, 200, 300, 400, 500] })).toBe(false);
  });

  it("takes a link name of 3 to 30 lowercase letters, digits and hyphens", () => {
    expect(ok({ slug: "abc" })).toBe(true);
    expect(ok({ slug: "ab" })).toBe(false);
    expect(ok({ slug: "Paperdoll" })).toBe(false);
    expect(ok({ slug: "-paperdoll" })).toBe(false);
    expect(ok({ slug: "a".repeat(31) })).toBe(false);
  });
});
