// Cache hors ligne : le jeu se lance sans réseau (le classement attend la reconnexion).
const CACHE = 'onepixel-play-v18';
const FILES = ['./', 'index.html', 'styles/main.css', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'src/main.js', 'src/audio.js', 'src/online.js', 'src/account.js', 'src/core/game.js', 'src/render/pixelArt.js', 'src/render/fx.js',
  'src/data/rarities.js', 'src/data/extras.js', 'src/data/meta.js', 'src/core/procgen.js', 'src/data/legends.js', 'src/core/absolute.js', 'src/render/ritual.js', 'src/render/perf.js'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE).map((x) => caches.delete(x))))); self.clients.claim(); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // réseau d'abord (mises à jour immédiates), cache en secours
  e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
