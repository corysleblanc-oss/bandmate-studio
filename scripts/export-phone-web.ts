// Builds the phone app's browser version and places it where the website serves it, so people without the
// store app (iPhone owners above all) can open the site and add BandBase to their Home Screen.
// Run with `bun run export:phone-web` after any change under expo/, before publishing.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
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

// Publishing leaves out every folder named node_modules, and the export keeps package fonts and icons under
// assets/node_modules. Rename it and point the bundles at the new name, or the published app waits forever on a font.
const PACKAGE_ASSETS = "assets/node_modules";
const PUBLISHED_ASSETS = "assets/packages";
if (existsSync(join(out, PACKAGE_ASSETS))) renameSync(join(out, PACKAGE_ASSETS), join(out, PUBLISHED_ASSETS));

// The published site also answers 404 for a file with square brackets in its name, which is how the export
// names the bundle of a screen like song/[id]: opening a song then left a black screen. Give those files
// plain names and point the bundles at them too.
const renamed = new Map<string, string>([[PACKAGE_ASSETS, PUBLISHED_ASSETS]]);
const plainNames = (dir: string) => {
  for (const name of readdirSync(dir)) {
    let file = join(dir, name);
    if (/[[\]]/.test(name)) {
      const plain = name.replace(/[[\]]/g, "_");
      if (existsSync(join(dir, plain))) throw new Error(`${plain} already exists; pick another plain name in this script.`);
      renameSync(file, join(dir, plain));
      renamed.set(name, plain);
      file = join(dir, plain);
    }
    if (statSync(file).isDirectory()) plainNames(file);
  }
};
plainNames(out);

const repoint = (dir: string) => {
  for (const name of readdirSync(dir)) {
    const file = join(dir, name);
    if (statSync(file).isDirectory()) repoint(file);
    else if (/\.(js|css|html|json|map)$/.test(name)) {
      const text = readFileSync(file, "utf8");
      let next = text;
      for (const [from, to] of renamed) next = next.replaceAll(from, to);
      if (next !== text) writeFileSync(file, next);
    }
  }
};
repoint(out);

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
