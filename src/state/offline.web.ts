/** Saves the files this page already loaded, and `images` it may need later, so the next visit works with no connection. In a browser build an image reads as its address. */
export async function prepareOffline(images: number[]) {
  if (__DEV__ || !('serviceWorker' in navigator)) return;
  // On the home screen this is the person's app, so ask the browser not to clear its records when space runs low.
  if (matchMedia('(display-mode: standalone)').matches) void navigator.storage?.persist?.();
  await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  const cache = await caches.open('chirp-files-v1');
  const files = performance.getEntriesByType('resource').map((r) => r.name).filter((u) => new URL(u).origin === location.origin && !u.endsWith('/sw.js'));
  for (const f of new Set(['/', ...files, ...images.map((i) => new URL(String(i), location.origin).href)])) if (!(await cache.match(f))) await cache.add(f).catch(() => {});
}
/** Colors the phone's status bar and whatever shows behind the page, for a theme that differs from the phone's own. */
export function matchPage(color: string) {
  document.body.style.backgroundColor = color;
  for (const m of document.querySelectorAll('meta[name=theme-color]')) m.setAttribute('content', color);
}
