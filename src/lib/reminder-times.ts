// When a member's reminders for one practice or show are due. Pure, so the rules have tests.

export type MemberReminderSettings = {
  practices: boolean;
  shows: boolean;
  dayBefore: boolean;
  sameDay: boolean;
  /** Minutes after midnight, in the member's own time zone. */
  dayBeforeMinutes: number;
  sameDayMinutes: number;
};

export type ReminderMoment = "before" | "day";
/** Each moment as milliseconds since the epoch, or null when the member does not want it. */
export type ReminderPlan = { beforeAt: number | null; dayAt: number | null };

/** How far `timeZone` is ahead of UTC at `utcMs`, in milliseconds. */
function zoneOffsetMs(utcMs: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(utcMs));
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const shown = Date.UTC(part("year"), part("month") - 1, part("day"), part("hour"), part("minute"), part("second"));
  return shown - Math.floor(utcMs / 1000) * 1000;
}

/** The instant a wall-clock time (a calendar day plus minutes after midnight) happens in `timeZone`. */
export function zonedTime(day: string, offsetDays: number, minutes: number, timeZone: string): number {
  const [y = 1970, m = 1, d = 1] = day.split("-").map(Number);
  const wall = Date.UTC(y, m - 1, d + offsetDays, Math.floor(minutes / 60), minutes % 60);
  // Two passes settle the offset on days when the clocks change.
  const first = wall - zoneOffsetMs(wall, timeZone);
  return wall - zoneOffsetMs(first, timeZone);
}

export function isTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

/** The day-before and same-day moments this member wants for this event, whether or not they have passed. */
export function reminderPlan(
  event: { day: string; kind: string },
  settings: MemberReminderSettings,
  timeZone: string,
): ReminderPlan {
  const wanted = event.kind === "practice" ? settings.practices : event.kind === "show" ? settings.shows : false;
  if (!wanted) return { beforeAt: null, dayAt: null };
  return {
    beforeAt: settings.dayBefore ? zonedTime(event.day, -1, settings.dayBeforeMinutes, timeZone) : null,
    dayAt: settings.sameDay ? zonedTime(event.day, 0, settings.sameDayMinutes, timeZone) : null,
  };
}

/** The plan with every moment at or before `now` left out: a reminder is never sent late. */
export function upcoming(plan: ReminderPlan, now: number): ReminderPlan {
  return {
    beforeAt: plan.beforeAt !== null && plan.beforeAt > now ? plan.beforeAt : null,
    dayAt: plan.dayAt !== null && plan.dayAt > now ? plan.dayAt : null,
  };
}

/** What the notification says, matching the store app's wording. */
export function reminderText(event: { kind: string; title: string }, moment: ReminderMoment) {
  const label = event.kind === "show" ? "Show" : "Practice";
  return { title: `${label} ${moment === "before" ? "tomorrow" : "today"}`, body: event.title };
}
