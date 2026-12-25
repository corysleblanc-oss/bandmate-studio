// Reminders for phones on the Home Screen version: one waiting run per member per practice or show, started
// when the calendar, the member's choices or their devices change.
import type { SupabaseClient } from "@supabase/supabase-js";
import { startRun } from "@lovable.dev/workflows-sdk";

import type { Database } from "@/integrations/supabase/types";

import { type MemberReminderSettings, type ReminderMoment, reminderPlan, reminderText, upcoming } from "./reminder-times";
import { sendPush } from "./web-push.server";

type Admin = SupabaseClient<Database>;
const MEMBER = "user_id, remind_practices, remind_shows, remind_day_before, remind_same_day, remind_day_before_minutes, remind_same_day_minutes";
type MemberRow = {
  user_id: string;
  remind_practices: boolean;
  remind_shows: boolean;
  remind_day_before: boolean;
  remind_same_day: boolean;
  remind_day_before_minutes: number;
  remind_same_day_minutes: number;
};
const settingsOf = (row: MemberRow): MemberReminderSettings => ({
  practices: row.remind_practices,
  shows: row.remind_shows,
  dayBefore: row.remind_day_before,
  sameDay: row.remind_same_day,
  dayBeforeMinutes: row.remind_day_before_minutes,
  sameDayMinutes: row.remind_same_day_minutes,
});

async function admin(): Promise<Admin> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function runKey(eventId: string, userId: string, beforeAt: number | null, dayAt: number | null): Promise<string> {
  const text = `${eventId}:${userId}:${beforeAt ?? "-"}:${dayAt ?? "-"}`;
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  return `reminder:${[...hash.slice(0, 20)].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
}

/**
 * Starts the waiting reminder runs for a band's coming practices and shows: for every member with a device,
 * or only `userId`; for every coming event, or only `eventId`. Asking twice for the same times starts nothing
 * new, and a run whose times no longer match stops by itself. Never throws: saving the calendar must not fail
 * because reminders could not be lined up.
 */
export async function lineUpReminders(scope: { bandId: string; userId?: string; eventId?: string }): Promise<void> {
  try {
    const db = await admin();
    let members = db.from("band_members").select(MEMBER).eq("band_id", scope.bandId);
    if (scope.userId) members = members.eq("user_id", scope.userId);
    const memberRows = await members;
    if (memberRows.error) throw memberRows.error;
    if (memberRows.data.length === 0) return;

    const devices = await db
      .from("push_subscriptions")
      .select("user_id, time_zone")
      .in("user_id", memberRows.data.map((m) => m.user_id))
      .order("updated_at", { ascending: false });
    if (devices.error) throw devices.error;
    // The device a member used last says which time zone their reminder times are in.
    const zoneOf = new Map<string, string>();
    for (const device of devices.data) if (!zoneOf.has(device.user_id)) zoneOf.set(device.user_id, device.time_zone);
    if (zoneOf.size === 0) return;

    const now = Date.now();
    // A day back covers time zones still on yesterday's date.
    const from = new Date(now - 86_400_000).toISOString().slice(0, 10);
    let events = db.from("band_events").select("id, day, kind").eq("band_id", scope.bandId).gte("day", from).order("day").limit(100);
    if (scope.eventId) events = events.eq("id", scope.eventId);
    const eventRows = await events;
    if (eventRows.error) throw eventRows.error;

    const { eventReminder } = await import("@/lib/workflows/event-reminder");
    const starts: Promise<unknown>[] = [];
    for (const member of memberRows.data) {
      const zone = zoneOf.get(member.user_id);
      if (!zone) continue;
      for (const event of eventRows.data) {
        const plan = upcoming(reminderPlan(event, settingsOf(member), zone), now);
        if (plan.beforeAt === null && plan.dayAt === null) continue;
        const input = { eventId: event.id, userId: member.user_id, beforeAt: plan.beforeAt, dayAt: plan.dayAt };
        starts.push(
          runKey(event.id, member.user_id, plan.beforeAt, plan.dayAt).then((idempotencyKey) =>
            startRun(eventReminder, input, { idempotencyKey }),
          ),
        );
      }
    }
    const results = await Promise.allSettled(starts);
    const failed = results.find((r) => r.status === "rejected");
    if (failed) console.error("Some reminders could not be lined up", failed.reason instanceof Error ? failed.reason.name : "unknown error");
  } catch (error) {
    console.error("Reminders could not be lined up", error instanceof Error ? error.message : "unknown error");
  }
}

/**
 * Sends one due reminder to every device of one member, once. Does nothing when the event is gone, the member
 * left the band or switched this reminder off, or the time it was planned for is no longer the member's time.
 */
export async function sendDueReminder(input: { eventId: string; userId: string; moment: ReminderMoment; plannedAt: number }): Promise<{ sent: number; skipped?: string }> {
  const db = await admin();
  const event = await db.from("band_events").select("id, band_id, day, kind, title").eq("id", input.eventId).maybeSingle();
  if (event.error) throw event.error;
  if (!event.data) return { sent: 0, skipped: "The practice or show was removed." };

  const member = await db.from("band_members").select(MEMBER).eq("band_id", event.data.band_id).eq("user_id", input.userId).maybeSingle();
  if (member.error) throw member.error;
  if (!member.data) return { sent: 0, skipped: "The member is no longer in the band." };

  const devices = await db
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth, time_zone")
    .eq("user_id", input.userId)
    .order("updated_at", { ascending: false });
  if (devices.error) throw devices.error;
  const zone = devices.data[0]?.time_zone;
  if (!zone) return { sent: 0, skipped: "The member has no device with reminders on." };

  const plan = reminderPlan(event.data, settingsOf(member.data), zone);
  if ((input.moment === "before" ? plan.beforeAt : plan.dayAt) !== input.plannedAt) {
    return { sent: 0, skipped: "The member changed this reminder; a newer run sends it." };
  }

  const claim = await db.from("reminder_sends").insert({ event_id: input.eventId, user_id: input.userId, moment: input.moment });
  if (claim.error) {
    if (claim.error.code === "23505") return { sent: 0, skipped: "Already sent." };
    throw claim.error;
  }

  const text = reminderText(event.data, input.moment);
  // Someone in several bands needs to see whose practice or show this is.
  const mine = await db.from("band_members").select("band_id", { count: "exact", head: true }).eq("user_id", input.userId);
  if ((mine.count ?? 0) > 1) {
    const band = await db.from("bands").select("name").eq("id", event.data.band_id).maybeSingle();
    if (band.data) text.body = `${band.data.name}: ${text.body}`;
  }
  const note = { ...text, url: "/", tag: `${input.eventId}:${input.moment}` };
  const results = await Promise.all(devices.data.map((device) => sendPush(device, note)));
  const gone = devices.data.filter((_, i) => results[i] === "gone").map((d) => d.id);
  if (gone.length > 0) await db.from("push_subscriptions").delete().in("id", gone);
  const sent = results.filter((r) => r === "sent").length;
  if (sent === 0 && results.includes("failed")) {
    // Nothing arrived and it may work on another try: let go of the claim so the retry can send.
    await db.from("reminder_sends").delete().eq("event_id", input.eventId).eq("user_id", input.userId).eq("moment", input.moment);
    throw new Error("The reminder could not be delivered to any device");
  }
  return { sent };
}
