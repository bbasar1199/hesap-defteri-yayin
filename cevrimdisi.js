'use strict';
const CD_GUN = 180, CD_DENEME = 5, CD_TUR = 600000, CD_DB = 'cevrimdisi', CD_ONBELLEK = 'cevrimdisi-v1';
let CEVRIMDISI = false;

const cdTelefonMu = () => !window.CEP && matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 860;
const cdUygunMu = () => !!(window.isSecureContext && navigator.serviceWorker && window.indexedDB && crypto.subtle && window.CompressionStream);

function cdIdb(kip, is) {
  return new Promise((coz, hata) => {
    const a = indexedDB.open(CD_DB, 1);
    a.onupgradeneeded = () => a.result.createObjectStore('k');
    a.onerror = () => hata(a.error);
    a.onsuccess = () => {
      const db = a.result, tx = db.transaction('k', kip), i = is(tx.objectStore('k'));
      tx.oncomplete = () => { db.close(); coz(i && i.result); };
      tx.onerror = tx.onabort = () => { db.close(); hata(tx.error); };
    };
  });
}
const cdOku = () => cdIdb('readonly', s => s.get('kopya'));
const cdYaz = v => cdIdb('readwrite', s => s.put(v, 'kopya'));
const cdSil = () => cdIdb('readwrite', s => s.delete('kopya'));
const cdEskiMi = k => Date.now() - k.tarih > CD_GUN * 86400000;

const CD_RSA = { name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' };
async function cdAnahtar(pin, tuz) {
  const ham = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: tuz, iterations: CD_TUR, hash: 'SHA-256' }, ham, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
const cdAkis = (veri, akis) => new Response(new Blob([veri]).stream().pipeThrough(akis)).arrayBuffer();
async function cdKasaKur(pin) {
  const tuz = crypto.getRandomValues(new Uint8Array(16)), sarIv = crypto.getRandomValues(new Uint8Array(12));
  const c = await crypto.subtle.generateKey(CD_RSA, true, ['encrypt', 'decrypt']);
  const gizli = await crypto.subtle.exportKey('pkcs8', c.privateKey);
  return { tuz, sarIv, acik: c.publicKey, sarili: await crypto.subtle.encrypt({ name: 'AES-GCM', iv: sarIv }, await cdAnahtar(pin, tuz), gizli) };
}
async function cdSifrele(metin, acik) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const a = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
  const sik = await cdAkis(metin, new CompressionStream('gzip'));
  return { iv, veri: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, a, sik), kilit: await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, acik, await crypto.subtle.exportKey('raw', a)) };
}
async function cdGizli(k, pin) {
  const gizli = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: k.sarIv }, await cdAnahtar(pin, k.tuz), k.sarili);
  return crypto.subtle.importKey('pkcs8', gizli, CD_RSA, false, ['decrypt']);
}
const cdCoz = async (k, pin) => cdAc(k, await cdGizli(k, pin));
async function cdAc(k, g) {
  const a = await crypto.subtle.importKey('raw', await crypto.subtle.decrypt({ name: 'RSA-OAEP' }, g, k.kilit), 'AES-GCM', false, ['decrypt']);
  const sik = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: k.iv }, a, k.veri);
  return new TextDecoder().decode(await cdAkis(sik, new DecompressionStream('gzip')));
}

