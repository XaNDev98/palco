/* Palco — service worker: o app abre sem internet depois da primeira visita. */
const VERSAO = 'palco-v9';
const BASE = [
  './', 'index.html', 'css/app.css', 'manifest.webmanifest',
  'js/app.js', 'js/db.js', 'js/motor.js', 'js/motor-worklet.js', 'js/musica.js', 'js/visual.js', 'js/inicio.js', 'js/catalogo.js', 'js/gratis.js',
  'js/codificar.js', 'js/demo.js', 'js/separar.js', 'js/separar-worker.js',
  'vendor/fflate.js',
  'icons/favicon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];
// ONNX Runtime (só para a separação por IA) é guardado depois do primeiro uso
const CDN_ORT = 'cdn.jsdelivr.net';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(BASE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('palco-v') && k !== VERSAO).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.hostname === CDN_ORT && url.pathname.includes('/onnxruntime-web@')) {
    e.respondWith(caches.open('palco-ort').then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) c.put(req, res.clone());
      return res;
    }));
    return;
  }
  if (url.hostname === 'i.ytimg.com') {
    e.respondWith(caches.open('palco-capas').then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      try { const res = await fetch(req); if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; }
      catch { return Response.error(); }
    }));
    return;
  }
  if (url.origin !== location.origin) return;

  e.respondWith(caches.open(VERSAO).then(async c => {
    const hit = await c.match(req, { ignoreSearch: true });
    const rede = fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; }).catch(() => null);
    return hit || (await rede) || (req.mode === 'navigate' ? c.match('index.html') : Response.error());
  }));
});
