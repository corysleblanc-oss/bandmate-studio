import { describe, expect, test } from "bun:test";

import { DEFAULT_SETTINGS, MAX_REMINDERS, planReminders } from "./reminders";

const practice = { id: "p1", day: "2027-01-15", kind: "practice", title: "Jo's garage, 7pm" };
const show = { id: "s1", day: "2027-01-20", kind: "show", title: "The Roxy, 9pm" };
const now = new Date(2027, 0, 10, 12, 0);

describe("planReminders", () => {
  test("a saved practice gets a reminder the evening before and the morning of", () => {
    const plan = planReminders([practice], DEFAULT_SETTINGS, now);
    expect(plan.map((r) => [r.title, r.body, r.at.getTime()])).toEqual([
      ["Practice tomorrow", "Jo's garage, 7pm", new Date(2027, 0, 14, 18, 0).getTime()],
      ["Practice today", "Jo's garage, 7pm", new Date(2027, 0, 15, 9, 0).getTime()],
    ]);
  });

  test("a member who turns practices off still gets show reminders", () => {
    const plan = planReminders([practice, show], { ...DEFAULT_SETTINGS, practices: false }, now);
    expect(plan.map((r) => r.kind)).toEqual(["show", "show"]);
  });

  test("a member who turns shows off still gets practice reminders", () => {
    const plan = planReminders([practice, show], { ...DEFAULT_SETTINGS, shows: false }, now);
    expect(plan.map((r) => r.kind)).toEqual(["practice", "practice"]);
  });

  test("turning off the evening before leaves only the morning of", () => {
    const plan = planReminders([show], { ...DEFAULT_SETTINGS, dayBefore: false }, now);
    expect(plan.map((r) => r.title)).toEqual(["Show today"]);
  });

  test("turning off the morning of leaves only the evening before", () => {
    const plan = planReminders([show], { ...DEFAULT_SETTINGS, sameDay: false }, now);
    expect(plan.map((r) => r.title)).toEqual(["Show tomorrow"]);
  });

  test("everything off means no reminders", () => {
    expect(planReminders([practice, show], { ...DEFAULT_SETTINGS, practices: false, shows: false }, now)).toEqual([]);
  });

  test("a member's own times replace 6:00 PM and 9:00 AM", () => {
    const plan = planReminders([practice], { ...DEFAULT_SETTINGS, dayBeforeMinutes: 20 * 60 + 30, sameDayMinutes: 7 * 60 + 15 }, now);
    expect(plan.map((r) => [r.title, r.at.getTime()])).toEqual([
      ["Practice tomorrow", new Date(2027, 0, 14, 20, 30).getTime()],
      ["Practice today", new Date(2027, 0, 15, 7, 15).getTime()],
    ]);
  });

  test("a moment that has already passed is not sent late", () => {
    const eveningBeforeGone = new Date(2027, 0, 14, 19, 0);
    expect(planReminders([practice], DEFAULT_SETTINGS, eveningBeforeGone).map((r) => r.title)).toEqual(["Practice today"]);
    expect(planReminders([practice], DEFAULT_SETTINGS, new Date(2027, 0, 15, 10, 0))).toEqual([]);
  });

  test("reminders come soonest first and stay under the phone's limit", () => {
    const many = Array.from({ length: 50 }, (_, i) => ({
      id: `e${i}`,
      day: `2027-03-${String((i % 28) + 1).padStart(2, "0")}`,
      kind: "practice",
      title: "Practice",
    }));
    const plan = planReminders([show, ...many, practice], DEFAULT_SETTINGS, now);
    expect(plan.length).toBe(MAX_REMINDERS);
    expect(plan[0]?.title).toBe("Practice tomorrow");
    expect(plan.every((r, i) => i === 0 || r.at.getTime() >= (plan[i - 1]?.at.getTime() ?? 0))).toBe(true);
  });
});