async function cdProgramiSakla() {
  try { await navigator.serviceWorker.register('/sw.js'); }
  catch (e) { throw new Error('Bu adresin sertifikası güvenilir değil. Telefon & Web’deki güvenilir adresle bağlanın.'); }
  await navigator.serviceWorker.ready;
  const L = new Set(['/', '/surum.txt']);
  const ekle = adres => { const u = new URL(adres, location.href); if (u.origin === location.origin && !u.pathname.startsWith('/api/') && !/\.(pdf|html)$/.test(u.pathname)) L.add(u.pathname); };
  performance.getEntriesByType('resource').forEach(r => ekle(r.name));
  document.querySelectorAll('script[src], link[href], img[src]').forEach(x => ekle(x.src || x.href));
  const c = await caches.open(CD_ONBELLEK), eksik = [];
  for (const y of L) {
    try { const r = await fetch(y, { cache: 'no-store' }); if (r.ok) await c.put(y, r); else eksik.push(y); }
    catch (e) { eksik.push(y); }
  }
  const temel = eksik.filter(y => y === '/' || /\.(js|css)$/.test(y));
  if (temel.length) throw new Error('Program dosyası alınamadı: ' + temel.join(', '));
}
async function cdAl(kasa, yalnizVeri) {
  const firma = FIRMA;
  const r = await fetch('/api/veri?firma=' + encodeURIComponent(firma));
  if (!r.ok) throw new Error('Veri alınamadı (' + r.status + ')');
  const metin = await r.text();
  if (JSON.parse(metin).kilitli) throw new Error('Veri kilitli');   // yarım / kilitli yanıt saklanmasın
  if (!yalnizVeri) await cdProgramiSakla();
  const { tuz, sarIv, acik, sarili } = kasa, f = FIRMALAR.find(x => x.kod === firma);
  await cdYaz(Object.assign({ tuz, sarIv, acik, sarili }, await cdSifrele(metin, acik),
    { tarih: Date.now(), firma, firmaAdi: (f && f.ad) || firma, kullanici: OTURUM.kullanici || '', ekranlar: izinliEkranlar() ? OTURUM.ekranlar : '', yetki: OTURUM.serbest ? 'yonetici' : OTURUM.yetki, yanlis: 0 }));
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}
async function cdTazele() {
  try {
    if (CEVRIMDISI || !cdUygunMu()) return;
    const k = await cdOku();
    if (!k) return;
    if (k.firma !== FIRMA || k.kullanici !== (OTURUM.kullanici || '') || !ekranIzinli('ayarlar') || Date.now() - k.tarih < 3600000) { if (cdEskiMi(k)) await cdKaldir(); return; }
    await cdAl(k);
  } catch (e) { /* bir sonraki açılışta */ }
}
let _cdYenileZaman = null;
function cdYenileSonra() {
  if (CEVRIMDISI || !cdTelefonMu() || !cdUygunMu()) return;
  clearTimeout(_cdYenileZaman);
  _cdYenileZaman = setTimeout(async () => {
    try {
      const k = await cdOku();
      if (k && !CEVRIMDISI && k.firma === FIRMA && k.kullanici === (OTURUM.kullanici || '') && ekranIzinli('ayarlar')) await cdAl(k, true);
    } catch (e) { /* bağlantı yoksa eldeki kopya kalır */ }
  }, 3000);
}
async function cdKaldir() {
  await cdSil();
  await caches.delete(CD_ONBELLEK);
  const r = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
  if (r) await r.unregister();
}

async function cevrimdisiPencere() {
  if (!ekranIzinli('ayarlar')) { bildir('Telefona veri almak için Ayarlar yetkisi gerekir', 'hata'); return; }
  if (!cdUygunMu()) {
    await pencere('Telefona Al', el('div', { class: 'form' }, el('p', null, 'Bu adresten telefona veri alınamaz; güvenli (https) adres gerekir.'),
      el('p', { class: 'aciklama' }, 'Ana bilgisayarda Telefon & Web → Bağlantı → “Güvenilir telefon adresi” açın ve telefondan o adresle bağlanın.')), [{ ad: 'Kapat' }]);
    return;
  }
  const k = await cdOku();
  const alanPin = yer => el('input', { type: 'password', inputmode: 'numeric', autocomplete: 'off', maxlength: 12, placeholder: yer, 'data-kirletmez': '1' });
  const p1 = alanPin('6-12 rakam'), p2 = alanPin('PIN tekrar');
  const durum = el('p', { class: 'giris-hata', role: 'alert' });
  const dugmeler = [{ ad: 'Kapat' }];
  if (k) dugmeler.push({ ad: 'Kopyayı sil', tur: 'tehlike', tik: async () => { await cdKaldir(); bildir('Telefondaki kopya silindi', 'iyi'); } });
  dugmeler.push({ ad: k ? 'Kopyayı yenile' : 'Telefona al', tur: 'ana', tik: async () => {
    if (!/^\d{6,12}$/.test(p1.value)) { durum.textContent = 'PIN 6-12 rakam olmalı'; p1.focus(); return false; }
    if (p1.value !== p2.value) { durum.textContent = 'İki PIN aynı değil'; p2.focus(); return false; }
    durum.textContent = 'Alınıyor, bekleyin…';
    try { await cdAl(await cdKasaKur(p1.value)); bildir('Veri telefona alındı — bağlandıkça kendiliğinden güncellenir', 'iyi'); }
    catch (h) { durum.textContent = 'Alınamadı: ' + h.message; return false; }
  } });
  await pencere('Telefona Al', el('div', { class: 'form' },
    el('p', null, 'Açık firmanın kayıtları bu telefona şifreli kaydedilir. Bilgisayara ulaşılamadığında kayıtlara bakabilir, yeni kayıt girebilir ve var olanları değiştirebilirsiniz; girilenler telefonda bekler, bağlanınca siz onaylayınca bilgisayara aktarılır.'),
    el('p', { class: 'aciklama' }, `Bağlandıkça güncellenir. Kopya ${CD_GUN} gün geçerlidir; ${CD_DENEME} yanlış PIN’de silinir. Bilgisayardaki ekli fotoğraf ve PDF’ler telefona alınmaz; çevrimdışıyken yeni ek eklenebilir.`),
    k ? el('p', null, 'Telefondaki kopya: ', el('b', null, new Date(k.tarih).toLocaleString('tr-TR') + ' · ' + k.firmaAdi)) : null,
    alan('PIN', p1), alan('PIN tekrar', p2), durum), dugmeler);
}

