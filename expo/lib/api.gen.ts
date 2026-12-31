// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

// An enum value in a response that this build was not generated with reaches screens as this literal.
export const UNKNOWN_ENUM_VALUE = "__unknown__";

interface EnumShape {
  enum?: unknown[];
  props?: Record<string, EnumShape>;
  items?: EnumShape;
  anyOf?: Record<string, EnumShape>;
}

function _knownEnums(value: unknown, shape: EnumShape): unknown {
  if (shape.enum) return shape.enum.includes(value) ? value : UNKNOWN_ENUM_VALUE;
  if (shape.anyOf) {
    const branch = shape.anyOf[value === null ? "null" : Array.isArray(value) ? "array" : typeof value];
    return branch ? _knownEnums(value, branch) : value;
  }
  if (Array.isArray(value)) {
    const items = shape.items;
    return items ? value.map((item) => _knownEnums(item, items)) : value;
  }
  if (value !== null && typeof value === "object" && shape.props) {
    const record = value as Record<string, unknown>;
    for (const [key, prop] of Object.entries(shape.props)) {
      if (Object.prototype.hasOwnProperty.call(record, key)) record[key] = _knownEnums(record[key], prop);
    }
  }
  return value;
}

export interface AddDayNoteInput {
  day: string;
  body: string;
}
export interface AddDayNoteOutput {
  id: string;
  day: string;
  userId: string;
  body: string;
  createdAt: string;
}
export function addDayNote(input: AddDayNoteInput): Promise<AddDayNoteOutput> {
  return api.post<AddDayNoteOutput>(`/api/public/notes`, input);
}

export interface AddEventInput {
  day: string;
  kind: "practice" | "show";
  title: string;
  startTime?: string;
}
export interface AddEventOutput {
  id: string;
  day: string;
  kind: string;
  title: string;
  startTime: string | null;
}
export function addEvent(input: AddEventInput): Promise<AddEventOutput> {
  return api.post<AddEventOutput>(`/api/public/events`, input);
}

export interface AddLedgerEntryInput {
  kind: "income" | "expense";
  amountCents: number;
  category: string;
  note?: string;
  day: string;
}
export interface AddLedgerEntryOutput {
  id: string;
}
/** Logs money the band received or spent. */
export function addLedgerEntry(input: AddLedgerEntryInput): Promise<AddLedgerEntryOutput> {
  return api.post<AddLedgerEntryOutput>(`/api/public/ledger`, input);
}

export interface CreateBandInput {
  name: string;
  displayName: string;
}
export interface CreateBandOutput {
  bandId: string;
}
export function createBand(input: CreateBandInput): Promise<CreateBandOutput> {
  return api.post<CreateBandOutput>(`/api/public/band`, input);
}

export interface CreateClickUploadInput {
  id: string;
}
export interface CreateClickUploadOutput {
  uploadUrl: string;
}
export function createClickUpload(input: CreateClickUploadInput): Promise<CreateClickUploadOutput> {
  const { id, ...rest } = input;
  return api.post<CreateClickUploadOutput>(`/api/public/songs/${encodeURIComponent(String(id))}/click`, rest);
}

export interface CreateMediaInput {
  kind: "artwork" | "video" | "lyrics" | "file";
  title: string;
  body?: string;
  fileName?: string;
  mime?: string;
}
export interface CreateMediaOutput {
  id: string;
  uploadUrl: string | null;
}
export function createMedia(input: CreateMediaInput): Promise<CreateMediaOutput> {
  return api.post<CreateMediaOutput>(`/api/public/media`, input);
}

export interface CreateSongInput {
  title: string;
  fileName: string;
  mime: string;
}
export interface CreateSongOutput {
  song: {
    id: string;
    title: string;
    mime: string;
    createdAt: string;
    durationSeconds: number | null;
    key: string | null;
    keyChanges: {
      atSeconds: number;
      key: string;
    }[];
    bpm: number | null;
    tempoMap: {
      atSeconds: number;
      bpm: number;
    }[];
    analyzed: boolean;
    url: string | null;
    clickUrl: string | null;
    timeSignature: string | null;
    tuning: string | null;
    capo: number | null;
    notes: string | null;
    lyrics: string | null;
  };
  uploadUrl: string;
}
export function createSong(input: CreateSongInput): Promise<CreateSongOutput> {
  return api.post<CreateSongOutput>(`/api/public/songs`, input);
}

export interface CreateSongDemoInput {
  id: string;
  title: string;
  fileName: string;
  mime: string;
}
export interface CreateSongDemoOutput {
  demoId: string;
  uploadUrl: string;
}
export function createSongDemo(input: CreateSongDemoInput): Promise<CreateSongDemoOutput> {
  const { id, ...rest } = input;
  return api.post<CreateSongDemoOutput>(`/api/public/songs/${encodeURIComponent(String(id))}/demos`, rest);
}

