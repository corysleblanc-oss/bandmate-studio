/**
 * Reads an emailed link (confirm your address, choose a new password) once at launch, before the app moves
 * to the sign-in screen and the address loses it.
 */
import { supabase } from "../integrations/supabase/client";
import { type EmailLink, readEmailLink } from "./email-link-parse";

let link: EmailLink = typeof window === "undefined" ? { kind: "none" } : readEmailLink(window.location.hash);
let opening: Promise<boolean> | null = null;

export function emailLinkKind(): EmailLink["kind"] {
  return link.kind;
}

/** Signs the person in with the link. Safe to call from several screens: the link is used once. */
export function openEmailLink(): Promise<boolean> {
  if (link.kind !== "confirmed" && link.kind !== "recovery") return Promise.resolve(false);
  const { accessToken, refreshToken } = link;
  opening ??= supabase.auth
    .setSession({ access_token: accessToken, refresh_token: refreshToken })
    .then(({ error }) => !error)
    .catch(() => false);
  return opening;
}

export function closeEmailLink(): void {
  link = { kind: "none" };
  opening = null;
}

export function linkReturnAddress(): string | undefined {
  return typeof window === "undefined" ? undefined : `${window.location.origin}/`;
}
