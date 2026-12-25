// TiloTalk ligi: aynı ligdeki gerçek kişileri haftalık, en fazla 30 kişilik gruplarda buluşturur (Firestore).
// Veri: lig/{grup} = { w: haftanın pazartesisi (gün numarası), t: lig 0–17, d: grubun başladığı gün 0–6,
//   b ve s: sanal oyuncuların haftalık hedefi ve tohumu, n: gerçek kişi sayısı, o: yer varken 'w_t_d', doluyken '',
//   m: { uid: { n: ad ve bir harf, a: karakter, p: haftanın puanı, i: istenirse ilerleme sayıları (index.html, lgStat) } } }
// Sanal oyuncular sunucuda durmaz: her telefon onları aynı tohumdan aynı şekilde hesaplar (index.html, KS.lig).
// Kurallar eski sürümdeyse ya da internet yoksa lig sanal oyuncularla sürer; burada kimseye hata gösterilmez.
import {
  doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, query, where, limit, onSnapshot, runTransaction, FieldPath, deleteField
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';

const MAX = 30;      // gruptaki en fazla gerçek kişi
const SEE = 20;      // aranırken bakılan en fazla grup
const WAIT = 5000;   // puanlar bu kadar bekleyip tek seferde gönderilir (ms)
const OLD = 14;      // bu kadar gün önce biten hafta silinir

export function createLig({ db, KS, getUser }) {
  const col = collection(db, 'lig');
  const ref = g => doc(db, 'lig', g);
  const uid = () => (getUser() || {}).uid || '';
  const mePath = u => new FieldPath('m', u);
  const keyOf = q => `${q.w}_${q.t}_${q.d}`;
  const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // Sunucudaki kurallar i alanını henüz tanımıyorsa aynı satır onsuz gönderilir; lig her durumda sürer.
  let rich = true;
  const plain = ({ i, ...e }) => e, fit = e => rich ? e : plain(e);
  async function safe(e, f) {
    e = fit(e);
    try { return await f(e); } catch (x) {
      if (!('i' in e) || !/permission-denied/.test(x && x.code)) throw x;
      const r = await f(plain(e)); rich = false; return r;
    }
  }

  /* ---------- gruba girme ---------- */
  // q: { w, t, d, b, s } aranan grup, e: { n, a, p } kendi satırım. Kendi hızıma yakın açık gruplardan birine rastgele girerim; yoksa yenisini açarım.
  const join = (q, e) => safe(e, x => enter(q, x));
  async function enter(q, e) {
    const u = uid(), key = keyOf(q);
    if (!u) return null;
    const open = (await getDocs(query(col, where('o', '==', key), limit(SEE)))).docs.map(d => ({ id: d.id, ...d.data() }));
    const mine = open.find(x => x.m && x.m[u]);
    if (mine) return mine;
    const near = mix(open.sort((x, y) => Math.abs(x.b - q.b) - Math.abs(y.b - q.b)).slice(0, 5));
    for (const x of near.slice(0, 3)) {
      const r = await runTransaction(db, async tx => {
        const s = await tx.get(ref(x.id)), d = s.exists() ? s.data() : null;
        if (!d) return null;
        if (d.m[u]) return d;
        if (d.n >= MAX || d.o !== key) return null;
        const n = d.n + 1;
        tx.update(ref(x.id), mePath(u), e, 'n', n, 'o', n >= MAX ? '' : key);
        return { ...d, n, m: { ...d.m, [u]: e } };
      });
      if (r) { sent = x.id + JSON.stringify(e); tidy(q.w); return { id: x.id, ...r }; }
    }
    const g = doc(col), d = { w: q.w, t: q.t, d: q.d, b: q.b, s: q.s, n: 1, o: key, m: { [u]: e } };
    await setDoc(g, d);
    sent = g.id + JSON.stringify(e); tidy(q.w);
    return { id: g.id, ...d };
  }

  // Biten haftaların grupları burada kalmaz: gruba giren herkes en eski birkaçını siler.
  function tidy(w) {
    getDocs(query(col, where('w', '<', w - OLD), limit(4))).then(s => Promise.all(s.docs.map(d => deleteDoc(d.ref)))).catch(() => {});
  }

  async function leave(g) {
    unwatch(); next = null;
    const u = uid();
    await runTransaction(db, async tx => {
      const s = await tx.get(ref(g)), d = s.exists() ? s.data() : null;
      if (d && d.m[u]) tx.update(ref(g), mePath(u), deleteField(), 'n', d.n - 1, 'o', keyOf(d));
    }).catch(() => {});
  }

  /* ---------- puan gönderme: art arda gelen puanlar birleşir ---------- */
  let next = null, timer = 0, busy = false, sent = '';
  function push(g, e) { next = { g, e }; timer = timer || setTimeout(send, WAIT); }
  async function send() {
    clearTimeout(timer); timer = 0;
    if (!next || busy || !uid()) return;
    const { g, e } = next, k = g + JSON.stringify(fit(e));
    next = null;
    if (k === sent) return;
    busy = true;
    try { await safe(e, x => updateDoc(ref(g), mePath(uid()), x)); sent = g + JSON.stringify(fit(e)); } catch (x) {}
    busy = false;
    if (next) send();
  }

  /* ---------- gruptakilerin puanları: lig sayfası açıkken canlı, öbür zamanlarda bir kez ---------- */
  let on = '', off = null;
  function unwatch() { if (off) try { off(); } catch (e) {} off = null; on = ''; }
  function watch(g) {
    if (on === g || document.hidden) return;
    unwatch(); on = g;
    off = onSnapshot(ref(g), s => { if (on === g && s.exists()) KS.lig.mem(g, s.data().m); }, unwatch);
  }
  const pull = g => { getDoc(ref(g)).then(s => { if (s.exists()) KS.lig.mem(g, s.data().m); }).catch(() => {}); };

  // Hafta bitti: önce kendi son puanım, sonra herkesin son puanı. Cevap gelmezse uygulama bildiği son puanlarla sonuçlandırır.
  async function end(g, e) {
    try {
      const u = uid(), s = await getDoc(ref(g)), m = s.exists() ? s.data().m || {} : null;
      if (m && m[u] && e.p > m[u].p) await safe(e, x => updateDoc(ref(g), mePath(u), x)).catch(() => {});
      KS.lig.end(g, m);
    } catch (x) {}
  }

  for (const e of ['hashchange', 'ttsayfa']) addEventListener(e, () => { if (KS.CUR !== 'lig') unwatch(); });
  addEventListener('pagehide', send);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { send(); unwatch(); } else KS.lig.user();
  });

  return { uid, join, leave, push, pull, watch, end };
}
