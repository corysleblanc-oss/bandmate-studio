// The phone app's browser build (see scripts/export-phone-web.ts): one page that loads the app, which then
// draws every screen itself.
import shell from "./phone-web-shell.html?raw";

/** Paths the app never owns: the API and the files in public/. A miss there is a real 404, not the app. */
const NOT_A_SCREEN = /^(api|_expo|assets|icons)(\/|$)|\.[a-z0-9]{2,5}$/i;

export function phoneWebPage(path = ""): Response {
  if (NOT_A_SCREEN.test(path)) return new Response("Not found", { status: 404 });
  return new Response(shell, {
    // Always revalidated, so a new build of the app reaches Home Screen installs on their next launch.
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" },
  });
}
