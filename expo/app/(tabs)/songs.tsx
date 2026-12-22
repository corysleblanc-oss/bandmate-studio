import * as DocumentPicker from "expo-document-picker";
import { router, useFocusEffect } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useState } from "react";
import { FlatList, Pressable, RefreshControl, Text, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { canDecode } from "@/lib/decode";
import { readable } from "@/lib/layout";
import { useTabScreenInsets } from "@/lib/screen";
import { addSong, type Song, type Stage } from "@/lib/song-work";
import { songsStore, stageText, useSongs } from "@/lib/songs-store";
import { symbolProps } from "@/lib/symbols";
import { display, useThemeColors } from "@/lib/theme";

export default function SongsScreen() {
  const c = useThemeColors();
  const pad = useTabScreenInsets();
  const toast = useToast();
  const { songs, failed, working } = useSongs();
  const [refreshing, setRefreshing] = useState(false);
  const [adding, setAdding] = useState<Stage | null>(null);

  useFocusEffect(
    useCallback(() => {
      void songsStore.load();
    }, []),
  );

  const pick = async () => {
    if (adding) return;
    const result = await DocumentPicker.getDocumentAsync({
      type: ["audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav", "audio/wave"],
      copyToCacheDirectory: true,
    });
    const file = result.assets?.[0];
    if (result.canceled || !file) return;
    if (!/\.(mp3|wav)$/i.test(file.name)) {
      toast.show({ message: "Songs need to be MP3 or WAV files." });
      return;
    }
    try {
      const song = await addSong(file, setAdding);
      songsStore.upsert(song);
      toast.show({
        message: song.analyzed ? `${song.title} added` : `${song.title} uploaded. Key and tempo can be found once the app finishes updating.`,
      });
    } catch {
      toast.show({ message: "The song didn't finish uploading. Try again." });
      void songsStore.load();
    } finally {
      setAdding(null);
    }
  };

  const header = (
    <View className="mb-inset">
      <View className="flex-row items-end px-margin">
        <Text accessibilityRole="header" className="flex-1 text-foreground" style={{ fontFamily: display, fontSize: 52, lineHeight: 60, letterSpacing: -0.5 }}>
          SONGS
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add a song"
          onPress={() => void pick()}
          className="mb-[6px] h-[48px] w-[48px] items-center justify-center rounded-full bg-primary active:opacity-80"
          style={{ opacity: adding ? 0.4 : 1 }}
        >
          <SymbolView {...symbolProps("plus", { weight: "bold" })} size={22} tintColor={c.primaryForeground} />
        </Pressable>
      </View>
      {adding ? (
        <View className="mx-margin mt-item rounded-control bg-primary/15 px-inset py-item" accessibilityLiveRegion="polite">
          <Text className="text-[15px] font-semibold leading-5 text-primary">{stageText(adding)}</Text>
        </View>
      ) : null}
    </View>
  );

  const empty =
    songs === null && !failed ? (
      <View className="gap-item px-margin">
        {[0, 1, 2].map((i) => (
          <View key={i} className="h-[64px] rounded-control bg-muted" />
        ))}
      </View>
    ) : failed && songs === null ? (
      <View className="items-start gap-item px-margin">
        <Text className="text-[17px] leading-[22px] text-foreground">The songs didn't load.</Text>
        <Button variant="tinted" onPress={() => void songsStore.load()}>
          Try again
        </Button>
      </View>
    ) : (
      <View className="items-start gap-item px-margin">
        <Text className="text-[17px] leading-[22px] text-muted-foreground">
          Songs you add show their key, tempo and a click track to practice with.
        </Text>
        <Button onPress={() => void pick()}>Add an MP3 or WAV</Button>
      </View>
    );

  return (
    <FlatList<Song>
      className="flex-1 bg-background"
      data={songs ?? []}
      keyExtractor={(song) => song.id}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[{ paddingTop: pad.paddingTop, paddingBottom: pad.paddingBottom }, readable]}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor={c.primary}
          onRefresh={async () => {
            setRefreshing(true);
            await songsStore.load();
            setRefreshing(false);
          }}
        />
      }
      ItemSeparatorComponent={() => <View className="ml-margin h-hairline bg-border" />}
      renderItem={({ item }) => {
        const stage = working[item.id];
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${item.title}${item.key ? `, ${item.key}` : ""}${item.bpm ? `, ${Math.round(item.bpm)} beats per minute` : ""}`}
            onPress={() => router.push({ pathname: "/song/[id]", params: { id: item.id } })}
            className="min-h-[68px] flex-row items-center gap-item px-margin py-stack active:bg-secondary"
          >
            <View className="flex-1">
              <Text className="text-[17px] font-semibold leading-[22px] text-foreground">{item.title}</Text>
              <Text className="text-[15px] leading-5 text-muted-foreground">
                {stage ? stageText(stage) : item.analyzed ? (item.key ?? "Key unknown") : canDecode ? "Key and tempo not found yet" : "Waiting for analysis"}
              </Text>
            </View>
            {item.analyzed && item.bpm ? (
              <View className="flex-row items-baseline gap-inline">
                <Text className="text-primary" style={{ fontFamily: display, fontSize: 28, lineHeight: 34, fontVariant: ["tabular-nums"] }}>
                  {Math.round(item.bpm)}
                </Text>
                <Text className="text-[13px] font-semibold leading-[18px] text-muted-foreground">BPM</Text>
              </View>
            ) : null}
          </Pressable>
        );
      }}
    />
  );
}
