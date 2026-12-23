// TiloTalk: Firebase Authentication (e-posta/şifre ve Google ile giriş), yarışma odası (Firestore, live.js), gerçek kişilerle lig (lig.js)
// ve sahibin herkese gönderdiği Pro ayarları (config/pro).
// index.html bu dosyayı window.KSFB üzerinden tanır: KSFB.init(KS) çağrılınca
// KS.FB ayarlanır, Profil > Ayarlar > Hesap ekranı buradaki accountHTML()'i, Yarışma odası render()'ı gösterir.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  sendPasswordResetEmail, sendEmailVerification, signOut, updateProfile,
  GoogleAuthProvider, signInWithPopup, setPersistence, browserLocalPersistence, connectAuthEmulator
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import { getFirestore, connectFirestoreEmulator, doc, getDoc, setDoc } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';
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
const auth = getAuth(app);
auth.languageCode = 'tr';
setPersistence(auth, browserLocalPersistence).catch(() => {});
const db = getFirestore(app);

// Yalnızca geliştirme: http://localhost:…/?emu ile yerel Firebase emülatörlerine bağlanır.
if (location.hostname === 'localhost' && new URLSearchParams(location.search).has('emu')) {
  connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, 'localhost', 8080);
}

// Davet bağlantısı (?oda=KOD): kodu sakla, adres çubuğundan kaldır; giriş ve ilk açılış bitince katılınır.
{
  const u = new URL(location.href), c = u.searchParams.get('oda');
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
const busy = on => document.querySelectorAll('#fbForm button').forEach(b => { b.disabled = on; });

function refresh() { if (KS) try { KS.refresh(); } catch (e) {} }

function accountHTML() {
  const { esc, ic } = KS;
  if (user) {
    const name = user.displayName || (user.email || '').split('@')[0];
    const ver = user.emailVerified || (user.providerData || []).some(p => p.providerId === 'google.com');
    return `<div class="sr2"><span class="ti t-ok">${ic('user')}</span><span class="tx"><b>${esc(name)}</b><small>${esc(user.email || '')}${ver ? '' : ' · e-posta doğrulanmadı'}</small></span></div>
${ver ? '' : `<button class="sr2" data-act="fbverify"><span class="ti t-am">${ic('link')}</span><span class="tx"><b>Doğrulama e-postası gönder</b></span></button>`}
<button class="sr2" data-act="fbout"><span class="ti t-co">${ic('x')}</span><span class="tx"><b>Çıkış yap</b><small>İlerlemen bu cihazda kalır</small></span></button>`;
  }
  return `<button class="sr2" data-act="fbopen"><span class="ti t-sky">${ic('link')}</span><span class="tx"><b>Giriş yap ya da hesap aç</b><small>E-posta ya da Google ile</small></span>${ic('next')}</button>`;
}

function openSheet(mode) {
  const { ic } = KS;
  const reg = mode === 'kayit';
  KS.sheet(`<button class="ib sm sh-x" data-act="closesheet" aria-label="Kapat">${ic('x')}</button>
<h2 style="font-size:22px;font-weight:900;margin:4px 0 6px">${reg ? 'Hesap aç' : 'Giriş yap'}</h2>
<p class="muted" style="margin:0 0 14px">${reg ? 'Birkaç saniye sürer.' : 'Tekrar hoş geldin!'}</p>
<form id="fbForm" onsubmit="return false" style="display:grid;gap:10px">
${reg ? '<input id="fbName" class="search" style="padding-left:16px;background-image:none" autocomplete="name" maxlength="24" placeholder="Adın" aria-label="Adın">' : ''}
<input id="fbMail" class="search" style="padding-left:16px;background-image:none" type="email" autocomplete="email" inputmode="email" placeholder="E-posta" aria-label="E-posta">
<input id="fbPass" class="search" style="padding-left:16px;background-image:none" type="password" autocomplete="${reg ? 'new-password' : 'current-password'}" placeholder="Şifre${reg ? ' (en az 6 karakter)' : ''}" aria-label="Şifre">
<p id="fbErr" role="alert" hidden style="color:var(--no);font-weight:700;font-size:14px;margin:0"></p>
<button class="btn pri wide" data-act="${reg ? 'fbsignup' : 'fblogin'}">${reg ? 'Hesap aç' : 'Giriş yap'}</button>
<button class="btn wide" data-act="fbgoogle">Google ile devam et</button>
${reg ? '' : '<button class="btn wide" data-act="fbreset" style="box-shadow:none;background:none;min-height:36px">Şifremi unuttum</button>'}
<button class="btn wide" data-act="fbmode" data-m="${reg ? 'giris' : 'kayit'}" style="box-shadow:none;background:none;min-height:36px">${reg ? 'Zaten hesabın var mı? Giriş yap' : 'Hesabın yok mu? Hesap aç'}</button>
</form>`);
  // kullanıcı bu arada bir kutuya dokunduysa imleç yerinde kalır
  setTimeout(() => { const f = document.getElementById(reg ? 'fbName' : 'fbMail'), g = document.getElementById('fbForm'); if (f && !g.contains(document.activeElement)) f.focus(); }, 60);
}

async function run(fn, ok) {
  setErr(''); busy(true);
  try { await fn(); if (ok) KS.toast(ok); KS.closeSheet(); refresh(); }
  catch (e) { setErr(msg(e)); }
  finally { busy(false); }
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
  fbgoogle: () => run(() => signInWithPopup(auth, new GoogleAuthProvider()), 'Google ile giriş yapıldı'),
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
  fbout: async () => { try { await signOut(auth); KS.toast('Çıkış yapıldı'); } catch (e) { KS.toast(msg(e)); } }
};

function render() { return live ? live.render() : ''; }

/* ---------- Pro ayarları: config/pro = { c: ayarlar (JSON), t: gönderildiği an } ----------
   Herkes okur; yalnızca sahip kodunu bilen hesap yazabilir (owners/{uid}, firestore.rules). */
const cfgRef = () => doc(db, 'config', 'pro');
let cfgAt = 0;
async function readCfg() {
  if (!KS.cfgTake || Date.now() - cfgAt < 3 * 36e5) return;
  cfgAt = Date.now();
  try { const s = await getDoc(cfgRef()); if (s.exists()) KS.cfgTake(s.data().c); } catch (e) { cfgAt = 0; }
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

const FB = { ready: true, accountHTML, act, render, auth, sendCfg, login: () => openSheet('giris'), get user() { return user; } };

function init(ks) {
  if (started || !ks) return;
  started = true; KS = ks;
  live = createLive({ db, KS, getUser: () => user, openLogin: () => openSheet('giris') });
  Object.assign(act, live.act);
  KS.FB = FB;
  if (KS.lig) KS.lig.on(createLig({ db, KS, getUser: () => user }));
  onAuthStateChanged(auth, u => { user = u; refresh(); live.onUser(u); if (KS.lig) KS.lig.user(); });
  addEventListener('hashchange', () => live.pending());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) readCfg(); });
  readCfg();
  refresh();
}

// playing: canlı yarış sürüyor mu? askLeave: çıkmadan önce üzgün Tilo sorar (index.html geri tuşunda ve alt menüde kullanır).
window.KSFB = { init, act, playing: () => !!(live && live.playing()), askLeave: to => live && live.askLeave(to) };
// index.html KSFB.init'i açılışın sonunda çağırır; bu dosya daha geç yüklenirse kendimiz başlatırız.
if (window.KS && window.KS.S && window.KS.W && window.KS.W.length) init(window.KS);
