/* Deja la app disponible sin conexión: primero la red, y si falla, la última copia. No toca la API de GitHub. */
const CACHE = 'horizonte-18';
const SHELL = ['./', 'app.css', 'js/theme.js', 'js/app.js', 'js/store.js', 'js/lib.js', 'js/voice.js', 'js/gym.js', 'js/gym-model.js', 'manifest.json', 'icon.svg', 'icon-180.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' }))))); });
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('horizonte-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
