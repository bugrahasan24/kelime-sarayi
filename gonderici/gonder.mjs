// TiloTalk bildirim göndericisi: zamanı gelen hatırlatmaları kapalı telefonlara yollar (Web Push).
// GitHub Actions çalıştırır (.github/workflows/bildirim.yml). GitHub zamanlayıcısı geciktiği için bir çalışma 55 dakika açık kalır ve 5 dakikada bir bakar (TILO_DK). Dış paket kullanmaz.
// Tek gizli değer TILO_PUSH anahtarıdır. Onu sahip, uygulamadaki Sahip ayarları > Kapalı telefona bildirim sayfasında oluşturur;
// yalnızca GitHub'ın gizli değerlerinde durur, bu depoda ve Firebase'de yer almaz. Firebase'de açık anahtar ile kanıtın özeti vardır (config/push).
// Ne hatırlatılacağına telefon karar verir (index.html, 10h_bildirim.js): bildirim/{özet} belgesindeki listeyi o yazar, burası yalnızca zamanı geleni gönderir.
import { createECDH, createCipheriv, createHash, createPrivateKey, hkdfSync, randomBytes, sign } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const PROJECT = 'tilotalk-68535', API = 'AIzaSyAZTGd1ixvItgV3akVNr0D52H7UoitQTwg', SITE = 'https://bugrahasan24.github.io/kelime-sarayi/';
// Yalnızca geliştirme: yerel Firebase emülatörleri ve sahte bildirim sunucusu.
const EMU = process.env.TILO_EMU || '', PUSH_TO = EMU ? process.env.TILO_PUSH_TO || '' : '';
const FS = `${EMU ? `http://127.0.0.1:${EMU}` : 'https://firestore.googleapis.com'}/v1/projects/${PROJECT}/databases/(default)/documents`;
const ID = `${EMU ? 'http://127.0.0.1:9099/identitytoolkit.googleapis.com' : 'https://identitytoolkit.googleapis.com'}/v1/accounts`;
const HOSTS = /^(fcm\.googleapis\.com|[a-z0-9-]+\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com)$/;
const PAGE = 300, AHEAD = 2.5 * 6e4, OLD = 60 * 864e5;

const b64 = b => Buffer.from(b).toString('base64url'), un = s => Buffer.from(s, 'base64url');
const sha = s => createHash('sha256').update(s).digest('hex');

/* ---------- anahtar ---------- */
export function keys(secret) {
  const d = un(String(secret).trim());
  if (d.length !== 32) throw new Error('TILO_PUSH anahtarı eksik ya da yanlış yapıştırılmış.');
  const e = createECDH('prime256v1');
  e.setPrivateKey(d);
  const pub = e.getPublicKey(), t = b64(d);
  return {
    pub: b64(pub),
    key: createPrivateKey({ key: { kty: 'EC', crv: 'P-256', d: t, x: b64(pub.subarray(1, 33)), y: b64(pub.subarray(33)) }, format: 'jwk' }),
    proof: sha('tilotalk-gonderici|' + t), pass: sha('tilotalk-sifre|' + t)
  };
}

/* ---------- Web Push: RFC 8291 (şifreleme) ve RFC 8292 (VAPID) ---------- */
export function encrypt(text, p256dh, auth) {
  const ua = un(p256dh), e = createECDH('prime256v1'), as = e.generateKeys(), salt = randomBytes(16);
  const ikm = Buffer.from(hkdfSync('sha256', e.computeSecret(ua), un(auth), Buffer.concat([Buffer.from('WebPush: info\0'), ua, as]), 32));
  const cek = Buffer.from(hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16));
  const nonce = Buffer.from(hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: nonce\0'), 12));
  const c = createCipheriv('aes-128-gcm', cek, nonce), size = Buffer.alloc(4);
  size.writeUInt32BE(4096);
  return Buffer.concat([salt, size, Buffer.from([as.length]), as, c.update(Buffer.concat([Buffer.from(text), Buffer.from([2])])), c.final(), c.getAuthTag()]);
}
export function vapid(origin, k, now = Date.now()) {
  const h = b64(JSON.stringify({ typ: 'JWT', alg: 'ES256' })) + '.' + b64(JSON.stringify({ aud: origin, exp: Math.floor(now / 1e3) + 12 * 3600, sub: SITE }));
  return `vapid t=${h}.${b64(sign('sha256', Buffer.from(h), { key: k.key, dsaEncoding: 'ieee-p1363' }))}, k=${k.pub}`;
}
async function push(d, x, k, now) {
  const u = new URL(d.e);
  if (u.protocol !== 'https:' || !HOSTS.test(u.hostname)) return 410;
  const r = await fetch(PUSH_TO ? PUSH_TO + u.pathname : d.e, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
    headers: { authorization: vapid(u.origin, k, now), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: String(Math.max(60, Math.min(14400, Math.round((x.e - now) / 1e3)))), urgency: 'normal', topic: 'tilo-' + String(x.k).replace(/\W/g, '').slice(0, 20) },
    body: encrypt(JSON.stringify({ k: x.k, b: x.b, m: x.m, u: x.u, t: x.t, c: x.c }), d.p, d.a)
  });
  return r.status;
}

