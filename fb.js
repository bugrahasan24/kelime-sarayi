// TiloTalk: Firebase Authentication (e-posta/şifre ve Google ile giriş), girenin ilerlemesi (users/{uid}/d), yarışma odası (live.js),
// gerçek kişilerle lig (lig.js), sahibin herkese gönderdiği Pro ayarları (config/pro), tek kullanımlık Pro kodları (kodlar) ve indirim kodları (indirim),
// arkadaşla ortak seri (ortak) ve kapalı telefona gidecek bildirimlerin listesi (bildirim).
// index.html bu dosyayı window.KSFB üzerinden tanır: KSFB.init(KS) çağrılınca
// KS.FB ayarlanır, Profil > Ayarlar > Hesap ekranı buradaki accountHTML()'i, Yarışma odası render()'ı gösterir.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import {
  getAuth, initializeAuth, indexedDBLocalPersistence, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  sendPasswordResetEmail, sendEmailVerification, signOut, updateProfile,
  GoogleAuthProvider, signInWithPopup, setPersistence, browserLocalPersistence, connectAuthEmulator,
  deleteUser, EmailAuthProvider, reauthenticateWithCredential, reauthenticateWithPopup, linkWithPopup, unlink
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import { getFirestore, connectFirestoreEmulator, doc, getDoc, getDocFromServer, setDoc, collection, getDocs, deleteDoc, updateDoc, runTransaction, writeBatch, increment, documentId, serverTimestamp, query, where, limit, arrayUnion, FieldPath } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';
import { createLive } from './live.js';
import { createLig } from './lig.js';

// Web uygulaması yapılandırması. Bu değerler gizli değildir; erişimi Firebase kuralları korur.
const firebaseConfig = {
  apiKey: 'AIzaSyAZTGd1ixvItgV3akVNr0D52H7UoitQTwg',
  authDomain: 'tilotalk-68535.firebaseapp.com',
  projectId: 'tilotalk-68535',
  storageBucket: 'tilotalk-68535.firebasestorage.app',
  messagingSenderId: '595621030604',
  appId: '1:595621030604:web:098e5b49994f7ec0ed7069'
};

const app = initializeApp(firebaseConfig);
// App Store sürümünde (Capacitor) giriş penceresi yoktur; getAuth orada Google'ın penceresini bekleyip takılır.
const NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const auth = NATIVE ? initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] }) : getAuth(app);
auth.languageCode = 'tr';
if (!NATIVE) setPersistence(auth, browserLocalPersistence).catch(() => {});
const db = getFirestore(app);

// Yalnızca geliştirme: http://localhost:…/?emu ile yerel Firebase emülatörlerine bağlanır.
if (location.hostname === 'localhost' && new URLSearchParams(location.search).has('emu')) {
  connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, 'localhost', 8080);
}

// Davet bağlantısı (?oda=KOD): kodu sakla, adres çubuğundan kaldır; giriş ve ilk açılış bitince katılınır.
{
  const u = new URL(location.href), c = u.searchParams.get('oda');
  const o = u.searchParams.get('ortak');
  if (o) {
    sessionStorage.setItem('tt_ortak', o);
    u.searchParams.delete('ortak'); u.hash = 'seri';
    history.replaceState(null, '', u.pathname + u.search + u.hash);
  }
  if (c) {
    sessionStorage.setItem('tt_oda', c);
    u.searchParams.delete('oda'); u.hash = 'canli';
    history.replaceState(null, '', u.pathname + u.search + u.hash);
  }
}

let KS = null, user = null, started = false, live = null;

