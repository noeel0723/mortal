/* global __FILES__, __DEFERRED_IMAGES__ */
const cachePrefix = 'mortal-web-';
const cacheName = cachePrefix + '__VERSION__';
const files = __FILES__;
const deferredImages = new Set(__DEFERRED_IMAGES__);
const scope = self.registration.scope;
const assets = new Set(files.map((file) => new URL(file, scope).href));
const imageAsset = (url) => /\.(?:png|webp|jpe?g|svg)$/i.test(new URL(url, scope).pathname);

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(files.filter((file) => !imageAsset(file)));
    const images = files.filter((file) => imageAsset(file) && !deferredImages.has(file));
    // A failed optional image leaves the bundled PNG recovery portrait available.
    // Bound concurrent cache writes on slow connections and low-storage devices.
    for (let index = 0; index < images.length; index += 12) {
      await Promise.allSettled(images.slice(index, index + 12).map((file) => cache.add(file)));
    }
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    await self.clients.claim();
    const keys = await caches.keys().catch(() => []);
    await Promise.allSettled(keys.filter((key) => key.startsWith(cachePrefix) && key !== cacheName)
      .map((key) => caches.delete(key)));
  })());
});

async function openCache() {
  try {
    // Fetches started by an older worker must not recreate its retired cache.
    if (await caches.has(cacheName)) return await caches.open(cacheName);
  } catch { /* The online request can proceed without Cache Storage. */ }
  return undefined;
}

self.addEventListener('message', (event) => {
  const { type, source } = event.data ?? {};
  if (type !== 'invalid-avatar-image' || typeof source !== 'string' || !assets.has(source) || !imageAsset(source)) return;
  event.waitUntil(openCache().then((cache) => cache?.delete(source)).catch(() => {}));
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(scope)) return;
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).catch(async () => {
      const cache = await openCache();
      return (await cache?.match(new URL('./index.html', scope), { ignoreVary: true }).catch(() => undefined)) ?? Response.error();
    }));
    return;
  }
  const url = new URL(event.request.url);
  const retryAvatar = url.searchParams.get('mortal-avatar-retry') === '1';
  if (retryAvatar) url.searchParams.delete('mortal-avatar-retry');
  if (!assets.has(url.href) || (retryAvatar && !imageAsset(url.href))) return;
  event.respondWith((async () => {
    const cache = await openCache();
    const cached = retryAvatar ? undefined : await cache?.match(url.href, { ignoreVary: true }).catch(() => undefined);
    if (cached) return cached;
    const response = await fetch(event.request, { cache: 'reload' });
    if (cache && response.ok && imageAsset(url.href) && response.headers.get('content-type')?.startsWith('image/')) {
      await cache.put(url.href, response.clone()).catch(() => {});
    }
    return response;
  })());
});
