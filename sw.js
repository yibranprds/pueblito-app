// Guarda la app en el equipo. Con internet siempre usa la versión nueva; sin internet abre la última que se vio.
const CACHE = 'pueblito-1';
const OWN = ['./', 'index.html', 'menu-tv.html', 'manifest.json', 'TEXTURA.png', 'PERSONAJE - EL PUEBLITO CABEZA_RGB.png', 'fondo-tv.png', 'icono-192.png'];
const HOSTS = ['cdn.tailwindcss.com', 'www.gstatic.com', 'fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.jsdelivr.net', 'unpkg.com'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(OWN.map(u => c.add(u).catch(() => {})))));
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('pueblito-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
  // Lo que la página ya había cargado antes de que esto existiera también se guarda.
  for (const c of await self.clients.matchAll()) c.postMessage('guardar');
})()));
self.addEventListener('message', e => {
  if (!Array.isArray(e.data)) return;
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(e.data.filter(u => HOSTS.includes(new URL(u).hostname)).map(async u => {
    if (await c.match(u)) return;
    const r = await fetch(u, { mode: 'cors' }).catch(() => fetch(u, { mode: 'no-cors' })).catch(() => null);
    if (r && (r.ok || r.type === 'opaque')) await c.put(u, r);
  }))));
});

async function fresh(req) { // primero internet; si tarda o falla, lo guardado
  const c = await caches.open(CACHE), saved = c.match(req, { ignoreSearch: true });
  const net = fetch(req).then(r => { if (r.ok) c.put(req.url.split('?')[0], r.clone()); return r; });
  const slow = new Promise(r => setTimeout(r, 5000)).then(() => saved).then(r => r || net);
  try { return await Promise.race([net, slow]); } catch (e) { const r = await saved; if (r) return r; throw e; }
}
async function library(req) { // no cambian de versión: primero lo guardado
  const c = await caches.open(CACHE), saved = await c.match(req.url);
  const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req.url, r.clone()); return r; });
  if (!saved) return net;
  net.catch(() => {});
  return saved;
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin === self.location.origin) e.respondWith(fresh(e.request));
  else if (HOSTS.includes(u.hostname)) e.respondWith(library(e.request));
});
