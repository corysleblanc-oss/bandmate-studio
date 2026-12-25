import { breathe, fft, hann } from "./fft";

export type TempoPoint = { atSeconds: number; bpm: number };
export type TempoResult = { bpm: number; tempoMap: TempoPoint[]; beats: number[] };

const FRAME = 1024;
const HOP = 256;
const MIN_BPM = 55;
const MAX_BPM = 210;
const TIGHTNESS = 100;
// A section counts as a new tempo when it runs this much faster or slower than the one before.
const TEMPO_CHANGE = 0.04;
const GROUP_BEATS = 8;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

// A found beat belongs to an even grid when it lands within this share of a beat from its grid line.
const GRID_REACH = 0.15;
// A song keeps one tempo when this share of its beats sit on one even grid.
const GRID_SHARE = 0.85;

/**
 * The one even beat grid a song's beats sit on, or null when the song speeds up, slows down or changes tempo.
 * Beat finding wobbles by a few hundredths of a second and often misplaces the first beats of an intro; a song
 * played to a click has one tempo throughout, so its tempo and click come from the whole song at once.
 */
export function steadyGrid(beats: number[], roughPeriod: number): { period: number; first: number } | null {
  const n = beats.length;
  if (n < 16 || !(roughPeriod > 0)) return null;
  const mid = n >> 1;
  let period = roughPeriod;
  let origin = beats[mid]!;
  let inliers = 0;
  // Fit the middle of the song first and widen from there, so a small error in the first guess never adds up
  // to a whole beat by the time the fit reaches the ends.
  for (let reach = 16; ; reach *= 2) {
    const from = Math.max(0, mid - reach);
    const to = Math.min(n, mid + reach);
    for (let pass = 0; pass < 3; pass++) {
      let count = 0;
      let sk = 0;
      let st = 0;
      let skk = 0;
      let skt = 0;
      for (let i = from; i < to; i++) {
        const k = Math.round((beats[i]! - origin) / period);
        if (Math.abs(beats[i]! - origin - k * period) > GRID_REACH * period) continue;
        count++;
        sk += k;
        st += beats[i]!;
        skk += k * k;
        skt += k * beats[i]!;
      }
      const spread = count * skk - sk * sk;
      if (count < 8 || spread === 0) return null;
      period = (count * skt - sk * st) / spread;
      origin = (st - period * sk) / count;
      inliers = count;
    }
    if (from === 0 && to === n) break;
  }
  if (inliers < n * GRID_SHARE) return null;
  const first = origin - Math.floor(origin / period) * period;
  return { period, first };
}

/** How strongly new sound arrives at each frame: peaks where notes and drum hits start. */
async function onsetEnvelope(samples: Float32Array, onProgress?: (fraction: number) => void): Promise<Float32Array> {
  const window = hann(FRAME);
  const total = Math.max(0, Math.floor((samples.length - FRAME) / HOP) + 1);
  const env = new Float32Array(total);
  const re = new Float32Array(FRAME);
  const im = new Float32Array(FRAME);
  let prev = new Float32Array(FRAME / 2);
  let cur = new Float32Array(FRAME / 2);
  for (let f = 0; f < total; f++) {
    const start = f * HOP;
    for (let i = 0; i < FRAME; i++) {
      re[i] = samples[start + i]! * window[i]!;
      im[i] = 0;
    }
    fft(re, im);
    let flux = 0;
    for (let k = 1; k < FRAME / 2; k++) {
      const mag = Math.log1p(100 * Math.hypot(re[k]!, im[k]!));
      cur[k] = mag;
      const d = mag - prev[k]!;
      if (d > 0) flux += d;
    }
    env[f] = flux;
    const swap = prev;
    prev = cur;
    cur = swap;
    if (f % 256 === 255) {
      onProgress?.(f / total);
      await breathe();
    }
  }
  // Remove the slow-moving level so only the hits stand out, then scale to unit spread.
  const radius = 8;
  const out = new Float32Array(total);
  let sum = 0;
  for (let i = 0; i < Math.min(total, radius); i++) sum += env[i]!;
  let count = Math.min(total, radius);
  for (let i = 0; i < total; i++) {
    if (i + radius < total) {
      sum += env[i + radius]!;
      count++;
    }
    if (i - radius - 1 >= 0) {
      sum -= env[i - radius - 1]!;
      count--;
    }
    out[i] = Math.max(0, env[i]! - sum / count);
  }
  let sq = 0;
  for (let i = 0; i < total; i++) sq += out[i]! * out[i]!;
  const std = Math.sqrt(sq / Math.max(1, total)) || 1;
  for (let i = 0; i < total; i++) out[i] = out[i]! / std;
  return out;
}

