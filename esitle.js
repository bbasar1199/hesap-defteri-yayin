'use strict';
const ESITLE = (() => {
  const nesneMi = v => v && typeof v === 'object' && !Array.isArray(v);
  const kanon = v => Array.isArray(v) ? '[' + v.map(kanon).join(',') + ']'
    : nesneMi(v) ? '{' + Object.keys(v).filter(k => v[k] !== undefined && k !== '_d' && k !== '_s').sort().map(k => JSON.stringify(k) + ':' + kanon(v[k])).join(',') + '}' : JSON.stringify(v === undefined ? null : v);
  function ozet(v) {
    const s = kanon(v); let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  }
  const kimlik = x => nesneMi(x) ? String(x._id || x.kod || '') : '';
  const bosMu = v => v == null || (Array.isArray(v) && !v.length);
  function parcala(v) {
    if (bosMu(v)) return new Map();
    if (nesneMi(v)) return new Map(Object.entries(v));
    if (v.every(kimlik)) return new Map(v.map(x => [kimlik(x), x]));
    return new Map([['*', v]]);
  }
  const ozetle = X => { const o = {}; for (const [k, v] of Object.entries(X)) { const t = o[k] = {}; for (const [id, x] of parcala(v)) t[id] = ozet(x); } return o; };
  const firmalar = X => (X['_genel/firmalar'] || []).filter(f => f && f.kod);
  const sade = s => String(s || '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim();
  const BAG = /(Id|Idler|Ids)$|^(_id|kaynakTeklif|fiyatListe)$/;
  const degistir = (v, m) => JSON.parse(JSON.stringify(v), (k, x) => typeof x === 'string' && m.has(x) && BAG.test(k) ? m.get(x)
    : nesneMi(x) && Object.keys(x).some(a => m.has(a)) ? Object.fromEntries(Object.entries(x).map(([a, y]) => [m.get(a) || a, y])) : x);
  const metinler = (v, kume) => { if (typeof v === 'string') kume.add(v); else if (v && typeof v === 'object') for (const x of Object.values(v)) metinler(x, kume); };
  const tabloAdi = k => k.slice(k.indexOf('/') + 1), firmaAdi = k => k.slice(0, k.indexOf('/'));

  function firmaEsle(T, P, B) {
    const kodlar = new Map(), ortakli = new Set(), kart = ['cariler', 'hesaplar', 'belgeler', 'urunler'];
    const kimlikler = (X, kod) => new Set(kart.flatMap(t => (Array.isArray(X[kod + '/' + t]) ? X[kod + '/' + t] : []).map(kimlik)));
    const pf = firmalar(P), tf = firmalar(T), alinan = new Set(), pk = new Map(pf.map(f => [f.kod, kimlikler(P, f.kod)]));
    const vkn = (X, kod) => { const a = X[kod + '/ayar'], v = String((nesneMi(a) && a.vkn) || '').replace(/\D/g, ''); return v.length >= 10 ? v : ''; };
    const celisir = (f, x) => { const a = vkn(T, f.kod), b = vkn(P, x.kod); return !!a && !!b && a !== b; };
    for (const f of tf) { const s = kimlikler(T, f.kod), e = pf.find(x => !alinan.has(x.kod) && !celisir(f, x) && [...pk.get(x.kod)].some(i => s.has(i))); if (e) { kodlar.set(f.kod, e.kod); ortakli.add(f.kod); alinan.add(e.kod); } }
    const ayniMi = (f, x) => { const a = vkn(T, f.kod), b = vkn(P, x.kod); return a && b ? a === b : sade(x.ad) === sade(f.ad); };
    for (const f of tf) if (!kodlar.has(f.kod)) { const e = pf.find(x => !alinan.has(x.kod) && vkn(T, f.kod) && vkn(T, f.kod) === vkn(P, x.kod)) || pf.find(x => !alinan.has(x.kod) && ayniMi(f, x)); if (e) { kodlar.set(f.kod, e.kod); alinan.add(e.kod); } }
    const dolu = new Set([...pf.map(f => f.kod), ...kodlar.values()]);
    for (const f of tf) if (!kodlar.has(f.kod)) {
      let k = f.kod; if (dolu.has(k)) { let n = 1; do k = 'F' + String(n++).padStart(3, '0'); while (dolu.has(k) || tf.some(x => x.kod === k)); }
      dolu.add(k); kodlar.set(f.kod, k);
    }
    const Y = {}, By = {}; let kartSayi = 0;
    const yeniAd = k => { const f = firmaAdi(k); return (kodlar.get(f) || f) + '/' + tabloAdi(k); };
    for (const f of [...tf.map(x => x.kod), null]) {
      const m = new Map(), hedef = f && kodlar.get(f);
      if (f && !ortakli.has(f) && pk.has(hedef)) for (const t of ['cariler', 'hesaplar', 'urunler', 'depolar']) for (const x of (T[f + '/' + t] || [])) {
        const es = (P[hedef + '/' + t] || []).find(y => sade(y.ad) && sade(y.ad) === sade(x.ad) && ![...m.values()].includes(y._id)); if (es && es._id !== x._id) { m.set(x._id, es._id); kartSayi++; }
      }
      for (const [k, v] of Object.entries(T)) if (f ? firmaAdi(k) === f : !kodlar.has(firmaAdi(k))) Y[yeniAd(k)] = m.size ? degistir(v, m) : v;
    }
    Y['_genel/firmalar'] = tf.map(f => ({ ...f, kod: kodlar.get(f.kod) }));
    if (B) for (const [k, v] of Object.entries(B)) { const f = firmaAdi(k); if (ortakli.has(f) && kodlar.get(f) === f) By[k] = v; }
    return { T: Y, B: By, kodlar, kartSayi, yeniFirma: tf.filter(f => !alinan.has(kodlar.get(f.kod))).map(f => f.ad), gelenFirma: pf.filter(f => !alinan.has(f.kod)).map(f => f.ad) };
  }

  function birlestir(T0, P, B0, s) {
    s = s || {}; const secim = s.secim || {}, e = firmaEsle(T0, P, B0), T = e.T, B = e.B, sonuc = {};
    const r = { sonuc, kodlar: e.kodlar, kartSayi: e.kartSayi, yeniFirma: e.yeniFirma, gelenFirma: e.gelenFirma, celiski: [], silinen: [], numara: [], ayar: [], say: { telefondan: 0, bilgisayardan: 0 } };
    const haritalar = {}, yeniler = {}, silinen = [];
    for (const k of new Set([...Object.keys(P), ...Object.keys(T)])) {
      const tv = T[k], pv = P[k], tm = parcala(tv), pm = parcala(pv), bm = B[k] || null, m = new Map(), f = firmaAdi(k), tablo = tabloAdi(k);
      const ayar = nesneMi(tv) || nesneMi(pv), yeni = yeniler[f] = yeniler[f] || { T: [], P: [] };
      for (const id of new Set([...pm.keys(), ...tm.keys()])) {
        const t = tm.get(id), p = pm.get(id), tVar = tm.has(id), pVar = pm.has(id), to = tVar ? ozet(t) : '', po = pVar ? ozet(p) : '', bo = bm && bm[id] || '';
        const al = (x, kimden) => { m.set(id, x); if (kimden === 'T') { r.say.telefondan++; yeni.T.push(x); } else if (kimden === 'P') { r.say.bilgisayardan++; yeni.P.push(x); } };
        if (to === po) { m.set(id, p); continue; }
        if (!tVar || !pVar) {
          const x = tVar ? t : p, kalan = tVar ? 'T' : 'P';
          if (bo && bo === (tVar ? to : po) && f !== '_genel' && s.silme !== 'koru') silinen.push({ k, id, x, taraf: kalan });   // bir tarafta silinmiş, ötekinde hiç değişmemiş
          else al(x, kalan);
          continue;
        }
        if (bo && bo === to) { al(p, 'P'); continue; }
        if (bo && bo === po) { al(t, 'T'); continue; }
        if (k === '_genel/firmalar') { m.set(id, p); continue; }
        if (ayar) {
          if (Array.isArray(t) && Array.isArray(p) && [...t, ...p].every(x => typeof x === 'string')) al([...new Set([...p, ...t])], 'T'); else { al(p, 'P'); if (bm) r.ayar.push(id); }
          continue;
        }
        const an = k + '|' + id, sec = secim[an] || (String(t._d || '') > String(p._d || '') ? 'T' : 'P');
        r.celiski.push({ anahtar: an, firma: f, tablo, t, p, secili: sec }); al(sec === 'T' ? t : p, sec);
      }
      haritalar[k] = { m, dizi: !ayar, tekil: tm.has('*') || pm.has('*') };
    }
    for (const [f, y] of Object.entries(yeniler)) {
      let is = silinen.filter(x => firmaAdi(x.k) === f); const kume = new Set(); metinler(y.T, kume); metinler(y.P, kume);
      for (let d = true; d;) { d = false; for (const x of is) if (kume.has(x.id)) { haritalar[x.k].m.set(x.id, x.x); metinler(x.x, kume); x.kaldi = d = true; } is = is.filter(x => !x.kaldi); }
      for (const x of is) r.silinen.push({ taraf: x.taraf, firma: f, tablo: tabloAdi(x.k), kayit: x.x });
    }
    for (const [k, h] of Object.entries(haritalar)) {
      const tablo = tabloAdi(k), alan = tablo === 'cariler' ? 'kod' : 'no'; if (!s.noVer || !['belgeler', 'teklifler', 'cariler'].includes(tablo)) continue;
      const pm = parcala(P[k]), an = x => (s.tip ? s.tip(tablo, x) : '') + '|' + x[alan], dolu = new Set([...pm.keys()].filter(i => h.m.has(i)).map(i => an(h.m.get(i))));
      for (const [id, x] of h.m) if (!pm.has(id) && x[alan]) {
        if (dolu.has(an(x))) { const y = { ...x, [alan]: s.noVer(tablo, x, [...h.m.values()]) }; r.numara.push({ tablo, kayit: y, eski: x[alan], yeni: y[alan] }); h.m.set(id, y); }
        dolu.add(an(h.m.get(id)));
      }
    }
    for (const [k, h] of Object.entries(haritalar)) sonuc[k] = h.tekil ? h.m.get('*') : h.dizi ? [...h.m.values()] : Object.fromEntries(h.m);
    return r;
  }
  return { ozet, ozetle, birlestir };
})();
if (typeof module !== 'undefined') module.exports = ESITLE;
