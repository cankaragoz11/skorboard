// Keeps the scoreboard working in gyms without a connection.
// The page comes from the network first (so updates arrive) and from the cache when the network is
// missing or slower than 3 seconds. The fonts and three.js never change at their address, so they
// come from the cache first. Raise CACHE when this file's lists change.
const CACHE = "skorboard-3";
const PAGE = "./";
const FILES = ["ekran.html", "pair.js", "vendor/jsqr.js", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-maskable.png", "apple-touch-icon.png"];
const CDN = ["cdnjs.cloudflare.com", "fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const res = await fetch(PAGE, { cache: "reload" });
    if (!res.ok) throw new Error("page " + res.status);
    const html = await res.clone().text();
    await cache.put(PAGE, res);
    await cache.addAll(FILES);
    // The scoreboard works without these, so a failure here does not stop the install.
    await Promise.allSettled(externals(html).map((u) => keep(cache, u)));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("skorboard-") && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

/** three.js and the font stylesheet, read from the page so the addresses live in one place. */
function externals(html) {
  return [...html.matchAll(/<(?:script src|link rel="stylesheet" href)="(https:[^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, "&"));
}
async function keep(cache, url) {
  const res = await fetch(url, { mode: "cors", credentials: "omit" });
  if (!res.ok) throw new Error(url + " " + res.status);
  if (new URL(url).hostname === "fonts.googleapis.com") {
    // Only the letters Turkish and English need.
    const css = await res.clone().text();
    const files = new Set([...css.matchAll(/\/\* latin(?:-ext)? \*\/[^}]*?url\((https:[^)]+)\)/g)].map((m) => m[1]));
    await Promise.allSettled([...files].map((u) => keep(cache, u)));
  }
  await cache.put(url, res);
}

self.addEventListener("fetch", (e) => {
  const { request } = e;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (CDN.includes(url.hostname)) return e.respondWith(cached(request));
  if (url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  const page = new URL(PAGE, self.registration.scope).pathname;
  if (request.mode === "navigate" && (url.pathname === page || url.pathname === page + "index.html")) return e.respondWith(fresh(request, PAGE));
  e.respondWith(fresh(request, request));
});

async function cached(request) {
  const cache = await caches.open(CACHE);
  return (await cache.match(request, { ignoreVary: true })) || fetch(request);
}
async function fresh(request, key) {
  const cache = await caches.open(CACHE);
  const net = fetch(request).then(async (res) => { if (res.ok) await cache.put(key, res.clone()); return res; });
  net.catch(() => {});
  const slow = new Promise((ok) => setTimeout(ok, 3000));
  try {
    const res = await Promise.race([net, slow]);
    if (res) return res;
  } catch { /* offline */ }
  return (await cache.match(key, { ignoreSearch: true, ignoreVary: true })) || net;
}
