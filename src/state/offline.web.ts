/** Saves the files this page already loaded, so the next visit works with no connection. */
export async function prepareOffline() {
  if (__DEV__ || !('serviceWorker' in navigator)) return;
  await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  const cache = await caches.open('chirp-files-v1');
  const files = performance.getEntriesByType('resource').map((r) => r.name).filter((u) => new URL(u).origin === location.origin && !u.endsWith('/sw.js'));
  for (const f of new Set(['/', ...files])) if (!(await cache.match(f))) await cache.add(f).catch(() => {});
}
