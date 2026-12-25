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

const ANDROID_STEPS = [
  "Tap Chrome's menu: the three dots at the top right.",
  "Choose Add to Home screen, then Install.",
  "Open BandBase from its new icon.",
];

/** An Android phone showing BandBase in a browser tab rather than from its own icon. */
function androidTab(): boolean {
  return /Android/.test(navigator.userAgent) && !window.matchMedia("(display-mode: standalone)").matches;
}

// Chrome on Android offers its own install dialog. It announces that early, so listen from the first script.
type InstallOffer = Event & { prompt(): Promise<unknown> };
let installOffer: InstallOffer | null = null;
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installOffer = event as InstallOffer;
  });
  window.addEventListener("appinstalled", () => {
    installOffer = null;
  });
}

const INSTALL_STEPS = [
  "Tap the Share button in Safari's bar: the square with an arrow pointing up.",
  "Scroll down and choose Add to Home Screen, then tap Add.",
  "Open BandBase from its new icon and sign in there.",
];

/**
 * Walks a bandmate through the steps the phone leaves to them: in Safari on an iPhone or Chrome on Android,
 * adding BandBase to the Home Screen; then, once signed in, turning reminders on.
 */
export function HomeScreenSetup() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { status } = useBand();
  const [step, setStep] = useState<"install" | "reminders" | null>(null);
  const [busy, setBusy] = useState(false);
  // Counts answered guides, so the reminders screen can follow the Home Screen guide.
  const [round, setRound] = useState(0);
  const android = androidTab();
  const [canInstall, setCanInstall] = useState(installOffer !== null);

  useEffect(() => {
    // Chrome may make its offer after the guide is already showing.
    const offered = () => setCanInstall(true);
    window.addEventListener("beforeinstallprompt", offered);
    return () => window.removeEventListener("beforeinstallprompt", offered);
  }, []);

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
        if (wantInstall && (state === "install" || androidTab())) setStep("install");
        else if (state === "off" && wantReminders) setStep("reminders");
        else setStep(null);
      })
      .catch(() => live && setStep(null));
    return () => {
      live = false;
    };
  }, [status, round]);

  if (!step) return null;

  const close = () => {
    markSeen(step === "install" ? SEEN_INSTALL : SEEN_REMINDERS);
    setStep(null);
    setRound((n) => n + 1);
  };

  const install = () => {
    const offer = installOffer;
    installOffer = null;
    // Chrome shows its own install dialog; whatever the answer, this guide has done its job.
    offer?.prompt().catch(() => undefined);
    close();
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
              {android
                ? "It opens like an app, from its own icon, with your band one tap away."
                : "It opens like an app, and it's the only way an iPhone can remind you about practices and shows."}
            </Text>
            {android && canInstall && installOffer ? (
              <>
                <Button className="min-h-[52px]" onPress={install}>
                  Install BandBase
                </Button>
                <Button variant="ghost" onPress={close}>
                  Not now
                </Button>
              </>
            ) : (
              <>
                <View className="gap-stack">
                  {(android ? ANDROID_STEPS : INSTALL_STEPS).map((text, i) => (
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
            )}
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
