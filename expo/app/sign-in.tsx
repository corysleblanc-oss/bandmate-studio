import { Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PasswordInput } from "@/components/PasswordInput";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { createAccount, problemCode, resendConfirmation, sendPasswordLink } from "@/lib/account";
import { useBand } from "@/lib/band";
import { closeEmailLink, emailLinkKind } from "@/lib/email-link";
import { readable } from "@/lib/layout";
import { signIn } from "@/lib/supabase-auth";
import { display } from "@/lib/theme";

type Mode = "in" | "up" | "forgot";

const TOO_MANY = "Too many emails were just sent. Wait a minute, then try again.";
const tooMany = (error: unknown) => ["over_email_send_rate_limit", "over_request_rate_limit"].includes(problemCode(error));

export default function SignInScreen() {
  const insets = useSafeAreaInsets();
  const { status } = useBand();
  const [mode, setMode] = useState<Mode>("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // An emailed link that was already used, or replaced by a newer email, lands here.
  const [notice, setNotice] = useState<string | null>(() =>
    emailLinkKind() === "expired"
      ? "That email link has expired or was already used. If you've confirmed your email, sign in below. Otherwise open the newest email from BandBase."
      : null,
  );
  // Set when sign-in is refused because the address isn't confirmed yet.
  const [unconfirmed, setUnconfirmed] = useState(false);

  useEffect(() => {
    if (emailLinkKind() === "expired") closeEmailLink();
  }, []);

  if (status !== "signed-out" && status !== "loading") return <Redirect href="/" />;

  const address = email.trim().toLowerCase();

  const change = (next: Mode) => {
    setMode(next);
    setProblem(null);
    setNotice(null);
    setUnconfirmed(false);
  };

  const run = async (step: () => Promise<void>, failed: (error: unknown) => string) => {
    setBusy(true);
    setProblem(null);
    setNotice(null);
    setUnconfirmed(false);
    try {
      await step();
    } catch (error) {
      setProblem(tooMany(error) ? TOO_MANY : failed(error));
    } finally {
      setBusy(false);
    }
  };

  const submit = () => {
    if (!address.includes("@")) return setProblem("Enter your email address.");
    if (mode === "forgot") {
      return run(
        async () => {
          await sendPasswordLink(address);
          setMode("in");
          setPassword("");
          setNotice(`If ${address} has an account, a link to choose a new password is on its way. Open the newest email from BandBase.`);
        },
        () => "Couldn't send the email. Check your connection and try again.",
      );
    }
    if (password.length < 6) return setProblem("Use a password of at least 6 characters.");
    if (mode === "in") {
      return run(
        () => signIn(address, password),
        (error) => {
          if (problemCode(error) !== "email_not_confirmed") return "That email and password don't match. Check the password, or tap Forgot password.";
          setUnconfirmed(true);
          return "Confirm your email first: open the link we sent you, then sign in here.";
        },
      );
    }
    return run(
      async () => {
        const result = await createAccount(address, password);
        if (result === "signed-in") return;
        setMode("in");
        if (result === "exists") {
          setProblem(`${address} already has an account. Sign in with its password, or tap Forgot password to choose a new one.`);
          return;
        }
        setPassword("");
        // A new account has no session until its email address is confirmed.
        setNotice(`We sent a link to ${address}. Open it to confirm your email. If it doesn't sign you in by itself, sign in here.`);
      },
      (error) =>
        problemCode(error) === "weak_password"
          ? "That password is too easy to guess. Choose a longer or less common one."
          : "Couldn't create the account. Check the email address and try again.",
    );
  };

  const resend = () =>
    run(
      async () => {
        await resendConfirmation(address);
        setNotice(`We sent a new link to ${address}. Open the newest email from BandBase; older links stop working.`);
      },
      () => "Couldn't send the email. Check your connection and try again.",
    );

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
          {mode === "forgot" ? (
            <Text className="text-[15px] leading-5 text-muted-foreground">
              We'll email you a link to choose a new password.
            </Text>
          ) : (
            <PasswordInput value={password} onChangeText={setPassword} isNew={mode === "up"} onSubmitEditing={submit} />
          )}
          {problem ? <Text className="text-[15px] leading-5 text-destructive">{problem}</Text> : null}
          {notice ? <Text className="text-[15px] leading-5 text-foreground">{notice}</Text> : null}
          {unconfirmed ? (
            <Button variant="tinted" onPress={resend} disabled={busy}>
              Send the link again
            </Button>
          ) : null}
          <Button className="mt-stack min-h-[52px]" onPress={submit} disabled={busy}>
            {busy ? "One moment…" : mode === "in" ? "Sign in" : mode === "up" ? "Create account" : "Email me a link"}
          </Button>
          {mode === "in" ? (
            <Button variant="ghost" onPress={() => change("forgot")}>
              Forgot password?
            </Button>
          ) : null}
          <Button variant="ghost" onPress={() => change(mode === "in" ? "up" : "in")}>
            {mode === "in" ? "New here? Create an account" : mode === "up" ? "Have an account? Sign in" : "Back to sign in"}
          </Button>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
