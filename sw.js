// Service worker: guarda todos los juegos en el dispositivo para jugar sin conexión.
// La lista de archivos y la versión vienen de precache.js (lo genera build.py).
importScripts('precache.js');

const CACHE = 'juegos-mami-' + self.PRECACHE.version;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(self.PRECACHE.files.map(async url => {
      try {
        const res = await fetch(new Request(url, { cache: 'reload' }));
        if (res.ok) await cache.put(url, res);
      } catch (e) { /* se reintentará en uso normal */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) {
      if (k.startsWith('juegos-mami-') && k !== CACHE) await caches.delete(k);
    }
    await self.clients.claim();
  })());
});

// Safari necesita respuestas parciales (Range) para reproducir audio desde caché
async function rangeResponse(request, response) {
  const buf = await response.arrayBuffer();
  const m = /bytes=(\d*)-(\d*)/.exec(request.headers.get('range'));
  let start = m && m[1] ? parseInt(m[1], 10) : 0;
  let end = m && m[2] ? parseInt(m[2], 10) : buf.byteLength - 1;
  if (m && !m[1] && m[2]) { start = buf.byteLength - parseInt(m[2], 10); end = buf.byteLength - 1; }
  end = Math.min(end, buf.byteLength - 1);
  return new Response(buf.slice(start, end + 1), {
    status: 206,
    statusText: 'Partial Content',
    headers: {
      'Content-Type': response.headers.get('Content-Type') || 'application/octet-stream',
      'Content-Range': `bytes ${start}-${end}/${buf.byteLength}`,
      'Content-Length': String(end - start + 1),
    },
  });
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    let res = await cache.match(req, { ignoreSearch: true });
    if (!res && req.mode === 'navigate') res = await cache.match('./');
    if (!res) {
      try {
        res = await fetch(req);
        if (res.ok && res.status === 200) cache.put(req, res.clone());
      } catch (e) {
        return new Response('Sin conexión', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      }
    }
    if (req.headers.has('range') && res.status === 200) return rangeResponse(req, res);
    return res;
  })());
});
