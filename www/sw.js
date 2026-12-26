// Keeps a copy of the game on the phone, so it opens at once and the practice game works with no signal.
// The server fills in the version, so a new release replaces the whole copy together.
const V = 'prial-__VERSION__';
const FILES = ['./', 'icon.png', 'icon-192.png', 'manifest.webmanifest', 'fonts/alfa.woff2', 'fonts/figtree.woff2', 'vendor/three.min.js',
  'js/main.js', 'js/scene.js', 'js/art.js', 'js/engine.js', 'js/host.js', 'js/net.js', 'js/faces.js', 'js/names.js', 'js/audio.js', 'js/config.js',
  ...['badger', 'tortoise', 'cat', 'hare', 'owl', 'mole', 'walrus', 'bear', 'fox', 'frog', 'cow', 'hedgehog'].flatMap(n => [`img/${n}.webp`, `img/${n}-shut.webp`])];
addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('prial-') && k !== V).map(k => caches.delete(k)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname === '/health') return;
  e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
