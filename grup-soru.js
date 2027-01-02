// TiloTalk yarışma odası: alıştırmaların şıklı soruları. Her alıştırma kelime ve cümlelerle ya da bir dil bilgisi konusuyla oynanır.
// Soru: { p: soru, s: alt yazı, o: şıklar, a: doğru şıkkın sırası, w: okunacak kelime (-1 yok), v: okunacak cümle, l: 1 ise yalnız duyulur, f: cevaptan sonra görünen satır }

// Dil bilgisi konusuyla oynanabilen alıştırmalar; öbürleri (tanım, kalıp, konuşma) yalnız kelime ve cümlelerle oynanır.
export const KONULU = ['bosluk', 'anlamsec', 'es', 'yildirim', 'dinle', 'diz', 'yaz', 'karma', 'karisik'];

// Tavsiye, zorunluluk ve yasak: cümlenin Türkçesi hangi kelimenin geleceğini tek başına belli eder.
const MO = ['should', 'shouldn’t', 'must', 'mustn’t'];
const MODAL = [
  ['You ___ drink more water.', 0, 'Daha çok su içsen iyi olur.'],
  ['You ___ see a dentist about that tooth.', 0, 'O diş için bir dişçiye görünsen iyi olur.'],
  ['You look tired. You ___ get some rest.', 0, 'Yorgun görünüyorsun. Biraz dinlensen iyi olur.'],
  ['We ___ visit grandma more often.', 0, 'Büyükannemi daha sık ziyaret etsek iyi olur.'],
  ['He ___ learn to cook.', 0, 'Yemek yapmayı öğrense iyi olur.'],
  ['You ___ eat so much sugar.', 1, 'Bu kadar çok şeker yemesen iyi olur.'],
  ['You ___ go to bed so late.', 1, 'Bu kadar geç yatmasan iyi olur.'],
  ['She ___ worry so much.', 1, 'Bu kadar çok endişelenmese iyi olur.'],
  ['We ___ spend so much money on clothes.', 1, 'Kıyafete bu kadar çok para harcamasak iyi olur.'],
  ['They ___ watch TV all day.', 1, 'Bütün gün televizyon izlemeseler iyi olur.'],
  ['Drivers ___ stop at a red light.', 2, 'Sürücüler kırmızı ışıkta durmak zorundadır. Kural bu.'],
  ['You ___ wear a seat belt in the car. It’s the law.', 2, 'Arabada emniyet kemeri takmak zorundasın. Yasa böyle.'],
  ['Passengers ___ show their passports.', 2, 'Yolcular pasaportlarını göstermek zorundadır.'],
  ['You ___ have a ticket to enter.', 2, 'İçeri girmek için biletin olmak zorunda.'],
  ['All students ___ take this exam.', 2, 'Bütün öğrenciler bu sınava girmek zorundadır.'],
  ['You ___ smoke in the hospital.', 3, 'Hastanede sigara içmek yasak.'],
  ['You ___ use your phone during the exam.', 3, 'Sınavda telefon kullanmak yasak.'],
  ['Visitors ___ touch the paintings.', 3, 'Ziyaretçilerin tablolara dokunması yasak.'],
  ['You ___ park here.', 3, 'Buraya park etmek yasak.'],
  ['You ___ feed the animals at the zoo.', 3, 'Hayvanat bahçesinde hayvanları beslemek yasak.']];
const EK = { modal: MODAL, mustnt: MODAL.filter(x => x[1] > 1) };

