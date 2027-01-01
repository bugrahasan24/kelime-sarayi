// Uygulamanın dosyalarını iOS projesinin içine kopyalar: node hazirla.mjs
// Kaynak tek yerdedir (deponun kökü), burada ayrı bir kopya tutulmaz.
import { cp, rm, mkdir, writeFile, readFile, access } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '..'), out = join(here, 'ios/App/public');
const FILES = ['index.html', 'fb.js', 'live.js', 'grup-soru.js', 'lig.js', 'lisans.txt', 'takvim.json', 'words6.json', 'phrases.json', 'dialogs.json', 'gram.json', 'books.json', 'sinav.json', 'pv.json', 'ipucu.json', 'sohbet.json', 'parca.json', 'deneme.json', 'a', 'ab', 'img', 'icons', 'k1'];

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const f of FILES) {
  await access(join(root, f));
  await cp(join(root, f), join(out, f), { recursive: true });
}
// Capacitor bu iki dosyanın olmasını bekler, Cordova eklentisi kullanılmadığı için boşlar.
await writeFile(join(out, 'cordova.js'), '');
await writeFile(join(out, 'cordova_plugins.js'), '');
const v = /VER='(\d+)'/.exec(await readFile(join(out, 'index.html'), 'utf8'));
console.log('Hazır. Uygulama sürümü: ' + (v ? v[1] : '?'));
