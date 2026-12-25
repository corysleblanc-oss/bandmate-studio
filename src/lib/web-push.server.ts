// Sends notifications to phones and browsers with the open Web Push standard: no outside account, only a
// signing key derived from the WEB_PUSH_KEY secret.
import { buildPushPayload } from "@block65/webcrypto-web-push";
import { p256 } from "@noble/curves/nist.js";

export type PushDevice = { endpoint: string; p256dh: string; auth: string };
export type PushNote = { title: string; body: string; url: string; tag: string };

/** The push services browsers use. A device address anywhere else is refused, so the backend never calls a host a caller picks. */
const PUSH_HOSTS = /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|jmt17\.google\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;

export function isPushEndpoint(endpoint: string): boolean {
  try {
    const url = new URL(endpoint);
    return url.protocol === "https:" && PUSH_HOSTS.test(url.hostname);
  } catch {
    return false;
  }
}

const base64Url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/** The signing key pair, or null until the secret exists. The public half is what a browser subscribes with. */
export async function pushKeys(): Promise<{ publicKey: string; privateKey: string } | null> {
  const secret = process.env["WEB_PUSH_KEY"]?.trim();
  if (!secret) return null;
  const scalar = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`bandbase-web-push:${secret}`)));
  return { publicKey: base64Url(p256.getPublicKey(scalar, false)), privateKey: base64Url(scalar) };
}

/** "sent", "gone" when the device no longer accepts notifications (remove it), or "failed" for anything else. */
export async function sendPush(device: PushDevice, note: PushNote): Promise<"sent" | "gone" | "failed"> {
  const keys = await pushKeys();
  if (!keys || !isPushEndpoint(device.endpoint)) return "failed";
  const site = process.env["LOVABLE_SITE_URL"]?.trim() || "https://bandbase.lovable.app";
  try {
    const payload = await buildPushPayload(
      // Kept for a day, so a phone that was off still gets it; a newer one for the same event replaces it.
      { data: note, options: { ttl: 86400, urgency: "high" } },
      { endpoint: device.endpoint, expirationTime: null, keys: { p256dh: device.p256dh, auth: device.auth } },
      { subject: site, ...keys },
    );
    const response = await fetch(device.endpoint, payload);
    if (response.ok) return "sent";
    if (response.status === 404 || response.status === 410) return "gone";
    console.error("Push service refused a notification", response.status);
    return "failed";
  } catch (error) {
    console.error("Push notification could not be sent", error instanceof Error ? error.message : "unknown error");
    return "failed";
  }
}