// Sorulanları hatırlar (bu telefonda, en yeni 6.000 soru): yeni oyunda önce hiç sorulmamışlar, onlar bitince en eskiden sorulanlar gelir.
export const qKey = q => ((q.o.length === 2 && q.f || (q.v || q.p) + '|' + q.o[q.a]) + '|' + q.o.length).replace(/['’]/g, '');
export function createMem(store, name = 'tt_soru', max = 6000) {
  const h = x => { let a = 5381, b = 52711; for (let k = 0; k < x.length; k++) { const c = x.charCodeAt(k); a = a * 33 ^ c; b = b * 31 ^ c; } return (a >>> 0).toString(36) + (b >>> 20).toString(36); };
  let m = new Map(), at = 0;
  try { for (const k of JSON.parse(store.getItem(name)) || []) m.set(k, ++at); } catch (e) {}
  const age = q => m.get(h(qKey(q))) || 0;
  return {
    age,
    add(q) { const k = h(qKey(q)); m.delete(k); m.set(k, ++at); if (m.size > max) m = new Map([...m].slice(-max)); try { store.setItem(name, JSON.stringify([...m.keys()])); } catch (e) {} },
    // sıra korunur: önce sorulmamışlar, sonra eskiden yeniye
    sort: l => l.map((q, k) => [q, age(q), k]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(x => x[0])
  };
}

export function createSoru({ KS, phrases, grammar, ornek, mem = createMem({ getItem: () => null, setItem() {} }) }) {
  const W = () => KS.W, shuffle = a => KS.shuffle(a), pickN = (a, n) => shuffle(a.slice()).slice(0, n);
  const plainT = x => String(x || '').replace(/<[^>]+>/g, '').replace(/[*_]/g, '').trim();
  const low = x => String(x).toLowerCase().replace(/’/g, "'").replace(/[^a-z0-9' ]/g, '').replace(/\s+/g, ' ').trim();
  const mc = (p, s, right, others, x = {}) => { const o = shuffle([right, ...others]); return { p, s, o, a: o.indexOf(right), w: -1, ...x }; };
  const words = (lv, f) => shuffle((KS.LVIDX()[lv] || []).filter(i => !f || f(W()[i])));
  // f: soruyu kurar ya da olmazsa null döndürür
  const take = (list, n, f) => { const out = [], old = []; for (const x of list) { if (out.length >= n) break; const q = f(x, out.length); if (q) (mem.age(q) ? old : out).push(q); } return [...out, ...mem.sort(old)].slice(0, n); };
  const others = (i, key) => { const l = KS.distract(i, 3, key).map(key); return l.length === 3 ? l : null; };
  const EN = i => W()[i][0], TR = i => W()[i][1];
  const means = t => t.toLocaleLowerCase('tr').replace(/\([^)]*\)/g, '').split(/[,;/]/).map(x => x.trim()).filter(Boolean);
  const same = (a, b) => { const x = means(TR(a)); return means(TR(b)).some(m => x.includes(m)); };

  // Cümlede yan yana iki kelimenin yeri değişir. free: cümle duyulduğu için her sıra yanlıştır; yoksa yalnız her zaman yanlış olan yerler değişir.
  const FIX = /^(a|an|the|to|my|your|his|its|our|their|of|at|in|on|for|with|from)$/;
  function swaps(t, free) {
    const ws = t.split(/\s+/), out = new Set();
    for (let k = 0; k + 1 < ws.length; k++) {
      const a = low(ws[k]), b = low(ws[k + 1]);
      if (!a || !b || a === b || /[,;:.?!]$/.test(ws[k]) || !(free || FIX.test(a) && !FIX.test(b))) continue;
      const x = ws.slice(), end = (x[k + 1].match(/[.?!,;:]+$/) || [''])[0];
      const up = k === 0 && /^[A-Z]/.test(x[0]), first = up && !/^I\b/.test(x[0]) ? x[0][0].toLowerCase() + x[0].slice(1) : x[k], nx = end ? x[k + 1].slice(0, -end.length) : x[k + 1];
      x[k] = up ? nx[0].toUpperCase() + nx.slice(1) : nx; x[k + 1] = first + end;
      out.add(x.join(' '));
    }
    out.delete(t);
    return [...out];
  }
  const orderQ = (en, tr, heard) => {
    const n = en.split(/\s+/).length;
    if (n < 4 || n > 12) return null;
    let l = swaps(en, heard);
    // Yalnız ekleri yanlış yerde olan sıra azsa, o yanlış sıralarda bir yer daha değişir.
    if (!heard && l.length && l.length < 3) l = [...new Set([...l, ...l.flatMap(x => swaps(x, true))])].filter(x => low(x) !== low(en));
    const sw = pickN(l, 3);
    if (sw.length < 3) return null;
    if (heard) return mc('', 'Dinle, doğru sırayı bul', en, sw, { v: en, l: 1, f: tr });
    return mc(tr, 'Kelimeler hangi sırada doğru?', en, sw);
  };

  // Kolay karıştırılan yazılışlar: iki harf yer değiştirir, bir harf düşer, ikizlenir ya da sesli değişir. Gerçek bir kelime çıkmaz.
  function typos(w, kept) { // kept: sesliler değişmez
    const s = new Set(), V = 'aeiou';
    for (let k = 1; k < w.length; k++) {
      if (k + 1 < w.length && w[k] !== w[k + 1]) s.add(w.slice(0, k) + w[k + 1] + w[k] + w.slice(k + 2));
      if (w[k] === w[k - 1]) s.add(w.slice(0, k) + w.slice(k + 1));
      else if (!V.includes(w[k]) && V.includes(w[k - 1])) s.add(w.slice(0, k) + w[k] + w.slice(k));
      if (!kept && V.includes(w[k])) for (const v of 'aeiu') if (v !== w[k]) s.add(w.slice(0, k) + v + w.slice(k + 1));
    }
    return [...s].filter(x => x !== w && !KS.IDX.has(x));
  }

  const KELIME = {
    anlamsec: (lv, n) => take(words(lv), n, (i, k) => {
      const en = k % 2, ds = others(i, en ? EN : TR);
      return ds && (en ? mc(TR(i), 'İngilizcesi hangisi?', EN(i), ds) : mc(EN(i), 'Türkçesi hangisi?', TR(i), ds, { w: i }));
    }),
    es: (lv, n) => take(words(lv), n, i => {
      const d = KS.distract(i, 3, EN);
      if (d.length < 3 || d.some((a, k) => same(a, d[(k + 1) % 3]))) return null;
      return mc('Doğru eşi bul', 'Yalnız biri doğru eşleşmiş', `${EN(i)} = ${TR(i)}`, d.map((a, k) => `${EN(a)} = ${TR(d[(k + 1) % 3])}`));
    }),
    yildirim: (lv, n) => take(words(lv), n, i => {
      const ds = others(i, TR), ok = Math.random() < .5;
      return ds && { p: `${EN(i)} = ${ok ? TR(i) : ds[0]}`, s: 'Doğru mu, yanlış mı?', o: ['Doğru', 'Yanlış'], a: ok ? 0 : 1, w: i, f: `${EN(i)} = ${TR(i)}` };
    }),
    bosluk: (lv, n) => take(words(lv, w => /\*[^*]+\*/.test(w[8] || '') && w[9]), n, i => {
      const w = W()[i], ds = others(i, KS.sentForm);
      return ds && mc(String(w[8]).replace(/\*[^*]+\*/, '___').replace(/\*/g, ''), plainT(w[9]), KS.sentForm(i), ds);
    }),
    tanimsec: (lv, n) => take(words(lv, w => w[15]), n, i => { const ds = others(i, EN); return ds && mc(plainT(W()[i][15]), 'Bu tanım hangi kelimenin?', EN(i), ds, { f: `${EN(i)} = ${TR(i)}` }); }),
    yaz: (lv, n) => take(words(lv, w => /^[a-z]{5,12}$/.test(w[0])), n, i => { const t = pickN(typos(EN(i)), 3); return t.length === 3 ? mc(TR(i), 'Doğru yazılışı hangisi?', EN(i), t) : null; }),
    karma: (lv, n) => {
      const all = words(lv, w => /^[a-z]{4,9}$/.test(w[0])), key = i => [...EN(i)].sort().join('');
      return take(all, n, i => {
        const ds = pickN(all.filter(j => EN(j).length === EN(i).length && key(j) !== key(i)), 3).map(EN);
        if (new Set(ds).size < 3) return null;
        let m, t = 0; do m = shuffle([...EN(i)]).join(''); while (m === EN(i) && t++ < 9);
        return mc([...m.toUpperCase()].join(' '), 'Bu harflerden hangi kelime çıkar?', EN(i), ds, { f: `${EN(i)} = ${TR(i)}` });
      });
    },
    dinle: async (lv, n) => phr(lv, n, () => true, (k, ds, P) => mc('', 'Dinle, anlamını seç', P[k][1], ds.map(j => P[j][1]), { v: P[k][0], l: 1, f: P[k][0] })),
    diz: async (lv, n) => phr(lv, n, () => true, (k, ds, P) => orderQ(P[k][0], P[k][1], true)),
    kalip: async (lv, n) => phr(lv, n, x => x[2] === 'kalip' || x[2] === 'deyim', (k, ds, P) => mc(P[k][0], 'Anlamı hangisi?', P[k][1], ds.map(j => P[j][1]), { v: P[k][0] }), ((await bank()).kalip || {})[lv]),
    // Seviyenin durumları yetmezse en yakın seviyelerinkiler gelir.
    soyle: async (lv, n) => {
      const B = (await bank()).soyle || {};
      const at = KS.L6.indexOf(lv), ls = KS.L6.slice().sort((a, b) => Math.abs(KS.L6.indexOf(a) - at) - Math.abs(KS.L6.indexOf(b) - at));
      return take(ls.flatMap(l => shuffle([...(KS.EXD[l] || []), ...(B[l] || [])])), n, ([s, r, ...x]) => mc(s, 'Ne dersin?', r, x.slice(0, 3)));
    }
  };
  async function phr(lv, n, f, make, more) {
    const P0 = await phrases(), P = more ? [...P0, ...more.map(([en, tr]) => [en, tr, 'kalip', lv])] : P0, idx = P.map((x, k) => k), own = shuffle(idx.filter(k => P[k][3] === lv && f(P[k])));
    return take(own, n, k => {
      const no = new Set([P[k][1]]), ds = [];
      for (let t = 0; t < 400 && ds.length < 3; t++) { const j = idx[Math.floor(Math.random() * idx.length)]; if (P[j][0] !== P[k][0] && !no.has(P[j][1]) && (P[j][3] === lv || t > 300)) { no.add(P[j][1]); ds.push(j); } }
      return ds.length === 3 ? make(k, ds, P) : null;
    });
  }

  // Bir dil bilgisi konusunun malzemesi: g boşluklar, m doğru cümle, t çeviri, x örnek cümleler [İngilizce, Türkçe]
  function stuff(t, D) {
    const d = D[t.id] || {}, x = new Map();
    for (const [en, tr] of t.x || []) x.set(plainT(en), plainT(tr));
    for (const pg of d.c || []) for (const b of pg) if (Array.isArray(b) && b[0] === 'x' && typeof b[1] === 'string' && typeof b[2] === 'string') x.set(plainT(b[1]), plainT(b[2]));
    return {
      g: [...(t.q || []).filter(q => q[1].split('|').length > 1).map(([s, o, a, tr]) => { const l = o.split('|'); return [s, l[a], l.filter((y, j) => j !== a), plainT(tr)]; }),
        ...(EK[t.id] || []).map(([s, a, tr]) => [s, MO[a], MO.filter((y, j) => j !== a), tr])],
      m: (d.m || []).filter(y => y[0].length > 1), t: (d.t || []).filter(y => y[1].length > 1).map(([tr, o]) => [o, tr]),
      x: [...x].filter(([en, tr]) => tr && !/[→/…]/.test(en) && en.split(' ').length > 2)
    };
  }
  const fill = ([s, r, o, tr]) => mc(s, tr, r, o);
  const exOth = (tr, all) => { const l = pickN([...new Set(all.map(e => e[1]))].filter(t => t !== tr), 3); return l.length === 3 ? l : null; };
  const both = m => [...m.m, ...m.t];
  // Yazılmış örnek bankası (ornek.json): cümle, yanlış şıklar, Türkçesi. Yıldızlı yer doğru cevaptır; “—” o yere bir şey gelmez demektir.
  const bank = async () => { try { return (ornek && await ornek()) || {}; } catch (e) { return {}; } };
  const birles = x => x.replace(/—/g, '').replace(/ +(?='(?:m|s|re|ve|ll|d)(?![a-z]))/g, '').replace(/ {2,}/g, ' ').replace(/ (?=[.,?!])/g, '').trim();
  function bankIn(m, b) {
    for (const [s, w, tr] of (b && b.s) || []) {
      const p = s.split('*'), full = birles(p.join('')), ws = w.split('/');
      m.g.push([p[0] + '___' + p[2], p[1], ws, tr]);
      m.m.push([[full, ...ws.map(x => birles(p[0] + x + p[2]))], tr, 1]);
      if (!/[→/…]/.test(full)) m.x.push([full, tr]);
    }
    return m;
  }
  const KONU = {
    bosluk: m => m.g.filter(x => x[0].includes('___')).map(fill), // “Doğru cümleyi seç” soruları boşluk doldurma değildir
    anlamsec: m => [...m.t.map(([o, tr]) => mc(plainT(tr), 'İngilizcesi hangisi?', o[0], o.slice(1))), ...m.x.map(([en, tr]) => { const d = exOth(tr, m.x); return d && mc(en, 'Türkçesi hangisi?', tr, d, { v: en }); })],
    es: m => m.x.map(([en, tr], k) => {
      const o = m.x.filter(e => e[1] !== tr && e[0].length < 46), d = pickN(o, 3);
      return d.length === 3 && en.length < 46 && new Set(d.map(e => e[1])).size === 3 ? mc('Doğru eşi bul', 'Yalnız biri doğru eşleşmiş', `${en} = ${tr}`, d.map((e, j) => `${e[0]} = ${d[(j + 1) % 3][1]}`)) : null;
    }),
    yildirim: m => both(m).map(([o, tr]) => { const ok = Math.random() < .5; return { p: ok ? o[0] : o[1], s: `“${plainT(tr)}” için bu cümle doğru mu?`, o: ['Doğru', 'Yanlış'], a: ok ? 0 : 1, w: -1, f: o[0] }; }),
    dinle: m => m.x.map(([en, tr]) => { const d = exOth(tr, m.x); return d && mc('', 'Dinle, anlamını seç', tr, d, { v: en, l: 1, f: en }); }),
    diz: m => m.x.map(([en, tr]) => orderQ(en, tr, true)),
    yaz: m => both(m).map(([o, tr]) => mc(plainT(tr), 'Hangisi doğru yazılmış?', o[0], o.slice(1))),
    karma: m => m.x.map(([en, tr]) => orderQ(en, tr, false))
  };

  // Konunun hazır sorusu azsa aynı alıştırmanın devamı: konunun kendi örnek cümlelerinden, yine aynı türde.
  const gap = (en, w) => en.replace(new RegExp(`(^|[^\\w’'-])${w}(?![\\w’'-])`), '$1___');
  const DEVAM = {
    bosluk: m => [
      // doğru ve yanlış cümleler tek yerde ayrılıyorsa orası boşluk olur
      ...both(m).filter(e => !e[2]).map(([o, tr]) => {
        const a = o.map(x => plainT(x).split(/\s+/)), R = a[0]; let s = 0, e = 0;
        while (a.every(x => s < x.length - 1 && x[s] === R[s])) s++;
        while (a.every(x => x.length - e > s + 1 && x[x.length - 1 - e] === R[R.length - 1 - e])) e++;
        const end = (R.join(' ').match(/[.?!]+$/) || [''])[0], c = a.map(x => { const y = x.slice(s, x.length - e).join(' '); return e ? y : y.replace(/[.?!]+$/, ''); });
        if (o.length < 3 || s + e < 2 || c.some(y => !y || y.split(' ').length > 3) || new Set(c).size < c.length) return null;
        return mc([...R.slice(0, s), '___' + (e ? '' : end), ...R.slice(R.length - e)].filter(Boolean).join(' '), plainT(tr), c[0], c.slice(1));
      }),
      // örnek cümledeki bir kelime
      ...m.x.map(([en, tr]) => {
        const l = shuffle([...new Set(en.match(/[a-z]{4,}/g) || [])].filter(w => KS.IDX.has(w) && gap(en, w) !== en && en.split(w).length === 2));
        for (const w of l) {
          const i = KS.IDX.get(w), f = typeof i === 'number' && means(TR(i)).some(x => x.length > 2 && tr.toLocaleLowerCase('tr').includes(x.slice(0, Math.max(3, x.length - 3))));
          if (!f) continue;
          const d = KS.distract(i, 3, EN);
          if (d.length === 3 && !d.some(j => same(i, j))) return mc(gap(en, w), tr, w, d.map(EN));
        }
        return null;
      })],
    yildirim: m => m.x.map(([en, tr]) => {
      const ok = Math.random() < .5, sw = swaps(en, false), o = m.x.filter(e => e[1] !== tr), bad = sw.length ? pickN(sw, 1)[0] : (pickN(o, 1)[0] || [])[0];
      return ok || bad ? { p: ok ? en : bad, s: `“${tr}” için bu cümle doğru mu?`, o: ['Doğru', 'Yanlış'], a: ok ? 0 : 1, w: -1, f: en } : null;
    }),
    // bir kelimesi yanlış yazılmış cümleler; iki yazılışı da doğru olabilen ekler ve başka kelimeye dönebilen sesli değişimi dışarıda
    yaz: m => m.x.map(([en, tr]) => {
      const l = [...new Set(en.match(/[a-z]{5,}/g) || [])].filter(w => !/[lsp]{1,2}(ed|ing|er)$/.test(w) && gap(en, w) !== en).flatMap(w => typos(w, true).map(y => gap(en, w).replace('___', y)));
      const d = pickN([...new Set(l)], 3);
      return d.length === 3 && en.length < 70 ? mc(tr, 'Hangisi doğru yazılmış?', en, d) : null;
    })
  };

  // Aynı soru iki kez sorulmaz.
  const uniq = l => { const s = new Set(); return l.filter(q => { const k = q && qKey(q); return q && !s.has(k) && s.add(k); }); };
  // Doğru şık art arda üç kez aynı harfte durmaz.
  function even(qs) {
    qs.forEach((q, k) => {
      if (k < 2 || q.o.length < 3 || q.a !== qs[k - 1].a || q.a !== qs[k - 2].a) return;
      const z = (q.a + 1 + Math.floor(Math.random() * (q.o.length - 1))) % q.o.length;
      [q.o[q.a], q.o[z]] = [q.o[z], q.o[q.a]]; q.a = z;
    });
    return qs;
  }

  // Aynı cümlenin başka bir boşluğu aynı oyuna ancak yer kalırsa girer.
  const tek = l => { const s = new Set(), a = [], b = []; for (const q of l) { const k = low(q.p.includes('___') ? birles(q.p.replace('___', q.o[q.a])) : q.p + q.o[q.a]); (s.has(k) ? b : a).push(q); s.add(k); } return [...a, ...b]; };

  // Kesme işareti her yerde aynı görünür; okunacak cümle (v) kaydını bulabilsin diye olduğu gibi kalır.
  const kes = x => x.replace(/(\w)'(\w)/g, '$1’$2');
  async function build(g, lv, topic, n) {
    return (await make(g, lv, topic, n)).map(temiz);
  }
  const temiz = q => ({ ...q, p: kes(q.p), s: kes(q.s), o: q.o.map(kes), ...(q.f ? { f: kes(q.f) } : {}) });

  // g: alıştırma, lv: seviye, topic: '' kelime ve cümleler, '*' seviyenin bütün konuları, yoksa konunun adı
  async function make(g, lv, topic, n) {
    if (!topic) {
      if (g !== 'karisik') return even(uniq(await KELIME[g](lv, n + 4)).slice(0, n));
      const ids = Object.keys(KELIME), each = Math.ceil(n / ids.length) + 1, l = [];
      for (const id of ids) l.push(uniq(await KELIME[id](lv, each)));
      return even(shuffle(Array.from({ length: each }, (_, k) => shuffle(l.map(a => a[k]))).flat().filter(Boolean).slice(0, n)));
    }
    const D = await grammar(), B = (await bank()).t || {}, ts = KS.GR().filter(t => topic === '*' ? t.lv === lv : t.id === topic), ms = ts.map(t => bankIn(stuff(t, D), B[t.id]));
    const mk = id => mem.sort(shuffle(uniq(ms.flatMap(KONU[id]))));
    const all = () => { const l = Object.keys(KONU).map(mk), out = []; for (let k = 0; l.some(a => a[k]); k++) out.push(...shuffle(l.map(a => a[k]).filter(Boolean))); return out; };
    if (g === 'karisik') return even(shuffle(mem.sort(uniq(all())).slice(0, n)));
    const own = mk(g);
    // Yalnız seçilen alıştırma sorulur. Konunun hazır sorusu azsa aynı türde yenileri kurulur; yine yetmezse oyun daha kısa olur.
    const more = own.filter(q => !mem.age(q)).length < n && DEVAM[g] ? shuffle(ms.flatMap(DEVAM[g])) : [];
    return even(shuffle(tek(mem.sort(uniq([...own, ...more]))).slice(0, n)));
  }
  return { build };
}
