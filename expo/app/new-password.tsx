import { router } from "expo-router";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PasswordInput } from "@/components/PasswordInput";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { problemCode, saveNewPassword } from "@/lib/account";
import { closeEmailLink, emailLinkKind, openEmailLink } from "@/lib/email-link";
import { readable } from "@/lib/layout";
import { getAccessToken } from "@/lib/supabase-auth";
import { display } from "@/lib/theme";

export default function NewPasswordScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [state, setState] = useState<"opening" | "ready" | "expired">("opening");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    const opened = emailLinkKind() === "recovery" ? openEmailLink() : getAccessToken().then(Boolean);
    void opened.then((ok) => {
      if (live) setState(ok ? "ready" : "expired");
    });
    return () => {
      live = false;
    };
  }, []);

  const leave = (to: "/" | "/sign-in") => {
    closeEmailLink();
    router.replace(to);
  };

  const save = async () => {
    if (password.length < 6) return setProblem("Use a password of at least 6 characters.");
    setBusy(true);
    setProblem(null);
    try {
      await saveNewPassword(password);
      toast.show({ message: "New password saved." });
      leave("/");
    } catch (error) {
      setProblem(
        problemCode(error) === "same_password"
          ? "That's your current password. Choose a different one."
          : "Couldn't save that password. Try a longer or less common one.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[{ flexGrow: 1, paddingTop: insets.top + 96, paddingBottom: insets.bottom + 32 }, readable]}
        className="px-margin"
      >
        <Text
          accessibilityRole="header"
          className="text-primary"
          style={{ fontFamily: display, fontSize: 44, lineHeight: 52, letterSpacing: -0.5 }}
        >
          NEW PASSWORD
        </Text>
        {state === "opening" ? (
          <View className="mt-pause gap-item">
            <View className="h-[48px] rounded-control bg-muted" />
            <View className="h-[52px] rounded-control bg-muted" />
          </View>
        ) : state === "expired" ? (
          <View className="mt-stack gap-item">
            <Text className="text-[17px] leading-[22px] text-muted-foreground">
              This link has expired or was already used. Ask for a new one from the sign-in screen.
            </Text>
            <Button className="mt-stack min-h-[52px]" onPress={() => leave("/sign-in")}>
              Back to sign in
            </Button>
          </View>
        ) : (
          <View className="mt-stack gap-item">
            <Text className="text-[17px] leading-[22px] text-muted-foreground">
              Choose the password you'll sign in to BandBase with from now on.
            </Text>
            <PasswordInput value={password} onChangeText={setPassword} isNew onSubmitEditing={save} />
            {problem ? <Text className="text-[15px] leading-5 text-destructive">{problem}</Text> : null}
            <Button className="mt-stack min-h-[52px]" onPress={save} disabled={busy}>
              {busy ? "One moment…" : "Save password"}
            </Button>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
