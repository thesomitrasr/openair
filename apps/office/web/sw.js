// Keeps the app itself on the device so it opens without internet. Never touches your files.
const V = 'openair-office-%V%', FILES = %FILES%;
addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(FILES)).then(() => skipWaiting())));
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('openair-office-') && n !== V).map((n) => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', (e) => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/__openair/')) return; e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request))); });
