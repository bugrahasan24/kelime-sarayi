// Uygulamanın dosyalarını Android projesinin içine kopyalar: node hazirla.mjs
// Kaynak tek yerdedir (deponun kökü), burada ayrı bir kopya tutulmaz.
// Google Play ana bölümde en çok 200 MB kabul eder; sesler ve resimler bu yüzden "icerik" paketine girer.
// O paket uygulamayla birlikte iner (install-time) ve sayfa için aynı klasörde görünür.
import { cp, rm, mkdir, writeFile, readFile, access } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '..');
const ANA = ['index.html', 'fb.js', 'live.js', 'grup-soru.js', 'lig.js', 'lisans.txt', 'takvim.json', 'words6.json', 'phrases.json', 'dialogs.json', 'gram.json', 'books.json', 'sinav.json', 'pv.json', 'ipucu.json', 'sohbet.json', 'parca.json', 'deneme.json', 'icons'];
const ICERIK = ['a', 'ab', 'img', 'k1'];

async function kopyala(liste, out) {
  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  for (const f of liste) {
    await access(join(root, f));
    await cp(join(root, f), join(out, f), { recursive: true });
  }
}
const ana = join(here, 'app/src/main/assets/public');
await kopyala(ANA, ana);
await kopyala(ICERIK, join(here, 'icerik/src/main/assets/public'));
// Capacitor bu iki dosyayı arar, Cordova eklentisi kullanılmadığı için boşlar.
await writeFile(join(ana, 'cordova.js'), '');
await writeFile(join(ana, 'cordova_plugins.js'), '');
const v = /VER='(\d+)'/.exec(await readFile(join(ana, 'index.html'), 'utf8'));
console.log('Hazır. Uygulama sürümü: ' + (v ? v[1] : '?'));
