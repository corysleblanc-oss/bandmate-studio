export const accent = "#FFB224";
export const accentTint = "#4A3A17";

export const tabs = [
  { name: "index", title: "Calendar", sf: { default: "calendar", selected: "calendar" }, md: "calendar_today", web: "calendar_today" },
  { name: "songs", title: "Songs", sf: { default: "music.note", selected: "music.note" }, md: "music_note", web: "music_note" },
  { name: "shared", title: "Shared", sf: { default: "photo.on.rectangle", selected: "photo.fill.on.rectangle.fill" }, md: "photo_library", web: "photo_library" },
  { name: "band", title: "Band", sf: { default: "person.3", selected: "person.3.fill" }, md: "groups", web: "groups" },
] as const;