const ERR = {
  'auth/invalid-email': 'E-posta adresi geçersiz.',
  'auth/missing-email': 'E-posta adresini yaz.',
  'auth/missing-password': 'Şifreni yaz.',
  'auth/weak-password': 'Şifre en az 6 karakter olmalı.',
  'auth/email-already-in-use': 'Bu e-posta ile zaten bir hesap var. Giriş yapmayı dene.',
  'auth/invalid-credential': 'E-posta ya da şifre yanlış.',
  'auth/wrong-password': 'E-posta ya da şifre yanlış.',
  'auth/user-not-found': 'Bu e-posta ile bir hesap yok.',
  'auth/too-many-requests': 'Çok fazla deneme yapıldı. Biraz sonra tekrar dene.',
  'auth/network-request-failed': 'İnternet bağlantısı yok gibi görünüyor.',
  'auth/popup-closed-by-user': 'Google penceresi kapatıldı.',
  'auth/cancelled-popup-request': 'Google penceresi kapatıldı.',
  'auth/popup-blocked': 'Tarayıcı Google penceresini engelledi. Açılır pencerelere izin ver.',
  'auth/operation-not-allowed': 'Bu giriş yöntemi henüz açılmadı.',
  'auth/unauthorized-domain': 'Bu adres Firebase’de izinli değil.',
  'auth/configuration-not-found': 'Hesaplar henüz açılmadı. Biraz sonra tekrar dene.'
};
const msg = e => ERR[e && e.code] || 'Bir sorun çıktı. Tekrar dene.';

const val = id => (document.getElementById(id) || {}).value || '';
const setErr = t => { const el = document.getElementById('fbErr'); if (el) { el.textContent = t || ''; el.hidden = !t; } };
const busy = on => document.querySelectorAll('#fbForm button,.ob4 .chbar button').forEach(b => { b.disabled = on; });

function refresh() { if (KS) try { KS.refresh(); } catch (e) {} }

function accountHTML() {
  const { esc, ic } = KS;
  if (user) {
    const name = user.displayName || (user.email || '').split('@')[0];
    const ver = user.emailVerified || (user.providerData || []).some(p => p.providerId === 'google.com');
    return `<div class="sr2"><span class="ti t-ok">${ic('user')}</span><span class="tx"><b>${esc(name)}</b><small>${esc(user.email || '')}${ver ? '' : ' · e-posta doğrulanmadı'}</small></span></div>
${ver ? '' : `<button class="sr2" data-act="fbverify"><span class="ti t-am">${ic('link')}</span><span class="tx"><b>Doğrulama e-postası gönder</b></span></button>`}
<button class="sr2" data-act="fbout"><span class="ti t-co">${ic('x')}</span><span class="tx"><b>Çıkış yap</b><small>İlerlemen bu cihazda kalır</small></span></button>
<button class="sr2" data-act="fbdel"><span class="ti t-co">${ic('user')}</span><span class="tx"><b style="color:var(--no)">Hesabı sil</b><small>Hesabın ve orada kayıtlı her şey silinir</small></span></button>`;
  }
  return `<button class="sr2" data-act="fbopen"><span class="ti t-sky">${ic('link')}</span><span class="tx"><b>Giriş yap ya da hesap aç</b><small>İlerlemen hesabına kaydedilir</small></span>${ic('next')}</button>`;
}

