import { SymbolView } from "expo-symbols";
import { useMemo } from "react";
import { Pressable, Text, View } from "react-native";

import { deviceFirstWeekday } from "@/components/ui/MonthGrid";
import { tick } from "@/lib/haptics";
import { symbolProps } from "@/lib/symbols";
import { display, useThemeColors } from "@/lib/theme";

export type YearMonth = { year: number; month: number };
export type Lamp = "free" | "busy" | "none";
export type DayInfo = { lamps: Lamp[]; event: "show" | "practice" | null };

export const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const MONTHS = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"];
const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
const LONG = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" });

type Props = {
  month: YearMonth;
  onMonth: (month: YearMonth) => void;
  selected: string;
  onSelect: (key: string) => void;
  days: Readonly<Record<string, DayInfo>>;
  todayKey: string;
};

/** The band's month: under each date, one lamp per member, lit when they are in. */
export function LineupCalendar({ month, onMonth, selected, onSelect, days, todayKey }: Props) {
  const c = useThemeColors();
  const first = useMemo(() => deviceFirstWeekday(), []);
  const weeks = useMemo(() => {
    const lead = (new Date(month.year, month.month, 1).getDay() - first + 7) % 7;
    const count = new Date(month.year, month.month + 1, 0).getDate();
    const cells: (Date | null)[] = Array.from({ length: lead }, () => null);
    for (let d = 1; d <= count; d++) cells.push(new Date(month.year, month.month, d));
    while (cells.length % 7 !== 0) cells.push(null);
    return Array.from({ length: cells.length / 7 }, (_, r) => cells.slice(r * 7, r * 7 + 7));
  }, [month, first]);

  const step = (n: number) => {
    const d = new Date(month.year, month.month + n, 1);
    tick();
    onMonth({ year: d.getFullYear(), month: d.getMonth() });
  };

  return (
    <View>
      <View className="flex-row items-end px-margin">
        <View className="flex-1" accessible accessibilityRole="header" accessibilityLabel={`${MONTHS[month.month]} ${month.year}`}>
          <Text className="text-[13px] font-semibold leading-[18px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
            {month.year}
          </Text>
          <Text className="text-foreground" style={{ fontFamily: display, fontSize: 52, lineHeight: 60, letterSpacing: -0.5 }}>
            {MONTHS[month.month]}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          onPress={() => step(-1)}
          className="h-[48px] w-[48px] items-center justify-center rounded-control active:bg-secondary"
        >
          <SymbolView {...symbolProps("chevron.left", { weight: "semibold" })} size={20} tintColor={c.primary} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next month"
          onPress={() => step(1)}
          className="-mr-[12px] h-[48px] w-[48px] items-center justify-center rounded-control active:bg-secondary"
        >
          <SymbolView {...symbolProps("chevron.right", { weight: "semibold" })} size={20} tintColor={c.primary} />
        </Pressable>
      </View>

      <View className="mt-item flex-row px-[12px]" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {Array.from({ length: 7 }, (_, i) => (
          <Text key={i} className="flex-1 text-center text-[13px] font-semibold leading-[18px] text-muted-foreground">
            {WEEKDAYS[(first + i) % 7]}
          </Text>
        ))}
      </View>

      <View className="mt-inline px-[12px]">
        {weeks.map((week, row) => (
          <View key={row} className="flex-row">
            {week.map((date, col) => {
              if (!date) return <View key={col} className="flex-1" style={{ height: 58 }} />;
              const key = dayKey(date);
              const info = days[key];
              const isSelected = key === selected;
              const isToday = key === todayKey;
              const lamps = info?.lamps ?? [];
              const free = lamps.filter((l) => l === "free").length;
              const busy = lamps.filter((l) => l === "busy").length;
              const show = info?.event === "show";
              const practice = info?.event === "practice";
              const label = [
                LONG.format(date),
                isToday ? "today" : null,
                show ? "show" : practice ? "practice" : null,
                lamps.length > 0 ? `${free} in, ${busy} out` : null,
              ]
                .filter(Boolean)
                .join(", ");
              return (
                <Pressable
                  key={col}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => {
                    if (!isSelected) tick();
                    onSelect(key);
                  }}
                  className="flex-1 items-center justify-center rounded-control active:bg-secondary"
                  style={{ height: 58, backgroundColor: isSelected ? c.secondary : undefined }}
                >
                  <View
                    className="h-[30px] w-[30px] items-center justify-center rounded-full"
                    style={{
                      backgroundColor: show ? c.primary : undefined,
                      borderWidth: practice ? 1.5 : 0,
                      borderColor: c.primary,
                    }}
                  >
                    <Text
                      allowFontScaling={false}
                      style={{
                        fontSize: 16,
                        lineHeight: 20,
                        fontVariant: ["tabular-nums"],
                        fontWeight: isToday || isSelected || show ? "700" : "400",
                        color: show ? c.primaryForeground : isToday ? c.primary : c.foreground,
                      }}
                    >
                      {date.getDate()}
                    </Text>
                  </View>
                  <View className="mt-[5px] h-[6px] flex-row items-center justify-center" style={{ gap: 3 }}>
                    {lamps.length <= 7 ? (
                      lamps.map((lamp, i) => (
                        <View
                          key={i}
                          style={{
                            width: 5,
                            height: 5,
                            borderRadius: 2.5,
                            backgroundColor: lamp === "free" ? c.primary : lamp === "busy" ? c.mutedForeground : c.border,
                            opacity: lamp === "busy" ? 0.7 : 1,
                          }}
                        />
                      ))
                    ) : (
                      <View style={{ width: 26, height: 4, borderRadius: 2, backgroundColor: c.border, overflow: "hidden" }}>
                        <View style={{ width: (26 * free) / lamps.length, height: 4, backgroundColor: c.primary }} />
                      </View>
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}
