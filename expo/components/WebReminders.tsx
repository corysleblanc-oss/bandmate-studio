import { useEffect, useState } from "react";
import { Text, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { readWebReminders, turnOffWebReminders, turnOnWebReminders, type WebReminderState } from "@/lib/web-reminders";

const EXPLAIN: Partial<Record<WebReminderState, string>> = {
  install:
    "To get reminders on this iPhone, add BandBase to your Home Screen: tap the Share button, choose Add to Home Screen, then open BandBase from its new icon and come back here.",
  unsupported: "This browser can't show reminders. Your choices above are still saved to your account.",
  preview: "Reminders can be turned on once BandBase is opened at its own address, outside this preview.",
  blocked: "Notifications are blocked for BandBase on this device. Allow them in your device's settings, then come back here.",
  off: "Reminders are off on this device.",
  on: "Reminders are on for this device.",
};

/** In the browser and Home Screen version: whether this device gets the member's reminders, and the switch for it. */
export function WebReminders() {
  const toast = useToast();
  const [state, setState] = useState<WebReminderState>("checking");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    readWebReminders()
      .then((next) => live && setState(next))
      .catch(() => live && setState("off"));
    return () => {
      live = false;
    };
  }, []);

  const turnOn = () => {
    setBusy(true);
    // No await before this call: the permission question must come straight from the tap.
    turnOnWebReminders()
      .then((result) => {
        setState(result.state);
        if (result.state === "on") {
          toast.show({ message: result.delivered ? "Reminders are on. A test notification is on its way." : "Reminders are on for this device." });
        }
      })
      .catch(() => toast.show({ message: "Couldn't turn reminders on. Try again." }))
      .finally(() => setBusy(false));
  };

  const turnOff = () => {
    setBusy(true);
    turnOffWebReminders()
      .then(setState)
      .catch(() => toast.show({ message: "Couldn't turn reminders off. Try again." }))
      .finally(() => setBusy(false));
  };

  if (state === "checking") return <View className="mt-item h-[20px] w-[220px] rounded-control bg-muted" />;
  return (
    <View className="mt-item items-start gap-stack">
      <Text className="text-[15px] leading-5 text-muted-foreground">{EXPLAIN[state]}</Text>
      {state === "off" ? (
        <Button variant="tinted" disabled={busy} onPress={turnOn}>
          {busy ? "Turning on…" : "Turn on reminders on this device"}
        </Button>
      ) : state === "on" ? (
        <Button variant="ghost" disabled={busy} onPress={turnOff}>
          Turn off on this device
        </Button>
      ) : null}
    </View>
  );
}
