// TiloTalk yarışma odası (Firestore ile canlı, 10 kişiye kadar) ve bire bir eşleşme (düello).
// Veri: rooms/{KOD} (kuran, tür, sorular, durum) ve rooms/{KOD}/players/{uid} (ad, avatar, puan).
// Grup: arkadaşların kodla bir kez girdiği kalıcı lobi (mode 'grup'). Lobide soru yoktur; topic alanında lobinin tohumu, oyuncunun score alanında
// en son katıldığı oyunun sırası durur. Her oyun ayrı bir odadır (mode 'g:alıştırma'); kodu tohum ve sıradan hesaplanır, bu yüzden lobidekiler
// yeni oyunu kod yazmadan bulur ve lobideki herkes oyun başlatabilir. Grup oyununda kimse öbürlerinden önce ilerlemez:
// soru (10 sn, herkes işaretleyince ya da süre dolunca biter), doğru cevap, sıralama, sonraki soru.
// Düello: queue/{seviye} o seviyede bekleyen tek kişiyi tutar. "Rakip bul"a basan, bekleyen biri varsa
// onu kuyruktan atomik olarak alır (transaction) ve bekleyenin seçtiği kodla odayı kurar; yoksa kendisi bekler.
import {
  doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, onSnapshot, serverTimestamp, runTransaction
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';
import { createSoru, KONULU } from './grup-soru.js';

const NS = [10, 20, 30]; // seçilebilen soru sayıları
const MAX = 10;        // odadaki en fazla kişi
const NEXT = 1300;     // cevaptan sonra bekleme (ms)
const CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const LTR = ['A', 'B', 'C', 'D'];
const DN = 10;          // düello soru sayısı
const DQT = 10000;      // düello soru süresi (ms)
const GQT = 10000;      // grup oyununda soru süresi (ms)
const GRACE = 2500;     // süre dolunca öbürlerinin cevabı en çok bu kadar beklenir (ms)
const SHOW = 2300;      // doğru cevabın göründüğü süre (ms)
const RANK = 5000;      // sıralama ekranının süresi (ms)
const DAY = 864e5;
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
  const C = { g: 'anlamsec', lvl: null, gr: false, topic: '*', n: 10 }; // grup oyunu kurarken seçilenler; gr: dil bilgisi konusuyla
  let L = null;        // içinde olduğum grup (lobi)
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
  const myAv = () => KS.avNet(); // karakter ve çerçeve tek sayıda
  const link = c => `${location.origin}${location.pathname}?oda=${c}`;
  const soru = createSoru({ KS, phrases: () => loadPH().then(d => d.p), grammar: loadGM });
  const grp = (r = R) => !!(r && r.room && String(r.room.mode).startsWith('g:'));
  const gName = m => { const g = KS.GAMES.find(x => x.id === String(m).slice(2)); return g ? g.n : 'Oyun'; };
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
    if (all) dropL();
    R = null;
  }

  // Katıldığım yarışlar: bir gün sonra (hesap silinirken hemen) kaydım ve kurduğum oda sunucudan silinir.
  const OLD = 'tt_odalar';
  const rooms = () => { try { return JSON.parse(localStorage.getItem(OLD)) || []; } catch (e) { return []; } };
  const keep = l => { try { localStorage.setItem(OLD, JSON.stringify(l.slice(-200))); } catch (e) {} };
  async function sweep(all) {
    const u = me() && me().uid;
    if (!u) return;
    if (all) { dropL(); saveG(null); }
    for (const [code, id, t] of rooms()) {
      if (id !== u || (!all && Date.now() - t < 864e5)) continue;
      try {
        await deleteDoc(plRef(code, u));
        await deleteDoc(roomRef(code)).catch(e => { if (e.code !== 'permission-denied') throw e; }); // odayı başkası kurduysa kural izin vermez
      } catch (e) { if (e.code !== 'permission-denied') continue; }
      keep(rooms().filter(x => x[0] !== code || x[1] !== id));
    }
  }

  const touch = code => keep([...rooms().filter(x => x[0] !== code), [code, me().uid, Date.now()]]);
  function watch(code) {
    stop();
    touch(code);
    R = { code, room: null, players: [], un: [], k: -1, q: null, score: 0, ok: 0, awarded: false };
    const cur = R;
    const shut = () => { clearInterval(tick); clearTimeout(nextT); if (cur.grp) { askDone(); stop(); KS.toast('Oyun kapandı'); return refresh(); } cur.room = { state: 'closed' }; askDone(); refresh(); };
    cur.un.push(onSnapshot(roomRef(code), s => {
      if (R !== cur) return;
      if (!s.exists()) return shut();
      const prev = cur.room && cur.room.state, d = s.data();
      // Yarış başladıktan sonra kuran kişi çıksa da kalanlar bitirir (eski sürümler odayı kapatır).
      if (d.state === 'closed' && cur.k >= 0) { d.state = 'play'; cur.hostGone = true; }
      cur.room = d; cur.grp = grp(cur);
      if (d.state === 'closed' && cur.grp) return shut();
      gather(cur);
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
      if (cur.grp && cur.room.state === 'play' && cur.k >= 0 && cur.k < cur.room.qs.length) return gCheck();
      if (cur.room && cur.room.mode === 'duel' && cur.room.state === 'lobby' && cur.room.host === me().uid && cur.players.length >= 2 && !cur.starting) {
        cur.starting = true;
        updateDoc(roomRef(code), { state: 'play', startAt: serverTimestamp() }).catch(() => { cur.starting = false; });
      }
      if (cur.room && cur.room.state === 'play' && cur.k >= 0 && cur.k < cur.room.qs.length) return; refresh();
    }));
  }

  // Herkes bitirince odayı kuran oyunu kapatır.
  function hostFinish() {
    const r = R && R.room;
    if (!r || r.state !== 'play' || r.host !== me().uid || !R.players.length || grp() && R.k < r.qs.length) return;
    if (R.players.every(p => p.done)) updateDoc(roomRef(R.code), { state: 'done' }).catch(() => {});
  }

  const IMM = ['ders', 'tekrar', 'oyun', 'onb', 'arama'];
  function begin() {
    if (!onLive()) { // yarış, oyuncu başka sayfadayken başladı: ders ya da oyun ortasında değilse sayfaya götürülür
      if (!R.told) { R.told = true; if (IMM.includes(KS.CUR)) KS.news('Yarış başladı!', 'Alıştırmalar > Çevrim içi’nden gir', 'run', 'yaris'); else KS.toast('Yarış başladı!'); if (!IMM.includes(KS.CUR)) KS.go(R.room.mode === 'duel' ? 'duel' : 'canli'); }
      return;
    }
    const m = mine();
    if (!m && grp()) return; // kaydım henüz gelmedi
    R.k = m ? Math.min(m.k || 0, R.room.qs.length) : 0;
    R.score = m ? m.score || 0 : 0; R.ok = m ? m.ok || 0 : 0;
    if (R.k >= R.room.qs.length) return refresh();
    if (grp()) return gShow();
    showQ();
  }

  function showQ() {
    clearInterval(tick);
    if (!R.k) top0();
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
    if (grp()) return gAnswer(j);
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
        refresh(); nextGame();
      } else showQ();
    }, NEXT);
  }

  // Çevrimiçi oyunun XP’si öbür oyunlar gibi level ve lige eklenir. Yarışın XP’si oyun bitince, sonucun XP’si herkes bitirince gelir.
  function award() {
    if (R.awarded) return; R.awarded = true;
    R.xr = null; R.solo = R.players.length < 2;
    if (!R.solo) try { R.xr = KS.onl.fin(R.score, R.room && R.room.mode === 'duel'); } catch (e) {}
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
    try { if (o.won) { KS.stat(r.room && r.room.mode === 'duel' ? 'dw' : 'rw'); KS.stat('win'); } g = KS.onl.bonus(r.xr, o.n, o.t); } catch (e) {}
    if (late === r) { unsub(r); late = null; KS.news('Yarış bitti', o.n ? o.t + (g ? ` · +${g} XP` : '') : 'Bu kez geçemedin', o.won ? 'trophy' : 'wave', 'yaris'); }
    return o;
  }
  const xpCard = () => { try { return R.solo || R.xr ? KS.onl.html(R.xr) : ''; } catch (e) { return ''; } };

  // Oda ya da rakip bulma TiloTalk Pro'daysa ve kullanıcı Pro değilse planları gösterir (hangisinin Pro olduğunu uygulamanın sahibi seçer).
  const closed = k => KS.need ? KS.need(k) : KS.pro === false;
  const noPro = k => closed(k) && (KS.proAsk(k), true);

  /* ---------- grup: kodla bir kez girilen kalıcı lobi ---------- */
  const GK = 'tt_grup';
  const savedG = () => { try { const g = JSON.parse(localStorage.getItem(GK)); return g && me() && g.u === me().uid && /^[A-Z0-9]{6}$/.test(g.c) ? g : null; } catch (e) { return null; } };
  const saveG = c => { try { c ? localStorage.setItem(GK, JSON.stringify({ c, u: me().uid, t: Date.now() })) : localStorage.removeItem(GK); } catch (e) {} };
  let swept = Promise.resolve(), entering = null, reErr = false;
  const newP = () => ({ name: myName(), av: myAv(), score: 0, ok: 0, k: 0, done: false });
  // Oyunun kodu lobinin tohumundan ve oyunun sırasından çıkar: lobidekiler kod yazmadan aynı odayı bulur.
  function codeOf(seed, g) {
    let h = 2166136261;
    for (const c of `${seed}|${g}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return Array.from({ length: 6 }, () => { h = Math.imul(h ^ h >>> 15, 2246822507) + 0x9e3779b9 | 0; h ^= h >>> 13; return CH[(h >>> 0) % CH.length]; }).join('');
  }
  const top0 = () => { try { scrollTo(0, 0); const v = document.getElementById('view'); for (let e = v; e; e = e.parentElement) if (e.scrollTop) e.scrollTop = 0; } catch (e) {} };

  function dropRun() { if (L && L.run) { L.run.un.forEach(u => u()); clearTimeout(L.run.to); L.run = null; } }
  function dropL() {
    if (!L) return;
    dropRun(); L.un.forEach(u => { try { u(); } catch (e) {} }); if (L.nx) L.nx(); clearTimeout(L.heal);
    L = null;
  }

  async function create() {
    if (noPro('canli')) return;
    if (!me()) return openLogin();
    if (busy) return;
    busy = true; KS.toast('Oda kuruluyor…');
    try {
      let code = '';
      for (let t = 0; t < 6; t++) { code = newCode(); if (!(await getDoc(roomRef(code))).exists()) break; }
      await enter(code, true);
    } catch (e) { KS.toast(errMsg(e)); } finally { busy = false; }
  }
  async function join(raw) {
    if (noPro('canli')) return;
    if (!me()) { sessionStorage.setItem('tt_oda', raw); return openLogin(); }
    if (busy) return;
    const m = String(raw || '').toUpperCase().match(/(?:ODA=)?([A-Z0-9]{6})\s*$/) || String(raw || '').toUpperCase().match(/ODA=([A-Z0-9]{6})/);
    if (!m) return setJErr('Oda kodu 6 harf ve rakamdan oluşur.');
    busy = true;
    const b = document.querySelector('[data-act="lvjoin"]'); if (b) b.disabled = true;
    try {
      const old = L && L.code !== m[1] ? L.code : '', err = await enter(m[1], false);
      if (err) return setJErr(err);
      if (old) quitDoc(old);
      KS.closeSheet();
      if (KS.CUR !== 'canli') KS.go('canli'); else refresh();
    } catch (e) { setJErr(errMsg(e)); } finally { busy = false; if (b) b.disabled = false; }
  }
  // Bu telefonun hatırladığı gruba kod sormadan döner. Lobi bu arada silindiyse aynı kodla yeniden kurulur.
  function restore(again) {
    const g = savedG();
    if (!g || L || entering || busy || closed('canli') || reErr && !again) return entering;
    reErr = false;
    entering = swept.catch(() => {}).then(() => enter(g.c, true)).then(e => { if (e) { saveG(null); KS.toast(e); } }, () => { reErr = true; }).then(() => { entering = null; refresh(); });
    if (again) refresh();
    return entering;
  }

  // make: lobi yoksa bu kodla kurulur. Sorun olursa kullanıcıya gösterilecek cümleyi döndürür.
  async function enter(code, make) {
    const u = me().uid;
    let s = await getDoc(roomRef(code));
    if (!s.exists()) {
      if (!make) return 'Bu kodla açık bir oda yok.';
      try {
        await setDoc(roomRef(code), { host: u, hostName: myName(), mode: 'grup', level: gLv(), topic: newCode() + newCode(), n: 30, qt: GQT, qs: Array(30).fill(0), state: 'lobby', createdAt: serverTimestamp() });
      } catch (e) { if (e.code !== 'permission-denied') throw e; } // aynı anda bir başkası kurdu
      s = await getDoc(roomRef(code));
    }
    if (!s.exists() || s.data().mode !== 'grup') return 'Bu kodla açık bir oda yok.';
    const mp = await getDoc(plRef(code, u));
    if (mp.exists()) await reface(code, mp.data());
    else {
      if ((await getDocs(collection(db, 'rooms', code, 'players'))).size >= MAX) return 'Oda dolu (en fazla 10 kişi).';
      await setDoc(plRef(code, u), newP());
    }
    if (!me() || me().uid !== u) return '';
    listen(code); refresh();
    return '';
  }

  // Karakter ya da çerçeve değiştiyse lobideki kayıt yenilenir. Kurallar yalnız yeni kayıtta resim kabul eder, bu yüzden silinip yazılır; oyun sırası korunur.
  let facing = false;
  async function reface(code, p) {
    if (facing || !p || p.av === myAv()) return;
    facing = true;
    const ref = plRef(code, me().uid), g = p.score || 0;
    try { await Promise.all([deleteDoc(ref), setDoc(ref, newP()), ...(g ? [updateDoc(ref, { score: g })] : [])]); } catch (e) {} finally { facing = false; }
  }

  function listen(code) {
    dropL(); touch(code); saveG(code);
    const cur = L = { code, seed: '', g: -1, players: [], un: [], nx: null, run: null, heal: 0 };
    cur.un.push(onSnapshot(roomRef(code), s => {
      if (L !== cur) return;
      if (!s.exists()) { // kuran kişinin eski kaydı silindi: içeridekiler lobiyi aynı kodla sürdürür
        clearTimeout(cur.heal);
        cur.heal = setTimeout(() => { if (L === cur) enter(code, true).catch(() => { reErr = true; dropL(); refresh(); }); }, 300 + Math.random() * 1200);
        return;
      }
      const d = s.data();
      if (d.topic !== cur.seed) { cur.seed = d.topic; if (cur.g >= 0) nextGame(); }
      begin1();
    }, () => { if (L === cur) { dropL(); reErr = true; refresh(); } }));
    cur.un.push(onSnapshot(collection(db, 'rooms', code, 'players'), { includeMetadataChanges: true }, s => {
      if (L !== cur) return;
      cur.players = s.docs.map(d => ({ id: d.id, ...d.data() }));
      if (!s.metadata.fromCache) cur.ready = true;
      begin1();
      if (!R && KS.CUR === 'canli') paintLobby();
    }, () => {}));
    // İlk iki kayıt da gelince en son oyundan başlanır: sürüyorsa görülür, bittiyse geçilir.
    function begin1() { if (cur.g < 0 && cur.seed && cur.ready) { cur.g = Math.max(0, topG() - 1); nextGame(); } }
  }
  const topG = () => Math.max(0, ...L.players.map(p => p.score || 0));

  // Lobinin sıradaki oyununu bekler.
  function nextGame() {
    if (!L || L.g < 0) return;
    const cur = L, g = cur.g + 1, code = codeOf(cur.seed, g);
    if (cur.nx) cur.nx();
    cur.nx = onSnapshot(roomRef(code), { includeMetadataChanges: true }, s => {
      if (L !== cur || cur.g !== g - 1 || s.metadata.hasPendingWrites || s.metadata.fromCache) return;
      if (!s.exists()) { if (topG() >= g) { cur.g = g; nextGame(); } return; }
      if (playing()) return; // bitince yeniden bakılır
      gameAt(g, code, s.data());
    }, () => {});
  }
  async function gameAt(g, code, d) {
    const cur = L, u = me().uid, age = d.createdAt && d.createdAt.toMillis ? Date.now() - d.createdAt.toMillis() : 0;
    cur.g = g; nextGame();
    if (d.state === 'done' || d.state === 'closed' || d.state === 'lobby' && age > 60000) return;
    const busyNow = document.hidden || IMM.includes(KS.CUR) || !!M || !!(R && !grp() && R.room && R.room.state === 'lobby');
    try {
      const m = await getDoc(plRef(code, u));
      if (L !== cur || cur.g !== g) return;
      if (m.exists() ? m.data().done : d.state !== 'lobby' || busyNow) {
        if (!m.exists() && busyNow) KS.news('Grubunda yeni oyun başladı', 'Alıştırmalar > Çevrim içi’nden katıl', 'run', 'grupoyun');
        return setRun(code, d);
      }
      if (!m.exists()) await setDoc(plRef(code, u), newP());
    } catch (e) { if (L === cur) setRun(code, d); return; }
    if (L !== cur || cur.g !== g) return;
    updateDoc(plRef(cur.code, u), { score: g }).catch(() => {});
    touch(cur.code); saveG(cur.code); dropRun();
    KS.closeSheet(); watch(code);
    const r0 = R;
    setTimeout(() => { if (R === r0 && (!R.room || R.room.state === 'lobby')) { stop(); KS.toast('Oyun başlatılamadı. Tekrar dene.'); refresh(); } }, 25000);
    if (KS.CUR !== 'canli') KS.go('canli'); else refresh();
    top0();
  }
  // Benim oynamadığım oyun sürerken lobi bekler.
  function setRun(code, d) {
    dropRun();
    const cur = L, r = cur.run = { d, un: [], to: 0 }, end = () => { if (L === cur && cur.run === r) { dropRun(); refresh(); } };
    r.to = setTimeout(end, d.qs.length * (GQT + GRACE + SHOW + RANK) + 15000);
    r.un.push(onSnapshot(roomRef(code), s => { if (!s.exists() || s.data().state === 'done' || s.data().state === 'closed') end(); }, end));
    r.un.push(onSnapshot(collection(db, 'rooms', code, 'players'), { includeMetadataChanges: true }, s => { if (!s.metadata.fromCache && s.docs.every(p => p.data().done)) setTimeout(end, SHOW + RANK + 700); }, end)); // oynayanlar son sıralamayı bitirsin
    refresh();
  }

  async function startGame() {
    if (!L || L.g < 0 || busy || L.run) return;
    const cur = L, c = { g: C.g, lv: C.lvl || gLv(), topic: C.gr ? C.topic : '', n: C.n }, b = document.querySelector('[data-act="lvstart"]');
    busy = true; if (b) b.disabled = true;
    try {
      let qs = [];
      try { qs = await soru.build(c.g, c.lv, c.topic, c.n); } catch (e) {}
      if (qs.length < 4) return KS.toast('Bu seçimle yeterli soru yok. Başka bir alıştırma ya da konu seç.');
      if (L !== cur) return;
      const t = c.topic && c.topic !== '*' ? KS.GR().find(x => x.id === c.topic) : null;
      await setDoc(roomRef(codeOf(cur.seed, cur.g + 1)), { host: me().uid, hostName: myName(), mode: 'g:' + c.g, level: t ? t.lv : c.lv, topic: t ? plainT(t.t) : c.topic ? 'Karışık konular' : '', n: qs.length, qt: GQT, qs, state: 'lobby', createdAt: serverTimestamp() });
    } catch (e) { if (e.code !== 'permission-denied') KS.toast(errMsg(e)); } // izin yoksa bir başkası aynı anda başlattı: onun oyununa girilir
    finally { busy = false; if (b) b.disabled = false; }
  }
  // Oyunu başlatan telefon, lobidekiler gelince (en çok 6 saniye) oyunu açar.
  function gather(cur) {
    if (!cur.grp || cur.gat || cur.room.host !== me().uid || cur.room.state !== 'lobby') return;
    const t0 = Date.now();
    cur.gat = setInterval(() => {
      if (R !== cur || cur.room.state !== 'lobby') return clearInterval(cur.gat);
      const all = L && L.players.every(p => cur.players.some(x => x.id === p.id)), ms = Date.now() - t0;
      if (!mine() || ms < 3000 || !all && ms < 6500 || cur.starting) return;
      cur.starting = true;
      updateDoc(roomRef(cur.code), { state: 'play', startAt: serverTimestamp() }).catch(() => { cur.starting = false; });
    }, 300);
    cur.un.push(() => clearInterval(cur.gat));
  }

  async function quitDoc(code) {
    const u = me().uid;
    try {
      const last = (await getDocs(collection(db, 'rooms', code, 'players'))).docs.every(d => d.id === u);
      await deleteDoc(plRef(code, u));
      if (last) await deleteDoc(roomRef(code)).catch(() => {});
    } catch (e) {}
  }
  async function leaveGroup() {
    if (!L) { saveG(null); reErr = false; return refresh(); }
    const code = L.code;
    dropL(); saveG(null); stop(); refresh(); top0();
    await quitDoc(code);
  }

  /* ---------- grup oyunu: soru, doğru cevap, sıralama ---------- */
  const inGame = () => R.players.filter(p => !left(p));
  const allIn = () => { const l = inGame(); return l.length > 0 && l.every(p => (p.k || 0) > R.k); };

  function gShow() {
    clearInterval(tick); clearTimeout(nextT);
    if (!R.ord) R.ord = R.players.slice().sort((a, b) => (b.score || 0) - (a.score || 0) || a.name.localeCompare(b.name)).map(p => p.id);
    if (!R.h) { R.h = {}; R.players.forEach(p => { R.h[p.id] = { ok: p.ok || 0, score: p.score || 0, st: 0 }; }); }
    R.ph = 'q'; R.rk = null;
    R.q = { t0: Date.now(), pick: null, done: false };
    refresh(); top0();
    const cur = R, q = R.q;
    setTimeout(() => { if (R === cur && R.q === q && !q.done && !asking()) gSay(false); }, 250);
    tick = setInterval(() => {
      if (R !== cur || R.q !== q) return;
      const ms = Date.now() - q.t0, lf = Math.max(0, GQT - ms), t = document.getElementById('ltm'), b = document.getElementById('lbar');
      if (t) t.textContent = Math.ceil(lf / 1000);
      if (b) b.style.width = (lf / GQT * 100) + '%';
      if (!lf && !q.done) gAnswer(-1);
      if (q.done && (allIn() || ms > GQT + GRACE)) gReveal();
    }, 100);
  }
  function gSay(touchd) {
    const q = R && R.room && R.room.qs && R.room.qs[R.k];
    if (!q || !(touchd || q.l || KS.S.set.auto)) return;
    try { if (q.w >= 0) KS.speakW(q.w); else if (q.v && (q.l || touchd)) KS.speak(q.v); } catch (e) {}
  }
  function gAnswer(j) {
    const qd = R.room.qs[R.k], q = R.q;
    q.done = true; q.pick = j; q.ok = j === qd.a;
    q.gain = q.ok ? 100 + Math.round(50 * Math.max(0, GQT - (Date.now() - q.t0)) / GQT) : 0;
    R.score += q.gain; if (q.ok) R.ok++;
    if (j >= 0) try { KS.sfx('tap'); } catch (e) {}
    const k = R.k + 1;
    updateDoc(plRef(R.code, me().uid), { score: R.score, ok: R.ok, k, done: k >= R.room.qs.length }).catch(() => {});
    if (R.ph === 'q') refresh();
  }
  // Öbürlerinin kaydı değişti: kaç kişinin işaretlediği yazılır; uyuyup geride kalan telefon öbürlerinin sorusuna atlar.
  function gCheck() {
    const e = document.getElementById('lcnt'); if (e) e.textContent = cntT();
    if (R.ph !== 'q') return;
    const mx = Math.max(0, ...R.players.filter(p => p.id !== me().uid && !left(p)).map(p => p.k || 0));
    if (mx > R.k + 1) { R.k = mx - 1; return gShow(); }
    if (R.q.done && allIn()) gReveal();
  }
  const cntT = () => { const l = inGame(); return `${l.filter(p => (p.k || 0) > R.k).length}/${l.length} kişi işaretledi`; };

  function gReveal() {
    if (R.ph !== 'q') return;
    clearInterval(tick);
    R.ph = 'a';
    try { KS.sfx(R.q.ok ? 'ok' : 'no'); if (!R.q.ok) KS.buzz(30); } catch (e) {}
    refresh();
    const cur = R;
    nextT = setTimeout(() => { if (R === cur) gRank(); }, SHOW);
  }
  function gRank() {
    const at = new Map(R.ord.map((id, k) => [id, k])), ps = R.players.slice(), pos = id => at.has(id) ? at.get(id) : 99;
    const old = ps.slice().sort((a, b) => pos(a.id) - pos(b.id)), now = old.slice().sort((a, b) => (b.score || 0) - (a.score || 0));
    const h = id => R.h[id] || (R.h[id] = { ok: 0, score: 0, st: 0 }), rankIn = (f, v) => 1 + ps.filter(x => f(x) > v).length, first = R.k === 0;
    R.rk = now.map((p, to) => {
      const o = h(p.id), s0 = o.score, s1 = p.score || 0, r0 = rankIn(x => h(x.id).score, s0), r1 = rankIn(x => x.score || 0, s1);
      return { p, to, from: old.indexOf(p), s0, s1, r0: first ? r1 : r0, r1, st: (p.ok || 0) > o.ok ? o.st + 1 : 0 };
    });
    R.rk.forEach(x => { R.h[x.p.id] = { ok: x.p.ok || 0, score: x.s1, st: x.st }; });
    R.ord = now.map(p => p.id);
    R.ph = 'r'; R.rkT = Date.now();
    refresh(); top0(); moveRk();
    const cur = R;
    nextT = setTimeout(() => {
      if (R !== cur) return;
      R.k++;
      if (R.k < R.room.qs.length) return gShow();
      R.q = null; R.ph = ''; askDone(); award();
      if (R.players.some(p => !p.done)) { R.oppDeadline = Date.now() + 8000; setTimeout(() => { if (R === cur) refresh(); else if (late === cur) settle(cur); }, 8100); }
      hostFinish(); refresh(); top0(); nextGame();
      const m = mine(); if (m && place(m) === 1 && R.players.length > 1) try { KS.confetti(); } catch (e) {}
    }, RANK);
  }
  // Satırlar önce eski yerinde durur. Sonra geçen satır yukarı fırlar; geçilen darbe alır, aşağı düşer ve yere çakılır. Puan sayarak artar.
  const HOLD = 900, MOVE = 900, UP = 760, FALL = 820, HIT = .62; // HIT: düşüşün yere değdiği an (FALL içinde oran)
  const still = () => KS.RM || matchMedia('(prefers-reduced-motion:reduce)').matches;
  const rowAt = k => `translateY(${k * 100}%)`;
  const medal = (rank, score) => score > 0 && rank < 4 ? ' m' + rank : '';
  function moveRk() {
    const cur = R, rk = R.rk;
    const live = () => R === cur && R.rk === rk && document.getElementById('lrk');
    if (!live()) return;
    setTimeout(() => {
      const e = live(); if (!e) return;
      const calm = still(), my = me().uid;
      e.classList.add('go');
      rk.forEach(x => {
        const w = e.querySelector(`[data-u="${x.p.id}"]`); if (!w) return;
        const land = () => { w.querySelector('.lrn').textContent = x.r1; w.classList.remove('m1', 'm2', 'm3'); const m = medal(x.r1, x.s1).trim(); if (m) w.classList.add(m); };
        w.style.transform = rowAt(x.to);
        if (calm || x.to === x.from || !w.animate) return land();
        const y = (k, d, rest) => ({ transform: `translateY(${k * 100 + d}%) ${rest}` });
        if (x.to < x.from) {
          w.animate([{ ...y(x.from, 0, 'scale(1)'), easing: 'ease-out' }, { ...y(x.from, 9, 'scale(.97)'), offset: .16, easing: 'cubic-bezier(.3,.7,.3,1)' }, { ...y(x.to, -9, 'scale(1.05)'), offset: .72, easing: 'ease-in' }, { ...y(x.to, 0, 'scale(1.01,.95)'), offset: .87, easing: 'ease-out' }, y(x.to, 0, 'scale(1)')], { duration: UP, fill: 'backwards' });
          w.classList.add('fly');
          setTimeout(() => { if (live()) { land(); w.classList.remove('fly'); w.classList.add('won'); } }, UP * .87);
          return;
        }
        // yukarı çıkan satır alttan geldiği için alttaki önce darbe alır
        const by = rk.filter(z => z.from > x.from && z.to < x.to).sort((a, b) => b.from - a.from)[0];
        const wait = UP * (.16 + (by ? .5 * (by.from - x.from - .6) / (by.from - by.to) : .2)), sd = x.from % 2 ? 1 : -1, t = Math.min(6, 3 + (x.to - x.from));
        w.animate([{ ...y(x.from, 0, 'rotate(0)'), easing: 'ease-out' }, { ...y(x.from, -7, `translateX(${sd * 9}px) rotate(${sd * t * .6}deg)`), offset: .2, easing: 'cubic-bezier(.6,0,.95,.6)' }, { ...y(x.to, 4, `translateX(${sd * 4}px) rotate(${-sd * t}deg)`), offset: HIT - .03 }, { ...y(x.to, 7, 'scale(1.025,.84)'), offset: HIT, easing: 'ease-out' }, { ...y(x.to, -8, `rotate(${sd * 1.2}deg)`), offset: .78, easing: 'ease-in' }, { ...y(x.to, 2, 'scale(1.01,.95)'), offset: .91, easing: 'ease-out' }, y(x.to, 0, 'rotate(0)')], { duration: FALL, delay: wait, fill: 'backwards' });
        setTimeout(() => { if (live()) w.classList.add('hurt'); }, wait + FALL * .08);
        setTimeout(() => { const l = live(); if (!l) return; land(); w.classList.replace('hurt', 'fell'); crash(l, w, x.to); if (x.p.id === my) try { KS.buzz(30); } catch (er) {} }, wait + FALL * HIT);
      });
      if (rk.some(x => x.p.id === my && x.r1 < x.r0)) try { KS.sfx('ok'); } catch (er) {}
    }, HOLD);
    const step = () => {
      if (R !== cur || R.rk !== rk) return;
      const f = Math.min(1, Math.max(0, (Date.now() - R.rkT - HOLD) / MOVE));
      rk.forEach(x => { const e = document.querySelector(`#lrk [data-u="${x.p.id}"] .lsc`); if (e) e.textContent = Math.round(x.s0 + (x.s1 - x.s0) * f); });
      if (f < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  // Yere çakılma: tablo hafifçe sarsılır, satırın altından iki yana toz kalkar.
  function crash(el, w, to) {
    el.animate([{ transform: 'none' }, { transform: 'translateY(5px)' }, { transform: 'translateY(-3px)' }, { transform: 'translateY(1px)' }, { transform: 'none' }], { duration: 260 });
    const d = document.createElement('div'); d.className = 'ldst'; d.style.top = `${w.offsetHeight * (to + 1) - 7}px`;
    el.append(d);
    for (let k = 0; k < 16; k++) {
      const i = document.createElement('i'), s = k % 2 ? 1 : -1, z = 9 + Math.random() * 13; i.style.cssText = `left:${50 + s * (8 + Math.random() * 36)}%;width:${z}px;height:${z}px`;
      d.append(i);
      i.animate([{ transform: 'scale(.4)', opacity: .9 }, { transform: `translate(${s * (16 + Math.random() * 40)}px,${-12 - Math.random() * 30}px) scale(1.3)`, opacity: 0 }], { duration: 420 + Math.random() * 260, easing: 'ease-out', fill: 'forwards' });
    }
    setTimeout(() => d.remove(), 760);
  }

  /* ---------- grup: görünüm ---------- */
  function css() {
    if (document.getElementById('grcss')) return;
    const e = document.createElement('style'); e.id = 'grcss';
    e.textContent = `.lhead .ib[data-act=lvleave]{background:none;box-shadow:none;border:0;width:40px;margin:0 -8px 0 -6px;color:var(--mut)}.lhead .ib[data-act=lvleave] .i{width:27px;height:27px;stroke-width:2.6}
.lhead #lbar{transition:width .1s linear}
html .ls.lqf.lqf.lqf{--q:1;min-height:0;height:calc(var(--ah) - var(--mt,10px) - 12px - env(safe-area-inset-top) - env(safe-area-inset-bottom))}html.ios.imm .ls.lqf.lqf.lqf{height:calc(var(--ah) - var(--mt,28px) - 12px - env(safe-area-inset-top) - env(safe-area-inset-bottom))}
.lqf>.lhead{flex:none;padding-bottom:calc(12px*var(--q))}.lqf>.qz{flex:1 0 auto;gap:calc(14px*var(--q));padding-bottom:0}.lqf .qp{flex:1 0 auto;min-height:0;padding:calc(14px*var(--q)) 14px}.lqf .q-sent{max-width:100%;font-weight:900;overflow-wrap:break-word}.lqf .q-sent.lqb{font-size:calc(28px*var(--fz,1))}.lqf .qp .q-sub{margin-top:calc(10px*var(--q))}
.lqf .opts{flex:none;margin:0;gap:calc(clamp(7px,var(--ah)*.0143,12px)*var(--q))}.lqf .opts .opt{min-height:calc(clamp(50px,var(--ah)*.094,86px)*var(--q));padding:calc(8px*var(--q)) 14px}.lqf .opt>span:last-child{min-width:0;overflow-wrap:break-word}.lqf .opt .k{flex:none;width:calc(34px*var(--q));height:calc(34px*var(--q))}.lqf .big-say{zoom:var(--q)}.lqf>.lfb{padding-top:calc(8px*var(--q));min-height:calc(52px*var(--q));line-height:1.25}
.lfb{flex:none;min-height:52px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;font-weight:800}
.lrs{flex:1;min-height:0;display:flex;flex-direction:column;justify-content:center}.lrs>.mas{flex:0 1 auto;width:auto;height:min(calc(var(--ah)*.2),180px);min-height:0;margin:0 auto 2px}
.ltb{--gd:linear-gradient(160deg,#ffe9a3,#e9a92c 32%,#b8741a 52%,#ffd970 76%,#c9861f);position:relative;display:flex;flex-direction:column;border:4px solid transparent;border-radius:28px;background:linear-gradient(var(--card3),var(--card3)) padding-box,var(--gd) border-box;box-shadow:0 14px 34px -14px rgb(120 72 10/.55)}
.lrs .ltb{flex:1 1 auto;min-height:calc(var(--n)*46px + 116px);max-height:calc(var(--n)*124px + 122px)}
.lth{position:relative;flex:none;overflow:hidden;border-radius:23px 23px 0 0;padding:13px 14px 12px;text-align:center;color:#fff;background:radial-gradient(120% 150% at 50% 0,#6a45b8,#3a2673 55%,#251a50)}
.lth::after{content:"";position:absolute;top:0;bottom:0;left:-40%;width:32%;background:linear-gradient(100deg,transparent,rgb(255 255 255/.22),transparent);animation:lshn 3.2s ease-in-out .5s infinite}@keyframes lshn{0%{transform:none}45%,100%{transform:translateX(560%)}}
.lth h1,.lth h2{display:flex;align-items:center;justify-content:center;gap:10px;margin:0;font-size:calc(27px*var(--fz,1));font-weight:900;letter-spacing:.3px;line-height:1.15;color:#ffdc7c;text-shadow:0 2px 0 rgb(0 0 0/.3)}.lth .i{width:25px;height:25px;flex:none}
.lth :is(h1,h2)::before,.lth :is(h1,h2)::after{content:"";flex:1;max-width:62px;height:3px;border-radius:3px;background:linear-gradient(90deg,transparent,#ffdc7c)}.lth :is(h1,h2)::after{transform:scaleX(-1)}
.lth p{margin:3px 0 0;font-size:calc(14.5px*var(--fz,1));font-weight:800;color:#e4daff}
.ltc{flex:none;display:flex;justify-content:space-between;padding:7px 20px 5px;font-size:calc(12.5px*var(--fz,1));font-weight:900;color:var(--mut)}
.lrk{position:relative;flex:1;min-height:0;margin:0 7px 7px}
.lrw{position:absolute;left:0;right:0;top:0;height:calc(100%/var(--n));padding:3px 0;will-change:transform;transform-origin:50% 100%}
.lrc0{position:relative;height:100%;display:flex;align-items:center;gap:11px;padding:0 15px 0 10px;border-radius:18px;background:var(--card);border:2px solid var(--line);font-weight:800;transition:background-color .3s,border-color .3s,box-shadow .3s}
.lrk.st{flex:none}.lrk.st .lrw{position:relative;height:auto}.lrk.st .lrc0{min-height:66px}
.lrn{width:36px;height:36px;border-radius:50%;display:grid;place-items:center;flex:none;font-weight:900;font-size:calc(18px*var(--fz,1));background:var(--card3);color:var(--mut)}
.lra{flex:none;height:76%;max-height:66px;aspect-ratio:1;display:flex}.lra .fa9{width:100%;height:100%}.lrk.st .lra{height:48px}
.m1 .lrn{background:linear-gradient(150deg,#ffe58f,#e39d17);color:#5c3a00}.m2 .lrn{background:linear-gradient(150deg,#f3f6fb,#a9b4c4);color:#37414f}.m3 .lrn{background:linear-gradient(150deg,#f3bd8f,#b8692f);color:#4a2204}
.m1 .lrc0{border-color:#eab02f;background:linear-gradient(90deg,rgb(244 178 42/.3),rgb(244 178 42/.06)),var(--card)}.m2 .lrc0{border-color:#b4bfce;background:linear-gradient(90deg,rgb(150 166 190/.28),rgb(150 166 190/.05)),var(--card)}.m3 .lrc0{border-color:#cf8a54;background:linear-gradient(90deg,rgb(200 120 62/.25),rgb(200 120 62/.05)),var(--card)}
.lrw.me .lrc0{border-color:var(--co);box-shadow:0 0 0 2px var(--co)}.lrw.off{opacity:.5}
.lrk.go .lrw.up{z-index:3}.lrk.go .lrw.dn{z-index:2}.lrk.go .lrw:is(.hurt,.fell){z-index:4}
.lrw.fly .lrc0{box-shadow:0 0 0 2px #ffc93c,0 14px 26px -4px rgb(255 140 20/.65)}.lrw.fly .lrc0::before{content:"";position:absolute;z-index:-1;left:9%;right:9%;top:70%;height:115%;border-radius:0 0 50% 50%;background:linear-gradient(rgb(255 176 40/.7),rgb(255 110 40/.25) 55%,transparent);filter:blur(5px)}
.lrw.won .lrc0{animation:lwon .7s ease-out}@keyframes lwon{0%{box-shadow:0 0 0 2px #ffc93c,0 0 0 0 rgb(255 190 50/.75)}100%{box-shadow:0 0 0 2px transparent,0 0 0 17px rgb(255 190 50/0)}}
.lrw.hurt .lrc0{border-color:var(--no);box-shadow:0 -10px 20px -6px rgb(224 86 91/.55)}.lrw.fell .lrc0{animation:lfel 1.1s ease-out}@keyframes lfel{0%{border-color:var(--no);filter:grayscale(.5) brightness(.86)}45%{border-color:var(--no);filter:grayscale(.5) brightness(.93)}}
.ldst{position:absolute;left:0;right:0;height:0;z-index:5;pointer-events:none}.ldst i{position:absolute;border-radius:50%;background:radial-gradient(circle at 40% 35%,#e2d0b8,#b39a7d)}
.lrx{flex:1;min-width:0;line-height:1.2}.lrx b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:calc(17.5px*var(--fz,1));font-weight:900}.lrx small{display:block;font-size:calc(13px*var(--fz,1));color:var(--mut)}
.lrc{display:inline-block;font-size:calc(12px*var(--fz,1));font-weight:900;color:#fff;background:#c0420f;border-radius:99px;padding:1px 8px;letter-spacing:.3px;margin-top:1px;white-space:nowrap}.lrc.b{background:#a51d63}.lrc.c{background:#5b30c4}
.ltb.sk .lrx b{font-size:calc(15.5px*var(--fz,1));line-height:1.1}.ltb.sk .lrc{font-size:calc(10.5px*var(--fz,1));padding:0 7px;line-height:1.35}.ltb.sk .lrn{width:32px;height:32px}
@media(max-width:400px){.lrc0{gap:8px;padding:0 11px 0 7px}.lrn{width:32px;height:32px}.lra{max-height:50px}.lrx b{font-size:calc(16.5px*var(--fz,1))}.lsc{min-width:0}}
.lrd{flex:none;font-size:calc(14px*var(--fz,1));font-weight:900;opacity:0;transition:opacity .3s .9s;white-space:nowrap}.lrk.go .lrd{opacity:1}.lrd.u{color:var(--ok)}.lrd.d{color:var(--no)}.lsc{flex:none;min-width:48px;text-align:right;font-weight:900;font-size:calc(21px*var(--fz,1));font-variant-numeric:tabular-nums}
.lgg{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.lgb{display:flex;flex-direction:column;border-radius:16px;overflow:hidden;background:var(--card);border:2.5px solid var(--line);font-weight:800;font-size:calc(12.5px*var(--fz,1));line-height:1.15;text-align:center;min-width:0}.lgb .gka{height:62px;width:100%}.lgb .gka svg,.lgb .gka img{max-height:58px}.lgb>b{flex:1;display:grid;place-items:center;padding:6px 4px;min-height:38px;overflow-wrap:anywhere}.lgb[aria-pressed=true]{border-color:var(--am);box-shadow:0 0 0 2px var(--am)}
.lgc{flex-wrap:wrap;justify-content:center;gap:7px;margin:0!important;padding:0!important;overflow:visible}.lgc .chip{padding:0 12px}
.lgt{display:flex;flex-wrap:wrap;gap:8px;max-height:236px;overflow-y:auto;padding:2px 0 6px}.lgt .chip{height:auto;min-height:36px;padding:7px 13px;white-space:normal;text-align:left}.lgl{font-size:calc(14px*var(--fz,1));font-weight:900;margin:16px 0 8px;color:var(--mut)}.lpl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;text-align:left}.lrs .lpl:not(.bg) .lpp{min-height:62px;padding:5px 12px}.lpp{display:flex;align-items:center;gap:11px;min-width:0;min-height:68px;padding:9px 12px;border-radius:20px;background:var(--card2);border:2px solid var(--line);font-size:calc(16px*var(--fz,1));font-weight:900;line-height:1.2}.lpp:only-child{grid-column:1/-1}.lpp.me{border-color:var(--co);background:var(--col)}.lpp b{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lrs .lpp{background:var(--card);box-shadow:var(--sh1)}.lrs .lpp.me{background:var(--col)}.lrs .lpl.bg .lpp{flex-direction:column;justify-content:center;text-align:center;min-height:118px}.lrs .lpl.bg .lpp b{max-width:100%}
.opt.lpk{border-color:var(--am);box-shadow:0 3px 0 var(--am);opacity:1!important}@media (prefers-reduced-motion:reduce){.lrd{transition:none}.lth::after,.lrw .lrc0{animation:none!important}}`;
    document.head.appendChild(e);
  }
  const lobbyP = () => L.players.slice().sort((a, b) => (b.id === me().uid) - (a.id === me().uid) || a.name.localeCompare(b.name));
  const face = p => `<div class="lpp${p.id === me().uid ? ' me' : ''}">${av(p.av, 48)}<b>${KS.esc(p.id === me().uid ? 'Sen' : p.name)}</b></div>`;
  const lobbyIn = () => `<div class="lpl">${lobbyP().map(face).join('')}</div>${L.players.length < 2 ? '<p class="muted" style="font-size:calc(13.5px*var(--fz,1));margin:12px 0 0">Arkadaşların katılınca burada görünür. XP için en az iki kişi gerekir.</p>' : ''}`;
  function paintLobby() { const e = document.getElementById('llb'), n = document.getElementById('llc'); if (e) e.innerHTML = lobbyIn(); else refresh(); if (n) n.textContent = `${L.players.length}/${MAX}`; }

  // Lig tablosu: başlık şeridi, sütun adları ve satırlar. st: 1 ise satırlar sabittir (sonuç sayfası).
  const board = (tag, sub, rows, st, go) => `<div class="ltb${rows.length > 7 ? ' sk' : ''}" style="--n:${rows.length}"><div class="lth"><${tag}>${KS.ic('trophy')}Sıralama</${tag}>${sub ? `<p>${sub}</p>` : ''}</div><div class="ltc" aria-hidden="true"><span>Oyuncu</span><span>Puan</span></div><div class="lrk${st ? ' st' : go ? ' go' : ''}"${st ? '' : ' id="lrk"'}>${rows.join('')}</div></div>`;
  const rowHTML = (p, rank, score, cls, style, info, move) => `<div class="lrw${p.id === me().uid ? ' me' : ''}${medal(rank, score)}${left(p) ? ' off' : ''}${cls}" data-u="${KS.esc(p.id)}"${style}><div class="lrc0"><span class="lrn">${rank}</span><span class="lra">${KS.avFace(p.av)}</span><span class="lrx"><b>${KS.esc(p.name)}${p.id === me().uid ? ' (sen)' : ''}</b>${left(p) ? '<small>Ayrıldı</small>' : info}</span>${move}<span class="lsc">${score}</span></div></div>`;
  function rankHTML(sub) {
    const go = Date.now() - R.rkT > HOLD;
    return board('h1', sub, R.rk.map(x => {
      const mv = x.r0 - x.r1;
      return rowHTML(x.p, go ? x.r1 : x.r0, go ? x.s1 : x.s0, x.to < x.from ? ' up' : x.to > x.from ? ' dn' : '', ` style="transform:${rowAt(go ? x.to : x.from)}"`,
        x.st > 1 ? `<span class="lrc${x.st > 7 ? ' c' : x.st > 4 ? ' b' : ''}">KOMBO ×${x.st}</span>` : '',
        mv ? `<span class="lrd ${mv > 0 ? 'u' : 'd'}" aria-label="${Math.abs(mv)} sıra ${mv > 0 ? 'yükseldi' : 'düştü'}">${mv > 0 ? '▲' : '▼'}${Math.abs(mv)}</span>` : '');
    }), 0, go);
  }
  // Oyun ekranlarının başı, derslerdeki gibi: çıkış, çubuk, soru sayısı.
  const gHead = (bar, n) => `<div class="lhead"><button class="ib sm" data-act="lvleave" aria-label="Oyundan çık">${KS.ic('x')}</button>${bar}<span class="cnt" aria-label="Soru ${R.k + 1}/${n}">${R.k + 1}/${n}</span></div>`;

  // Soru ekranı, iki oyunda da aynı. show: doğru cevap görünüyor.
  function quiz(show, T) {
    const { esc } = KS, n = R.room.qs.length, qd = R.room.qs[R.k], q = R.q, lf = Math.max(0, T - (Date.now() - q.t0)), big = qd.p.length < 28;
    const opts = qd.o.map((x, j) => `<button class="opt ${show ? (j === qd.a ? 'right' : j === q.pick ? 'wrong' : 'dim') : q.done ? (j === q.pick ? 'lpk' : 'dim') : ''}" data-act="lvans" data-j="${j}" ${q.done ? 'disabled' : ''}><span class="k">${LTR[j]}</span><span>${esc(x)}</span></button>`).join('');
    requestAnimationFrame(fit);
    return `<div class="ls lqf">${gHead(`<div class="lbw"><div class="bar lbar9"><i id="lbar" style="width:${show ? 0 : lf / T * 100}%"></i></div></div>`, n)}
<div class="qz k-mc"><div class="qp">${qd.l ? KS.lsSay('data-act="lvsay"') : ''}${qd.p ? `<p class="q-sent${big ? ' lqb' : ''}">${esc(qd.p).replace(/___/g, '<span class="blank">&nbsp;</span>')}</p>` : ''}<p class="q-sub">${esc(qd.s)}${show ? '' : ` · <span id="ltm">${Math.ceil(lf / 1000)}</span> sn`}</p></div><div class="opts">${opts}</div></div>
<div class="lfb" aria-live="polite">${show ? `<b style="font-size:calc(18px*var(--fz,1));color:${q.ok ? 'var(--ok)' : 'var(--no)'}">${q.ok ? `Doğru! +${q.gain}` : q.pick < 0 ? 'Süre doldu' : 'Yanlış'}</b>${qd.f ? `<p class="muted" style="margin:3px 0 0;font-weight:800">${esc(qd.f)}</p>` : ''}` : grp() ? `<span class="muted" style="font-weight:800">${q.done ? 'Cevabın alındı, diğerleri bekleniyor' : ''}<br><span id="lcnt">${cntT()}</span></span>` : ''}</div></div>`;
  }
  // Soru, şıklar ve cevap satırı ekrana sığana kadar yazı (--fz) ve boşluklar (--q) birlikte küçülür. Aynı soruda yeniden büyümez.
  function fit() {
    const e = document.querySelector('.lqf'), q = R && R.q;
    if (!e || !q) return;
    const f = parseFloat(getComputedStyle(e.parentElement).getPropertyValue('--fz')) || 1, key = `${innerWidth}x${innerHeight}x${f}`;
    if (q.fk !== key) { q.fk = key; q.fz = 1; }
    const set = z => { e.style.setProperty('--q', z); e.style.setProperty('--fz', f * z); };
    const over = () => e.scrollHeight > e.clientHeight + 1 || [...e.querySelectorAll('.qp,.opt')].some(x => x.scrollWidth > x.clientWidth + 1);
    for (set(q.fz); q.fz > .4 && over(); set(q.fz)) q.fz = +(q.fz - .04).toFixed(2);
  }
  addEventListener('resize', () => requestAnimationFrame(fit));

  function groupView() {
    css();
    const { ic, esc } = KS;
    if (R && R.room && grp()) return gameView();
    if (R) return `${head('Yarışma odası')}<div class="card" style="text-align:center"><p class="muted">Oyun yükleniyor…</p></div>`;
    if (!L) {
      const g = savedG();
      if (g && !reErr) { setTimeout(() => { if (!L && KS.CUR === 'canli') restore(); }, 0); return `${head('Yarışma odası')}<div class="card" style="text-align:center"><p class="muted">Odana bağlanılıyor…</p></div>`; }
      if (g) return `${head('Yarışma odası')}<div class="card" style="text-align:center">${KS.mas('think', '')}<h2 style="font-size:calc(20px*var(--fz,1));font-weight:900">Odana bağlanılamadı</h2><p class="muted" style="margin:6px 0 14px">İnternet bağlantını kontrol et. Kodu yeniden yazman gerekmez.</p><div class="btns"><button class="btn pri wide" data-act="lvre">${ic('repeat')}Yeniden bağlan</button><button class="btn soft wide" data-act="lvout">Odadan çık</button></div></div>`;
      return `${head('Yarışma odası')}${stat()}<div class="card onq" style="text-align:center">${KS.mas('cheer', '')}<h2 style="font-size:calc(21px*var(--fz,1));font-weight:900;margin-top:6px">Arkadaşlarınla yarış</h2>
<p class="muted" style="margin:6px 0 16px">Bir oda kur, kodu paylaş. Arkadaşların kodu bir kez girer; sonra aynı odada istediğiniz kadar farklı oyun oynarsınız. En çok 10 kişi.</p>
<div class="btns"><button class="btn pri wide" data-act="livenew">${ic('trophy')}Oda kur</button></div></div>${joinRow()}`;
    }
    const cl = C.lvl || gLv(), chip = (act, v, on, txt) => `<button class="chip" data-act="${act}" data-v="${v}" aria-pressed="${on}">${txt}</button>`, lab = t => `<p class="lgl">${t}</p>`;
    const gs = KS.GAMES.filter(g => !C.gr || KONULU.includes(g.id)), run = L.run;
    return `${head('Yarışma odası')}${stat()}<div class="card onq" style="text-align:center"><p class="muted" style="margin:0">Oda kodu</p>
<p style="font-size:calc(34px*var(--fz,1));font-weight:900;letter-spacing:6px;margin:2px 0 10px">${esc(L.code)}</p>
<div class="btns"><button class="btn wide" data-act="lvshare">${ic('link')}Bağlantıyı paylaş</button></div></div>
<h3 class="h2">Odadakiler <span id="llc">${L.players.length}/${MAX}</span></h3><div class="card" id="llb" style="text-align:center">${lobbyIn()}</div>
${run ? `<div class="card" style="text-align:center;margin-top:14px"><b>${esc(gName(run.d.mode))} oynanıyor</b><p class="muted" style="margin:4px 0 0">Bu oyun bitince yenisini başlatabilirsiniz.</p></div>` : `<h3 class="h2">Oyun seç</h3><div class="card">
<div class="seg" role="group" aria-label="Neyle oynansın?"><button data-act="lvsrc" data-v="k" aria-pressed="${!C.gr}">Kelime ve cümle</button><button data-act="lvsrc" data-v="g" aria-pressed="${C.gr}">Dil bilgisi konusu</button></div>
${lab('Seviye')}<div class="chips lgc">${KS.L6.map(l => chip('lvlvl', l, l === cl, l)).join('')}</div>
${C.gr ? `${lab('Konu')}<div class="lgt">${chip('lvtopic', '*', C.topic === '*', 'Karışık konular')}${KS.GR().filter(t => t.lv === cl).map(t => chip('lvtopic', t.id, t.id === C.topic, `${esc(plainT(t.t))}${t.en ? ` · ${esc(plainT(t.en))}` : ''}`)).join('')}</div>` : ''}
${lab('Alıştırma')}<div class="lgg">${gs.map(g => `<button class="lgb" data-act="lvgame" data-v="${g.id}" aria-pressed="${g.id === C.g}"><span class="gka g-${KS.gTone(g.id)}">${KS.gArt(g.id)}</span><b>${esc(g.n)}</b></button>`).join('')}</div>
${lab('Soru sayısı')}<div class="chips lgc">${NS.map(n => chip('lvn', n, n === C.n, n + ' soru')).join('')}</div>
<div class="btns" style="margin-top:18px"><button class="btn pri wide" data-act="lvstart">${ic('bolt')}Oyunu başlat</button></div></div>
<p class="muted" style="font-size:calc(13.5px*var(--fz,1));text-align:center;margin:10px 0 0">Odadaki herkes oyun başlatabilir. Oyun başlayınca herkes birlikte girer.</p>`}
<div class="btns" style="margin-top:14px"><button class="btn soft wide" data-act="lvout">Odadan çık</button></div>`;
  }

  function gameView() {
    const { ic, esc } = KS, r = R.room, n = r.qs.length, name = gName(r.mode), sub = [r.level, r.topic].filter(Boolean).join(' · ');
    if (r.state === 'lobby' || R.k < 0) return `<div class="ls">${head(esc(name))}<div class="lrs" style="text-align:center">${KS.mas('cheer', 'pop')}<h2 style="font-size:calc(24px*var(--fz,1));font-weight:900;margin-top:6px">Hazırlan!</h2><p class="muted" style="margin:4px 0 16px">${esc(sub)} · ${n} soru · soru başına ${GQT / 1000} saniye</p><div class="lpl${R.players.length < 7 ? ' bg' : ''}">${R.players.map(face).join('')}</div></div></div>`;
    if (R.k < n && R.ph === 'r') {
      const x = R.rk.find(y => y.p.id === me().uid), last = R.k + 1 === n;
      const sub = `${last ? 'Son soru bitti' : `Soru ${R.k + 1}/${n} bitti`}${x && x.st > 1 ? ` · ${x.st} doğru üst üste!` : ''}`;
      return `<div class="ls">${gHead('<span style="flex:1"></span>', n)}<div class="lrs">${R.rk.length < 5 ? KS.mas('cheer', '') : ''}${rankHTML(sub)}</div></div>`;
    }
    if (R.k < n && R.q) {
      return quiz(R.ph === 'a', GQT);
    }
    // sonuç
    { const m0 = mine(); if (m0 && R.score < (m0.score || 0)) { R.score = m0.score; R.ok = m0.ok || 0; } }
    const all = settle(R).fin, s = sorted(), mp = mine(), rank = mp ? place(mp) : s.length, tie = mp && s.some(p => p !== mp && (p.score || 0) === (mp.score || 0));
    return `${head('Sonuçlar')}<div class="res" style="text-align:center">${KS.mas(rank === 1 && s.length > 1 ? 'trophy' : 'cheer', 'pop')}
<h2>${s.length > 1 ? (rank === 1 ? (tie ? 'Birinciliği paylaştın!' : 'Birinci oldun!') : `${rank}. oldun`) : 'Oyun bitti'}</h2><p class="muted" style="margin:2px 0 0">${esc(name)} · ${esc(sub)}</p>
<div class="kp"><div><b>${R.ok}</b><span>doğru</span></div><div><b>${n - R.ok}</b><span>hata</span></div><div><b style="color:var(--am)">${R.score}</b><span>skor</span></div></div></div>
${all || R.solo ? xpCard() : ''}
<div style="margin-top:16px">${board('h2', '', s.map(p => rowHTML(p, place(p), p.score || 0, '', '', `<small>${p.ok || 0} doğru</small>`, '')), 1)}</div>
<div class="btns gbt"><button class="btn pri wide" data-act="lvreset">${ic('repeat')}Yeni oyun seç</button><div class="gb2"><button class="btn gbh" data-act="lvhome">${ic('home')}Ana sayfa</button><button class="btn gbk" data-act="lvback">${ic('dice')}Oyunlar</button></div></div>`;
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

  function setJErr(t) {
    const el = document.getElementById('ljErr');
    if (el) { el.textContent = t; el.hidden = false; } else KS.toast(t);
  }

  async function leave() {
    if (!R) return;
    const { code, room } = R, uid = me() && me().uid;
    if (!room || !uid) { stop(); return refresh(); }
    const run = playing();
    const g = run && L && grp();
    stop(); if (g) setRun(code, room); nextGame(); refresh();
    try {
      if (run) await updateDoc(plRef(code, uid), { done: true }); // öbürleri beklemesin: yarıda bıraktı
      else if (room.state === 'lobby') await (room.host === uid ? updateDoc(roomRef(code), { state: 'closed' }) : deleteDoc(plRef(code, uid)));
    } catch (e) {}
  }
  // Sayfa değişti (fb.js): rakip aranırken ya da düello başlamadan çıkan kişi sıradan da çıkar, başlamış yarışa dönen oynamaya başlar.
  function moved() {
    if (KS.CUR === 'canli' && !L) restore();
    else if (KS.CUR === 'canli' && L && L.ready && !R) reface(L.code, L.players.find(p => p.id === me().uid));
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
    if (!L) return;
    const url = link(L.code), text = `TiloTalk yarışma odama katıl! Oda kodu: ${L.code}`;
    try { if (navigator.share) { await navigator.share({ title: 'TiloTalk yarışma odası', text, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(`${text}\n${url}`); KS.toast('Bağlantı kopyalandı'); }
    catch (e) { KS.toast('Oda kodu: ' + L.code); }
  }

  /* ---------- görünüm ---------- */
  const head = t => `<div class="row" style="margin:2px 0 12px;flex-wrap:nowrap"><button class="ib sm" data-act="${playing() ? 'lvleave' : R && R.room && R.room.mode === 'duel' ? 'lvback' : 'go'}" data-h="oyunlar/cevrimici" aria-label="${playing() ? 'Oyundan çık' : 'Geri'}">${KS.ic(playing() ? 'x' : 'back')}</button><h1 class="h1" style="margin:0">${t}</h1></div>`;
  const av = (a, s = 40) => `<span style="width:${s}px;height:${s}px;flex:none;display:inline-flex">${KS.avFace(a).replace('<span class="fa9"', `<span class="fa9" style="width:${s}px;height:${s}px"`)}</span>`;
  const place = p => 1 + R.players.filter(x => (x.score || 0) > (p.score || 0)).length;
  // Düelloda sıralama yerine iki kişilik skor çubuğu.
  function vs() {
    const m = mine() || { name: myName(), av: myAv(), score: R.score, k: R.k }, o = opp(), n = R.room.qs.length;
    const side = (p, right) => `<div style="display:flex;align-items:center;gap:9px;flex:1;min-width:0;${right ? 'flex-direction:row-reverse;text-align:right' : ''}">${av(p ? p.av : -1, 44)}<span style="min-width:0;line-height:1.25"><b style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${KS.esc(p ? p.name : '…')}</b><span style="display:flex;align-items:baseline;gap:6px;${right ? 'flex-direction:row-reverse' : ''}"><b style="font-size:calc(19px*var(--fz,1));color:var(--am)">${p ? p.score || 0 : 0}</b><small class="muted">${p ? (p.done ? (left(p) ? 'Ayrıldı' : 'Bitirdi') : (p.k || 0) + '/' + n) : ''}</small></span></span></div>`;
    return `<div class="sr2" style="gap:6px">${side(m, false)}<b class="muted" style="flex:none">VS</b>${side(o, true)}</div>`;
  }

  // Oyun, galibiyet ve kazanma oranı: iki yarış sayfasının üstünde.
  const stat = k => KS.onc ? KS.onc(k) : '';
  const joinRow = () => `<button class="card row onk" data-act="livejoin"><span class="ti t-ok">${KS.ic('link')}</span><span class="grow"><b>Oda kodun var mı?</b><small>Kodu ya da bağlantıyı gir, odaya katıl</small></span>${KS.ic('next')}</button>`;

  function renderDuel() {
    const { ic, esc } = KS;
    const hd = t => `<div class="row" style="margin:2px 0 12px;flex-wrap:nowrap"><button class="ib sm" data-act="${M ? 'dlcancel' : 'go'}" data-h="oyunlar/cevrimici" aria-label="Geri">${ic('back')}</button><h1 class="h1" style="margin:0">${t}</h1></div>`;
    if (!me()) return `${hd('Rakip bul')}${stat('d')}<div class="card onq" style="text-align:center">${KS.mas('cheer', '')}<h2 style="font-size:calc(21px*var(--fz,1));font-weight:900;margin-top:6px">Bire bir yarış</h2>
<p class="muted" style="margin:6px 0 14px">Seninle aynı seviyedeki biriyle eşleşmek için önce giriş yap.</p>
<div class="btns"><button class="btn pri wide" data-act="fbopen">${ic('user')}Giriş yap ya da hesap aç</button></div></div>`;
    if (M) {
      const sec = Math.floor((Date.now() - M.t0) / 1000);
      if (M.phase === 'found') return `${hd('Rakip bul')}<div class="card" style="text-align:center">${KS.mas('cheer', 'pop')}<h2 style="font-size:calc(21px*var(--fz,1));font-weight:900;margin-top:6px">Rakip bulundu!</h2>
<div style="display:flex;justify-content:center;align-items:center;gap:20px;margin:14px 0">${av(myAv(), 52)}<b class="muted">VS</b>${av(M.opp.av, 52)}</div><p style="font-weight:900;margin:0">${esc(M.opp.name)}</p><p class="muted">Sorular hazırlanıyor…</p></div>`;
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
<div style="display:flex;justify-content:center;align-items:center;gap:20px;margin:14px 0">${av(myAv(), 52)}<b class="muted">VS</b>${av(o ? o.av : -1, 52)}</div><p style="font-weight:900;margin:0">${esc(o ? o.name : r.hostName || '')}</p><p class="muted">Oyun başlıyor…</p></div>`; }
    }
    if (R && R.room) return null; // oyun ve sonuç: ortak görünüm
    const cl = DL || KS.curLevel();
    return `${hd('Rakip bul')}${stat('d')}<div class="card onq" style="text-align:center">${KS.mas('cheer', '')}<h2 style="font-size:calc(21px*var(--fz,1));font-weight:900;margin-top:6px">Bire bir yarış</h2>
<p class="muted" style="margin:6px 0 4px">Çevrimiçi biriyle eşleş. Rakibin seninle aynı seviyede olur; ikiniz de aynı ${DN} şıklı soruyu çözersiniz: kelime, cümle ve dil bilgisi karışık. Her soru için ${DQT / 1000} saniyen var.</p>
<p class="muted" style="font-size:calc(13.5px*var(--fz,1));font-weight:800;margin:12px 0 8px">Seviye</p>
<div class="chips" style="justify-content:center;margin:0">${KS.L6.map(l => `<button class="chip" data-act="dllvl" data-v="${l}" aria-pressed="${l === cl}">${l}</button>`).join('')}</div>
<p class="muted" style="font-size:calc(13px*var(--fz,1));margin:8px 0 14px">${cl === KS.curLevel() ? 'Şu anki seviyen seçili.' : 'Sadece bu seviyeyi seçenlerle eşleşirsin.'}</p>
<div class="btns"><button class="btn pri wide" data-act="dlfind">${ic('bolt')}Rakip bul</button></div></div>`;
  }

  const closedView = () => `${head('Yarışma odası')}<div class="card" style="text-align:center">${KS.mas('think', '')}<h2 style="font-size:calc(20px*var(--fz,1));font-weight:900">Oda kapatıldı</h2><div class="btns"><button class="btn pri wide" data-act="lvreset">Tamam</button></div></div>`;

  function render() {
    const { ic, esc } = KS;
    if (KS.CUR === 'duel') { const d = renderDuel(); if (d != null) return d; }
    if (!me()) return `${head('Yarışma odası')}${stat()}<div class="card onq" style="text-align:center">${KS.mas('cheer', '')}<h2 style="font-size:calc(21px*var(--fz,1));font-weight:900;margin-top:6px">Arkadaşlarınla yarış</h2>
<p class="muted" style="margin:6px 0 14px">Yarışmak için önce giriş yap. Hesabın yoksa birkaç saniyede açabilirsin.</p>
<div class="btns"><button class="btn pri wide" data-act="fbopen">${ic('user')}Giriş yap ya da hesap aç</button></div></div>${joinRow()}`;

    if (R && R.room && !grp() || R && !R.room && KS.CUR === 'duel') { if (R.room && R.room.state === 'closed') return closedView(); } else return groupView();
    const r = R.room, n = r ? (r.qs || []).length : 0;
    if (!r) return `${head('Yarışma odası')}<div class="card" style="text-align:center"><p class="muted">Oda yükleniyor…</p></div>`;

    // oyun
    if (R.k >= 0 && R.k < n && R.q) {
      css();
      return quiz(R.q.done, QT());
    }

    // sonuç (biten odaya yeniden girilirse sayılar oyuncunun kaydından gelir)
    { const m0 = mine(); if (m0 && R.score < (m0.score || 0)) { R.score = m0.score; R.ok = m0.ok || 0; } }
    {
      const x = settle(R), res = !x.fin ? 'Bitirdin! Rakibin bekleniyor…' : x.gone ? (x.won ? 'Rakibin ayrıldı, kazandın!' : 'Rakibin oyunu bitirmedi') : x.won ? 'Kazandın!' : x.lost ? 'Kaybettin' : 'Berabere';
      return `${head('Sonuç')}<div class="res" style="text-align:center">${KS.mas(x.won ? 'trophy' : x.lost ? 'think' : 'cheer', 'pop')}
<h2>${res}</h2>
<div class="kp"><div><b>${R.ok}</b><span>doğru</span></div><div><b>${n - R.ok}</b><span>hata</span></div><div><b style="color:var(--am)">${R.score}</b><span>skor</span></div></div>
</div>
${xpCard()}
<div class="grp" style="margin-top:12px">${vs()}</div>
<div class="btns gbt"><button class="btn pri wide" data-act="dlfind">${ic('bolt')}Yeni rakip bul</button><div class="gb2"><button class="btn gbh" data-act="lvhome">${ic('home')}Ana sayfa</button><button class="btn gbk" data-act="lvback">${ic('dice')}Oyunlar</button></div></div>`;
    }
  }

  function joinSheet() {
    const { ic } = KS;
    KS.sheet(`<button class="ib sm sh-x" data-act="closesheet" aria-label="Kapat">${ic('x')}</button>
<h2 style="font-size:calc(22px*var(--fz,1));font-weight:900;margin:4px 0 6px">Odaya katıl</h2>
<p class="muted" style="margin:0 0 14px">Arkadaşının gönderdiği 6 haneli kodu ya da bağlantıyı yapıştır. Bir kez girmen yeter.</p>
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
    lvlvl: b => { C.lvl = b.dataset.v; C.topic = '*'; refresh(); },
    lvsrc: b => { C.gr = b.dataset.v === 'g'; if (C.gr && !KONULU.includes(C.g)) C.g = 'bosluk'; refresh(); },
    lvgame: b => { C.g = b.dataset.v; refresh(); },
    lvtopic: b => { C.topic = b.dataset.v; const e = document.querySelector('.lgt'), y = e ? e.scrollTop : 0; refresh(); const f = document.querySelector('.lgt'); if (f) f.scrollTop = y; },
    lvn: b => { C.n = +b.dataset.v; refresh(); },
    lvshare: () => share(),
    lvstart: () => startGame(),
    lvsay: () => gSay(true),
    lvout: () => leaveGroup(),
    lvre: () => restore(true),
    lvans: b => answer(+b.dataset.j),
    lvleave: async () => { if (playing()) askLeave(); else await leave(); },
    lvquit: async () => { const to = goTo; KS.closeSheet(); const p = leave(); if (to) KS.go(to); await p; },
    lvreset: () => { stop(); nextGame(); refresh(); top0(); },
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
    if (L && c.toUpperCase().endsWith(L.code)) { if (KS.CUR !== 'canli') KS.go('canli'); return; }
    join(c);
  }

  async function onUser(u) {
    if (!u) stop(true);
    else { swept = sweep(); if (!sessionStorage.getItem('tt_oda')) { const g = savedG(); if (g && Date.now() - g.t < DAY || g && KS.CUR === 'canli') restore(); } }
    pending();
  }

  // Sorular ve grup oyunu ekranın tamamını kaplar: üst çubuk ve alt sekmeler görünmez.
  const full = () => !!(me() && onLive() && (grp() || R && R.q && playing()));

  return { render, act, onUser, pending, playing, full, askLeave, moved, sweep };
}