function openSheet(mode) {
  const { ic } = KS;
  const reg = mode === 'kayit';
  KS.sheet(`<button class="ib sm sh-x" data-act="closesheet" aria-label="Kapat">${ic('x')}</button>
<h2 style="font-size:22px;font-weight:900;margin:4px 0 6px">${reg ? 'Hesap aç' : 'Giriş yap'}</h2>
<p class="muted" style="margin:0 0 14px">${reg ? 'Birkaç saniye sürer.' : 'Tekrar hoş geldin!'}</p>
<form id="fbForm" onsubmit="return false" style="display:grid;gap:10px">
${reg && KS.CUR !== 'onb' ? '<input id="fbName" class="search" style="padding-left:16px;background-image:none" autocomplete="name" maxlength="24" placeholder="Adın" aria-label="Adın">' : ''}
<input id="fbMail" class="search" style="padding-left:16px;background-image:none" type="email" autocomplete="email" inputmode="email" placeholder="E-posta" aria-label="E-posta">
<input id="fbPass" class="search" style="padding-left:16px;background-image:none" type="password" autocomplete="${reg ? 'new-password' : 'current-password'}" placeholder="Şifre${reg ? ' (en az 6 karakter)' : ''}" aria-label="Şifre">
${KS.rizaRow()}
<p id="fbErr" role="alert" hidden style="color:var(--no);font-weight:700;font-size:14px;margin:0"></p>
<button class="btn pri wide" data-act="${reg ? 'fbsignup' : 'fblogin'}">${reg ? 'Hesap aç' : 'Giriş yap'}</button>
${KS.nat ? '' : '<button class="btn wide" data-act="fbgoogle">Google ile devam et</button>'}
${reg ? '' : '<button class="btn wide" data-act="fbreset" style="box-shadow:none;background:none;min-height:36px">Şifremi unuttum</button>'}
<button class="btn wide" data-act="fbmode" data-m="${reg ? 'giris' : 'kayit'}" style="box-shadow:none;background:none;min-height:36px">${reg ? 'Zaten hesabın var mı? Giriş yap' : 'Hesabın yok mu? Hesap aç'}</button>
</form>`);
  // kullanıcı bu arada bir kutuya dokunduysa imleç yerinde kalır
  setTimeout(() => { const f = document.getElementById(reg && KS.CUR !== 'onb' ? 'fbName' : 'fbMail'), g = document.getElementById('fbForm'); if (f && !g.contains(document.activeElement)) f.focus(); }, 60);
}

// Hesap ancak açık rıza kutusu işaretliyken açılır (index.html, 05d_yasal.js).
let RUN = 0;
const GONE = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled']);
async function run(fn, ok, win) {
  if (!KS.rizaOk()) return setErr('Devam etmek için kutuyu işaretle.');
  const t = ++RUN;
  setErr(''); busy(true);
  // Google penceresinden vazgeçilince bazı telefonlar haber vermez: uygulamaya dönülünce tuşlar yeniden açılır, gecikse de giriş yine tamamlanır.
  let tm = 0;
  const free = () => { if (!document.hidden) { clearTimeout(tm); tm = setTimeout(() => { if (t === RUN) busy(false); }, 900); } };
  if (win) { for (const e of ['focus', 'pageshow']) addEventListener(e, free); document.addEventListener('visibilitychange', free); document.addEventListener('pointerdown', free, true); }
  // Bu sırada "Bu telefondaki ilerleme senin mi?" sorusu açılmış olabilir, o açık kalır.
  try { await fn(); if (ok) KS.toast(ok); if (document.getElementById('fbForm')) KS.closeSheet(); refresh(); }
  catch (e) { if (t === RUN) setErr(win && GONE.has(e && e.code) ? '' : msg(e)); }
  finally {
    clearTimeout(tm);
    if (win) { for (const e of ['focus', 'pageshow']) removeEventListener(e, free); document.removeEventListener('visibilitychange', free); document.removeEventListener('pointerdown', free, true); }
    if (t === RUN) busy(false);
  }
}

