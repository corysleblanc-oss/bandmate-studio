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
// How much better the new key must fit a stretch than the key the song is in before it counts as a change.
const CHANGE_MARGIN = 0.1;
// How far below the best fit a key a fifth away may score and still be taken when its own note is the one played.
const NEIGHBOUR_REACH = 0.3;
const NEIGHBOUR_LEAD = 1.15;
const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];
const MINOR_SCALE = [0, 2, 3, 5, 7, 8, 10];

type Key = { tonic: number; minor: boolean };
const nameOf = (k: Key) => `${NOTES[k.tonic]} ${k.minor ? "minor" : "major"}`;
const sameKey = (a: Key, b: Key) => a.tonic === b.tonic && a.minor === b.minor;
const scaleOf = (k: Key) => (k.minor ? MINOR_SCALE : MAJOR_SCALE).map((step) => (k.tonic + step) % 12);
const fit = (chroma: ArrayLike<number>, k: Key) => correlate(chroma, k.minor ? MINOR : MAJOR, k.tonic);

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

function bestKey(chroma: ArrayLike<number>): Key {
  let best = -Infinity;
  let key: Key = { tonic: 0, minor: false };
  for (let tonic = 0; tonic < 12; tonic++) {
    for (const minor of [false, true]) {
      const score = fit(chroma, { tonic, minor });
      if (score > best) {
        best = score;
        key = { tonic, minor };
      }
    }
  }
  return settle(chroma, key, best);
}

/**
 * The best-fitting profile can land a fifth away from the real key: a song in A that leans on its E chord fits
 * E major well. The two keys differ by one note (D in A major, D sharp in E major), so when the neighbour's
 * note is the one actually played, the neighbour is the key.
 */
function settle(chroma: ArrayLike<number>, start: Key, best: number): Key {
  let key = start;
  for (let moves = 0; moves < 3; moves++) {
    const here = scaleOf(key);
    let next: Key | null = null;
    for (const shift of [7, 5]) {
      const neighbour: Key = { tonic: (key.tonic + shift) % 12, minor: key.minor };
      if (best - fit(chroma, neighbour) > NEIGHBOUR_REACH) continue;
      const there = scaleOf(neighbour);
      const its = there.find((note) => !here.includes(note))!;
      const ours = here.find((note) => !there.includes(note))!;
      if (chroma[its]! > chroma[ours]! * NEIGHBOUR_LEAD) next = neighbour;
    }
    if (!next) break;
    key = next;
  }
  return key;
}

/** The key whose profile fits a 12-bin pitch-class histogram best, such as "A minor". */
export function keyOfChroma(chroma: ArrayLike<number>): string {
  return nameOf(bestKey(chroma));
}

/**
 * Whether a stretch that fits `to` best has really left `from`. A song in A that sits on its E chord for a while
 * fits E major a little better, yet it is still in A: neighbouring keys share all but one or two notes, so the
 * stretch must actually play the notes only the new key has more than the ones it would give up.
 */
function hasLeft(from: Key, to: Key, chroma: ArrayLike<number>): boolean {
  if (sameKey(from, to)) return false;
  const before = scaleOf(from);
  const after = scaleOf(to);
  const gained = after.filter((note) => !before.includes(note));
  const lost = before.filter((note) => !after.includes(note));
  // A major key and its relative minor are the same notes; moving between them is not a key change.
  if (gained.length === 0) return false;
  if (fit(chroma, to) - fit(chroma, from) < CHANGE_MARGIN) return false;
  if (gained.length <= 2) {
    const heard = (notes: number[]) => notes.reduce((sum, note) => sum + chroma[note]!, 0);
    if (heard(gained) <= heard(lost)) return false;
  }
  return true;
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
  const overall = bestKey(whole);

  const framesPerSecond = sampleRate / HOP;
  const size = Math.round(WINDOW_SECONDS * framesPerSecond);
  const step = Math.round(WINDOW_HOP_SECONDS * framesPerSecond);
  // Stretches of the song that keep fitting one key best, with what was heard in them.
  const runs: { atSeconds: number; key: Key; chroma: Float32Array; length: number }[] = [];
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
    const last = runs[runs.length - 1];
    // A silent stretch has no key; it keeps the key around it.
    if (energy <= 1e-3) {
      if (last) last.length++;
      continue;
    }
    const key = bestKey(sum);
    if (last && sameKey(last.key, key)) {
      last.length++;
      for (let i = 0; i < 12; i++) last.chroma[i] = last.chroma[i]! + sum[i]!;
    } else {
      runs.push({ atSeconds: start / framesPerSecond, key, chroma: sum, length: 1 });
    }
  }

  // A run shorter than MIN_RUN windows is a passing chord, not a key change.
  const held = runs.filter((r) => r.length >= MIN_RUN);
  let current = overall;
  let opening = overall;
  const keyChanges: KeyChange[] = [];
  held.forEach((run, i) => {
    if (!hasLeft(current, run.key, run.chroma)) return;
    current = run.key;
    // A song that opens somewhere other than where most of it sits is in the key it opens in.
    if (i === 0) opening = run.key;
    // A window that first reads as the new key started hearing it about half a window earlier.
    else keyChanges.push({ atSeconds: Math.round(run.atSeconds + WINDOW_HOP_SECONDS / 2), key: nameOf(run.key) });
  });
  return { key: nameOf(keyChanges.length > 0 ? opening : overall), keyChanges };
}
