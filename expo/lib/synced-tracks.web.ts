export type SyncedTracks = {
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

// Lower than CD rate and one channel: five tracks of a long song must fit in a phone browser's memory.
const RATE = 32000;
// A short lead so every track is scheduled before the shared start time arrives.
const LEAD_SECONDS = 0.08;

type Track = { buffer: AudioBuffer; gain: GainNode; source: AudioBufferSourceNode | null };

function openContext(): AudioContext {
  try {
    return new AudioContext({ sampleRate: RATE });
  } catch {
    return new AudioContext();
  }
}

/**
 * Separate audio players each start and buffer on their own, so tracks land a little apart and drift.
 * Here every track is decoded up front and started at the same instant on one audio clock.
 */
function create(): SyncedTracks {
  const context = openContext();
  const tracks = new Map<string, Track>();
  const muted = new Map<string, boolean>();
  let length = 0;
  let offset = 0;
  let startedAt = 0;
  let running = false;
  let closed = false;

  const stopSources = () => {
    for (const track of tracks.values()) {
      if (!track.source) continue;
      try {
        track.source.stop();
      } catch {
        // Already stopped.
      }
      track.source.disconnect();
      track.source = null;
    }
  };

  const position = () => (running ? Math.min(length, Math.max(0, context.currentTime - startedAt)) : offset);

  return {
    async load(sources, onProgress) {
      let ready = 0;
      for (const { name, url } of sources) {
        const response = await fetch(url);
        if (!response.ok) throw new Error("Download failed");
        const decoded = await context.decodeAudioData(await response.arrayBuffer());
        if (closed) return;
        // Fold to one channel and let the decoded copy go before the next track is read.
        const mono = context.createBuffer(1, decoded.length, decoded.sampleRate);
        const out = mono.getChannelData(0);
        for (let ch = 0; ch < decoded.numberOfChannels; ch++) {
          const data = decoded.getChannelData(ch);
          for (let i = 0; i < data.length; i++) out[i] = out[i]! + data[i]! / decoded.numberOfChannels;
        }
        const gain = context.createGain();
        gain.gain.value = muted.get(name) ? 0 : 1;
        gain.connect(context.destination);
        tracks.set(name, { buffer: mono, gain, source: null });
        length = Math.max(length, mono.duration);
        onProgress(++ready);
      }
    },
    setMuted(name, value) {
      muted.set(name, value);
      const track = tracks.get(name);
      if (track) track.gain.gain.value = value ? 0 : 1;
    },
    play() {
      if (running || closed || tracks.size === 0) return;
      // Without this an iPhone's silent switch also silences the tracks.
      const session = (navigator as { audioSession?: { type: string } }).audioSession;
      if (session) session.type = "playback";
      void context.resume();
      if (offset >= length - 0.25) offset = 0;
      const when = context.currentTime + LEAD_SECONDS;
      for (const track of tracks.values()) {
        if (offset >= track.buffer.duration) continue;
        const source = context.createBufferSource();
        source.buffer = track.buffer;
        source.connect(track.gain);
        source.start(when, offset);
        track.source = source;
      }
      startedAt = when - offset;
      running = true;
    },
    pause() {
      if (!running) return;
      offset = position();
      running = false;
      stopSources();
    },
    seek(seconds) {
      const again = running;
      if (running) {
        running = false;
        stopSources();
      }
      offset = Math.min(length, Math.max(0, seconds));
      if (again) this.play();
    },
    position,
    duration: () => length,
    playing: () => running,
    dispose() {
      closed = true;
      running = false;
      stopSources();
      void context.close().catch(() => {});
    },
  };
}

export const createSyncedTracks: (() => SyncedTracks) | null =
  typeof window !== "undefined" && "AudioContext" in window ? create : null;
