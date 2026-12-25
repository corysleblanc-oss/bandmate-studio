import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import * as DocumentPicker from "expo-document-picker";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { createSongDemo, deleteSongDemo, listSongDemos, type ListSongDemosOutput } from "@/lib/api.gen";
import { readBytes, uploadBytes } from "@/lib/files";
import { impact } from "@/lib/haptics";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { useUndoableDelete } from "@/lib/undo";

type Demo = ListSongDemosOutput["demos"][number];

const TYPES = ["audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav", "audio/wave", "audio/mp4", "audio/x-m4a", "audio/m4a", "audio/aac"];

/** Rough recordings attached to one song: phone takes, alternate versions, ideas. */
export function SongDemos({ songId }: { songId: string }) {
  const c = useThemeColors();
  const toast = useToast();
  const undoable = useUndoableDelete();
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  const [demos, setDemos] = useState<Demo[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [current, setCurrent] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const { demos: list } = await listSongDemos({ id: songId });
      setDemos(list);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [songId]);

  useEffect(() => {
    void load();
  }, [load]);

  const add = async () => {
    if (busy) return;
    const result = await DocumentPicker.getDocumentAsync({ type: TYPES, copyToCacheDirectory: true });
    const file = result.assets?.[0];
    if (result.canceled || !file) return;
    if (!/\.(mp3|wav|m4a|aac)$/i.test(file.name)) {
      toast.show({ message: "Demos need to be MP3, WAV or M4A files." });
      return;
    }
    setBusy(true);
    try {
      const mime = file.mimeType || "audio/mpeg";
      const title = file.name.replace(/\.[A-Za-z0-9]+$/, "").replace(/[_-]+/g, " ").trim() || file.name;
      const { demoId, uploadUrl } = await createSongDemo({ id: songId, title, fileName: file.name, mime });
      try {
        await uploadBytes(uploadUrl, await readBytes(file), mime);
      } catch (error) {
        await deleteSongDemo({ id: demoId }).catch(() => {});
        throw error;
      }
      await load();
      toast.show({ message: `${title} added` });
    } catch {
      toast.show({ message: "The demo didn't finish uploading. Try again." });
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (demo: Demo) => {
    if (!demo.url) return;
    impact();
    if (current !== demo.id) {
      player.replace(demo.url);
      setCurrent(demo.id);
      player.play();
      return;
    }
    if (status.playing) return player.pause();
    if (status.duration > 0 && status.currentTime >= status.duration - 0.25) await player.seekTo(0);
    player.play();
  };

  const remove = (demo: Demo) => {
    if (current === demo.id) {
      player.pause();
      setCurrent(null);
    }
    undoable({
      message: `${demo.title} removed`,
      hide: () => setDemos((list) => list?.filter((d) => d.id !== demo.id) ?? null),
      restore: () => void load(),
      commit: () => deleteSongDemo({ id: demo.id }),
    });
  };

  if (demos === null && !failed) return <View className="h-[56px] rounded-control bg-muted" />;

  if (demos === null) {
    return (
      <View className="items-start gap-item">
        <Text className="text-[17px] leading-[22px] text-foreground">The demos didn't load.</Text>
        <Button variant="tinted" onPress={() => void load()}>
          Try again
        </Button>
      </View>
    );
  }

  return (
    <View>
      {demos.length === 0 ? (
        <Text className="mb-item text-[17px] leading-[22px] text-muted-foreground">
          Rough takes and phone recordings for this song go here.
        </Text>
      ) : (
        demos.map((demo, i) => {
          const playing = current === demo.id && status.playing;
          return (
            <View key={demo.id} className={`min-h-[60px] flex-row items-center gap-item ${i === 0 ? "" : "border-t-hairline border-border"}`}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${playing ? "Pause" : "Play"} ${demo.title}`}
                disabled={!demo.url}
                onPress={() => void toggle(demo)}
                className="h-[44px] w-[44px] items-center justify-center rounded-full bg-secondary active:opacity-70"
              >
                <SymbolView {...symbolProps(playing ? "pause.fill" : "play.fill")} size={18} tintColor={c.primary} />
              </Pressable>
              <View className="flex-1 py-stack">
                <Text className="text-[17px] font-semibold leading-[22px] text-foreground">{demo.title}</Text>
                <Text className="text-[15px] leading-5 text-muted-foreground">{demo.addedBy}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove ${demo.title}`}
                onPress={() => remove(demo)}
                className="-mr-[10px] h-[44px] w-[44px] items-center justify-center rounded-full active:bg-secondary"
              >
                <SymbolView {...symbolProps("trash")} size={18} tintColor={c.mutedForeground} />
              </Pressable>
            </View>
          );
        })
      )}
      <Button variant="tinted" className={demos.length === 0 ? "self-start" : "mt-item self-start"} onPress={() => void add()} disabled={busy}>
        {busy ? "Uploading…" : "Add a demo"}
      </Button>
    </View>
  );
}