const act = {
  fbopen: () => openSheet('giris'),
  fbmode: b => openSheet(b.dataset.m),
  fblogin: () => run(() => signInWithEmailAndPassword(auth, val('fbMail').trim(), val('fbPass')), 'Giriş yapıldı'),
  fbsignup: () => run(async () => {
    const c = await createUserWithEmailAndPassword(auth, val('fbMail').trim(), val('fbPass'));
    const n = val('fbName').trim();
    if (n) { await updateProfile(c.user, { displayName: n }); if (!KS.S.prof.name) { KS.S.prof.name = n; KS.save(); } }
    sendEmailVerification(c.user).catch(() => {});
    user = c.user;
  }, 'Hesabın açıldı. Doğrulama e-postası gönderildi.'),
  fbgoogle: () => run(() => signInWithPopup(auth, new GoogleAuthProvider()), 'Google ile giriş yapıldı', 1),
  fbreset: async () => {
    const m = val('fbMail').trim();
    if (!m) return setErr('Önce e-posta adresini yaz.');
    setErr(''); busy(true);
    try { await sendPasswordResetEmail(auth, m); KS.toast('Şifre sıfırlama e-postası gönderildi'); KS.closeSheet(); }
    catch (e) { setErr(msg(e)); } finally { busy(false); }
  },
  fbverify: async () => {
    try { await sendEmailVerification(auth.currentUser); KS.toast('Doğrulama e-postası gönderildi'); }
    catch (e) { KS.toast(msg(e)); }
  },
  fbdel: () => {
    const { ic } = KS, u = auth.currentUser;
    if (!u) return;
    KS.sheet(`<h2 style="font-size:22px;font-weight:900;margin:6px 0">Hesabın silinsin mi?</h2>
<p class="muted" style="margin:0 0 14px">E-posta adresin, hesabına kaydedilen ilerlemen, lig ve yarış kayıtların silinir. Geri alınamaz. Bu telefondaki ilerlemen kalır.</p>
<form id="fbForm" onsubmit="return false" style="display:grid;gap:10px">
${hasPass(u) ? '<input id="fbPass" class="search" style="padding-left:16px;background-image:none" type="password" autocomplete="current-password" placeholder="Şifreni yaz" aria-label="Şifre">' : '<p class="muted" style="margin:0;font-size:14px">Önce Google hesabını bir kez daha seçmen istenecek.</p>'}
<p id="fbErr" role="alert" hidden style="color:var(--no);font-weight:700;font-size:14px;margin:0"></p>
<button class="btn pri wide" style="background:var(--no);box-shadow:none" data-act="fbdelok">Hesabı sil</button>
<button class="btn wide" data-act="closesheet">Vazgeç</button></form>`);
  },
  fbdelok: async () => {
    const u = auth.currentUser;
    if (!u) return;
    if (hasPass(u) && !val('fbPass')) return setErr('Şifreni yaz.');
    setErr(''); busy(true);
    try {
      if (hasPass(u)) await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, val('fbPass')));
      else await reauthenticateWithPopup(u, new GoogleAuthProvider());
      KS.hesapSil(0); // bundan sonra hesaba bir şey yazılmaz
      await Promise.all([KS.lig.quit(), live.sweep(true), ortQuit(u.uid)]);
      for (const k of PARTS) await deleteDoc(part(u.uid, k)).catch(e => { if (e.code !== 'permission-denied') throw e; });
      await deleteUser(u);
      KS.hesapSil(1); KS.closeSheet(); KS.toast('Hesabın silindi'); refresh();
    } catch (e) { setErr(msg(e)); } finally { busy(false); }
  },
  fbout: async () => { try { await KS.hesapSon(); await signOut(auth); KS.toast('Çıkış yapıldı'); } catch (e) { KS.toast(msg(e)); } }
};

/* ---------- girenin ilerlemesi: users/{uid}/d/{bölüm} ----------
   Neyin ne zaman yazılacağına ve iki cihazın nasıl birleşeceğine index.html karar verir (01c_esitle.js); burası yalnızca okur ve yazar. */
const PARTS = ['v6m', 'v6pic', ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => 'v6b' + k)];
const part = (uid, k) => doc(db, 'users', uid, 'd', k);
const hasPass = u => (u.providerData || []).some(p => p.providerId === 'password');
const soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('late')), ms))]);
const store = uid => ({
  doc: path => {
    const r = part(uid, path.split('/').pop());
    return {
      get: async () => { const s = await soon(getDocFromServer(r), 10000); return { exists: s.exists(), data: () => s.data(), metadata: s.metadata }; },
      set: async o => { if (navigator.onLine === false) throw new Error('net'); await soon(setDoc(r, o), 12000); }
    };
  }
});

function render() { return live ? live.render() : ''; }

/* ---------- Pro ayarları: config/pro = { c: ayarlar (JSON), t: gönderildiği an } ----------
   Herkes okur; yalnızca sahip kodunu bilen hesap yazabilir (owners/{uid}, firestore.rules). */
