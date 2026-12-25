/** What a member typed for a time signature, tidied to "4/4"; null when left empty, undefined when it isn't one. */
export function readTimeSignature(text: string): string | null | undefined {
  const cleaned = text.replace(/\s+/g, "");
  if (!cleaned) return null;
  const match = /^(\d{1,2})[/:-](\d{1,2})$/.exec(cleaned);
  if (!match) return undefined;
  const beats = Number(match[1]);
  const unit = Number(match[2]);
  if (beats < 1 || ![1, 2, 4, 8, 16].includes(unit)) return undefined;
  return `${beats}/${unit}`;
}

/** How a capo position reads on the song card. */
export function capoText(fret: number | null): string | null {
  if (!fret) return null;
  const suffix = fret === 1 ? "st" : fret === 2 ? "nd" : fret === 3 ? "rd" : "th";
  return `${fret}${suffix} fret`;
}
