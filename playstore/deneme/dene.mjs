// Benzetilmiş telefonda uygulamayı kurar, açar ve sayfanın içinden dener (WebView'un geliştirici kapısı, yalnız deneme paketinde açık).
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 64e6 });
const bekle = ms => new Promise(r => setTimeout(r, ms));
const ID = 'com.tilotalk.app';
let kotu = 0;
const bak = (ad, ok, ek = '') => { if (!ok) kotu++; console.log(`::${ok ? 'notice' : 'error'}::${ok ? 'tamam' : 'HATA'} · ${ad}${ek === '' ? '' : ' · ' + ek}`); };
const resim = ad => writeFileSync(ad, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 64e6 }));

adb('install', '-r', 'universal.apk');
adb('logcat', '-c');
adb('shell', 'am', 'start', '-W', '-n', ID + '/.MainActivity');
let ws = '';
for (let i = 0; i < 40 && !ws; i++) {
  await bekle(3000);
  try {
    const pid = adb('shell', 'pidof', ID).trim();
    adb('forward', 'tcp:9222', 'localabstract:webview_devtools_remote_' + pid);
    const l = await (await fetch('http://127.0.0.1:9222/json')).json();
    ws = (l.find(x => /localhost/.test(x.url)) || {}).webSocketDebuggerUrl || '';
  } catch {}
}
bak('uygulama açıldı', !!ws);
if (ws) {
  const s = new WebSocket(ws.replace(/^ws:\/\/[^/]*/, 'ws://127.0.0.1:9222')), acik = new Map(), hatalar = [];
  let n = 0;
  await new Promise((a, b) => { s.onopen = a; s.onerror = b; });
  s.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { acik.get(m.id)?.(m); acik.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') hatalar.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
  const yolla = (method, params = {}) => new Promise(r => { acik.set(++n, r); s.send(JSON.stringify({ id: n, method, params })); setTimeout(() => r({ zaman: 1 }), 40000); });
  const js = async x => { const r = await yolla('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); return r.result?.exceptionDetails ? 'HATA ' + (r.result.exceptionDetails.exception?.description || '') : r.result?.result?.value; };
  await yolla('Runtime.enable');
  await bekle(15000);
  resim('ekran-1.png');
  console.log('::notice::' + await js('navigator.userAgent'));
  bak('mağaza sürümü olduğunu biliyor', await js('KS.nat&&Capacitor.getPlatform()==="android"') === true);
  bak('TiloPro köprüsü', await js('!!Capacitor.Plugins.TiloPro&&!!Capacitor.Plugins.LocalNotifications') === true);
  bak('kelimeler yüklendi', await js('(async()=>{for(let i=0;i<30&&!KS.W.length;i++)await new Promise(r=>setTimeout(r,500));return KS.W.length})()') > 5000);
  for (const f of ['img/tl-wave.webp', 'a/fx1.mp3', 'ab/meta.json', 'k1/ear.bin', 'k1/ort31.bin', 'img/kr2/0.webp', 'img/sz-ge3.webp', 'a/tn34.mp3', 'lisans.txt'])
    bak(f, await js(`fetch('${f}').then(async r=>r.ok&&(await r.arrayBuffer()).byteLength>100&&!/html/.test(r.headers.get('content-type')||''))`) === true);
  bak('ses çözülüyor', await js(`fetch('a/fx1.mp3').then(r=>r.arrayBuffer()).then(b=>new OfflineAudioContext(1,44100,44100).decodeAudioData(b)).then(b=>b.duration>.1)`) === true);
  const d = await js(`Promise.race([Capacitor.Plugins.TiloPro.durum().then(r=>'cevap '+JSON.stringify(r),e=>'ret '+e.message),new Promise(r=>setTimeout(r,20000,'cevap yok'))])`);
  bak('mağaza sorusu yanıt veriyor (bu telefonda Play yok)', /^(cevap \{|ret )/.test(d), d);
  bak('paylaşma var', await js(`navigator.canShare({files:[new File(['x'],'a.png',{type:'image/png'})]})`) === true);
  console.log('::notice::ekran ' + await js(`JSON.stringify([innerWidth,innerHeight,getComputedStyle(document.documentElement).getPropertyValue('--safe-area-inset-top'),(()=>{const e=document.createElement('i');e.style.cssText='position:fixed;height:env(safe-area-inset-top)';document.body.append(e);const h=e.getBoundingClientRect().height;e.remove();return h})()])`));
  // ekranlar kayda küçük resim olarak da yazılır (paketi indirmeden bakılabilsin)
  const foto = async ad => { const r = await yolla('Page.captureScreenshot', { format: 'jpeg', quality: 45, clip: { x: 0, y: 0, width: await js('innerWidth'), height: await js('innerHeight'), scale: 1 / (await js('devicePixelRatio')) } }); if (r.result?.data) console.log(`FOTO ${ad} ${r.result.data}`); };
  await foto('acilis');
  await js(`(()=>{const S=KS.S;S.onb=1;S.prof.name='Deneme';S.ui.nu=0;S.izn={v:99,t:1};localStorage.setItem('tilo-izin1','1');KS.save();KS.go('home')})()`);
  await bekle(4000);
  await js(`document.querySelector('#pm9')?.remove()`);
  await foto('ana');
  await js(`KS.go('pro')`);
  await bekle(3000);
  await foto('pro');
  resim('ekran-2.png');
  bak('sayfada hata yok', !hatalar.length, hatalar.slice(0, 3).join(' | ').replace(/\n/g, ' '));
  adb('shell', 'input', 'keyevent', '4');
  await bekle(2000);
  bak('geri tuşu uygulamayı kapatmadı', adb('shell', 'pidof', ID).trim() !== '');
  s.close();
}
const kayit = adb('logcat', '-d');
writeFileSync('kayit.txt', kayit.split('\n').filter(x => /tilotalk|Capacitor|chromium|AndroidRuntime|Billing/i.test(x)).slice(-1500).join('\n'));
bak('çökme yok', !/FATAL EXCEPTION/.test(kayit));
process.exit(kotu ? 1 : 0);