async function cevrimdisiAc() {
  if (!cdUygunMu()) return false;
  let k = null; try { k = await cdOku(); } catch (e) { return false; }
  if (!k) return false;
  if (cdEskiMi(k)) { await cdKaldir(); return false; }
  document.body.classList.add('giris-kipi');
  const pin = el('input', { type: 'password', inputmode: 'numeric', autocomplete: 'off', maxlength: 12, placeholder: 'PIN' });
  const mesaj = el('p', { class: 'giris-hata', role: 'alert' });
  const gir = el('button', { class: 'dugme ana', type: 'submit' }, 'Kopyayı aç');
  const form = el('form', { class: 'giris-kart' }, el('img', { src: 'simge.png', alt: '', width: 56, height: 56 }), el('h1', null, 'Sunucuya ulaşılamadı'),
    el('p', { class: 'aciklama' }, 'Telefondaki kopya: ' + new Date(k.tarih).toLocaleString('tr-TR') + ' · ' + k.firmaAdi),
    alan('PIN', pin), mesaj, gir, el('button', { class: 'dugme', type: 'button', onclick: () => location.reload() }, 'Yeniden bağlan'));
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (!pin.value || gir.disabled) return;
    gir.disabled = true; mesaj.textContent = 'Açılıyor…';
    const metin = await cdPinDene(k, pin.value);
    if (metin === false) { location.reload(); return; }
    if (metin == null) { gir.disabled = false; pin.value = ''; mesaj.textContent = 'PIN hatalı'; return; }
    await cdKur(k, JSON.parse(metin));
  });
  $('#icerik').replaceChildren(form);
  setTimeout(() => pin.focus(), 30);
  return true;
}
async function cdPinDene(k, pin) {
  k.yanlis = (k.yanlis || 0) + 1; await cdYaz(k);   // sayaç ÇÖZMEDEN ÖNCE yazılır — sayfayı kapatıp sınırı aşmak olmasın
  let metin = null; try { metin = await cdCoz(k, pin); } catch (x) { /* yanlış PIN */ }
  if (metin == null) {
    if (k.yanlis >= CD_DENEME) { await cdKaldir(); return false; }
    return null;
  }
  k.yanlis = 0; await cdYaz(k);
  CD_ACIK = { kasa: k, gizli: await cdGizli(k, pin) };
  return metin;
}
function cdKipAc(k) {
  CEVRIMDISI = true; cdBaglantiIsaretle();
  const asil = window.fetch.bind(window);
  window.fetch = (a, o) => {
    const u = new URL(typeof a === 'string' ? a : a.url, location.href);
    return u.pathname.toLowerCase().startsWith('/api/') ? Promise.reject(new Error('Çevrimdışı — bu işlem için bilgisayara bağlanın')) : asil(a, o);
  };
  OTURUM = { yerel: false, serbest: false, giris: false, yetki: k.yetki === 'kullanici' || k.yetki === 'yonetici' ? 'kullanici' : 'izleyici', kullanici: k.kullanici, ekranlar: k.ekranlar };   // yönetici işleri (ayar, kullanıcı) çevrimdışı yok
}
function cdSeritKur(k) {
  document.body.classList.remove('giris-kipi');
  if (izleyiciMi()) document.body.classList.add('salt-okunur');
  menuKur();
  firmaDugmeYaz();
  $('#firmaDugme').disabled = true;
  document.body.append(el('div', { class: 'salt-okunur-serit cd-serit', role: 'status' },
    el('span', { onclick: () => location.reload() }, (izleyiciMi() ? 'Çevrimdışı — yalnız bakma · veri ' : 'Çevrimdışı · kayıtlar telefonda bekler · veri ') + new Date(k.tarih).toLocaleString('tr-TR') + ' · bağlanmak için dokunun'),
    el('button', { type: 'button', class: 'dugme kucuk cd-bekleyen', hidden: true, onclick: () => cdListe(CD_ACIK.gizli) })));
  cdSayacYaz();
  kayitGosterge('kopuk');
}
async function cdKur(k, v) {
  cdKipAc(k);
  veriYerlestir(v, k.firma);
  FIRMALAR = [{ kod: k.firma, ad: k.firmaAdi }];
  await cdOpleriYukle();
  cdSeritKur(k);
  window.addEventListener('hashchange', ciz);
  ciz();
}
let _cdDevam = null;
function cdDevamEt() {
  if (CEVRIMDISI) return Promise.resolve(true);
  if (!_cdDevam) _cdDevam = cdDevamSor().finally(() => { _cdDevam = null; });
  return _cdDevam;
}
async function cdDevamSor() {
  if (!cdTelefonMu() || !cdUygunMu() || izleyiciMi()) return false;
  let k = null; try { k = await cdOku(); } catch (e) { return false; }
  if (!k || k.firma !== FIRMA || k.kullanici !== (OTURUM.kullanici || '') || (k.yetki !== 'kullanici' && k.yetki !== 'yonetici')) return false;
  if (cdEskiMi(k)) { await cdKaldir(); return false; }
  const pin = el('input', { type: 'password', inputmode: 'numeric', autocomplete: 'off', maxlength: 12, placeholder: 'PIN', 'data-kirletmez': '1' });
  const durum = el('p', { class: 'giris-hata', role: 'alert' });
  let oldu = false;
  await pencere('Bağlantı yok', el('div', { class: 'form' }, el('p', null, 'Bilgisayara ulaşılamıyor. “Telefona Al” PIN’inizi yazın; kayıt telefonda bekler, bağlanınca aktarırsınız.'), alan('PIN', pin), durum),
    [{ ad: 'Vazgeç' }, { ad: 'Çevrimdışı devam et', tur: 'ana', tik: async () => {
      durum.textContent = 'Açılıyor…';
      const metin = await cdPinDene(k, pin.value);
      if (metin === false) return;
      if (metin == null) { durum.textContent = 'PIN hatalı'; pin.value = ''; return false; }
      cdKipAc(k);
      await cdOpleriYukle();
      cdSeritKur(k);
      oldu = true;
    } }]);
  return oldu;
}
function cdSureli(soz) {
  if (!(navigator.serviceWorker && navigator.serviceWorker.controller)) return soz;
  return Promise.race([soz, new Promise((_, r) => setTimeout(() => r(new Error('Sunucuya ulaşılamadı.')), 8000))]);
}

