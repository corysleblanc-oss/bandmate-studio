import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Stepper } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { saveSongDetails } from "@/lib/api.gen";
import { chartFont } from "@/lib/chart-font";
import { readable } from "@/lib/layout";
import { capoText, readTimeSignature } from "@/lib/song-details";
import { songsStore, useSongs } from "@/lib/songs-store";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View className="gap-stack">
      <Text className="text-[13px] font-semibold uppercase leading-[18px] text-muted-foreground">{label}</Text>
      {children}
    </View>
  );
}

export default function EditSongScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { songs, failed } = useSongs();
  const song = songs?.find((s) => s.id === id);

  const [filled, setFilled] = useState(false);
  const [title, setTitle] = useState("");
  const [time, setTime] = useState("");
  const [tuning, setTuning] = useState("");
  const [capo, setCapo] = useState(0);
  const [notes, setNotes] = useState("");
  const [lyrics, setLyrics] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (songs === null) void songsStore.load();
  }, [songs]);

  // The fields start from what the band already saved, once the song is here.
  useEffect(() => {
    if (!song || filled) return;
    setTitle(song.title);
    setTime(song.timeSignature ?? "");
    setTuning(song.tuning ?? "");
    setCapo(song.capo ?? 0);
    setNotes(song.notes ?? "");
    setLyrics(song.lyrics ?? "");
    setFilled(true);
  }, [song, filled]);

  if (!song) {
    return (
      <View className="flex-1 bg-background px-margin pt-group">
        {songs === null && !failed ? (
          <View className="gap-item">
            <View className="h-[44px] rounded-control bg-muted" />
            <View className="h-[44px] rounded-control bg-muted" />
            <View className="h-[160px] rounded-control bg-muted" />
          </View>
        ) : (
          <View className="items-start gap-item">
            <Text className="text-[17px] leading-[22px] text-foreground">
              {failed ? "This song didn't load." : "This song is no longer here."}
            </Text>
            <Button variant="tinted" onPress={() => (failed ? void songsStore.load() : router.back())}>
              {failed ? "Try again" : "Back"}
            </Button>
          </View>
        )}
      </View>
    );
  }

  const save = async () => {
    if (!title.trim()) return setProblem("The song needs a name.");
    const timeSignature = readTimeSignature(time);
    if (timeSignature === undefined) return setProblem("Write the time signature like 4/4 or 6/8.");
    setBusy(true);
    setProblem(null);
    try {
      const saved = await saveSongDetails({
        id: song.id,
        title: title.trim(),
        timeSignature,
        tuning: tuning.trim() || null,
        capo: capo || null,
        notes: notes.trim() ? notes : null,
        lyrics: lyrics.trim() ? lyrics : null,
      });
      songsStore.upsert(saved);
      router.back();
    } catch {
      setProblem("The details didn't save. Check your connection and try again.");
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: insets.bottom + 32, gap: 32 }, readable]}
      >
        <View className="gap-inset">
          <Field label="Name">
            <Input value={title} onChangeText={setTitle} accessibilityLabel="Song name" maxLength={120} />
          </Field>
          <Field label="Time signature">
            <Input
              value={time}
              onChangeText={setTime}
              placeholder="4/4"
              keyboardType="numbers-and-punctuation"
              accessibilityLabel="Time signature"
              maxLength={7}
            />
          </Field>
          <Field label="Tuning">
            <Input
              value={tuning}
              onChangeText={setTuning}
              placeholder="Standard, Drop D, Half step down…"
              autoCapitalize="words"
              accessibilityLabel="Tuning"
              maxLength={60}
            />
          </Field>
          <Stepper label="Capo" value={capo} min={0} max={12} onChange={setCapo} format={(fret) => capoText(fret) ?? "None"} />
        </View>

        <Field label="Arrangement notes">
          <Input
            value={notes}
            onChangeText={setNotes}
            placeholder="Intro twice, drop out before the last chorus…"
            multiline
            textAlignVertical="top"
            className="min-h-[120px]"
            accessibilityLabel="Arrangement notes"
            maxLength={5000}
          />
        </Field>

        <Field label="Lyrics and chords">
          <Input
            value={lyrics}
            onChangeText={setLyrics}
            placeholder="Words, chords over the lines, or a chart"
            multiline
            textAlignVertical="top"
            autoCorrect={false}
            className="min-h-[240px] text-[15px]"
            style={{ fontFamily: chartFont }}
            accessibilityLabel="Lyrics and chords"
            maxLength={20000}
          />
        </Field>

        <View className="gap-item">
          {problem ? <Text className="text-[15px] leading-5 text-destructive">{problem}</Text> : null}
          <Button className="min-h-[52px]" onPress={() => void save()} disabled={busy}>
            {busy ? "Saving…" : "Save for the band"}
          </Button>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
