import { router } from "expo-router";
import { useState } from "react";
import { Platform, Pressable, ScrollView, Share, Text, View } from "react-native";

import { DateField, Toggle } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { WebReminders } from "@/components/WebReminders";
import { useToast } from "@/components/ui/Toast";
import { deleteAccount, leaveBand } from "@/lib/api.gen";
import { initials, useBand } from "@/lib/band";
import { readable } from "@/lib/layout";
import { useNotificationPermission } from "@/lib/os/notifications";
import type { ReminderSettings } from "@/lib/reminders";
import { reminderNotifications, saveReminderSettings, useReminders } from "@/lib/reminders-sync";
import { useTabScreenInsets } from "@/lib/screen";
import { songsStore } from "@/lib/songs-store";
import { signOut } from "@/lib/supabase-auth";
import { display, useThemeColors } from "@/lib/theme";

const NEXT_TIME = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

const CLOCK = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
const asDate = (minutes: number) => new Date(2000, 0, 1, Math.floor(minutes / 60), minutes % 60);
const asMinutes = (date: Date) => date.getHours() * 60 + date.getMinutes();

export default function BandScreen() {
  const c = useThemeColors();
  const pad = useTabScreenInsets();
  const toast = useToast();
  const { band, bands, members, refresh, switchTo } = useBand();
  const [opening, setOpening] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<"leave" | "delete" | null>(null);
  const [busy, setBusy] = useState(false);
  const reminders = useReminders();
  const permission = useNotificationPermission();
  const next = reminderNotifications.useUpcoming()[0];
  const anyKind = reminders.settings.practices || reminders.settings.shows;

  const setReminder = (patch: Partial<ReminderSettings>) => {
    saveReminderSettings(patch).catch(() => toast.show({ message: "Couldn't save that. Try again." }));
  };

  const invite = async () => {
    if (!band) return;
    const message = `Join ${band.name} on BandBase. Invite code: ${band.inviteCode}`;
    try {
      await Share.share({ message });
    } catch {
      toast.show({ message: `Invite code: ${band.inviteCode}` });
    }
  };

  const open = async (id: string, name: string) => {
    setOpening(id);
    try {
      await switchTo(id);
      toast.show({ message: `Now in ${name}` });
    } catch {
      toast.show({ message: `Couldn't open ${name}. Try again.` });
    } finally {
      setOpening(null);
    }
  };

  const run = async (action: "leave" | "delete") => {
    setBusy(true);
    try {
      if (action === "leave") {
        await leaveBand();
        songsStore.reset();
        await refresh();
      } else {
        await deleteAccount();
        songsStore.reset();
        await signOut();
      }
    } catch {
      toast.show({ message: action === "leave" ? "Couldn't leave the band. Try again." : "Couldn't delete the account. Try again." });
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  };

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[{ paddingTop: pad.paddingTop, paddingBottom: pad.paddingBottom, paddingHorizontal: 20 }, readable]}
    >
      <Text accessibilityRole="header" className="text-foreground" style={{ fontFamily: display, fontSize: 52, lineHeight: 60, letterSpacing: -0.5 }}>
        {(band?.name ?? "").toUpperCase()}
      </Text>

      <View className="mt-inset">
        <Text className="text-[13px] font-semibold uppercase leading-[18px] text-muted-foreground">Invite code</Text>
        <Text
          selectable
          className="text-primary"
          accessibilityLabel={`Invite code ${band?.inviteCode.split("").join(" ")}`}
          style={{ fontFamily: display, fontSize: 64, lineHeight: 76, letterSpacing: 6 }}
        >
          {band?.inviteCode}
        </Text>
        <Button className="mt-stack min-h-[52px]" onPress={() => void invite()}>
          Invite a bandmate
        </Button>
      </View>

      <View className="mt-group">
        <Text accessibilityRole="header" className="mb-stack text-[13px] font-semibold uppercase leading-[18px] text-muted-foreground">
          Your bands
        </Text>
        {bands.map((b, i) => {
          const current = b.id === band?.id;
          return (
            <Pressable
              key={b.id}
              accessibilityRole="button"
              accessibilityLabel={current ? `${b.name}, open now` : `Switch to ${b.name}`}
              accessibilityState={{ disabled: current || opening !== null }}
              disabled={current || opening !== null}
              onPress={() => void open(b.id, b.name)}
              className={`min-h-[60px] flex-row items-center gap-item active:opacity-60 ${i > 0 ? "border-t-hairline border-border" : ""}`}
            >
              <Text numberOfLines={2} className="flex-1 text-[17px] leading-[22px] text-foreground">
                {b.name}
              </Text>
              <Text className={`text-[15px] leading-5 ${current ? "text-muted-foreground" : "font-semibold text-primary"}`}>
                {current ? "Open now" : opening === b.id ? "Opening…" : "Switch"}
              </Text>
            </Pressable>
          );
        })}
        <Button variant="tinted" className="mt-stack min-h-[52px]" onPress={() => router.push({ pathname: "/join", params: { another: "1" } })}>
          Join or start another band
        </Button>
      </View>

      <View className="mt-group">
        <Text accessibilityRole="header" className="mb-stack text-[13px] font-semibold uppercase leading-[18px] text-muted-foreground">
          Money
        </Text>
        <Button variant="tinted" className="min-h-[52px]" onPress={() => router.push("/money")}>
          Band balance and ledger
        </Button>
        <Button variant="tinted" className="mt-stack min-h-[52px]" onPress={() => router.push("/tip-jar")}>
          Tip jar
        </Button>
      </View>

      <View className="mt-group">
        <Text accessibilityRole="header" className="mb-stack text-[13px] font-semibold uppercase leading-[18px] text-muted-foreground">
          Members
        </Text>
        {members.map((m, i) => (
          <View key={m.userId} className={`min-h-[60px] flex-row items-center gap-item ${i > 0 ? "border-t-hairline border-border" : ""}`}>
            <View className="h-[40px] w-[40px] items-center justify-center rounded-full bg-secondary">
              <Text allowFontScaling={false} style={{ fontFamily: display, fontSize: 17, lineHeight: 22, color: c.foreground }}>
                {initials(m.displayName)}
              </Text>
            </View>
            <Text className="flex-1 text-[17px] leading-[22px] text-foreground">{m.displayName}</Text>
            {m.isMe ? <Text className="text-[15px] leading-5 text-muted-foreground">You</Text> : null}
          </View>
        ))}
      </View>

      <View className="mt-group">
        <Text accessibilityRole="header" className="mb-stack text-[13px] font-semibold uppercase leading-[18px] text-muted-foreground">
          Reminders
        </Text>
        <View className="gap-stack">
          <Toggle label="Practices" value={reminders.settings.practices} disabled={!reminders.loaded} onChange={(practices) => setReminder({ practices })} />
          <Toggle label="Shows" value={reminders.settings.shows} disabled={!reminders.loaded} onChange={(shows) => setReminder({ shows })} />
          <Toggle
            label="The evening before"
            detail={`${CLOCK.format(asDate(reminders.settings.dayBeforeMinutes))} the day before`}
            value={reminders.settings.dayBefore}
            disabled={!reminders.loaded || !anyKind}
            onChange={(dayBefore) => setReminder({ dayBefore })}
          />
          {reminders.loaded && anyKind && reminders.settings.dayBefore ? (
            <DateField
              label="Evening before time"
              mode="time"
              value={asDate(reminders.settings.dayBeforeMinutes)}
              onChange={(d) => setReminder({ dayBeforeMinutes: asMinutes(d) })}
            />
          ) : null}
          <Toggle
            label="The morning of"
            detail={`${CLOCK.format(asDate(reminders.settings.sameDayMinutes))} that day`}
            value={reminders.settings.sameDay}
            disabled={!reminders.loaded || !anyKind}
            onChange={(sameDay) => setReminder({ sameDay })}
          />
          {reminders.loaded && anyKind && reminders.settings.sameDay ? (
            <DateField
              label="Morning of time"
              mode="time"
              value={asDate(reminders.settings.sameDayMinutes)}
              onChange={(d) => setReminder({ sameDayMinutes: asMinutes(d) })}
            />
          ) : null}
        </View>
        {Platform.OS === "web" ? (
          <WebReminders />
        ) : permission.state === "denied" ? (
          <View className="mt-item items-start gap-stack">
            <Text className="text-[15px] leading-5 text-muted-foreground">
              Notifications are off for BandBase on this phone, so no reminders will arrive.
            </Text>
            <Button variant="tinted" onPress={() => void permission.openSettings()}>
              Open Settings
            </Button>
          </View>
        ) : permission.state === "undetermined" ? (
          <View className="mt-item items-start gap-stack">
            <Text className="text-[15px] leading-5 text-muted-foreground">Reminders need your OK to send notifications.</Text>
            <Button variant="tinted" onPress={() => void permission.ask()}>
              Allow notifications
            </Button>
          </View>
        ) : permission.allowed ? (
          <Text className="mt-item text-[15px] leading-5 text-muted-foreground">
            {next ? `Next: ${next.title.toLowerCase()}, ${NEXT_TIME.format(next.at)}` : "No reminders coming up. Add a practice or a show on the calendar."}
          </Text>
        ) : null}
      </View>

      <View className="mt-pause gap-stack">
        <Button variant="tinted" onPress={() => void signOut()}>
          Sign out
        </Button>
        <Button variant="ghost" onPress={() => router.push("/privacy")}>
          Privacy
        </Button>
        {confirm ? (
          <View className="mt-stack gap-stack">
            <Text className="text-[15px] leading-5 text-muted-foreground">
              {confirm === "leave"
                ? `Leaving removes your availability from ${band?.name ?? "this band"}'s calendar. You can rejoin with the invite code.`
                : "This deletes your account, your availability and your notes for good. Songs and files you shared stay with the band."}
            </Text>
            <View className="flex-row gap-stack">
              <Button className="flex-1 bg-destructive active:bg-destructive/90" disabled={busy} onPress={() => void run(confirm)}>
                {busy ? "One moment…" : confirm === "leave" ? "Leave band" : "Delete my account"}
              </Button>
              <Button variant="ghost" onPress={() => setConfirm(null)}>
                Cancel
              </Button>
            </View>
          </View>
        ) : (
          <>
            <Button variant="ghost" onPress={() => setConfirm("leave")}>
              Leave this band
            </Button>
            <Button variant="ghost" onPress={() => setConfirm("delete")}>
              Delete my account
            </Button>
          </>
        )}
      </View>
    </ScrollView>
  );
}
