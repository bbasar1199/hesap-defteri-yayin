'use strict';

for (const P of [Element.prototype, DocumentFragment.prototype]) for (const ad of ['append', 'prepend', 'replaceChildren', 'after', 'before']) {
  const asil = P[ad]; if (typeof asil !== 'function') continue;
  P[ad] = function (...c) { return asil.apply(this, c.filter(x => x != null && x !== false)); };
}

const DB = { cariler: [], hesaplar: [], belgeler: [], hareketler: [], urunler: [], depolar: [], stokHareketleri: [], teklifler: [], tekrarlar: [], ekler: [], demirbaslar: [], krediler: [], butceler: [], ayar: {} };
const TABLOLAR = ['cariler', 'hesaplar', 'belgeler', 'hareketler', 'urunler', 'depolar', 'stokHareketleri', 'teklifler', 'tekrarlar', 'ekler', 'demirbaslar', 'krediler', 'butceler', 'ayar'];
const SURUM = {};
let FIRMA = null;            // etkin firma kodu (F001…)
let FIRMALAR = [];           // [{kod, ad}]
let GENEL_SURUM = 0;

async function api(yol, govde) {
  const opt = govde === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(govde) };
  const kayit = govde !== undefined && /^\/api\/(kayitYaz|kaydet)\b/.test(yol);
  if (kayit) kayitGosterge('yaz');
  let r;
  const kopuk = () => { if (kayit) kayitGosterge('kopuk'); return Object.assign(new Error('Sunucuya ulaşılamadı. Program penceresi (sunucu) açık mı?'), { kopuk: true }); };
  const yazim = kayit || /^\/api\/ekYukle\b/.test(yol);
  if (yazim && govde !== undefined && cdTelefonMu() && AbortSignal.timeout) opt.signal = AbortSignal.timeout(kayit ? 12000 : 90000);
  try { r = await fetch(yol, opt); } catch (e) { throw kopuk(); }
  if (yazim && (r.status === 502 || r.status === 503 || r.status === 504)) throw kopuk();   // vekil (Tailscale) açık, program kapalı
  let j = null;
  try { j = await r.json(); } catch (e) { /* boş */ }
  if (r.status === 401 && !yol.startsWith('/api/giris')) {
    if (FIRMA && !document.body.classList.contains('giris-kipi')) girisEkrani('Oturum süresi doldu, yeniden giriş yapın.');
    throw new Error('Oturum gerekli');
  }
  if (kayit) kayitGosterge(r.ok && j && j.ok ? 'tamam' : (j && j.catisma ? 'yaz' : 'hata'));
  if (!r.ok && !(j && j.catisma)) throw new Error((j && j.hata) || ('Sunucu yanıtı: ' + r.status));
  return j || {};
}
let _kgZaman = null;
function kayitGosterge(d) {
  const g = document.getElementById('kayitDurum'); if (!g) return;
  clearTimeout(_kgZaman);
  const saat = () => new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  const metin = { yaz: 'Kaydediliyor…', tamam: 'Kaydedildi ' + saat(), hata: 'Kaydedilemedi', kopuk: 'Bağlantı yok', canli: 'Canlı' }[d] || 'Canlı';
  g.dataset.durum = d; g.lastChild.textContent = metin;
  g.title = d === 'kopuk' ? 'Sunucuya ulaşılamıyor — program penceresi açık mı?' : 'Kayıtlar sunucuya anında yazılır; başka kullanıcıların girdiği kayıtlar 20 sn içinde ekrana gelir';
  if (d === 'tamam') _kgZaman = setTimeout(() => kayitGosterge('canli'), 4000);
}

const _ONYUK = window.__on || {};
async function onYuklenen(ad, yedek) {
  const p = _ONYUK[ad]; _ONYUK[ad] = null;
  const v = p ? await p : null;
  return v || yedek();
}
function veriYerlestir(v, kod) {
  for (const t of TABLOLAR) DB[t] = t === 'ayar' ? (v[t] && !Array.isArray(v[t]) ? v[t] : {}) : (Array.isArray(v[t]) ? v[t] : []);
  for (const t of TABLOLAR) SURUM[t] = (v._surumler && v._surumler[t]) || 0;
  if (FIRMA !== kod) GERI_AL.yigin.length = 0;   // başka firmanın işlemi bu firmada geri alınmaz
  FIRMA = kod;
}
async function firmaYukle(kod, uygulanabilir) {
  const yol = '/api/veri?firma=' + encodeURIComponent(kod);
  const v = (_ONYUK.kod === kod && _ONYUK.firma) ? await onYuklenen('firma', () => api(yol)) : await api(yol);
  if (uygulanabilir && !uygulanabilir(v)) return false;
  veriYerlestir(v, kod);
  try { localStorage.setItem('muhFirma', kod); } catch (e) { /* özel pencere */ }
  return true;
}

const GERI_AL = { yigin: [], sirada: false };
function geriAlKaydet(tablo, onceki, id, sil, sonraD) {
  if (GERI_AL.sirada || tablo === 'ekler') return;
  const simdi = Date.now(), son = GERI_AL.yigin[GERI_AL.yigin.length - 1];
  const grup = son && simdi - son.zaman < 1500 ? son.grup : simdi;
  GERI_AL.yigin.push({ tablo, onceki, id, sil, zaman: simdi, grup, sonraD: sonraD || '' });   // sonraD: bizim yazdığımız hâlin damgası
  if (GERI_AL.yigin.length > 60) GERI_AL.yigin.shift();
  geriAlCipi();
}
function geriAlCipi() {
  let c = document.getElementById('geriAlCip');
  if (!c) {
    c = el('button', { id: 'geriAlCip', type: 'button', class: 'geri-al-cip', title: 'Son işlemi geri al (Ctrl+Z)', onclick: () => { c.classList.remove('gorunur'); sonIslemiGeriAl(); } }, '↶ Geri al');
    document.body.append(c);
  }
  c.classList.add('gorunur');
  clearTimeout(c._z); c._z = setTimeout(() => c.classList.remove('gorunur'), 7000);
}
async function sonIslemiGeriAl() {
  if (izleyiciMi() || !GERI_AL.yigin.length) { bildir('Geri alınacak işlem yok'); return; }
  const grup = GERI_AL.yigin[GERI_AL.yigin.length - 1].grup;
  GERI_AL.sirada = true; let n = 0;
  const cip = document.getElementById('geriAlCip'); if (cip) cip.classList.remove('gorunur');
  try {
    while (GERI_AL.yigin.length && GERI_AL.yigin[GERI_AL.yigin.length - 1].grup === grup) {
      const x = GERI_AL.yigin[GERI_AL.yigin.length - 1];
      const simdiki = DB[x.tablo].find(k => k._id === x.id), esasD = x.sonraD || (simdiki && simdiki._d) || '';
      if (x.onceki) {
        const k = JSON.parse(JSON.stringify(x.onceki)), oncekiD = x.onceki._d || ''; if (simdiki && esasD) k._d = esasD; else delete k._d;
        await kayitYaz(x.tablo, k, false, { geriAl: true });
        if (oncekiD) for (const y of GERI_AL.yigin) if (y !== x && y.tablo === x.tablo && y.id === x.id && y.sonraD === oncekiD) y.sonraD = k._d;
      }
      else if (simdiki) await kayitYaz(x.tablo, { _id: x.id, _d: esasD }, true, { geriAl: true });
      GERI_AL.yigin.pop(); n++;
    }
    bildir(n + ' işlem geri alındı', 'iyi'); if (typeof ciz === 'function') ciz();
  } catch (e) { bildir('Geri alınamadı: ' + e.message, 'hata'); }
  finally { GERI_AL.sirada = false; }
}
const KENDI_YAZIM = new Set();
const kendiYazimEkle = (d, tablo, id) => { KENDI_YAZIM.add(FIRMA + '|' + (tablo || '*') + '|' + (id || '*') + '|' + d); if (KENDI_YAZIM.size > 3000) KENDI_YAZIM.delete(KENDI_YAZIM.values().next().value); };
const kendiYazimMi = (d, tablo, id) => KENDI_YAZIM.has(FIRMA + '|' + tablo + '|' + id + '|' + d) || KENDI_YAZIM.has(FIRMA + '|*|*|' + d);
function kayitBirlestir(tablo, onceki, oteki, benim) {
  const ayni = (a, b) => JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b);
  const alanlar = [...new Set([...Object.keys(onceki || {}), ...Object.keys(oteki || {})])].filter(a => !/^_/.test(a));
  const degisen = alanlar.filter(a => !ayni((onceki || {})[a], (oteki || {})[a]));
  if (!onceki || !oteki || !['cariler', 'urunler', 'hesaplar'].includes(tablo) || degisen.some(a => !ayni(onceki[a], benim[a]) && !ayni(oteki[a], benim[a]))) return { alan: degisen, birlesik: null };
  const b = Object.assign({}, benim); for (const a of degisen) if (oteki[a] === undefined) delete b[a]; else b[a] = oteki[a];
  return { alan: degisen, birlesik: b };
}
const alanAdi = a => (typeof GECMIS_ALAN !== 'undefined' && GECMIS_ALAN[a]) || a;
async function kayitYaz(tablo, kayit, sil, secenek) {
  if (OTURUM.lisansIptal) throw new Error(OTURUM.lisansIptal + ' Kayıt eklenemez, değiştirilemez, silinemez.');
  if (izleyiciMi()) throw new Error('Salt okunur kullanıcısınız — kayıt yapamazsınız (yetkiyi yönetici verir)');
  if (DB.ayar.kilitTarih && H.kilitIhlali(DB.ayar.kilitTarih, tablo, kayit._id ? DB[tablo].find(k => k._id === kayit._id) : null, sil ? null : kayit))
    throw new Error(tarihG(DB.ayar.kilitTarih) + ' tarihine kadarki dönem kilitli — bu tarihte kayıt girilemez / değiştirilemez (kilidi yönetici Ayarlar → Belge & Fatura’dan açar)');
  const geriOnceki = kayit._id ? DB[tablo].find(k => k._id === kayit._id) : null; let geriKopya = geriOnceki ? JSON.parse(JSON.stringify(geriOnceki)) : null;
  if (!kayit._id) kayit._id = yeniId();
  let esas = (secenek && secenek.zorla) || tablo === 'ekler' ? '' : kayit._d || '';
  if (!sil) { kayit._d = new Date().toISOString(); if (kayit._d === esas) kayit._d = new Date(Date.now() + 1).toISOString(); kendiYazimEkle(kayit._d, tablo, kayit._id); }
  const damgaGeri = () => { if (!sil) { if (esas) kayit._d = esas; else delete kayit._d; } };   // yazılamadı: form aynı esasla yeniden dener
  if (CEVRIMDISI) return cdKayitYaz(tablo, kayit, sil, geriKopya);   // telefonda çevrimdışı: kayıt şifreli sıraya yazılır (cevrimdisi.js)
  {
    let c = {};
    for (;;) {
    try { c = await api(`/api/kayitYaz?firma=${FIRMA}&tablo=${tablo}&surum=${SURUM[tablo] || 0}`, sil ? { sil: kayit._id, esas } : { kayit, esas }); }
    catch (e) {
      if (e.kopuk && await cdDevamEt()) return cdKayitYaz(tablo, kayit, sil, geriKopya);   // bağlantı koptu: çevrimdışı devam (cevrimdisi.js)
      if (!/kayit bazli yazilmaz/.test(e.message)) { damgaGeri(); throw e; } c = { hata: e.message };
    }
      if (!c.degisti) break;
      const oteki = c.kayit || null;
      if (!(secenek && secenek.geriAl) && (oteki ? kendiYazimMi(oteki._d, tablo, kayit._id) : kendiYazimMi('sil', tablo, kayit._id))) { esas = ''; continue; }
      { const l = DB[tablo].slice(), i = l.findIndex(k => k._id === kayit._id); if (i >= 0) { if (oteki) l[i] = oteki; else l.splice(i, 1); } else if (oteki) l.push(oteki); DB[tablo] = l; }
      const r = kayitBirlestir(tablo, geriKopya && geriKopya._d === esas ? geriKopya : null, oteki, kayit);
      if (!sil && r.birlesik) { const d = kayit._d; for (const a of Object.keys(kayit)) delete kayit[a]; Object.assign(kayit, r.birlesik, { _d: d }); esas = oteki._d || ''; bildir('Başka pencerede yapılan değişiklik korundu: ' + r.alan.map(alanAdi).join(', '), 'iyi'); geriKopya = JSON.parse(JSON.stringify(oteki)); continue; }   // geri alınırsa ONUN hâline dönülür
      const soru = !oteki ? 'Bu kayıt siz açıkken başka bir pencerede SİLİNMİŞ.' + (sil ? '' : ' Yeniden oluşturulsun mu?')
        : 'Bu kayıt siz açıkken başka bir pencerede değiştirilmiş' + (geriKopya && geriKopya._d === esas && r.alan.length ? ' (' + r.alan.slice(0, 6).map(alanAdi).join(', ') + ')' : '') + '. ' + (sil ? 'Yine de silinsin mi?' : 'Sizinki kaydedilirse oradaki değişiklik kaybolur.');
      if (sil && !oteki) { c = { ok: true, surum: c.surum }; break; }
      if (!(await onay(soru, sil ? 'Sil' : !oteki ? 'Yeniden oluştur' : 'Benimkini kaydet', true))) { damgaGeri(); throw new Error('Kaydedilmedi. Güncel hâlini görmek için formu kapatıp yeniden açın.'); }
      esas = oteki ? oteki._d || '' : '';
      geriKopya = oteki ? JSON.parse(JSON.stringify(oteki)) : null;
    }
    if (c.ok) {
      if (Array.isArray(c.veri)) DB[tablo] = c.veri;
      else {
        const liste = DB[tablo].slice(), i = liste.findIndex(k => k._id === kayit._id);
        if (sil) { if (i >= 0) liste.splice(i, 1); } else if (i >= 0) liste[i] = kayit; else liste.push(kayit);
        DB[tablo] = liste;
      }
      if (sil) kendiYazimEkle('sil', tablo, kayit._id);
      SURUM[tablo] = c.surum; geriAlKaydet(tablo, geriKopya, kayit._id, sil, sil ? '' : kayit._d); cdYenileSonra(); return kayit;
    }
    if (!/kayit bazli yazilmaz/.test(c.hata || '')) { damgaGeri(); throw new Error(c.hata || 'Kayıt yazılamadı'); }
  }
  for (let deneme = 0; deneme < 4; deneme++) {
    const liste = DB[tablo].slice();
    const i = liste.findIndex(k => k._id === kayit._id);
    if (sil) { if (i >= 0) liste.splice(i, 1); }
    else if (i >= 0) liste[i] = kayit; else liste.push(kayit);
    const c = await api(`/api/kaydet?firma=${FIRMA}&tablo=${tablo}&surum=${SURUM[tablo] || 0}`, liste);
    if (c.ok) { DB[tablo] = liste; SURUM[tablo] = c.surum; geriAlKaydet(tablo, geriKopya, kayit._id, sil); return kayit; }
    if (c.catisma) { DB[tablo] = Array.isArray(c.veri) ? c.veri : []; SURUM[tablo] = c.surum; continue; }
    throw new Error(c.hata || 'Kayıt yazılamadı');
  }
  throw new Error('Kayıt başka bir pencereyle çakıştı. Sayfayı yenileyip tekrar deneyin.');
}
async function ayarYaz(degisiklik) {
  if (CEVRIMDISI) { DB.ayar = Object.assign({}, DB.ayar, degisiklik); return; }   // çevrimdışı: yalnız bu oturumda (ör. yeni kategori; aktarımda belgeden eklenir)
  for (let deneme = 0; deneme < 4; deneme++) {
    const yeni = Object.assign({}, DB.ayar, degisiklik);
    const c = await api(`/api/kaydet?firma=${FIRMA}&tablo=ayar&surum=${SURUM.ayar || 0}`, yeni);
    if (c.ok) { DB.ayar = yeni; SURUM.ayar = c.surum; return; }
    if (c.catisma) { DB.ayar = c.veri && !Array.isArray(c.veri) ? c.veri : {}; SURUM.ayar = c.surum; continue; }
    throw new Error(c.hata || 'Ayar yazılamadı');
  }
  throw new Error('Ayar yazılamadı: başka bir pencere aynı anda değiştiriyor — yeniden deneyin');
}
async function firmalarYaz(liste) {
  const c = await api(`/api/kaydet?firma=_genel&tablo=firmalar&surum=${GENEL_SURUM}`, liste);
  if (!c.ok) throw new Error(c.catisma ? 'Firma listesi başka pencerede değişti, sayfayı yenileyin.' : (c.hata || 'Yazılamadı'));
  FIRMALAR = liste; GENEL_SURUM = c.surum;
}