/* ---------- Firebase ---------- */
async function call(url, o = {}) {
  const r = await fetch(url, { ...o, signal: AbortSignal.timeout(20000) }), j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error((j.error || (j[0] || {}).error || {}).message || 'HTTP ' + r.status), { status: r.status });
  return j;
}
const post = (url, body, token, method = 'POST') => call(url, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body) });
const plain = f => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, 'integerValue' in v ? +v.integerValue : v.stringValue]));
// Göndericinin kendi hesabı: adresi ve şifresi anahtardan çıkar, ilk çalışmada açılır.
async function login(k) {
  const c = { email: `gonderici-${sha(k.pub).slice(0, 16)}@${PROJECT}.firebaseapp.com`, password: k.pass, returnSecureToken: true };
  const r = await post(`${ID}:signInWithPassword?key=${API}`, c).catch(() => post(`${ID}:signUp?key=${API}`, c));
  await post(`${FS}/gonderici/${r.localId}`, { fields: { k: { stringValue: k.proof } } }, r.idToken, 'PATCH');
  return r.idToken;
}
const find = (token, field, from, to) => post(`${FS}:runQuery`, { structuredQuery: {
  from: [{ collectionId: 'bildirim' }], orderBy: [{ field: { fieldPath: field }, direction: 'ASCENDING' }], limit: PAGE,
  where: { compositeFilter: { op: 'AND', filters: [['GREATER_THAN', from], ['LESS_THAN_OR_EQUAL', to]].map(([op, v]) => ({ fieldFilter: { field: { fieldPath: field }, op, value: { integerValue: String(v) } } })) } }
} }, token).then(a => a.filter(x => x.document).map(x => ({ name: x.document.name, at: x.document.updateTime, ...plain(x.document.fields) })));
const base = FS.slice(0, FS.indexOf('/projects/') + 1);
const drop = d => fetch(base + d.name, { method: 'DELETE', signal: AbortSignal.timeout(20000) });
// Telefon bu arada yeni liste yazdıysa onunki kalır (updateTime). Yazılamazsa '' döner ve o telefona bu tur bir şey gönderilmez.
const mark = (token, d, n, z, at = d.at) => post(`${FS}:commit`, { writes: [{ update: { name: d.name, fields: { n: { integerValue: String(n) }, z: { integerValue: String(z) } } }, updateMask: { fieldPaths: ['n', 'z'] }, currentDocument: { updateTime: at } }] }, token)
  .then(r => r.writeResults[0].updateTime).catch(e => { if (e.status === 403) throw e; return ''; });

/* ---------- bir tur ---------- */
export function pick(d, now) {
  let l = [];
  try { l = JSON.parse(d.l).filter(x => x && x.t > 0 && x.e > 0 && typeof x.b === 'string'); } catch (e) {}
  const due = l.filter(x => x.t > d.z && x.t <= now + AHEAD), z = Math.max(now, ...due.map(x => x.t));
  const next = l.filter(x => x.t > z).map(x => x.t);
  return { x: due.filter(x => x.e > now).sort((a, b) => a.p - b.p)[0], z, n: next.length ? Math.min(...next) : 0 };
}
export async function run(secret, now = Date.now()) {
  const k = keys(secret), token = await login(k), c = { sent: 0, gone: 0, bad: 0 };
  for (let turn = 0; turn < 20; turn++) {
    const l = await find(token, 'n', 0, now + AHEAD);
    let moved = 0, again = 0;
    for (let i = 0; i < l.length; i += 20) await Promise.all(l.slice(i, i + 20).map(async d => {
      // önce işaretlenir, sonra gönderilir: bir aksilikte aynı bildirim ikinci kez gitmez
      const { x, z, n } = pick(d, now), at = await mark(token, d, n, z);
      if (!at) return;
      moved++;
      if (!x) return;
      const s = await push(d, x, k, now).catch(() => 599);
      if (s >= 200 && s < 300) { c.sent++; return; }
      if (s === 404 || s === 410) { c.gone++; await drop(d); return; }
      c.bad++;
      console.log('Sunucu cevabı:', s);
      // geçici bir sorun: sonraki turda yeniden denenir
      if (s === 429 || s >= 500) { again++; await mark(token, d, d.n, d.z, at); }
    }));
    if (l.length < PAGE || moved === again) break;
  }
  // iki aydır açılmayan telefonların adresi silinir
  for (const d of await find(token, 't', 0, now - OLD)) await drop(d);
  await post(`${FS}/config/nabiz`, { fields: { t: { integerValue: String(now) } } }, token, 'PATCH');
  return c;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.env.TILO_PUSH) console.log('TILO_PUSH anahtarı henüz eklenmemiş, bildirim gönderilmedi.');
  else {
    // Türkiye'de 23.00'ten sonra beklenmez
    const end = Date.now() + (+process.env.TILO_DK || 0) * 6e4;
    let bad = 0;
    for (;;) {
      try {
        const c = await run(process.env.TILO_PUSH);
        bad = 0;
        console.log(`${new Date().toISOString().slice(11, 16)} Gönderilen: ${c.sent}, kapanmış adres: ${c.gone}, gönderilemeyen: ${c.bad}`);
      } catch (e) {
        console.log('Olmadı: ' + e.message + (e.status === 403 ? ' (Firebase kuralları ya da uygulamadaki anahtar güncel değil)' : ''));
        if (e.status === 403 || ++bad > 2 || !process.env.TILO_DK) { process.exitCode = 1; break; }
      }
      if (Date.now() + 5 * 6e4 > end || new Date().getUTCHours() >= 20) break;
      await new Promise(r => setTimeout(r, 5 * 6e4));
    }
  }
}