export interface DeleteAccountOutput {
  ok: boolean;
}
export function deleteAccount(): Promise<DeleteAccountOutput> {
  return api.delete<DeleteAccountOutput>(`/api/public/account`);
}

export interface DeleteDayNoteInput {
  id: string;
}
export interface DeleteDayNoteOutput {
  ok: boolean;
}
export function deleteDayNote(input: DeleteDayNoteInput): Promise<DeleteDayNoteOutput> {
  const { id, ...rest } = input;
  return api.delete<DeleteDayNoteOutput>(`/api/public/notes/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface DeleteEventInput {
  id: string;
}
export interface DeleteEventOutput {
  ok: boolean;
}
export function deleteEvent(input: DeleteEventInput): Promise<DeleteEventOutput> {
  const { id, ...rest } = input;
  return api.delete<DeleteEventOutput>(`/api/public/events/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface DeleteLedgerEntryInput {
  id: string;
}
export interface DeleteLedgerEntryOutput {
  ok: boolean;
}
export function deleteLedgerEntry(input: DeleteLedgerEntryInput): Promise<DeleteLedgerEntryOutput> {
  const { id, ...rest } = input;
  return api.delete<DeleteLedgerEntryOutput>(`/api/public/ledger/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface DeleteMediaInput {
  id: string;
}
export interface DeleteMediaOutput {
  ok: boolean;
}
export function deleteMedia(input: DeleteMediaInput): Promise<DeleteMediaOutput> {
  const { id, ...rest } = input;
  return api.delete<DeleteMediaOutput>(`/api/public/media/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface DeleteSongInput {
  id: string;
}
export interface DeleteSongOutput {
  ok: boolean;
}
export function deleteSong(input: DeleteSongInput): Promise<DeleteSongOutput> {
  const { id, ...rest } = input;
  return api.delete<DeleteSongOutput>(`/api/public/songs/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface DeleteSongDemoInput {
  id: string;
}
export interface DeleteSongDemoOutput {
  ok: boolean;
}
export function deleteSongDemo(input: DeleteSongDemoInput): Promise<DeleteSongDemoOutput> {
  const { id, ...rest } = input;
  return api.delete<DeleteSongDemoOutput>(`/api/public/demos/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface GetBandOutput {
  band: {
    id: string;
    name: string;
    inviteCode: string;
  } | null;
  bands: {
    id: string;
    name: string;
    inviteCode: string;
  }[];
  members: {
    userId: string;
    displayName: string;
    isMe: boolean;
  }[];
  myUserId: string;
}
export function getBand(): Promise<GetBandOutput> {
  return api.get<GetBandOutput>(`/api/public/band`);
}

export interface GetCalendarInput {
  from: string;
  to: string;
}
export interface GetCalendarOutput {
  availability: {
    day: string;
    userId: string;
    status: string;
  }[];
  notes: {
    id: string;
    day: string;
    userId: string;
    body: string;
    createdAt: string;
  }[];
  events: {
    id: string;
    day: string;
    kind: string;
    title: string;
    startTime: string | null;
  }[];
}
export function getCalendar(input: GetCalendarInput): Promise<GetCalendarOutput> {
  return api.get<GetCalendarOutput>(`/api/public/calendar` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface GetLedgerInput {
  month: string;
  offset?: number;
}
export interface GetLedgerOutput {
  balanceCents: number;
  monthInCents: number;
  monthOutCents: number;
  entries: {
    id: string;
    kind: string;
    amountCents: number;
    category: string;
    note: string | null;
    day: string;
    addedBy: string;
  }[];
  more: boolean;
}
/** The band's balance, one month's money in and out, and a page of entries, newest first. */
export function getLedger(input: GetLedgerInput): Promise<GetLedgerOutput> {
  return api.get<GetLedgerOutput>(`/api/public/ledger` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface GetPayoutsOutput {
  status: "unavailable" | "none" | "pending" | "ready" | "__unknown__";
}
/** Whether the open band can take tips: unavailable, none, pending or ready. */
export function getPayouts(): Promise<GetPayoutsOutput> {
  return api.get<GetPayoutsOutput>(`/api/public/payouts`).then((data) => _knownEnums(data, {"props":{"status":{"enum":["unavailable","none","pending","ready"]}}}) as GetPayoutsOutput);
}

export interface GetPushSetupInput {
  endpoint?: string;
}
export interface GetPushSetupOutput {
  publicKey: string | null;
  saved: boolean;
}
export function getPushSetup(input: GetPushSetupInput = {}): Promise<GetPushSetupOutput> {
  return api.get<GetPushSetupOutput>(`/api/public/push` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface GetRemindersInput {
  from: string;
}
export interface GetRemindersOutput {
  settings: {
    practices: boolean;
    shows: boolean;
    dayBefore: boolean;
    sameDay: boolean;
    dayBeforeMinutes: number;
    sameDayMinutes: number;
  };
  events: {
    id: string;
    day: string;
    kind: string;
    title: string;
  }[];
}
export function getReminders(input: GetRemindersInput): Promise<GetRemindersOutput> {
  return api.get<GetRemindersOutput>(`/api/public/reminders` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface GetSongSplitInput {
  id: string;
}
export interface GetSongSplitOutput {
  status: string;
  message: string | null;
  tracks: {
    name: string;
    url: string | null;
  }[];
  splitsLeft: number;
  splitsLimit: number;
  blocked: string | null;
}
/** Where a song's split into separate tracks stands, and how many splits the band has left this month. */
export function getSongSplit(input: GetSongSplitInput): Promise<GetSongSplitOutput> {
  const { id, ...rest } = input;
  return api.get<GetSongSplitOutput>(`/api/public/songs/${encodeURIComponent(String(id))}/split` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface GetTipPageOutput {
  page: {
    slug: string;
    url: string;
    thankYou: string | null;
    amountsCents: number[];
    links: {
      kind: string;
      url: string;
    }[];
  } | null;
}
/** The open band's tip page details, or null before the band has set one up. */
export function getTipPage(): Promise<GetTipPageOutput> {
  return api.get<GetTipPageOutput>(`/api/public/tip-page`);
}

export interface JoinBandInput {
  code: string;
  displayName: string;
}
export interface JoinBandOutput {
  bandId: string;
}
export function joinBand(input: JoinBandInput): Promise<JoinBandOutput> {
  return api.post<JoinBandOutput>(`/api/public/band/join`, input);
}

export interface LeaveBandOutput {
  ok: boolean;
}
export function leaveBand(): Promise<LeaveBandOutput> {
  return api.post<LeaveBandOutput>(`/api/public/band/leave`);
}

export interface ListMediaOutput {
  items: {
    id: string;
    kind: string;
    title: string;
    body: string | null;
    mime: string | null;
    url: string | null;
    createdAt: string;
    addedBy: string;
  }[];
}
export function listMedia(): Promise<ListMediaOutput> {
  return api.get<ListMediaOutput>(`/api/public/media`);
}

export interface ListSongDemosInput {
  id: string;
}
export interface ListSongDemosOutput {
  demos: {
    id: string;
    title: string;
    mime: string;
    url: string | null;
    createdAt: string;
    addedBy: string;
  }[];
}
export function listSongDemos(input: ListSongDemosInput): Promise<ListSongDemosOutput> {
  const { id, ...rest } = input;
  return api.get<ListSongDemosOutput>(`/api/public/songs/${encodeURIComponent(String(id))}/demos` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface ListSongsOutput {
  songs: {
    id: string;
    title: string;
    mime: string;
    createdAt: string;
    durationSeconds: number | null;
    key: string | null;
    keyChanges: {
      atSeconds: number;
      key: string;
    }[];
    bpm: number | null;
    tempoMap: {
      atSeconds: number;
      bpm: number;
    }[];
    analyzed: boolean;
    url: string | null;
    clickUrl: string | null;
    timeSignature: string | null;
    tuning: string | null;
    capo: number | null;
    notes: string | null;
    lyrics: string | null;
  }[];
}
export function listSongs(): Promise<ListSongsOutput> {
  return api.get<ListSongsOutput>(`/api/public/songs`);
}

export interface RemovePushDeviceInput {
  endpoint: string;
}
export interface RemovePushDeviceOutput {
  ok: boolean;
}
export function removePushDevice(input: RemovePushDeviceInput): Promise<RemovePushDeviceOutput> {
  return api.delete<RemovePushDeviceOutput>(`/api/public/push` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface SavePushDeviceInput {
  endpoint: string;
  p256dh: string;
  auth: string;
  timeZone: string;
}
export interface SavePushDeviceOutput {
  delivered: boolean;
}
export function savePushDevice(input: SavePushDeviceInput): Promise<SavePushDeviceOutput> {
  return api.put<SavePushDeviceOutput>(`/api/public/push`, input);
}

export interface SaveSongAnalysisInput {
  id: string;
  durationSeconds: number;
  key: string;
  /**
   * @maxItems 200
   */
  keyChanges: {
    atSeconds: number;
    key: string;
  }[];
  bpm: number;
  /**
   * @maxItems 500
   */
  tempoMap: {
    atSeconds: number;
    bpm: number;
  }[];
  hasClick: boolean;
}
export interface SaveSongAnalysisOutput {
  id: string;
  title: string;
  mime: string;
  createdAt: string;
  durationSeconds: number | null;
  key: string | null;
  keyChanges: {
    atSeconds: number;
    key: string;
  }[];
  bpm: number | null;
  tempoMap: {
    atSeconds: number;
    bpm: number;
  }[];
  analyzed: boolean;
  url: string | null;
  clickUrl: string | null;
  timeSignature: string | null;
  tuning: string | null;
  capo: number | null;
  notes: string | null;
  lyrics: string | null;
}
export function saveSongAnalysis(input: SaveSongAnalysisInput): Promise<SaveSongAnalysisOutput> {
  const { id, ...rest } = input;
  return api.patch<SaveSongAnalysisOutput>(`/api/public/songs/${encodeURIComponent(String(id))}`, rest);
}

export interface SaveSongDetailsInput {
  id: string;
  title?: string;
  timeSignature?: string | null;
  tuning?: string | null;
  capo?: number | null;
  notes?: string | null;
  lyrics?: string | null;
}
export interface SaveSongDetailsOutput {
  id: string;
  title: string;
  mime: string;
  createdAt: string;
  durationSeconds: number | null;
  key: string | null;
  keyChanges: {
    atSeconds: number;
    key: string;
  }[];
  bpm: number | null;
  tempoMap: {
    atSeconds: number;
    bpm: number;
  }[];
  analyzed: boolean;
  url: string | null;
  clickUrl: string | null;
  timeSignature: string | null;
  tuning: string | null;
  capo: number | null;
  notes: string | null;
  lyrics: string | null;
}
/** What the band writes on a song card. A field left out keeps its value; null clears it. */
export function saveSongDetails(input: SaveSongDetailsInput): Promise<SaveSongDetailsOutput> {
  const { id, ...rest } = input;
  return api.put<SaveSongDetailsOutput>(`/api/public/songs/${encodeURIComponent(String(id))}`, rest);
}

export interface SaveTipPageInput {
  slug: string;
  thankYou?: string;
  /**
   * @minItems 1
   * @maxItems 4
   */
  amountsCents: number[];
  /**
   * @maxItems 8
   */
  links: {
    kind: "instagram" | "tiktok" | "youtube" | "spotify" | "apple-music" | "bandcamp" | "facebook" | "website";
    url: string;
  }[];
}
export interface SaveTipPageOutput {
  slug: string;
  url: string;
  thankYou: string | null;
  amountsCents: number[];
  links: {
    kind: string;
    url: string;
  }[];
}
/** Saves the open band's tip page details; any member can. */
export function saveTipPage(input: SaveTipPageInput): Promise<SaveTipPageOutput> {
  return api.put<SaveTipPageOutput>(`/api/public/tip-page`, input);
}

export interface SetAvailabilityInput {
  day: string;
  status: "free" | "busy" | "clear";
}
export interface SetAvailabilityOutput {
  ok: boolean;
}
export function setAvailability(input: SetAvailabilityInput): Promise<SetAvailabilityOutput> {
  return api.put<SetAvailabilityOutput>(`/api/public/availability`, input);
}

export interface SetReminderSettingsInput {
  practices?: boolean;
  shows?: boolean;
  dayBefore?: boolean;
  sameDay?: boolean;
  dayBeforeMinutes?: number;
  sameDayMinutes?: number;
}
export interface SetReminderSettingsOutput {
  practices: boolean;
  shows: boolean;
  dayBefore: boolean;
  sameDay: boolean;
  dayBeforeMinutes: number;
  sameDayMinutes: number;
}
export function setReminderSettings(input: SetReminderSettingsInput = {}): Promise<SetReminderSettingsOutput> {
  return api.put<SetReminderSettingsOutput>(`/api/public/reminders`, input);
}

export interface StartPayoutSetupOutput {
  url: string;
}
/** A Stripe-hosted page where a member sets up, or finishes setting up, the open band's payouts. */
export function startPayoutSetup(): Promise<StartPayoutSetupOutput> {
  return api.post<StartPayoutSetupOutput>(`/api/public/payouts`);
}

export interface StartSongSplitInput {
  id: string;
}
export interface StartSongSplitOutput {
  status: string;
  message: string | null;
  tracks: {
    name: string;
    url: string | null;
  }[];
  splitsLeft: number;
  splitsLimit: number;
  blocked: string | null;
}
/** Sends a song to the splitter. The tracks arrive a few minutes later; read them with getSongSplit. */
export function startSongSplit(input: StartSongSplitInput): Promise<StartSongSplitOutput> {
  const { id, ...rest } = input;
  return api.post<StartSongSplitOutput>(`/api/public/songs/${encodeURIComponent(String(id))}/split`, rest);
}

export interface SwitchBandInput {
  bandId: string;
}
export interface SwitchBandOutput {
  bandId: string;
}
/** Opens another band the caller already belongs to. */
export function switchBand(input: SwitchBandInput): Promise<SwitchBandOutput> {
  return api.post<SwitchBandOutput>(`/api/public/band/switch`, input);
}
