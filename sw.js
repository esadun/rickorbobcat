/* Tiny cache-first service worker for the Moranis vs. Bobcat POC */
const CACHE = 'mvb-cache-v1';
const CORE = [
  './',
  './moranis-bobcat-game.html'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(k => k !== CACHE).map(k => caches.delete(k))
    ))
  );
  self.clients.claim();
});

self.addEventListener('message', (e) => {
  const msg = e.data || {};
  if (msg.type === 'PRECACHE' && Array.isArray(msg.urls)) {
    e.waitUntil(
      caches.open(CACHE).then(async cache => {
        for (const url of msg.urls) {
          try {
            const res = await fetch(url, { mode: 'no-cors' });
            await cache.put(url, res.clone());
          } catch (err) { /* ignore */ }
        }
      })
    );
  }
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  const isSameOrigin = url.origin === location.origin;
  const isImage = e.request.destination === 'image' ||
                  /\.(avif|webp|jpg|jpeg|png)$/i.test(url.pathname);
  if (isSameOrigin && (isImage || CORE.includes(url.pathname) || CORE.includes(url.pathname + '/'))) {
    e.respondWith(
      caches.match(e.request).then(cached => cached ||
        fetch(e.request).then(res => {
          const resClone = res.clone();
          caches.open(CACHE).then(cache => cache.put(e.request, resClone));
          return res;
        }).catch(() => cached))
    );
  }
});