let CD_ACIK = null;        // çevrimdışı açılan kopyanın kasası ve gizli anahtarı (yalnız bellekte)
let CD_OPS = [];           // açık kasanın çözülmüş bekleyenleri [{ g (depo kaydı), v (içerik) }]
const CD_EKURL = new Map();   // çevrimdışı eklenen dosyaların önizleme adresi (bellekte)
const CD_TUR_AD = { tahsilat: 'Tahsilat', odeme: 'Ödeme', gider: 'Gider' };
const cdGirisler = () => cdIdb('readonly', s => s.getAll(IDBKeyRange.bound('g:', 'g:\uffff')));
const cdGirisYaz = g => cdIdb('readwrite', s => s.put(g, 'g:' + g.id));
const cdGirisSil = id => cdIdb('readwrite', s => s.delete('g:' + id));
const cdAyniKasa = (a, b) => new Uint8Array(a.sarIv).join() === new Uint8Array(b.sarIv).join();
const cdEkAdres = id => CD_EKURL.get(id) || '';

async function cdOpYaz(v, g) {
  const k = CD_ACIK.kasa;
  g = g || { id: yeniId(), firma: k.firma, firmaAdi: k.firmaAdi, zaman: Date.now(), tuz: k.tuz, sarIv: k.sarIv, sarili: k.sarili };
  Object.assign(g, await cdSifrele(JSON.stringify(v), k.acik));
  await cdGirisYaz(g);
  return g;
}
async function cdSayacYaz() {
  let n = 0; try { n = (await cdGirisler()).length; } catch (e) { /* */ }
  const d = document.querySelector('.cd-bekleyen');
  if (d) { d.hidden = !n; d.textContent = 'Bekleyen: ' + n; }
}
function cdOzet(tablo, k, yeni, sil, onceki) {
  const r = sil && onceki ? onceki : k, on = sil ? 'Silme' : yeni ? 'Yeni' : 'Değişiklik', cari = r.cariId ? cariAd(r.cariId) : '';
  let ad;
  if (tablo === 'belgeler' || tablo === 'teklifler') ad = [(BELGE_TIP[belgeTip(r)] || {}).ad || 'Belge', r.no, cari, r.toplam != null ? para(r.toplam) + ' ₺' : ''].filter(Boolean).join(' · ');
  else if (tablo === 'hareketler') ad = [HAREKET_AD[r.tur] || 'Hareket', tarihG(r.tarih), para(r.tutar) + ' ₺', cari].filter(Boolean).join(' · ');
  else if (tablo === 'cariler') ad = 'Cari · ' + (r.ad || '');
  else if (tablo === 'urunler') ad = 'Ürün · ' + (r.ad || '');
  else if (tablo === 'ekler') ad = 'Ek · ' + (r.ad || '');
  else ad = tablo;
  return on + ': ' + ad;
}
function cdBellekUygula(tablo, kayit, sil) {
  const l = (DB[tablo] || []).slice(), i = l.findIndex(x => x._id === kayit._id);
  if (sil) { if (i >= 0) l.splice(i, 1); } else if (i >= 0) l[i] = kayit; else l.push(kayit);
  DB[tablo] = l;
}
async function cdKayitYaz(tablo, kayit, sil, onceki) {
  if (tablo === 'ayar' || tablo.startsWith('_')) throw new Error('Bu bilgi çevrimdışı değiştirilemez');
  if (!CD_ACIK) throw new Error('Çevrimdışı kopya açık değil');
  const id = kayit._id, kopya = JSON.parse(JSON.stringify(sil ? { _id: id } : kayit));
  const var_ = CD_OPS.find(x => x.v.tur === 'kayit' && x.v.tablo === tablo && x.v.kayit._id === id);
  if (var_ && sil && var_.v.yeni) {          // telefonda doğup silindi: bilgisayara hiç gitmez
    await cdGirisSil(var_.g.id); CD_OPS = CD_OPS.filter(x => x !== var_);
    if (tablo === 'ekler') await cdEkDosyaSil(id);
  } else if (var_) {                          // ikinci değişiklik: aynı işlemde birleşir, ilk "önceki sürüm" korunur
    Object.assign(var_.v, { kayit: kopya, sil: !!sil, ozet: cdOzet(tablo, kopya, var_.v.yeni, !!sil, onceki) });
    await cdOpYaz(var_.v, var_.g);
  } else {
    const v = { tur: 'kayit', tablo, kayit: kopya, sil: !!sil, yeni: !onceki, onceD: onceki ? (onceki._d || '') : '', ozet: cdOzet(tablo, kopya, !onceki, !!sil, onceki) };
    CD_OPS.push({ v, g: await cdOpYaz(v) });
  }
  cdBellekUygula(tablo, kayit, sil);
  cdSayacYaz();
  return kayit;
}
async function cdEkSakla(id, dosya, mime) {
  const v = { tur: 'ek', id, mime, icerik: await dosyaBase64(dosya), ozet: 'Ek dosyası: ' + dosya.name + ' (' + boyutYaz(dosya.size) + ')' };
  CD_OPS.push({ v, g: await cdOpYaz(v) });
  CD_EKURL.set(id, URL.createObjectURL(dosya));
  cdSayacYaz();
}
async function cdEkDosyaSil(id) {
  const x = CD_OPS.find(o => o.v.tur === 'ek' && o.v.id === id);
  if (!x) return;
  await cdGirisSil(x.g.id); CD_OPS = CD_OPS.filter(o => o !== x); CD_EKURL.delete(id); cdSayacYaz();
}
async function cdOpleriYukle() {
  CD_OPS = [];
  const k = CD_ACIK.kasa;
  for (const g of (await cdGirisler()).sort((a, b) => a.zaman - b.zaman)) {
    if (g.firma !== k.firma || !cdAyniKasa(g, k)) continue;
    let v = null; try { v = JSON.parse(await cdAc(g, CD_ACIK.gizli)); } catch (e) { continue; }
    if (v.tur === 'kayit') { CD_OPS.push({ g, v }); cdBellekUygula(v.tablo, v.kayit, v.sil); }
    else if (v.tur === 'ek') {
      CD_OPS.push({ g, v });
      try { const ham = atob(v.icerik), b = new Uint8Array(ham.length); for (let i = 0; i < ham.length; i++) b[i] = ham.charCodeAt(i); CD_EKURL.set(v.id, URL.createObjectURL(new Blob([b], { type: v.mime }))); } catch (e) { /* önizleme olmasa da aktarılır */ }
    }
  }
}

