// Service worker : le jeu fonctionne hors ligne. Changez VERSION à chaque mise en ligne.
const VERSION = 'hameau-v3';
const FILES = [
  './', './index.html', './style.css', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png',
  './src/main.js', './src/input.js',
  './src/core/util.js', './src/core/state.js',
  './src/data/catalog.js', './src/data/appearance.js',
  './src/world/world.js', './src/world/path.js',
  './src/sim/sim.js', './src/sim/ai.js',
  './src/render/pixel.js', './src/render/tiles.js', './src/render/objects.js', './src/render/characters.js',
  './src/render/buildings.js', './src/render/renderer.js',
  './src/ui/ui.js', './src/ui/creator.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// Réseau d'abord (mises à jour immédiates), cache en secours (hors ligne)
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('./index.html')))
  );
});
