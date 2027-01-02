// TiloTalk: works offline after the first visit.
// The page and its scripts are cached at install; sounds and pictures the first time they are used.
const V = 'tilotalk-v241';
const MEDIA = 'tilotalk-media-v2';
const DATA = 'tilotalk-data';
const NOTE = 'tilotalk-bildirim'; // what the page has planned to remind of
// Words, sentences, books: the address carries the fingerprint of the content. A stored file opens at once and is never asked for again;
// changed content has a new address. Both lists are filled in by the build. MORE is stored only when a book is read aloud.
const FILES = ['words6.json?v=d35df347', 'ipucu.json?v=31d85ce6', 'sohbet.json?v=caed9ccf', 'pv.json?v=03ddbb1a', 'phrases.json?v=5d9f4480', 'dialogs.json?v=25385a11', 'gram.json?v=10a9567f', 'ornek.json?v=f57bc473', 'books.json?v=1ebdc606', 'sinav.json?v=06c58a0c', 'parca.json?v=01fb88e8', 'deneme.json?v=f91c2fd5', 'a/anl.json?v=8cf69e3d'];
const MORE = ['a/tilov.json?v=0a8017c7', 'a/idx.json?v=ab1d4397', 'a/pt.json?v=8617b318', 'ab/meta.json?v=802c915b', 'ab/wt.json?v=0dc547e0'];
const CORE = ['index.html', 'fb.js', 'live.js', 'grup-soru.js', 'lig.js', 'manifest.webmanifest',
  'icons/tilo-192.png', 'icons/tilo-512.png', 'icons/tilo-180.png',
  'img/tl-wave.webp', 'img/tl-w-plain.webp', 'img/tl-cheer.webp', 'img/tl-think.webp', 'img/tl-read.webp', 'img/tl-star.webp', 'img/tl-sleep.webp', 'a/dub06.mp3', 'a/fx1.mp3', 'img/caveat.woff2', 'img/caveat-x.woff2'];
// Moving Tilo clips for the result screens and the league emblems: fetched ahead so they start without a wait. A failure here is harmless.
const WARM = ['wave', 'cheer', 'trophy', 'dance', 'think', 'sad', 'heart', 'fire'].map(p => `img/tilof-${p}.webp`)
  .concat(['tilo-q', 'tilo-b', 'tilo-v', 'ara-kafe', 'ara-okul', 'ara-sehir', 'ara-ev', 'ara-is', 'ara-park', 'ara-kafe2', 'ara-park2', 'ara-sehir2', 'ort-1', 'ort-2', 'ort-3', 'ort-4', 'al-dinle', 'al-soyle', 'mn-ders3', 'mn-yol3', 'mn-ozel3', 'hz-patika',
    ...['yesil', 'mercan', 'mavi', 'gri', 'altin'].map(f => 'hz-t-' + f), ...[...'wdcsrtkb'].flatMap(f => ['hz-' + f, 'hz-' + f + '-g'])].map(f => 'img/' + f + '.webp'))
  .concat(['cheer', 'trophy', 'dance'].map(p => `img/tilom-${p}.webp`))
  // the league emblem is in the top bar of every page
  .concat(Array.from({ length: 18 }, (_, k) => `img/ld/${k}.webp`))
  // the chests, and the pictures and sounds of the screens after a lesson
  .concat(['masa', 'teras', 'rozet', 'arama', ...[1, 2, 3, 4, 5].flatMap(k => ['k', 'y', 'a'].map(x => x + k))].map(f => `img/sk/${f}.webp`))
  .concat(['son', 'sonuc', 'seri', 'gorev', 'fist', 'lig1', 'lig2', ...[1, 2, 3, 4, 5, 6, 7, 8].map(k => 'kat' + k), 'bitis', 'parca', 'tamam', 'yuksel', ...[0, 1, 2, 3, 4].map(k => 'sandik' + k)].map(f => `a/sk-${f}.mp3`))
  // the listener for the speaking exercises
  .concat(['mic.js', 'tok2.json', 'ort.js', 'ear10.js', 'ear.bin'].map(p => `k1/${p}`));
const warm = () => caches.open(MEDIA).then(c => Promise.all(WARM.map(u => c.match(u).then(h => h || c.add(u)).catch(() => {}))));