function yeniId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
const bul = (tablo, id) => DB[tablo].find(k => k._id === id);

const _paraFmt = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const para = tl => _paraFmt.format(H.yuv(tl));          // TL → "1.234,56"
const paraK = k => _paraFmt.format((k || 0) / 100);      // kuruş → "1.234,56"
function tarihG(t) { if (!t) return ''; const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(t)); return m ? `${m[3]}.${m[2]}.${m[1]}` : String(t).replace(/[<>&"'`]/g, ''); }
const guvenliLogo = l => /^data:image\/(png|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(l || '') ? l : '';
function bugun() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
const AY_ADLARI = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const ayAdi = ay => AY_ADLARI[+ay.slice(5, 7) - 1] + ' ' + ay.slice(0, 4);
const kucuk = s => String(s || '').toLocaleLowerCase('tr-TR');

function el(etiket, ozellik, ...cocuklar) {
  const e = document.createElement(etiket);
  if (ozellik) for (const [k, v] of Object.entries(ozellik)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'selected') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of cocuklar.flat(3)) if (c != null && c !== false) e.append(c instanceof Node ? c : String(c));
  return e;
}
const $ = (s, k) => (k || document).querySelector(s);

function bosDurum(baslik, alt, ik) {
  return el('div', { class: 'bos-durum kucuk', role: 'status' }, el('span', { class: 'bos-ikon', 'aria-hidden': 'true' }, ikon(ik || 'kutu', 22)),
    el('b', null, baslik), alt ? el('span', null, alt) : null);
}
function bildir(mesaj, tur, eylemler) {
  const k = $('#bildirim');
  const ey = (eylemler || []).filter(Boolean);
  const b = el('div', { class: 'bildirim ' + (tur || '') + (ey.length ? ' eylemli' : ''), role: tur === 'hata' ? 'alert' : null },
    el('span', { class: 'bildirim-ikon', 'aria-hidden': 'true' }, tur === 'iyi' ? '✓' : tur === 'hata' ? '!' : 'i'), el('span', null, mesaj),
    ey.length ? el('span', { class: 'bildirim-eylem' }, ey.map(e => el('button', { type: 'button', onclick: () => { b.remove(); try { e.tik(); } catch (h) { console.warn(h); } } }, e.ad))) : null);
  k.append(b);
  const sure = tur === 'hata' ? 6000 : ey.length ? 9000 : 3000;
  let z1, z2;
  const kur = () => { z1 = setTimeout(() => b.classList.add('git'), sure); z2 = setTimeout(() => b.remove(), sure + 500); };
  if (ey.length) { b.addEventListener('mouseenter', () => { clearTimeout(z1); clearTimeout(z2); b.classList.remove('git'); }); b.addEventListener('mouseleave', kur); }
  kur();
}

function girisAlanlari(kutu) {
  return [...kutu.querySelectorAll('.pencere-govde input, .pencere-govde select, .pencere-govde textarea')].filter(x =>
    !['hidden', 'file', 'checkbox', 'radio', 'button', 'submit'].includes(x.type) && !x.disabled && !x.readOnly &&
    !x.closest('[hidden], details:not([open]) > :not(summary)') && x.getClientRects().length);
}
function alanaGit(x) {
  if (!x) return;
  x.focus();
  if (x.tagName === 'INPUT' && x.select && x.type !== 'date') x.select();
}
const anaDugme = kutu => [...kutu.querySelectorAll('button[data-ana]')].pop();
function enterIlerle(e, kutu) {
  const t = e.target, geri = e.shiftKey;
  const L = girisAlanlari(kutu), ana = anaDugme(kutu);
  if (L.length <= 1 && !geri) { if (ana) { e.preventDefault(); ana.click(); } return; }
  e.preventDefault();
  const sonrasi = oge => L.find(x => !oge.contains(x) && (oge.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING));
  const dipte = () => { if (ana && !ana.disabled) ana.focus(); };
  const tr = t.closest('table.satirlar tbody tr');
  if (tr && !geri) {
    const tb = tr.parentElement, satir = L.filter(x => tr.contains(x)), son = tr === tb.lastElementChild;
    const bos = x => !x || !x.value.trim() || x.value.trim() === '0,00';
    if (son && tr !== tb.firstElementChild && t.dataset.a === 'ac' && bos(t)) { const s = sonrasi(tb); if (s) alanaGit(s); else dipte(); return; }
    if (son && t === satir[satir.length - 1] && tb.yeniSatir && !(bos(tr.querySelector('[data-a=ac]')) && bos(tr.querySelector('[data-a=fi]')))) { tb.yeniSatir(); return; }
  }
  const i = L.indexOf(t);
  let hedef;
  if (i >= 0) hedef = L[i + (geri ? -1 : 1)];
  else hedef = geri ? L.filter(x => t.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_PRECEDING).pop() : sonrasi(t);   // onay kutusu gibi zincir dışı alan
  if (hedef) alanaGit(hedef); else if (!geri) dipte();
}

function pencere(baslik, govde, dugmeler, secenek) {
  secenek = secenek || {};
  return new Promise(coz => {
    const onceki = document.activeElement;
    const dis = el('div', { class: 'perde' });
    const kutu = el('div', { class: 'pencere' + (secenek.genis ? ' genis' : '') + (secenek.sinif ? ' ' + secenek.sinif : ''), role: 'dialog', tabindex: '-1', 'aria-modal': 'true', 'aria-label': baslik });
    const sonPerde = () => [...document.querySelectorAll('.perde')].pop();
    const ustte = () => sonPerde() === dis;
    const odaklanabilir = () => [...kutu.querySelectorAll('a[href], button, input, select, textarea, summary, [tabindex]')]
      .filter(x => x.tabIndex >= 0 && !x.matches(':disabled') && x.getClientRects().length && getComputedStyle(x).visibility === 'visible');
    let kapali = false, isleniyor = false, soruyor = false;
    const kapat = sonuc => {
      if (kapali) return;
      kapali = true;
      const odakDon = ustte();
      dis.remove();
      document.removeEventListener('keydown', tus, true);
      document.removeEventListener('focusin', odagiKoru);
      if (odakDon) (onceki?.isConnected && !onceki.matches(':disabled') ? onceki : sonPerde()?.firstElementChild || $('#icerik'))?.focus({ preventScroll: true });
      coz(sonuc);
    };
    dis.kapat = kapat;
    let kirli = !!secenek.kirli;   // geri getirilen taslak baştan "kaydedilmemiş" sayılır
    const vazgec = async () => {
      if (isleniyor || soruyor) return;
      if (kirli && anaDugme(kutu) && !secenek.sormadan) {
        soruyor = true;
        const kabul = await onay('Kaydedilmemiş değişiklikler var. Kaydetmeden kapatılsın mı?', 'Kaydetmeden kapat', true);
        soruyor = false;
        if (!kabul) return;
      }
      kapat(null);
    };
    const dugmeEl = (dugmeler || []).map(d => {
      const b = el('button', { class: 'dugme ' + (d.tur || '') + (d.ad === 'Vazgeç' ? ' vazgec-dugme' : '') + (d.sinif ? ' ' + d.sinif : ''), type: 'button' }, d.ad);
      b.addEventListener('click', async () => {
        if (b.disabled || isleniyor) return;
        isleniyor = true;
        b.disabled = true;
        const adi = b.textContent, bekle = setTimeout(() => { b.textContent = 'İşleniyor…'; }, 400);   // uzun işlemde (entegratör) görünür geri bildirim
        const bitti = () => { clearTimeout(bekle); b.textContent = adi; };
        try {
          const r = d.tik ? await d.tik() : undefined;
          bitti();
          if (r === false) { b.disabled = false; return; }
          kapat(r === undefined ? d.ad : r);
        } catch (e) { bitti(); b.disabled = false; bildir(e.message, 'hata'); }
        finally { isleniyor = false; }
      });
      if (d.tur === 'ana') b.dataset.ana = '1';
      if (d.diger) b.dataset.diger = '1';
      return b;
    });
    const digerler = dugmeEl.filter(b => b.dataset.diger);
    if (digerler.length > 1) {
      const menu = el('details', { class: 'alt-diger' }, el('summary', { class: 'dugme' }, 'Diğer işlemler ▴'), el('div', { class: 'alt-diger-liste' }, digerler));
      dugmeEl.splice(dugmeEl.indexOf(digerler[0]), 0, menu);
      for (const b of digerler) { dugmeEl.splice(dugmeEl.indexOf(b), 1); b.addEventListener('click', () => { menu.open = false; }); }
      kutu.addEventListener('mousedown', e => { if (menu.open && !menu.contains(e.target)) menu.open = false; });
    }
    const odagiKoru = e => {
      if (ustte() && !kutu.contains(e.target)) (odaklanabilir()[0] || kutu).focus({ preventScroll: true });
    };
    const silDugmesi = () => kutu.querySelector('.pencere-alt button.tehlike');
    const tus = e => {
      if (!ustte()) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); vazgec(); }
      else if (e.key === 'Tab') {
        const odaklar = odaklanabilir(), i = odaklar.indexOf(document.activeElement);
        if (i < 0 || i === (e.shiftKey ? 0 : odaklar.length - 1)) {
          e.preventDefault();
          (odaklar[e.shiftKey ? odaklar.length - 1 : 0] || kutu).focus();
        }
      }
      else if ((e.key === 'F4' || e.key === 'Insert') && !e.ctrlKey && !e.shiftKey && !e.altKey) {
        const b = e.target.closest?.('.cari-kutu')?.querySelector('.yeni-cari') || [...kutu.querySelectorAll('.cari-kutu .yeni-cari')].find(x => x.getClientRects().length);
        if (b) { e.preventDefault(); e.stopPropagation(); b.click(); }
      }
      else if (e.key === 'F1') {   // ÇIRÇIR: F1 kaydı siler (silme yine onay sorar)
        e.preventDefault(); e.stopPropagation();
        const b = silDugmesi(); if (b && !b.disabled) b.click();
      }
      else if ((e.ctrlKey || e.metaKey) && (e.key === 'p' || e.key === 'P')) {
        const b = dugmeEl.filter(x => x.matches?.('button')).find(x => /yazdır|makbuz|pusula|🖨/i.test(x.textContent));
        if (b) { e.preventDefault(); e.stopPropagation(); b.click(); }
      }
      else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && e.target.tagName === 'BUTTON' && e.target.closest('.pencere-alt')) {
        const B = [...kutu.querySelectorAll('.pencere-alt button')].filter(x => !x.disabled && x.getClientRects().length);
        const n = B[B.indexOf(e.target) + (e.key === 'ArrowRight' ? 1 : -1)];
        if (n) { e.preventDefault(); n.focus(); }
      }
      else if (e.key === 'F2' || ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S' || e.key === 'Enter'))) {
        e.preventDefault(); e.stopPropagation();   // Ctrl+S tarayıcının "sayfayı kaydet"ini açmasın
        const ana = anaDugme(kutu); if (ana && !ana.disabled) ana.click();
      }
      else if ((e.key === 'PageUp' || e.key === 'PageDown') && secenek.gezin && e.target.tagName !== 'SELECT' && !e.ctrlKey && !e.altKey) {
        const f = e.key === 'PageUp' ? secenek.gezin.onceki : secenek.gezin.sonraki;
        if (f) { e.preventDefault(); (async () => { await vazgec(); if (kapali) setTimeout(f, 60); })(); }
      }
      else if (e.key === 'Enter' && !e.altKey && !e.isComposing && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && kutu.contains(e.target)) {
        if (e.target.dataset.enterYok || ['button', 'submit', 'file'].includes(e.target.type)) return;
        if (e.target.tagName === 'TEXTAREA' && e.shiftKey) return;   // satır başı
        enterIlerle(e, kutu);
      }
    };
    kutu.append(el('div', { class: 'pencere-baslik' }, el('h2', null, baslik), el('button', { class: 'kapat-x', type: 'button', 'aria-label': 'Kapat', title: 'Kapat (Esc)', onclick: () => vazgec() }, '×')),
      el('div', { class: 'pencere-govde' }, govde), ...(dugmeEl.length ? [el('div', { class: 'pencere-alt' }, dugmeEl)] : []));   // append(null) "null" yazar
    dis.append(kutu);
    kutu.addEventListener('focusin', e => {
      for (const th of kutu.querySelectorAll('table.satirlar th.odakta')) th.classList.remove('odakta');
      const td = e.target.closest('table.satirlar tbody td');
      if (td) { const th = td.closest('table').querySelectorAll('thead th')[td.cellIndex]; if (th) th.classList.add('odakta'); }
      if (e.target.classList.contains('sayi')) setTimeout(() => { if (document.activeElement === e.target) e.target.select(); }, 0);
    });
    if (anaDugme(kutu) && kutu.querySelectorAll('.pencere-govde input:not([type=hidden]), .pencere-govde select').length >= 2) {
      const tus_ = (k, ad) => el('span', null, el('kbd', null, k), ' ' + ad);
      kutu.querySelector('.pencere-alt').prepend(el('div', { class: 'tus-ipucu' }, tus_('Enter', 'sonraki alan'), tus_('Shift+Enter', 'önceki'),
        kutu.querySelector('table.satirlar') ? tus_('Enter', 'son satırda yeni satır') : null, kutu.querySelector('.cari-kutu .yeni-cari') ? tus_('F4 / Ins', 'yeni cari') : null, kutu.querySelector('.pencere-alt button.tehlike') ? tus_('F1', 'sil') : null, secenek.gezin ? tus_('PgUp/PgDn', 'önceki / sonraki kayıt') : null, tus_('F2', 'kaydet'), tus_('Esc', 'kapat')));
    }
    dis.addEventListener('mousedown', e => { if (e.target === dis) vazgec(); });
    for (const t of ['input', 'change']) kutu.addEventListener(t, e => { if (e.isTrusted && !(e.target.closest && e.target.closest('[data-kirletmez]'))) kirli = true; });
    document.addEventListener('keydown', tus, true);
    document.addEventListener('focusin', odagiKoru);
    document.body.append(dis);
    setTimeout(() => { dis.style.animation = 'none'; kutu.style.animation = 'none'; }, 450);
    if (secenek.acildi) secenek.acildi(kapat);
    if (ustte()) {
      const ilk = girisAlanlari(kutu)[0] || dugmeEl[0] || odaklanabilir()[0] || kutu;
      alanaGit(ilk);
    }
  });
}
const onay = (soru, evetAd, tehlike) => pencere('Onay', el('p', null, soru), [{ ad: 'Vazgeç' }, { ad: evetAd || 'Evet', tur: tehlike ? 'tehlike ana' : 'ana', tik: () => true }]).then(r => r === true);

