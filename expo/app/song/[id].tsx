import { router, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HeaderActions } from "@/components/native";
import { SongDemos } from "@/components/SongDemos";
import { SongPlayer } from "@/components/SongPlayer";
import { SongStems } from "@/components/SongStems";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { deleteSong } from "@/lib/api.gen";
import { canDecode } from "@/lib/decode";
import { readable } from "@/lib/layout";
import { chartFont } from "@/lib/chart-font";
import { capoText } from "@/lib/song-details";
import { analyzeExisting, clock } from "@/lib/song-work";
import { songsStore, stageText, useSongs } from "@/lib/songs-store";
import { display } from "@/lib/theme";
import { useUndoableDelete } from "@/lib/undo";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View className="mt-group">
      <Text accessibilityRole="header" className="mb-stack text-[13px] font-semibold uppercase leading-[18px] text-muted-foreground">
        {title}
      </Text>
      {children}
    </View>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <Text className="text-[13px] font-semibold uppercase leading-[18px] text-muted-foreground">{label}</Text>
      <Text className="text-[22px] font-semibold leading-[28px] text-foreground">{value}</Text>
    </View>
  );
}

function TimeRow({ at, value, first }: { at: number; value: string; first: boolean }) {
  return (
    <View className={`min-h-[48px] flex-row items-center ${first ? "" : "border-t-hairline border-border"}`}>
      <Text className="w-[64px] text-[17px] leading-[22px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
        {clock(at)}
      </Text>
      <Text className="flex-1 text-[17px] font-semibold leading-[22px] text-foreground">{value}</Text>
    </View>
  );
}

