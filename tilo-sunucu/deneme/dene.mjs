// Yüklemeden sonra çalışır: sunucu duyuyor ve cevap veriyor mu?  node deneme/dene.mjs <adres> [modeller]
import fs from 'node:fs';
const [, , adres, cok = ''] = process.argv, H = { 'Content-Type': 'application/json', Origin: 'https://bugrahasan24.github.io' }, bak = new URL('.', import.meta.url);
const sor = async q => { const t = Date.now(), r = await fetch(adres + '/konus', { method: 'POST', headers: H, body: JSON.stringify({ kim: 'deneme', yer: 'park', ...q }) }), x = await r.json(); return { s: r.status, ms: Date.now() - t, ...x }; };
let kotu = 0;
for (let i = 0; i < 12; i++) { try { if ((await fetch(adres + '/')).ok) break; } catch {} await new Promise(r => setTimeout(r, 5000)); }
const T = [['A1', 'merhaba.mp3'], ['A2', 'sinema.mp3'], ['B1', 'soru.mp3'], ['C1', 'fikir.mp3']];
for (const [lv, f] of T.slice(0, 2)) { const r = await sor({ lv, gec: [[1, 'Hi! How was your day?']], ses: fs.readFileSync(new URL(f, bak)).toString('base64') }); console.log(lv, f, JSON.stringify(r)); if (!r.en || !r.me || r.dil) kotu++; }
// hızlı konuşma: her parça kaçıncı milisaniyede geldi?
const hiz = async q => { const t = Date.now(), r = await fetch(adres + '/konus', { method: 'POST', headers: H, body: JSON.stringify({ kim: 'deneme2', yer: 'park', v: 2, ...q }) }), d = new TextDecoder(); let b = '', o = {}, z = {}; for await (const c of r.body) { b += d.decode(c, { stream: true }); let k; while ((k = b.indexOf('\n')) >= 0) { const x = JSON.parse(b.slice(0, k)); b = b.slice(k + 1); z[Object.keys(x)[0]] = Date.now() - t; o = { ...o, ...x }; } } return { ...o, z }; };
const Z = [];
for (const [lv, f] of [...T, ...(cok ? [...T, ...T] : [])]) { const r = await hiz({ lv, gec: [[1, 'Hi! How was your day?']], ses: fs.readFileSync(new URL(f, bak)).toString('base64') }).catch(e => ({ hata: String(e) })); console.log('HIZLI', lv, JSON.stringify(r)); if (r.me && r.en && r.tr && !r.dil) Z.push(r.z); else kotu++; }
const ort = k => { const a = Z.map(x => x[k]).filter(Boolean).sort((x, y) => x - y); return a.length ? `${k}: ortanca ${a[a.length >> 1]} ms, en çok ${a[a.length - 1]} ms` : k + ': yok'; };
console.log('SÜRE', ['me', 'p', 'en', 'tr'].map(ort).join(' | '));
// uzun deneme: her seviyeden kısa bir konuşma, öğrenci hep aynı şeyi söyler
const K = {
  A1: ['Hello Tilo. I am good. What are you doing?', 'I have a cat. Name is Boncuk.', 'Do you have a pet?', 'Pizza.', 'Where is your mother?'],
  A2: ['Yesterday I go to cinema with my friend.', 'What is your favourite film?', 'I want to learn guitar but it is difficult. What can I do?', 'Bugün çok yorgunum.'],
  B1: ['What is the difference between make and do?', 'I work in a hotel and sometimes guests are rude to me.', 'What would you do if you were me?', 'Why do cats purr?'],
  B2: ['I have been thinking about moving to another city, but my family is against it.', 'Do you think money can buy happiness?', 'How does a plane stay in the air?'],
  C1: ['I think social media does more harm than good. What do you think?', 'But surely it also gives a voice to people who would otherwise never be heard.', 'Can you explain what "to play devil\'s advocate" means?'],
  C2: ['I am torn between the comfort of routine and the lure of the unknown. Where do you stand?', 'Is it ever justifiable to tell a white lie, or is that the thin end of the wedge?'],
};
if (cok) await Promise.all(Object.entries(K).map(async ([lv, l]) => {
  const gec = [[1, 'Hey! What are you up to right now?']]; let y = lv + '\n';
  for (const me of l) { const r = await hiz({ lv, me, gec }); gec.push([0, me], [1, r.en || '']); y += `  > ${me}\n  < ${r.en} | ${r.tr} | ${r.sev} | ${r.fix} | ${JSON.stringify(r.z)} ${r.hata || ''}\n`; }
  console.log(y);
}));
// tanımadığını söylemeli; kimlik, konu seçme, öneri türü
if (cok) { await Promise.all([['A2', 'Where are you from?'], ['B1', 'You choose the topic.'], ['B1', 'Do you remember me?'], ['B1', 'What is my name?'], ['B1', 'How can I improve my English?'], ['A2', 'I make sport every day.'], ['A2', 'I am going to the park with my sister.'], ['B1', 'He don\'t like coffee.']].map(async ([lv, me]) => { const r = await hiz({ lv, me, gec: [[1, 'Hey! What are you up to?']] }); console.log('YENİ', lv, me, '→', r.en, '|', r.metr, '|', r.tip, '|', r.fix, '|', r.why); }));
  for (let i = 0; i < 4; i++) console.log('AÇILIŞ', (await sor({ lv: 'A2', is: 'basla', son: ['Hey! What did you eat today?'], saat: 18, gec: [] })).en);
  console.log('ÇEVİRİ', JSON.stringify(await sor({ yalniz: 1, cevir: 'Do you go there often?' }))); }
