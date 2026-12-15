const CACHE = 'veta-profunda-v3';
const ESSENTIAL = ['./index.html', './style.css', './game.js', './engine.mjs', './pwa.js', './manifest.webmanifest'];
const ART = ['mine.webp','mine-copper.webp','mine-silver.webp','mine-crystal.webp','mine-geode.webp', 'ore-copper.webp','ore-silver.webp','ore-crystal.webp','ore-geode.webp',
  'cart.webp','drill.webp','elevator.webp','app-180.png','app-192.png','app-512.png','app-maskable.png'];
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(ESSENTIAL);
    await Promise.allSettled(ART.map(name => cache.add('./assets/' + name)));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('veta-profunda-') && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (request.mode === 'navigate') {
      try {
        const response = await fetch(request, { cache: 'no-cache' });
        if (response.ok) await cache.put('./index.html', response.clone());
        return response;
      } catch {
        return await cache.match('./index.html') || Response.error();
      }
    }
    try {
      const response = await fetch(request, { cache: 'no-cache' });
      if (response.ok) await cache.put(request, response.clone());
      return response;
    } catch {
      return await cache.match(request) || Response.error();
    }
  })());
});
