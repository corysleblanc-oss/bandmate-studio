/** Emailed links open in a browser, so only the browser and Home Screen version ever receives one. */
export function emailLinkKind(): "none" | "expired" | "confirmed" | "recovery" {
  return "none";
}
export async function openEmailLink(): Promise<boolean> {
  return false;
}
export function closeEmailLink(): void {}
/** Where an emailed link should bring the person back to; undefined leaves it to the site's own address. */
export function linkReturnAddress(): string | undefined {
  return undefined;
}
