// Builds the standalone app from the claude.ai artifact source.
//   node tools/build.mjs          writes app/index.html
//   node tools/build.mjs --check  fails if app/index.html is out of date (CI)
//   node tools/build.mjs --artifact  writes dist/artifact.html for the claude.ai artifact
//
// src/skorboard.html is the artifact source: a fragment whose head part (title, fonts, styles)
// ends at the first "</style>" followed by a blank line. The standalone page wraps it in a full
// HTML document with the meta tags, icon and reset styles below. In the artifact, players sync
// through the db capability; the standalone page falls back to localStorage.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
// Git may check files out with CRLF on Windows; the build works on LF.
const src = readFileSync(join(root, "src/skorboard.html"), "utf8").replace(/\r\n/g, "\n");

const SEAM = "</style>\n\n";
const at = src.indexOf(SEAM);
if (at < 0) throw new Error("src/skorboard.html: no blank line after the head styles");
const head = src.slice(0, at + "</style>\n".length);
const body = src.slice(at + SEAM.length);

const HEAD = `<!doctype html>
<html lang="tr" data-site>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="description" content="Telefonda ve bilgisayarda çalışan basketbol skorbordu: oyun saati, hücum süresi, oyuncu istatistikleri ve 3D animasyonlar.">
<meta name="theme-color" content="#0b0d10">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ccircle cx='50' cy='50' r='46' fill='%23e8742a' stroke='%233a1a06' stroke-width='4'/%3E%3Cg fill='none' stroke='%233a1a06' stroke-width='4'%3E%3Cpath d='M50 4v92M4 50h92'/%3E%3Cpath d='M18 16q26 34 0 68M82 16q-26 34 0 68'/%3E%3C/g%3E%3C/svg%3E">
<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style>
`;

// Offline support (app/sw.js) on the hosted site; a copy opened from disk works without it.
const TAIL = `<script>
if("serviceWorker"in navigator&&/^https?:$/.test(location.protocol))addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));
</script>
`;

const out = HEAD + head + "</head>\n<body>\n" + body + TAIL + "</body>\n</html>\n";

// --artifact: the page for the claude.ai artifact (dist/, not committed). The source runs as is
// inside a minimal document; there the db capability syncs players across devices.
if (process.argv.includes("--artifact")) {
  const page = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="claude:search" content="Basketball scoreboard for courtside use on a phone: game clock, shot clock, team fouls with bonus, timeouts, possession arrow and per-player stats, with FIBA, NBA, 4x8 and 3x3 rule presets. Turkish interface, light and dark themes, 3D three-pointer animation.">
<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style>
</head><body>
${src}</body></html>
`;
  mkdirSync(join(root, "dist"), { recursive: true });
  writeFileSync(join(root, "dist/artifact.html"), page);
  console.log("dist/artifact.html written");
  process.exit(0);
}
const target = join(root, "app/index.html");

if (process.argv.includes("--check")) {
  const current = readFileSync(target, "utf8").replace(/\r\n/g, "\n");
  if (current !== out) {
    console.error("app/index.html is out of date. Run: node tools/build.mjs");
    process.exit(1);
  }
  console.log("app/index.html is up to date.");
} else {
  writeFileSync(target, out);
  console.log(`app/index.html  ${(out.length / 1024).toFixed(1)} KB`);
}
