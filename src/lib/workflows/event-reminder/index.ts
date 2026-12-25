import { createWorkflow } from "@lovable.dev/workflows-sdk";
import { z } from "zod";

import { sendDueReminder } from "@/lib/push-reminders.server";

/** One member's reminders for one practice or show, for phones that use the Home Screen version. */
export const eventReminder = createWorkflow({
  id: "event-reminder",
  version: "v1",
  description: "Waits until a member's chosen reminder times for one practice or show, then sends the reminder to their phone.",
  input: z.object({
    eventId: z.string(),
    userId: z.string(),
    // Milliseconds since the epoch, or null when the member does not want that reminder.
    beforeAt: z.number().nullable(),
    dayAt: z.number().nullable(),
  }),
}).handler(async (ctx) => {
  const { eventId, userId, beforeAt, dayAt } = ctx.input;
  if (beforeAt !== null) {
    await ctx.sleepUntil(beforeAt, {
      id: "wait-for-day-before",
      meta: {
        description: "Waits until the time the member chose for the reminder on the day before.",
        branches: [{ id: "wants-day-before", description: "The member wants a reminder the day before" }],
      },
    });
    await ctx.step("send-day-before", () => sendDueReminder({ eventId, userId, moment: "before", plannedAt: beforeAt }), {
      retry: { maxAttempts: 4, backoff: "exponential", baseMs: 5000 },
      meta: {
        title: "Send the day-before reminder",
        description: `Sends "Practice tomorrow" or "Show tomorrow", with the event's name, to every phone the member turned reminders on for.
- Sends nothing when the practice or show was removed, or the member left the band.
- Sends nothing when the member switched this reminder off or changed its time after it was lined up.
- Never sends the same reminder twice.
- Forgets a phone that no longer accepts notifications.`,
        branches: [{ id: "wants-day-before", description: "The member wants a reminder the day before" }],
      },
    });
  }
  if (dayAt !== null) {
    await ctx.sleepUntil(dayAt, {
      id: "wait-for-same-day",
      meta: {
        description: "Waits until the time the member chose for the reminder on the day itself.",
        branches: [{ id: "wants-same-day", description: "The member wants a reminder on the day" }],
      },
    });
    await ctx.step("send-same-day", () => sendDueReminder({ eventId, userId, moment: "day", plannedAt: dayAt }), {
      retry: { maxAttempts: 4, backoff: "exponential", baseMs: 5000 },
      meta: {
        title: "Send the same-day reminder",
        description: `Sends "Practice today" or "Show today", with the event's name, to every phone the member turned reminders on for.
- Sends nothing when the practice or show was removed, or the member left the band.
- Sends nothing when the member switched this reminder off or changed its time after it was lined up.
- Never sends the same reminder twice.
- Forgets a phone that no longer accepts notifications.`,
        branches: [{ id: "wants-same-day", description: "The member wants a reminder on the day" }],
      },
    });
  }
});
