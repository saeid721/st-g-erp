/* ST G-ERP service worker: keeps the app shell so it opens without network.
   Data (API) and saves always go to the ERP - never cached. */
const C = 'shl-v1';
const SHELL = ['/static/m/m.css', '/static/m/m.js', '/static/m/icon-192.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(C).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== C).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.startsWith('/m/api') || u.pathname.startsWith('/production/')) return;   // live data only
  if (e.request.mode === 'navigate' || u.pathname.startsWith('/static/m/')) {
    e.respondWith(fetch(e.request).then((r) => {
      if (r.ok) { const cp = r.clone(); caches.open(C).then((c) => c.put(e.request, cp)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: u.pathname.startsWith('/static/') })));
  }
});
