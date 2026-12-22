export const CLICK_RATE = 11025;

/** Every click time for a song: the detected beats, carried back to the start and on to the end at the nearest tempo. */
export function clickTimes(beats: number[], durationSeconds: number): number[] {
  if (beats.length < 2) return [];
  const times = [...beats];
  const first = beats[1]! - beats[0]!;
  for (let t = beats[0]! - first; t >= 0; t -= first) times.unshift(t);
  const last = beats[beats.length - 1]! - beats[beats.length - 2]!;
  for (let t = beats[beats.length - 1]! + last; t < durationSeconds; t += last) times.push(t);
  return times;
}

/** A mono 16-bit WAV file with one short click at each of the given times. */
export function clickTrackWav(times: number[], durationSeconds: number): Uint8Array {
  const length = Math.ceil(durationSeconds * CLICK_RATE);
  const pcm = new Int16Array(length);
  const clickLength = Math.round(0.03 * CLICK_RATE);
  for (const time of times) {
    const start = Math.round(time * CLICK_RATE);
    for (let i = 0; i < clickLength && start + i < length; i++) {
      const t = i / CLICK_RATE;
      pcm[start + i] = Math.round(Math.sin(2 * Math.PI * 1600 * t) * Math.exp(-t * 140) * 0.8 * 32767);
    }
  }
  const bytes = new Uint8Array(44 + length * 2);
  const view = new DataView(bytes.buffer);
  const text = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i));
  };
  text(0, "RIFF");
  view.setUint32(4, 36 + length * 2, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, CLICK_RATE, true);
  view.setUint32(28, CLICK_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, length * 2, true);
  for (let i = 0; i < length; i++) view.setInt16(44 + i * 2, pcm[i]!, true);
  return bytes;
}