async function cdBekleyenGoster() {
  try {
    if (CEVRIMDISI || !cdUygunMu() || izleyiciMi()) return;
    const n = (await cdGirisler()).length;
    let c = document.getElementById('cdCip');
    if (!n) { if (c) c.remove(); return; }
    if (!c) document.body.append(c = el('button', { type: 'button', id: 'cdCip', class: 'salt-okunur-serit cd-cip', onclick: cdPinSor }));
    c.textContent = 'Telefonda ' + n + ' kayıt bekliyor — aktarmak için dokunun';
  } catch (e) { /* depo kapalı */ }
}
async function cdPinSor() {
  const pin = el('input', { type: 'password', inputmode: 'numeric', autocomplete: 'off', maxlength: 12, placeholder: 'PIN', 'data-kirletmez': '1' });
  const durum = el('p', { class: 'giris-hata', role: 'alert' });
  await pencere('Bekleyen kayıtlar', el('div', { class: 'form' }, el('p', null, 'Kayıtları görmek için telefona alırken belirlediğiniz PIN’i yazın.'), alan('PIN', pin), durum),
    [{ ad: 'Kapat' }, { ad: 'Listeyi aç', tur: 'ana', tik: async () => {
      durum.textContent = 'Açılıyor…';
      const denenen = [];
      for (const g of await cdGirisler()) {
        if (denenen.some(k => cdAyniKasa(k, g))) continue;   // aynı PIN'li kayıtlar için PBKDF2 bir kez denenir
        denenen.push(g);
        let gizli = null; try { gizli = await cdGizli(g, pin.value); } catch (e) { continue; }
        setTimeout(() => cdListe(gizli, pin.value), 50);
        return;
      }
      durum.textContent = 'PIN hatalı'; return false;
    } }]);
}
class CdCatisma extends Error { }
async function cdListe(gizli, pin) {
  const hepsi = (await cdGirisler()).sort((a, b) => a.zaman - b.zaman), satirlar = [], kasalar = [];
  for (const g of hepsi) {
    let x = kasalar.find(k => cdAyniKasa(k.g, g));
    if (!x) {
      let anahtar = null;
      try { anahtar = pin ? await cdGizli(g, pin) : (CD_ACIK && cdAyniKasa(g, CD_ACIK.kasa) ? gizli : null); } catch (e) { /* başka PIN */ }
      kasalar.push(x = { g, anahtar });
    }
    let v = null; if (x.anahtar) try { v = JSON.parse(await cdAc(g, x.anahtar)); } catch (e) { /* bozuk */ }
    const burada = !CEVRIMDISI && g.firma === FIRMA;
    const sec = el('input', { type: 'checkbox', checked: burada && !!v, 'data-kirletmez': '1' });
    const ustune = el('input', { type: 'checkbox', 'data-kirletmez': '1' });
    const metin = v ? (v.ozet || [CD_TUR_AD[v.tur], tarihG(v.tarih), para(v.tutar) + ' ₺', v.cariAdi, v.kategori, v.hesapAdi || 'ödenmedi', v.aciklama].filter(Boolean).join(' · '))
      : 'Başka bir PIN ile girilmiş kayıt (' + new Date(g.zaman).toLocaleString('tr-TR') + ')';
    const not = el('small', null, g.firma !== FIRMA ? g.firmaAdi + ' — bu firmayı açınca aktarılır' : '');
    const ustuneAlan = el('label', { class: 'onay-kutu cd-ustune', hidden: true }, ustune, ' Bilgisayardakinin üstüne yaz');
    satirlar.push({ g, v, sec, not, ustune, ustuneAlan, dugum: el('div', { class: 'cd-giris-satir' }, sec, el('span', null, metin, not, ustuneAlan)) });
  }
  if (!satirlar.length) { bildir('Bekleyen kayıt yok'); return; }
  const dugmeler = [{ ad: 'Kapat' }, { ad: 'Seçilenleri sil', tur: 'tehlike sol', tik: async () => {
    const s = satirlar.filter(x => x.sec.checked);
    if (!s.length || !(await onay(s.length + ' kayıt aktarılmadan silinsin mi? Geri alınamaz.', 'Sil', true))) return false;
    for (const x of s) await cdGirisSil(x.g.id);
    if (CEVRIMDISI) { CD_OPS = CD_OPS.filter(o => !s.some(x => x.g.id === o.g.id)); cdBellekTazele(); }
    cdSayacYaz(); cdBekleyenGoster();
  } }];
  if (!CEVRIMDISI) dugmeler.push({ ad: 'Seçilenleri aktar', tur: 'ana', tik: async () => {
    const s = satirlar.filter(x => x.sec.checked && x.v && x.g.firma === FIRMA);
    if (!s.length) throw new Error('Aktarılacak kayıt seçin');
    let tamam = 0, kalan = 0;
    for (const x of s) {   // zaman sırasıyla: önce cari, sonra ona bağlı belge
      try {
        if (x.v.tur === 'kayit' || x.v.tur === 'ek') await cdOpUygula(x.v, x.ustune.checked); else await cdAktar(x.g.id, x.v);
        await cdGirisSil(x.g.id); x.dugum.remove(); x.sec.checked = false; tamam++;
      } catch (e) {
        x.not.textContent = (e instanceof CdCatisma ? 'ÇAKIŞMA: ' : 'Aktarılamadı: ') + e.message;
        if (e instanceof CdCatisma) x.ustuneAlan.hidden = false;
        kalan++;
      }
    }
    cdBekleyenGoster(); ciz();
    if (tamam) { bildir(tamam + ' kayıt aktarıldı', 'iyi'); const k = await cdOku(); if (k && k.firma === FIRMA) cdAl(k).catch(() => {}); }
    if (kalan) return false;
  } });
  await pencere('Bekleyen kayıtlar', el('div', { class: 'form cd-liste' }, ...satirlar.map(x => x.dugum)), dugmeler);
}
async function cdBellekTazele() { const k = await cdOku(); if (k && CD_ACIK) { veriYerlestir(JSON.parse(await cdAc(k, CD_ACIK.gizli)), k.firma); await cdOpleriYukle(); ciz(); } }