const cfgRef = () => doc(db, 'config', 'pro');
let cfgAt = 0;
async function readCfg() {
  if (!KS.cfgTake || Date.now() - cfgAt < 6e5) return;
  cfgAt = Date.now();
  try { const s = await getDoc(cfgRef()); if (s.exists()) KS.cfgTake(s.data().c); } catch (e) { cfgAt = 0; }
  if (KS.kodCheck) KS.kodCheck();
}
// 'ok' | 'login' (hesap yok) | 'code' (bu hesap henüz sahip değil) | 'rules' (Firebase kuralları eski) | 'net'
async function sendCfg(json, t, k) {
  if (!user) return 'login';
  if (navigator.onLine === false) return 'net';
  const late = new Promise((_, no) => setTimeout(() => no(new Error('late')), 15000));
  try {
    if (k) await Promise.race([setDoc(doc(db, 'owners', user.uid), { k }), late]);
    await Promise.race([setDoc(cfgRef(), { c: json, t }), late]);
    return 'ok';
  } catch (e) { return e && e.code === 'permission-denied' ? (k ? 'rules' : 'code') : 'net'; }
}

/* ---------- Pro kodları ve indirim kodları ----------
   h: kodun özeti (belgenin adı), d: bu telefonun özeti. Dönen r: 'ok' | 'dolu' (başkası kullandı) | 'yok' | 'net' | 'rules' ve indirimde 'kapali' | 'bitti' */
const inTime = (p, ms = 15000) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('late')), ms))]);
const why = e => e && e.code === 'permission-denied' ? 'rules' : 'net';
const kodRef = h => doc(db, 'kodlar', h), indRef = h => doc(db, 'indirim', h);
const kodSt = (s, d) => ({ r: s.data().d === d ? 'ok' : 'dolu', t: s.data().t ? s.data().t.toMillis() : Date.now() });
// koda yalnızca bakar, kullanmaz
async function kodBak(h, d) {
  try { const s = await inTime(getDoc(kodRef(h))); return s.exists() ? kodSt(s, d) : { r: 'yok' }; } catch (e) { return { r: why(e) }; }
}
// kodu bu telefona bağlar. İki telefon aynı anda denerse kurallar yalnızca ilkini kabul eder
async function kodAl(h, d) {
  const o = await kodBak(h, d);
  if (o.r !== 'yok') return o;
  try { await inTime(setDoc(kodRef(h), { d, t: serverTimestamp() })); return { r: 'ok', t: Date.now() }; }
  catch (e) { const n = await kodBak(h, d); return n.r === 'yok' ? { r: why(e) } : n; }
}
const indOk = x => !x.a ? 'kapali' : x.b && Date.now() >= x.b ? 'bitti' : 'ok';
const indUse = (h, x, d) => doc(db, 'indirim', h, 'kullanan', x.t + '_' + d);
async function indBak(h) {
  try { const s = await inTime(getDoc(indRef(h))); return s.exists() ? { r: indOk(s.data()), x: s.data() } : { r: 'yok' }; } catch (e) { return { r: why(e) }; }
}
async function indAl(h, d) {
  try {
    return await inTime(runTransaction(db, async tr => {
      const s = await tr.get(indRef(h));
      if (!s.exists()) return { r: 'yok' };
      const x = s.data(), k = indOk(x), u = indUse(h, x, d);
      if (k !== 'ok') return { r: k };
      if ((await tr.get(u)).exists()) return { r: 'ok', x };
      if (x.m && x.n >= x.m) return { r: 'dolu' };
      tr.set(u, { t: serverTimestamp() });
      tr.update(indRef(h), { n: x.n + 1, l: d });
      return { r: 'ok', x };
    }));
  } catch (e) { return { r: why(e) }; }
}
// sahibin işleri: hesap sahip olarak henüz tanınmıyorsa pf() kanıtı bir kez yazılır. 'ok' | 'login' | 'net' | 'rules' | 'code' (bu cihaz sahip kodunu bilmiyor)
async function asOwner(fn, pf) {
  if (!user) return { r: 'login' };
  if (navigator.onLine === false) return { r: 'net' };
  try { return { r: 'ok', v: await inTime(fn()) }; } catch (e) { if (why(e) !== 'rules') return { r: 'net' }; }
  const k = await pf();
  if (!k) return { r: 'code' };
  try { await inTime(setDoc(doc(db, 'owners', user.uid), { k })); return { r: 'ok', v: await inTime(fn()) }; } catch (e) { return { r: why(e) }; }
}
const kodSil = (h, pf) => asOwner(() => deleteDoc(kodRef(h)), pf);
const indList = pf => asOwner(async () => (await getDocs(collection(db, 'indirim'))).docs.map(s => ({ h: s.id, ...s.data() })), pf);
const indNew = (h, x, pf) => asOwner(async () => { if ((await getDoc(indRef(h))).exists()) return 'var'; await setDoc(indRef(h), { ...x, n: 0, a: true, l: '' }); return ''; }, pf);
const indSet = (h, a, pf) => asOwner(() => updateDoc(indRef(h), { a }), pf);
const indDel = (h, pf) => asOwner(() => deleteDoc(indRef(h)), pf);