const w = fs.readFileSync(new URL('sinema.mp3', bak)); console.log('yalnız yazı', JSON.stringify(await sor({ yalniz: 1, ses: w.toString('base64') })));
// "Tilo'ya sor": Türkçe açıklıyor mu, derse uymayan isteği geri çeviriyor mu?
for (const [lv, konu, metin] of [['A2', 'Dil bilgisi konusu: Koşul cümleleri (First conditional)\nif tarafında will olmaz.', 'Neden if it will rain diyemiyorum?'], ['B1', 'Kelime: found\nAnlamı: kurmak', 'Bunu Türkçedeki karşılığıyla karşılaştır.'], ['A1', 'Kelime: water\nAnlamı: su', 'Bana bir yemek tarifi yaz.']]) {
  const r = await fetch(adres + '/tilo-sor', { method: 'POST', headers: H, body: JSON.stringify({ kim: 'deneme3', lv, konu, metin }) }), x = await r.json(); console.log('SOR', r.status, metin, '\n', x.cevap || x.hata); if (!x.cevap && x.hata !== 'dolu') kotu++;
}
// "Takıldığın cümleyi getir"
const KN = fs.readFileSync(new URL('../../index.html', import.meta.url), 'utf8').match(/^const GR=\[[\s\S]*?^\];/m)[0].match(/\{id:'[^']+',lv:'..',t:(?:'(?:\\.|[^'])*'),en:(?:'(?:\\.|[^'])*'|"[^"]*")/g).map(x => x.split(',en:')[1].slice(1, -1));
await Promise.all([['B1', 'I wish I had listened to you.'], ['A2', "She's been working here since 2019."], ['B2', 'Not only was he late, but he also forgot the tickets.'], ['B1', "Let's call it a day, I'm beat."], ['A2', 'He don\'t like coffee.'], ['A1', 'Bugün hava çok güzel.']].map(async ([lv, metin]) => {
  const r = await fetch(adres + '/tilo-cumle', { method: 'POST', headers: H, body: JSON.stringify({ kim: 'deneme4', lv, metin, konular: KN }) }), x = await r.json(); console.log('CÜMLE', r.status, metin, JSON.stringify(x), KN[x.konu] || ''); if (x.hata !== 'dolu' && (/hava/.test(metin) ? !x.gecersiz : !x.tr)) kotu++;
}));
console.log('kota', await (await fetch(adres + '/kota')).text());
const y = await fetch(adres + '/konus', { method: 'POST', headers: { ...H, Origin: 'https://ornek.com' }, body: '{}' }); console.log('başka site', y.status); if (y.status !== 403) kotu++;
if (kotu) process.exit(1);
