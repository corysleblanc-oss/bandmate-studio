import { describe, expect, test } from "bun:test";

import { readEmailLink } from "./email-link-parse";

describe("readEmailLink", () => {
  test("an ordinary address carries no link", () => {
    expect(readEmailLink("")).toEqual({ kind: "none" });
    expect(readEmailLink("#section")).toEqual({ kind: "none" });
  });

  test("a confirmation link signs the new member in", () => {
    expect(readEmailLink("#access_token=aaa&refresh_token=bbb&type=signup")).toEqual({
      kind: "confirmed",
      accessToken: "aaa",
      refreshToken: "bbb",
    });
  });

  test("a reset link leads to choosing a new password", () => {
    expect(readEmailLink("#access_token=aaa&refresh_token=bbb&type=recovery").kind).toBe("recovery");
  });

  test("a used or outdated link is reported as expired, never as a sign-in", () => {
    expect(
      readEmailLink("#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired"),
    ).toEqual({ kind: "expired" });
    expect(readEmailLink("#access_token=aaa&refresh_token=bbb&error=access_denied")).toEqual({ kind: "expired" });
  });

  test("half a link is no link", () => {
    expect(readEmailLink("#access_token=aaa&type=signup")).toEqual({ kind: "none" });
  });
});
