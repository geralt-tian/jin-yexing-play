"use strict";
const release = "6.4.0",
  prefix = "ember-night-visitor-",
  bucket = prefix + release;
const root = new URL("./", self.registration.scope);
self.addEventListener("install", (e) => e.waitUntil(self.skipWaiting()));
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
async function fallback() {
  const keys = (await caches.keys()).filter((k) => k.startsWith(prefix) && k !== bucket).reverse();
  for (const name of [bucket, ...keys]) {
    const response = await caches.match(root.href, { cacheName: name });
    if (response?.headers.get("X-Ember-Player")) return response;
  }
}
async function home(request) {
  const cached = await fallback().catch(() => null);
  const network = fetch(request, { cache: "no-cache" })
    .then((r) => (r.ok ? r : cached || r))
    .catch(() => cached || Response.error());
  if (!cached) return network;
  return Promise.race([network, new Promise((resolve) => setTimeout(() => resolve(cached), 2100))]);
}
self.addEventListener("fetch", (e) => {
  const r = e.request,
    u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== root.origin) return;
  if (u.pathname === root.pathname || u.pathname === root.pathname + "index.html") e.respondWith(home(r));
});
