import { describe, expect, it } from "vitest";

import { refusal, sameText, sign, STEMS } from "@/lib/splits.server";

describe("track splitting", () => {
  it("splits a song into vocals, bass, drums, guitar and other", () => {
    expect([...STEMS]).toEqual(["vocals", "bass", "drums", "guitar", "other"]);
  });

  it("signs the splitter's reports with HMAC-SHA256, as the splitter does", async () => {
    expect(await sign("key", "The quick brown fox jumps over the lazy dog")).toBe(
      "f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8",
    );
  });

  it("accepts only the exact signature", async () => {
    const good = await sign("phrase", '{"jobId":"1","status":"ready"}');
    expect(sameText(good, await sign("phrase", '{"jobId":"1","status":"ready"}'))).toBe(true);
    expect(sameText(good, await sign("other phrase", '{"jobId":"1","status":"ready"}'))).toBe(false);
    expect(sameText(good, good.slice(1))).toBe(false);
  });

  it("refuses a split past the monthly limits and a second split of the same song", () => {
    expect(refusal("band_limit").status).toBe(429);
    expect(refusal("app_limit").status).toBe(429);
    expect(refusal("already_split").status).toBe(409);
  });
});
