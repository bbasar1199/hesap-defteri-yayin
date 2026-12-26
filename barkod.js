'use strict';

function bip() {
  try { const a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain();
    o.frequency.value = 1760; g.gain.value = 0.08; o.connect(g); g.connect(a.destination); o.start(); setTimeout(() => { o.stop(); a.close(); }, 90); } catch (e) { /* ses yok */ }
  try { navigator.vibrate && navigator.vibrate(60); } catch (e) { /* */ }
}
const kameraVarMi = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

async function barkodOku(sec) {
  sec = sec || {};
  if (!kameraVarMi()) {
    bildir(window.isSecureContext ? 'Bu cihazda kamera bulunamadı' : 'Kamera yalnız güvenli bağlantıda açılır: bu bilgisayarda (localhost) ya da https:// adresiyle (Telefon & Web)', 'hata');
    return null;
  }
  const video = el('video', { playsinline: true, muted: true, autoplay: true, class: 'barkod-video' });
  const durum = el('p', { class: 'aciklama' }, 'Barkodu kırmızı çizginin üstüne getirin…');
  const sayac = el('b');
  const kap = el('div', { class: 'barkod-kap' }, video, el('div', { class: 'barkod-cizgi' }));
  let akis = null, bitti = false, kapatF = null, sonKod = '', sonZaman = 0, tekrar = 0, okunan = 0;
  const tuval = document.createElement('canvas'), g = tuval.getContext('2d', { willReadFrequently: true });
  let algilayici = null;
  try { if ('BarcodeDetector' in window) { const f = await BarcodeDetector.getSupportedFormats(); if (f.includes('ean_13')) algilayici = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a'].filter(x => f.includes(x)) }); } } catch (e) { algilayici = null; }
  const kabul = kod => {
    if (sec.surekli) {
      if (kod === sonKod && Date.now() - sonZaman < 1500) return;   // aynı ürünü saniyede bir kez say
      sonKod = kod; sonZaman = Date.now(); okunan++; bip();
      sayac.textContent = okunan + ' okundu · son: ' + kod;
      try { sec.okundu(kod); } catch (e) { bildir(e.message, 'hata'); }
      return;
    }
    bitti = true; bip(); kapatF && kapatF(kod);
  };
  const cozCerceve = () => {
    const w = video.videoWidth, h = video.videoHeight; if (!w || !h) return null;
    const gen = Math.min(960, w), yuk = Math.round(h * gen / w);
    tuval.width = gen; tuval.height = yuk; g.drawImage(video, 0, 0, gen, yuk);
    for (const oran of [0.5, 0.42, 0.58, 0.35, 0.65, 0.46, 0.54]) {
      const y = Math.round(yuk * oran), d = g.getImageData(0, y, gen, 1).data, satir = new Array(gen);
      for (let i = 0; i < gen; i++) satir[i] = (d[i * 4] * 299 + d[i * 4 + 1] * 587 + d[i * 4 + 2] * 114) / 1000;
      const k = H.barkodCoz(satir); if (k) return k;
    }
    return null;
  };
  const dongu = async () => {
    while (!bitti) {
      let kod = null;
      try {
        if (algilayici) { const r = await algilayici.detect(video); kod = r && r[0] ? r[0].rawValue : null; if (kod && !/^\d{8}$|^\d{12,13}$/.test(kod)) kod = null; if (kod && kod.length === 12) kod = '0' + kod; }
        else kod = cozCerceve();
      } catch (e) { kod = null; }
      if (kod) { if (kod === sonKodAday) tekrar++; else { sonKodAday = kod; tekrar = 1; } if (tekrar >= (algilayici ? 1 : 2)) { kabul(kod); tekrar = 0; sonKodAday = ''; } }
      await new Promise(r => setTimeout(r, algilayici ? 120 : 80));
    }
  };
  let sonKodAday = '';
  const sonuc = pencere(sec.baslik || 'Barkod okut', el('div', { class: 'form' }, kap, durum, sec.surekli ? el('p', null, sayac) : null,
    el('p', { class: 'aciklama' }, algilayici ? 'Cihazın barkod okuyucusu kullanılıyor.' : 'Barkod yakın ve düz tutulursa daha hızlı okunur; ışık az ise ekran parlaklığını değil ortam ışığını artırın.')),
  [{ ad: sec.surekli ? 'Bitti' : 'Vazgeç' }], { sormadan: true, sinif: 'barkod-pencere', acildi: k => { kapatF = k; } });
  try {
    akis = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    video.srcObject = akis; await video.play().catch(() => {});
    dongu();
  } catch (e) {
    durum.textContent = /Permission|NotAllowed/i.test(e.name + e.message) ? 'Kamera izni verilmedi — tarayıcının adres çubuğundaki kamera simgesinden izin verin.' : 'Kamera açılamadı: ' + e.message;
    durum.className = 'hata-kutu';
  }
  const r = await sonuc;
  bitti = true;
  if (akis) akis.getTracks().forEach(t => t.stop());
  return typeof r === 'string' && /^\d{8,13}$/.test(r) ? r : null;
}
function barkodDugmesi(kutu, sonra) {
  return el('button', { type: 'button', class: 'dugme barkod-d', title: 'Kamerayla barkod okut', 'data-kirletmez': '1', onclick: async () => {
    const k = await barkodOku(); if (!k) return;
    kutu.value = k; kutu.dispatchEvent(new Event('input', { bubbles: true })); kutu.dispatchEvent(new Event('change', { bubbles: true }));
    if (sonra) sonra(k);
  } }, '📷');
}
