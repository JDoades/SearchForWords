// VERSION is stamped by scripts/stamp.mjs from the contents of every cached file.
const VERSION = 'abd3d914452e';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/style.css', 'fonts/atkinson-next.woff2',
  'js/app.js', 'js/engine.js', 'js/words.js', 'js/extras.js', 'js/board.js', 'js/explain.js', 'js/coach.js', 'js/store.js', 'js/content.js', 'js/version.js',
  'js/effects.js', 'js/tour.js', 'js/rewards.js', 'js/boss.js', 'js/merge.js', 'js/art.js', 'js/review.js', 'js/worker.js', 'js/scan.js', 'js/letters.js',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png'];
const CACHE = `words-${VERSION}`;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('words-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', (e) => { if (e.data === 'update') self.skipWaiting(); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    if (hit) return hit;
    if (e.request.mode === 'navigate') { const page = await c.match('index.html'); if (page) return page; }
    // Phones can clear a cache to free space. Refill it as files are asked for.
    const res = await fetch(e.request);
    if (res.ok && !res.redirected) c.put(e.request, res.clone());
    return res;
  }));
});
