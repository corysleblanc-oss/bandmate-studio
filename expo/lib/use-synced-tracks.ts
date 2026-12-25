import { useEffect, useRef, useState } from "react";

import { createSyncedTracks, type SyncedTracks } from "./synced-tracks";

export type SyncedSource = { name: string; url: string };

/**
 * Prepares several recordings to play from one clock. `sources` is null until they are wanted;
 * give it a stable `key` so the tracks are only fetched again when the files change.
 */
export function useSyncedTracks(key: string, sources: SyncedSource[] | null) {
  const engine = useRef<SyncedTracks | null>(null);
  const latest = useRef(sources);
  latest.current = sources;
  const [ready, setReady] = useState(0);
  const [state, setState] = useState<"idle" | "loading" | "ready" | "failed">("idle");
  const [attempt, setAttempt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const wanted = sources !== null;

  useEffect(() => {
    const list = latest.current;
    if (!createSyncedTracks || !list) return;
    const tracks = createSyncedTracks();
    engine.current = tracks;
    let gone = false;
    setState("loading");
    setReady(0);
    setPlaying(false);
    setSeconds(0);
    tracks
      .load(list, (n) => {
        if (!gone) setReady(n);
      })
      .then(
        () => {
          if (!gone) setState("ready");
        },
        () => {
          if (!gone) setState("failed");
        },
      );
    return () => {
      gone = true;
      engine.current = null;
      tracks.dispose();
    };
  }, [key, wanted, attempt]);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      const tracks = engine.current;
      if (!tracks) return;
      setSeconds(tracks.position());
      if (tracks.position() >= tracks.duration() - 0.02) {
        tracks.pause();
        setPlaying(false);
      }
    }, 200);
    return () => clearInterval(timer);
  }, [playing]);

  return {
    state,
    ready,
    playing,
    seconds,
    total: state === "ready" ? (engine.current?.duration() ?? 0) : 0,
    /** Changes whenever a fresh set of tracks is prepared, so mute choices can be applied to it. */
    generation: `${key}:${wanted}:${attempt}`,
    setMuted: (name: string, muted: boolean) => engine.current?.setMuted(name, muted),
    toggle: () => {
      const tracks = engine.current;
      if (!tracks) return;
      if (tracks.playing()) tracks.pause();
      else tracks.play();
      setPlaying(tracks.playing());
      setSeconds(tracks.position());
    },
    pause: () => {
      engine.current?.pause();
      setPlaying(false);
    },
    restart: () => {
      engine.current?.seek(0);
      setSeconds(0);
    },
    retry: () => setAttempt((n) => n + 1),
  };
}
