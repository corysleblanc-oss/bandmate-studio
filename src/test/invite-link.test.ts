import { describe, expect, it } from "vitest";

import { inviteCode } from "@/lib/invite-link";
import { phoneWebPage } from "@/lib/phone-web.server";

describe("join links", () => {
  it("reads the band's invite code from a join link", () => {
    expect(inviteCode("41e0d6")).toBe("41E0D6");
    expect(inviteCode(" 41E0D6 ")).toBe("41E0D6");
  });
  it("ignores anything that is not an invite code", () => {
    expect(inviteCode(null)).toBeNull();
    expect(inviteCode("abc")).toBeNull();
    expect(inviteCode('x"><script>')).toBeNull();
  });
  it("installs a join link with its code, and a plain link without one", async () => {
    const joined = await phoneWebPage("", "https://x.test/?join=41e0d6").text();
    expect(joined).toContain('href="/install-manifest?join=41E0D6"');
    const plain = await phoneWebPage("", "https://x.test/?join=%22%3E").text();
    expect(plain).toContain('href="/manifest.webmanifest"');
  });
});