function kusak(no, baslik, ...cocuklar) {
  return el('section', { class: 'kusak k' + no }, el('h3', { class: 'kusak-baslik' }, baslik), ...cocuklar);
}
function alan(etiket, girdi, ipucu) {
  return el('label', { class: 'alan' }, el('span', null, etiket), girdi, ipucu ? el('small', null, ipucu) : null);
}
function sayiKutu(deger, ozellik) {
  const k = el('input', Object.assign({ type: 'text', inputmode: 'decimal', class: 'sayi', value: deger ? para(deger) : '' }, ozellik || {}));
  k.addEventListener('blur', () => { if (k.value.trim()) k.value = para(H.sayiCoz(k.value)); });
  binlikBagla(k);
  return k;
}
const miktarKutu = (v, ozellik) => binlikBagla(el('input', Object.assign({ type: 'text', inputmode: 'decimal', class: 'sayi kisa',
  value: v === '' || v == null || isNaN(+v) ? '' : (+v).toLocaleString('tr-TR', { maximumFractionDigits: 4 }) }, ozellik || {})));
function binlikBagla(k) {
  let elleNokta = false;   // kullanıcı kendi noktasını yazdıysa dokunulmaz: "1.5" sessizce 15 olmasın (H.sayiCoz ikisini de doğru okur)
  k.addEventListener('input', e => {
    const ham = k.value;
    if (ham.length <= 1) elleNokta = false;
    if (e.data === '.') elleNokta = true;
    if (!ham || elleNokta) return;
    const eksi = ham.trim().startsWith('-');
    const [tam, ...kalan] = ham.replace(/[^\d,]/g, '').split(',');
    if (!tam) { k.value = (eksi ? '-' : '') + ham.replace(/[^\d,]/g, ''); return; }
    const yeni = (eksi ? '-' : '') + tam.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (kalan.length ? ',' + kalan.join('').slice(0, 4) : '');
    if (yeni === ham) return;
    const sonaYakin = k.selectionStart >= ham.length - 1;
    k.value = yeni;
    if (sonaYakin) { try { k.setSelectionRange(yeni.length, yeni.length); } catch { /* yoksay */ } }
  });
  return k;
}
function secim(liste, secili, bosAd) {
  const s = el('select');
  if (bosAd !== undefined) s.append(el('option', { value: '' }, bosAd));
  for (const o of liste) s.append(el('option', { value: o.d, selected: o.d === secili }, o.a));
  return s;
}
function cariKutu(seciliId, tur, ortakListe) {   // ortakListe: çok satırlı ekranda bütün kutuların paylaştığı <datalist>
  const id = ortakListe ? ortakListe.id : 'cl' + yeniId();
  const liste = ortakListe || el('datalist', { id });
  const cariler = ortakListe ? [] : DB.cariler.filter(c => !c.arsiv && (!tur || c.tur === tur || c.tur === 'ikisi'));
  for (const c of cariler) liste.append(el('option', { value: c.ad }));
  const s = bul('cariler', seciliId);
  const k = el('input', { type: 'text', list: id, value: s ? s.ad : '', placeholder: 'Cari adı yazın…', autocomplete: 'off' });
  const esle = () => { const c = DB.cariler.find(x => kucuk(x.ad) === kucuk(k.value.trim())); k.dataset.id = c ? c._id : ''; };
  k.addEventListener('input', esle); k.addEventListener('change', esle);
  k.dataset.id = s ? s._id : '';
  const yeniCari = () => cariForm({ ad: k.value.trim(), tur: tur && tur !== 'ikisi' ? tur : undefined, _donus: c2 => { k.value = c2.ad; k.dataset.id = c2._id; liste.append(el('option', { value: c2.ad })); k.dispatchEvent(new Event('change', { bubbles: true })); k.focus(); } });
  if (!izleyiciMi()) k.addEventListener('keydown', e => {
    if (e.key !== 'F4') return;
    e.preventDefault(); e.stopPropagation();
    yeniCari();
  });
  const yeniDugme = izleyiciMi() ? null : el('button', { type: 'button', class: 'dugme yeni-cari', title: 'Yeni cari aç (F4)', 'data-enter-yok': '1', onclick: yeniCari }, '+ Yeni cari');
  if (yeniDugme) yeniDugme.dataset.enterYok = '1';
  return el('span', { class: 'cari-kutu' }, k, yeniDugme, ortakListe ? null : liste);
}
function kaydetVeYeni(dugmeler, yeniAc) {
  const i = dugmeler.findIndex(d => d.tur === 'ana' && d.ad === 'Kaydet');
  if (i < 0) return;
  const ana = dugmeler[i];
  dugmeler.splice(i, 0, { ad: 'Kaydet ve Yeni', tik: async () => {
    const r = await ana.tik();
    if (r === false) return false;
    setTimeout(yeniAc, 120);
    return true;
  } });
}
const cariKutuId = kap => { const k = kap.querySelector('input'); return k.dataset.id || ''; };
const cariKutuMetin = kap => kap.querySelector('input').value.trim();

