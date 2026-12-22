import { useSyncExternalStore } from "react";

import { listSongs } from "./api.gen";
import type { Song, Stage } from "./song-work";

type State = { songs: Song[] | null; failed: boolean; working: Record<string, Stage> };
let state: State = { songs: null, failed: false, working: {} };
const listeners = new Set<() => void>();
const set = (next: Partial<State>) => {
  state = { ...state, ...next };
  for (const l of listeners) l();
};

/** The band's songs, shared by the list and the song screen so a change in one shows in the other. */
export const songsStore = {
  async load() {
    try {
      const { songs } = await listSongs();
      set({ songs, failed: false });
    } catch {
      set({ failed: true });
    }
  },
  upsert(song: Song) {
    const songs = state.songs ?? [];
    set({ songs: songs.some((s) => s.id === song.id) ? songs.map((s) => (s.id === song.id ? song : s)) : [song, ...songs] });
  },
  remove(id: string) {
    set({ songs: (state.songs ?? []).filter((s) => s.id !== id) });
  },
  setWorking(id: string, stage: Stage | null) {
    const working = { ...state.working };
    if (stage) working[id] = stage;
    else delete working[id];
    set({ working });
  },
  reset() {
    set({ songs: null, failed: false, working: {} });
  },
};

export function useSongs(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}

export function stageText(stage: Stage): string {
  if (stage.step === "uploading") return "Uploading…";
  if (stage.step === "saving") return "Saving the click track…";
  return `Finding key and tempo… ${Math.round((stage.progress ?? 0) * 100)}%`;
}
