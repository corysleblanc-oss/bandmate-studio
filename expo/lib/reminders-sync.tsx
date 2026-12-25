import { router, useRootNavigationState } from "expo-router";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { AppState } from "react-native";

import { getReminders, setReminderSettings } from "./api.gen";
import { useBand } from "./band";
import { defineNotifications } from "./os/notifications";
import { DEFAULT_SETTINGS, planReminders, type ReminderEvent, type ReminderSettings } from "./reminders";

/** The app's only notifications: one kind per switch, so Android's own settings match the app's. */
export const reminderNotifications = defineNotifications({
  practice: { label: "Practice reminders" },
  show: { label: "Show reminders" },
});

type State = { settings: ReminderSettings; events: ReminderEvent[]; loaded: boolean };
const EMPTY: State = { settings: DEFAULT_SETTINGS, events: [], loaded: false };

let state: State = EMPTY;
let latest = 0;
const listeners = new Set<() => void>();
const set = (next: State) => {
  state = next;
  listeners.forEach((l) => l());
};

const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Reads the band's upcoming dates and this member's choices again; call it after the calendar changes. */
export async function refreshReminders() {
  const request = ++latest;
  try {
    const result = await getReminders({ from: todayKey() });
    if (request === latest) set({ settings: result.settings, events: result.events, loaded: true });
  } catch {
    // Keep what is already planned; the next foreground tries again.
  }
}

/** Flips a switch at once and saves it; throws after putting the old value back when the save fails. */
export async function saveReminderSettings(patch: Partial<ReminderSettings>) {
  const before = state.settings;
  set({ ...state, settings: { ...before, ...patch } });
  try {
    const saved = await setReminderSettings(patch);
    set({ ...state, settings: saved });
  } catch (error) {
    set({ ...state, settings: before });
    throw error;
  }
}

export function useReminders(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}

/** Mounted once under BandProvider: keeps the phone's pending reminders equal to the calendar and the switches. */
export function RemindersSync() {
  const { status, band } = useBand();
  const { settings, events } = useReminders();
  const navigationReady = useRootNavigationState()?.key != null;
  const [openDay, setOpenDay] = useState<string | null>(null);
  const bandId = status === "ready" ? (band?.id ?? null) : null;

  useEffect(() => {
    if (!bandId) {
      // Signed out or left the band: nothing stays scheduled.
      latest++;
      set(EMPTY);
      return;
    }
    // Another band was opened: its own choices and dates replace the last band's.
    latest++;
    set(EMPTY);
    void refreshReminders();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") void refreshReminders();
    });
    return () => sub.remove();
  }, [bandId]);

  const planned = useMemo(
    () =>
      planReminders(events, settings, new Date()).map((r) => ({
        id: r.id,
        kind: r.kind,
        title: r.title,
        body: r.body,
        at: r.at,
        data: { day: r.day },
      })),
    [events, settings],
  );
  reminderNotifications.useSchedule(planned);

  const open = (e: { action: string; data: Record<string, unknown> }) => {
    if (e.action === "open" && typeof e.data.day === "string") setOpenDay(e.data.day);
  };
  reminderNotifications.useAction("practice", open);
  reminderNotifications.useAction("show", open);

  useEffect(() => {
    if (!openDay || !navigationReady || !bandId) return;
    router.navigate({ pathname: "/", params: { day: openDay } });
    setOpenDay(null);
  }, [openDay, navigationReady, bandId]);

  return null;
}
