import { describe, expect, test } from "bun:test";

import { clickTimes, clickTrackWav, CLICK_RATE } from "./click";
import { detectKey } from "./key";
import { detectTempo, steadyGrid } from "./tempo";

const RATE = 11025;
const midi = (note: number) => 440 * 2 ** ((note - 69) / 12);

/** Triads, one per two seconds, each note with a few harmonics, as a guitar or piano would sound them. */
function chords(progression: number[][], seconds: number): Float32Array {
  const out = new Float32Array(Math.round(seconds * RATE));
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    const chord = progression[Math.floor(t / 2) % progression.length]!;
    let v = 0;
    for (const note of chord) for (let h = 1; h <= 3; h++) v += Math.sin(2 * Math.PI * midi(note) * h * t) / (h * h);
    out[i] = v * 0.1;
  }
  return out;
}

/** Short noise bursts on every beat, like a drummer's hi-hat; tempo may change between sections. */
function drums(sections: { bpm: number; seconds: number }[]): Float32Array {
  const total = sections.reduce((s, x) => s + x.seconds, 0);
  const out = new Float32Array(Math.round(total * RATE));
  let offset = 0;
  let seed = 1;
  for (const { bpm, seconds } of sections) {
    for (let beat = 0; beat * (60 / bpm) < seconds; beat++) {
      const start = Math.round((offset + beat * (60 / bpm)) * RATE);
      for (let i = 0; i < 400 && start + i < out.length; i++) {
        seed = (seed * 16807) % 2147483647;
        out[start + i] = (seed / 2147483647 - 0.5) * Math.exp(-i / 80);
      }
    }
    offset += seconds;
  }
  return out;
}

// I IV V I in a major key, rooted at the given MIDI note.
const majorProgression = (root: number) => [
  [root, root + 4, root + 7],
  [root + 5, root + 9, root + 12],
  [root + 7, root + 11, root + 14],
  [root, root + 4, root + 7],
];
// i iv v i in a minor key.
const minorProgression = (root: number) => [
  [root, root + 3, root + 7],
  [root + 5, root + 8, root + 12],
  [root + 7, root + 10, root + 14],
  [root, root + 3, root + 7],
];

describe("key detection", () => {
  test("names the key of a song in C major", async () => {
    const result = await detectKey(chords(majorProgression(60), 40), RATE);
    expect(result.key).toBe("C major");
    expect(result.keyChanges).toEqual([]);
  });

  test("names the key of a song in A minor", async () => {
    const result = await detectKey(chords(minorProgression(57), 40), RATE);
    expect(result.key).toBe("A minor");
  });

  test("reports a key change inside a song, and when it happens", async () => {
    const first = chords(majorProgression(60), 64);
    const second = chords(majorProgression(66), 64);
    const song = new Float32Array(first.length + second.length);
    song.set(first);
    song.set(second, first.length);
    const result = await detectKey(song, RATE);
    expect(result.key).toBe("C major");
    expect(result.keyChanges).toHaveLength(1);
    expect(result.keyChanges[0]!.key).toBe("F# major");
    expect(Math.abs(result.keyChanges[0]!.atSeconds - 64)).toBeLessThanOrEqual(8);
  });

  test("a song in A that sits on its E chord for a while stays in A", async () => {
    const A = [57, 61, 64];
    const D = [62, 66, 69];
    const E = [64, 68, 71];
    const verse = chords([A, D, E, A], 48);
    // The chorus leans on E but still plays D, the note A major has and E major does not.
    const chorus = chords([E, E, A, E, E, D], 48);
    const song = new Float32Array(verse.length * 2 + chorus.length * 2);
    song.set(verse);
    song.set(chorus, verse.length);
    song.set(verse, verse.length + chorus.length);
    song.set(chorus, verse.length * 2 + chorus.length);
    const result = await detectKey(song, RATE);
    expect(result.key).toBe("A major");
    expect(result.keyChanges).toEqual([]);
  });

  test("still reports a real move up a fifth", async () => {
    const first = chords(majorProgression(60), 64);
    const second = chords(majorProgression(67), 64);
    const song = new Float32Array(first.length + second.length);
    song.set(first);
    song.set(second, first.length);
    const result = await detectKey(song, RATE);
    expect(result.key).toBe("C major");
    expect(result.keyChanges.map((c) => c.key)).toEqual(["G major"]);
  });

  test("a verse in A minor and a chorus in C major is one key", async () => {
    const first = chords(minorProgression(57), 64);
    const second = chords(majorProgression(60), 64);
    const song = new Float32Array(first.length + second.length);
    song.set(first);
    song.set(second, first.length);
    const result = await detectKey(song, RATE);
    expect(result.keyChanges).toEqual([]);
  });
});