/* ---------- arkadaşla ortak seri: ortak/{kod} = { u: [iki kişinin hesabı], m: { uid: { n, a, d, c } }, t: birleştikleri gün } ----------
   Ortak seri burada tutulmaz: her telefon iki satırdan kendisi hesaplar (index.html, 05h_ortak.js). Dönen r: 'ok' | 'login' | 'yok' | 'dolu' | 'ben' | 'rules' | 'net' */
const ortRef = k => doc(db, 'ortak', k), ortMe = () => new FieldPath('m', user.uid);
async function ort(fn) {
  if (!user) return { r: 'login' };
  if (navigator.onLine === false) return { r: 'net' };
  try { return { r: 'ok', ...(await inTime(fn(user.uid))) }; } catch (e) { return { r: why(e) }; }
}
const ortList = () => ort(async u => ({ l: (await getDocs(query(collection(db, 'ortak'), where('u', 'array-contains', u), limit(20)))).docs.map(s => ({ k: s.id, ...s.data() })) }));
const ortNew = (k, row) => ort(async u => { await setDoc(ortRef(k), { u: [u], m: { [u]: row }, t: 0 }); });
const ortBak = k => ort(async u => { const s = await getDoc(ortRef(k)); if (!s.exists()) return { r: 'yok' }; const d = s.data(); return { r: d.u.includes(u) ? 'ben' : d.u.length > 1 ? 'dolu' : 'ok', d }; });
const ortGir = (k, row, t) => ort(async () => { await updateDoc(ortRef(k), 'u', arrayUnion(user.uid), ortMe(), row, 't', t); });
const ortYaz = (ks, row) => ort(async () => { await Promise.all(ks.map(k => updateDoc(ortRef(k), ortMe(), row).catch(e => { if (e.code !== 'not-found' && e.code !== 'permission-denied') throw e; }))); });
const ortSil = k => ort(async () => { await deleteDoc(ortRef(k)); });
async function ortQuit(u) {
  const s = await getDocs(query(collection(db, 'ortak'), where('u', 'array-contains', u), limit(20))).catch(e => { if (e.code !== 'permission-denied') throw e; });
  if (s) await Promise.all(s.docs.map(d => deleteDoc(d.ref)));
}

/* ---------- kapalı telefona bildirim: bildirim/{adresin özeti} ----------
   Liste, uygulama kapanırken yazılır; bu yüzden sayfa gittikten sonra da tamamlanan düz bir istek kullanılır (keepalive). Hesap gerekmez. */