function cdIcerikAnahtar(k) {
  const o = {}; Object.keys(k || {}).sort().forEach(a => { if (a !== '_d' && a !== '_s') o[a] = k[a]; });
  return JSON.stringify(o);
}
async function cdOpUygula(v, ustune) {
  if (v.tur === 'ek') { await api('/api/ekYukle?firma=' + encodeURIComponent(FIRMA) + '&id=' + encodeURIComponent(v.id), { icerik: v.icerik }); return; }
  const { tablo, kayit, sil } = v, id = kayit._id, mevcut = (DB[tablo] || []).find(x => x._id === id);
  const degismis = () => (mevcut._d || '') !== (v.onceD || '');
  if (sil) {
    if (!mevcut) return;
    if (!ustune && degismis()) throw new CdCatisma('bilgisayarda bu kayıt sonradan değişmiş');
    await kayitYaz(tablo, { _id: id }, true, { zorla: true }); return;
  }
  for (const [t, a, ad] of [['cariler', 'cariId', 'Cari'], ['hesaplar', 'hesapId', 'Hesap'], ['hesaplar', 'hedefHesapId', 'Hedef hesap'], ['belgeler', 'belgeId', 'Bağlı belge']]) {
    if (kayit[a] && (a === 'cariId' || tablo === 'hareketler') && !bul(t, kayit[a])) throw new Error(ad + ' bilgisayarda artık yok');
  }
  if (v.yeni) {
    if (mevcut) {         // aynı kimlik: daha önce aktarılmışsa (ağ yarıda kopmuştu) içerik de AYNI olmalı; farklıysa sessizce 'yapıldı' sayılmaz
      if (!ustune && cdIcerikAnahtar(mevcut) !== cdIcerikAnahtar(kayit)) throw new CdCatisma('bilgisayarda aynı kimlikli FARKLI bir kayıt var');
      return;
    }
    if ((tablo === 'belgeler' || tablo === 'teklifler') && kayit.no) {
      const tip = belgeTip(kayit);
      if (DB[tablo].some(x => belgeTip(x) === tip && x.no === kayit.no && (tip !== 'alis' || x.cariId === kayit.cariId)))
        kayit.no = H.sonrakiNo(DB[tablo].filter(x => belgeTip(x) === tip), BELGE_TIP[tip].onek, String(kayit.tarih || bugun()).slice(0, 4));
    }
    if (tablo === 'cariler' && kayit.kod && DB.cariler.some(x => x.kod === kayit.kod)) kayit.kod = yeniCariKodu();
    await kayitYaz(tablo, kayit, false, { zorla: true });   // çakışma burada ayrıca denetleniyor
    if (tablo === 'belgeler' && kayit.kategori) {
      const anahtar = kayit.tur === 'satis' ? 'gelirKategorileri' : 'giderKategorileri', l = DB.ayar[anahtar] || [];
      if (!l.includes(kayit.kategori)) await ayarYaz({ [anahtar]: l.concat([kayit.kategori]) }).catch(() => {});
    }
    return;
  }
  if (!mevcut) throw new CdCatisma('bilgisayarda bu kayıt silinmiş');
  if (cdIcerikAnahtar(mevcut) === cdIcerikAnahtar(kayit)) return;   // bağlantı koparken yazılmış, yanıtı gelmemiş
  if (!ustune && degismis()) throw new CdCatisma('bilgisayarda bu kayıt sonradan değişmiş');
  await kayitYaz(tablo, kayit, false, { zorla: true });   // çakışma burada ayrıca denetleniyor
}
async function cdAktar(id, v) {
  if (v.hesapId && !bul('hesaplar', v.hesapId)) throw new Error('Hesap artık yok (' + v.hesapAdi + ')');
  if (v.cariId && !bul('cariler', v.cariId)) throw new Error('Cari artık yok (' + v.cariAdi + ')');
  if (v.tur !== 'gider') {
    if (!bul('hareketler', 'tel' + id)) await kayitYaz('hareketler', { _id: 'tel' + id, tur: v.tur, tarih: v.tarih, hesapId: v.hesapId, hedefHesapId: '', cariId: v.cariId, belgeId: '', tutar: v.tutar, aciklama: v.aciklama });
    return;
  }
  let b = bul('belgeler', 'tel' + id);
  if (!b) {
    b = { _id: 'tel' + id, tur: 'gider', altTur: 'fis', tarih: v.tarih, vade: v.tarih, cariId: v.cariId, kategori: v.kategori, aciklama: v.aciklama, kdvDahil: true,
      no: H.sonrakiNo(DB.belgeler.filter(x => belgeTip(x) === 'gider'), BELGE_TIP.gider.onek, v.tarih.slice(0, 4)),
      satirlar: [{ urunId: '', aciklama: v.kategori || v.aciklama || 'Gider', miktar: 1, birim: 'Adet', fiyat: v.tutar, isk: 0, kdv: v.kdv, dahil: true }] };
    b.toplam = H.belgeTutarK(b).toplam / 100;
    await kayitYaz('belgeler', b);
  }
  if (v.hesapId && !bul('hareketler', 'telo' + id))
    await kayitYaz('hareketler', { _id: 'telo' + id, tur: 'odeme', tarih: v.tarih, hesapId: v.hesapId, cariId: v.cariId, belgeId: b._id, tutar: b.toplam, aciklama: 'Gider ' + b.no });
}