describe("tempo detection", () => {
  test("finds a steady 120 BPM", async () => {
    const result = await detectTempo(drums([{ bpm: 120, seconds: 40 }]), RATE);
    expect(Math.abs(result.bpm - 120)).toBeLessThan(1.5);
    expect(result.tempoMap).toHaveLength(1);
  });

  test("finds a steady 92 BPM", async () => {
    const result = await detectTempo(drums([{ bpm: 92, seconds: 40 }]), RATE);
    expect(Math.abs(result.bpm - 92)).toBeLessThan(1.5);
  });

  test("maps a tempo change inside a song", async () => {
    const result = await detectTempo(
      drums([
        { bpm: 100, seconds: 48 },
        { bpm: 124, seconds: 48 },
      ]),
      RATE,
    );
    expect(result.tempoMap.length).toBeGreaterThanOrEqual(2);
    expect(Math.abs(result.tempoMap[0]!.bpm - 100)).toBeLessThan(3);
    const last = result.tempoMap[result.tempoMap.length - 1]!;
    expect(Math.abs(last.bpm - 124)).toBeLessThan(3);
    expect(Math.abs(last.atSeconds - 48)).toBeLessThan(10);
  });

  test("puts the beats on the hits", async () => {
    const result = await detectTempo(drums([{ bpm: 120, seconds: 40 }]), RATE);
    const middle = result.beats.filter((b) => b > 5 && b < 35);
    for (const beat of middle) {
      const nearest = Math.round(beat / 0.5) * 0.5;
      expect(Math.abs(beat - nearest)).toBeLessThan(0.06);
    }
  });
});

describe("one tempo for a song played to a click", () => {
  const period = 60 / 122;
  // Found beats wobble a little, and the first one of an intro often lands in the wrong place.
  const found = Array.from({ length: 200 }, (_, i) => 0.24 + i * period + (i % 5 === 0 ? 0.02 : -0.005));
  found[0] = 0.046;

  test("a 122 BPM song with a misread first beat is 122 from the start", () => {
    const grid = steadyGrid(found, 60 / 121);
    expect(grid).not.toBeNull();
    expect(60 / grid!.period).toBeCloseTo(122, 1);
    expect(grid!.first).toBeCloseTo(0.24, 1);
  });

  test("a song that changes tempo halfway is not forced onto one grid", () => {
    const beats: number[] = [];
    for (let i = 0; i < 100; i++) beats.push(i * 0.5);
    for (let i = 0; i < 100; i++) beats.push(50 + i * 0.4);
    expect(steadyGrid(beats, 0.5)).toBeNull();
  });

  test("a steady song gets one tempo and evenly spaced clicks", async () => {
    const result = await detectTempo(drums([{ bpm: 122, seconds: 40 }]), RATE);
    expect(result.bpm).toBeCloseTo(122, 0);
    expect(result.tempoMap).toEqual([{ atSeconds: 0, bpm: result.bpm }]);
    const gaps = result.beats.slice(1).map((b, i) => b - result.beats[i]!);
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(0.001);
  });
});

describe("click track", () => {
  test("clicks cover the whole song at the song's tempo", () => {
    const times = clickTimes([1, 1.5, 2, 2.5], 4);
    expect(times).toEqual([0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5]);
  });

  test("is a WAV file as long as the song with a click at each beat", () => {
    const wav = clickTrackWav([0, 0.5, 1], 2);
    expect(String.fromCharCode(...wav.slice(0, 4))).toBe("RIFF");
    expect(wav.length).toBe(44 + 2 * CLICK_RATE * 2);
    const view = new DataView(wav.buffer);
    const peakNear = (seconds: number) => {
      let peak = 0;
      const start = 44 + Math.round(seconds * CLICK_RATE) * 2;
      for (let i = 0; i < 200; i++) peak = Math.max(peak, Math.abs(view.getInt16(start + i * 2, true)));
      return peak;
    };
    expect(peakNear(0.5)).toBeGreaterThan(10000);
    expect(peakNear(0.75)).toBe(0);
  });
});
