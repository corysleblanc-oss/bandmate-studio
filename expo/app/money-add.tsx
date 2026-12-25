import { router } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DateField, SegmentedControl } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { addLedgerEntry } from "@/lib/api.gen";
import { success, tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { CATEGORIES, dayOf, type MoneyKind, parseAmount } from "@/lib/money";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View className="gap-stack">
      <Text className="text-[13px] font-semibold uppercase leading-[18px] text-muted-foreground">{label}</Text>
      {children}
    </View>
  );
}

export default function AddMoneyScreen() {
  const insets = useSafeAreaInsets();
  const [kind, setKind] = useState<MoneyKind>("income");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<string>(CATEGORIES.income[0]);
  const [note, setNote] = useState("");
  const [date, setDate] = useState(() => new Date());
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const save = async () => {
    const amountCents = parseAmount(amount);
    if (amountCents === undefined) return setProblem("Write the amount as a number, like 40 or 125.50.");
    setBusy(true);
    setProblem(null);
    try {
      const trimmed = note.trim();
      await addLedgerEntry({ kind, amountCents, category, day: dayOf(date), ...(trimmed ? { note: trimmed } : {}) });
      success();
      router.back();
    } catch {
      setProblem("That didn't save. Check your connection and try again.");
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        // The number pad has no Done key, so dragging the form puts the keyboard away to reach the save button.
        keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: insets.bottom + 32, gap: 32 }, readable]}
      >
        <View className="gap-inset">
          <SegmentedControl<MoneyKind>
            options={[
              { value: "income", label: "Money in" },
              { value: "expense", label: "Money out" },
            ]}
            value={kind}
            onChange={(next) => {
              setKind(next);
              setCategory(CATEGORIES[next][0]);
            }}
          />
          <Field label="Amount">
            <Input
              autoFocus
              value={amount}
              onChangeText={setAmount}
              placeholder="0.00"
              keyboardType="decimal-pad"
              accessibilityLabel="Amount in dollars"
              maxLength={14}
              className="text-[22px]"
            />
          </Field>
          <Field label={kind === "income" ? "From" : "For"}>
            <View className="flex-row flex-wrap gap-stack">
              {CATEGORIES[kind].map((name) => {
                const selected = name === category;
                return (
                  <Pressable
                    key={name}
                    accessibilityRole="radio"
                    aria-checked={selected}
                    onPress={() => {
                      tick();
                      setCategory(name);
                    }}
                    className={`min-h-[44px] min-w-[44px] items-center justify-center rounded-control px-4 ${selected ? "bg-primary" : "bg-secondary active:opacity-80"}`}
                  >
                    <Text className={`text-[15px] leading-5 ${selected ? "font-semibold text-primary-foreground" : "text-foreground"}`}>{name}</Text>
                  </Pressable>
                );
              })}
            </View>
          </Field>
          <DateField label="Date" value={date} onChange={setDate} />
          <Field label="Note">
            <Input
              value={note}
              onChangeText={setNote}
              placeholder={kind === "income" ? "Friday at The Anchor" : "New strings and a cable"}
              accessibilityLabel="Note"
              maxLength={200}
            />
          </Field>
        </View>

        <View className="gap-item">
          {problem ? <Text className="text-[15px] leading-5 text-destructive">{problem}</Text> : null}
          <Button className="min-h-[52px]" onPress={() => void save()} disabled={busy}>
            {busy ? "Saving…" : kind === "income" ? "Add money in" : "Add money out"}
          </Button>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
