// The phone app's browser build (see scripts/export-phone-web.ts): one page that loads the app, which then
// draws every screen itself.
import { inviteCode } from "./invite-link";
import shell from "./phone-web-shell.html?raw";

/** Paths the app never owns: the API and the files in public/. A miss there is a real 404, not the app. */
const NOT_A_SCREEN = /^(api|_expo|assets|icons)(\/|$)|\.[a-z0-9]{2,5}$/i;
const MANIFEST = 'href="/manifest.webmanifest"';

export function phoneWebPage(path = "", requestUrl?: string): Response {
  if (NOT_A_SCREEN.test(path)) return new Response("Not found", { status: 404 });
  // A join link (/?join=CODE) installs with its code: the Home Screen icon has its own storage, so the code
  // has to ride along in the icon's start address or the bandmate would have to type it after installing.
  const code = requestUrl ? inviteCode(new URL(requestUrl).searchParams.get("join")) : null;
  const page = code ? shell.replace(MANIFEST, `href="/install-manifest?join=${code}"`) : shell;
  return new Response(page, {
    // Always revalidated, so a new build of the app reaches Home Screen installs on their next launch.
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" },
  });
}