/* ---------- data files ---------- */
const full = u => new URL(u, location).href;
const bare = u => u.split('?')[0];
const listed = [...FILES, ...MORE].map(full);
const finger = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].slice(0, 4).map(x => x.toString(16).padStart(2, '0')).join('');
// Stored only when the content is what the address promises: just after an update the server may still hand out the old file.
const keep = async (u, r) => {
  const b = await r.arrayBuffer();
  if (!u.endsWith('?v=' + await finger(b))) return;
  const c = await caches.open(DATA);
  await c.put(u, new Response(b, { headers: { 'content-type': 'application/json', 'content-length': String(b.byteLength) } }));
};
// an older version goes only when the current one is here
const tidy = async () => {
  const c = await caches.open(DATA), have = (await c.keys()).map(r => r.url);
  await Promise.all(have.filter(u => !listed.includes(u) && listed.every(x => bare(x) !== bare(u) || have.includes(x))).map(u => c.delete(u)));
};
const data = async (e, u) => {
  const hit = await caches.match(u);
  if (hit) return hit;
  // without internet any stored version is better than none
  const other = () => caches.match(u, { ignoreSearch: true });
  try {
    const r = await fetch(u);
    if (r.status === 200) { const c = r.clone(); e.waitUntil(keep(u, c).then(tidy).catch(() => {})); }
    return r.status < 500 ? r : (await other()) || r;
  } catch (x) { return (await other()) || Response.error(); }
};
// What the page has just loaded comes from the browser's own cache here, not a second time over the network.
const fill = async () => {
  for (const u of FILES.map(full)) {
    if (await caches.open(DATA).then(c => c.match(u))) continue;
    const r = (await caches.match(u)) || await fetch(u);
    if (!r.ok) throw new Error(u);
    await keep(u, r);
  }
};

self.addEventListener('install', e => {
  // the page and the scripts straight from the server, never from the browser's own ten-minute cache; a picture never changes under its name
  e.waitUntil(caches.open(V).then(c => c.addAll(CORE.map(u => new Request(u, { cache: /\.(html|js|webmanifest)$/.test(u) ? 'reload' : 'default' }))))
    .then(fill).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => ![V, MEDIA, DATA, NOTE].includes(k)).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
  e.waitUntil(tidy().catch(() => {}));
  // clips, small badge pictures and sound packs from earlier versions are no longer used
  e.waitUntil(caches.open(MEDIA).then(c => c.keys().then(rs => Promise.all(rs.filter(r => /\/k1\/(?:ear[1-7]|ses[12])\.js|\/a\/t\d\d\.mp3|\/tilo-p\.webp|\/(?:isik-\d|vakit-\d|gun-\d|kapak)\.webp|\/img\/tilo-(?:w-\w+|cheer|dance|fire|heart|listen|read|run|sad|sleep|speak|star|teach|think|trophy|wave|wow)\.webp|\/tiloa-|\/tilo-(acc|lv)-|\/games1\.webp|\/img\/tv\/|\/tilo-d\.webp|\/img\/l[gvc]\/|\/img\/b[dl]\/|\/a\/w\d\d\.mp3|\/a\/p\d+\.mp3|\/a\/l[a-z]\d+\.mp3|\/ab\/l-|\/ab\/c2-[1-5]-\db?\.mp3|\/img\/tilo-(?:[abeg]|k[12])\.webp|\/ab\/(a1-1-[0123]|a1-2-[234]|a1-3-[23]|a1-4-[02]|a1-5-[01234]|a2-1-1|a2-2-[0124]|a2-3-[023]|a2-4-[0123]|a2-5-[0123]|b1-2-[23]|b1-3-[23]|b1-4-[02]|b1-5-[01]|c2-2-[01])\.mp3/.test(r.url)).map(r => c.delete(r))))).then(warm).catch(() => {}));
});
/* ---------- notifications ----------
   The page leaves a list (nt.json, 10h_bildirim.js): on; q = from and to which minute of the day; z = up to when everything has been shown;
   l = [{t when, e until when it makes sense, k kind, b title, m text, u page, p order, f 1 = may come a few hours earlier}].
   The phone wakes an installed app only now and then, so what would come within the next hours is shown right away. At most one reminder and one word at a time, never over an open app. */
