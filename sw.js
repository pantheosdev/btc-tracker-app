// BTC Holdings: service worker for this folder only.
//
// 1. Registered for this folder, it is used here in place of any worker
//    registered for the whole site. Another app at the site's root has one
//    that answers requests from its cache first, which would freeze prices.
// 2. It keeps one copy of the page, so the home-screen app opens without
//    signal. The page is always fetched fresh first, past the browser's own
//    HTTP cache (GitHub Pages lets it keep the page 10 minutes, which held
//    back a release); the copy is used when
//    the network fails, answers with an error (a 5xx or 404 page would
//    leave the app dead: it has no browser controls), or takes more than
//    4 seconds — the fresh page still replaces the copy when it arrives.
// 3. It answers nothing else: price requests and every other request go
//    straight to the network, never to a cache.
// 4. The first visit loads before this worker exists, so no copy is kept
//    then. Once this worker is active the page asks for one ('keep-page');
//    it is fetched fresh, and only when no copy is kept yet. This is not
//    done while activating: requests wait for activation to finish.
// 5. A new version of this file that renames CACHE carries the kept copy
//    over before the old cache is deleted, so an update never leaves the
//    app without its offline copy.
const CACHE = 'btc-holdings-page-v1';
const PAGE = new URL('./', self.location).href;

self.addEventListener('install', () => { self.skipWaiting(); });

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    const old = keys.filter((k) => k.startsWith('btc-holdings-page-') && k !== CACHE);
    const cache = await caches.open(CACHE);
    if (!(await cache.match(PAGE))) {
      for (const k of old) {
        const copy = await (await caches.open(k)).match(PAGE);
        if (copy) { await cache.put(PAGE, copy); break; }
      }
    }
    await Promise.all(old.map((k) => caches.delete(k)));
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
  const net = (async () => {
    const fresh = await fetch(req, { cache: 'no-cache' });
    if (fresh.ok) {
      await fresh.clone().arrayBuffer(); // the whole page is in: cut off halfway, this fails and the kept copy is used
      try { await (await caches.open(CACHE)).put(PAGE, fresh.clone()); }
      catch (err) { /* storage full: no copy is kept, but the page still opens */ }
    }
    return fresh;
  })();
  // A late fresh page still replaces the copy, but the worker waits for it at
  // most 30 seconds: a request that never ends must not hold up its update.
  event.waitUntil(Promise.race([net.then(() => {}, () => {}), new Promise((resolve) => setTimeout(resolve, 30000))]));
  event.respondWith((async () => {
    const copy = await caches.open(CACHE).then((c) => c.match(PAGE)).catch(() => undefined);
    if (!copy) return net; // nothing kept yet: the network's answer, whatever it is
    try {
      const fresh = await Promise.race([net, new Promise((resolve, reject) => setTimeout(() => reject(new Error('slow')), 4000))]);
      return fresh.ok ? fresh : copy;
    } catch (err) {
      return copy;
    }
  })());
});
