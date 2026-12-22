import { z } from "zod/v4";

export const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const Timestamp = z.iso.datetime({ offset: true });

export const KeyChange = z.object({ atSeconds: z.number(), key: z.string() });
export const TempoPoint = z.object({ atSeconds: z.number(), bpm: z.number() });

export const Song = z.object({
  id: z.uuid(),
  title: z.string(),
  mime: z.string(),
  createdAt: Timestamp,
  durationSeconds: z.number().nullable(),
  key: z.string().nullable(),
  keyChanges: z.array(KeyChange),
  bpm: z.number().nullable(),
  tempoMap: z.array(TempoPoint),
  analyzed: z.boolean(),
  url: z.string().nullable(),
  clickUrl: z.string().nullable(),
});

export const MediaItem = z.object({
  id: z.uuid(),
  // One of artwork, video, lyrics, file.
  kind: z.string(),
  title: z.string(),
  body: z.string().nullable(),
  mime: z.string().nullable(),
  url: z.string().nullable(),
  createdAt: Timestamp,
  addedBy: z.string(),
});
