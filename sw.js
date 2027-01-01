/* Palco — service worker: o app abre sem internet depois da primeira visita. */
const VERSAO = 'palco-v22';
const BASE = [
  './', 'index.html', 'css/app.css', 'manifest.webmanifest',
  'js/app.js', 'js/db.js', 'js/motor.js', 'js/youtube.js', 'js/busca-youtube.js', 'js/motor-worklet.js', 'js/musica.js', 'js/visual.js', 'js/inicio.js', 'js/fila.js', 'js/nuvem.js', 'js/artistas.js', 'js/letras.js', 'js/catalogo.js', 'js/gratis.js', 'js/midi.js', 'js/midi-worker.js',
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
  // sintetizador de MIDI: grande e com a versão no endereço, fica guardado depois do primeiro uso
  if (url.pathname.includes('/vendor/spessasynth-')) {
    e.respondWith(caches.open('palco-midi').then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) c.put(req, res.clone());
      return res;
    }));
    return;
  }

  e.respondWith(caches.open(VERSAO).then(async c => {
    // os arquivos do app só mudam todos juntos, na instalação de uma versão nova: nunca um novo com outro antigo
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
    const rede = await fetch(req).catch(() => null);
    return rede || (req.mode === 'navigate' ? c.match('index.html') : Response.error());
  }));
});
