'use strict';
function bildirimListesi() {
  if (typeof FIRMA === 'undefined' || !FIRMA || !DB || !DB.belgeler) return [];
  const g = bugun(), l = [];
  const ekle = (onem, ik, metin, git_) => l.push({ onem, ik, metin, git: git_ });
  try {
    const o = H.ozet(DB, g);
    if (o.alacakGecikmis > 0 && ekranIzinli('satislar')) ekle('dikkat', 'saat', paraK(o.alacakGecikmis) + ' ₺ alacağın vadesi geçti', 'durum/tahsilat/geciken');
    if (o.borcGecikmis > 0 && ekranIzinli('alislar')) ekle('dikkat', 'borc', paraK(o.borcGecikmis) + ' ₺ borcun ödeme günü geçti', 'durum/odeme/geciken');
    for (const x of (o.krediYaklasan || []).filter(x => x.gecikti || x.taksit.vade <= H.gunEkle(g, 7)).slice(0, 3))
      ekle(x.gecikti ? 'dikkat' : '', 'banka', x.kredi.ad + ' — ' + x.taksit.no + '. taksit ' + para(x.taksit.toplam) + ' ₺, vade ' + tarihG(x.taksit.vade), 'krediler');
    const cek = (o.cekYaklasan || []).filter(c => c.gecikti || c.vade <= H.gunEkle(g, 7));
    if (cek.length) ekle(cek.some(c => c.gecikti) ? 'dikkat' : '', 'cek', cek.length + ' çek / senedin vadesi 7 gün içinde ya da geçti', 'cekler');
  } catch (e) { /* özet hesaplanamadı */ }
  try { const gn = H.nakitGunluk(DB, g, 30).acik; if (gn && ekranIzinli('raporlar')) ekle('dikkat', 'cuzdan', tarihG(gn.tarih) + ' günü kasa + banka tahmini ' + paraK(gn.bakiye) + ' ₺', 'raporlar/nakit');
    const u = gn ? null : H.nakitUyari(DB, g, 3); if (u && ekranIzinli('raporlar')) ekle('dikkat', 'cuzdan', ayAdi(u.ay) + ' sonunda kasa + banka tahmini ' + paraK(u.bakiye) + ' ₺', 'raporlar/nakit'); } catch (e) { /* */ }
  try {
    const dur = H.stokDurumu(DB);
    const kritik = DB.urunler.filter(H.stokTakipli).filter(x => x.kritikStok !== '' && x.kritikStok != null && ((dur.get(x._id) || {}).toplam || 0) <= +x.kritikStok);
    if (kritik.length && ekranIzinli('stok')) ekle('', 'kutu', kritik.length + ' ürün kritik stokta: ' + kritik.slice(0, 3).map(u => u.ad).join(', ') + (kritik.length > 3 ? '…' : ''), 'stok');
  } catch (e) { /* */ }
  try {
    const bek = eAyar().entegrator ? DB.belgeler.filter(b => !b.iptal && !(b.eBelge && b.eBelge.ettn) && ((b.tur === 'satis' && b.altTur !== 'gelir') || b.altTur === 'mustahsil')).length : 0;
    if (bek && ekranIzinli('edonusum')) ekle('', 'esenk', bek + ' belge e-Fatura / e-Arşiv olarak gönderilmeyi bekliyor', 'edonusum/bekleyen');
  } catch (e) { /* */ }
  try { const gel = H.tekrarZamaniGelen(DB.tekrarlar, g); if (gel.length) ekle('', 'takvim', gel.length + ' tekrarlayan işlemin zamanı geldi', 'tekrarlar'); } catch (e) { /* */ }
  try {
    const dur = H.cariDurumlari(DB, g);
    const asan = DB.cariler.filter(c => !c.arsiv && H.kurus(c.riskLimit || 0) > 0 && (dur.get(c._id) || {}).bakiye >= H.kurus(c.riskLimit));
    if (asan.length && ekranIzinli('cariler')) ekle('dikkat', 'kisiler', asan.length + ' cari risk limitini aştı: ' + asan.slice(0, 3).map(c => c.ad).join(', '), 'cariler');
  } catch (e) { /* */ }
  return l.sort((a, b) => (b.onem === 'dikkat') - (a.onem === 'dikkat'));
}
function bildirimZilGuncelle() {
  const z = document.getElementById('bildirimZil'); if (!z) return [];
  const l = bildirimListesi(), n = l.filter(x => x.onem === 'dikkat').length;
  const r = z.querySelector('.zil-rozet'); r.textContent = n > 9 ? '9+' : String(n); r.hidden = !n;
  z.title = l.length ? l.length + ' bildirim' : 'Bildirim yok';
  return l;
}
function bildirimPaneli() {
  const l = bildirimZilGuncelle();
  const govde = el('div', { class: 'bildirim-liste' }, ...(l.length ? l.map(x => el('button', { type: 'button', class: 'bildirim-satir ' + (x.onem || ''),
    onclick: () => { const p = document.querySelector('.perde'); if (p && p.kapat) p.kapat(null); setTimeout(() => git(x.git), 40); } },
    el('span', { class: 'bildirim-satir-ikon' }, ikon(x.ik, 18)), el('span', null, x.metin), el('span', { class: 'bildirim-ok', 'aria-hidden': 'true' }, '›')))
    : [el('div', { class: 'bos-durum' }, el('b', null, 'Her şey yolunda'), el('span', null, 'Bekleyen uyarı yok.'))]));
  pencere('Bildirimler', govde, [{ ad: 'Kapat' }], { sormadan: true, sinif: 'bildirim-pencere' });
}
function bildirimZilKur() {
  if (document.getElementById('bildirimZil')) return;
  const tema = document.getElementById('temaDugme'); if (!tema) return;
  const z = el('button', { id: 'bildirimZil', type: 'button', class: 'ikon-d zil', 'aria-label': 'Bildirimler', onclick: bildirimPaneli },
    ikon('zil', 19), el('span', { class: 'zil-rozet', hidden: true }));
  tema.before(z);
  bildirimZilGuncelle();
  setTimeout(bildirimZilGuncelle, 1500); setInterval(bildirimZilGuncelle, 60000);
  window.addEventListener('hashchange', () => setTimeout(bildirimZilGuncelle, 300));
}

