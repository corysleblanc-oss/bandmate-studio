import { describe, expect, test } from "bun:test";

import { capoText, readTimeSignature } from "./song-details";

describe("readTimeSignature", () => {
  test("accepts the ways people type it", () => {
    expect(readTimeSignature("4/4")).toBe("4/4");
    expect(readTimeSignature(" 6 / 8 ")).toBe("6/8");
    expect(readTimeSignature("12-8")).toBe("12/8");
  });
  test("empty clears it", () => {
    expect(readTimeSignature("   ")).toBeNull();
  });
  test("refuses what is not a time signature", () => {
    expect(readTimeSignature("fast")).toBeUndefined();
    expect(readTimeSignature("4/5")).toBeUndefined();
    expect(readTimeSignature("0/4")).toBeUndefined();
  });
});

describe("capoText", () => {
  test("no capo shows nothing", () => {
    expect(capoText(null)).toBeNull();
    expect(capoText(0)).toBeNull();
  });
  test("names the fret", () => {
    expect(capoText(1)).toBe("1st fret");
    expect(capoText(2)).toBe("2nd fret");
    expect(capoText(3)).toBe("3rd fret");
    expect(capoText(7)).toBe("7th fret");
  });
});
