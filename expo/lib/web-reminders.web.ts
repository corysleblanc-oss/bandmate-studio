import { getPushSetup, removePushDevice, savePushDevice } from "./api.gen";

/**
 * Where reminders stand on this device: "install" on an iPhone that has not added BandBase to its Home Screen yet
 * (Apple only delivers notifications to the Home Screen version), "preview" inside the editor's preview.
 */
export type WebReminderState = "checking" | "preview" | "unsupported" | "install" | "blocked" | "off" | "on";

const WORKER = "/push-sw.js";

function capability(): WebReminderState | null {
  if (window.self !== window.top) return "preview";
  if ("serviceWorker" in navigator && "PushManager" in window && "Notification" in window) return null;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const installed = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  return ios && !installed ? "install" : "unsupported";
}

async function current(): Promise<PushSubscription | null> {
  const registration = await navigator.serviceWorker.getRegistration(WORKER);
  return (await registration?.pushManager.getSubscription()) ?? null;
}

function keyBytes(key: string): Uint8Array<ArrayBuffer> {
  const text = atob(key.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = new Uint8Array(new ArrayBuffer(text.length));
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  return bytes;
}

export async function readWebReminders(): Promise<WebReminderState> {
  const missing = capability();
  if (missing) return missing;
  if (Notification.permission === "denied") return "blocked";
  const subscription = await current();
  if (!subscription || Notification.permission !== "granted") return "off";
  const setup = await getPushSetup({ endpoint: subscription.endpoint });
  return setup.saved ? "on" : "off";
}

/** Call straight from a tap: the browser only asks for permission in answer to one. */
export async function turnOnWebReminders(): Promise<{ state: WebReminderState; delivered: boolean }> {
  const missing = capability();
  if (missing) return { state: missing, delivered: false };
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return { state: permission === "denied" ? "blocked" : "off", delivered: false };

  const setup = await getPushSetup({});
  if (!setup.publicKey) throw new Error("Reminders are not switched on for BandBase");
  await navigator.serviceWorker.register(WORKER);
  const registration = await navigator.serviceWorker.ready;
  const key = keyBytes(setup.publicKey);
  let subscription = await registration.pushManager.getSubscription();
  const usedKey = subscription?.options.applicationServerKey;
  // A subscription made with another key cannot receive BandBase's notifications: start over.
  if (subscription && usedKey && !sameBytes(new Uint8Array(usedKey), key)) {
    await subscription.unsubscribe();
    subscription = null;
  }
  subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const keys = subscription.toJSON().keys;
  if (!keys?.["p256dh"] || !keys["auth"]) throw new Error("The browser gave no notification keys");
  const { delivered } = await savePushDevice({
    endpoint: subscription.endpoint,
    p256dh: keys["p256dh"],
    auth: keys["auth"],
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  return { state: "on", delivered };
}

export async function turnOffWebReminders(): Promise<WebReminderState> {
  const subscription = await current();
  if (subscription) {
    await removePushDevice({ endpoint: subscription.endpoint });
    await subscription.unsubscribe();
  }
  return "off";
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((value, i) => value === b[i]);
}
