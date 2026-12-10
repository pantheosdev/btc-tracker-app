// BTC Holdings: service worker for this folder only.
//
// 1. Registered for this folder, it is used here in place of any worker
//    registered for the whole site. Another app at the site's root has one
//    that answers requests from its cache first, which would freeze prices.
// 2. It keeps one copy of the page, so the home-screen app opens without
//    signal. The page is always fetched fresh first; the copy is used only
//    when the network fails.
// 3. It answers nothing else: price requests and every other request go
//    straight to the network, never to a cache.
// 4. The first visit loads before this worker exists, so no copy is kept
//    then. Once this worker is active the page asks for one ('keep-page');
//    it is fetched fresh, and only when no copy is kept yet. This is not
//    done while activating: requests wait for activation to finish.
const CACHE = 'btc-holdings-page-v1';
const PAGE = new URL('./', self.location).href;

self.addEventListener('install', () => { self.skipWaiting(); });

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('btc-holdings-page-') && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data !== 'keep-page') return;
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(CACHE);
      if (await cache.match(PAGE)) return;
      const fresh = await fetch(PAGE, { cache: 'no-cache' });
      if (fresh.ok) await cache.put(PAGE, fresh);
    } catch (err) { /* offline: the next online visit keeps the copy */ }
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.mode !== 'navigate') return;
  const u = new URL(req.url);
  const path = u.origin + u.pathname;
  if (path !== PAGE && path !== PAGE + 'index.html') return; // only the page itself
  event.respondWith((async () => {
    try {
      const fresh = await fetch(req);
      if (fresh.ok) {
        const cache = await caches.open(CACHE);
        await cache.put(PAGE, fresh.clone());
      }
      return fresh;
    } catch (err) {
      const cache = await caches.open(CACHE);
      const copy = await cache.match(PAGE);
      if (copy) return copy;
      throw err;
    }
  })());
});
