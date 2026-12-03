// Calc Beer — service worker: deixa o site disponível sem internet.
// Ao alterar qualquer arquivo listado, aumente a versão.
const CACHE = 'calcbeer-v2.0.0';
const ASSETS = [
  './',
  'index.html',
  'privacidade.html',
  'css/style.css',
  'js/app.js',
  'js/calc.js',
  'fonts/archivo-black.woff',
  'fonts/dm-sans.woff',
  'assets/logo.webp',
  'assets/favicon.png',
  'assets/icon-192.png',
  'assets/icon-512.png',
  'manifest.webmanifest',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Páginas: rede primeiro (pega atualizações), cache se estiver offline.
// Demais arquivos: cache primeiro, atualizando em segundo plano.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(request, copy)); return res; })
        .catch(() => caches.match(request).then((r) => r || caches.match('index.html'))),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(request, copy)); } return res; })
        .catch(() => cached);
      return cached || network;
    }),
  );
});
