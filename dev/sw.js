// La coquille hors ligne : le réseau d'abord, la copie gardée sinon (le jeu, lui, garde ses propres règles).
const C = 'coquille-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; })
    .catch(() => caches.open(C).then(c => c.match(e.request, { ignoreSearch: true }))));
});
