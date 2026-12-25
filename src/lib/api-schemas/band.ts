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
  // Written by the band on the song card; null until someone fills it in.
  timeSignature: z.string().nullable(),
  tuning: z.string().nullable(),
  capo: z.number().nullable(),
  notes: z.string().nullable(),
  lyrics: z.string().nullable(),
});

export const TimeSignature = z.string().regex(/^\d{1,2}\/(1|2|4|8|16)$/);

export const SongDemo = z.object({
  id: z.uuid(),
  title: z.string(),
  mime: z.string(),
  url: z.string().nullable(),
  createdAt: Timestamp,
  addedBy: z.string(),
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

export const SongSplit = z.object({
  // One of none, queued, splitting, ready, failed.
  status: z.string(),
  // Why the last split failed, in words for the band; null otherwise.
  message: z.string().nullable(),
  // vocals, bass, drums, guitar, other once the split is ready; empty before.
  tracks: z.array(z.object({ name: z.string(), url: z.string().nullable() })),
  splitsLeft: z.number(),
  splitsLimit: z.number(),
  // Why a split can't be started right now, in words for the band; null when it can.
  blocked: z.string().nullable(),
});

export const LedgerEntry = z.object({
  id: z.uuid(),
  // income or expense.
  kind: z.string(),
  // Always positive; the kind says which way the money went.
  amountCents: z.number(),
  category: z.string(),
  note: z.string().nullable(),
  day: Day,
  addedBy: z.string(),
});

export const LedgerTotals = z.object({
  // Money in minus money out, over every entry.
  balanceCents: z.number(),
  monthInCents: z.number(),
  monthOutCents: z.number(),
});