/** The beat period, in frames, that the envelope between `from` and `to` repeats at most strongly. */
function periodOf(env: Float32Array, from: number, to: number, minLag: number, maxLag: number, fps: number, prior?: number): number {
  let best = -Infinity;
  let bestLag = minLag;
  const scores = new Float32Array(maxLag + 2);
  for (let lag = Math.max(1, minLag - 1); lag <= maxLag + 1; lag++) {
    let acc = 0;
    for (let i = from; i + lag < to; i++) acc += env[i]! * env[i + lag]!;
    acc /= Math.max(1, to - from - lag);
    scores[lag] = acc;
  }
  for (let lag = minLag; lag <= maxLag; lag++) {
    const bpm = (60 * fps) / lag;
    // People hear the beat nearest a walking pace, so that reading wins between a tempo and its double or half.
    const center = prior ?? 120;
    const spread = prior ? 0.25 : 1;
    const weight = Math.exp(-0.5 * (Math.log2(bpm / center) / spread) ** 2);
    const score = scores[lag]! * weight;
    if (score > best) {
      best = score;
      bestLag = lag;
    }
  }
  // Parabolic interpolation between neighbouring lags gives a period finer than one frame.
  const a = scores[bestLag - 1] ?? 0;
  const b = scores[bestLag]!;
  const c = scores[bestLag + 1] ?? 0;
  const denom = a - 2 * b + c;
  const offset = denom !== 0 ? (0.5 * (a - c)) / denom : 0;
  return bestLag + Math.max(-0.5, Math.min(0.5, offset));
}

