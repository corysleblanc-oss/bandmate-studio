import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

import { Toggle } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { ApiError, getSongSplit, startSongSplit, type GetSongSplitOutput } from "@/lib/api.gen";
import { impact } from "@/lib/haptics";
import { clock } from "@/lib/song-work";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

type Split = GetSongSplitOutput;

const STEMS = ["vocals", "bass", "drums", "guitar", "other"] as const;
type Stem = (typeof STEMS)[number];
const LABELS: Record<Stem, string> = { vocals: "Vocals", bass: "Bass", drums: "Drums", guitar: "Guitar", other: "Other" };
const ALL_ON: Record<Stem, boolean> = { vocals: true, bass: true, drums: true, guitar: true, other: true };
const POLL_MS = 6000;

/** A song split into vocals, bass, drums, guitar and other: starts the split, then mixes the tracks. */
export function SongStems({ songId, clickUrl, durationSeconds }: { songId: string; clickUrl: string | null; durationSeconds: number | null }) {
  const c = useThemeColors();
  const toast = useToast();
  const [split, setSplit] = useState<Split | null>(null);
  const [failed, setFailed] = useState(false);
  const [starting, setStarting] = useState(false);

  const load = useCallback(async () => {
    try {
      setSplit(await getSongSplit({ id: songId }));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [songId]);

  useEffect(() => {
    void load();
  }, [load]);

  const waiting = split?.status === "queued" || split?.status === "splitting";
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => void load(), POLL_MS);
    return () => clearInterval(timer);
  }, [waiting, load]);

  const start = async () => {
    if (starting) return;
    setStarting(true);
    try {
      setSplit(await startSongSplit({ id: songId }));
    } catch (error) {
      // 4xx answers say why in words written for the band: a limit, a song that is too long.
      const reason = error instanceof ApiError && error.status >= 400 && error.status < 500 && error.status !== 401;
      toast.show({ message: reason ? error.message : "The split didn't start. Try again." });
      void load();
    } finally {
      setStarting(false);
    }
  };

  if (split === null && !failed) return <View className="h-[56px] rounded-control bg-muted" />;

  if (split === null) {
    return (
      <View className="items-start gap-item">
        <Text className="text-[17px] leading-[22px] text-foreground">The tracks didn't load.</Text>
        <Button variant="tinted" onPress={() => void load()}>
          Try again
        </Button>
      </View>
    );
  }

  if (waiting) {
    return (
      <View className="flex-row items-center gap-item">
        <ActivityIndicator color={c.primary} />
        <View className="flex-1">
          <Text className="text-[17px] font-semibold leading-[22px] text-foreground">
            {split.status === "queued" ? "Waiting for the splitter…" : "Splitting tracks…"}
          </Text>
          <Text className="text-[15px] leading-5 text-muted-foreground">This takes a few minutes. You can leave this screen.</Text>
        </View>
      </View>
    );
  }

  const urls = Object.fromEntries(split.tracks.map((track) => [track.name, track.url]));
  if (split.status === "ready" && STEMS.every((stem) => urls[stem])) {
    return <StemMixer urls={urls as Record<Stem, string>} clickUrl={clickUrl} durationSeconds={durationSeconds} />;
  }

  return (
    <View className="items-start gap-item">
      <Text className="text-[17px] leading-[22px] text-muted-foreground">
        {split.message ?? "Pull this song apart into vocals, bass, drums, guitar and everything else, so you can practice your part against the rest."}
      </Text>
      {split.blocked ? (
        <Text className="text-[17px] leading-[22px] text-foreground">{split.blocked}</Text>
      ) : (
        <>
          <Button onPress={() => void start()} disabled={starting}>
            {starting ? "Starting…" : split.status === "failed" ? "Try again" : "Split into tracks"}
          </Button>
          <Text className="text-[15px] leading-5 text-muted-foreground">
            {split.splitsLeft} of {split.splitsLimit} splits left this month
          </Text>
        </>
      )}
    </View>
  );
}

