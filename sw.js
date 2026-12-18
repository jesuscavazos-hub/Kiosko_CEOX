// Service Worker del kiosco: permite abrir la página sin internet y recibir actualizaciones cuando hay conexión.
// Si cambias index.html, sube también este archivo con un VERSION nuevo para que los celulares se actualicen.
const VERSION = 'ceox-kiosco-2026.12.2';
const LOCAL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
const LIBRERIA = 'https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js';

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await Promise.all(LOCAL.map((u) => cache.add(u).catch(() => {})));
    try { await cache.add(new Request(LIBRERIA, { mode: 'cors' })); } catch (_) {}
    self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const claves = await caches.keys();
    await Promise.all(claves.filter((k) => k !== VERSION).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Nunca se intercepta la comunicación con Google (registros, lista de alumnos, fotos)
  if (url.hostname === 'script.google.com' || url.hostname.endsWith('googleusercontent.com') || url.hostname.endsWith('google.com')) return;

  // La página: primero la red (para recibir cambios) y, sin internet, la copia guardada
  if (req.mode === 'navigate' || url.pathname.endsWith('/index.html')) {
    e.respondWith(
      fetch(req).then((r) => {
        const copia = r.clone();
        caches.open(VERSION).then((c) => c.put('./index.html', copia));
        return r;
      }).catch(() => caches.match('./index.html').then((hit) => hit || caches.match('./')))
    );
    return;
  }

  // Lo demás (librería de QR, íconos): copia guardada primero
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((r) => {
      if (r && r.ok) { const copia = r.clone(); caches.open(VERSION).then((c) => c.put(req, copia)); }
      return r;
    }))
  );
});
