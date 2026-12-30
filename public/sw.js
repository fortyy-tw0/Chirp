// Keeps the browser version working without a connection. No data passes through here, only the app's own files.
const NAME = 'chirp-files-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  const page = e.request.mode === 'navigate';
  const key = page ? '/' : e.request;
  e.respondWith((async () => {
    const cache = await caches.open(NAME);
    // Built files have a fingerprint in their name, so a saved copy is never out of date.
    if (url.pathname.startsWith('/_expo/') || url.pathname.startsWith('/assets/')) {
      const hit = await cache.match(key);
      if (hit) return hit;
    }
    try {
      const res = await fetch(e.request);
      if (res.ok) await cache.put(key, res.clone());
      return res;
    } catch (err) {
      const hit = await cache.match(key);
      if (hit) return hit;
      throw err;
    }
  })());
});
