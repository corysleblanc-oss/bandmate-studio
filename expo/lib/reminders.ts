/** Which reminders one member wants, and the plan they turn into. Pure: no React Native imports. */
export type ReminderSettings = { practices: boolean; shows: boolean; dayBefore: boolean; sameDay: boolean };
export type ReminderEvent = { id: string; day: string; kind: string; title: string };
export type Reminder = {
  id: string;
  kind: "practice" | "show";
  title: string;
  body: string;
  at: Date;
  /** The event's day, YYYY-MM-DD, so a tap can open it. */
  day: string;
};

export const DEFAULT_SETTINGS: ReminderSettings = { practices: true, shows: true, dayBefore: true, sameDay: true };

/** The evening before, and the morning of, in the phone's own time. */
export const DAY_BEFORE_HOUR = 18;
export const SAME_DAY_HOUR = 9;
/** iOS keeps at most 64 pending notifications per app; stay well under it. */
export const MAX_REMINDERS = 40;

function at(day: string, offsetDays: number, hour: number): Date {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, (d ?? 1) + offsetDays, hour, 0, 0, 0);
}

/** The reminders still ahead of `now` for these events, soonest first. */
export function planReminders(events: ReminderEvent[], settings: ReminderSettings, now: Date): Reminder[] {
  const out: Reminder[] = [];
  for (const event of events) {
    const kind = event.kind === "practice" ? "practice" : event.kind === "show" ? "show" : null;
    if (!kind) continue;
    if (kind === "practice" ? !settings.practices : !settings.shows) continue;
    const label = kind === "show" ? "Show" : "Practice";
    const moments = [
      settings.dayBefore ? { key: "before", when: at(event.day, -1, DAY_BEFORE_HOUR), title: `${label} tomorrow` } : null,
      settings.sameDay ? { key: "day", when: at(event.day, 0, SAME_DAY_HOUR), title: `${label} today` } : null,
    ];
    for (const moment of moments) {
      if (!moment || moment.when.getTime() <= now.getTime()) continue;
      out.push({ id: `${event.id}:${moment.key}`, kind, title: moment.title, body: event.title, at: moment.when, day: event.day });
    }
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime() || a.id.localeCompare(b.id)).slice(0, MAX_REMINDERS);
}
