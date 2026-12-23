// TiloTalk: works offline after the first visit.
// Core files are cached at install; sounds, pictures and books are cached the first time they are used.
const V = 'tilotalk-v38';
const MEDIA = 'tilotalk-media-v2';
const CORE = ['./', 'index.html', 'words6.json', 'phrases.json', 'dialogs.json', 'gram.json', 'books.json', 'a/idx.json', 'fb.js', 'live.js', 'manifest.webmanifest',
  'icons/tilo-192.png', 'icons/tilo-512.png', 'icons/tilo-180.png', 'img/kapak.webp',
  'img/tilo-wave.webp', 'img/tilo-w-plain.webp', 'img/tilo-cheer.webp', 'img/tilo-think.webp', 'img/tilo-read.webp', 'img/tilo-star.webp', 'img/tilo-sleep.webp'];
// Moving Tilo clips for the result screens and the league emblems: fetched ahead so they start without a wait. A failure here is harmless.
const WARM = ['wave', 'cheer', 'trophy', 'dance', 'think', 'sad', 'heart', 'fire'].map(p => `img/tilof-${p}.webp`)
  .concat(['cheer', 'trophy', 'dance'].map(p => `img/tilom-${p}.webp`))
  // the league emblem is in the top bar of every page
  .concat(Array.from({ length: 18 }, (_, k) => `img/ld/${k}.webp`));
const warm = () => caches.open(MEDIA).then(c => Promise.all(WARM.map(u => c.match(u).then(h => h || c.add(u)).catch(() => {}))));
self.addEventListener('install', e => {
  // straight from the server, never from the browser's own ten-minute cache
  e.waitUntil(caches.open(V).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k !== MEDIA).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
  // clips, small badge pictures and sound packs from earlier versions are no longer used
  e.waitUntil(caches.open(MEDIA).then(c => c.keys().then(rs => Promise.all(rs.filter(r => /\/tiloa-|\/tilo-(acc|lv)-|\/games1\.webp|\/img\/l[gvc]\/|\/img\/bd\/|\/a\/w\d\d\.mp3|\/a\/p\d+\.mp3|\/ab\/(a1-1-[0123]|a1-2-[234]|a1-3-[23]|a1-4-[02]|a1-5-[01234]|a2-1-1|a2-2-[0124]|a2-3-[023]|a2-4-[0123]|a2-5-[0123]|b1-2-[23]|b1-3-[23]|b1-4-[02]|b1-5-[01]|c2-2-1)\.mp3/.test(r.url)).map(r => c.delete(r))))).then(warm).catch(() => {}));
});
// Newest version first; when the network is dead or very slow, the stored copy opens at once and is renewed behind the scenes.
let SLOW = 3500; // after one slow answer the next files wait less
const fresh = (e, req, key) => {
  const net = fetch(req);
  e.waitUntil(net.then(r => { if (r.status === 200) { const c = r.clone(); return caches.open(V).then(x => x.put(key, c)); } }).catch(() => {}));
  const kept = () => caches.match(key);
  const slow = new Promise(ok => setTimeout(() => kept().then(h => { if (h) { SLOW = 900; setTimeout(() => { SLOW = 3500; }, 60000); ok(h); } }), SLOW));
  // a broken answer from the server (5xx) is no better than none
  const good = net.then(r => r.status < 500 ? r : kept().then(h => h || r), () => kept().then(h => h || Response.error()));
  return Promise.race([good, slow]);
};
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const fonts = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (url.origin !== location.origin && !fonts) return;
  // Pages: network first so updates arrive.
  if (req.mode === 'navigate') {
    e.respondWith(fresh(e, req, 'index.html'));
    return;
  }
  // Data and script files: network first, cached copy when offline.
  if (/\.(json|js)$/.test(url.pathname) && !/\/k1\//.test(url.pathname) && url.origin === location.origin) {
    e.respondWith(fresh(e, req, req));
    return;
  }
  // Sounds, pictures and the in-app listener in k1/ (large, rarely change): cache first in their own cache.
  const media = url.origin === location.origin && /\/(a|ab|img|k1)\//.test(url.pathname);
  const store = media ? MEDIA : V;
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
    // only whole files: a part of a book recording (206) cannot be stored
    if (r.status === 200 || r.type === 'opaque') { const c = r.clone(); caches.open(store).then(x => x.put(req, c)).catch(() => {}); }
    return r;
  })));
});
