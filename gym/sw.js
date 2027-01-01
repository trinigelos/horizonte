/* La página suelta del gym ya no existe: borra su copia guardada y deja paso a Horizonte. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('gym-')) await caches.delete(k);
  await self.clients.claim();
  for (const c of await self.clients.matchAll({ type: 'window' })) if (new URL(c.url).pathname.includes('/gym/')) c.navigate(new URL('../#gym', self.registration.scope).href).catch(() => {});
  await self.registration.unregister();
})()));