function tablo(o) {
  let bosV = null;
  const t = el('table', { class: 'liste' + (o.satirTik ? ' tiklanir' : '') });
  const sayfa = TB.sayfa();
  if (TB.uygunMu(sayfa)) TB.hazirla(sayfa);
  const imza = [sayfa, o.kimlik, o.kolonlar.map(k => k.ad).join(',')].filter(Boolean).join('|');
  let anahtar = imza + '#0', icerikte = false, zaman = null;
  const baslik = el('thead'), govde = el('tbody'), alt = el('tfoot'), bilgi = el('caption', { class: 'ss-bilgi' });
  const deger = (k, r) => k.al ? k.al(r) : r[k.alan];
  const yaz = (k, r) => {
    if (k.ciz) return k.ciz(r);
    const v = deger(k, r);
    if (k.tur === 'para') return v == null || v === '' ? '' : para(v);
    if (k.tur === 'paraK') return v == null || v === '' ? '' : paraK(v);
    if (k.tur === 'tarih') return tarihG(v);
    return v == null ? '' : String(v);
  };
  const metin = (k, r) => { const v = yaz(k, r); return v && v.nodeType ? v.textContent : String(v == null ? '' : v); };
  const sinif = k => k.sinif || (k.tur && k.tur.startsWith('para') ? 'sag' : '');
  const secili = new Set();
  let gorunen = [];
  const secKolon = o.secim ? { ad: '', sinif: 'sec-hucre', secimKolon: true, ciz: r => {
    const kutu = el('input', { type: 'checkbox', 'aria-label': 'Satırı seç', 'data-kirletmez': '1', checked: secili.has(o.secim.anahtar(r)) || null });
    kutu.addEventListener('change', () => { kutu.checked ? secili.add(o.secim.anahtar(r)) : secili.delete(o.secim.anahtar(r)); secimCiz(); });
    return el('label', { class: 'sec-alan', onclick: e => e.stopPropagation() }, kutu);   // dokunma alanı kutudan büyük (telefonda 44 px)
  } } : null;
  const kolonlarAsil = () => {
    if (!icerikte) return o.kolonlar;
    const gizli = TB.gizliler(sayfa), k = o.kolonlar.filter(x => !x.ad || !gizli.has(x.ad));
    return k.some(x => x.ad) ? k : o.kolonlar;
  };
  const kolonlar = () => secKolon ? [secKolon, ...kolonlarAsil()] : kolonlarAsil();
  const secimSatiri = el('tr', { class: 'secim-satir', hidden: true });
  const secimCiz = () => {
    if (!o.secim) return;
    const bu = o.satirlar.filter(r => secili.has(o.secim.anahtar(r)));
    secimSatiri.hidden = !bu.length;
    const hepsi = baslik.querySelector('.sec-hepsi');
    if (hepsi) { const g = gorunen.filter(r => secili.has(o.secim.anahtar(r))).length; hepsi.checked = !!gorunen.length && g === gorunen.length; hepsi.indeterminate = g > 0 && g < gorunen.length; }
    secimSatiri.replaceChildren(el('th', { colspan: kolonlar().length }, el('div', { class: 'secim-cubuk' }, el('b', null, bu.length + ' kayıt seçili'),
      ...o.secim.islemler.map(i => el('button', { type: 'button', class: 'dugme kucuk' + (i.ana ? ' ana' : ''), onclick: async () => { try { await i.tik(bu); } catch (e) { bildir(e.message, 'hata'); } } }, i.ad)),
      el('button', { type: 'button', class: 'dugme kucuk hayalet', onclick: () => { secili.clear(); govdeCiz(); secimCiz(); } }, 'Seçimi kaldır'))));
  };
  const suzulebilir = () => !(o.satirSinif && o.satirlar.some(r => /\b(grup|ara|net)\b/.test(o.satirSinif(r) || '')));
  const kosullar = () => {
    if (!icerikte || !suzulebilir()) return [];
    const d = TB.suz[anahtar] || {};
    return kolonlar().filter(k => k.ad && d[k.ad]).map(k => [k, H.suzKosul(d[k.ad]), d[k.ad]]).filter(x => x[1]);
  };
  const suzSatir = liste => { const k = kosullar(); return k.length ? liste.filter(r => k.every(([kol, uy]) => uy(metin(kol, r)))) : liste.slice(); };
  const sira = () => o.siralama === false ? {} : TB.sira[anahtar] || { ad: o.sirala || null, ters: !!o.ters };
  const sirala = liste => {
    const { ad, ters } = sira(), k = ad && o.kolonlar.find(x => x.ad === ad);
    if (!k) return liste;
    const bos = v => v == null || v === '';
    return liste.sort((a, b) => {
      const x = deger(k, a), y = deger(k, b);
      if (bos(x) || bos(y)) return bos(x) - bos(y);
      const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'tr', { numeric: true });
      return ters ? -r : r;
    });
  };
  const govdeCiz = () => {
    const kl = kolonlar(), kos = kosullar();
    const satirlar = sirala(suzSatir(o.satirlar));
    gorunen = satirlar;
    govde.replaceChildren(...(satirlar.length ? satirlar.map(r => {
      const tr = el('tr', { class: o.satirSinif ? o.satirSinif(r) || '' : '' },
        kl.map(k => el('td', { class: [sinif(k), k.mobil].filter(Boolean).join(' '), 'data-ad': k.ad }, yaz(k, r))));
      if (o.satirTik) {
        tr.tabIndex = 0;
        tr.addEventListener('click', e => { if (!e.target.closest('button,a,input,select,textarea,label,summary')) o.satirTik(r); });
        tr.addEventListener('keydown', e => {
          if (e.target !== tr || !['Enter', ' '].includes(e.key)) return;
          e.preventDefault();
          o.satirTik(r);
        });
      }
      return tr;
    }) : [el('tr', { class: 'bos' }, (bosV = typeof o.bos === 'function' ? o.bos() : null, el('td', { colspan: kl.length }, el('span', { class: 'bos-ikon', 'aria-hidden': 'true' }, ikon('kutu', 26)), el('b', null, kos.length ? 'Süzgece uyan kayıt yok' : bosV ? bosV.baslik : o.bos || 'Kayıt yok'), kos.length ? el('small', null, 'Aramayı ya da süzgeci değiştirin.') : bosV && bosV.alt ? el('small', null, bosV.alt) : null,
      !kos.length && bosV && bosV.eylem ? el('button', { type: 'button', class: 'dugme kucuk bos-eylem', onclick: bosV.eylem.tik }, bosV.eylem.ad) : null)))]));
    const toplamVar = kl.some(k => k.toplam);
    alt.replaceChildren(toplamVar && satirlar.length ? el('tr', null, kl.map((k, i) => {
      if (!k.toplam) return el('td', { 'data-ad': k.ad }, i === 0 ? 'Toplam' : '');
      const top = satirlar.reduce((t, r) => t + (k.tur === 'para' ? H.kurus(deger(k, r)) : (+deger(k, r) || 0)), 0);
      return el('td', { class: 'sag', 'data-ad': k.ad }, paraK(top));
    })) : '');
    if (kos.length) {
      bilgi.textContent = 'Sütun süzgeci — ' + kos.map(([k, , ifade]) => k.ad + ': ' + ifade).join(' · ') + ' — ' + satirlar.length + ' / ' + o.satirlar.length + ' satır';
      t.prepend(bilgi);
    } else bilgi.remove();
    o.gorunenDegisti?.(satirlar);
    secimCiz();
    if (icerikte) TB.sigdirSonra();
  };
  const basCiz = () => {
    const kl = kolonlar(), { ad, ters } = sira(), d = TB.suz[anahtar] || {};
    const ust = el('tr', null, kl.map((k, i) => el('th', {
      scope: 'col',
      'data-ad': k.ad,
      class: sinif(k) + (ad === k.ad && k.ad ? ' sirali' + (ters ? ' ters' : '') : ''),
      'aria-sort': ad === k.ad && k.ad ? (ters ? 'descending' : 'ascending') : null
    }, k.secimKolon ? el('input', { type: 'checkbox', class: 'sec-hepsi', 'aria-label': 'Görünenlerin hepsini seç', 'data-kirletmez': '1', onchange: e => {
      for (const r of gorunen) e.target.checked ? secili.add(o.secim.anahtar(r)) : secili.delete(o.secim.anahtar(r));
      govdeCiz();
    } }) : k.ad && o.siralama !== false && k.siralama !== false ? el('button', { class: 'tablo-sirala', type: 'button', onclick: e => {
      const odakli = document.activeElement === e.currentTarget;
      TB.sira[anahtar] = { ad: k.ad, ters: ad === k.ad && !ters };
      ciz();
      if (odakli) baslik.rows[0].cells[i].firstElementChild.focus({ preventScroll: true });
    } }, k.ad) : k.ad)));
    const acik = icerikte && suzulebilir() && (TB.suzgecAcik() || Object.values(d).some(Boolean));
    baslik.replaceChildren(...(o.secim ? [secimSatiri] : []), ust, ...(acik ? [el('tr', { class: 'ss-satir' }, kl.map(k => {
      if (!k.ad) return el('th', { 'data-ad': '' });
      const g = el('input', { type: 'text', class: 'ss-kutu' + (d[k.ad] ? ' dolu' : ''), value: d[k.ad] || '', autocomplete: 'off', spellcheck: 'false',
        'aria-label': k.ad + ' sütununda süz', 'data-kirletmez': '1', title: 'metin · !içermeyen · =tam · a|b · >1000 · 1000..5000 · 10.2026 · 01.10.2026..15.10.2026' });
      const degeriAl = () => {
        (TB.suz[anahtar] || (TB.suz[anahtar] = {}))[k.ad] = g.value.trim();
        g.classList.toggle('dolu', !!g.value.trim());
      };
      g.addEventListener('input', () => { degeriAl(); clearTimeout(zaman); zaman = setTimeout(govdeCiz, 180); });
      g.addEventListener('keydown', e => {
        if (e.key !== 'Escape' || !g.value) return;
        e.stopPropagation(); g.value = ''; clearTimeout(zaman); degeriAl(); govdeCiz(); TB.aracCiz();
      });
      g.addEventListener('change', () => TB.aracCiz());
      return el('th', { class: sinif(k), 'data-ad': k.ad }, g);
    }))] : []));
  };
  const ciz = () => { basCiz(); govdeCiz(); };
  ciz();
  t.append(baslik, govde, alt);
  t._yenile = yeniSatirlar => { o.satirlar = yeniSatirlar; govdeCiz(); };
  t._tb = { kolonlar: o.kolonlar, satirlar: () => sirala(suzSatir(o.satirlar)), ciz, excelSatir: liste => TB.sira[anahtar] ? sirala(suzSatir(liste)) : suzSatir(liste), icerikte: () => icerikte, suzulebilir, suzulu: () => kosullar().length > 0 };
  queueMicrotask(() => {
    if (!TB.uygunMu(sayfa) || (!o.araclar && o.kolonlar.length < 3) || !t.closest('#icerik')) return;
    icerikte = true;
    const oncekiler = [...document.querySelectorAll('#icerik table.liste')];
    anahtar = imza + '#' + oncekiler.slice(0, oncekiler.indexOf(t)).filter(x => x._tb && x._tb.kolonlar.map(k => k.ad).join(',') === o.kolonlar.map(k => k.ad).join(',')).length;
    ciz();
    TB.kur();
  });
  const kap = el('div', { class: 'tablo-kap' }, t);
  if (window.ResizeObserver) new ResizeObserver(() => { const k = t.parentElement; if (k && k.clientWidth && k.classList.contains('tablo-kap')) k.classList.toggle('sigar', t.offsetWidth <= k.clientWidth + 1); }).observe(t);
  return kap;
}

