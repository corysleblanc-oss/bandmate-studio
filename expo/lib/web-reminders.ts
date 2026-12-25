/** Reminders for the browser and Home Screen version. The store app schedules its own, so here there is nothing to do. */
export type WebReminderState = "checking" | "preview" | "unsupported" | "install" | "blocked" | "off" | "on";

export async function readWebReminders(): Promise<WebReminderState> {
  return "unsupported";
}
export async function turnOnWebReminders(): Promise<{ state: WebReminderState; delivered: boolean }> {
  return { state: "unsupported", delivered: false };
}
export async function turnOffWebReminders(): Promise<WebReminderState> {
  return "unsupported";
}
