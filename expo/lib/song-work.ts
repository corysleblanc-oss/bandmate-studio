import { analyzeSong } from "./analysis";
import { createClickUpload, createSong, saveSongAnalysis, type ListSongsOutput } from "./api.gen";
import { canDecode, decodeAudio } from "./decode";
import { fetchBytes, type PickedFile, readBytes, uploadBytes } from "./files";

export type Song = ListSongsOutput["songs"][number];
export type Stage = { step: "uploading" | "listening" | "saving"; progress?: number };

const titleOf = (fileName: string) => fileName.replace(/\.(mp3|wav)$/i, "").replace(/[_-]+/g, " ").trim() || "Untitled";
const mimeOf = (file: PickedFile) => file.mimeType || (/\.wav$/i.test(file.name) ? "audio/wav" : "audio/mpeg");

/** Listens to a song's audio, then saves its key, tempo map and click track for the whole band. */
export async function analyzeAndSave(songId: string, bytes: Uint8Array, onStage: (stage: Stage) => void): Promise<Song> {
  onStage({ step: "listening", progress: 0 });
  const { channels, sampleRate } = await decodeAudio(bytes);
  const analysis = await analyzeSong(channels, sampleRate, (progress) => onStage({ step: "listening", progress }));
  onStage({ step: "saving" });
  if (analysis.clickWav) {
    const { uploadUrl } = await createClickUpload({ id: songId });
    await uploadBytes(uploadUrl, analysis.clickWav, "audio/wav");
  }
  return saveSongAnalysis({
    id: songId,
    durationSeconds: analysis.durationSeconds,
    key: analysis.key,
    keyChanges: analysis.keyChanges,
    bpm: analysis.bpm,
    tempoMap: analysis.tempoMap,
    hasClick: analysis.clickWav !== null,
  });
}

/** Uploads a picked MP3 or WAV, then analyzes it where this phone can. */
export async function addSong(file: PickedFile, onStage: (stage: Stage) => void): Promise<Song> {
  onStage({ step: "uploading" });
  const bytes = await readBytes(file);
  const mime = mimeOf(file);
  const { song, uploadUrl } = await createSong({ title: titleOf(file.name), fileName: file.name, mime });
  await uploadBytes(uploadUrl, bytes, mime);
  if (!canDecode) return song;
  return analyzeAndSave(song.id, bytes, onStage);
}

/** Analyzes a song that is already uploaded. */
export async function analyzeExisting(song: Song, onStage: (stage: Stage) => void): Promise<Song> {
  if (!song.url) throw new Error("Song file is missing");
  onStage({ step: "listening", progress: 0 });
  const bytes = await fetchBytes(song.url);
  return analyzeAndSave(song.id, bytes, onStage);
}

export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
