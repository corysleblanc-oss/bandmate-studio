import { Redirect } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SegmentedControl } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ApiError, createBand, joinBand } from "@/lib/api.gen";
import { useBand } from "@/lib/band";
import { forgetInvite, pendingInvite } from "@/lib/invite-link";
import { readable } from "@/lib/layout";
import { signOut } from "@/lib/supabase-auth";
import { display } from "@/lib/theme";

export default function JoinScreen() {
  const insets = useSafeAreaInsets();
  const { status, refresh } = useBand();
  const [mode, setMode] = useState<"join" | "create">("join");
  const [name, setName] = useState("");
  const [code, setCode] = useState(pendingInvite);
  const [bandName, setBandName] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  if (status === "signed-out") return <Redirect href="/sign-in" />;
  if (status === "ready") return <Redirect href="/" />;

  const submit = async () => {
    if (!name.trim()) return setProblem("Add the name your bandmates know you by.");
    if (mode === "join" && code.trim().length < 4) return setProblem("Enter the invite code a bandmate gave you.");
    if (mode === "create" && !bandName.trim()) return setProblem("Give the band a name.");
    setBusy(true);
    setProblem(null);
    try {
      if (mode === "join") await joinBand({ code: code.replace(/\s+/g, ""), displayName: name });
      else await createBand({ name: bandName, displayName: name });
      forgetInvite();
      await refresh();
    } catch (error) {
      setProblem(
        error instanceof ApiError && error.status === 404
          ? "No band has that invite code. Check it with your bandmate."
          : "That didn't go through. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[{ flexGrow: 1, paddingTop: insets.top + 48, paddingBottom: insets.bottom + 32 }, readable]}
        className="px-margin"
      >
        <Text
          accessibilityRole="header"
          className="text-foreground"
          style={{ fontFamily: display, fontSize: 44, lineHeight: 52 }}
        >
          FIND YOUR BAND
        </Text>
        <View className="mt-group gap-item">
          <SegmentedControl
            options={[
              { label: "Join with a code", value: "join" },
              { label: "Start a band", value: "create" },
            ]}
            value={mode}
            onChange={(value) => {
              setMode(value);
              setProblem(null);
            }}
          />
          <Input placeholder="Your name" value={name} onChangeText={setName} textContentType="name" autoComplete="name" accessibilityLabel="Your name" />
          {mode === "join" ? (
            <Input
              placeholder="Invite code"
              value={code}
              onChangeText={(text) => setCode(text.toUpperCase())}
              autoCapitalize="characters"
              autoCorrect={false}
              accessibilityLabel="Invite code"
            />
          ) : (
            <Input placeholder="Band name" value={bandName} onChangeText={setBandName} accessibilityLabel="Band name" />
          )}
          {problem ? <Text className="text-[15px] leading-5 text-destructive">{problem}</Text> : null}
          <Button className="mt-stack min-h-[52px]" onPress={submit} disabled={busy}>
            {busy ? "One moment…" : mode === "join" ? "Join band" : "Start band"}
          </Button>
          <Button variant="ghost" onPress={() => void signOut()}>
            Sign out
          </Button>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
