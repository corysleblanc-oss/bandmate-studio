import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { useBand } from "@/lib/band";
import { display } from "@/lib/theme";
import { readWebReminders, turnOnWebReminders } from "@/lib/web-reminders";

// Each guide shows until the person answers it once on this device.
const SEEN_INSTALL = "bandbase.setup.install";
const SEEN_REMINDERS = "bandbase.setup.reminders";

function seen(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    // Storage is off (private browsing): show the guide rather than hide it for good.
    return false;
  }
}
function markSeen(key: string) {
  try {
    window.localStorage.setItem(key, "1");
  } catch {
    // Nothing to do: the guide shows again next time.
  }
}

const INSTALL_STEPS = [
  "Tap the Share button in Safari's bar: the square with an arrow pointing up.",
  "Scroll down and choose Add to Home Screen, then tap Add.",
  "Open BandBase from its new icon and sign in there.",
];

/**
 * Walks an iPhone owner through the two steps Apple leaves to them: in Safari, adding BandBase to the Home
 * Screen; on the first signed-in open from the icon, turning reminders on.
 */
export function HomeScreenSetup() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { status } = useBand();
  const [step, setStep] = useState<"install" | "reminders" | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // The reminder check asks the backend, so it waits for a signed-in member; the Safari guide does not.
    if (status === "loading" || status === "error") return;
    const signedIn = status === "ready";
    const wantInstall = !seen(SEEN_INSTALL);
    const wantReminders = signedIn && !seen(SEEN_REMINDERS);
    if (!wantInstall && !wantReminders) return;
    let live = true;
    readWebReminders()
      .then((state) => {
        if (!live) return;
        if (state === "install" && wantInstall) setStep("install");
        else if (state === "off" && wantReminders) setStep("reminders");
        else setStep(null);
      })
      .catch(() => live && setStep(null));
    return () => {
      live = false;
    };
  }, [status]);

  if (!step) return null;

  const close = () => {
    markSeen(step === "install" ? SEEN_INSTALL : SEEN_REMINDERS);
    setStep(null);
  };

  const turnOn = () => {
    setBusy(true);
    // No await before this call: the iPhone only asks for permission straight from a tap.
    turnOnWebReminders()
      .then((result) => {
        markSeen(SEEN_REMINDERS);
        setStep(null);
        toast.show({
          message:
            result.state === "on"
              ? result.delivered
                ? "Reminders are on. A test notification is on its way."
                : "Reminders are on for this device."
              : "Reminders are off. You can turn them on from the Band tab.",
        });
      })
      .catch(() => toast.show({ message: "Couldn't turn reminders on. Try again." }))
      .finally(() => setBusy(false));
  };

  return (
    <View className="absolute inset-0 justify-end" accessibilityViewIsModal>
      <Pressable className="absolute inset-0 bg-black/60" onPress={close} accessibilityLabel="Not now" accessibilityRole="button" />
      <View
        className="gap-item border-t border-border bg-card px-margin pt-6"
        style={{ paddingBottom: insets.bottom + 20, borderTopLeftRadius: 24, borderTopRightRadius: 24 }}
      >
        <Text accessibilityRole="header" className="text-foreground" style={{ fontFamily: display, fontSize: 34, lineHeight: 40 }}>
          {step === "install" ? "PUT BANDBASE ON YOUR HOME SCREEN" : "NEVER MISS A PRACTICE"}
        </Text>
        {step === "install" ? (
          <>
            <Text className="text-[15px] leading-5 text-muted-foreground">
              It opens like an app, and it's the only way an iPhone can remind you about practices and shows.
            </Text>
            <View className="gap-stack">
              {INSTALL_STEPS.map((text, i) => (
                <View key={text} className="flex-row gap-stack">
                  <Text className="w-[20px] text-[17px] font-semibold leading-[22px] text-primary">{i + 1}</Text>
                  <Text className="flex-1 text-[17px] leading-[22px] text-foreground">{text}</Text>
                </View>
              ))}
            </View>
            <Button variant="tinted" onPress={close}>
              Got it
            </Button>
          </>
        ) : (
          <>
            <Text className="text-[17px] leading-[22px] text-muted-foreground">
              BandBase can remind you the evening before and the morning of each practice and show. You choose the times on the Band tab.
            </Text>
            <Button className="min-h-[52px]" disabled={busy} onPress={turnOn}>
              {busy ? "Turning on…" : "Turn on reminders"}
            </Button>
            <Button variant="ghost" disabled={busy} onPress={close}>
              Not now
            </Button>
          </>
        )}
      </View>
    </View>
  );
}
