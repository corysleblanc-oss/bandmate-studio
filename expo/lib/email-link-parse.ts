/**
 * What an emailed link (confirm your address, choose a new password) hands the app when it opens.
 * The tokens arrive after the `#` of the address; a used or outdated link arrives with an error instead.
 */
export type EmailLink =
  | { kind: "none" }
  | { kind: "expired" }
  | { kind: "confirmed" | "recovery"; accessToken: string; refreshToken: string };

export function readEmailLink(hash: string): EmailLink {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  if (params.get("error") || params.get("error_code")) return { kind: "expired" };
  const accessToken = params.get("access_token");
  const refreshToken = params.get("refresh_token");
  if (!accessToken || !refreshToken) return { kind: "none" };
  return { kind: params.get("type") === "recovery" ? "recovery" : "confirmed", accessToken, refreshToken };
}