const cdTsAdresMi = h => /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(h) || /\.ts\.net$/i.test(h);
function cdCevrimdisiMi() { try { return !!CEVRIMDISI; } catch (e) { return false; } }
function cdBaglantiIsaretle(canli) {
  const d = document.documentElement;
  if (cdCevrimdisiMi()) { d.dataset.baglanti = 'cevrimdisi'; return; }
  if (cdTsAdresMi(location.hostname) && canli !== false && navigator.onLine !== false) d.dataset.baglanti = 'ts';
  else delete d.dataset.baglanti;
}
async function cdBaglantiDene() {
  if (cdCevrimdisiMi() || !cdTsAdresMi(location.hostname)) { cdBaglantiIsaretle(); return; }
  let canli = false;
  try {
    const c = new AbortController(); const t = setTimeout(() => c.abort(), 6000);
    const r = await fetch('/api/oturum', { cache: 'no-store', signal: c.signal }); clearTimeout(t);
    canli = r.ok;
  } catch (e) { canli = false; }
  cdBaglantiIsaretle(canli);
}
cdBaglantiIsaretle();
cdBaglantiDene();
setInterval(() => { if (!document.hidden) cdBaglantiDene(); }, 20000);
addEventListener('online', cdBaglantiDene);
addEventListener('offline', () => cdBaglantiIsaretle(false));
document.addEventListener('visibilitychange', () => { if (!document.hidden) cdBaglantiDene(); });
