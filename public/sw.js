const BASE = self.registration.scope;
const cachePrefix = 'm300-workshop:' + new URL(BASE).pathname + ':';
let key;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const response = await fetch(new URL('precache.json', BASE), { cache: 'no-store' });
    if (!response.ok) throw new Error('Offline manifest unavailable');
    const { revision, files } = await response.json();
    key = cachePrefix + revision;
    const cache = await caches.open(key);
    await cache.addAll(files.map(file => new URL(file, BASE).href));
    await self.skipWaiting();
  })());
});

async function currentKey() {
  if (key) return key;
  const keys = (await caches.keys()).filter(name => name.startsWith(cachePrefix));
  key = keys.at(-1);
  return key;
}

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const active = await currentKey();
    await Promise.all((await caches.keys()).filter(name => name.startsWith(cachePrefix) && name !== active).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(BASE)) return;
  if (event.request.url.endsWith('precache.json') || event.request.url.endsWith('sw.js')) return;
  event.respondWith((async () => {
    const active = await currentKey();
    const cache = active && await caches.open(active);
    if (event.request.mode === 'navigate') {
      try {
        const navigation = await fetch(event.request);
        if (navigation.ok) return navigation;
      } catch {
        // The installed version remains available without a connection.
      }
      return (await cache?.match(new URL('index.html', BASE).href, { ignoreVary: true })) || Response.error();
    }
    return (await cache?.match(event.request.url, { ignoreVary: true })) || fetch(event.request);
  })());
});
