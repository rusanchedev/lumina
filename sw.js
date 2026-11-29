// Service worker de Lumina: permite instalar la web como app y ver sin conexión
// lo que ya se ha visitado.
// - Páginas, estilos y datos: primero la red (así los cambios del CMS se ven al momento);
//   si no hay conexión, la copia guardada.
// - Fotos (fotos/*.avif|webp): sus nombres llevan un hash y nunca cambian, así que se
//   sirven desde la caché en cuanto se han visto una vez.
const VERSION = 'lumina-v1';
const BASE = ['./', 'index.html', 'styles.css', 'app.js', 'data/galeria.json', 'fotos/manifest.json', 'favicon.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(BASE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;

  if (/\/fotos\/.+\.(avif|webp)$/.test(url.pathname)) {
    e.respondWith(
      caches.open(VERSION).then(async (c) => {
        const guardada = await c.match(e.request);
        if (guardada) return guardada;
        const r = await fetch(e.request);
        if (r.ok) c.put(e.request, r.clone());
        return r;
      }),
    );
    return;
  }

  e.respondWith(
    fetch(e.request)
      .then((r) => {
        if (r.ok) caches.open(VERSION).then((c) => c.put(e.request, r.clone()));
        return r;
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('index.html'))),
  );
});
