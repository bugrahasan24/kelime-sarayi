// Kelime Sarayı: works offline after the first visit.
// Core files are cached at install; sounds, pictures and books are cached the first time they are used.
const V = 'kelime-sarayi-v6';
const MEDIA = 'kelime-sarayi-media-v1';
const CORE = ['./', 'index.html', 'words6.json', 'phrases.json', 'books.json', 'a/idx.json', 'fb.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-180.png',
  'img/tilo-wave.webp', 'img/tilo-cheer.webp', 'img/tilo-think.webp', 'img/tilo-read.webp', 'img/tilo-star.webp', 'img/tilo-sleep.webp'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k !== MEDIA).map(k => caches.delete(k))))
    .then(() => caches.open(MEDIA)).then(c => c.delete('img/b/b1-4.webp')).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const fonts = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (url.origin !== location.origin && !fonts) return;
  // Pages: network first so updates arrive.
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(r => { const c = r.clone(); caches.open(V).then(x => x.put('index.html', c)); return r; })
      .catch(() => caches.match('index.html')));
    return;
  }
  // Data and script files: network first, cached copy when offline.
  if (/\.(json|js)$/.test(url.pathname) && url.origin === location.origin) {
    e.respondWith(fetch(req).then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(req, c)); } return r; })
      .catch(() => caches.match(req)));
    return;
  }
  // Sounds and pictures (large, rarely change): cache first in their own cache.
  const media = url.origin === location.origin && /\/(a|img)\//.test(url.pathname);
  const store = media ? MEDIA : V;
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
    if (r.ok || r.type === 'opaque') { const c = r.clone(); caches.open(store).then(x => x.put(req, c)); }
    return r;
  })));
});
