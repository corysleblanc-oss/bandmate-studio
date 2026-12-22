import { router } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { createMedia } from "@/lib/api.gen";
import { readable } from "@/lib/layout";

export default function AddLyricsScreen() {
  const insets = useSafeAreaInsets();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const save = async () => {
    if (!title.trim()) return setProblem("Give the lyrics a title.");
    if (!body.trim()) return setProblem("Write at least a line.");
    setBusy(true);
    setProblem(null);
    try {
      await createMedia({ kind: "lyrics", title, body });
      router.back();
    } catch {
      setProblem("The lyrics didn't save. Check your connection and try again.");
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: insets.bottom + 32, gap: 12 }, readable]}
      >
        <Input autoFocus placeholder="Song title" value={title} onChangeText={setTitle} accessibilityLabel="Song title" />
        <Input
          placeholder="Lyrics"
          value={body}
          onChangeText={setBody}
          multiline
          textAlignVertical="top"
          className="min-h-[240px]"
          accessibilityLabel="Lyrics"
        />
        {problem ? <Text className="text-[15px] leading-5 text-destructive">{problem}</Text> : null}
        <Button className="min-h-[52px]" onPress={() => void save()} disabled={busy}>
          {busy ? "Saving…" : "Share with the band"}
        </Button>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