export default function SongScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const undoable = useUndoableDelete();
  const { songs, failed, working } = useSongs();
  const song = songs?.find((s) => s.id === id);
  const stage = id ? working[id] : undefined;

  useEffect(() => {
    if (songs === null) void songsStore.load();
  }, [songs]);

  const analyze = async () => {
    if (!song) return;
    try {
      const updated = await analyzeExisting(song, (s) => songsStore.setWorking(song.id, s));
      songsStore.upsert(updated);
    } catch {
      toast.show({ message: "Couldn't read this song. Try again." });
    } finally {
      songsStore.setWorking(song.id, null);
    }
  };

  if (!song) {
    return (
      <View className="flex-1 bg-background px-margin pt-group">
        {songs === null && !failed ? (
          <View className="gap-item">
            <View className="h-[52px] w-2/3 rounded-control bg-muted" />
            <View className="h-[96px] rounded-control bg-muted" />
          </View>
        ) : (
          <View className="items-start gap-item">
            <Text className="text-[17px] leading-[22px] text-foreground">
              {failed ? "This song didn't load." : "This song is no longer here."}
            </Text>
            <Button variant="tinted" onPress={() => (failed ? void songsStore.load() : router.back())}>
              {failed ? "Try again" : "Back to songs"}
            </Button>
          </View>
        )}
      </View>
    );
  }

  const capo = capoText(song.capo);
  const facts = [
    ...(song.timeSignature ? [{ label: "Time", value: song.timeSignature }] : []),
    ...(song.tuning ? [{ label: "Tuning", value: song.tuning }] : []),
    ...(capo ? [{ label: "Capo", value: capo }] : []),
  ];

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: insets.bottom + 32 }, readable]}
    >
      <HeaderActions
        actions={[
          {
            icon: "pencil",
            label: "Edit details",
            onPress: () => router.push({ pathname: "/song/edit", params: { id: song.id } }),
          },
          {
            icon: "trash",
            label: "Delete song",
            onPress: () => {
              router.back();
              undoable({
                message: `${song.title} deleted`,
                hide: () => songsStore.remove(song.id),
                restore: () => songsStore.upsert(song),
                commit: () => deleteSong({ id: song.id }),
              });
            },
          },
        ]}
      />
      <Text accessibilityRole="header" className="text-foreground" style={{ fontFamily: display, fontSize: 44, lineHeight: 52, letterSpacing: -0.5 }}>
        {song.title.toUpperCase()}
      </Text>

      {song.analyzed ? (
        <View className="mt-inset flex-row gap-group">
          <View className="flex-1">
            <Text className="text-[13px] font-semibold uppercase leading-[18px] text-muted-foreground">Key</Text>
            <Text className="text-primary" style={{ fontFamily: display, fontSize: 40, lineHeight: 48 }}>
              {(song.key ?? "Unknown").toUpperCase()}
            </Text>
          </View>
          <View>
            <Text className="text-[13px] font-semibold uppercase leading-[18px] text-muted-foreground">Tempo</Text>
            {song.bpm ? (
              <View className="flex-row items-baseline gap-inline">
                <Text className="text-primary" style={{ fontFamily: display, fontSize: 40, lineHeight: 48, fontVariant: ["tabular-nums"] }}>
                  {Math.round(song.bpm)}
                </Text>
                <Text className="text-[15px] font-semibold leading-5 text-muted-foreground">BPM</Text>
              </View>
            ) : (
              <Text className="text-[17px] leading-[48px] text-foreground">No steady beat</Text>
            )}
          </View>
        </View>
      ) : (
        <View className="mt-inset gap-item">
          <Text className="text-[17px] leading-[22px] text-muted-foreground">
            {stage
              ? stageText(stage)
              : canDecode
                ? "This song's key and tempo haven't been found yet."
                : "Finding the key and tempo needs the newest version of the app on this phone. A bandmate can do it from theirs."}
          </Text>
          {canDecode && !stage ? <Button onPress={() => void analyze()}>Find key and tempo</Button> : null}
        </View>
      )}

      {facts.length > 0 ? (
        <View className="mt-inset flex-row flex-wrap gap-x-group gap-y-item">
          {facts.map((fact) => (
            <Fact key={fact.label} label={fact.label} value={fact.value} />
          ))}
        </View>
      ) : null}

      {song.url ? (
        <Section title="Practice">
          <SongPlayer url={song.url} clickUrl={song.clickUrl} durationSeconds={song.durationSeconds} />
        </Section>
      ) : null}

      {song.url ? (
        <Section title="Separate tracks">
          <SongStems songId={song.id} clickUrl={song.clickUrl} durationSeconds={song.durationSeconds} />
        </Section>
      ) : null}

      {song.notes ? (
        <Section title="Arrangement notes">
          <Text selectable className="text-[17px] leading-[24px] text-foreground">
            {song.notes}
          </Text>
        </Section>
      ) : null}

      {song.lyrics ? (
        <Section title="Lyrics and chords">
          <Text selectable className="text-[15px] leading-[24px] text-foreground" style={{ fontFamily: chartFont }}>
            {song.lyrics}
          </Text>
        </Section>
      ) : null}

      {facts.length === 0 && !song.notes && !song.lyrics ? (
        <View className="mt-group items-start gap-item">
          <Text className="text-[17px] leading-[22px] text-muted-foreground">
            Add the time signature, tuning, capo, arrangement notes and lyrics so everyone plays it the same way.
          </Text>
          <Button variant="tinted" onPress={() => router.push({ pathname: "/song/edit", params: { id: song.id } })}>
            Add song details
          </Button>
        </View>
      ) : null}

      <Section title="Scratch demos">
        <SongDemos songId={song.id} />
      </Section>

      {song.analyzed ? (
        <>
          <Section title="Key changes">
            {song.keyChanges.length === 0 ? (
              <Text className="text-[17px] leading-[22px] text-foreground">Stays in {song.key ?? "one key"} throughout.</Text>
            ) : (
              <>
                <TimeRow at={0} value={song.key ?? "Unknown"} first />
                {song.keyChanges.map((change) => (
                  <TimeRow key={change.atSeconds} at={change.atSeconds} value={change.key} first={false} />
                ))}
              </>
            )}
          </Section>
          <Section title="Tempo map">
            {song.tempoMap.length <= 1 ? (
              <Text className="text-[17px] leading-[22px] text-foreground">
                {song.bpm ? `Holds ${Math.round(song.bpm)} BPM throughout.` : "No steady beat to map."}
              </Text>
            ) : (
              song.tempoMap.map((point, i) => (
                <TimeRow key={point.atSeconds} at={point.atSeconds} value={`${Math.round(point.bpm)} BPM`} first={i === 0} />
              ))
            )}
          </Section>
          {canDecode ? (
            <View className="mt-group items-start gap-stack">
              <Button variant="tinted" onPress={() => void analyze()} disabled={Boolean(stage)}>
                {stage ? stageText(stage) : "Check key and tempo again"}
              </Button>
            </View>
          ) : null}
        </>
      ) : null}
    </ScrollView>
  );
}