/** Finds the tempo, where it changes, and the time of every beat. */
export async function detectTempo(
  samples: Float32Array,
  sampleRate: number,
  onProgress?: (fraction: number) => void,
): Promise<TempoResult> {
  const fps = sampleRate / HOP;
  const env = await onsetEnvelope(samples, (f) => onProgress?.(f * 0.7));
  const n = env.length;
  const minLag = Math.floor((60 * fps) / MAX_BPM);
  const maxLag = Math.ceil((60 * fps) / MIN_BPM);
  if (n < maxLag * 4) return { bpm: 0, tempoMap: [], beats: [] };

  const globalPeriod = periodOf(env, 0, n, minLag, maxLag, fps);
  const globalBpm = (60 * fps) / globalPeriod;
  await breathe();

  // Local beat period every few seconds, so a song that speeds up or slows down keeps its beats.
  const win = Math.round(8 * fps);
  const step = Math.round(4 * fps);
  const centers: number[] = [];
  const periods: number[] = [];
  for (let start = 0; start + win <= n; start += step) {
    const lo = Math.max(minLag, Math.floor(globalPeriod * 0.6));
    const hi = Math.min(maxLag, Math.ceil(globalPeriod * 1.6));
    centers.push(start + win / 2);
    periods.push(periodOf(env, start, start + win, lo, hi, fps, globalBpm));
  }
  onProgress?.(0.8);
  await breathe();
  // A median over three windows drops a single misread window.
  const smooth = periods.map((_, i) => median(periods.slice(Math.max(0, i - 1), Math.min(periods.length, i + 2))));
  const periodAt = (frame: number): number => {
    if (smooth.length === 0) return globalPeriod;
    if (frame <= centers[0]!) return smooth[0]!;
    for (let i = 1; i < centers.length; i++) {
      if (frame <= centers[i]!) {
        const t = (frame - centers[i - 1]!) / (centers[i]! - centers[i - 1]!);
        return smooth[i - 1]! + t * (smooth[i]! - smooth[i - 1]!);
      }
    }
    return smooth[smooth.length - 1]!;
  };

  // Dynamic programming (after Ellis, 2007): the best chain of beats lands on strong onsets, evenly spaced.
  const score = new Float32Array(n);
  const back = new Int32Array(n).fill(-1);
  for (let t = 0; t < n; t++) {
    const p = periodAt(t);
    const from = Math.max(0, Math.round(t - 2 * p));
    const to = Math.round(t - p / 2);
    let best = 0;
    let bestTau = -1;
    for (let tau = from; tau <= to && tau < t; tau++) {
      const s = score[tau]! - TIGHTNESS * Math.log((t - tau) / p) ** 2;
      if (bestTau < 0 || s > best) {
        best = s;
        bestTau = tau;
      }
    }
    score[t] = env[t]! + (bestTau >= 0 ? best : 0);
    back[t] = bestTau;
    if (t % 4096 === 4095) await breathe();
  }
  let end = n - 1;
  const tail = Math.max(0, n - Math.round(periodAt(n - 1)));
  for (let t = tail; t < n; t++) if (score[t]! > score[end]!) end = t;
  const frames: number[] = [];
  for (let t = end; t >= 0; t = back[t]!) {
    frames.push(t);
    if (back[t]! < 0) break;
  }
  frames.reverse();
  // A frame's energy sits at the middle of its analysis window.

  const rawBeats = frames.map((f) => (f * HOP + FRAME / 2) / sampleRate);
  const grid = steadyGrid(rawBeats, globalPeriod / fps);
  if (grid) {
    const steady = Math.round((60 / grid.period) * 10) / 10;
    const duration = samples.length / sampleRate;
    const even: number[] = [];
    for (let k = 0; grid.first + k * grid.period < duration; k++) even.push(grid.first + k * grid.period);
    onProgress?.(1);
    return { bpm: steady, tempoMap: [{ atSeconds: 0, bpm: steady }], beats: even };
  }
  const beats = rawBeats;
  onProgress?.(1);

  if (beats.length < 4) return { bpm: Math.round(globalBpm * 10) / 10, tempoMap: [{ atSeconds: 0, bpm: Math.round(globalBpm * 10) / 10 }], beats };
  const intervals = beats.slice(1).map((b, i) => b - beats[i]!);
  // A group's tempo comes from its whole span, which is finer than any single beat-to-beat gap.
  const groupTempos: number[] = [];
  for (let i = 0; i + GROUP_BEATS < beats.length; i += GROUP_BEATS) {
    groupTempos.push((60 * GROUP_BEATS) / (beats[i + GROUP_BEATS]! - beats[i]!));
  }
  const bpm = Math.round((groupTempos.length > 0 ? median(groupTempos) : 60 / median(intervals)) * 10) / 10;

  const tempoMap: TempoPoint[] = [];
  let pending: TempoPoint | null = null;
  for (let g = 0; g < groupTempos.length; g++) {
    const i = g * GROUP_BEATS;
    const groupBpm = groupTempos[g]!;
    const last = tempoMap[tempoMap.length - 1];
    if (!last) {
      tempoMap.push({ atSeconds: 0, bpm: Math.round(groupBpm * 10) / 10 });
      continue;
    }
    const differs = Math.abs(groupBpm - last.bpm) / last.bpm > TEMPO_CHANGE;
    if (!differs) {
      pending = null;
      continue;
    }
    // Two groups in a row must agree before the map records a new tempo.
    if (pending && Math.abs(groupBpm - pending.bpm) / pending.bpm <= TEMPO_CHANGE) {
      tempoMap.push({ atSeconds: pending.atSeconds, bpm: Math.round(((pending.bpm + groupBpm) / 2) * 10) / 10 });
      pending = null;
    } else {
      pending = { atSeconds: Math.round(beats[i]! * 10) / 10, bpm: groupBpm };
    }
  }
  if (tempoMap.length === 0) tempoMap.push({ atSeconds: 0, bpm });
  return { bpm, tempoMap, beats };
}