function csvIndir(dosyaAdi, kolonlar, satirlar) {
  [kolonlar, satirlar] = TB.excel(kolonlar, satirlar);   // ekrandaki sütun süzgeci ve gizli sütunlar
  const hucre = v => { v = v == null ? '' : String(v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const deger = (k, r) => {
    const v = k.al ? k.al(r) : r[k.alan];
    if (k.tur === 'para') return v == null || v === '' ? '' : para(v);
    if (k.tur === 'paraK') return v == null || v === '' ? '' : paraK(v);
    if (k.tur === 'tarih') return tarihG(v);
    return v;
  };
  const satir = [kolonlar.map(k => hucre(k.ad)).join(';')].concat(satirlar.map(r => kolonlar.map(k => hucre(deger(k, r))).join(';')));
  const a = el('a', { href: URL.createObjectURL(new Blob(['﻿' + satir.join('\r\n')], { type: 'text/csv;charset=utf-8' })), download: dosyaAdi + '.csv' });
  document.body.append(a); a.click(); a.remove();
}

function dosyaIndir(ad, metin, tur) {
  const a = el('a', { href: URL.createObjectURL(new Blob([metin], { type: (tur || 'text/plain') + ';charset=utf-8' })), download: ad });
  document.body.append(a); a.click(); a.remove();
}

const EKRANLAR = {};
const MENU = [
  { ad: 'durum', baslik: 'Güncel Durum', ikon: 'ev', grup: 'Genel' },
  { ad: 'satislar', baslik: 'Satışlar', ikon: 'satis', grup: 'Alım & Satım' },
  { ad: 'teklifler', baslik: 'Teklif & Sipariş', ikon: 'belge', grup: 'Alım & Satım' },
  { ad: 'alislar', baslik: 'Alışlar', ikon: 'sepet', grup: 'Alım & Satım' },
  { ad: 'giderler', baslik: 'Gelir & Gider', ikon: 'gelirgider', grup: 'Alım & Satım' },
  { ad: 'kasa', baslik: 'Kasa & Banka', ikon: 'banka', grup: 'Para' },
  { ad: 'cekler', baslik: 'Çek / Senet', ikon: 'cek', grup: 'Para' },
  { ad: 'krediler', baslik: 'Krediler', ikon: 'banka', grup: 'Para' },
  { ad: 'cariler', baslik: 'Cariler', ikon: 'kisiler', grup: 'Kayıtlar' },
  { ad: 'urunler', baslik: 'Ürün / Hizmet', ikon: 'kutu', grup: 'Kayıtlar' },
  { ad: 'stok', baslik: 'Stok & Depo', ikon: 'depo', grup: 'Kayıtlar' },
  { ad: 'demirbas', baslik: 'Demirbaşlar', ikon: 'kutu', grup: 'Kayıtlar' },
  { ad: 'edonusum', baslik: 'e-Dönüşüm', ikon: 'esenk', grup: 'Dijital' },
  { ad: 'raporlar', baslik: 'Raporlar', ikon: 'grafik', grup: 'Dijital' },
  { ad: 'baglanti', baslik: 'Telefon & Web', ikon: 'telefon', grup: 'Dijital' },
  { ad: 'ayarlar', baslik: 'Ayarlar', ikon: 'ayar', grup: 'Sistem' },
];
const IKON = {
  zil: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  ev: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h5v-6h4v6h5V9.5"/>',
  satis: '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  belge: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  sepet: '<path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6.2"/><circle cx="10" cy="20.5" r="1.3"/><circle cx="17" cy="20.5" r="1.3"/>',
  gelirgider: '<path d="M7 20V4M3 8l4-4 4 4M17 4v16M13 16l4 4 4-4"/>',
  banka: '<path d="M3 21h18M5 21V10M19 21V10M9.5 21V10M14.5 21V10M2 10l10-6 10 6"/>',
  cek: '<path d="M5 3h14v18l-2.5-1.6L14 21l-2-1.6-2 1.6-2.5-1.6L5 21z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  kisiler: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14a6.5 6.5 0 0 1 3.5 6"/>',
  kutu: '<path d="m21 8-9-5-9 5 9 5z"/><path d="M3 8v8l9 5 9-5V8M12 13v8"/>',
  depo: '<path d="M3 21V9l9-5 9 5v12"/><path d="M7 21v-8h10v8M7 17h10"/>',
  esenk: '<path d="M4 12a8 8 0 0 1 14-5.3L20 8.5M20 4v4.5h-4.5"/><path d="M20 12a8 8 0 0 1-14 5.3L4 15.5M4 20v-4.5h4.5"/>',
  grafik: '<path d="M3 3v18h18"/><path d="M7.5 16v-5M12.5 16V8M17.5 16V5"/>',
  telefon: '<rect x="6.5" y="2" width="11" height="20" rx="2.5"/><path d="M11 18h2"/>',
  ayar: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  yardim: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.8-.9 1.5V13M12 16.5h.01"/>',
  ara: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  ay: '<path d="M20.5 13.5A8.5 8.5 0 1 1 10.5 3.5a6.5 6.5 0 0 0 10 10z"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  simsek: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  arti: '<path d="M12 5v14M5 12h14"/>',
  yildiz: '<path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1L3.2 9.4l6.1-.8z"/>',
  cuzdan: '<path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1v-3"/><path d="M3 7h17a1 1 0 0 1 1 1v8h-5a3 3 0 0 1 0-6h5"/>',
  alacak: '<path d="M12 3v14M6 11l6 6 6-6M4 21h16"/>',
  borc: '<path d="M12 21V7M6 13l6-6 6 6M4 3h16"/>',
  takvim: '<rect x="3" y="4.5" width="18" height="17" rx="2"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
  saat: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  komut: '<path d="m4 17 6-5-6-5M12 19h8"/>',
  klavye: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M6 13h.01M18 13h.01M8 16h8M10 13h4"/>',
};
function ikon(ad, boy) {
  const sv = IKON[ad];
  if (!sv) return el('span', { class: 'ikon' }, ad || '');
  return el('span', { class: 'ikon', 'aria-hidden': 'true', html: '<svg viewBox="0 0 24 24" width="' + (boy || 20) + '" height="' + (boy || 20) + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + sv + '</svg>' });
}
function git(h) { if (location.hash === '#' + h) ciz(); else location.hash = h; }
let menuAcici = null;
function menuDurumu(acik, acici = null, odakDon = false) {
  document.body.classList.toggle('menu-acik', acik);
  $('#menuGolgesi').hidden = !acik;
  for (const b of document.querySelectorAll('button[aria-controls="menu"]')) b.setAttribute('aria-expanded', String(acik));
  if (acik) {
    menuAcici = acici;
    ($('#menu a.etkin') || $('#menu a'))?.focus();
  } else {
    if (odakDon) menuAcici?.focus();
    menuAcici = null;
  }
}
function menuDegistir(e) {
  const acik = document.body.classList.contains('menu-acik');
  menuDurumu(!acik, e.currentTarget, acik);
}
function ciz() {
  const [ad, ...p] = (location.hash.slice(1) || 'durum').split('/');
  const e = EKRANLAR[ad] || EKRANLAR.durum;
  const ana = MENU.find(m => m.ad === ad) ? ad : (e.menu || 'durum');
  if (!ekranIzinli(ana)) { const ilk = MENU.find(m => ekranIzinli(m.ad)); if (ilk && ilk.ad !== ana) { location.hash = ilk.ad; return; } }
  for (const a of document.querySelectorAll('[data-menu]')) {
    const etkin = a.dataset.menu === ana;
    a.classList.toggle('etkin', etkin);
    if (etkin) a.setAttribute('aria-current', 'location');
    else a.removeAttribute('aria-current');
  }
  const menuden = document.body.classList.contains('menu-acik');
  if (menuden) menuDurumu(false);
  havaGuncelle();   // il değiştiyse (ayar / firma) ya da 15 dk geçtiyse yeniden sorar
  const icerik = $('#icerik');
  const sessiz = ciz.sessiz; ciz.sessiz = false;          // canlı güncellemede kaydırma ve animasyon korunur
  const vadeOdak = document.activeElement?.closest('.durum-kartlar button, #icerik a[href^="#durum"]');
  const vadeSekmesi = vadeOdak?.closest('nav[aria-label="Vade filtresi"]');
  const calismaOdak = document.activeElement?.closest('.calisma-geri, .calisma-liste tr, .calisma-liste-baglanti, .rapor-kart, .rapor-gecis select, .ed-mobil-gezinti select, .calisma-sekmeler a, .hesap-ag .hesap-kart, .ayar-sonuc a, .ayar-serit a');
  const kay = window.scrollY;
  const ayni = ciz._son === location.hash; ciz._son = location.hash;   // kayıttan sonra aynı ekran yeniden çizilir: liste yeri kaybolmasın
  if (typeof YP !== 'undefined') YP.liste = null;                       // yan panel (pratik.js): liste ekranı kendini yeniden bağlar
  icerik.replaceChildren();
  try { e.ciz(icerik, ...p.map(decodeURIComponent)); } catch (x) { console.error(x); icerik.append(el('p', { class: 'hata-kutu' }, 'Ekran açılamadı: ' + x.message)); }
  if (typeof YP !== 'undefined') { YP.ekranDegisti(); FAV.baslik(icerik); FAV.menu(); }
  if (menuden || ((vadeOdak || calismaOdak) && !sessiz && !ayni)) {
    const sekmeden = calismaOdak?.closest('.calisma-sekmeler');
    const odak = ((vadeSekmesi || sekmeden) && $('.sekmeler [aria-current="page"]', icerik)) || $('h1', icerik);
    if (odak) {
      if (odak.tagName === 'H1') odak.tabIndex = -1;
      odak.focus({ preventScroll: true });
    }
  }
  if (sessiz || ayni) { window.scrollTo(0, kay); return; }
  icerik.classList.remove('gecis'); void icerik.offsetWidth; icerik.classList.add('gecis');
  clearTimeout(ciz._gecis); ciz._gecis = setTimeout(() => icerik.classList.remove('gecis'), 1100);
  sayacCalistir(icerik);
  window.scrollTo(0, 0);
}
function sayacCalistir(kok) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const b of kok.querySelectorAll('.kart b')) {
    const m = /^(-?)([\d.]+),(\d{2})$/.exec(b.textContent.trim()); if (!m) continue;
    const hedef = +(m[1] + m[2].replace(/\./g, '') + '.' + m[3]); if (!hedef) continue;
    const son = b.textContent, t0 = performance.now(), sure = 650;
    const adim = t => {
      if (!b.isConnected) return;
      const x = Math.min(1, (t - t0) / sure), e = 1 - Math.pow(1 - x, 3);
      b.textContent = x >= 1 ? son : _paraFmt.format(hedef * e);
      if (x < 1) requestAnimationFrame(adim);
    };
    requestAnimationFrame(adim);
  }
}
function menuDar(dar) {
  document.body.classList.toggle('menu-dar', dar);
  try { localStorage.setItem('muhMenuDar', dar ? '1' : ''); } catch (e) { /* */ }
  const b = $('.menu-daralt');
  if (b) { b.title = dar ? 'Menüyü genişlet' : 'Menüyü daralt'; b.setAttribute('aria-label', b.title); b.firstElementChild.textContent = dar ? '»' : '«'; }
}
function menuKur() {
  const n = $('#menu'), alt = $('#altMenu');
  let grup = null; const ogeler = [];
  for (const m of MENU.filter(x => ekranIzinli(x.ad))) {
    if (m.grup && m.grup !== grup) { grup = m.grup; ogeler.push(el('div', { class: 'menu-grup' }, grup)); }
    ogeler.push(el('a', { href: '#' + m.ad, 'data-menu': m.ad, onclick: e => {
      if (document.body.classList.contains('menu-acik') && e.currentTarget.hash === location.hash) menuDurumu(false, null, true);
    }, title: m.baslik }, ikon(m.ikon), el('span', { class: 'menu-ad' }, m.baslik)));
  }
  if (cdTelefonMu() && !CEVRIMDISI && ekranIzinli('ayarlar')) ogeler.push(el('button', { type: 'button', class: 'menu-telefon', onclick: () => { menuDurumu(false); cevrimdisiPencere(); } }, ikon('telefon'), el('span', { class: 'menu-ad' }, 'Telefona Al')));
  n.replaceChildren(el('div', { id: 'menuFavori' }), ...ogeler, el('div', { class: 'menu-alt' }, el('a', { id: 'havaSatir', class: 'menu-hava', href: '#ayarlar/firma/bilgi', hidden: true }),
    el('button', { type: 'button', class: 'menu-daralt', onclick: () => menuDar(!document.body.classList.contains('menu-dar')) }, el('b', { class: 'ok', 'aria-hidden': 'true' }), el('span', null, 'Menüyü daralt')),
    el('div', { class: 'menu-surum' }, el('span', null, 'Hesap Defteri'), el('span', { id: 'surumRozet', title: 'Program sürümü', onclick: surumTikla, onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); surumTikla(); } } }))));
  let dar = false; try { dar = !!localStorage.getItem('muhMenuDar'); } catch (e) { /* */ }
  menuDar(dar);
  surumYaz();
  guncellemeYokla();
  havaGuncelle(true);
  const kisaAd = { durum: 'Durum', satislar: 'Satışlar', alislar: 'Alışlar', kasa: 'Kasa' };
  alt.replaceChildren(...MENU.filter(m => ekranIzinli(m.ad)).sort((a, b) => Number(Object.hasOwn(kisaAd, b.ad)) - Number(Object.hasOwn(kisaAd, a.ad))).slice(0, 4).map(m =>
    el('a', { href: '#' + m.ad, 'data-menu': m.ad, 'aria-label': m.baslik }, ikon(m.ikon, 22), el('small', null, kisaAd[m.ad] || m.baslik.split(' ')[0]))),
  el('button', { type: 'button', 'aria-controls': 'menu', 'aria-expanded': 'false', onclick: menuDegistir }, ikon('menu', 22), el('small', null, 'Menü')));
  if (typeof hizliEkleKur === 'function') hizliEkleKur();
  if (typeof bildirimZilKur === 'function') bildirimZilKur();
}

let SURUM_METNI = null;
async function surumYaz() {
  if (SURUM_METNI === null) {
    try { const r = await fetch('surum.txt', { cache: 'no-store' }); SURUM_METNI = r.ok ? (await r.text()).trim() : ''; } catch (e) { SURUM_METNI = ''; }
  }
  const e = document.getElementById('surumRozet');
  if (e) e.textContent = SURUM_METNI ? 'v' + SURUM_METNI : 'geliştirme';
  surumRozetYaz();
}

const YAYIN_ADRESI = 'https://raw.githubusercontent.com/bbasar1199/hesap-defteri-yayin/main/';
const YAYIN_DOSYASI = 'HesapDefteri-Guncelleme.hdg';
let YAYIN = { surum: '', zaman: 0, hata: '' };
const yayinGetir = ad => fetch(YAYIN_ADRESI + ad, { cache: 'no-store', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(ad === YAYIN_DOSYASI ? 120000 : 10000) });
const yeniSurumVar = () => !!(SURUM_METNI && YAYIN.surum && YAYIN.surum > SURUM_METNI);
async function guncellemeYokla(zorla) {
  await surumYaz();
  if (!SURUM_METNI || (DB.ayar && DB.ayar.demo)) return;
  if (!zorla && Date.now() - YAYIN.zaman < 6 * 3600000) return;
  YAYIN.zaman = Date.now();
  try {
    const r = await yayinGetir('surum.json');
    if (!r.ok) throw new Error(String(r.status));
    const surum = String((await r.json()).surum || '');
    if (!/^\d\d\.\d\d\.\d{6}$/.test(surum)) throw new Error('bozuk');
    YAYIN.surum = surum; YAYIN.hata = '';
  } catch (e) { YAYIN.hata = 'Yeni sürüm denetlenemedi (internet bağlantısını denetleyin).'; }
  surumRozetYaz();
}
setInterval(() => { if (document.getElementById('surumRozet')) guncellemeYokla(); }, 3600000);
function surumRozetYaz() {
  const e = document.getElementById('surumRozet');
  if (!e) return;
  const yeni = yeniSurumVar();
  e.classList.toggle('yeni', yeni);
  e.title = yeni ? 'Yeni sürüm hazır (' + YAYIN.surum + ') — güncellemek için tıklayın' : 'Program sürümü';
  if (yeni) { e.setAttribute('role', 'button'); e.setAttribute('tabindex', '0'); } else { e.removeAttribute('role'); e.removeAttribute('tabindex'); }
}
function surumTikla() {
  if (!yeniSurumVar()) return;
  if (!OTURUM.yerel || !yoneticiMi() || !ekranIzinli('ayarlar')) { bildir('Yeni sürüm hazır. Güncelleme ana bilgisayarda yönetici tarafından yapılır.'); return; }
  menuDurumu(false);
  location.hash = '#ayarlar/program/surum';
}
const havaAd = k => k === 0 ? ['☀️', 'Açık'] : k <= 2 ? ['🌤️', 'Az bulutlu'] : k === 3 ? ['☁️', 'Bulutlu'] : k === 45 || k === 48 ? ['🌫️', 'Sisli']
  : k >= 51 && k <= 57 ? ['🌦️', 'Çisenti'] : k >= 61 && k <= 67 ? ['🌧️', 'Yağmurlu'] : k >= 71 && k <= 77 ? ['🌨️', 'Karlı']
    : k >= 80 && k <= 82 ? ['🌧️', 'Sağanak'] : k >= 85 && k <= 86 ? ['🌨️', 'Kar sağanağı'] : k >= 95 ? ['⛈️', 'Gök gürültülü'] : ['🌡️', ''];
let _havaIl = null, _havaZaman = 0, _havaTekrar = null;
function havaYaz(il, v) {
  const e = document.getElementById('havaSatir');
  if (!e) return;
  e.hidden = false;
  if (!il) { e.replaceChildren(el('span', { class: 'hava-ik' }, '🌡️'), el('span', { class: 'hava-il' }, 'Hava durumu için il girin')); e.title = 'Ayarlar → Firma bilgileri → İl'; return; }
  const [ik, ad] = v ? havaAd(v.kod) : ['🌡️', ''];
  e.replaceChildren(el('span', { class: 'hava-ik' }, ik), el('span', { class: 'hava-il' }, il, ad ? el('small', null, ad) : null),
    el('b', null, v ? Math.round(v.sicaklik) + '°C' : '—'));
  e.title = v ? il + ' · ' + ad + ' · ' + v.sicaklik + '°C (Open-Meteo)' : il + ' — hava durumu henüz alınamadı';
}
async function havaGuncelle(zorla, deneme) {
  const il = String((DB.ayar && DB.ayar.il) || '').trim();
  if (!zorla && !deneme && il === _havaIl && Date.now() - _havaZaman < 15 * 60000) return;
  _havaIl = il; _havaZaman = Date.now(); clearTimeout(_havaTekrar);
  if (!il) { havaYaz(''); return; }
  let sakli = null;   // son alınan değer (3 saatten eski gösterilmez): açılışta ve internetsizken boş kalmasın
  try { const x = JSON.parse(localStorage.getItem('muhHava') || 'null'); if (x && x.il === il && Date.now() - x.zaman < 3 * 3600000) sakli = x; } catch (e) { /* */ }
  havaYaz(il, sakli);
  try {
    const r = await (await fetch('/api/hava?il=' + encodeURIComponent(il))).json();
    if (il !== _havaIl) return;
    if (r.ok) {
      havaYaz(il, r);
      try { localStorage.setItem('muhHava', JSON.stringify({ il, sicaklik: r.sicaklik, kod: r.kod, zaman: Date.now() })); } catch (e) { /* özel pencere */ }
    } else if (r.bekleniyor && (deneme || 0) < 5) _havaTekrar = setTimeout(() => havaGuncelle(false, (deneme || 0) + 1), 3000);
  } catch (e) { /* internet / sunucu yok: saklı değer kalır */ }
}
setInterval(() => { if (!document.hidden && FIRMA) havaGuncelle(); }, 5 * 60000);

function ekranBaslik(baslik, ...dugmeler) {
  return el('div', { class: 'ekran-baslik' }, el('h1', null, baslik), el('div', { class: 'dugmeler' }, dugmeler));
}
const dugme = (ad, tik, tur) => el('button', { class: 'dugme ' + (tur || ''), type: 'button', onclick: tik }, ad);

