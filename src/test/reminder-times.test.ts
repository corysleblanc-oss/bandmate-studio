import { describe, expect, it } from "vitest";

import { reminderPlan, reminderText, upcoming, zonedTime } from "@/lib/reminder-times";

const defaults = { practices: true, shows: true, dayBefore: true, sameDay: true, dayBeforeMinutes: 18 * 60, sameDayMinutes: 9 * 60 };

describe("reminder times", () => {
  it("sends at 6:00 PM the day before and 9:00 AM on the day, in the member's own time zone", () => {
    // Halifax is four hours behind UTC in winter.
    const plan = reminderPlan({ day: "2027-01-16", kind: "practice" }, defaults, "America/Halifax");
    expect(new Date(plan.beforeAt!).toISOString()).toBe("2027-01-15T22:00:00.000Z");
    expect(new Date(plan.dayAt!).toISOString()).toBe("2027-01-16T13:00:00.000Z");
  });

  it("uses the times a member picked", () => {
    const plan = reminderPlan({ day: "2027-01-16", kind: "show" }, { ...defaults, dayBeforeMinutes: 20 * 60 + 30, sameDayMinutes: 7 * 60 + 15 }, "Europe/Berlin");
    expect(new Date(plan.beforeAt!).toISOString()).toBe("2027-01-15T19:30:00.000Z");
    expect(new Date(plan.dayAt!).toISOString()).toBe("2027-01-16T06:15:00.000Z");
  });

  it("keeps the wall-clock time across a clock change", () => {
    // Clocks in Halifax go forward on 14 March 2027: 9:00 AM that day is three hours behind UTC.
    expect(new Date(zonedTime("2027-03-14", 0, 9 * 60, "America/Halifax")).toISOString()).toBe("2027-03-14T12:00:00.000Z");
  });

  it("plans nothing for a kind or a moment the member switched off", () => {
    expect(reminderPlan({ day: "2027-01-16", kind: "show" }, { ...defaults, shows: false }, "UTC")).toEqual({ beforeAt: null, dayAt: null });
    expect(reminderPlan({ day: "2027-01-16", kind: "practice" }, { ...defaults, dayBefore: false }, "UTC").beforeAt).toBeNull();
  });

  it("never plans a reminder whose time has passed", () => {
    const plan = reminderPlan({ day: "2027-01-16", kind: "practice" }, defaults, "UTC");
    const afterEvening = Date.parse("2027-01-15T18:00:00.000Z");
    expect(upcoming(plan, afterEvening)).toEqual({ beforeAt: null, dayAt: plan.dayAt });
  });

  it("words the notification like the store app", () => {
    expect(reminderText({ kind: "show", title: "The Anchor" }, "before")).toEqual({ title: "Show tomorrow", body: "The Anchor" });
    expect(reminderText({ kind: "practice", title: "Full run-through" }, "day")).toEqual({ title: "Practice today", body: "Full run-through" });
  });
});
