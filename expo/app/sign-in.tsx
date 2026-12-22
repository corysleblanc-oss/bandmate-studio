import { Redirect } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useBand } from "@/lib/band";
import { readable } from "@/lib/layout";
import { getAccessToken, signIn, signUp } from "@/lib/supabase-auth";
import { display } from "@/lib/theme";

export default function SignInScreen() {
  const insets = useSafeAreaInsets();
  const { status } = useBand();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (status !== "signed-out" && status !== "loading") return <Redirect href="/" />;

  const submit = async () => {
    const address = email.trim().toLowerCase();
    if (!address.includes("@")) return setProblem("Enter your email address.");
    if (password.length < 6) return setProblem("Use a password of at least 6 characters.");
    setBusy(true);
    setProblem(null);
    setNotice(null);
    try {
      if (mode === "in") await signIn(address, password);
      else {
        await signUp(address, password);
        // A new account has no session until its email address is confirmed.
        if (!(await getAccessToken())) {
          setMode("in");
          setPassword("");
          setNotice(`We sent a link to ${address}. Open it to confirm your email, then sign in here.`);
        }
      }
    } catch {
      setProblem(
        mode === "in"
          ? "That email and password don't match an account."
          : "Couldn't create the account. That email may already be in use.",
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
          style={{ fontFamily: display, fontSize: 72, lineHeight: 84, letterSpacing: -1 }}
        >
          BANDBASE
        </Text>
        <Text className="mt-stack text-[17px] leading-[22px] text-muted-foreground">
          Your band's calendar, songs and shared files.
        </Text>

        <View className="mt-pause gap-item">
          <Input
            placeholder="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="emailAddress"
            autoComplete="email"
            accessibilityLabel="Email"
          />
          <Input
            placeholder="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            textContentType={mode === "in" ? "password" : "newPassword"}
            autoComplete={mode === "in" ? "current-password" : "new-password"}
            accessibilityLabel="Password"
            onSubmitEditing={submit}
          />
          {problem ? <Text className="text-[15px] leading-5 text-destructive">{problem}</Text> : null}
          {notice ? <Text className="text-[15px] leading-5 text-foreground">{notice}</Text> : null}
          <Button className="mt-stack min-h-[52px]" onPress={submit} disabled={busy}>
            {busy ? "One moment…" : mode === "in" ? "Sign in" : "Create account"}
          </Button>
          <Button
            variant="ghost"
            onPress={() => {
              setMode(mode === "in" ? "up" : "in");
              setProblem(null);
            }}
          >
            {mode === "in" ? "New here? Create an account" : "Have an account? Sign in"}
          </Button>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