function calismaBaslik(baslik, { simge, alt, geri, ana, islemler } = {}) {
  const liste = (islemler || []).filter(Boolean);
  const menu = liste.length ? el('details', { class: 'calisma-islemler' },
    el('summary', { class: 'dugme' }, 'İşlemler', el('span', { 'aria-hidden': 'true' }, '⌄')),
    el('div', { class: 'calisma-islem-liste' }, liste)) : null;
  if (menu) {
    menu.addEventListener('click', e => { if (e.target.closest('button, a')) { menu.open = false; menu.firstElementChild.focus(); } }, true);
    menu.addEventListener('keydown', e => { if (e.key === 'Escape' && menu.open) { menu.open = false; menu.firstElementChild.focus(); } });
    menu.addEventListener('focusout', e => { if (e.relatedTarget && !menu.contains(e.relatedTarget)) menu.open = false; });
  }
  return el('header', { class: 'ekran-baslik calisma-baslik' },
    el('div', { class: 'calisma-kimlik' }, simge ? el('span', { class: 'calisma-simge' }, ikon(simge, 23)) : null,
      el('div', null, geri, el('h1', null, baslik), alt ? el('p', null, alt) : null)),
    menu || ana ? el('div', { class: 'calisma-eylemler' }, menu, ana) : null);
}

function baslikIslem(k, ...dugmeler) {
  const liste = k.querySelector('.calisma-islem-liste'); if (liste) { liste.append(...dugmeler); return; }
  const eylem = k.querySelector('.calisma-baslik .calisma-eylemler') || k.querySelector('.ekran-baslik .dugmeler');
  if (eylem) eylem.prepend(...dugmeler);
}

function calismaSekmeleri(etiket, sekmeler, etkin) {
  return el('nav', { class: 'sekmeler calisma-sekmeler', 'aria-label': etiket }, sekmeler.map(([hedef, ad]) =>
    el('a', { href: '#' + hedef, class: hedef === etkin ? 'etkin' : '', 'aria-current': hedef === etkin ? 'page' : null }, ad)));
}

function yaziUygula(y) {
  document.documentElement.dataset.yazi = y || '';
  try { localStorage.setItem('muhYazi', y || ''); } catch (e) { /* */ }
}
function telSadeUygula(v) {
  if (v === '0') delete document.documentElement.dataset.tel; else document.documentElement.dataset.tel = 'sade';
  try { localStorage.setItem('muhTelSade', v === '0' ? '0' : ''); } catch (e) { /* */ }
}
function renkUygula(r) {
  if (r) document.documentElement.dataset.renk = r; else delete document.documentElement.dataset.renk;
  try { localStorage.setItem('muhRenk', r || ''); } catch (e) { /* */ }
}
function temaUygula(t) {
  document.documentElement.dataset.tema = t || '';
  try { localStorage.setItem('muhTema', t || ''); } catch (e) { /* */ }
}
const PALETLER = [{"d":"tavsiye","a":"Yumuşak Aydınlık (önerilen)","g":"Aydınlık","koyu":0,"v":{"zemin":"#eef1ee","kart":"#fbfcfb","yazi":"#12160f","soluk":"#3f4a43","cizgi":"#d5dcd6","cizgi2":"#e6ebe6","ana":"#0e6d47","ana2":"#0a5334","ana-acik":"#e3f2ea","ana-yazi":"#ffffff","yesil":"#0e6d47","yesil-acik":"#e3f2ea","kirmizi":"#a83127","kirmizi-acik":"#f9e9e7","sari":"#7f5309","sari-acik":"#f7efe0","odak":"#0e6d47","odak-halka":"color-mix(in srgb, #0e6d47 32%, transparent)","yan-zemin":"#101d17","yan-zemin2":"color-mix(in srgb, #101d17 86%, #0e6d47)","yan-yazi":"#a7bbb0","yan-soluk":"#a7bbb0","yan-vurgu":"color-mix(in srgb, #0e6d47 45%, #fff)","ust-zemin":"color-mix(in srgb, #fbfcfb 84%, transparent)","golge":"0 1px 2px rgba(20,30,24,.07)","golge-orta":"0 2px 10px rgba(20,30,24,.1)","golge-buyuk":"0 16px 44px rgba(10,20,14,.3)"}},{"d":"aydinlik","a":"Aydınlık Kurumsal","g":"Aydınlık","koyu":0,"v":{"zemin":"#f4f6f4","kart":"#ffffff","yazi":"#161a17","soluk":"#4e5852","cizgi":"#dde2dd","cizgi2":"#eaefea","ana":"#0f7a4f","ana2":"#0a5c3b","ana-acik":"#e6f4ed","ana-yazi":"#ffffff","yesil":"#0f7a4f","yesil-acik":"#e6f4ed","kirmizi":"#b8352b","kirmizi-acik":"#fbecea","sari":"#9a6410","sari-acik":"#f9f1e3","odak":"#0f7a4f","odak-halka":"color-mix(in srgb, #0f7a4f 32%, transparent)","yan-zemin":"#12211a","yan-zemin2":"color-mix(in srgb, #12211a 86%, #0f7a4f)","yan-yazi":"#9db0a6","yan-soluk":"#9db0a6","yan-vurgu":"color-mix(in srgb, #0f7a4f 45%, #fff)","ust-zemin":"color-mix(in srgb, #ffffff 84%, transparent)","golge":"0 1px 2px rgba(20,30,24,.06)","golge-orta":"0 2px 10px rgba(20,30,24,.09)","golge-buyuk":"0 16px 44px rgba(10,20,14,.28)"}},{"d":"pamuk","a":"Sıcak Krem","g":"Aydınlık","koyu":0,"v":{"zemin":"#f7f4ee","kart":"#ffffff","yazi":"#1d1a15","soluk":"#5b5347","cizgi":"#e3ddd0","cizgi2":"#efeae0","ana":"#8a6a1f","ana2":"#6d5316","ana-acik":"#f6efdd","ana-yazi":"#ffffff","yesil":"#2d6a45","yesil-acik":"#e8f1eb","kirmizi":"#a83a2c","kirmizi-acik":"#faece9","sari":"#a25a14","sari-acik":"#f9eee2","odak":"#8a6a1f","odak-halka":"color-mix(in srgb, #8a6a1f 32%, transparent)","yan-zemin":"#2a2016","yan-zemin2":"color-mix(in srgb, #2a2016 86%, #8a6a1f)","yan-yazi":"#bfae95","yan-soluk":"#bfae95","yan-vurgu":"color-mix(in srgb, #8a6a1f 45%, #fff)","ust-zemin":"color-mix(in srgb, #ffffff 84%, transparent)","golge":"0 1px 2px rgba(60,45,20,.07)","golge-orta":"0 2px 10px rgba(60,45,20,.1)","golge-buyuk":"0 16px 44px rgba(40,30,12,.3)"}},{"d":"banka","a":"Beyaz & Mavi","g":"Aydınlık","koyu":0,"v":{"zemin":"#f5f7fa","kart":"#ffffff","yazi":"#141a22","soluk":"#4d5765","cizgi":"#dde3ec","cizgi2":"#eaeff5","ana":"#1558b0","ana2":"#0f4189","ana-acik":"#e8f0fb","ana-yazi":"#ffffff","yesil":"#12794e","yesil-acik":"#e7f4ee","kirmizi":"#c0392b","kirmizi-acik":"#fbecea","sari":"#a0640d","sari-acik":"#f9f1e0","odak":"#1558b0","odak-halka":"color-mix(in srgb, #1558b0 32%, transparent)","yan-zemin":"#0f2540","yan-zemin2":"color-mix(in srgb, #0f2540 86%, #1558b0)","yan-yazi":"#a8b8cc","yan-soluk":"#a8b8cc","yan-vurgu":"color-mix(in srgb, #1558b0 45%, #fff)","ust-zemin":"color-mix(in srgb, #ffffff 84%, transparent)","golge":"0 1px 2px rgba(15,35,60,.07)","golge-orta":"0 2px 10px rgba(15,35,60,.1)","golge-buyuk":"0 16px 44px rgba(10,25,45,.3)"}},{"d":"bordo","a":"Bordo & Krem","g":"Aydınlık","koyu":0,"v":{"zemin":"#f7f5f3","kart":"#ffffff","yazi":"#1c1817","soluk":"#57504c","cizgi":"#e2dbd7","cizgi2":"#eeeae7","ana":"#8e2436","ana2":"#6f1a29","ana-acik":"#f7eaec","ana-yazi":"#ffffff","yesil":"#2a6b47","yesil-acik":"#e8f1ec","kirmizi":"#a5382c","kirmizi-acik":"#faece9","sari":"#96601a","sari-acik":"#f8f0e3","odak":"#8e2436","odak-halka":"color-mix(in srgb, #8e2436 32%, transparent)","yan-zemin":"#2b1418","yan-zemin2":"color-mix(in srgb, #2b1418 86%, #8e2436)","yan-yazi":"#c3a9ad","yan-soluk":"#c3a9ad","yan-vurgu":"color-mix(in srgb, #8e2436 45%, #fff)","ust-zemin":"color-mix(in srgb, #ffffff 84%, transparent)","golge":"0 1px 2px rgba(50,25,30,.07)","golge-orta":"0 2px 10px rgba(50,25,30,.1)","golge-buyuk":"0 16px 44px rgba(35,15,20,.3)"}},{"d":"sanayi","a":"Gri & Turuncu","g":"Aydınlık","koyu":0,"v":{"zemin":"#f4f5f6","kart":"#ffffff","yazi":"#17191c","soluk":"#4f545b","cizgi":"#dcdfe3","cizgi2":"#e9ebee","ana":"#b5540c","ana2":"#a94c08","ana-acik":"#fbf0e6","ana-yazi":"#ffffff","yesil":"#1a7a4c","yesil-acik":"#e7f4ed","kirmizi":"#bc3226","kirmizi-acik":"#fbeae8","sari":"#b5540c","sari-acik":"#fbf0e6","odak":"#b5540c","odak-halka":"color-mix(in srgb, #b5540c 32%, transparent)","yan-zemin":"#23262b","yan-zemin2":"color-mix(in srgb, #23262b 86%, #b5540c)","yan-yazi":"#a5abb4","yan-soluk":"#a5abb4","yan-vurgu":"color-mix(in srgb, #b5540c 45%, #fff)","ust-zemin":"color-mix(in srgb, #ffffff 84%, transparent)","golge":"0 1px 2px rgba(25,28,32,.07)","golge-orta":"0 2px 10px rgba(25,28,32,.1)","golge-buyuk":"0 16px 44px rgba(18,20,24,.3)"}},{"d":"dos","a":"Lacivert & Cyan (DOS)","g":"Koyu","koyu":1,"v":{"zemin":"#0d1220","kart":"#141b2d","yazi":"#e6ebf5","soluk":"#a3aec4","cizgi":"#28334c","cizgi2":"#212b40","ana":"#38b6d9","ana2":"#2795b4","ana-acik":"rgba(56,182,217,.13)","ana-yazi":"#06202a","yesil":"#3fc78a","yesil-acik":"rgba(63,199,138,.13)","kirmizi":"#e86b74","kirmizi-acik":"rgba(232,107,116,.13)","sari":"#e8a94a","sari-acik":"rgba(232,169,74,.14)","odak":"#38b6d9","odak-halka":"rgba(56,182,217,.38)","yan-zemin":"#080d18","yan-zemin2":"color-mix(in srgb, #080d18 86%, #38b6d9)","yan-yazi":"#94a0b8","yan-soluk":"#94a0b8","yan-vurgu":"color-mix(in srgb, #38b6d9 45%, #fff)","ust-zemin":"color-mix(in srgb, #141b2d 84%, transparent)","golge":"0 1px 3px rgba(0,0,0,.4)","golge-orta":"0 3px 14px rgba(0,0,0,.45)","golge-buyuk":"0 20px 56px rgba(0,0,0,.65)","odak-zemin":"rgba(56,182,217,.13)"}},{"d":"grafit","a":"Grafit & Zümrüt","g":"Koyu","koyu":1,"v":{"zemin":"#131515","kart":"#1b1e1e","yazi":"#eaeeec","soluk":"#a8b2ae","cizgi":"#333838","cizgi2":"#2a2f2f","ana":"#2fbd77","ana2":"#249c61","ana-acik":"rgba(47,189,119,.13)","ana-yazi":"#06210f","yesil":"#2fbd77","yesil-acik":"rgba(47,189,119,.13)","kirmizi":"#e56b60","kirmizi-acik":"rgba(229,107,96,.13)","sari":"#e0a33f","sari-acik":"rgba(224,163,63,.14)","odak":"#2fbd77","odak-halka":"rgba(47,189,119,.38)","yan-zemin":"#0d0f0f","yan-zemin2":"color-mix(in srgb, #0d0f0f 86%, #2fbd77)","yan-yazi":"#9aa39f","yan-soluk":"#9aa39f","yan-vurgu":"color-mix(in srgb, #2fbd77 45%, #fff)","ust-zemin":"color-mix(in srgb, #1b1e1e 84%, transparent)","golge":"0 1px 3px rgba(0,0,0,.4)","golge-orta":"0 3px 14px rgba(0,0,0,.45)","golge-buyuk":"0 20px 56px rgba(0,0,0,.65)","odak-zemin":"rgba(47,189,119,.13)"}},{"d":"altin","a":"Yeşil & Altın","g":"Koyu","koyu":1,"v":{"zemin":"#0e1411","kart":"#151d18","yazi":"#e9ede9","soluk":"#aab6ae","cizgi":"#2a3a31","cizgi2":"#22302a","ana":"#d9a441","ana2":"#bd8c2c","ana-acik":"rgba(217,164,65,.12)","ana-yazi":"#241a05","yesil":"#4dbd80","yesil-acik":"rgba(77,189,128,.13)","kirmizi":"#e56b60","kirmizi-acik":"rgba(229,107,96,.13)","sari":"#e0a33f","sari-acik":"rgba(224,163,63,.14)","odak":"#d9a441","odak-halka":"rgba(217,164,65,.38)","yan-zemin":"#0a0e0c","yan-zemin2":"color-mix(in srgb, #0a0e0c 86%, #d9a441)","yan-yazi":"#9aa79e","yan-soluk":"#9aa79e","yan-vurgu":"color-mix(in srgb, #d9a441 45%, #fff)","ust-zemin":"color-mix(in srgb, #151d18 84%, transparent)","golge":"0 1px 3px rgba(0,0,0,.35)","golge-orta":"0 3px 14px rgba(0,0,0,.4)","golge-buyuk":"0 20px 56px rgba(0,0,0,.6)","odak-zemin":"rgba(217,164,65,.13)"}},{"d":"adacayi","a":"Adaçayı","g":"Pastel","koyu":0,"v":{"zemin":"#eef1ec","kart":"#fbfcfa","yazi":"#22271f","soluk":"#525c4d","cizgi":"#dbe2d8","cizgi2":"#e8ede5","ana":"#4a7c59","ana2":"#3b6448","ana-acik":"#e7efe8","ana-yazi":"#ffffff","yesil":"#497a57","yesil-acik":"#e7efe8","kirmizi":"#a65951","kirmizi-acik":"#f6ecea","sari":"#8b6936","sari-acik":"#f5efe4","odak":"#4a7c59","odak-halka":"rgba(74,124,89,.28)","yan-zemin":"#3a4a3d","yan-zemin2":"color-mix(in srgb, #3a4a3d 86%, #4a7c59)","yan-yazi":"#b7c4ba","yan-soluk":"#8a9a8e","yan-vurgu":"color-mix(in srgb, #4a7c59 45%, #fff)","ust-zemin":"color-mix(in srgb, #fbfcfa 84%, transparent)","golge":"0 1px 2px rgba(40,52,42,.05)","golge-orta":"0 2px 12px rgba(40,52,42,.09)","golge-buyuk":"0 16px 44px rgba(30,42,32,.26)","odak-zemin":"#eef4ef"}},{"d":"lavanta","a":"Lavanta","g":"Pastel","koyu":0,"v":{"zemin":"#f1eff6","kart":"#fcfbfe","yazi":"#232030","soluk":"#544f65","cizgi":"#ddd8ea","cizgi2":"#e9e5f2","ana":"#6b5b95","ana2":"#564879","ana-acik":"#eeeaf6","ana-yazi":"#ffffff","yesil":"#487856","yesil-acik":"#e8f0ea","kirmizi":"#a6556a","kirmizi-acik":"#f7ecef","sari":"#88693f","sari-acik":"#f4efe6","odak":"#6b5b95","odak-halka":"rgba(107,91,149,.26)","yan-zemin":"#3b3550","yan-zemin2":"color-mix(in srgb, #3b3550 86%, #6b5b95)","yan-yazi":"#bbb3cd","yan-soluk":"#8e86a3","yan-vurgu":"color-mix(in srgb, #6b5b95 45%, #fff)","ust-zemin":"color-mix(in srgb, #fcfbfe 84%, transparent)","golge":"0 1px 2px rgba(45,40,60,.05)","golge-orta":"0 2px 12px rgba(45,40,60,.09)","golge-buyuk":"0 16px 44px rgba(35,30,50,.26)","odak-zemin":"#f2eef8"}},{"d":"sisli","a":"Sisli Mavi","g":"Pastel","koyu":0,"v":{"zemin":"#edf2f4","kart":"#fbfdfe","yazi":"#1d2529","soluk":"#4c585e","cizgi":"#d7e1e6","cizgi2":"#e5edf0","ana":"#3f7a8c","ana2":"#326372","ana-acik":"#e6f0f3","ana-yazi":"#ffffff","yesil":"#3e7c62","yesil-acik":"#e7f1ec","kirmizi":"#a85a52","kirmizi-acik":"#f6ecea","sari":"#896b3a","sari-acik":"#f4efe5","odak":"#3f7a8c","odak-halka":"rgba(63,122,140,.28)","yan-zemin":"#33474f","yan-zemin2":"color-mix(in srgb, #33474f 86%, #3f7a8c)","yan-yazi":"#b0c0c6","yan-soluk":"#86979e","yan-vurgu":"color-mix(in srgb, #3f7a8c 45%, #fff)","ust-zemin":"color-mix(in srgb, #fbfdfe 84%, transparent)","golge":"0 1px 2px rgba(35,50,56,.05)","golge-orta":"0 2px 12px rgba(35,50,56,.09)","golge-buyuk":"0 16px 44px rgba(25,40,46,.26)","odak-zemin":"#ecf4f6"}},{"d":"seftali","a":"Şeftali","g":"Pastel","koyu":0,"v":{"zemin":"#f7f1ec","kart":"#fffcfa","yazi":"#2a221d","soluk":"#5e524a","cizgi":"#e6dbd1","cizgi2":"#f0e8e1","ana":"#a8624a","ana2":"#8a4e3a","ana-acik":"#f6eae4","ana-yazi":"#ffffff","yesil":"#487856","yesil-acik":"#e9f0ea","kirmizi":"#a8443c","kirmizi-acik":"#f8eae8","sari":"#966429","sari-acik":"#f7eee1","odak":"#a8624a","odak-halka":"rgba(168,98,74,.26)","yan-zemin":"#4a382f","yan-zemin2":"color-mix(in srgb, #4a382f 86%, #a8624a)","yan-yazi":"#c6b3a7","yan-soluk":"#9a887d","yan-vurgu":"color-mix(in srgb, #a8624a 45%, #fff)","ust-zemin":"color-mix(in srgb, #fffcfa 84%, transparent)","golge":"0 1px 2px rgba(60,45,36,.05)","golge-orta":"0 2px 12px rgba(60,45,36,.09)","golge-buyuk":"0 16px 44px rgba(45,34,26,.26)","odak-zemin":"#f9efe9"}},{"d":"puslu","a":"Puslu Gece","g":"Pastel","koyu":1,"v":{"zemin":"#232830","kart":"#2b313b","yazi":"#dfe4ea","soluk":"#aab3bf","cizgi":"#3f4753","cizgi2":"#374049","ana":"#8fb8c9","ana2":"#6f9aad","ana-acik":"rgba(143,184,201,.14)","ana-yazi":"#101a1f","yesil":"#8fc4a3","yesil-acik":"rgba(143,196,163,.14)","kirmizi":"#dd9a95","kirmizi-acik":"rgba(221,154,149,.14)","sari":"#d9b184","sari-acik":"rgba(217,177,132,.15)","odak":"#8fb8c9","odak-halka":"rgba(143,184,201,.34)","yan-zemin":"#1c212a","yan-zemin2":"color-mix(in srgb, #1c212a 86%, #8fb8c9)","yan-yazi":"#9aa5b3","yan-soluk":"#75808d","yan-vurgu":"color-mix(in srgb, #8fb8c9 45%, #fff)","ust-zemin":"color-mix(in srgb, #2b313b 84%, transparent)","golge":"0 1px 3px rgba(0,0,0,.3)","golge-orta":"0 3px 14px rgba(0,0,0,.36)","golge-buyuk":"0 20px 56px rgba(0,0,0,.5)","odak-zemin":"rgba(143,184,201,.13)"}}];
function paletUygula(id) {
  const kok = document.documentElement, p = PALETLER.find(x => x.d === id);
  let st = document.getElementById('paletStil');
  if (!st) { st = el('style', { id: 'paletStil' }); document.head.append(st); }
  try { localStorage.setItem('muhPalet', p ? p.d : ''); } catch (e) { /* */ }
  if (!p) {
    if (!kok.dataset.palet) return;
    st.textContent = ''; delete kok.dataset.palet;
    let t = '', r = ''; try { t = localStorage.getItem('muhTema') || ''; r = localStorage.getItem('muhRenk') || ''; } catch (e) { /* */ }
    kok.dataset.tema = t; if (r) kok.dataset.renk = r;
    return;
  }
  st.textContent = '@media screen { html[data-palet][data-palet][data-palet] { ' + Object.entries(p.v).map(([n, d]) => '--' + n + ': ' + d + ';').join(' ') + ' color-scheme: ' + (p.koyu ? 'dark' : 'light') + '; } }';
  kok.dataset.palet = p.d; kok.dataset.tema = p.koyu ? 'koyu' : 'acik'; delete kok.dataset.renk;
}

