'use strict';
const CEP = window.CEP = {
  kapali: new Set(['edonusum', 'baglanti']),
  sonYedek: '', yedekSonrasi: 0, surum: ''
};
(() => {
  const DB_AD = 'hesapdefteri-cep', TUR = 600000, DENEME_GUN = 30;
  const ACIK_ANAHTAR = 'RUNTMSAAAACWzPvQBtirDOBJysKH5n2o3Fuu659QTxR3F1xGAmqh5neNZP1PHJaH11BjEPxnxeJI7kf4dPHwP8iiMeBlUwFf';   // server.ps1 $LISANS_ACIK
  const HARF = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const enc = new TextEncoder(), dec = new TextDecoder();
  const rast = n => crypto.getRandomValues(new Uint8Array(n));
  const asilFetch = window.fetch.bind(window);
  let ANAHTAR = null, KOD = '';               // veri anahtarı ve kurtarma kodu: yalnız kilit açıkken bellekte
  const TABLO = new Map();                    // 'F001/cariler' → { veri, surum }
  let GECMIS = {}, LIS = null, ESIT = null, PC = null;   // ESIT: son eşitlemedeki ortak hâlin özetleri · PC: bağlı bilgisayar (şifreli saklanır)

  let _db = null;
  const dbAc = () => _db || (_db = new Promise((coz, hata) => {
    const a = indexedDB.open(DB_AD, 1);
    a.onupgradeneeded = () => a.result.createObjectStore('k');
    a.onerror = () => { _db = null; hata(a.error); };
    a.onsuccess = () => { a.result.onclose = () => { _db = null; }; coz(a.result); };
  }));
  async function idb(kip, is) {
    const db = await dbAc();
    return new Promise((coz, hata) => {
      let tx; try { tx = db.transaction('k', kip, { durability: 'strict' }); } catch (e) { _db = null; hata(e); return; }
      const i = is(tx.objectStore('k'));
      tx.oncomplete = () => coz(i && i.result);
      tx.onerror = tx.onabort = () => hata(tx.error && tx.error.name === 'QuotaExceededError' ? new Error('Telefonda yer kalmadı — kayıt yazılamadı') : (tx.error || new Error('Kayıt yazılamadı')));
    });
  }
  const oku = k => idb('readonly', s => s.get(k));
  const anahtarlar = () => idb('readonly', s => s.getAllKeys());

  const akis = async (v, a) => new Uint8Array(await new Response(new Blob([v]).stream().pipeThrough(a)).arrayBuffer());
  const sikistir = v => akis(v, new CompressionStream('gzip')), ac = v => akis(v, new DecompressionStream('gzip'));
  async function turet(gizli, tuz) {
    const h = await crypto.subtle.importKey('raw', enc.encode(gizli), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: tuz, iterations: TUR, hash: 'SHA-256' }, h, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  const aesIle = async (a, v) => { const iv = rast(12); return { iv, v: new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, a, v)) }; };
  const aesAc = async (a, p) => new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: p.iv }, a, p.v));
  const sarGizli = async (gizli, ham) => { const tuz = rast(16); return { tuz, ...(await aesIle(await turet(gizli, tuz), ham)) }; };
  const cozGizli = async (gizli, p) => aesAc(await turet(gizli, p.tuz), p);
  const jsonSar = async o => aesIle(ANAHTAR, await sikistir(enc.encode(JSON.stringify(o))));
  const jsonCoz = async p => JSON.parse(dec.decode(await ac(await aesAc(ANAHTAR, p))));
  const kodSade = k => String(k || '').toUpperCase().replace(/[^2-9A-Z]/g, '');
  const kodUret = () => [...rast(20)].map(b => HARF[b % 32]).join('').replace(/(.{4})(?=.)/g, '$1-');
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
  const b64Coz = t => { const s = atob(t), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
  const gun = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const an = () => gun() + ' ' + new Date().toTimeString().slice(0, 8);
  const gunFark = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);

  async function kasaKur(pin, kod) {
    const ham = rast(32);
    ANAHTAR = await crypto.subtle.importKey('raw', ham, 'AES-GCM', false, ['encrypt', 'decrypt']);
    KOD = kodSade(kod);
    const kasa = { surum: 1, pin: await sarGizli(pin, ham), kod: await sarGizli(KOD, ham), kodSakli: await aesIle(ANAHTAR, enc.encode(KOD)) };
    await idb('readwrite', s => s.put(kasa, 'kasa'));
    try { if (navigator.storage && navigator.storage.persist) CEP.kalici = await navigator.storage.persist(); } catch (e) { /* */ }
    return ham;
  }
  async function kasaAc(gizli, yol) {
    const kasa = await oku('kasa'), ham = await cozGizli(gizli, kasa[yol]);
    ANAHTAR = await crypto.subtle.importKey('raw', ham, 'AES-GCM', false, ['encrypt', 'decrypt']);
    KOD = dec.decode(await aesAc(ANAHTAR, kasa.kodSakli));
    return ham;
  }
  async function pinYaz(ham, pin) { const kasa = await oku('kasa'); kasa.pin = await sarGizli(pin, ham); await idb('readwrite', s => s.put(kasa, 'kasa')); }
  CEP.pinDogrula = async pin => { const k = await oku('kasa'); try { return await cozGizli(pin, k.pin); } catch (e) { throw new Error('PIN yanlış'); } };
  CEP.pinDegistir = async (eski, yeni) => { pinDenetle(yeni); await pinYaz(await CEP.pinDogrula(eski), yeni); };
  CEP.kurtarmaKodu = async pin => { await CEP.pinDogrula(pin); return KOD.replace(/(.{4})(?=.)/g, '$1-'); };
  function pinDenetle(p) {
    if (!/^\d{6,12}$/.test(p)) throw new Error('PIN 6-12 rakam olmalı');
    if (/^(\d)\1+$/.test(p) || '01234567890123'.includes(p) || '98765432109876'.includes(p)) throw new Error('Bu PIN kolay tahmin edilir, başka bir PIN seçin');
  }

  async function hepsiniYukle() {
    TABLO.clear(); GECMIS = {};
    for (const k of await anahtarlar()) {
      if (k.startsWith('t:')) TABLO.set(k.slice(2), await jsonCoz(await oku(k)));
      else if (k.startsWith('g:')) GECMIS[k.slice(2)] = await jsonCoz(await oku(k));
    }
    { const e = await oku('esit'), p = await oku('pc'); ESIT = e ? await jsonCoz(e) : null; PC = p ? await jsonCoz(p) : null; }
    LIS = await oku('cihaz');
    if (!LIS) { LIS = { kod: kodUret().slice(0, 14), ilk: gun(), son: gun() }; await idb('readwrite', s => s.put(LIS, 'cihaz')); }
    CEP.sonYedek = LIS.sonYedek || ''; CEP.yedekSonrasi = LIS.yedekSonrasi || 0;
  }
  let sira = Promise.resolve();
  const siraya = f => { const p = sira.then(f, f); sira = p.catch(() => { }); return p; };
  async function tabloYaz(firma, tablo, veri, gecmis) {
    const ad = firma + '/' + tablo, yeni = { veri, surum: ((TABLO.get(ad) || {}).surum || 0) + 1 };
    const p = await jsonSar(yeni);
    let g = null, gp = null;
    if (gecmis) { g = (GECMIS[firma] || []).concat([gecmis]).slice(-3000); gp = await jsonSar(g); }
    const lis = { ...LIS, yedekSonrasi: (LIS.yedekSonrasi || 0) + 1, son: gun() > LIS.son ? gun() : LIS.son };
    await idb('readwrite', s => { s.put(p, 't:' + ad); if (gp) s.put(gp, 'g:' + firma); s.put(lis, 'cihaz'); });
    TABLO.set(ad, yeni); if (g) GECMIS[firma] = g;
    LIS = lis; CEP.yedekSonrasi = lis.yedekSonrasi;
    return yeni.surum;
  }

  async function lisansCoz(metin) {
    const a = String(metin || '').replace(/\s/g, ''), m = /^HD[12]-([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/.exec(a);
    if (!m) return null;
    try {
      const u = t => b64Coz(t.replace(/-/g, '+').replace(/_/g, '/')), yuk = u(m[1]);
      const nokta = new Uint8Array(65); nokta[0] = 4; nokta.set(b64Coz(ACIK_ANAHTAR).subarray(8), 1);   // ECS1 + uzunluk (8 bayt) + X + Y
      const k = await crypto.subtle.importKey('raw', nokta, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
      if (!(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, u(m[2]), yuk))) return null;
      const p = dec.decode(yuk).split('|');
      if (p.length === 4 && p[0] === 'HD1' && a.startsWith('HD1-')) return { firma: p[1], seri: p[2], bitis: p[3], makine: '', anahtar: a };
      if (p.length === 5 && p[0] === 'HD2' && a.startsWith('HD2-')) return { firma: p[1], seri: p[2], bitis: p[3], makine: p[4], anahtar: a };
    } catch (e) { /* geçersiz */ }
    return null;
  }
  async function lisansDurumu() {
    const v = await merkezCevap(), ek = await merkezBilgi(v);
    const bugun = gun() > (LIS.son || '') ? gun() : LIS.son;   // telefonun tarihi geri alınsa da süre uzamaz
    const c = LIS.anahtar ? await lisansCoz(LIS.anahtar) : null, d = { makine: LIS.kod, ...ek };
    if (ek.iptal) return { ...d, durum: 'askida', yazabilir: false, kalan: 0 };
    if (v && v.kaynak === 'yonetim') {
      const kim = { firma: (c && c.firma) || firmaBilgi().firma, seri: (c && c.seri) || 'merkez', bitis: v.sonGun || '' };
      return !v.sonGun || v.sonGun >= bugun ? { ...d, ...kim, durum: 'lisansli', yazabilir: true, kalan: v.sonGun ? gunFark(bugun, v.sonGun) : 9999 } : { ...d, ...kim, durum: 'bitti', yazabilir: false, kalan: 0 };
    }
    if (c && c.makine && c.makine !== LIS.kod) return { ...d, durum: 'baskaMakine', yazabilir: false, firma: c.firma, seri: c.seri, bitis: c.bitis, kalan: 0, lisansMakine: c.makine };
    if (c) return { ...d, durum: c.bitis >= bugun ? 'lisansli' : 'bitti', yazabilir: c.bitis >= bugun, firma: c.firma, seri: c.seri, bitis: c.bitis, kalan: Math.max(0, gunFark(bugun, c.bitis)) };
    const kalan = DENEME_GUN - gunFark(LIS.ilk, bugun);
    return { ...d, durum: kalan > 0 ? 'deneme' : 'bitti', yazabilir: kalan > 0, kalan: Math.max(0, kalan), ilk: LIS.ilk };
  }

  const MERKEZ_ADRES = location.hostname === 'bbasar1199.github.io' ? 'https://circir-merkez.basarteknoloji.workers.dev' : '';
  const MERKEZ_N = 'zakgFT_ySIhkpo6Dil7Sk-254GmzBpCWct3_-V7KENS9-axNFudEI1nr6YFMVeJdwYgKl9q5pBItVFysq95u_BaVBT5EIshIG4PTxkn73O1ieZL-UT2sE3ZBmL39-6J1jRE2dyC-m4UmlQ44jpddAz9MijIb13aSQPATEXbs-Wadhqqk3n82BbrTuXcooWGAY8w2MLSvNNscOB4s_xgwlLlwY7R6BdoB3hrMPjLEBkdprSPnFn_OIefiuC0Kl0DK_YHlBhCtNfeI-AhY4gVL9FHANGVak60EDnCnVZvbK_XBEzaxQBwlu0vgPbBFT7tX_eVG9zgvTnHJ3kmVgeMJiQ';   // imza açık anahtarı: derle.js server.ps1'den koyar
  let mSuruyor = false, mOnbellek = { imza: '', v: null };
  async function merkezCevap() {
    const M = LIS.merkez; if (!MERKEZ_ADRES || !M || !M.imza) return null;
    if (mOnbellek.imza === M.imza + M.id) return mOnbellek.v;
    const v = await merkezImza(M, M.id); mOnbellek = { imza: M.imza + M.id, v }; return v;
  }
  async function merkezImza(c, id) {
    try {
      const k = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: MERKEZ_N, e: 'AQAB', alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
      if (!(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', k, b64Coz(c.imza), enc.encode(c.veri)))) return null;
      const v = JSON.parse(c.veri); return v.kurulumId === id && v.seri === LIS.kod ? v : null;
    } catch (e) { return null; }
  }
  function merkezBilgi(v) {
    if (!MERKEZ_ADRES) return {};
    const M = LIS.merkez || {}, gecen = gunFark(M.kontrol || LIS.ilk, gun());
    return { merkez: true, merkezKontrol: M.kontrol || '', merkezHata: M.hata || '', merkezSuruyor: mSuruyor, merkezGecikme: gecen >= 30 ? gecen : 0, iptal: v && v.durum === 'askida' ? v.mesaj || 'Lisans askıya alındı.' : '' };
  }
  function firmaBilgi() {
    const f = ((TABLO.get('_genel/firmalar') || {}).veri || [])[0]; if (!f) return { firma: '', iletisim: {} };
    const a = (TABLO.get(f.kod + '/ayar') || {}).veri || {}, y = x => String(x || '').trim(), adres = y(a.adres).replace(/\s+/g, ' ');
    return { firma: y(a.firmaAdi) || y(f.ad), iletisim: { telefon: y(a.tel), eposta: y(a.eposta), il: y(a.il), adres: (adres && a.ilce ? adres + ' ' + y(a.ilce) : adres).slice(0, 150), vergiDairesi: y(a.vergiDairesi), vergiNo: /^\d{10}$/.test(y(a.vkn)) ? y(a.vkn) : '' } };
  }
  async function merkezAnahtar() { const l = LIS.anahtar ? await lisansCoz(LIS.anahtar) : null; return l && (!l.makine || l.makine === LIS.kod) ? l : null; }
  async function merkezOzet(b, c) { return JSON.stringify(b) + (c ? '|' + [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(c.anahtar)))].map(x => x.toString(16).padStart(2, '0')).join('') : ''); }
  const merkezYaz = d => siraya(async () => { LIS = { ...LIS, merkez: { ...(LIS.merkez || {}), ...d } }; await idb('readwrite', s => s.put(LIS, 'cihaz')); });
  const yeniKimlik = () => [...rast(16)].map(x => x.toString(16).padStart(2, '0')).join('');
  async function merkezSor() {
    const b = firmaBilgi(); if (!MERKEZ_ADRES || mSuruyor || !b.firma) return;
    mSuruyor = true;
    const iste = async (yol, g) => {
      const k = new AbortController(), t = setTimeout(() => k.abort(), 15000);
      try { const r = await asilFetch(MERKEZ_ADRES + yol, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(g), signal: k.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); return { durum: r.status, ...(await r.json()) }; } finally { clearTimeout(t); }
    };
    try {
      const c = await merkezAnahtar();
      const ortak = { firma: b.firma, iletisim: b.iletisim, surum: CEP.surum || '', musteri: c ? c.firma : '', lisansli: !!c, bitis: c ? c.bitis : '', ...(c ? { lisans: { bicim: 'HD', anahtar: c.anahtar } } : {}) };
      if (!LIS.merkez || !LIS.merkez.id) await merkezYaz({ id: yeniKimlik() });
      if (!LIS.merkez.token) {
        const r = await iste('/api/lisans/kayit', { kurulumId: LIS.merkez.id, seri: LIS.kod, program: 'HESAPCEP', yuklenme: LIS.ilk, ...ortak });
        if (!r.ok) throw new Error('kayıt: ' + (r.hata || r.durum));
        if (!r.token) { await merkezYaz({ id: yeniKimlik() }); throw new Error('kayıt belirteci alınamadı'); }
        await merkezYaz({ token: r.token });
      }
      const id = LIS.merkez.id, r = await iste('/api/lisans/kontrol', { kurulumId: id, token: LIS.merkez.token, ...ortak });
      if (r.durum === 404) { await merkezYaz({ id: yeniKimlik(), token: '', veri: '', imza: '' }); throw new Error('kayıt merkezde yok — yeniden kaydolunacak'); }
      if (!r.ok) throw new Error('kontrol: ' + (r.hata || r.durum));
      if (!(await merkezImza(r, id))) throw new Error('imza doğrulanamadı');
      await merkezYaz({ veri: r.veri, imza: r.imza, kontrol: gun(), hata: '', ozet: await merkezOzet(b, c) });
    } catch (e) { await merkezYaz({ hata: String(e.name === 'AbortError' ? 'zaman aşımı' : e.message).slice(0, 160) }); }
    finally { mSuruyor = false; }
  }
  async function merkezGerekirse(acilis) {
    if (!MERKEZ_ADRES || !navigator.onLine) return;
    const M = LIS.merkez || {}, d = await lisansDurumu(), gecen = M.kontrol ? gunFark(M.kontrol, gun()) : 999;
    if (!M.token || !d.yazabilir || gecen < 0 || gecen >= (d.durum === 'lisansli' ? 7 : 1) || (acilis && M.ozet !== await merkezOzet(firmaBilgi(), await merkezAnahtar()))) {
      await merkezSor(); if (typeof LISANS !== 'undefined') { LISANS = null; await lisansSerit(); }
    }
  }
  CEP.merkezBasla = () => { setTimeout(() => merkezGerekirse(true).catch(console.error), 4000); setInterval(() => { if (!document.hidden) merkezGerekirse(false).catch(console.error); }, 30 * 60000); };

  const YEDEK_BAS = 'HESAP-DEFTERI-CEP-YEDEK-1';
  async function icerikTopla() {
    const o = { tarih: an(), ilk: LIS.ilk, tablolar: {}, gecmis: GECMIS, ekler: {}, esit: ESIT };
    for (const [k, v] of TABLO) o.tablolar[k] = v;
    for (const k of await anahtarlar()) if (k.startsWith('e:')) o.ekler[k.slice(2)] = b64(await aesAc(ANAHTAR, await oku(k)));
    return o;
  }
  CEP.yedekYap = () => siraya(async () => {
    const p = await sarGizli(KOD, await sikistir(enc.encode(JSON.stringify(await icerikTopla()))));
    const metin = [YEDEK_BAS, an(), b64(p.tuz), b64(p.iv), b64(p.v)].join('\n');
    return new File([metin], 'HesapDefteri-Yedek-' + an().replace(/[-:]/g, '').replace(' ', '-') + '.txt', { type: 'text/plain' });
  });
  CEP.yedekAlindi = async () => siraya(async () => {
    LIS = { ...LIS, sonYedek: an(), yedekSonrasi: 0 }; await idb('readwrite', s => s.put(LIS, 'cihaz'));
    CEP.sonYedek = LIS.sonYedek; CEP.yedekSonrasi = 0;
  });
  async function yedekCoz(dosya, kod) {
    const s = (await dosya.text()).trim().split(/\r?\n/);
    if (s[0] !== YEDEK_BAS || s.length < 5) throw new Error('Bu dosya bir Hesap Defteri Cep yedeği değil');
    let duz; try { duz = await cozGizli(kodSade(kod), { tuz: b64Coz(s[2]), iv: b64Coz(s[3]), v: b64Coz(s[4]) }); } catch (e) { throw new Error('Kurtarma kodu bu yedeğe ait değil ya da dosya bozuk'); }
    return JSON.parse(dec.decode(await ac(duz)));
  }
  const tabloAdiMi = k => /^(_genel|[A-Za-z0-9-][A-Za-z0-9_-]{0,19})\/[A-Za-z][A-Za-z0-9]{0,39}$/.test(k);
  const icerikYaz = o => siraya(async () => {
    if (!o || !o.tablolar || !o.tablolar['_genel/firmalar'] || !Array.isArray(o.tablolar['_genel/firmalar'].veri)) throw new Error('Dosyada firma kaydı yok');
    const yaz = [];
    for (const [k, v] of Object.entries(o.tablolar)) if (tabloAdiMi(k) && v && typeof v.veri === 'object' && v.veri) yaz.push(['t:' + k, await jsonSar({ veri: v.veri, surum: ((TABLO.get(k) || {}).surum || 0) + (v.surum || 0) + 1 })]);
    for (const [k, v] of Object.entries(o.gecmis || {})) if (Array.isArray(v)) yaz.push(['g:' + k, await jsonSar(v)]);
    for (const [k, v] of Object.entries(o.ekler || {})) if (/^[A-Za-z0-9_-]{1,20}\/[A-Za-z0-9]{6,40}$/.test(k)) yaz.push(['e:' + k, await aesIle(ANAHTAR, typeof v === 'string' ? b64Coz(v) : v)]);
    const eski = (await anahtarlar()).filter(k => /^[tge]:/.test(k)), esit = o.esit ? await jsonSar(o.esit) : null;   // özet verinin yaşıyla aynı olmalı: eski yedek yeni özetle birleştirilirse kayıt silinirdi
    if (o.ilk && LIS && o.ilk < LIS.ilk) LIS = { ...LIS, ilk: o.ilk };
    await idb('readwrite', s => { for (const k of eski) s.delete(k); for (const [k, v] of yaz) s.put(v, k); if (esit) s.put(esit, 'esit'); else s.delete('esit'); s.delete('once'); if (LIS) s.put(LIS, 'cihaz'); });
    await hepsiniYukle();
    return o.tablolar['_genel/firmalar'].veri.length;
  });
  CEP.yedekYukle = async (dosya, kod) => icerikYaz(await yedekCoz(dosya, kod || KOD));

  async function zipOku(dosya) {
    const b = new Uint8Array(await dosya.arrayBuffer()), g = new DataView(b.buffer), cikti = new Map();
    let s = b.length - 22; while (s >= 0 && g.getUint32(s, true) !== 0x06054b50) s--;
    if (s < 0) throw new Error('Dosya ZIP değil ya da bozuk');
    let n = g.getUint16(s + 10, true), p = g.getUint32(s + 16, true), toplam = 0;
    for (; n > 0; n--) {
      if (g.getUint32(p, true) !== 0x02014b50) throw new Error('ZIP bozuk');
      const yontem = g.getUint16(p + 10, true), boy = g.getUint32(p + 20, true), acikBoy = g.getUint32(p + 24, true), ad = g.getUint16(p + 28, true), ek = g.getUint16(p + 30, true), not = g.getUint16(p + 32, true), yer = g.getUint32(p + 42, true);
      const isim = dec.decode(b.subarray(p + 46, p + 46 + ad)).replace(/\\/g, '/');
      p += 46 + ad + ek + not;
      if (isim.endsWith('/')) continue;
      toplam += acikBoy; if (toplam > 400 * 1024 * 1024) throw new Error('Yedek telefona alınamayacak kadar büyük');
      const bas = yer + 30 + g.getUint16(yer + 26, true) + g.getUint16(yer + 28, true), ham = b.subarray(bas, bas + boy);
      if (yontem !== 0 && yontem !== 8) throw new Error('ZIP biçimi desteklenmiyor');
      cikti.set(isim, yontem === 0 ? ham : await akis(ham, new DecompressionStream('deflate-raw')));
    }
    return cikti;
  }
  async function pcAnahtar(ayar, parola) {
    const h = await crypto.subtle.importKey('raw', enc.encode(parola), 'PBKDF2', false, ['deriveBits']);
    const b = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: b64Coz(ayar.tuz), iterations: 200000, hash: 'SHA-256' }, h, 512));
    const mac = await crypto.subtle.importKey('raw', b.slice(32), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
    if (b64(new Uint8Array(await crypto.subtle.sign('HMAC', mac, enc.encode('HESAP-DEFTERI-DOGRULAMA')))) !== ayar.dogrulama) throw new Error('Veri parolası yanlış');
    return { aes: await crypto.subtle.importKey('raw', b.slice(0, 32), 'AES-CBC', false, ['decrypt']), mac };
  }
  const hdsMi = b => b.length > 36 && dec.decode(b.subarray(0, 4)) === 'HDS1';
  async function hdsCoz(b, a) {
    const govde = b.slice(4, b.length - 32);
    if (!(await crypto.subtle.verify('HMAC', a.mac, b.slice(b.length - 32), govde))) throw new Error('Şifreli dosya bozuk');
    return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-CBC', iv: govde.slice(0, 16) }, a.aes, govde.slice(16)));
  }
  async function pcZip(dosya, parolaSor) {
    const z = await zipOku(dosya), o = { tablolar: {}, ekler: {}, surum: {}, isaret: '' };
    const duzMetin = b => dec.decode(b).replace(/^\uFEFF/, '');
    const son = [...z.keys()].find(k => /(^|\/)_genel\/firmalar\.json$/.test(k));
    if (!son) throw new Error('Bu dosya bir Hesap Defteri yedeği değil');
    const kok = son.slice(0, son.length - '_genel/firmalar.json'.length);
    let anahtar = null;
    if ([...z.values()].some(hdsMi)) {
      const s = z.get(kok + '_genel/_sifre.json'); if (!s) throw new Error('Yedek şifreli ama şifre bilgisi yok');
      const parola = await parolaSor(); if (!parola) return null;
      anahtar = await pcAnahtar(JSON.parse(duzMetin(s)), parola);
    }
    for (const [yol, ham] of z) {
      const y = yol.slice(kok.length), sm = /^([A-Za-z0-9_-]+)\/_surum\.json$/.exec(y);
      if (sm) { o.surum[sm[1]] = surumTopla(JSON.parse(duzMetin(ham))); continue; }
      if (/^_genel\/_cepten(-son)?\.txt$/.test(y)) { o.isaret = duzMetin(ham).split('|')[1] || ''; continue; }
      let m = /^(_genel|[A-Za-z0-9-][A-Za-z0-9_-]{0,19})\/([A-Za-z][A-Za-z0-9]*)\.json$/.exec(y);
      const e = /^([A-Za-z0-9-][A-Za-z0-9_-]{0,19})\/ekler\/([A-Za-z0-9]{6,40})\.ek$/.exec(y);
      if (!m && !e) continue;
      const b = hdsMi(ham) ? await hdsCoz(ham, anahtar) : ham;
      if (e) { o.ekler[e[1] + '/' + e[2]] = b.slice(); continue; }
      let v; try { v = JSON.parse(duzMetin(b)); } catch (x) { throw new Error(y + ' okunamadı — yedek bozuk olabilir'); }
      if (v && typeof v === 'object') o.tablolar[m[1] + '/' + m[2]] = { veri: v, surum: 1 };
    }
    return o;
  }
  CEP.bilgisayardanAl = async (dosya, parolaSor) => { const o = await pcZip(dosya, parolaSor); return o && icerikYaz({ ...o, esit: { ozet: ESITLE.ozetle(duzT(o.tablolar)), surum: o.surum } }); };
  const CRC = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let j = 0; j < 8; j++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[i] = c; } return t; })();
  const crc = b => { let c = -1; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  function zipYap(dosyalar) {
    const parca = [], dizin = []; let yer = 0;
    for (const [ad, v] of dosyalar) {
      const a = enc.encode(ad), h = new DataView(new ArrayBuffer(30)), d = new DataView(new ArrayBuffer(46)), c = crc(v);
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(12, 0x5C21, true); h.setUint32(14, c, true); h.setUint32(18, v.length, true); h.setUint32(22, v.length, true); h.setUint16(26, a.length, true);
      d.setUint32(0, 0x02014b50, true); d.setUint16(4, 20, true); d.setUint16(6, 20, true); d.setUint16(8, 0x800, true); d.setUint16(14, 0x5C21, true); d.setUint32(16, c, true); d.setUint32(20, v.length, true); d.setUint32(24, v.length, true); d.setUint16(28, a.length, true); d.setUint32(42, yer, true);
      parca.push(h.buffer, a, v); dizin.push(d.buffer, a); yer += 30 + a.length + v.length;
    }
    const boy = dizin.reduce((t, x) => t + (x.byteLength), 0), s = new DataView(new ArrayBuffer(22));
    s.setUint32(0, 0x06054b50, true); s.setUint16(8, dosyalar.length, true); s.setUint16(10, dosyalar.length, true); s.setUint32(12, boy, true); s.setUint32(16, yer, true);
    return new Blob([...parca, ...dizin, s.buffer], { type: 'application/zip' });
  }
  CEP.bilgisayaraZip = () => siraya(async () => {
    const isaret = b64(rast(12)), l = [['_genel/_cepten.txt', enc.encode(an() + '|' + isaret)]], surum = {}, taban = Math.floor(Date.now() / 1000);
    for (const [k, v] of TABLO) { const [f, t] = k.split('/'); l.push([k + '.json', enc.encode(JSON.stringify(v.veri))]); (surum[f] = surum[f] || {})[t] = taban + v.surum; }
    for (const [f, s] of Object.entries(surum)) l.push([f + '/_surum.json', enc.encode(JSON.stringify(s))]);
    for (const k of await anahtarlar()) if (k.startsWith('e:')) { const [f, id] = k.slice(2).split('/'); l.push([f + '/ekler/' + id + '.ek', await aesAc(ANAHTAR, await oku(k))]); }
    await esitYaz({ ...(ESIT || {}), disa: { id: isaret, ozet: ESITLE.ozetle(duzT(TABLO)), surum: Object.fromEntries(Object.entries(surum).map(([f, s]) => [f, surumTopla(s)])) } });
    return new File([zipYap(l)], 'HesapDefteri-Cepten-' + an().replace(/[-:]/g, '').replace(' ', '-') + '.zip', { type: 'application/zip' });
  });

  const surumTopla = s => Object.values(s || {}).reduce((t, x) => t + (+x || 0), 0);
  const duzT = m => Object.fromEntries([...(m instanceof Map ? m : Object.entries(m))].map(([k, v]) => [k, v.veri]));
  async function esitYaz(e) { const p = await jsonSar(e); await idb('readwrite', s => s.put(p, 'esit')); ESIT = e; }
  const imza = () => [...TABLO].map(([k, v]) => k + v.surum).join();
  function esitIs(P, surum, isaret, ekOku, pcyeYaz) {
    const damga = imza(), T = duzT(TABLO); let B = ESIT;
    const disa = isaret && ESIT && ESIT.disa && ESIT.disa.id === isaret ? ESIT.disa : null; if (disa) B = disa;
    const geride = !!(B && B.ozet && Object.entries(B.surum || {}).some(([f, n]) => (surum[f] || 0) < n));
    return { geride, ilk: !B || !B.ozet, hesap: s => ESITLE.birlestir(T, P, geride || !B ? null : B.ozet || null, s), tamamla: r => siraya(async () => {
      if (imza() !== damga) throw new Error('Bu sırada telefonda kayıt değişti — yeniden eşitleyin');
      const engel = await yazmaEngeli(); if (engel) throw new Error(engel);
      const yeni = pcyeYaz ? await pcyeYaz(r) : surum;
      const eskiKod = new Map([...r.kodlar].map(([a, b]) => [b, a])), var_ = new Set(await anahtarlar()), eksik = [];
      for (const [k, v] of Object.entries(r.sonuc)) if (k.endsWith('/ekler')) for (const x of v || []) {
        const f = k.slice(0, -6), yer = 'e:' + f + '/' + x._id, eski = 'e:' + (eskiKod.get(f) || f) + '/' + x._id; if (var_.has(yer) && yer === eski) continue;
        let p = null;
        if (var_.has(eski)) p = await oku(eski); else { const b = await ekOku(f, x._id); if (b) p = await aesIle(ANAHTAR, b); }
        if (p) await idb('readwrite', s => s.put(p, yer)); else eksik.push(x.ad || x._id);
      }
      const yaz = [], once = await jsonSar({ tablolar: Object.fromEntries(TABLO), gecmis: GECMIS, esit: ESIT }), gec = {};
      for (const [k, v] of Object.entries(r.sonuc)) if (tabloAdiMi(k)) yaz.push(['t:' + k, await jsonSar({ veri: v, surum: ((TABLO.get(k) || {}).surum || 0) + 1 })]);
      for (const [a, b] of r.kodlar) if (a !== b && GECMIS[a]) gec[b] = await jsonSar(GECMIS[a]);
      const e = await jsonSar(pcyeYaz ? { ozet: ESITLE.ozetle(r.sonuc), surum: yeni } : { ozet: ESITLE.ozetle(P), surum, disa: disa ? null : ESIT && ESIT.disa }), silinecek = [...TABLO.keys()].filter(k => !(k in r.sonuc));
      const lis = { ...LIS, sonEsit: an(), yedekSonrasi: (LIS.yedekSonrasi || 0) + r.say.bilgisayardan };
      await idb('readwrite', s => { s.put(once, 'once'); for (const k of silinecek) s.delete('t:' + k); for (const [k, v] of yaz) s.put(v, k); for (const [f, v] of Object.entries(gec)) s.put(v, 'g:' + f); s.put(e, 'esit'); s.put(lis, 'cihaz'); });
      try { const f = localStorage.getItem('muhFirma'); if (r.kodlar.has(f)) localStorage.setItem('muhFirma', r.kodlar.get(f)); } catch (x) { /* */ }
      await hepsiniYukle(); return { eksik };
    }) };
  }
  CEP.esitDosya = async (dosya, parolaSor) => { const o = await pcZip(dosya, parolaSor); return o && esitIs(duzT(o.tablolar), o.surum, o.isaret, async (f, id) => o.ekler[f + '/' + id] || null, null); };
  CEP.esitBilgi = async () => ({ son: LIS.sonEsit || '', geri: !!(await oku('once')), pc: PC ? { adres: PC.adres, ad: PC.ad } : null });
  CEP.esitGeriAl = () => siraya(async () => {
    const o = await oku('once'); if (!o) throw new Error('Geri alınacak eşitleme yok');
    const d = await jsonCoz(o), yaz = []; for (const [k, v] of Object.entries(d.tablolar)) yaz.push(['t:' + k, await jsonSar({ veri: v.veri, surum: Math.max(v.surum, (TABLO.get(k) || {}).surum || 0) + 1 })]);
    const e = d.esit ? await jsonSar(d.esit) : null, eski = [...TABLO.keys()];
    await idb('readwrite', s => { for (const k of eski) s.delete('t:' + k); for (const [k, v] of yaz) s.put(v, k); if (e) s.put(e, 'esit'); else s.delete('esit'); s.delete('once'); });
    await hepsiniYukle();
  });
  const PC_KALIP = /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.ts\.net:10006$/;
  async function pcIste(yol, govde, ham) {
    let y; const k = new AbortController(), t = setTimeout(() => k.abort(), 90000);
    try {
      y = await asilFetch(PC.adres + yol, { method: govde === undefined ? 'GET' : 'POST', headers: { ...(PC.belirtec ? { 'X-Cep': PC.belirtec } : {}), ...(govde === undefined ? {} : { 'Content-Type': 'application/json' }) }, body: govde === undefined ? undefined : JSON.stringify(govde), credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', signal: k.signal });
      if (ham && y.ok) return new Uint8Array(await y.arrayBuffer());
      if (ham && y.status === 404) return null;
      const d = await y.json(); if (y.ok && d.ok !== false) return d;
      if (d.catisma) throw new Error('Bu sırada bilgisayarda kayıt değişti — yeniden eşitleyin');
      const e = new Error(y.status === 401 && yol !== '/api/giris' ? 'Bilgisayar oturumu bitti — yeniden bağlanın' : 'Bilgisayar kabul etmedi: ' + (d.hata || y.status)); e.durum = y.status; throw e;
    } catch (e) {
      if (e.durum || /yeniden eşitleyin/.test(e.message)) throw e;
      throw new Error('Bilgisayara ulaşılamadı. Bilgisayar açık ve programı güncel mi, iki cihazda da Tailscale bağlı mı? Tarayıcı “yerel ağ” izni sorarsa izin verin.');
    } finally { clearTimeout(t); }
  }
  CEP.pcBagla = async (adres, ad, sifre) => {
    let a = String(adres || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/[/#?].*$/, ''); if (!/:\d+$/.test(a)) a += ':10006'; a = 'https://' + a;
    if (!PC_KALIP.test(a)) throw new Error('Adres “bilgisayar.xxxx.ts.net:10006” biçiminde olmalı (bilgisayarda Telefon & Web → Güvenilir telefon adresi)');
    const eski = PC; PC = { adres: a, ad: String(ad || '').trim(), belirtec: '' };
    try { const d = await pcIste('/api/giris', { ad: PC.ad, sifre }); if (d.yetki === 'izleyici') throw new Error('Salt okunur kullanıcıyla eşitlenmez'); PC.belirtec = d.belirtec; if (!PC.belirtec) throw new Error('Bilgisayardaki program eski — güncelleyin'); } catch (e) { PC = eski; throw e; }
    const p = await jsonSar(PC); await idb('readwrite', s => s.put(p, 'pc'));
  };
  CEP.pcKaldir = async () => { try { await pcIste('/api/cikis', {}); } catch (e) { /* kapalıysa oturum 30 günde düşer */ } PC = null; await idb('readwrite', s => s.delete('pc')); };
  CEP.esitPc = async () => {
    const P = {}, S = {}, al = async f => {
      const d = await pcIste('/api/veri?firma=' + encodeURIComponent(f)); if (d.kilitli) throw new Error('Bilgisayardaki veri kilitli — orada veri parolasını girin');
      S[f] = d._surumler || {}; for (const [t, v] of Object.entries(d)) if (tabloAdiMi(f + '/' + t)) { if (!v || typeof v !== 'object') throw new Error('Bilgisayardaki ' + t + ' tablosu okunamadı — eşitleme yapılmadı'); P[f + '/' + t] = v; }
    };
    await al('_genel'); for (const f of P['_genel/firmalar'] || []) await al(f.kod);
    const topla = () => Object.fromEntries(Object.entries(S).map(([f, s]) => [f, surumTopla(s)]));
    return esitIs(P, topla(), '', (f, id) => pcIste('/api/ek?firma=' + encodeURIComponent(f) + '&id=' + id, undefined, true), async r => {
      const l = Object.entries(r.sonuc).filter(([k, v]) => ESITLE.ozet(v) !== ESITLE.ozet(P[k] === undefined ? null : P[k])).sort((a, b) => b[0].startsWith('_genel/') - a[0].startsWith('_genel/'));
      if (!l.length) return topla();
      await pcIste('/api/yedek', {});
      const eskiKod = new Map([...r.kodlar].map(([a, b]) => [b, a])), ekler = [];
      for (const [k, v] of l) if (k.endsWith('/ekler')) {
        const f = k.slice(0, -6), pc = new Set((P[k] || []).map(x => x._id)), son = new Set(v.map(x => x._id));
        for (const x of v) if (!pc.has(x._id)) { const p = await oku('e:' + (eskiKod.get(f) || f) + '/' + x._id); if (p) { try { await pcIste('/api/ekYukle?firma=' + encodeURIComponent(f) + '&id=' + x._id, { icerik: b64(await aesAc(ANAHTAR, p)) }); } catch (e) { if (e.durum !== 409) throw e; } } }
        for (const i of pc) if (!son.has(i)) ekler.push([f, i]);
      }
      for (const [k, v] of l) { const [f, t] = k.split('/'), d = await pcIste('/api/kaydet?firma=' + encodeURIComponent(f) + '&tablo=' + t + '&surum=' + ((S[f] || {})[t] || 0), v); (S[f] = S[f] || {})[t] = d.surum; }
      for (const [f, i] of ekler) await pcIste('/api/ekSil?firma=' + encodeURIComponent(f) + '&id=' + i, {}).catch(() => { });
      return topla();
    });
  };

  const cevap = (o, durum) => new Response(JSON.stringify(o), { status: durum || 200, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
  const hata = (durum, m) => cevap({ ok: false, hata: m }, durum);
  const guvenli = s => /^[A-Za-z0-9_-]{1,40}$/.test(s || '');
  const ekTur = b => b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF ? 'image/jpeg' : b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4E ? 'image/png'
    : dec.decode(b.subarray(0, 4)) === 'RIFF' && dec.decode(b.subarray(8, 12)) === 'WEBP' ? 'image/webp' : dec.decode(b.subarray(0, 4)) === '%PDF' ? 'application/pdf' : '';
  const yazmaEngeli = async () => { const d = await lisansDurumu(); return d.yazabilir ? '' : d.iptal ? d.iptal + ' Kayıtlarınız görünür; ekleme, değiştirme ve silme yapılamaz.' : SURE_BITTI; };
  const SURE_BITTI = 'Deneme / lisans süresi bitti — Ayarlar → Lisans bölümünden lisans anahtarını girin. Kayıtlarınız okunabilir.';
  async function karsila(u, yontem, govde) {
    const yol = u.pathname, q = u.searchParams, firma = q.get('firma'), tablo = q.get('tablo'), ad = firma + '/' + tablo;
    if (yol === '/api/oturum') return cevap({ yerel: true, serbest: true, giris: false, yetki: 'yonetici', ekranlar: '', lisansIptal: (await lisansDurumu()).iptal || '' });
    if (yol === '/api/veri' || yol === '/api/surumler') {
      if (!guvenli(firma)) return hata(400, 'firma adı geçersiz');
      const o = {}, s = {};
      for (const [k, v] of TABLO) if (k.startsWith(firma + '/')) { const t = k.slice(firma.length + 1); s[t] = v.surum; if (yol === '/api/veri') o[t] = v.veri; }
      return cevap(yol === '/api/veri' ? { ...o, _surumler: s } : { ok: true, surumler: s });
    }
    if (yol === '/api/lisans') {
      if (yontem === 'POST' && govde.merkez) { merkezSor(); return cevap({ ok: true }); }   // "Şimdi doğrula"
      if (yontem === 'POST') {
        const c = await lisansCoz(govde.anahtar);
        if (!c) return hata(400, 'Lisans anahtarı geçersiz');
        if (c.makine && c.makine !== LIS.kod) return hata(400, 'Bu lisans başka bir cihaz için üretilmiş (lisanstaki kod ' + c.makine + ', bu telefon ' + LIS.kod + ')');
        await siraya(async () => { LIS = { ...LIS, anahtar: c.anahtar }; await idb('readwrite', s => s.put(LIS, 'cihaz')); });
        merkezSor();   // yeni anahtarın bitişi merkeze hemen gitsin
      }
      return cevap({ ok: true, ...(await lisansDurumu()) });
    }
    if (yol === '/api/sifreleme') return cevap({ ok: true, acik: true });   // yarım kalan belge taslağı açık metin saklanmasın (pratik.js TASLAK)
    if (yol === '/api/gecmis') return cevap({ ok: true, gecmis: (GECMIS[firma] || []).filter(x => x.t === tablo && x.id === q.get('id')).slice(-200).map(x => ({ z: x.z, kim: 'bu telefon', islem: x.i, alanlar: x.a })) });
    if (yol === '/api/ek' && yontem === 'GET') {
      const p = await oku('e:' + firma + '/' + q.get('id')); if (!p) return hata(404, 'ek bulunamadı');
      const b = await aesAc(ANAHTAR, p); return new Response(b, { headers: { 'Content-Type': ekTur(b) || 'application/octet-stream', 'Cache-Control': 'no-store' } });
    }
    if (yontem !== 'POST') return hata(501, 'Bu işlem telefon sürümünde yok');
    if (yol === '/api/kaydet' || yol === '/api/kayitYaz') return siraya(async () => {
      if (!guvenli(firma) || !tabloAdiMi(ad)) return hata(400, 'firma ya da tablo adı geçersiz');
      const engel = firma !== '_genel' && await yazmaEngeli(); if (engel) return hata(402, engel);
      const m = TABLO.get(ad) || { veri: null, surum: 0 }, surum = q.get('surum');
      if (yol === '/api/kaydet') {
        if (surum && +surum !== m.surum) return cevap({ ok: false, catisma: true, surum: m.surum, veri: m.veri || [] });
        if (!govde || typeof govde !== 'object') return hata(400, 'kayıt verisi bozuk');
        return cevap({ ok: true, surum: await tabloYaz(firma, tablo, govde) });
      }
      if (firma === '_genel' || tablo === 'ayar') return hata(400, 'bu tablo kayit bazli yazilmaz');
      if (m.veri && !Array.isArray(m.veri)) return hata(500, 'tablo bozuk — kayıt yazılmadı');
      const sil = 'sil' in govde, id = String(sil ? govde.sil : (govde.kayit && govde.kayit._id) || '');
      if (!id) return hata(400, 'kayıt kimliği yok');
      const l = (m.veri || []).slice(), i = l.findIndex(k => k && k._id === id), eski = i >= 0 ? l[i] : null;
      if (govde.esas && !(eski && (eski._d === govde.esas || (!sil && eski._d === govde.kayit._d)))) return cevap({ ok: false, degisti: true, surum: m.surum, kayit: eski });
      if (sil) { if (i >= 0) l.splice(i, 1); } else if (i >= 0) l[i] = govde.kayit; else l.push(govde.kayit);
      const alan = sil || !eski ? [] : [...new Set([...Object.keys(eski), ...Object.keys(govde.kayit)])].filter(k => k !== '_d' && k !== '_s' && JSON.stringify(eski[k]) !== JSON.stringify(govde.kayit[k]));
      const s = await tabloYaz(firma, tablo, l, { z: an(), t: tablo, id, i: sil ? 'sil' : eski ? 'degis' : 'ekle', a: alan.join(',') });
      return cevap(surum && +surum !== m.surum ? { ok: true, surum: s, veri: l } : { ok: true, surum: s });
    });
    if (yol === '/api/ekYukle' || yol === '/api/ekSil') return siraya(async () => {
      const id = q.get('id') || '', k = 'e:' + firma + '/' + id;
      if (!guvenli(firma) || !/^[A-Za-z0-9]{6,40}$/.test(id)) return hata(400, 'ek kimliği geçersiz');
      const engel = await yazmaEngeli(); if (engel) return hata(402, engel);
      if (yol === '/api/ekSil') { await idb('readwrite', s => s.delete(k)); return cevap({ ok: true }); }
      const b = b64Coz(govde.icerik || '');
      if (b.length < 16) return hata(400, 'dosya içeriği bozuk');
      if (b.length > 12 * 1024 * 1024) return hata(413, 'Ek en çok 12 MB olabilir');
      if (!ekTur(b)) return hata(415, 'Yalnız fotoğraf (JPEG / PNG / WEBP) ve PDF eklenebilir');
      const p = await aesIle(ANAHTAR, b); await idb('readwrite', s => s.put(p, k));
      return cevap({ ok: true, boyut: b.length });
    });
    return hata(501, 'Bu işlem telefon sürümünde yok — bilgisayardaki programdan yapılır');
  }
  let acildi; const acik = new Promise(r => { acildi = r; });
  window.fetch = async (kaynak, secenek) => {
    const u = new URL(typeof kaynak === 'string' ? kaynak : kaynak.url, location.href);
    if (u.origin !== location.origin || !u.pathname.startsWith('/api/')) return asilFetch(kaynak, secenek);
    await acik;
    const o = secenek || {};
    try { return await karsila(u, (o.method || 'GET').toUpperCase(), o.body ? JSON.parse(o.body) : {}); }
    catch (e) { console.error(e); return hata(500, e.message || 'Kayıt yazılamadı'); }
  };
  if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', async e => {
    if (!e.data || e.data.is !== 'ek' || !e.ports[0]) return;
    try { const r = await window.fetch(e.data.yol); e.ports[0].postMessage({ ok: r.ok, tur: r.headers.get('Content-Type'), v: await r.arrayBuffer() }); } catch (x) { e.ports[0].postMessage({ ok: false }); }
  });

  const E = (ad, o, ...c) => { const n = document.createElement(ad); for (const [k, v] of Object.entries(o || {})) k.startsWith('on') ? n.addEventListener(k.slice(2), v) : v === true ? n.setAttribute(k, '') : v !== false && v != null && n.setAttribute(k, v); n.append(...c.flat().filter(x => x != null && x !== false)); return n; };
  const dugme = (ad, f, tur) => E('button', { type: 'button', class: 'dugme ' + (tur || ''), onclick: async e => { const b = e.currentTarget; b.disabled = true; try { await f(); } catch (x) { mesaj(x.message); } finally { b.disabled = false; } } }, ad);
  let kap, uyari;
  const mesaj = m => { uyari.textContent = m || ''; };
  const pinKutu = (yer, yeni) => E('input', { type: 'password', inputmode: 'numeric', maxlength: 12, autocomplete: yeni ? 'new-password' : 'current-password', placeholder: yer, 'aria-label': yer });
  function ekran(baslik, alt, ...c) {
    uyari = E('p', { class: 'giris-hata', role: 'alert' });
    kap.replaceChildren(E('div', { class: 'giris-kart cep-kart' }, E('img', { src: 'simge.png', alt: '', width: 64, height: 64 }), E('h1', null, baslik), alt ? E('p', { class: 'aciklama' }, alt) : null, ...c, uyari));
    const i = kap.querySelector('input:not([type=file])'); if (i) setTimeout(() => i.focus(), 60);
  }
  const enter = (kutu, f) => kutu.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); f(); } });
  function yeniPin(p1, p2) { pinDenetle(p1.value); if (p1.value !== p2.value) throw new Error('İki PIN aynı değil'); return p1.value; }

  const kurulum = () => new Promise(bitti => {
    const bas = () => ekran('Hesap Defteri Cep', 'Kayıtlarınız yalnız bu telefonda, şifreli durur. Bilgisayar ve internet gerekmez.',
      /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone ? E('p', { class: 'uyari-kutu' }, 'Önce Paylaş → Ana Ekrana Ekle deyin ve programı ana ekrandaki simgeden açın. Safari’de girilen kayıtlar oraya geçmez.') : null,
      MERKEZ_ADRES ? E('p', { class: 'aciklama kucuk-yazi' }, 'Lisans için firma unvanı, telefon, e-posta, adres, 10 haneli vergi no ve varsa lisans anahtarı yurt dışındaki lisans sunucusuna gönderilir. Cari, fatura, tutar ve TC kimlik no gönderilmez.') : null,
      dugme('Yeni başla', pinAl, 'ana'), dugme('Telefon yedeğinden aç', yedekten), E('p', { class: 'aciklama kucuk-yazi' }, 'Bilgisayardaki programdan veri almak için önce "Yeni başla" deyin, sonra Ayarlar → Yedek & Taşıma bölümünü açın.'));
    const pinAl = () => {
      const p1 = pinKutu('Yeni PIN (6-12 rakam)', true), p2 = pinKutu('PIN tekrar', true), d = dugme('Devam', async () => kodGoster(yeniPin(p1, p2)), 'ana');
      enter(p1, () => p2.focus()); enter(p2, () => d.click());
      ekran('PIN belirleyin', 'Program her açılışta bu PIN’i sorar.', p1, p2, d, dugme('← Geri', bas));
    };
    const kodGoster = pin => {
      const kod = kodUret(), son = E('input', { type: 'text', autocapitalize: 'characters', autocomplete: 'off', maxlength: 4, placeholder: 'Kodun son 4 harfi', 'aria-label': 'Kodun son 4 harfi' });
      const d = dugme('Yazdım, devam et', async () => {
        if (kodSade(son.value) !== kod.slice(-4)) throw new Error('Son 4 harf tutmuyor — kodu yazdığınızdan emin olun');
        mesaj('Hazırlanıyor…'); await kasaKur(pin, kod); await hepsiniYukle(); bitti();
      }, 'ana');
      enter(son, () => d.click());
      ekran('Kurtarma kodunuz', 'Bu kodu kâğıda yazıp saklayın. PIN’i unutursanız ve yedekten açarken bu kod gerekir.', E('div', { class: 'cep-kod' }, kod),
        dugme('Kodu kopyala', async () => { await navigator.clipboard.writeText(kod); mesaj('Kopyalandı — güvenli bir yere yapıştırın'); }),
        E('p', { class: 'aciklama kucuk-yazi' }, 'PIN ve kod birlikte kaybolursa kayıtlarınızı hiç kimse açamaz.'), son, d, dugme('← Geri', bas));
    };
    const yedekten = () => {
      const f = E('input', { type: 'file', 'aria-label': 'Yedek dosyası' }), kod = E('input', { type: 'text', autocapitalize: 'characters', autocomplete: 'off', placeholder: 'Kurtarma kodu', 'aria-label': 'Kurtarma kodu' });
      const p1 = pinKutu('Yeni PIN (6-12 rakam)', true), p2 = pinKutu('PIN tekrar', true);
      ekran('Yedekten aç', 'Yedek dosyasını seçin, kurtarma kodunu ve bu telefon için yeni bir PIN yazın.', f, kod, p1, p2, dugme('Yedeği aç', async () => {
        if (!f.files[0]) throw new Error('Yedek dosyasını seçin');
        const pin = yeniPin(p1, p2); mesaj('Yedek açılıyor…');
        const o = await yedekCoz(f.files[0], kod.value);      // önce yedek çözülür: kod yanlışsa kasa kurulmaz
        await kasaKur(pin, kod.value); await hepsiniYukle(); await icerikYaz(o); bitti();
      }, 'ana'), dugme('← Geri', bas));
    };
    bas();
  });

  const kilit = () => new Promise(bitti => {
    const sor = () => {
      const p = pinKutu('PIN'), d = dugme('Aç', async () => {
        const c = await oku('cihaz') || {}, kalan = Math.ceil(((c.bekle || 0) - Date.now()) / 1000);
        if (kalan > 0) throw new Error('Çok fazla yanlış deneme. ' + kalan + ' saniye bekleyin.');
        mesaj('Açılıyor…');
        try { await kasaAc(p.value, 'pin'); }
        catch (e) {
          c.yanlis = (c.yanlis || 0) + 1; if (c.yanlis >= 5) c.bekle = Date.now() + Math.min(900, 30 * 2 ** (c.yanlis - 5)) * 1000;
          if (c.kod) await idb('readwrite', s => s.put(c, 'cihaz'));
          p.value = ''; p.focus(); throw new Error('PIN yanlış');
        }
        if (c.yanlis) { delete c.yanlis; delete c.bekle; await idb('readwrite', s => s.put(c, 'cihaz')); }
        await hepsiniYukle(); bitti();
      }, 'ana');
      enter(p, () => d.click());
      ekran('Hesap Defteri', 'Açmak için PIN’inizi yazın.', p, d, dugme('PIN’imi unuttum', kodla));
    };
    const kodla = () => {
      const kod = E('input', { type: 'text', autocapitalize: 'characters', autocomplete: 'off', placeholder: 'Kurtarma kodu', 'aria-label': 'Kurtarma kodu' }), p1 = pinKutu('Yeni PIN (6-12 rakam)', true), p2 = pinKutu('PIN tekrar', true);
      ekran('Kurtarma koduyla aç', 'İlk kurulumda yazdığınız kodu girin ve yeni bir PIN belirleyin.', kod, p1, p2, dugme('PIN’i yenile', async () => {
        const pin = yeniPin(p1, p2); let ham; mesaj('Açılıyor…');
        try { ham = await kasaAc(kodSade(kod.value), 'kod'); } catch (e) { throw new Error('Kurtarma kodu yanlış'); }
        await pinYaz(ham, pin); await hepsiniYukle(); bitti();
      }, 'ana'), dugme('← Geri', sor));
    };
    sor();
  });

  const tekPencere = () => !navigator.locks ? Promise.resolve(true) : new Promise(coz => {
    let n = 0; const dene = () => navigator.locks.request('hesapdefteri-cep', { ifAvailable: true }, k => {
      if (k) { coz(true); return new Promise(() => { }); }
      if (++n < 12) setTimeout(dene, 250); else coz(false);
    }); dene();
  });
  async function baslat() {
    const katman = document.getElementById('acilisKatman'); if (katman) katman.remove();
    kap = E('div', { id: 'cepKilit' }); document.body.append(kap);
    const eksik = !window.isSecureContext || !crypto.subtle || !window.indexedDB || !window.CompressionStream;
    if (eksik) { ekran('Bu tarayıcı desteklenmiyor', 'Android’de güncel Chrome, iPhone’da iOS 16.4 ya da daha yenisi gerekir.'); return; }
    if (!(await tekPencere())) { ekran('Program başka bir pencerede açık', 'Öteki pencereyi kapatıp yeniden deneyin.', dugme('Yeniden dene', () => location.reload(), 'ana')); return; }
    try { await ((await oku('kasa')) ? kilit() : kurulum()); }
    catch (e) { ekran('Kayıtlar açılamadı', e.message + ' — telefonu yeniden başlatıp deneyin. Tarayıcı verilerini SİLMEYİN.'); return; }
    kap.remove(); acildi(); CEP.acik = true;
    document.dispatchEvent(new Event('DOMContentLoaded'));   // cekirdek.js basla() şimdi çalışır
    CEP.merkezBasla();
  }
  document.addEventListener('DOMContentLoaded', e => { if (CEP.acik) return; e.stopImmediatePropagation(); if (!CEP.basladi) { CEP.basladi = true; baslat(); } });

  let gizlendi = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { gizlendi = Date.now(); return; }
    if (CEP.acik && gizlendi && Date.now() - gizlendi > 5 * 60000 && !document.querySelector('.perde')) location.reload();
  });
})();
