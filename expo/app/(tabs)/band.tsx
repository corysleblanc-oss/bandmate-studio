import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, Share, Text, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { deleteAccount, leaveBand } from "@/lib/api.gen";
import { initials, useBand } from "@/lib/band";
import { readable } from "@/lib/layout";
import { useTabScreenInsets } from "@/lib/screen";
import { songsStore } from "@/lib/songs-store";
import { signOut } from "@/lib/supabase-auth";
import { display, useThemeColors } from "@/lib/theme";

export default function BandScreen() {
  const c = useThemeColors();
  const pad = useTabScreenInsets();
  const toast = useToast();
  const { band, members, refresh } = useBand();
  const [confirm, setConfirm] = useState<"leave" | "delete" | null>(null);
  const [busy, setBusy] = useState(false);

  const invite = async () => {
    if (!band) return;
    const message = `Join ${band.name} on BandBase. Invite code: ${band.inviteCode}`;
    try {
      await Share.share({ message });
    } catch {
      toast.show({ message: `Invite code: ${band.inviteCode}` });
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
                ? "Leaving removes your availability from this band's calendar. You can rejoin with the invite code."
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