const cihazBildirimAcik = () => { try { return localStorage.getItem('muhBildirim') === '1'; } catch (e) { return false; } };
async function cihazBildirimAyarla(acik) {
  if (!acik) { try { localStorage.removeItem('muhBildirim'); } catch (e) { /* */ } return true; }
  if (!('Notification' in window) || !window.isSecureContext) { bildir('Bu cihazda bildirim yok (güvenli adres gerekir: localhost ya da https)', 'hata'); return false; }
  if (await Notification.requestPermission() !== 'granted') { bildir('Bildirim izni verilmedi', 'hata'); return false; }
  try { if (navigator.serviceWorker) await navigator.serviceWorker.register('/sw.js'); } catch (e) { /* masaüstünde gerek yok */ }
  try { localStorage.setItem('muhBildirim', '1'); localStorage.removeItem('muhBildirimGun'); } catch (e) { /* */ }
  return true;
}
async function cihazBildirimDene() {
  if (!cihazBildirimAcik() || !document.hidden || !('Notification' in window) || Notification.permission !== 'granted') return;
  const n = bildirimListesi().filter(x => x.onem === 'dikkat').length;
  if (!n) return;
  try {
    if (localStorage.getItem('muhBildirimGun') === bugun()) return;
    localStorage.setItem('muhBildirimGun', bugun());
    const govde = n + ' iş dikkatinizi bekliyor. Açmak için dokunun.', ayar = { body: govde, icon: 'simge.png', tag: 'hesap-defteri-uyari' };
    const kayit = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
    if (kayit) await kayit.showNotification('Hesap Defteri', ayar);
    else { const b = new Notification('Hesap Defteri', ayar); b.onclick = () => { window.focus(); b.close(); }; }
  } catch (e) { /* bildirim gösterilemedi */ }
}
setInterval(cihazBildirimDene, 15 * 60 * 1000);
