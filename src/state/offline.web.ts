/** Saves the files this page already loaded, and `images` it may need later, so the next visit works with no connection. In a browser build an image reads as its address. */
export async function prepareOffline(images: number[]) {
  if (__DEV__ || !('serviceWorker' in navigator)) return;
  await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  const cache = await caches.open('chirp-files-v1');
  const files = performance.getEntriesByType('resource').map((r) => r.name).filter((u) => new URL(u).origin === location.origin && !u.endsWith('/sw.js'));
  for (const f of new Set(['/', ...files, ...images.map((i) => new URL(String(i), location.origin).href)])) if (!(await cache.match(f))) await cache.add(f).catch(() => {});
}
