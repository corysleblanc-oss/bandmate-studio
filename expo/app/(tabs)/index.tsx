import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";

import { type DayInfo, dayKey, type Lamp, LineupCalendar, type YearMonth } from "@/components/LineupCalendar";
import { NotificationPrimer } from "@/components/os/NotificationPrimer";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { addDayNote, addEvent, deleteDayNote, deleteEvent, getCalendar, type GetCalendarOutput, setAvailability } from "@/lib/api.gen";
import { initials, useBand } from "@/lib/band";
import { impact, tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { refreshReminders, useReminders } from "@/lib/reminders-sync";
import { keyboardScrollProps } from "@/lib/motion";
import { useTabScreenInsets } from "@/lib/screen";
import { symbolProps } from "@/lib/symbols";
import { display, useThemeColors } from "@/lib/theme";
import { useUndoableDelete } from "@/lib/undo";

const DAY_TITLE = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short" });
const SHORT_DAY = new Intl.DateTimeFormat(undefined, { weekday: "long", day: "numeric" });
const parseKey = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
};

export default function CalendarScreen() {
  const c = useThemeColors();
  const pad = useTabScreenInsets();
  const toast = useToast();
  const undoable = useUndoableDelete();
  const { band, members, myUserId } = useBand();
  const today = useMemo(() => new Date(), []);
  const todayKey = dayKey(today);
  const [month, setMonth] = useState<YearMonth>({ year: today.getFullYear(), month: today.getMonth() });
  const [selected, setSelected] = useState(todayKey);
  const [data, setData] = useState<GetCalendarOutput | null>(null);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [note, setNote] = useState("");
  const [adding, setAdding] = useState<"practice" | "show" | null>(null);
  const [eventTitle, setEventTitle] = useState("");
  const latest = useRef(0);
  const reminders = useReminders();
  const { day: openDay } = useLocalSearchParams<{ day?: string }>();

  // A tapped reminder opens the calendar on its day.
  useEffect(() => {
    if (!openDay || !/^\d{4}-\d{2}-\d{2}$/.test(openDay)) return;
    const date = parseKey(openDay);
    setMonth((m) => {
      if (m.year === date.getFullYear() && m.month === date.getMonth()) return m;
      setData(null);
      return { year: date.getFullYear(), month: date.getMonth() };
    });
    setSelected(openDay);
    router.setParams({ day: undefined });
  }, [openDay]);

  const load = useCallback(async (m: YearMonth) => {
    const request = ++latest.current;
    try {
      const result = await getCalendar({
        from: dayKey(new Date(m.year, m.month, 1)),
        to: dayKey(new Date(m.year, m.month + 1, 0)),
      });
      if (request !== latest.current) return;
      setData(result);
      setFailed(false);
    } catch {
      if (request === latest.current) setFailed(true);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load(month);
    }, [load, month]),
  );

  const changeMonth = (next: YearMonth) => {
    setMonth(next);
    setData(null);
    const sameAsToday = next.year === today.getFullYear() && next.month === today.getMonth();
    setSelected(sameAsToday ? todayKey : dayKey(new Date(next.year, next.month, 1)));
  };

  const days = useMemo(() => {
    const out: Record<string, DayInfo> = {};
    if (!data) return out;
    const byDay = new Map<string, Map<string, string>>();
    for (const a of data.availability) {
      if (!byDay.has(a.day)) byDay.set(a.day, new Map());
      byDay.get(a.day)?.set(a.userId, a.status);
    }
    const keys = new Set<string>([...byDay.keys(), ...data.events.map((e) => e.day)]);
    for (const key of keys) {
      const answers = byDay.get(key);
      const lamps: Lamp[] = answers
        ? members.map((m) => {
            const status = answers.get(m.userId);
            return status === "free" ? "free" : status === "busy" ? "busy" : "none";
          })
        : [];
      const events = data.events.filter((e) => e.day === key);
      out[key] = {
        lamps,
        event: events.some((e) => e.kind === "show") ? "show" : events.length > 0 ? "practice" : null,
      };
    }
    return out;
  }, [data, members]);

  // The next night every member has said they are in.
  const allIn = useMemo(() => {
    if (members.length < 2) return null;
    return (
      Object.keys(days)
        .filter((key) => key >= todayKey && days[key]?.lamps.every((l) => l === "free") && (days[key]?.lamps.length ?? 0) > 0)
        .sort()[0] ?? null
    );
  }, [days, members.length, todayKey]);

  const mine = data?.availability.find((a) => a.day === selected && a.userId === myUserId)?.status ?? null;
  const dayEvents = data?.events.filter((e) => e.day === selected) ?? [];
  const dayNotes = data?.notes.filter((n) => n.day === selected) ?? [];
  const nameOf = (userId: string) => members.find((m) => m.userId === userId)?.displayName ?? "Former member";

  const answer = async (status: "free" | "busy") => {
    if (!data || !myUserId) return;
    const next = mine === status ? "clear" : status;
    impact();
    const before = data;
    const rest = data.availability.filter((a) => !(a.day === selected && a.userId === myUserId));
    setData({
      ...data,
      availability: next === "clear" ? rest : [...rest, { day: selected, userId: myUserId, status: next }],
    });
    try {
      await setAvailability({ day: selected, status: next });
    } catch {
      setData(before);
      toast.show({ message: "Couldn't save your answer. Try again." });
    }
  };

  const sendNote = async () => {
    const body = note.trim();
    if (!body || !data) return;
    setNote("");
    try {
      const saved = await addDayNote({ day: selected, body });
      setData((d) => (d ? { ...d, notes: [...d.notes, saved] } : d));
    } catch {
      setNote(body);
      toast.show({ message: "Couldn't save the note. Try again." });
    }
  };

  const saveEvent = async () => {
    const title = eventTitle.trim();
    if (!title || !adding) return;
    const kind = adding;
    setAdding(null);
    setEventTitle("");
    try {
      const saved = await addEvent({ day: selected, kind, title });
      setData((d) => (d ? { ...d, events: [...d.events, saved] } : d));
      void refreshReminders();
    } catch {
      toast.show({ message: `Couldn't add the ${kind}. Try again.` });
    }
  };

  const selectedDate = parseKey(selected);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <ScrollView
        {...keyboardScrollProps}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[{ paddingTop: pad.paddingTop, paddingBottom: pad.paddingBottom }, readable]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={c.primary}
            onRefresh={async () => {
              setRefreshing(true);
              await load(month);
              setRefreshing(false);
            }}
          />
        }
      >
        <Text className="px-margin text-[13px] font-semibold uppercase leading-[18px] text-primary" numberOfLines={1}>
          {band?.name}
        </Text>
        <LineupCalendar month={month} onMonth={changeMonth} selected={selected} onSelect={setSelected} days={days} todayKey={todayKey} />

        {failed && !data ? (
          <View className="mt-group items-start gap-item px-margin">
            <Text className="text-[17px] leading-[22px] text-foreground">The calendar didn't load.</Text>
            <Button variant="tinted" onPress={() => void load(month)}>
              Try again
            </Button>
          </View>
        ) : null}

        {allIn && allIn !== selected ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              tick();
              setSelected(allIn);
            }}
            className="mx-margin mt-item min-h-[44px] flex-row items-center gap-stack rounded-control bg-primary/15 px-inset active:bg-primary/20"
          >
            <SymbolView {...symbolProps("bolt")} size={16} tintColor={c.primary} />
            <Text className="flex-1 text-[15px] font-semibold leading-5 text-primary">
              Everyone's in on {SHORT_DAY.format(parseKey(allIn))}
            </Text>
          </Pressable>
        ) : null}

        <View className="mt-group px-margin">
          <Text accessibilityRole="header" className="text-foreground" style={{ fontFamily: display, fontSize: 34, lineHeight: 40 }}>
            {DAY_TITLE.format(selectedDate).toUpperCase()}
          </Text>

          <View className="mt-item flex-row gap-stack">
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: mine === "free", disabled: !data }}
              disabled={!data}
              onPress={() => void answer("free")}
              className={`min-h-[52px] flex-1 items-center justify-center rounded-control active:opacity-80 ${mine === "free" ? "bg-primary" : "bg-secondary"}`}
            >
              <Text className={`text-[17px] font-semibold ${mine === "free" ? "text-primary-foreground" : "text-foreground"}`}>I'm in</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: mine === "busy", disabled: !data }}
              disabled={!data}
              onPress={() => void answer("busy")}
              className={`min-h-[52px] flex-1 items-center justify-center rounded-control active:opacity-80 ${mine === "busy" ? "bg-foreground" : "bg-secondary"}`}
            >
              <Text className={`text-[17px] font-semibold ${mine === "busy" ? "text-background" : "text-foreground"}`}>Can't make it</Text>
            </Pressable>
          </View>

          <View className="mt-inset flex-row flex-wrap gap-item">
            {members.map((m) => {
              const status = data?.availability.find((a) => a.day === selected && a.userId === m.userId)?.status ?? null;
              return (
                <View
                  key={m.userId}
                  className="w-[56px] items-center"
                  accessible
                  accessibilityLabel={`${m.displayName}: ${status === "free" ? "in" : status === "busy" ? "can't make it" : "no answer yet"}`}
                >
                  <View
                    className="h-[44px] w-[44px] items-center justify-center rounded-full"
                    style={{
                      backgroundColor: status === "free" ? c.primary : status === "busy" ? c.secondary : undefined,
                      borderWidth: status ? 0 : 1,
                      borderColor: c.border,
                    }}
                  >
                    <Text
                      allowFontScaling={false}
                      style={{
                        fontFamily: display,
                        fontSize: 18,
                        lineHeight: 22,
                        color: status === "free" ? c.primaryForeground : c.mutedForeground,
                        textDecorationLine: status === "busy" ? "line-through" : "none",
                      }}
                    >
                      {initials(m.displayName)}
                    </Text>
                  </View>
                  <Text className="mt-inline text-[13px] leading-[18px] text-muted-foreground" numberOfLines={1}>
                    {m.isMe ? "You" : m.displayName.split(" ")[0]}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>

        <View className="mt-group px-margin">
          <Text accessibilityRole="header" className="text-[13px] font-semibold uppercase leading-[18px] text-muted-foreground">
            On this day
          </Text>
          {dayEvents.map((event, i) => (
            <View
              key={event.id}
              className={`min-h-[52px] flex-row items-center ${i > 0 ? "border-t-hairline border-border" : ""}`}
            >
              <Text
                className={event.kind === "show" ? "text-primary" : "text-foreground"}
                style={{ fontFamily: display, fontSize: 17, lineHeight: 22, width: 92 }}
              >
                {event.kind === "show" ? "SHOW" : "PRACTICE"}
              </Text>
              <Text className="flex-1 text-[17px] leading-[22px] text-foreground">{event.title}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove ${event.title}`}
                className="-mr-[10px] h-[44px] w-[44px] items-center justify-center rounded-full active:bg-secondary"
                onPress={() =>
                  undoable({
                    message: `${event.kind === "show" ? "Show" : "Practice"} removed`,
                    hide: () => setData((d) => (d ? { ...d, events: d.events.filter((e) => e.id !== event.id) } : d)),
                    restore: () => setData((d) => (d ? { ...d, events: [...d.events, event] } : d)),
                    commit: () => deleteEvent({ id: event.id }).then(() => refreshReminders()),
                  })
                }
              >
                <SymbolView {...symbolProps("xmark")} size={16} tintColor={c.mutedForeground} />
              </Pressable>
            </View>
          ))}
          {adding ? (
            <View className="mt-stack gap-stack">
              <Input
                autoFocus
                placeholder={adding === "show" ? "Where and when, like The Roxy, 9pm" : "Where and when, like Jo's garage, 7pm"}
                value={eventTitle}
                onChangeText={setEventTitle}
                onSubmitEditing={() => void saveEvent()}
                returnKeyType="done"
                accessibilityLabel={`${adding} details`}
              />
              <View className="flex-row gap-stack">
                <Button className="flex-1" onPress={() => void saveEvent()}>
                  {adding === "show" ? "Add show" : "Add practice"}
                </Button>
                <Button
                  variant="ghost"
                  onPress={() => {
                    setAdding(null);
                    setEventTitle("");
                  }}
                >
                  Cancel
                </Button>
              </View>
            </View>
          ) : (
            <View className="mt-stack flex-row gap-stack">
              <Button variant="tinted" className="flex-1" onPress={() => setAdding("practice")}>
                Add practice
              </Button>
              <Button variant="tinted" className="flex-1" onPress={() => setAdding("show")}>
                Add show
              </Button>
            </View>
          )}
        </View>

        <View className="mt-group px-margin">
          <Text accessibilityRole="header" className="text-[13px] font-semibold uppercase leading-[18px] text-muted-foreground">
            Notes
          </Text>
          {dayNotes.map((n, i) => (
            <View key={n.id} className={`flex-row items-start py-item ${i > 0 ? "border-t-hairline border-border" : ""}`}>
              <View className="flex-1">
                <Text className="text-[13px] font-semibold leading-[18px] text-muted-foreground">
                  {n.userId === myUserId ? "You" : nameOf(n.userId)}
                </Text>
                <Text className="text-[17px] leading-[22px] text-foreground">{n.body}</Text>
              </View>
              {n.userId === myUserId ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Remove note"
                  className="-mr-[10px] h-[44px] w-[44px] items-center justify-center rounded-full active:bg-secondary"
                  onPress={() =>
                    undoable({
                      message: "Note removed",
                      hide: () => setData((d) => (d ? { ...d, notes: d.notes.filter((x) => x.id !== n.id) } : d)),
                      restore: () => setData((d) => (d ? { ...d, notes: [...d.notes, n].sort((a, b) => a.createdAt.localeCompare(b.createdAt)) } : d)),
                      commit: () => deleteDayNote({ id: n.id }),
                    })
                  }
                >
                  <SymbolView {...symbolProps("xmark")} size={16} tintColor={c.mutedForeground} />
                </Pressable>
              ) : null}
            </View>
          ))}
          <View className="mt-stack flex-row items-end gap-stack">
            <Input
              className="flex-1"
              placeholder="Add a note for this day"
              value={note}
              onChangeText={setNote}
              multiline
              accessibilityLabel="Note for this day"
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Save note"
              disabled={!note.trim()}
              onPress={() => void sendNote()}
              className="h-[44px] w-[44px] items-center justify-center rounded-full bg-primary active:opacity-80"
              style={{ opacity: note.trim() ? 1 : 0.35 }}
            >
              <SymbolView {...symbolProps("arrow.up", { weight: "bold" })} size={18} tintColor={c.primaryForeground} />
            </Pressable>
          </View>
        </View>
      </ScrollView>
      <NotificationPrimer
        when={reminders.events.length > 0}
        symbol="bell.badge"
        title="Get a heads-up before you play"
        body="BandBase can remind you the evening before and the morning of each practice and show. You choose which ones on the Band tab."
      />
    </KeyboardAvoidingView>
  );
}
