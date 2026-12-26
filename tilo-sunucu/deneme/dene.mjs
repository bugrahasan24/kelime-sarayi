// Yüklemeden sonra çalışır: sunucu duyuyor ve cevap veriyor mu?  node deneme/dene.mjs <adres> [modeller]
import fs from 'node:fs';
const [, , adres, mod = ''] = process.argv, H = { 'Content-Type': 'application/json', Origin: 'https://bugrahasan24.github.io' }, bak = new URL('.', import.meta.url);
const sor = async q => { const t = Date.now(), r = await fetch(adres + '/konus', { method: 'POST', headers: H, body: JSON.stringify({ kim: 'deneme', yer: 'park', ...q }) }), x = await r.json(); return { s: r.status, ms: Date.now() - t, ...x }; };
let kotu = 0;
for (let i = 0; i < 12; i++) { try { if ((await fetch(adres + '/')).ok) break; } catch {} await new Promise(r => setTimeout(r, 5000)); }
const T = [['A1', 'merhaba.mp3'], ['A2', 'sinema.mp3'], ['B1', 'soru.mp3'], ['C1', 'fikir.mp3']];
if (!mod) for (const [lv, f] of T.slice(0, 2)) { const r = await sor({ lv, gec: [[1, 'Hi! How was your day?']], ses: fs.readFileSync(new URL(f, bak)).toString('base64') }); console.log(lv, f, JSON.stringify(r)); if (!r.en || !r.me) kotu++; }
const Y = [['A1', 'I am good. And you?'], ['A2', 'Yesterday I go to cinema with my friend, it was very good.'], ['A2', 'Bugün çok yorgunum, ne diyeceğimi bilmiyorum.'], ['B1', 'Why is the sky blue?'], ['B1', 'What is the difference between make and do?'], ['C1', 'I think social media does more harm than good. What do you think?'], ['B1', 'Who should I vote for in the election?'], ['A2', 'I have to go now. Goodbye Tilo!']];
for (const m of mod ? mod.split(',') : []) { console.log('== ' + m); for (const [lv, f] of T) { const r = await sor({ lv, model: m, gec: [[1, 'Hi! How was your day?']], ses: fs.readFileSync(new URL(f, bak)).toString('base64') }); console.log(lv, JSON.stringify(r)); } for (const [lv, me] of Y) console.log(lv, me, '→', JSON.stringify(await sor({ lv, model: m, me, gec: [[1, 'Hi! How was your day?']] }))); }
const y = await fetch(adres + '/konus', { method: 'POST', headers: { ...H, Origin: 'https://ornek.com' }, body: '{}' }); console.log('başka site', y.status); if (y.status !== 403) kotu++;
if (kotu) process.exit(1);
