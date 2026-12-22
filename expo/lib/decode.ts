import { Audio } from "./sound";

export type Decoded = { channels: Float32Array[]; sampleRate: number };

/** False on a phone whose installed app does not yet include the audio reader. */
export const canDecode = Audio !== null;

/** Turns an MP3 or WAV file into raw samples. */
export async function decodeAudio(bytes: Uint8Array): Promise<Decoded> {
  if (!Audio) throw new Error("Audio decoding is unavailable");
  const copy = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const buffer = await Audio.decodeAudioData(copy, 22050);
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
  return { channels, sampleRate: buffer.sampleRate };
}
