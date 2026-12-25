import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { FlatList, Pressable, RefreshControl, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { deleteLedgerEntry, getLedger, type GetLedgerOutput } from "@/lib/api.gen";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { dayOf, formatMoney, type Totals, withEntry } from "@/lib/money";
import { display, useThemeColors } from "@/lib/theme";
import { useToastClearance } from "@/lib/toast-clearance";
import { useUndoableDelete } from "@/lib/undo";

type Entry = GetLedgerOutput["entries"][number];

const DAY = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" });
const MONTH = new Intl.DateTimeFormat(undefined, { month: "long" });
const dayText = (day: string) => {
  const [y = 0, m = 1, d = 1] = day.split("-").map(Number);
  return DAY.format(new Date(y, m - 1, d));
};

export default function MoneyScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const undoable = useUndoableDelete();
  // The bar holding the add button stands 76 pt above the bottom edge; toasts rise above it.
  useToastClearance(76);
  const month = dayOf(new Date()).slice(0, 7);
  const [totals, setTotals] = useState<Totals | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [more, setMore] = useState(false);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  // Entries waiting out their Undo offer stay hidden, and out of the totals, even when the list is read again.
  const hidden = useRef(new Map<string, Entry>());

  const load = useCallback(async () => {
    try {
      const data = await getLedger({ month });
      // The totals still count every entry waiting out its Undo, whichever page it sits on.
      let next: Totals = data;
      for (const e of hidden.current.values()) next = withEntry(next, e, month, -1);
      const shown = data.entries.filter((e) => !hidden.current.has(e.id));
      setTotals({ balanceCents: next.balanceCents, monthInCents: next.monthInCents, monthOutCents: next.monthOutCents });
      setEntries(shown);
      setMore(data.more);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [month]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const loadMore = async () => {
    if (!more || loadingMore) return;
    setLoadingMore(true);
    try {
      const data = await getLedger({ month, offset: entries.length + hidden.current.size });
      setEntries((list) => {
        const have = new Set(list.map((e) => e.id));
        return [...list, ...data.entries.filter((e) => !have.has(e.id) && !hidden.current.has(e.id))];
      });
      setMore(data.more);
    } catch {
      // The button stays, so the member can ask again.
    } finally {
      setLoadingMore(false);
    }
  };

  const remove = (entry: Entry) => {
    const at = entries.findIndex((e) => e.id === entry.id);
    undoable({
      message: `${entry.category} removed`,
      hide: () => {
        hidden.current.set(entry.id, entry);
        setOpen(null);
        setEntries((list) => list.filter((e) => e.id !== entry.id));
        setTotals((t) => (t ? withEntry(t, entry, month, -1) : t));
      },
      restore: () => {
        hidden.current.delete(entry.id);
        setEntries((list) => (list.some((e) => e.id === entry.id) ? list : [...list.slice(0, at), entry, ...list.slice(at)]));
        setTotals((t) => (t ? withEntry(t, entry, month, 1) : t));
      },
      commit: async () => {
        await deleteLedgerEntry({ id: entry.id });
        hidden.current.delete(entry.id);
      },
    });
  };

  const header = (
    <View className="pb-group">
      <Text className="text-[13px] font-semibold uppercase leading-[18px] text-muted-foreground">Band balance</Text>
      {totals ? (
        <Text
          accessibilityRole="header"
          adjustsFontSizeToFit
          numberOfLines={1}
          className={totals.balanceCents < 0 ? "text-destructive" : "text-foreground"}
          style={{ fontFamily: display, fontSize: 72, lineHeight: 86, fontVariant: ["tabular-nums"] }}
        >
          {formatMoney(totals.balanceCents)}
        </Text>
      ) : failed ? (
        <View className="mt-stack items-start gap-item">
          <Text className="text-[17px] leading-[22px] text-foreground">The balance didn't load.</Text>
          <Button variant="tinted" onPress={() => void load()}>
            Try again
          </Button>
        </View>
      ) : (
        <View className="mt-stack h-[78px] w-[220px] rounded-control bg-muted" />
      )}
      {totals ? (
        <View className="mt-item flex-row gap-group">
          <View>
            <Text className="text-[13px] leading-[18px] text-muted-foreground">In, {MONTH.format(new Date())}</Text>
            <Text className="text-[17px] font-semibold leading-[22px] text-primary" style={{ fontVariant: ["tabular-nums"] }}>
              {formatMoney(totals.monthInCents)}
            </Text>
          </View>
          <View>
            <Text className="text-[13px] leading-[18px] text-muted-foreground">Out, {MONTH.format(new Date())}</Text>
            <Text className="text-[17px] font-semibold leading-[22px] text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
              {formatMoney(totals.monthOutCents)}
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );

  return (
    <View className="flex-1 bg-background">
      <FlatList<Entry>
        data={entries}
        keyExtractor={(e) => e.id}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: insets.bottom + 108 }, readable]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={c.primary}
            onRefresh={() => {
              setRefreshing(true);
              void load().finally(() => setRefreshing(false));
            }}
          />
        }
        ListHeaderComponent={header}
        ListEmptyComponent={
          totals ? (
            <Text className="text-[17px] leading-[22px] text-muted-foreground">
              Nothing logged yet. Add a gig payout, merch sales or what the band spent, and the balance keeps itself up to date.
            </Text>
          ) : undefined
        }
        ListFooterComponent={
          more ? (
            <Button variant="ghost" className="mt-item" disabled={loadingMore} onPress={() => void loadMore()}>
              {loadingMore ? "Loading…" : "Show earlier entries"}
            </Button>
          ) : undefined
        }
        renderItem={({ item, index }) => {
          const income = item.kind === "income";
          const expanded = open === item.id;
          return (
            <View className={index > 0 ? "border-t-hairline border-border" : ""}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                accessibilityLabel={`${item.category}, ${income ? "in" : "out"} ${formatMoney(item.amountCents)}, ${dayText(item.day)}`}
                onPress={() => {
                  tick();
                  setOpen(expanded ? null : item.id);
                }}
                className="min-h-[64px] flex-row items-center gap-item py-stack active:opacity-80"
              >
                <View className="flex-1">
                  <Text className="text-[17px] leading-[22px] text-foreground">{item.category}</Text>
                  <Text numberOfLines={expanded ? undefined : 1} className="text-[15px] leading-5 text-muted-foreground">
                    {item.note ?? dayText(item.day)}
                  </Text>
                </View>
                <Text
                  className={`text-[17px] font-semibold leading-[22px] ${income ? "text-primary" : "text-foreground"}`}
                  style={{ fontVariant: ["tabular-nums"] }}
                >
                  {income ? "+" : "−"}
                  {formatMoney(item.amountCents)}
                </Text>
              </Pressable>
              {expanded ? (
                <View className="flex-row items-center gap-item pb-item">
                  <Text className="flex-1 text-[15px] leading-5 text-muted-foreground">
                    {item.note ? `${dayText(item.day)}, added by ${item.addedBy}` : `Added by ${item.addedBy}`}
                  </Text>
                  <Button variant="ghost" onPress={() => remove(item)}>
                    Remove
                  </Button>
                </View>
              ) : null}
            </View>
          );
        }}
      />
      <View
        pointerEvents="box-none"
        className="absolute inset-x-0 bottom-0 bg-background px-margin pt-item"
        style={{ paddingBottom: insets.bottom + 12 }}
      >
        <View style={readable}>
          <Button className="min-h-[52px]" onPress={() => router.push("/money-add")}>
            Add money in or out
          </Button>
        </View>
      </View>
    </View>
  );
}
