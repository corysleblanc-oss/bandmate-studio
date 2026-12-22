/** The rate every analysis step works at: enough for pitch up to 5 kHz and light enough for a phone. */
export const ANALYSIS_RATE = 11025;

/** Averages the channels into one and brings the rate down to ANALYSIS_RATE. */
export function toAnalysisMono(channels: Float32Array[], sampleRate: number): Float32Array {
  const length = channels[0]?.length ?? 0;
  const ratio = sampleRate / ANALYSIS_RATE;
  if (ratio <= 1) {
    const out = new Float32Array(length);
    for (const ch of channels) for (let i = 0; i < length; i++) out[i] = out[i]! + ch[i]! / channels.length;
    return out;
  }
  const outLength = Math.floor(length / ratio);
  const out = new Float32Array(outLength);
  for (let i = 0; i < outLength; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(length, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (const ch of channels) for (let j = start; j < end; j++) sum += ch[j]!;
    out[i] = sum / (Math.max(1, end - start) * channels.length);
  }
  return out;
}
