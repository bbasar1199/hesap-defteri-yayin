'use strict';
async function fisOku(tip) {
  if (izleyiciMi()) return;
  tip = tip === 'alis' ? 'alis' : 'gider';
  const girdi = el('input', { type: 'file', accept: 'image/*', hidden: true });
  if (matchMedia('(pointer: coarse)').matches) girdi.setAttribute('capture', 'environment');
  document.body.append(girdi);
  const dosya = await new Promise(coz => { girdi.addEventListener('change', () => coz(girdi.files[0] || null)); girdi.addEventListener('cancel', () => coz(null)); girdi.click(); });
  girdi.remove();
  if (!dosya) return;
  if (!/^image\//.test(dosya.type)) { bildir('Yalnız fotoğraf seçin (JPG, PNG)', 'hata'); return; }
  bildir('Fiş okunuyor…', 'bilgi');
  let kucuk, metin;
  try {
    kucuk = await resimKucult(dosya);
    if (!/^image\/(jpeg|png)$/.test(kucuk.type)) throw new Error('Bu fotoğraf biçimi okunamadı (JPG ya da PNG kullanın)');
    const j = await api('/api/ocr', { icerik: await dosyaBase64(kucuk) });
    metin = j.metin || '';
  } catch (e) { bildir(e.message, 'hata'); return; }
  const f = H.fisCoz(metin);
  if (f.okunan < 2) { bildir('Fişten yeterli bilgi okunamadı — fotoğrafı daha net ve düz çekip yeniden deneyin', 'hata'); return; }
  const b = yeniBelge(tip); b._id = yeniId(); b._onDolu = true;
  b.tarih = f.tarih || bugun(); b.vade = b.tarih;
  b.aciklama = [f.firma, f.no ? 'Fiş / belge no ' + f.no : ''].filter(Boolean).join(' · ');
  const cari = f.vkn ? DB.cariler.find(c => !c.arsiv && String(c.vkn || '').replace(/\D/g, '') === f.vkn) : null;
  if (cari) b.cariId = cari._id;
  const varsKdv = f.oran != null ? f.oran : 20;
  b.satirlar = f.kalemler && f.kalemler.length
    ? H.fisSatirlari(f, varsKdv)
    : [{ aciklama: f.firma || (tip === 'alis' ? 'Alış' : 'Fiş'), miktar: 1, birim: 'Adet', fiyat: f.toplam / 100, kdv: varsKdv }];
  b.kdvDahil = true;   // fişteki tutar KDV dahil toplamdır
  if (b.satirlar.length > 1 && f.toplam && H.belgeTutarK({ satirlar: b.satirlar.map(s => Object.assign({ dahil: true }, s)) }).toplam !== f.toplam)
    b.satirlar = [{ aciklama: f.firma || (tip === 'alis' ? 'Alış' : 'Fiş'), miktar: 1, birim: 'Adet', fiyat: f.toplam / 100, kdv: varsKdv }];
  let ekHata = '';
  try { await ekYukle('belgeler', b._id, dosya); } catch (e) { ekHata = e.message || 'bağlantı hatası'; }   // fotoğraf eklenemese de form açılır, ama SÖYLENİR
  const okunan = [f.toplam ? 'toplam ' + paraK(f.toplam) + ' ₺' : '', f.kdv ? 'KDV ' + paraK(f.kdv) + ' ₺' : '', f.tarih ? tarihG(f.tarih) : '', f.kalemler && f.kalemler.length ? f.kalemler.length + ' kalem' : '', cari ? 'cari: ' + cari.ad : f.vkn ? 'VKN ' + f.vkn + ' (kayıtlı cari yok)' : ''].filter(Boolean);
  bildir('Okundu: ' + (okunan.join(' · ') || 'kısmen') + ' — alanları kontrol edin', 'iyi');
  if (ekHata) bildir('Fotoğraf belgeye EKLENEMEDİ (' + ekHata + ') — formdaki Ekler bölümünden yeniden ekleyin', 'hata');
  await belgeForm(b);
}
