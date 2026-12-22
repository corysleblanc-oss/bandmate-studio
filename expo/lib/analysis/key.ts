import { breathe, fft, hann } from "./fft";

export type KeyChange = { atSeconds: number; key: string };
export type KeyResult = { key: string; keyChanges: KeyChange[] };

const NOTES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
// Krumhansl-Kessler key profiles: how strongly each scale degree is heard in a major and a minor key.
const MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

const FRAME = 4096;
const HOP = 2048;
const WINDOW_SECONDS = 16;
const WINDOW_HOP_SECONDS = 8;
// A new key counts as a key change only once it has held for this many windows in a row (about half a minute).
const MIN_RUN = 3;

function correlate(chroma: ArrayLike<number>, profile: number[], shift: number): number {
  let mc = 0;
  let mp = 0;
  for (let i = 0; i < 12; i++) {
    mc += chroma[i]!;
    mp += profile[i]!;
  }
  mc /= 12;
  mp /= 12;
  let num = 0;
  let dc = 0;
  let dp = 0;
  for (let i = 0; i < 12; i++) {
    const c = chroma[(i + shift) % 12]! - mc;
    const p = profile[i]! - mp;
    num += c * p;
    dc += c * c;
    dp += p * p;
  }
  return dc > 0 ? num / Math.sqrt(dc * dp) : 0;
}

/** The key whose profile fits a 12-bin pitch-class histogram best, such as "A minor". */
export function keyOfChroma(chroma: ArrayLike<number>): string {
  let best = -Infinity;
  let name = "C major";
  for (let tonic = 0; tonic < 12; tonic++) {
    const major = correlate(chroma, MAJOR, tonic);
    if (major > best) {
      best = major;
      name = `${NOTES[tonic]} major`;
    }
    const minor = correlate(chroma, MINOR, tonic);
    if (minor > best) {
      best = minor;
      name = `${NOTES[tonic]} minor`;
    }
  }
  return name;
}

/** Finds the song's main key, and each later point where a different key takes over and holds. */
export async function detectKey(
  samples: Float32Array,
  sampleRate: number,
  onProgress?: (fraction: number) => void,
): Promise<KeyResult> {
  const window = hann(FRAME);
  const binPitch = new Int8Array(FRAME / 2).fill(-1);
  for (let k = 1; k < FRAME / 2; k++) {
    const freq = (k * sampleRate) / FRAME;
    if (freq < 65 || freq > 2000) continue;
    const midi = Math.round(69 + 12 * Math.log2(freq / 440));
    binPitch[k] = ((midi % 12) + 12) % 12;
  }
  const frames: Float32Array[] = [];
  const re = new Float32Array(FRAME);
  const im = new Float32Array(FRAME);
  const total = Math.max(0, Math.floor((samples.length - FRAME) / HOP) + 1);
  for (let f = 0; f < total; f++) {
    const start = f * HOP;
    for (let i = 0; i < FRAME; i++) {
      re[i] = samples[start + i]! * window[i]!;
      im[i] = 0;
    }
    fft(re, im);
    const chroma = new Float32Array(12);
    for (let k = 1; k < FRAME / 2; k++) {
      const pc = binPitch[k]!;
      if (pc < 0) continue;
      chroma[pc] = chroma[pc]! + Math.hypot(re[k]!, im[k]!);
    }
    frames.push(chroma);
    if (f % 64 === 63) {
      onProgress?.(f / total);
      await breathe();
    }
  }
  if (frames.length === 0) return { key: "Unknown", keyChanges: [] };

  const whole = new Float32Array(12);
  for (const frame of frames) for (let i = 0; i < 12; i++) whole[i] = whole[i]! + frame[i]!;
  const key = keyOfChroma(whole);

  const framesPerSecond = sampleRate / HOP;
  const size = Math.round(WINDOW_SECONDS * framesPerSecond);
  const step = Math.round(WINDOW_HOP_SECONDS * framesPerSecond);
  const windows: { atSeconds: number; key: string }[] = [];
  for (let start = 0; start + size <= frames.length; start += step) {
    const sum = new Float32Array(12);
    let energy = 0;
    for (let f = start; f < start + size; f++) {
      const frame = frames[f]!;
      for (let i = 0; i < 12; i++) {
        sum[i] = sum[i]! + frame[i]!;
        energy += frame[i]!;
      }
    }
    // A silent stretch has no key; it keeps the key around it.
    windows.push({ atSeconds: start / framesPerSecond, key: energy > 1e-3 ? keyOfChroma(sum) : "" });
  }

  // Keep only keys that hold: a run shorter than MIN_RUN windows is a passing chord, not a key change.
  const runs: { atSeconds: number; key: string; length: number }[] = [];
  for (const w of windows) {
    const last = runs[runs.length - 1];
    if (last && (last.key === w.key || w.key === "")) last.length++;
    else if (w.key !== "") runs.push({ ...w, length: 1 });
  }
  const held = runs.filter((r) => r.length >= MIN_RUN);
  const keyChanges: KeyChange[] = [];
  let current = held[0]?.key ?? key;
  for (const run of held.slice(1)) {
    if (run.key === current) continue;
    current = run.key;
    // A window that first reads as the new key started hearing it about half a window earlier.
    keyChanges.push({ atSeconds: Math.round(run.atSeconds + WINDOW_HOP_SECONDS / 2), key: run.key });
  }
  // With key changes, the song's key is the one it opens in.
  return { key: keyChanges.length > 0 ? (held[0]?.key ?? key) : key, keyChanges };
}
