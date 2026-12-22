import { clickTimes, clickTrackWav } from "./click";
import { detectKey, type KeyChange } from "./key";
import { ANALYSIS_RATE, toAnalysisMono } from "./prep";
import { detectTempo, type TempoPoint } from "./tempo";

export type SongAnalysis = {
  durationSeconds: number;
  key: string;
  keyChanges: KeyChange[];
  bpm: number;
  tempoMap: TempoPoint[];
  /** A WAV click track that follows the song's beats, or null when no steady beat was found. */
  clickWav: Uint8Array | null;
};

/** Works out a song's key, key changes, tempo and tempo map, and builds its practice click track. */
export async function analyzeSong(
  channels: Float32Array[],
  sampleRate: number,
  onProgress?: (fraction: number) => void,
): Promise<SongAnalysis> {
  const durationSeconds = (channels[0]?.length ?? 0) / sampleRate;
  const mono = toAnalysisMono(channels, sampleRate);
  const key = await detectKey(mono, ANALYSIS_RATE, (f) => onProgress?.(f * 0.45));
  const tempo = await detectTempo(mono, ANALYSIS_RATE, (f) => onProgress?.(0.45 + f * 0.5));
  const times = clickTimes(tempo.beats, durationSeconds);
  const clickWav = times.length > 0 ? clickTrackWav(times, durationSeconds) : null;
  onProgress?.(1);
  return { durationSeconds, key: key.key, keyChanges: key.keyChanges, bpm: tempo.bpm, tempoMap: tempo.tempoMap, clickWav };
}