const PENCERE_KUCUK = [470, 720], PENCERE_BUYUK = [1360, 860];
let _pencereSayac = 0;
function pencereBoyu(kucuk) {
  try {
    if (!(matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: minimal-ui)').matches)) return;
    if (kucuk ? window.outerWidth <= 600 : window.outerWidth >= 900) return;
    const ekran = { x: screen.availLeft || 0, y: screen.availTop || 0, g: screen.availWidth, y2: screen.availHeight };
    const [hg, hy] = kucuk ? PENCERE_KUCUK : PENCERE_BUYUK;
    const gen = Math.min(hg, ekran.g), yuk = Math.min(hy, ekran.y2);
    const bg = window.outerWidth, by = window.outerHeight, bx = window.screenX, bY = window.screenY;
    const hx = ekran.x + Math.round((ekran.g - gen) / 2), hY = ekran.y + Math.round((ekran.y2 - yuk) / 2);
    const sayac = ++_pencereSayac, ADIM = 8;   // kısa, yumuşak geçiş (~150 ms); yeni istek gelirse eskisi bırakılır
    let i = 0;
    const git = () => {
      if (sayac !== _pencereSayac) return;
      i++;
      const t = 1 - Math.pow(1 - i / ADIM, 3);
      window.resizeTo(Math.round(bg + (gen - bg) * t), Math.round(by + (yuk - by) * t));
      window.moveTo(Math.round(bx + (hx - bx) * t), Math.round(bY + (hY - bY) * t));
      if (i < ADIM) setTimeout(git, 16);
    };
    git();
  } catch (e) { /* pencere boyu değişmese de program çalışır */ }
}

async function basla() {
  try { telSadeUygula(localStorage.getItem('muhTelSade') || ''); } catch (e) { telSadeUygula(''); }
  try { temaUygula(localStorage.getItem('muhTema') || ''); yaziUygula(localStorage.getItem('muhYazi') || ''); renkUygula(localStorage.getItem('muhRenk') || ''); paletUygula(localStorage.getItem('muhPalet') || ''); } catch (e) { /* */ }
  $('.icerige-gec').addEventListener('click', e => {
    e.preventDefault();
    $('#icerik').focus();
  });
  menuKur();
  $('#menuDugme').replaceChildren(ikon('menu', 22));
  $('#temaDugme').replaceChildren(ikon('ay', 19));
  $('#temaDugme').before(el('span', { id: 'kayitDurum', class: 'kayit-durum', 'data-durum': 'canli', role: 'status' }, el('i'), el('span', null, 'Canlı')));
  $('#temaDugme').addEventListener('click', () => {
    const koyu = document.documentElement.dataset.tema === 'koyu' || (!document.documentElement.dataset.tema && matchMedia('(prefers-color-scheme: dark)').matches);
    paletUygula(''); temaUygula(koyu ? 'acik' : 'koyu');
  });
  $('#menuDugme').addEventListener('click', menuDegistir);
  $('#menuGolgesi').addEventListener('click', () => menuDurumu(false, null, true));
  document.addEventListener('keydown', e => {
    if (!document.body.classList.contains('menu-acik')) return;
    if (e.key === 'Escape') { e.preventDefault(); menuDurumu(false, null, true); }
    if (e.key === 'Tab') {
      const odaklar = [...$('#menu').querySelectorAll('a:not([hidden]), [tabindex="0"]')];
      const ilk = odaklar[0], son = odaklar[odaklar.length - 1];
      if (ilk && (document.activeElement === (e.shiftKey ? ilk : son) || !$('#menu').contains(document.activeElement))) {
        e.preventDefault();
        (e.shiftKey ? son : ilk).focus();
      }
    }
  });
  matchMedia('(max-width: 860px)').addEventListener('change', e => { if (!e.matches) menuDurumu(false); });
  $('#firmaDugme').addEventListener('click', firmaSec);
  try {
    try { OTURUM = await cdSureli(onYuklenen('oturum', () => api('/api/oturum'))); }
    catch (e) { if (await cevrimdisiAc()) return; throw e; }   // sunucu yok: telefondaki şifreli kopya (cevrimdisi.js)
    if (!OTURUM.serbest && (!OTURUM.giris || (OTURUM.yerel && !girisYapildi()))) { girisEkrani(); return; }
    if (izinliEkranlar()) menuKur();   // ekran yetkisi: menü yalnız izinli bölümlerle yeniden kurulur
    oturumDugmesi();
    saltOkunurSerit();
    const g = await onYuklenen('genel', () => api('/api/veri?firma=_genel'));
    if (g.kilitli) { veriKilitEkrani(); return; }
    FIRMALAR = Array.isArray(g.firmalar) ? g.firmalar : [];
    GENEL_SURUM = (g._surumler && g._surumler.firmalar) || 0;
    let kod = null;
    try { kod = localStorage.getItem('muhFirma'); } catch (e) { /* */ }
    if (!FIRMALAR.some(f => f.kod === kod)) kod = FIRMALAR[0] && FIRMALAR[0].kod;
    if (!kod) kod = await firmaOlustur(true);
    await firmaYukle(kod);
    firmaDugmeYaz();
    window.addEventListener('hashchange', ciz);
    const telAl = location.hash === '#telefona-al';
    if (telAl) history.replaceState(null, '', '#durum');
    ciz();
    if (telAl && cdTelefonMu()) setTimeout(cevrimdisiPencere, 600);
    if (typeof TASLAK !== 'undefined') setTimeout(() => TASLAK.sor(), 600);   // yarım kalan belge varsa sorar
    canliBaslat();
    pencereBoyu(false);
    setTimeout(cdBekleyenGoster, 800);   // telefonda çevrimdışı girilip bekleyen kayıt varsa
    setTimeout(cdTazele, 4000);   // telefondaki kopya varsa tazelenir
  } catch (e) {
    $('#icerik').replaceChildren(el('div', { class: 'hata-kutu' }, el('h2', null, 'Program açılamadı'), el('p', null, e.message)));
  } finally { acilisKapat(); }
}
function acilisKapat() {
  const k = document.getElementById('acilisKatman');
  if (!k || k.classList.contains('kapaniyor')) return;
  k.classList.add('kapaniyor');
  setTimeout(() => k.remove(), 400);
}
let _canliBekleyen = false, _canliMesgul = false;
function canliBaslat() {
  const yokla = async () => {
    if (document.hidden || _canliMesgul || !FIRMA || document.body.classList.contains('giris-kipi')) return;
    _canliMesgul = true;
    const kod = FIRMA;
    try {
      const r = await fetch('/api/surumler?firma=' + encodeURIComponent(kod));
      if (FIRMA !== kod) return;
      if (r.status === 401) { girisEkrani('Oturum süresi doldu, yeniden giriş yapın.'); return; }
      if (!r.ok) throw new Error('Sürüm bilgisi alınamadı');
      const j = await r.json();
      if (FIRMA !== kod) return;
      const g = document.getElementById('kayitDurum');
      if (g && g.dataset.durum === 'kopuk') kayitGosterge('canli');
      const degisen = TABLOLAR.filter(t => ((j.surumler || {})[t] || 0) > (SURUM[t] || 0));
      if (degisen.length || _canliBekleyen) await canliUygula(kod);
    } catch (e) { kayitGosterge('kopuk'); }
    finally { _canliMesgul = false; }
  };
  setInterval(yokla, 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) yokla(); });
}
async function canliUygula(kod) {
  const mesgul = () => document.querySelector('.perde') ||
    document.activeElement?.matches('#icerik input, #icerik textarea, #icerik select');
  if (mesgul()) { _canliBekleyen = true; return; }
  const yuklendi = await firmaYukle(kod, v => FIRMA === kod && !mesgul() &&
    TABLOLAR.every(t => ((v._surumler || {})[t] || 0) >= (SURUM[t] || 0)));
  if (FIRMA !== kod) return;
  _canliBekleyen = !yuklendi;
  if (!yuklendi) return;
  firmaDugmeYaz();
  cdYenileSonra();   // başkasının yazdığı da telefondaki kopyaya girsin
  ciz.sessiz = true; ciz();
  bildir('Başka bir kullanıcının girdiği kayıtlar ekrana yansıdı', 'bilgi');
}