const REST = (location.hostname === 'localhost' && new URLSearchParams(location.search).has('emu') ? 'http://localhost:8080' : 'https://firestore.googleapis.com') + `/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents/`;
const hex = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(x => x.toString(16).padStart(2, '0')).join('');
// { k: göndericinin açık anahtarı ya da '', t: son çalıştığı an ya da 0 }; internet yoksa null
async function bilBak() {
  try {
    const [a, b] = await inTime(Promise.all([getDoc(doc(db, 'config', 'push')), getDoc(doc(db, 'config', 'nabiz'))]));
    return { k: a.exists() ? a.data().k : '', t: b.exists() ? b.data().t : 0 };
  } catch (e) { return why(e) === 'rules' ? { k: '', t: 0, old: 1 } : null; }
}
async function bilYaz(sub, h, l) {
  const s = sub.toJSON(), now = Date.now(), v = { e: s.endpoint, p: s.keys.p256dh, a: s.keys.auth, l: JSON.stringify(l) }, n = l.find(x => x.t > now);
  const fields = { n: { integerValue: String(n ? n.t : 0) }, z: { integerValue: String(now) }, t: { integerValue: String(now) } };
  for (const k in v) fields[k] = { stringValue: v[k] };
  const r = await fetch(`${REST}bildirim/${h}?key=${firebaseConfig.apiKey}`, { method: 'PATCH', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ fields }) });
  return r.ok;
}
const bilSil = h => fetch(`${REST}bildirim/${h}?key=${firebaseConfig.apiKey}`, { method: 'DELETE', keepalive: true }).then(r => r.ok);
const bilKey = (x, pf) => asOwner(() => setDoc(doc(db, 'config', 'push'), x), pf);

/* ---------- kullanım sayıları: olcum/{gün} = { n, a, s, l, p, r1, r7, r30 } ----------
   Kim olduğu yazılmaz, yalnızca sayaç artar (index.html, 10j_olcum.js). r = { gün: { sayaç: kaç } } */
async function olcAdd(r) {
  const b = writeBatch(db);
  for (const d in r) { const o = {}; for (const k in r[d]) o[k] = increment(r[d][k]); b.set(doc(db, 'olcum', String(d)), o, { merge: true }); }
  await inTime(b.commit());
  return true;
}
const olcAll = pf => asOwner(async () => { const o = {}; (await getDocs(query(collection(db, 'olcum'), where(documentId(), '>=', String(Math.floor(Date.now() / 864e5) - 398)), limit(400)))).forEach(s => { o[s.id] = s.data(); }); return o; }, pf);

/* ---------- şikâyetler: sikayet/{rastgele numara} = { k: 'lig' | 'tilo', x: yazı, t: an } ----------
   Şikâyet edenin kim olduğu yazılmaz; yalnızca sahip okur ve siler. */
async function sikYaz(k, x) { await inTime(setDoc(doc(collection(db, 'sikayet')), { k, x: String(x).slice(0, 600), t: serverTimestamp() })); return true; }
const sikAl = pf => asOwner(async () => (await getDocs(query(collection(db, 'sikayet'), limit(200)))).docs.map(s => { const d = s.data(); return { id: s.id, k: d.k, x: d.x, t: d.t ? d.t.toMillis() : 0 }; }).sort((a, b) => b.t - a.t), pf);
const sikSil = (id, pf) => asOwner(() => deleteDoc(doc(db, 'sikayet', id)), pf);

/* ---------- Firebase kurallarını sahibin adına yükleme ----------
   Sahip, projeyi kurduğu Google hesabını seçer ve Firebase iznini verir. İzin yalnızca bu birkaç saniye bellekte durur, hiçbir yere yazılmaz.
   Google izni olmayan hiç kimse bununla bir şey değiştiremez: kapıyı uygulama değil, Google tutar.
   Dönen: 'ok' | 'login' | 'vaz' (pencere kapandı) | 'pencere' (açılamadı) | 'hesap' (başka Google hesabı) | 'izin' (Firebase izni yok) | 'metin' (kurallar kabul edilmedi) | 'net' */
