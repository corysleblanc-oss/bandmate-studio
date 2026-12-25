/** Several recordings of the same song played from one clock, so they can never drift apart. */
export type SyncedTracks = {
  /** Downloads and prepares every track; `onProgress` gets how many are ready so far. */
  load(sources: { name: string; url: string }[], onProgress: (ready: number) => void): Promise<void>;
  setMuted(name: string, muted: boolean): void;
  play(): void;
  pause(): void;
  seek(seconds: number): void;
  position(): number;
  duration(): number;
  playing(): boolean;
  dispose(): void;
};

/** Null where the phone app plays tracks with its own players instead. */
export const createSyncedTracks: (() => SyncedTracks) | null = null;
