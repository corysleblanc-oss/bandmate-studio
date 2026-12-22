export type Decoded = { channels: Float32Array[]; sampleRate: number };

export const canDecode = typeof window !== "undefined" && "AudioContext" in window;

/** Turns an MP3 or WAV file into raw samples with the browser's own decoder. */
export async function decodeAudio(bytes: Uint8Array): Promise<Decoded> {
  const context = new AudioContext();
  try {
    const copy = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const buffer = await context.decodeAudioData(copy);
    const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
    return { channels, sampleRate: buffer.sampleRate };
  } finally {
    void context.close();
  }
}