let OTURUM = { yerel: true, serbest: true, giris: false, yetki: 'yonetici' };
const girisYapildi = () => { try { return sessionStorage.getItem('muhGirildi') === '1'; } catch (e) { return true; } };
const yoneticiMi = () => OTURUM.serbest || OTURUM.yetki === 'yonetici';
const izleyiciMi = () => !!OTURUM.lisansIptal || (!OTURUM.serbest && OTURUM.yetki === 'izleyici');
function saltOkunurSerit() {
  document.body.classList.toggle('salt-okunur', izleyiciMi());
  const eski = document.getElementById('saltOkunurSerit'); if (eski) eski.remove();
  if (!izleyiciMi()) return;
  document.body.append(el('div', { id: 'saltOkunurSerit', class: 'salt-okunur-serit', role: 'status' }, OTURUM.lisansIptal
    ? '🔒 ' + OTURUM.lisansIptal + ' Kayıtlarınız görünür; ekleme, değiştirme ve silme yapılamaz. Programı aldığınız yerle görüşün.'
    : '👁 Salt okunur — kayıtları görebilir, yazdırabilir ve Excel’e alabilirsiniz; değişiklik yapamazsınız.'));
}
function lisansIptalUygula(sebep) {
  if ((OTURUM.lisansIptal || '') === (sebep || '')) return;
  OTURUM.lisansIptal = sebep || ''; saltOkunurSerit();
  if (FIRMA && !document.querySelector('.perde')) { ciz.sessiz = true; ciz(); }
}
const YETKI_AD = { yonetici: 'Yönetici', kullanici: 'Kullanıcı', izleyici: 'Salt okunur' };
const izinliEkranlar = () => (OTURUM.serbest || OTURUM.yetki === 'yonetici' || !OTURUM.ekranlar) ? null : new Set(String(OTURUM.ekranlar).split(',').filter(Boolean));
const ekranIzinli = ad => { if (window.CEP && CEP.kapali.has(ad)) return false; const s = izinliEkranlar(); return !s || ad === 'yardim' || s.has(ad); };
function girisEkrani(hata) {
  menuDurumu(false);
  for (const dis of [...document.querySelectorAll('.perde')].reverse()) dis.kapat(null);
  document.body.classList.add('giris-kipi');
  pencereBoyu(true);
  const ad = el('input', { type: 'text', autocomplete: 'username', autocapitalize: 'none', placeholder: 'Kullanıcı adı' });
  const sifre = el('input', { type: 'password', autocomplete: 'current-password', placeholder: 'Şifre' });
  const mesaj = el('p', { class: 'giris-hata', role: 'alert' }, hata || '');
  const gir = el('button', { class: 'dugme ana', type: 'submit' }, 'Giriş');
  const form = el('form', { class: 'giris-kart' },
    el('img', { src: 'simge.png', alt: '', width: 56, height: 56 }), el('h1', null, 'Hesap Defteri'),
    el('p', { class: 'aciklama' }, 'Devam etmek için kullanıcı girişi'),
    alan('Kullanıcı adı', ad), alan('Şifre', sifre), mesaj, gir,
    OTURUM.yerel ? el('p', { class: 'aciklama kucuk-yazi' }, 'Şifreyi unuttuysanız: program klasöründeki data\\_genel\\_kullanicilar.json dosyasını silip programı yeniden açın, sonra yeni kullanıcı ekleyin.') : null);
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (!ad.value.trim() || !sifre.value) { mesaj.textContent = 'Kullanıcı adı ve şifre girin'; (ad.value.trim() ? sifre : ad).focus(); return; }
    gir.disabled = true; mesaj.textContent = '';
    try {
      const r = await fetch('/api/giris', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ad: ad.value.trim(), sifre: sifre.value }) });
      const j = await r.json().catch(() => ({}));
      if (r.status === 429) throw new Error('Çok fazla hatalı deneme. Bir dakika bekleyip tekrar deneyin.');
      if (!r.ok || !j.ok) throw new Error(r.status === 401 ? 'Kullanıcı adı ya da şifre hatalı' : (j.hata || 'Giriş yapılamadı'));
      try { sessionStorage.setItem('muhGirildi', '1'); } catch (x) { /* */ }
      location.reload();
    } catch (x) { mesaj.textContent = x.message; gir.disabled = false; sifre.select(); sifre.focus(); }
  });
  $('#icerik').replaceChildren(form);
  setTimeout(() => ad.focus(), 30);
}
function veriKilitEkrani() {
  document.body.classList.add('giris-kipi');
  pencereBoyu(true);
  const sifre = el('input', { type: 'password', autocomplete: 'off', placeholder: 'Veri parolası' });
  const mesaj = el('p', { class: 'giris-hata', role: 'alert' });
  const gir = el('button', { class: 'dugme ana', type: 'submit' }, 'Kilidi aç');
  const form = el('form', { class: 'giris-kart' }, el('img', { src: 'simge.png', alt: '', width: 56, height: 56 }), el('h1', null, 'Veri şifreli'),
    el('p', { class: 'aciklama' }, 'Bu veri başka bir bilgisayarda şifrelenmiş ya da Windows yeniden kurulmuş. Şifreleme açılırken verilen veri parolasını girin.'),
    alan('Veri parolası', sifre), mesaj, gir);
  form.addEventListener('submit', async e => {
    e.preventDefault(); gir.disabled = true; mesaj.textContent = '';
    try { const r = await fetch('/api/veriParola', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ parola: sifre.value }) });
      const j = await r.json().catch(() => ({})); if (!r.ok || !j.ok) throw new Error(r.status === 401 ? 'Parola yanlış' : (j.hata || 'Açılamadı')); location.reload(); }
    catch (x) { mesaj.textContent = x.message; gir.disabled = false; sifre.select(); }
  });
  $('#icerik').replaceChildren(form); setTimeout(() => sifre.focus(), 30);
}
function oturumDugmesi() {
  if (!OTURUM.giris) return;
  const b = el('button', { class: 'firma oturum', type: 'button', title: 'Oturumu kapat' }, '👤 ' + OTURUM.kullanici + ' · Çıkış');
  b.addEventListener('click', async () => {
    if (!(await onay('Oturum kapatılsın mı?', 'Çıkış'))) return;
    await fetch('/api/cikis', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    location.reload();
  });
  $('#temaDugme').before(b);
}

function firmaDugmeYaz() {
  const f = FIRMALAR.find(x => x.kod === FIRMA);
  $('#firmaDugme').textContent = (DB.ayar.firmaAdi || (f && f.ad) || FIRMA) + ' ▾';
  document.title = (DB.ayar.firmaAdi || (f && f.ad) || '') + ' · Hesap Defteri';
  const ds = document.getElementById('demoSerit');
  if (DB.ayar.demo && !ds) document.body.append(el('div', { id: 'demoSerit', class: 'salt-okunur-serit demo-serit' }, '🧪 DEMO — örnek firma, uydurma kayıtlar. Denemek serbest; gerçek kullanım için normal kurulumu yapın.'));
  else if (!DB.ayar.demo && ds) ds.remove();
}

const VARSAYILAN_GELIR = ['Ürün Satışı', 'Hizmet Satışı', 'Kira Geliri', 'Faiz Geliri', 'Diğer Gelir'];
const VARSAYILAN_GIDER = ['Kira', 'Elektrik / Su / Doğalgaz', 'Akaryakıt', 'Personel Maaş', 'Vergi / SGK', 'Banka Masrafı',
  'Telefon / İnternet', 'Kırtasiye / Ofis', 'Yemek', 'Bakım / Onarım', 'Nakliye', 'Muhasebe / Danışmanlık', 'Mal Alışı', 'Diğer Gider'];

async function firmaOlustur(zorunlu) {
  const ad = el('input', { type: 'text', placeholder: 'Örn. Başar Tarım Ltd.' });
  const sonuc = await pencere(zorunlu ? 'Hoş geldiniz — ilk firmanızı oluşturun' : 'Yeni Firma',
    el('div', { class: 'form' }, zorunlu ? el('p', { class: 'aciklama' }, 'Her firmanın defteri ayrı tutulur. Sonradan Ayarlar\'dan başka firma ekleyebilirsiniz.') : null, alan('Firma adı', ad)),
    (zorunlu ? [] : [{ ad: 'Vazgeç' }]).concat([{ ad: 'Oluştur', tur: 'ana', tik: () => { if (!ad.value.trim()) { bildir('Firma adı yazın', 'hata'); ad.focus(); return false; } return ad.value.trim(); } }]));
  if (!sonuc) { if (zorunlu) return firmaOlustur(true); return null; }
  const enb = FIRMALAR.reduce((m, f) => Math.max(m, parseInt(String(f.kod).slice(1), 10) || 0), 0);
  const kod = 'F' + String(enb + 1).padStart(3, '0');
  await firmalarYaz(FIRMALAR.concat([{ kod, ad: sonuc }]));
  FIRMA = kod; for (const t of TABLOLAR) { DB[t] = t === 'ayar' ? {} : []; SURUM[t] = 0; }
  await ayarYaz({ firmaAdi: sonuc, gelirKategorileri: VARSAYILAN_GELIR, giderKategorileri: VARSAYILAN_GIDER });
  await kayitYaz('hesaplar', { ad: 'Merkez Kasa', tur: 'kasa', acilis: 0 });
  await kayitYaz('depolar', { ad: 'Merkez Depo', varsayilan: true });
  return kod;
}
async function firmaSec() {
  let kapat = () => {};
  const liste = el('div', { class: 'secim-liste' }, FIRMALAR.map(f => el('button', {
    type: 'button', class: 'secim' + (f.kod === FIRMA ? ' etkin' : ''),
    onclick: async () => { kapat(null); await firmaYukle(f.kod); firmaDugmeYaz(); git('durum'); }
  }, el('b', null, f.ad), el('small', null, f.kod))));
  await pencere('Firma Seç', liste, [{ ad: '+ Yeni Firma', tik: async () => {
    const k = await firmaOlustur(false);
    if (k) { await firmaYukle(k); firmaDugmeYaz(); git('durum'); }
  } }], { acildi: k => { kapat = k; } });
}

const DURUM_AD = { odendi: 'Ödendi', kismi: 'Kısmi', acik: 'Açık' };
function durumRozet(toplamK, kalanK, vade) {
  const d = H.belgeDurum(toplamK, kalanK, vade, bugun());
  if (d.gecikti) return el('span', { class: 'rozet kirmizi' }, 'Gecikti');
  return el('span', { class: 'rozet ' + ({ odendi: 'yesil', kismi: 'sari', acik: 'gri' })[d.durum] }, DURUM_AD[d.durum]);
}

document.addEventListener('DOMContentLoaded', basla);