const RULES = 'https://firebaserules.googleapis.com/v1/', PRJ = 'projects/' + firebaseConfig.projectId, REL = PRJ + '/releases/cloud.firestore';
async function gToken() {
  const u = auth.currentUser, g = new GoogleAuthProvider(), has = (u.providerData || []).some(p => p.providerId === 'google.com');
  g.addScope('https://www.googleapis.com/auth/firebase');
  g.setCustomParameters({ prompt: 'select_account' });
  try {
    const c = await (has ? reauthenticateWithPopup(u, g) : linkWithPopup(u, g));
    // e-postayla açılmış hesap olduğu gibi kalsın
    if (!has) await unlink(u, 'google.com').catch(() => {});
    return GoogleAuthProvider.credentialFromResult(c).accessToken;
  } catch (e) {
    // bu Google hesabı TiloTalk'ta ayrı bir hesap: izin yine de geldi
    const c = !has && e && e.code === 'auth/credential-already-in-use' ? GoogleAuthProvider.credentialFromError(e) : null;
    if (c && c.accessToken) return c.accessToken;
    throw e;
  }
}
async function kurYaz(text) {
  if (!auth.currentUser) return 'login';
  if (!/^\s*(\/\/.*\n|\s)*rules_version/.test(text) || !text.includes('match /olcum/')) return 'metin';
  let t;
  try { t = await gToken(); } catch (e) {
    const c = (e && e.code) || '';
    return /popup-closed|cancelled-popup|user-cancelled/.test(c) ? 'vaz' : /popup-blocked|operation-not-supported/.test(c) ? 'pencere' : /user-mismatch/.test(c) ? 'hesap' : /network/.test(c) ? 'net' : 'izin';
  }
  if (!t) return 'izin';
  const ask = async (m, p, b) => { const r = await inTime(fetch(RULES + p, { method: m, headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: b && JSON.stringify(b) })); return { s: r.status, j: await r.json().catch(() => ({})) }; };
  const no = s => s === 400 ? 'metin' : s === 401 || s === 403 ? 'izin' : 'net';
  try {
    const a = await ask('GET', REL);
    if (a.s !== 200 && a.s !== 404) return no(a.s);
    const n = await ask('POST', PRJ + '/rulesets', { source: { files: [{ name: 'firestore.rules', content: text }] } });
    if (n.s !== 200 || !n.j.name) return no(n.s);
    const release = { name: REL, rulesetName: n.j.name };
    const r = a.s === 404 ? await ask('POST', PRJ + '/releases', release) : await ask('PATCH', REL, { release });
    return r.s === 200 ? 'ok' : no(r.s);
  } catch (e) { return 'net'; }
}

const FB = { ready: true, kurYaz, sikYaz, sikAl, sikSil, olcAdd, olcAll, ortList, ortNew, ortBak, ortGir, ortYaz, ortSil, bilBak, bilYaz, bilSil, bilKey, hex, accountHTML, act, render, auth, sendCfg, kodBak, kodAl, kodSil, indBak, indAl, indList, indNew, indSet, indDel, login: () => openSheet('giris'), google: () => act.fbgoogle(), out: () => act.fbout(), get user() { return user; } };

function init(ks) {
  if (started || !ks) return;
  started = true; KS = ks;
  live = createLive({ db, KS, getUser: () => user, openLogin: () => openSheet('giris') });
  Object.assign(act, live.act);
  KS.FB = FB;
  if (KS.lig) KS.lig.on(createLig({ db, KS, getUser: () => user }));
  onAuthStateChanged(auth, u => { user = u; refresh(); live.onUser(u); if (KS.lig) KS.lig.user(); KS.hesap(u ? store(u.uid) : null, u && u.uid, u && u.displayName); if (KS.ortak) KS.ortak(); });
  for (const e of ['hashchange', 'ttsayfa']) addEventListener(e, () => { live.pending(); live.moved(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) readCfg(); });
  readCfg();
  if (KS.bildirim) KS.bildirim();
  refresh();
}

// playing: canlı yarış sürüyor mu? askLeave: çıkmadan önce üzgün Tilo sorar (index.html geri tuşunda ve alt menüde kullanır).
window.KSFB = { init, act, playing: () => !!(live && live.playing()), full: () => !!(live && live.full()), askLeave: to => live && live.askLeave(to) };
// index.html KSFB.init'i açılışın sonunda çağırır; bu dosya daha geç yüklenirse kendimiz başlatırız.
if (window.KS && window.KS.S && window.KS.W && window.KS.W.length) init(window.KS);
