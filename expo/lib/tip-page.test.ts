import { describe, expect, test } from "bun:test";

import { amountText, cleanLink, cleanSlug, tipAmounts } from "./tip-page";

describe("tip page links", () => {
  test("a handle becomes the profile's address", () => {
    expect(cleanLink("instagram", "@paperdollfire")).toBe("https://instagram.com/paperdollfire");
    expect(cleanLink("instagram", "paperdollfire")).toBe("https://instagram.com/paperdollfire");
    expect(cleanLink("tiktok", " @paperdoll.fire ")).toBe("https://tiktok.com/@paperdoll.fire");
    expect(cleanLink("youtube", "@paperdollfire")).toBe("https://youtube.com/@paperdollfire");
  });

  test("an address is kept, always as https", () => {
    expect(cleanLink("website", "paperdollfire.com")).toBe("https://paperdollfire.com");
    expect(cleanLink("website", "http://paperdollfire.com/shows")).toBe("https://paperdollfire.com/shows");
    expect(cleanLink("instagram", "instagram.com/paperdollfire")).toBe("https://instagram.com/paperdollfire");
    expect(cleanLink("spotify", "https://open.spotify.com/artist/abc?si=1")).toBe("https://open.spotify.com/artist/abc?si=1");
  });

  test("an empty field is no link, and anything that is not a page is refused", () => {
    expect(cleanLink("website", "  ")).toBeNull();
    expect(cleanLink("website", "javascript:alert(1)")).toBeUndefined();
    expect(cleanLink("website", "mailto:us@band.com")).toBeUndefined();
    expect(cleanLink("website", "our site")).toBeUndefined();
    expect(cleanLink("bandcamp", "paperdollfire")).toBeUndefined();
  });
});

describe("tip page link name", () => {
  test("comes from the band's name", () => {
    expect(cleanSlug("Paperdoll Fire")).toBe("paperdoll-fire");
    expect(cleanSlug("  The Café & Co.! ")).toBe("the-cafe-co");
    expect(cleanSlug("x".repeat(40))).toBe("x".repeat(30));
  });

  test("needs at least 3 characters", () => {
    expect(cleanSlug("U2")).toBeUndefined();
    expect(cleanSlug("!!!")).toBeUndefined();
  });
});

describe("suggested tips", () => {
  test("are read as typed, smallest first, without repeats", () => {
    expect(tipAmounts(["20", "$5", "10.00", "5"])).toEqual([500, 1000, 2000]);
    expect(tipAmounts(["", "7,50", ""])).toEqual([750]);
  });

  test("must be between $1 and $500, and there must be one", () => {
    expect(tipAmounts(["0.50"])).toBeUndefined();
    expect(tipAmounts(["501"])).toBeUndefined();
    expect(tipAmounts(["5", "lots"])).toBeUndefined();
    expect(tipAmounts(["", ""])).toBeUndefined();
    expect(tipAmounts(["1", "500"])).toEqual([100, 50_000]);
  });

  test("go back into their fields as typed", () => {
    expect(amountText(500)).toBe("5");
    expect(amountText(1250)).toBe("12.50");
  });
});
