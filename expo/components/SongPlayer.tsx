import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";

import { SegmentedControl } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { impact } from "@/lib/haptics";
import { clock } from "@/lib/song-work";
import { symbolProps } from "@/lib/symbols";
import { createSyncedTracks } from "@/lib/synced-tracks";
import { useSyncedTracks } from "@/lib/use-synced-tracks";
import { useThemeColors } from "@/lib/theme";

type Mode = "song" | "both" | "click";

/** Plays the song, its click track, or both together for practice. */
export function SongPlayer({ url, clickUrl, durationSeconds }: { url: string; clickUrl: string | null; durationSeconds: number | null }) {
  const c = useThemeColors();
  const song = useAudioPlayer(url);
  const click = useAudioPlayer(clickUrl);
  const songStatus = useAudioPlayerStatus(song);
  const clickStatus = useAudioPlayerStatus(click);
  const [mode, setMode] = useState<Mode>("song");

  useEffect(() => {
    void setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
  }, []);

  // Two separate players start a moment apart and drift, which puts the click off the beat. Where one shared
  // clock is available, "Song + click" plays both from it; they are prepared the first time that mode is picked.
  const [wantBoth, setWantBoth] = useState(false);
  const synced = createSyncedTracks !== null && clickUrl !== null;
  const both = useSyncedTracks(
    `${url}|${clickUrl}`,
    synced && wantBoth && clickUrl
      ? [
          { name: "song", url },
          { name: "click", url: clickUrl },
        ]
      : null,
  );
  const together = synced && mode === "both";
  const preparing = together && both.state === "loading";

  const status = mode === "click" ? clickStatus : songStatus;
  const lead = together ? { currentTime: both.seconds, duration: both.total } : status;
  const playing = together ? both.playing : status.playing;
  const total = lead.duration > 0 ? lead.duration : (durationSeconds ?? 0);
  const fraction = total > 0 ? Math.min(1, lead.currentTime / total) : 0;

  const pauseAll = () => {
    song.pause();
    click.pause();
    both.pause();
  };

  const toggle = async () => {
    impact();
    if (together) return both.toggle();
    if (playing) return pauseAll();
    const finished = total > 0 && lead.currentTime >= total - 0.25;
    const at = finished ? 0 : lead.currentTime;
    if (mode !== "click") await song.seekTo(at);
    if (mode !== "song" && clickUrl) await click.seekTo(at);
    if (mode !== "click") song.play();
    if (mode !== "song" && clickUrl) click.play();
  };

  const restart = async () => {
    if (together) return both.restart();
    await song.seekTo(0);
    if (clickUrl) await click.seekTo(0);
  };

  return (
    <View className="gap-item">
      {clickUrl ? (
        <SegmentedControl
          options={[
            { label: "Song", value: "song" },
            { label: "Song + click", value: "both" },
            { label: "Click", value: "click" },
          ]}
          value={mode}
          onChange={(next) => {
            pauseAll();
            setMode(next);
            if (next === "both") setWantBoth(true);
          }}
        />
      ) : null}
      <View className="flex-row items-center gap-inset">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={playing ? "Pause" : "Play"}
          onPress={() => void toggle()}
          disabled={preparing}
          accessibilityState={{ disabled: preparing }}
          className={`h-[64px] w-[64px] items-center justify-center rounded-full bg-primary active:opacity-80 ${preparing ? "opacity-50" : ""}`}
        >
          <SymbolView {...symbolProps(playing ? "pause.fill" : "play.fill")} size={28} tintColor={c.primaryForeground} />
        </Pressable>
        <View className="flex-1 gap-stack">
          <View
            className="h-[6px] overflow-hidden rounded-full bg-secondary"
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: 100, now: Math.round(fraction * 100) }}
          >
            <View className="h-[6px] rounded-full bg-primary" style={{ width: `${fraction * 100}%` }} />
          </View>
          <View className="flex-row justify-between">
            <Text className="text-[13px] leading-[18px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
              {clock(lead.currentTime)}
            </Text>
            <Text className="text-[13px] leading-[18px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
              {clock(total)}
            </Text>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to the start"
          onPress={() => void restart()}
          className="-mr-[10px] h-[44px] w-[44px] items-center justify-center rounded-full active:bg-secondary"
        >
          <SymbolView {...symbolProps("backward.end.fill")} size={20} tintColor={c.foreground} />
        </Pressable>
      </View>
      {preparing ? <Text className="text-[15px] leading-5 text-muted-foreground">Getting the song and click ready…</Text> : null}
      {together && both.state === "failed" ? (
        <View className="items-start gap-stack">
          <Text className="text-[15px] leading-5 text-foreground">The song and click didn't load.</Text>
          <Button variant="tinted" onPress={both.retry}>
            Try again
          </Button>
        </View>
      ) : null}
    </View>
  );
}