// an iPhone writes its own line "from TiloTalk" under the title: with the name on top the message below stays in one piece
const APPLE = /iP(hone|ad|od)|Macintosh/.test(navigator.userAgent);
const note = x => { const b = String(x.b || 'Bugünkü dersin hazır'), m = String(x.m || 'Kısa bir ders seni bekliyor.'); return self.registration.showNotification(APPLE ? 'TiloTalk' : b, { body: APPLE ? b + '\n' + m : m, icon: 'icons/tilo-192.png', badge: 'icons/tilo-rozet.png', tag: 'tilotalk-' + (x.k || 'ders') + (x.k === 'kelime' ? '-' + x.t : ''), lang: 'tr', data: { u: x.u, c: x.c }, ...(x.c ? { actions: [{ action: 'bil', title: 'Hatırladım' }, { action: 'unut', title: 'Hatırlamadım' }] } : {}) }); };
const noteRead = () => caches.open(NOTE).then(c => c.match('nt.json')).then(r => (r ? r.json() : null)).catch(() => null);
const noteDue = async now => {
  const d = await noteRead();
  // s: the sender takes care of this phone
  if (!d || !d.on || d.s || !Array.isArray(d.l)) return;
  const w = await self.clients.matchAll({ type: 'window', includeUncontrolled: true }), h = new Date(now), m = h.getHours() * 60 + h.getMinutes();
  if (w.some(x => x.visibilityState === 'visible') || m < d.q[0] || m >= d.q[1]) return;
  const l = d.l.filter(x => x.t > (d.z || 0) && x.e > now), due = l.filter(x => x.t <= now), p = (a, b) => a.p - b.p;
  // the word has a place of its own: neither a reminder that is due nor one that comes early (f) takes it away
  const word = due.filter(x => x.k === 'kelime').pop(), other = due.filter(x => x.k !== 'kelime').sort(p)[0] || l.filter(x => x.f && x.t > now && x.t <= now + 5 * 36e5).sort(p)[0];
  if (!word && !other) return;
  // what comes early leaves the list, everything else up to now is done
  d.z = now; d.l = d.l.filter(x => x !== other);
  await caches.open(NOTE).then(c => c.put('nt.json', new Response(JSON.stringify(d), { headers: { 'content-type': 'application/json' } })));
  for (const x of [other, word]) if (x) await note(x);
};
self.addEventListener('periodicsync', e => { if (e.tag === 'tilotalk') e.waitUntil(noteDue(Date.now())); });
// from the sender (gonderici/gonder.mjs) while the app is closed. An iPhone wants something shown for every message; elsewhere an open app is left alone
self.addEventListener('push', e => e.waitUntil((async () => {
  let x = {};
  try { x = e.data.json(); } catch (y) {}
  const w = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  if (!APPLE && w.some(c => c.visibilityState === 'visible')) return;
  await note(x);
})()));
// a button under a word: the answer waits in the store (ntc.json) until the page counts it (ntDrain); who has forgotten the word sees its meaning. One after the other, so none gets lost
let ANS = Promise.resolve();
const answer = (i, ok) => ANS = ANS.then(async () => {
  const c = await caches.open(NOTE), r = await c.match('ntc.json'), l = r ? await r.json() : [];
  await c.put('ntc.json', new Response(JSON.stringify([...l, [i, ok]].slice(-60)), { headers: { 'content-type': 'application/json' } }));
  for (const w of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) w.postMessage({ tilo: 'cevap' });
}).catch(() => {});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const d = e.notification.data || {}, k = /^hat\/k\/(\d+)$/.exec(String(d.u || ''));
  if (k && (e.action === 'bil' || e.action === 'unut')) {
    e.waitUntil(Promise.all([answer(+k[1], e.action === 'bil' ? 1 : 0), e.action === 'unut' && d.c ? note({ k: 'cevap', b: d.c, m: 'Bu kelimeyi yeniden soracağım.', u: d.u }) : 0]));
    return;
  }
  const u = String((e.notification.data || {}).u || 'home').replace(/[^\w/-]/g, '');
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    const w = ws.find(x => x.url.startsWith(self.registration.scope));
    return w ? w.focus().catch(() => w).then(x => (x || w).postMessage({ tilo: 'git', u })) : self.clients.openWindow('./#' + u);
  }));
});

/* ---------- the page and the scripts ----------
   Newest version first: the server is asked every time (a short "not changed" is enough), so an update shows at once.
   When the answer is not here completely within SLOW ms, the stored copy opens and the new one is kept for the next time. */
let SLOW = 2000; // after one slow answer the next files wait less
const whole = req => fetch(req.url, { cache: 'no-cache' }).then(async r => r.status === 200 ? new Response(await r.arrayBuffer(), { headers: { 'content-type': r.headers.get('content-type') || 'text/html; charset=utf-8' } }) : r);
const fresh = (e, req, key) => {
  const net = whole(req);
  e.waitUntil(net.then(r => { if (r.status === 200) { const c = r.clone(); return caches.open(V).then(x => x.put(key, c)); } }).catch(() => {}));
  const kept = () => caches.match(key);
  const slow = new Promise(ok => setTimeout(() => kept().then(h => { if (h) { SLOW = 800; setTimeout(() => { SLOW = 2000; }, 60000); ok(h); } }), SLOW));
  // a broken answer from the server (5xx) is no better than none
  const good = net.then(r => r.status < 500 ? r : kept().then(h => h || r), () => kept().then(h => h || Response.error()));
  return Promise.race([good, slow]);
};
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url), own = url.origin === location.origin;
  const fonts = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!own && !fonts) return;
  // Pages: network first so updates arrive.
  if (req.mode === 'navigate') { e.respondWith(fresh(e, req, 'index.html')); return; }
  // Data files: the stored one at once. A request without a fingerprint means the current version.
  const f = own && listed.find(u => bare(u) === url.origin + url.pathname);
  if (f) { e.respondWith(data(e, url.search ? req.url : f)); return; }
  // Scripts: network first, stored copy when offline.
  if (own && /\.(json|js)$/.test(url.pathname) && !/\/k1\//.test(url.pathname)) { e.respondWith(fresh(e, req, req)); return; }
  // Sounds, pictures, letters and the in-app listener in k1/ (large, rarely change): cache first in their own cache, kept over updates.
  const store = fonts || /\/(a|ab|img|k1)\//.test(url.pathname) ? MEDIA : V;
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
    // only whole files: a part of a book recording (206) cannot be stored
    if (r.status === 200 || r.type === 'opaque') { const c = r.clone(); caches.open(store).then(x => x.put(req, c)).catch(() => {}); }
    return r;
  })));
});