function StemMixer({ urls, clickUrl, durationSeconds }: { urls: Record<Stem, string>; clickUrl: string | null; durationSeconds: number | null }) {
  const c = useThemeColors();
  const vocals = useAudioPlayer(urls.vocals);
  const bass = useAudioPlayer(urls.bass);
  const drums = useAudioPlayer(urls.drums);
  const guitar = useAudioPlayer(urls.guitar);
  const other = useAudioPlayer(urls.other);
  const click = useAudioPlayer(clickUrl);
  const lead = useAudioPlayerStatus(vocals);
  const [on, setOn] = useState(ALL_ON);
  const [clickOn, setClickOn] = useState(false);

  useEffect(() => {
    void setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
  }, []);

  // Every track keeps playing so they stay lined up; a track that is off is only muted.
  // Muting, not volume: iPhone browsers ignore volume set by a page, so a track at volume 0 would keep sounding.
  useEffect(() => {
    vocals.muted = !on.vocals;
    bass.muted = !on.bass;
    drums.muted = !on.drums;
    guitar.muted = !on.guitar;
    other.muted = !on.other;
    click.muted = !clickOn;
  }, [vocals, bass, drums, guitar, other, click, on, clickOn]);

  const players = clickUrl ? [vocals, bass, drums, guitar, other, click] : [vocals, bass, drums, guitar, other];
  const total = lead.duration > 0 ? lead.duration : (durationSeconds ?? 0);
  const fraction = total > 0 ? Math.min(1, lead.currentTime / total) : 0;

  const toggle = async () => {
    impact();
    if (lead.playing) {
      for (const player of players) player.pause();
      return;
    }
    const finished = total > 0 && lead.currentTime >= total - 0.25;
    const at = finished ? 0 : lead.currentTime;
    await Promise.all(players.map((player) => player.seekTo(at)));
    for (const player of players) player.play();
  };

  const restart = () => Promise.all(players.map((player) => player.seekTo(0)));

  const only = (stem: Stem) => STEMS.every((name) => on[name] === (name === stem));
  const solo = (stem: Stem) => {
    impact();
    setOn(only(stem) ? ALL_ON : { vocals: false, bass: false, drums: false, guitar: false, other: false, [stem]: true });
  };

  return (
    <View className="gap-item">
      <View className="flex-row items-center gap-inset">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={lead.playing ? "Pause tracks" : "Play tracks"}
          onPress={() => void toggle()}
          className="h-[64px] w-[64px] items-center justify-center rounded-full bg-primary active:opacity-80"
        >
          <SymbolView {...symbolProps(lead.playing ? "pause.fill" : "play.fill")} size={28} tintColor={c.primaryForeground} />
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
          accessibilityLabel="Tracks back to the start"
          onPress={() => void restart()}
          className="-mr-[10px] h-[44px] w-[44px] items-center justify-center rounded-full active:bg-secondary"
        >
          <SymbolView {...symbolProps("backward.end.fill")} size={20} tintColor={c.foreground} />
        </Pressable>
      </View>

      <View>
        {STEMS.map((stem, i) => (
          <View key={stem} className={`min-h-[56px] flex-row items-center gap-item ${i === 0 ? "" : "border-t-hairline border-border"}`}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Solo ${LABELS[stem]}`}
              accessibilityState={{ selected: only(stem) }}
              onPress={() => solo(stem)}
              className={`min-h-[44px] min-w-[56px] items-center justify-center rounded-control px-3 ${only(stem) ? "bg-primary" : "bg-secondary active:opacity-70"}`}
            >
              <Text className={`text-[15px] font-semibold leading-5 ${only(stem) ? "text-primary-foreground" : "text-foreground"}`}>Solo</Text>
            </Pressable>
            <View className="flex-1">
              <Toggle label={LABELS[stem]} value={on[stem]} onChange={(value) => setOn((now) => ({ ...now, [stem]: value }))} />
            </View>
          </View>
        ))}
        {clickUrl ? (
          <View className="min-h-[56px] justify-center border-t-hairline border-border">
            <Toggle label="Click track" value={clickOn} onChange={setClickOn} />
          </View>
        ) : null}
      </View>
    </View>
  );
}
