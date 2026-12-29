// TiloTalk yarışma odası (Firestore ile canlı, 10 kişiye kadar) ve bire bir eşleşme (düello).
// Veri: rooms/{KOD} (oyunu kuran, seviye, sorular, durum) ve rooms/{KOD}/players/{uid} (ad, avatar, puan).
// Soruları odayı kuran telefon üretir ve odaya yazar; herkes aynı soruları aynı sırayla görür.
// Düello: queue/{seviye} o seviyede bekleyen tek kişiyi tutar. "Rakip bul"a basan, bekleyen biri varsa
// onu kuyruktan atomik olarak alır (transaction) ve bekleyenin seçtiği kodla odayı kurar; yoksa kendisi bekler.
import {
  doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, onSnapshot, serverTimestamp, runTransaction
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';

const NS = [10, 20, 30]; // seçilebilen soru sayıları
const QTS = { kelime: 15000, cumle: 20000, gramer: 25000 }; // soru başına süre (ms)
const MODES = [['kelime', 'Kelime'], ['cumle', 'Cümle'], ['gramer', 'Dil bilgisi']];
const MAX = 10;        // odadaki en fazla kişi
const NEXT = 1300;     // cevaptan sonra bekleme (ms)
const CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const LTR = ['A', 'B', 'C', 'D'];
const DN = 10;          // düello soru sayısı
const DQT = 10000;      // düello soru süresi (ms)
const STALE = 20000;    // bu kadar süredir haber vermeyen bekleyen kişi kuyruktan sayılmaz (ms)

// Cümle ve dil bilgisi verileri ilk ihtiyaçta yüklenir (service worker önbelleğe alır).
let PHD = null, GMD = null;
const getJSON = u => fetch(u).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
const loadPH = () => PHD ? Promise.resolve(PHD) : getJSON('phrases.json').then(d => (PHD = d));
const loadGM = () => GMD ? Promise.resolve(GMD) : getJSON('gram.json').then(d => (GMD = d.t || {}));
const plainT = x => String(x || '').replace(/<[^>]+>/g, '').replace(/[*_]/g, '');

export function createLive({ db, KS, getUser, openLogin }) {
  let R = null;        // aktif oda
  // seçilmediyse Oyunlar başlığındaki seviye
  const gLv = () => KS.L6.includes(KS.S.pool) ? KS.S.pool : KS.curLevel();
  const C = { mode: 'kelime', lvl: null, topic: '', n: 20 }; // oda kurarken seçilenler
  let tick = 0, nextT = 0, busy = false;
  const QT = () => (R && R.room && R.room.qt) || 15000;

  const W = () => KS.W;
  const me = () => getUser();
  const roomRef = c => doc(db, 'rooms', c);
  const plRef = (c, u) => doc(db, 'rooms', c, 'players', u);
  const onLive = () => KS.CUR === 'canli' || KS.CUR === 'duel';
  const newCode = () => Array.from({ length: 6 }, () => CH[Math.floor(Math.random() * CH.length)]).join('');
  const qRef = l => doc(db, 'queue', l);
  let M = null;        // düello araması: { level, t0, code, un, hb, phase }
  let DL = null;       // düello için seçilen seviye
  const refresh = () => { if (onLive()) try { KS.refresh(); } catch (e) {} };
  // Öbür oyuncular ilk adı ve soyadın baş harfini görür; isim yazılmadıysa "Oyuncu". E-posta adresinden hiçbir şey görünmez.
  const myName = () => KS.ad().slice(0, 24);
  const myAv = () => (KS.S.prof.av == null ? -1 : KS.S.prof.av | 0);
  const link = c => `${location.origin}${location.pathname}?oda=${c}`;
  const sorted = () => (R ? R.players.slice().sort((a, b) => b.score - a.score || a.name.localeCompare(b.name)) : []);
  const mine = () => R && R.players.find(p => p.id === me().uid);
  // Yarışı bitirmeden çıkan kişi: kaydında done var ama soruları eksik.
  const left = (p, r = R) => !!(p.done && r.room && r.room.qs && (p.k || 0) < r.room.qs.length);
  const errMsg = e => (e && e.code === 'permission-denied') ? 'Bu odaya şu an katılamazsın.' : (e && /unavailable|network/.test(e.code || '')) ? 'İnternet bağlantısı yok gibi görünüyor.' : 'Bir sorun çıktı. Tekrar dene.';

  const shuffle = a => KS.shuffle(a);
  const pickN = (a, n) => shuffle(a.slice()).slice(0, n);
  // Soru biçimi: { p: soru, s: alt yazı, o: seçenekler, a: doğru seçeneğin sırası, w: seslendirilecek kelime (-1 yok) }
  const mc = (p, s, right, others, w = -1) => { const o = shuffle([right, ...others]); return { p, s, o, a: o.indexOf(right), w }; };

  function wordQs(level, n) {
    const w = W(), pool = pickN(KS.LVIDX()[level] || [], n * 2), qs = [];
    for (const i of pool) {
      if (qs.length >= n) break;
      const d = qs.length % 2, key = d ? (j => w[j][0]) : (j => w[j][1]);
      const ds = KS.distract(i, 3, key).map(key);
      if (ds.length === 3) qs.push(d ? mc(w[i][1], 'İngilizcesi hangisi?', w[i][0], ds) : mc(w[i][0], 'Türkçesi hangisi?', w[i][1], ds, i));
    }
    return qs;
  }

  async function phraseQs(level, n) {
    const P = (await loadPH()).p, idx = P.map((x, k) => k), lv = idx.filter(k => P[k][3] === level), qs = [];
    for (const k of pickN(lv.length >= n ? lv : idx, n)) {
      const d = qs.length % 2, f = d ? 0 : 1, no = new Set([P[k][f]]);
      const same = shuffle(idx.filter(j => j !== k && P[j][2] === P[k][2] && P[j][0] !== P[k][0] && P[j][1] !== P[k][1])).filter(j => !no.has(P[j][f]) && no.add(P[j][f])).slice(0, 3).map(j => P[j][f]);
      if (same.length === 3) qs.push(d ? mc(P[k][1], 'İngilizcesi hangisi?', P[k][0], same) : mc(P[k][0], 'Türkçesi hangisi?', P[k][1], same));
    }
    return qs;
  }

  // Bir dil bilgisi konusunun çoktan seçmeli soruları: boşluk doldurma, çeviri ve doğru cümleyi seçme.
  function topicQs(t, D) {
    const out = [];
    for (const [sent, o, a, tr] of (t.q || [])) {
      const opts = o.split('|');
      if (opts.length < 2) continue;
      out.push(mc(sent, plainT(tr), opts[a], opts.filter((x, j) => j !== a)));
    }
    if (D) {
      for (const [tr, o] of (D.t || [])) if (o && o.length > 1) out.push(mc(tr, 'İngilizcesi hangisi?', o[0], o.slice(1)));
      for (const [o, tr] of (D.m || [])) if (o && o.length > 1) out.push(mc(`“${tr}”`, 'Hangi cümle doğru kurulmuş?', o[0], o.slice(1)));
    }
    return out;
  }

  async function grammarQs(level, topic, n) {
    const G = KS.GR(), D = await loadGM().catch(() => ({}));
    const t0 = G.find(t => t.id === topic);
    const mine = t0 ? shuffle(topicQs(t0, D[t0.id])) : [];
    const rest = shuffle(G.filter(t => t !== t0 && t.lv === level).flatMap(t => topicQs(t, D[t.id])));
    return [...mine, ...rest].slice(0, n);
  }

  // Düello: aynı seviyeden karışık, hepsi şıklı sorular.
  async function duelQs(level) {
    const g = await grammarQs(level, '', 3).catch(() => []);
    const p = await phraseQs(level, 3).catch(() => []);
    const w = wordQs(level, DN - g.length - p.length);
    return even(shuffle([...w, ...p, ...g]).slice(0, DN));
  }

  // Doğru şık art arda üç kez aynı harfte durmaz.
  function even(qs) {
    qs.forEach((q, k) => {
      if (k < 2 || q.o.length < 3 || q.a !== qs[k - 1].a || q.a !== qs[k - 2].a) return;
      const z = (q.a + 1 + Math.floor(Math.random() * (q.o.length - 1))) % q.o.length;
      [q.o[q.a], q.o[z]] = [q.o[z], q.o[q.a]]; q.a = z;
    });
    return qs;
  }

  async function buildQs(c) {
    if (c.mode === 'cumle') return even(await phraseQs(c.lvl, c.n));
    if (c.mode === 'gramer') return even(await grammarQs(c.lvl, c.topic, c.n));
    return even(await wordQs(c.lvl, c.n));
  }

  const unsub = r => r.un.forEach(u => { try { u(); } catch (e) {} });
  // all: oturum kapandı, sonucu beklenen yarış da bırakılır
  let late = null;
  function stop(all) {
    clearInterval(tick); clearTimeout(nextT); tick = 0;
    if (M) stopSearch(true);
    // Bitirdiğim yarışta öbürleri sürüyorsa sonuç arkada beklenir, kazanılan XP kaybolmaz.
    if (R && !all && R.xr && !R.settled) { if (late) unsub(late); late = R; }
    else if (R) unsub(R);
    if (all && late) { unsub(late); late = null; }
    R = null;
  }

  // Katıldığım yarışlar: bir gün sonra (hesap silinirken hemen) kaydım ve kurduğum oda sunucudan silinir.
  const OLD = 'tt_odalar';
  const rooms = () => { try { return JSON.parse(localStorage.getItem(OLD)) || []; } catch (e) { return []; } };
  const keep = l => { try { localStorage.setItem(OLD, JSON.stringify(l.slice(-60))); } catch (e) {} };
  async function sweep(all) {
    const u = me() && me().uid;
    if (!u) return;
    for (const [code, id, t] of rooms()) {
      if (id !== u || (!all && Date.now() - t < 864e5)) continue;
      try {
        await deleteDoc(plRef(code, u));
        await deleteDoc(roomRef(code)).catch(e => { if (e.code !== 'permission-denied') throw e; }); // odayı başkası kurduysa kural izin vermez
      } catch (e) { if (e.code !== 'permission-denied') continue; }
      keep(rooms().filter(x => x[0] !== code || x[1] !== id));
    }
  }

  function watch(code) {
    stop();
    keep([...rooms().filter(x => x[0] !== code), [code, me().uid, Date.now()]]);
    R = { code, room: null, players: [], un: [], k: -1, q: null, score: 0, ok: 0, awarded: false };
    const cur = R;
    const shut = () => { clearInterval(tick); clearTimeout(nextT); cur.room = { state: 'closed' }; askDone(); refresh(); };
    cur.un.push(onSnapshot(roomRef(code), s => {
      if (R !== cur) return;
      if (!s.exists()) return shut();
      const prev = cur.room && cur.room.state, d = s.data();
      // Yarış başladıktan sonra kuran kişi çıksa da kalanlar bitirir (eski sürümler odayı kapatır).
      if (d.state === 'closed' && cur.k >= 0) { d.state = 'play'; cur.hostGone = true; }
      cur.room = d;
      if (d.state === 'play' && cur.k < 0) begin();
      if (prev !== d.state) { askDone(); refresh(); }
    }, () => { if (R === cur) shut(); }));
    cur.un.push(onSnapshot(collection(db, 'rooms', code, 'players'), s => {
      if (R !== cur && late !== cur) return;
      cur.players = s.docs.map(d => ({ id: d.id, ...d.data() }));
      if (late === cur) return void settle(cur);
      const m = mine();
      if (m && cur.k < 0 && cur.room && cur.room.state === 'play') begin();
      hostFinish();
      if (cur.room && cur.room.mode === 'duel' && cur.room.state === 'lobby' && cur.room.host === me().uid && cur.players.length >= 2 && !cur.starting) {
        cur.starting = true;
        updateDoc(roomRef(code), { state: 'play', startAt: serverTimestamp() }).catch(() => { cur.starting = false; });
      }
      if (cur.room && cur.room.state === 'play' && cur.k >= 0 && cur.k < cur.room.qs.length) paintBoard(); else refresh();
    }));
  }

  // Herkes bitirince odayı kuran oyunu kapatır.
  function hostFinish() {
    const r = R && R.room;
    if (!r || r.state !== 'play' || r.host !== me().uid || !R.players.length) return;
    if (R.players.every(p => p.done)) updateDoc(roomRef(R.code), { state: 'done' }).catch(() => {});
  }

  const IMM = ['ders', 'tekrar', 'oyun', 'onb'];
  function begin() {
    if (!onLive()) { // yarış, oyuncu başka sayfadayken başladı: ders ya da oyun ortasında değilse sayfaya götürülür
      if (!R.told) { R.told = true; KS.toast(IMM.includes(KS.CUR) ? 'Yarış başladı! Oyunlar > Çevrimiçi’den gir' : 'Yarış başladı!'); if (!IMM.includes(KS.CUR)) KS.go(R.room.mode === 'duel' ? 'duel' : 'canli'); }
      return;
    }
    const m = mine();
    R.k = m ? Math.min(m.k || 0, R.room.qs.length) : 0;
    R.score = m ? m.score || 0 : 0; R.ok = m ? m.ok || 0 : 0;
    if (R.k >= R.room.qs.length) return refresh();
    showQ();
  }

  function showQ() {
    clearInterval(tick);
    R.q = { t0: Date.now(), pick: null, done: false };
    refresh();
    const q = R.room.qs[R.k];
    if (KS.S.set.auto && q && q.w >= 0) setTimeout(() => { if (R && R.q && !R.q.done && !asking() && R.room.qs[R.k] === q) try { KS.speakW(q.w); } catch (e) {} }, 250);
    tick = setInterval(() => {
      if (!R || !R.q || R.q.done) return;
      const left = Math.max(0, QT() - (Date.now() - R.q.t0));
      const t = document.getElementById('ltm'), b = document.getElementById('lbar');
      if (t) t.textContent = Math.ceil(left / 1000);
      if (b) b.style.width = (left / QT() * 100) + '%';
      if (!left) answer(-1);
    }, 200);
  }

  function answer(j) {
    if (!R || !R.q || R.q.done) return;
    clearInterval(tick);
    const qd = R.room.qs[R.k], q = R.q;
    q.done = true; q.pick = j; q.ok = j === qd.a;
    const left = Math.max(0, QT() - (Date.now() - q.t0));
    q.gain = q.ok ? 100 + Math.round(50 * left / QT()) : 0;
    R.score += q.gain; if (q.ok) R.ok++;
    try { KS.sfx(q.ok ? 'ok' : 'no'); if (!q.ok) KS.buzz(30); } catch (e) {}
    const k = R.k + 1, done = k >= R.room.qs.length;
    updateDoc(plRef(R.code, me().uid), { score: R.score, ok: R.ok, k, done }).catch(() => {});
    refresh();
    const cur = R;
    nextT = setTimeout(() => {
      if (R !== cur) return;
      R.k = k;
      if (done) {
        askDone(); award();
        { // biri oyunu yarıda bırakırsa sonucu yine göster
          const wait = Math.max(0, ...R.players.filter(p => p.id !== me().uid && !p.done).map(p => (R.room.qs.length - (p.k || 0)) * (QT() + NEXT) + 5000));
          R.oppDeadline = Date.now() + wait;
          if (wait) setTimeout(() => { if (R === cur) refresh(); else if (late === cur) settle(cur); }, wait + 100);
        }
        refresh();
      } else showQ();
    }, NEXT);
  }

  // Çevrimiçi oyunun XP’si öbür oyunlar gibi level ve lige eklenir. Yarışın XP’si oyun bitince, sonucun XP’si herkes bitirince gelir.
  function award() {
    if (R.awarded) return; R.awarded = true;
    R.xr = null; R.solo = R.players.length < 2;
    if (!R.solo) try { R.xr = KS.onl.fin(R.score); } catch (e) {}
  }
  // Yarış nasıl bitti? fin: sonuç kesin, gone: düelloda rakip bitirmeden çıktı, won, tie, n ve t: sonucun XP'si ve adı
  function outcome(r) {
    const id = me() && me().uid, m = r.players.find(p => p.id === id) || { score: r.score }, ms = Math.max(m.score || 0, r.score || 0);
    const over = r.room.state === 'done' || !!(r.oppDeadline && Date.now() > r.oppDeadline), ot = r.players.filter(p => p.id !== id);
    if (r.room.mode === 'duel') {
      const o = ot[0], gone = !!o && (left(o, r) || (!o.done && over)), fin = !o || o.done || over, os = o ? o.score || 0 : 0;
      const won = fin && (gone ? ms > 0 : ms > os), tie = fin && !!o && !gone && ms === os;
      return { fin, gone, won, tie, lost: fin && !won && !tie, n: won ? KS.onl.W : tie && ms > 0 ? KS.onl.D : 0, t: won ? 'Galibiyet' : 'Beraberlik' };
    }
    const fin = over || r.players.every(p => p.done), g = ot.filter(p => (p.score || 0) < ms).length;
    return { fin, won: fin && ot.length > 0 && ot.every(p => (p.score || 0) <= ms), n: fin ? g * KS.onl.B : 0, t: `${g} kişiyi geçtin` };
  }
  // Sonucun XP'si bir kez verilir. Oyuncu beklemeden çıktıysa haberi kısa bir yazıyla gelir.
  function settle(r) {
    const o = outcome(r);
    if (!o.fin || !r.xr || r.settled) return o;
    r.settled = true; let g = 0;
    try { if (o.won) KS.stat('win'); g = KS.onl.bonus(r.xr, o.n, o.t); } catch (e) {}
    if (late === r) { unsub(r); late = null; KS.toast(`Yarış bitti: ${o.n ? o.t + (g ? ` · +${g} XP` : '') : 'bu kez geçemedin'}`); }
    return o;
  }
  const xpCard = () => { try { return R.solo || R.xr ? KS.onl.html(R.xr) : ''; } catch (e) { return ''; } };

  // Oda ya da rakip bulma TiloTalk Pro'daysa ve kullanıcı Pro değilse planları gösterir (hangisinin Pro olduğunu uygulamanın sahibi seçer).
  const closed = k => KS.need ? KS.need(k) : KS.pro === false;
  const noPro = k => closed(k) && (KS.proAsk(k), true);

  async function create() {
    if (noPro('canli')) return;
    if (!me()) return openLogin();
    if (busy) return;
    busy = true; KS.toast('Oda kuruluyor…');
    try { await createRoom(); } finally { busy = false; }
  }
  async function createRoom() {
    const c = { ...C, lvl: C.lvl || gLv() };
    let code = '', qs;
    try { qs = await buildQs(c); } catch (e) { qs = []; }
    if (qs.length < Math.min(c.n, 6)) return KS.toast('Sorular hazırlanamadı. Tekrar dene.');
    const t = c.mode === 'gramer' && c.topic ? KS.GR().find(x => x.id === c.topic) : null;
    const topic = c.mode === 'gramer' ? (t ? plainT(t.t) : 'Karışık konular') : '';
    try {
      for (let t = 0; t < 6; t++) {
        code = newCode();
        if (!(await getDoc(roomRef(code))).exists()) break;
      }
      await setDoc(roomRef(code), { host: me().uid, hostName: myName(), mode: c.mode, level: c.lvl, topic, n: qs.length, qt: QTS[c.mode], qs, state: 'lobby', createdAt: serverTimestamp() });
      await setDoc(plRef(code, me().uid), { name: myName(), av: myAv(), score: 0, ok: 0, k: 0, done: false });
      watch(code); refresh();
    } catch (e) { KS.toast(errMsg(e)); }
  }

  /* ---------- düello: eşleşme ---------- */
  const opp = () => R && R.players.find(p => p.id !== me().uid);

  function stopSearch(silent) {
    if (!M) return;
    const m = M; M = null;
    clearInterval(m.hb); clearInterval(m.tick); clearTimeout(m.to); m.un.forEach(u => { try { u(); } catch (e) {} });
    if (m.code) runTransaction(db, async tx => { // hâlâ kuyruktaysak çık
      const s = await tx.get(qRef(m.level));
      if (s.exists() && s.data().uid === me().uid) tx.delete(qRef(m.level));
    }).catch(() => {});
    if (!silent) refresh();
  }

  async function search(t0) {
    if (!me()) return openLogin();
    if (M) return;
    stop();
    const level = DL || KS.curLevel(), uid = me().uid;
    M = { level, t0: t0 || Date.now(), code: null, un: [], hb: 0, phase: 'search' };
    const cur = M;
    refresh();
    let res;
    try {
      res = await runTransaction(db, async tx => {
        const s = await tx.get(qRef(level)), d = s.exists() ? s.data() : null;
        if (d && d.uid !== uid && Date.now() - d.at < STALE) { tx.delete(qRef(level)); return { match: d }; }
        const code = newCode();
        tx.set(qRef(level), { uid, code, name: myName(), av: myAv(), at: Date.now() });
        return { code };
      });
    } catch (e) { if (M === cur) { M = null; KS.toast(errMsg(e)); refresh(); } return; }
    if (M !== cur) { if (res.code) { cur.code = res.code; M = cur; stopSearch(true); } return; }
    if (res.match) return hostDuel(cur, res.match);
    // bekle: biri bizi bulunca bu kodla oda kurar
    cur.code = res.code;
    let lost = 0; // kuyruktan düşen (eşleşme yarım kaldı ya da telefon uyudu) kişi yeniden sıraya girer
    cur.hb = setInterval(() => updateDoc(qRef(level), { at: Date.now() }).then(() => { lost = 0; }, e => {
      if (M === cur && /not-found|permission-denied/.test((e && e.code) || '') && ++lost > 1) { cur.code = null; stopSearch(true); search(cur.t0); }
    }), 5000);
    cur.un.push(onSnapshot(roomRef(res.code), async s => {
      if (M !== cur || !s.exists()) return;
      const r = s.data();
      if (r.state !== 'lobby' || r.mode !== 'duel') return;
      clearInterval(cur.hb); cur.un.forEach(u => { try { u(); } catch (e) {} }); cur.un = [];
      try {
        await setDoc(plRef(res.code, uid), { name: myName(), av: myAv(), score: 0, ok: 0, k: 0, done: false });
        M = null; watch(res.code); refresh();
      } catch (e) { M = null; search(); }
    }, () => {}));
  }

  // Bekleyen kişiyi bulduk: onun kodunda odayı kur, katılmasını bekle, gelince başlat.
  async function hostDuel(cur, d) {
    cur.phase = 'found'; cur.opp = d; refresh();
    try {
      const qs = await duelQs(cur.level);
      if (qs.length < 6) throw new Error('qs');
      await setDoc(roomRef(d.code), { host: me().uid, hostName: myName(), mode: 'duel', level: cur.level, topic: '', n: qs.length, qt: DQT, qs, state: 'lobby', createdAt: serverTimestamp() });
      await setDoc(plRef(d.code, me().uid), { name: myName(), av: myAv(), score: 0, ok: 0, k: 0, done: false });
    } catch (e) { if (M === cur) { M = null; KS.toast('Eşleşme kurulamadı. Tekrar deneniyor…'); search(); } return; }
    if (M !== cur) { updateDoc(roomRef(d.code), { state: 'closed' }).catch(() => {}); return; }
    M = null; watch(d.code, true); refresh();
    const code = d.code, r0 = R;
    setTimeout(() => { // rakip 12 saniyede bağlanamazsa odayı kapat, yeniden ara
      if (R !== r0 || !R.room || R.room.state !== 'lobby') return;
      updateDoc(roomRef(code), { state: 'closed' }).catch(() => {});
      stop(); KS.toast('Rakip bağlanamadı. Yeniden aranıyor…'); search();
    }, 12000);
  }

  async function join(raw) {
    if (noPro('canli')) return;
    if (!me()) { sessionStorage.setItem('tt_oda', raw); return openLogin(); }
    if (busy) return;
    busy = true;
    const b = document.querySelector('[data-act="lvjoin"]'); if (b) b.disabled = true;
    try { await joinRoom(raw); } finally { busy = false; if (b) b.disabled = false; }
  }
  async function joinRoom(raw) {
    const m = String(raw || '').toUpperCase().match(/(?:ODA=)?([A-Z0-9]{6})\s*$/) || String(raw || '').toUpperCase().match(/ODA=([A-Z0-9]{6})/);
    if (!m) return setJErr('Oda kodu 6 harf ve rakamdan oluşur.');
    const code = m[1];
    try {
      const rs = await getDoc(roomRef(code));
      if (!rs.exists() || rs.data().state === 'closed') return setJErr('Bu kodla açık bir oda yok.');
      const mineS = await getDoc(plRef(code, me().uid));
      if (!mineS.exists()) {
        if (rs.data().state !== 'lobby') return setJErr('Bu odada oyun başladı. Bir sonrakine katıl.');
        const ps = await getDocs(collection(db, 'rooms', code, 'players'));
        if (ps.size >= MAX) return setJErr('Oda dolu (en fazla 10 kişi).');
        await setDoc(plRef(code, me().uid), { name: myName(), av: myAv(), score: 0, ok: 0, k: 0, done: false });
      }
      KS.closeSheet(); watch(code);
      if (!onLive()) KS.go('canli'); else refresh();
    } catch (e) { setJErr(errMsg(e)); }
  }
  function setJErr(t) {
    const el = document.getElementById('ljErr');
    if (el) { el.textContent = t; el.hidden = false; } else KS.toast(t);
  }

  async function leave() {
    if (!R) return;
    const { code, room } = R, uid = me() && me().uid;
    if (!room || !uid) { stop(); return refresh(); }
    const run = playing();
    stop(); refresh();
    try {
      if (run) await updateDoc(plRef(code, uid), { done: true }); // öbürleri beklemesin: yarıda bıraktı
      else if (room.state === 'lobby') await (room.host === uid ? updateDoc(roomRef(code), { state: 'closed' }) : deleteDoc(plRef(code, uid)));
    } catch (e) {}
  }
  // Sayfa değişti (fb.js): rakip aranırken ya da düello başlamadan çıkan kişi sıradan da çıkar, başlamış yarışa dönen oynamaya başlar.
  function moved() {
    if (onLive()) { if (R && R.room && R.room.state === 'play' && R.k < 0 && mine()) begin(); return; }
    if (M) { stopSearch(true); KS.toast('Rakip arama durdu'); }
    else if (R && R.room && R.room.mode === 'duel' && R.room.state === 'lobby') leave();
  }

  /* ---------- yarış sürerken çıkmak: önce üzgün Tilo sorar ---------- */
  const playing = () => !!(R && R.room && R.room.state === 'play' && R.k >= 0 && R.k < R.room.qs.length);
  const asking = () => document.querySelector('#sheet:not([hidden]) .qt9');
  let goTo = '';
  function askLeave(to) {
    if (!playing()) return;
    if (!KS.quitAsk) return leave();
    goTo = to || '';
    KS.quitAsk('Yarış sürüyor. Şimdi çıkarsan bu yarıştan XP alamazsın.', 'Oyuna devam et', 'Oyunu sonlandır', 'lvquit');
  }
  // Pencere açıkken yarış biterse sorulacak bir şey kalmaz.
  const askDone = () => { if (asking() && !playing()) KS.closeSheet(); };

  async function share() {
    const url = link(R.code), text = `TiloTalk yarışma odama katıl! Oda kodu: ${R.code}`;
    try { if (navigator.share) { await navigator.share({ title: 'TiloTalk yarışma odası', text, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(`${text}\n${url}`); KS.toast('Bağlantı kopyalandı'); }
    catch (e) { KS.toast('Oda kodu: ' + R.code); }
  }

  /* ---------- görünüm ---------- */
  const head = t => `<div class="row" style="margin:2px 0 12px;flex-wrap:nowrap"><button class="ib sm" data-act="${playing() ? 'lvleave' : R && R.room && R.room.mode === 'duel' ? 'lvback' : 'go'}" data-h="oyunlar/cevrimici" aria-label="${playing() ? 'Oyundan çık' : 'Geri'}">${KS.ic(playing() ? 'x' : 'back')}</button><h1 class="h1" style="margin:0">${t}</h1></div>`;
  const av = (a, s = 40) => `<span style="width:${s}px;height:${s}px;border-radius:50%;overflow:hidden;flex:none;display:inline-flex;align-items:center;justify-content:center;background:var(--line)">${KS.avImg(a)}</span>`;
  const row = (p, i, me1) => `<div class="sr2"${me1 ? ' style="background:var(--line)"' : ''}><b style="width:22px;text-align:center">${i + 1}</b>${av(p.av, 36)}<span class="tx"><b>${KS.esc(p.name)}${me1 ? ' (sen)' : ''}</b>${p.done ? `<small>${left(p) ? 'Ayrıldı' : 'Bitirdi'}</small>` : R.room.state === 'play' ? `<small>${p.k || 0}/${R.room.qs.length}</small>` : ''}</span><b style="color:var(--am)">${p.score || 0}</b></div>`;
  const place = p => 1 + R.players.filter(x => (x.score || 0) > (p.score || 0)).length;
  const board = (lim) => { const s = sorted(), uid = me().uid; let l = s.map(p => [p, place(p) - 1]); if (lim) { l = l.filter(([p, i]) => i < lim || p.id === uid); } return l.map(([p, i]) => row(p, i, p.id === uid)).join(''); };
  // Düelloda sıralama yerine iki kişilik skor çubuğu.
  function vs() {
    const m = mine() || { name: myName(), av: myAv(), score: R.score, k: R.k }, o = opp(), n = R.room.qs.length;
    const side = (p, right) => `<div style="display:flex;align-items:center;gap:9px;flex:1;min-width:0;${right ? 'flex-direction:row-reverse;text-align:right' : ''}">${av(p ? p.av : -1, 44)}<span style="min-width:0;line-height:1.25"><b style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${KS.esc(p ? p.name : '…')}</b><span style="display:flex;align-items:baseline;gap:6px;${right ? 'flex-direction:row-reverse' : ''}"><b style="font-size:calc(19px*var(--fz,1));color:var(--am)">${p ? p.score || 0 : 0}</b><small class="muted">${p ? (p.done ? (left(p) ? 'Ayrıldı' : 'Bitirdi') : (p.k || 0) + '/' + n) : ''}</small></span></span></div>`;
    return `<div class="sr2" style="gap:6px">${side(m, false)}<b class="muted" style="flex:none">VS</b>${side(o, true)}</div>`;
  }
  function paintBoard() { const el = document.getElementById('lsb'); if (el) el.innerHTML = R.room.mode === 'duel' ? vs() : board(3); }

  // Oyun, galibiyet ve kazanma oranı: iki yarış sayfasının üstünde.
  const stat = () => KS.onc ? KS.onc() : '';
  const joinRow = () => `<button class="card row onk" data-act="livejoin"><span class="ti t-ok">${KS.ic('link')}</span><span class="grow"><b>Oda kodun var mı?</b><small>Kodu ya da bağlantıyı gir, odaya katıl</small></span>${KS.ic('next')}</button>`;

  function renderDuel() {
    const { ic, esc } = KS;
    const hd = t => `<div class="row" style="margin:2px 0 12px;flex-wrap:nowrap"><button class="ib sm" data-act="${M ? 'dlcancel' : 'go'}" data-h="oyunlar/cevrimici" aria-label="Geri">${ic('back')}</button><h1 class="h1" style="margin:0">${t}</h1></div>`;
    if (!me()) return `${hd('Rakip bul')}${stat()}<div class="card onq" style="text-align:center">${KS.mas('cheer', '')}<h2 style="font-size:calc(21px*var(--fz,1));font-weight:900;margin-top:6px">Bire bir yarış</h2>
<p class="muted" style="margin:6px 0 14px">Seninle aynı seviyedeki biriyle eşleşmek için önce giriş yap.</p>
<div class="btns"><button class="btn pri wide" data-act="fbopen">${ic('user')}Giriş yap ya da hesap aç</button></div></div>`;
    if (M) {
      const sec = Math.floor((Date.now() - M.t0) / 1000);
      if (M.phase === 'found') return `${hd('Rakip bul')}<div class="card" style="text-align:center">${KS.mas('cheer', 'pop')}<h2 style="font-size:calc(21px*var(--fz,1));font-weight:900;margin-top:6px">Rakip bulundu!</h2>
<div style="display:flex;justify-content:center;align-items:center;gap:10px;margin:10px 0">${av(myAv(), 52)}<b class="muted">VS</b>${av(M.opp.av, 52)}</div><p style="font-weight:900;margin:0">${esc(M.opp.name)}</p><p class="muted">Sorular hazırlanıyor…</p></div>`;
      if (!M.tick) M.tick = setInterval(() => { const e = document.getElementById('dlsec'); if (!M) return; if (e) e.textContent = Math.floor((Date.now() - M.t0) / 1000); }, 1000);
      return `${hd('Rakip bul')}<div class="card" style="text-align:center">${KS.mas('think', 'bob')}<h2 style="font-size:calc(21px*var(--fz,1));font-weight:900;margin-top:6px">Rakip aranıyor…</h2>
<p class="muted" style="margin:6px 0 2px">${esc(M.level)} seviyesindeki oyuncular aranıyor · <span id="dlsec">${sec}</span> sn</p>
<p class="muted" style="font-size:calc(13.5px*var(--fz,1));margin:0 0 14px">Bu sayfada kal; biri bulunduğunda oyun kendiliğinden başlar.</p>
<div class="btns"><button class="btn soft wide" data-act="dlcancel">Aramayı bırak</button></div></div>`;
    }
    if (R && R.room && R.room.mode === 'duel') {
      const r = R.room;
      if (r.state === 'closed') return `${hd('Rakip bul')}<div class="card" style="text-align:center">${KS.mas('think', '')}<h2 style="font-size:calc(20px*var(--fz,1));font-weight:900">Rakip ayrıldı</h2><p class="muted" style="margin:6px 0 14px">Yeni bir rakip bulabilirsin.</p><div class="btns"><button class="btn pri wide" data-act="dlfind">${ic('bolt')}Yeni rakip bul</button></div></div>`;
      if (r.state === 'lobby') { const o = opp(); return `${hd('Rakip bul')}<div class="card" style="text-align:center">${KS.mas('cheer', 'pop')}<h2 style="font-size:calc(21px*var(--fz,1));font-weight:900;margin-top:6px">Rakip bulundu!</h2>
<div style="display:flex;justify-content:center;align-items:center;gap:10px;margin:10px 0">${av(myAv(), 52)}<b class="muted">VS</b>${av(o ? o.av : -1, 52)}</div><p style="font-weight:900;margin:0">${esc(o ? o.name : r.hostName || '')}</p><p class="muted">Oyun başlıyor…</p></div>`; }
    }
    if (R && R.room) return null; // oyun ve sonuç: ortak görünüm
    const cl = DL || KS.curLevel();
    return `${hd('Rakip bul')}${stat()}<div class="card onq" style="text-align:center">${KS.mas('cheer', '')}<h2 style="font-size:calc(21px*var(--fz,1));font-weight:900;margin-top:6px">Bire bir yarış</h2>
<p class="muted" style="margin:6px 0 4px">Çevrimiçi biriyle eşleş. Rakibin seninle aynı seviyede olur; ikiniz de aynı ${DN} şıklı soruyu çözersiniz: kelime, cümle ve dil bilgisi karışık. Her soru için ${DQT / 1000} saniyen var.</p>
<p class="muted" style="font-size:calc(13.5px*var(--fz,1));font-weight:800;margin:12px 0 8px">Seviye</p>
<div class="chips" style="justify-content:center;margin:0">${KS.L6.map(l => `<button class="chip" data-act="dllvl" data-v="${l}" aria-pressed="${l === cl}">${l}</button>`).join('')}</div>
<p class="muted" style="font-size:calc(13px*var(--fz,1));margin:8px 0 14px">${cl === KS.curLevel() ? 'Şu anki seviyen seçili.' : 'Sadece bu seviyeyi seçenlerle eşleşirsin.'}</p>
<div class="btns"><button class="btn pri wide" data-act="dlfind">${ic('bolt')}Rakip bul</button></div></div>`;
  }

  function render() {
    const { ic, esc } = KS;
    if (KS.CUR === 'duel') { const d = renderDuel(); if (d != null) return d; }
    if (!me()) return `${head('Yarışma odası')}${stat()}<div class="card onq" style="text-align:center">${KS.mas('cheer', '')}<h2 style="font-size:calc(21px*var(--fz,1));font-weight:900;margin-top:6px">Arkadaşlarınla yarış</h2>
<p class="muted" style="margin:6px 0 14px">Yarışmak için önce giriş yap. Hesabın yoksa birkaç saniyede açabilirsin.</p>
<div class="btns"><button class="btn pri wide" data-act="fbopen">${ic('user')}Giriş yap ya da hesap aç</button></div></div>${joinRow()}`;

    if (!R) {
      const cl = C.lvl || gLv(), chip = (act, v, on, txt) => `<button class="chip"${act === 'lvtopic' ? ' style="height:auto;min-height:34px;padding:6px 13px;white-space:normal;text-align:left"' : ''} data-act="${act}" data-v="${v}" aria-pressed="${on}">${txt}</button>`;
      const lab = t => `<p class="muted" style="font-size:calc(13.5px*var(--fz,1));font-weight:800;margin:12px 0 8px">${t}</p>`;
      const tps = C.mode === 'gramer' ? KS.GR().filter(t => t.lv === cl) : [];
      const mins = Math.round(C.n * QTS[C.mode] / 2 / 60000) || 1;
      return `${head('Yarışma odası')}${stat()}<div class="card onq" style="text-align:center">${KS.mas('cheer', '')}<h2 style="font-size:calc(21px*var(--fz,1));font-weight:900;margin-top:6px">Arkadaşlarınla yarış</h2>
<p class="muted" style="margin:6px 0 4px">Oda kur, bağlantıyı paylaş; 10 kişiye kadar aynı anda aynı soruları çözün. Doğru ve hızlı cevaplayan öne geçer.</p>
${lab('Oyun türü')}<div class="chips" style="justify-content:center;margin:0">${MODES.map(([k, n]) => chip('lvmode', k, k === C.mode, n)).join('')}</div>
${lab('Seviye')}<div class="chips" style="justify-content:center;margin:0">${KS.L6.map(l => chip('lvlvl', l, l === cl, l)).join('')}</div>
${C.mode === 'gramer' ? `${lab('Dil bilgisi konusu')}<div class="chips" style="justify-content:center;margin:0;padding:2px 0 6px;flex-wrap:wrap;max-height:260px;overflow-y:auto">${chip('lvtopic', '', !C.topic, 'Karışık')}${tps.map(t => chip('lvtopic', t.id, t.id === C.topic, esc(plainT(t.t)))).join('')}</div>
${tps.length ? '' : '<p class="muted" style="font-size:calc(13px*var(--fz,1));margin:6px 0 0">Bu seviyede dil bilgisi konusu yok; başka bir seviye seç.</p>'}
${C.topic ? '<p class="muted" style="font-size:calc(13px*var(--fz,1));margin:6px 0 0">Önce seçtiğin konunun soruları gelir, sonra aynı seviyedeki diğer konulardan devam eder.</p>' : ''}` : ''}
${lab('Soru sayısı')}<div class="chips" style="justify-content:center;margin:0">${NS.map(n => chip('lvn', n, n === C.n, n + ' soru')).join('')}</div>
<p class="muted" style="font-size:calc(13px*var(--fz,1));margin:8px 0 14px">Soru başına ${QTS[C.mode] / 1000} saniye · yaklaşık ${mins}–${mins * 2} dakika</p>
<div class="btns"><button class="btn pri wide" data-act="livenew" ${C.mode === 'gramer' && !tps.length ? 'disabled' : ''}>${ic('trophy')}Oda kur</button></div></div>${joinRow()}`;
    }

    const r = R.room;
    if (!r) return `${head('Yarışma odası')}<div class="card" style="text-align:center"><p class="muted">Oda yükleniyor…</p></div>`;
    if (r.state === 'closed') return `${head('Yarışma odası')}<div class="card" style="text-align:center">${KS.mas('think', '')}<h2 style="font-size:calc(20px*var(--fz,1));font-weight:900">Oda kapatıldı</h2><p class="muted" style="margin:6px 0 14px">Odayı kuran kişi odadan çıktı.</p><div class="btns"><button class="btn pri wide" data-act="lvreset">Tamam</button></div></div>`;

    const host = r.host === me().uid, n = r.qs.length;
    if (r.state === 'lobby') {
      return `${head('Yarışma odası')}<div class="card" style="text-align:center">
<p class="muted" style="margin:0">Oda kodu · ${esc((MODES.find(m => m[0] === r.mode) || MODES[0])[1])} · ${esc(r.level)} · ${n} soru</p>${r.topic ? `<p class="muted" style="margin:2px 0 0;font-size:calc(13.5px*var(--fz,1))">${esc(r.topic)}</p>` : ''}
<p style="font-size:calc(40px*var(--fz,1));font-weight:900;letter-spacing:6px;margin:4px 0 12px">${esc(R.code)}</p>
<div class="btns"><button class="btn wide" data-act="lvshare">${ic('link')}Bağlantıyı paylaş</button></div></div>
<h3 class="h2">Odadakiler (${R.players.length}/${MAX})</h3><div class="grp">${board()}</div>
<div class="btns" style="margin-top:14px">${host ? `<button class="btn pri wide" data-act="lvstart">${ic('bolt')}Oyunu başlat</button>` : `<p class="muted" style="text-align:center;width:100%">Oyunu ${esc(r.hostName || 'odayı kuran kişi')} başlatacak.</p>`}
<button class="btn soft wide" data-act="lvleave">${host ? 'Odayı kapat' : 'Odadan çık'}</button></div>
${host && R.players.length < 2 ? '<p class="muted" style="font-size:calc(13.5px*var(--fz,1));text-align:center;margin-top:8px">Arkadaşların katılınca burada görünür. İstersen tek başına da başlatabilirsin, ama XP için en az iki kişi gerekir.</p>' : ''}`;
    }

    // oyun
    if (R.k >= 0 && R.k < n && R.q) {
      const qd = r.qs[R.k], q = R.q;
      const left = Math.max(0, QT() - (Date.now() - q.t0));
      const opts = qd.o.map((x, j) => {
        const cls = q.done ? (j === qd.a ? 'right' : j === q.pick ? 'wrong' : 'dim') : '';
        return `<button class="opt ${cls}" data-act="lvans" data-j="${j}" ${q.done ? 'disabled' : ''}><span class="k">${LTR[j]}</span><span>${esc(x)}</span></button>`;
      }).join('');
      const big = qd.p.length < 28;
      return `${head(`Soru ${R.k + 1}/${n}`)}
<div style="height:8px;border-radius:8px;background:var(--line);overflow:hidden;margin:-4px 0 10px"><div id="lbar" style="height:100%;width:${q.done ? 0 : left / QT() * 100}%;background:var(--am);transition:width .2s linear"></div></div>
<div class="qz k-mc"><div class="qp"><p class="q-sent" style="${big ? 'font-size:calc(30px*var(--fz,1));' : ''}font-weight:900">${esc(qd.p)}</p><p class="q-sub">${esc(qd.s)} · <span id="ltm">${Math.ceil(left / 1000)}</span> sn</p></div><div class="opts">${opts}</div></div>
${q.done ? `<p style="text-align:center;font-weight:900;margin:10px 0;color:${q.ok ? 'var(--ok)' : 'var(--no)'}">${q.ok ? `Doğru! +${q.gain}` : q.pick < 0 ? 'Süre doldu' : 'Yanlış'}</p>` : ''}
<div class="grp" id="lsb" style="margin-top:12px">${r.mode === 'duel' ? vs() : board(3)}</div>`;
    }

    // sonuç (biten odaya yeniden girilirse sayılar oyuncunun kaydından gelir)
    { const m0 = mine(); if (m0 && R.score < (m0.score || 0)) { R.score = m0.score; R.ok = m0.ok || 0; } }
    if (r.mode === 'duel') {
      const x = settle(R), res = !x.fin ? 'Bitirdin! Rakibin bekleniyor…' : x.gone ? (x.won ? 'Rakibin ayrıldı, kazandın!' : 'Rakibin oyunu bitirmedi') : x.won ? 'Kazandın!' : x.lost ? 'Kaybettin' : 'Berabere';
      return `${head('Sonuç')}<div class="res" style="text-align:center">${KS.mas(x.won ? 'trophy' : x.lost ? 'think' : 'cheer', 'pop')}
<h2>${res}</h2>
<div class="kp"><div><b>${R.ok}</b><span>doğru</span></div><div><b>${n - R.ok}</b><span>hata</span></div><div><b style="color:var(--am)">${R.score}</b><span>skor</span></div></div>
</div>
${xpCard()}
<div class="grp" style="margin-top:12px">${vs()}</div>
<div class="btns gbt"><button class="btn pri wide" data-act="dlfind">${ic('bolt')}Yeni rakip bul</button><div class="gb2"><button class="btn gbh" data-act="lvhome">${ic('home')}Ana sayfa</button><button class="btn gbk" data-act="lvback">${ic('dice')}Oyunlar</button></div></div>`;
    }
    const s = sorted(), all = settle(R).fin;
    const mp = s.find(p => p.id === me().uid), rank = mp ? place(mp) : s.length, tie = mp && s.some(p => p !== mp && (p.score || 0) === (mp.score || 0));
    const pose = all && rank === 1 && s.length > 1 ? 'trophy' : 'cheer';
    return `${head('Sonuçlar')}<div class="res" style="text-align:center">${KS.mas(pose, 'pop')}
<h2>${all ? (s.length > 1 ? (rank === 1 ? (tie ? 'Birinciliği paylaştın!' : 'Birinci oldun!') : `${rank}. oldun`) : 'Oyun bitti') : 'Bitirdin! Diğerleri bekleniyor…'}</h2>
<div class="kp"><div><b>${R.ok}</b><span>doğru</span></div><div><b>${n - R.ok}</b><span>hata</span></div><div><b style="color:var(--am)">${R.score}</b><span>skor</span></div></div>
</div>
${xpCard()}
<h3 class="h2">Sıralama</h3><div class="grp">${board()}</div>
<div class="btns gbt"><button class="btn pri wide" data-act="lvreset">${ic('repeat')}Yeni oda</button><div class="gb2"><button class="btn gbh" data-act="lvhome">${ic('home')}Ana sayfa</button><button class="btn gbk" data-act="lvback">${ic('dice')}Oyunlar</button></div></div>`;
  }

  function joinSheet() {
    const { ic } = KS;
    KS.sheet(`<button class="ib sm sh-x" data-act="closesheet" aria-label="Kapat">${ic('x')}</button>
<h2 style="font-size:calc(22px*var(--fz,1));font-weight:900;margin:4px 0 6px">Odaya katıl</h2>
<p class="muted" style="margin:0 0 14px">Arkadaşının gönderdiği 6 haneli kodu ya da bağlantıyı yapıştır.</p>
<form onsubmit="return false" style="display:grid;gap:10px">
<input id="ljCode" class="search" style="padding-left:16px;background-image:none;text-transform:uppercase;letter-spacing:2px" autocomplete="off" autocapitalize="characters" placeholder="Örn. K7MQ2B" aria-label="Oda kodu">
<p id="ljErr" role="alert" hidden style="color:var(--no);font-weight:700;font-size:calc(14px*var(--fz,1));margin:0"></p>
<button class="btn pri wide" data-act="lvjoin">Katıl</button></form>`);
    setTimeout(() => { const f = document.getElementById('ljCode'); if (f) f.focus(); }, 60);
  }

  const act = {
    livenew: () => create(),
    livejoin: () => { if (noPro('canli')) return; if (!me()) return openLogin(); joinSheet(); },
    lvjoin: () => join((document.getElementById('ljCode') || {}).value || ''),
    lvlvl: b => { C.lvl = b.dataset.v; C.topic = ''; refresh(); },
    lvmode: b => { C.mode = b.dataset.v; C.topic = ''; refresh(); },
    lvtopic: b => { C.topic = b.dataset.v; refresh(); },
    lvn: b => { C.n = +b.dataset.v; refresh(); },
    lvshare: () => share(),
    lvstart: async () => {
      if (!R || !R.room || R.room.host !== me().uid) return;
      try { await updateDoc(roomRef(R.code), { state: 'play', startAt: serverTimestamp() }); } catch (e) { KS.toast(errMsg(e)); }
    },
    lvans: b => answer(+b.dataset.j),
    lvleave: async () => { if (playing()) askLeave(); else await leave(); },
    lvquit: async () => { const to = goTo; KS.closeSheet(); const p = leave(); if (to) KS.go(to); await p; },
    lvreset: () => { stop(); refresh(); },
    lvback: () => { stop(); KS.go('oyunlar/cevrimici'); },
    lvhome: () => { stop(); KS.go('home'); },
    dlfind: () => { if (noPro('duel')) return; stop(); search(); },
    dlcancel: () => { stopSearch(); KS.go('oyunlar/cevrimici'); },
    dllvl: b => { DL = b.dataset.v; refresh(); }
  };

  // Bağlantıyla gelindiyse: giriş ve ilk açılış bitince odaya katıl.
  function pending() {
    const c = sessionStorage.getItem('tt_oda');
    if (!c || !KS.S || !KS.S.onb || !KS.izin) return;
    if (closed('canli') || KS.onOn && !KS.onOn()) { sessionStorage.removeItem('tt_oda'); return; } // sayfa zaten Pro bilgisini gösteriyor
    if (!me()) { if (!pending.asked) { pending.asked = 1; KS.toast('Odaya katılmak için önce giriş yap'); openLogin(); } return; }
    sessionStorage.removeItem('tt_oda');
    join(c);
  }

  function onUser(u) { if (!u) stop(true); else sweep(); pending(); }

  return { render, act, onUser, pending, playing, askLeave, moved, sweep };
}
