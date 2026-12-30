"use strict";
const release = "6.5.0",
  prefix = "ember-night-visitor-",
  bucket = prefix + release;
const media = "ember-night-media-v1",
  root = new URL("./", self.registration.scope);
const files = new Set(["road-3f5b1e4575dd7522d4d5a78d-0.bin","road-3aff525f4de919a7c9c9725e-0.mp3","road-c50c8de2035eb9234d38ec56-0.bin","road-1c30c16bb85e2d4a629ff320-0.bin","road-42fd8491124fe91d1b01ebf8-0.bin","road-181a374c4c78b46aabbc582b-0.mp3","road-8cf304649887fa2ff2e48b8f-0.mp3","road-ab89dc1d40c1551094ec6c28-0.mp3","road-41f41d00ccbc3afc67a824da-0.bin","road-45af17f81eb30b622b898f9c-0.bin","road-aa720e8b06423511c7f66432-0.mp3","road-c179b0d8c5503a48c9945c7d-0.bin","road-919fea43ceeac399a1af1594-0.bin","road-cd03bfd78d1ce3448c8b2b99-0.bin","road-0e8fecb20e6393bbb31d8880-0.mp3","road-abe56045217ffc9ec5195974-0.bin","road-50b7f298e9eb3a50b8d0bdc6-0.bin","road-a47d74ac20804a3bd9e9044e-0.bin","road-942f0331c7fc9575e48c6926-0.bin","road-b3632533d6aa70ed9cfc5276-0.bin"]);
self.addEventListener("install", (e) => e.waitUntil(self.skipWaiting()));
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
async function cached(name) {
  const r = await caches.match(root.href, { cacheName: name });
  if (r?.headers.get("X-Ember-Player") === name.slice(prefix.length)) return r;
}
async function cleanup() {
  if (!(await cached(bucket))) return;
  for (const name of await caches.keys()) {
    // Only obsolete bundles for this game's scope. Never touch player storage
    // or delete a newer release cached by another tab.
    if (
      name.startsWith(prefix) &&
      name !== bucket &&
      name.slice(prefix.length).localeCompare(release, "en", { numeric: true }) < 0
    ) {
      const prior = await caches.match(root.href, { cacheName: name });
      if (prior?.headers.has("X-Ember-Player")) await caches.delete(name);
    }
  }
}
self.addEventListener("message", (event) => {
  if (event.data?.ready === release) event.waitUntil(cleanup().catch(() => {}));
});
async function home(request, force) {
  const local = await cached(bucket).catch(() => null);
  if (local && !force) return local;
  const previous = async () => {
    if (local) return local;
    const names = (await caches.keys()).filter((n) => n.startsWith(prefix) && n !== bucket).reverse();
    for (const name of names) {
      const r = await cached(name);
      if (r) return r;
    }
  };
  try {
    const r = await fetch(request, { cache: "reload" });
    return r.ok ? r : (await previous().catch(() => null)) || r;
  } catch {
    return (await previous().catch(() => null)) || Response.error();
  }
}
// The audio element may ask for tiny byte ranges in iOS/WeChat. Only serve
// complete verified tracks. The browser can stream the rest normally.
async function track(request) {
  const response = await caches.match(request.url, { cacheName: media }).catch(() => null);
  if (!response?.headers.has("X-Ember-Hash")) return fetch(request);
  const range = request.headers.get("Range");
  if (!range) return response;
  const m = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!m || !(m[1] || m[2])) return response;
  const file = await response.blob(),
    n = file.size;
  const start = m[1] ? Number(m[1]) : Math.max(0, n - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(Number(m[2]), n - 1) : n - 1;
  if (start > end || start >= n)
    return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + n } });
  return new Response(file.slice(start, end + 1), {
    status: 206,
    headers: {
      "Content-Range": "bytes " + start + "-" + end + "/" + n,
      "Content-Type": "audio/mpeg",
      "Content-Length": String(end - start + 1),
      "Accept-Ranges": "bytes",
    },
  });
}
self.addEventListener("fetch", (event) => {
  const r = event.request,
    u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== root.origin || !u.pathname.startsWith(root.pathname)) return;
  const path = u.pathname.slice(root.pathname.length);
  if (path === "" || path === "index.html" || path === "play.html")
    event.respondWith(home(r, u.searchParams.has("retry")));
  else if (files.has(path) && path.endsWith(".mp3") && (r.destination === "audio" || r.headers.has("Range")))
    event.respondWith(track(r));
});
