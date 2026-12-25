// Builds the phone app's browser version and places it where the website serves it, so people without the
// store app (iPhone owners above all) can open the site and add BandBase to their Home Screen.
// Run with `bun run export:phone-web` after any change under expo/, before publishing.
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const out = mkdtempSync(join(tmpdir(), "phone-web-"));

const built = spawnSync("bunx", ["expo", "export", "--platform", "web", "--output-dir", out], {
  cwd: join(root, "expo"),
  stdio: "inherit",
  // "/" makes the app call the API on whatever address the site is published at.
  env: { ...process.env, CI: "1", EXPO_PUBLIC_LOVABLE_API_URL: "/", EXPO_PUBLIC_LOVABLE_BUILD_KIND: "" },
});
if (built.status !== 0) throw new Error("The phone app's browser build failed.");

// Both folders hold only this build's files; the website's own bundles go to dist/, not public/.
for (const folder of ["_expo", "assets"]) {
  rmSync(join(root, "public", folder), { recursive: true, force: true });
  cpSync(join(out, folder), join(root, "public", folder), { recursive: true });
}

const HEAD = `
    <meta name="description" content="Your band's calendar, songs, shared files and money in one place." />
    <meta name="theme-color" content="#121014" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-title" content="BandBase" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <link rel="manifest" href="/manifest.webmanifest" />
    <link rel="icon" type="image/png" href="/icons/icon-192.png" />
    <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
    <style>html, body { background: #121014; }</style>
  </head>`;

let html = readFileSync(join(out, "index.html"), "utf8");
const viewport = /<meta name="viewport"[^>]*>/;
if (!viewport.test(html) || !html.includes("</head>")) throw new Error("The exported page changed shape; update this script.");
html = html
  // viewport-fit=cover lets the Home Screen app draw under the notch and report safe-area insets.
  .replace(viewport, '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />')
  .replace("</head>", HEAD.trimStart().replace(/^/, "  "));
writeFileSync(join(root, "src", "lib", "phone-web-shell.html"), html);
rmSync(out, { recursive: true, force: true });
console.log("Phone app browser build placed in public/ and src/lib/phone-web-shell.html");
