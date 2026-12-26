'use strict';

const EK_AZAMI = 12 * 1024 * 1024;
const ekAdres = (id, indir) => (typeof cdEkAdres === 'function' && cdEkAdres(id)) || '/api/ek?firma=' + encodeURIComponent(FIRMA) + '&id=' + encodeURIComponent(id) + (indir ? '&indir=1' : '');
const kayitEkleri = kayitId => (DB.ekler || []).filter(e => e.kayitId === kayitId);
const boyutYaz = b => b >= 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
function ekRozet(kayitId) { const n = kayitEkleri(kayitId).length; return n ? el('span', { class: 'rozet gri ek-rozet', title: n + ' ek (fotoğraf / PDF)' }, '📎' + (n > 1 ? n : '')) : null; }

function dosyaBase64(blob) {
  return new Promise((coz, red) => { const r = new FileReader(); r.onload = () => coz(String(r.result).replace(/^data:[^,]*,/, '')); r.onerror = () => red(new Error('Dosya okunamadı')); r.readAsDataURL(blob); });
}
async function resimKucult(dosya) {
  if (!/^image\/(jpeg|png|webp|heic|heif)/i.test(dosya.type) && !/\.(jpe?g|png|webp|heic)$/i.test(dosya.name)) return dosya;
  try {
    const bmp = await createImageBitmap(dosya);
    const en = 1800, oran = Math.min(1, en / Math.max(bmp.width, bmp.height));
    if (oran === 1 && dosya.size < 900 * 1024 && /jpeg|png|webp/.test(dosya.type)) { bmp.close && bmp.close(); return dosya; }
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * oran); c.height = Math.round(bmp.height * oran);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close && bmp.close();
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.82));
    return b ? new File([b], dosya.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' }) : dosya;
  } catch (e) { return dosya; }
}
async function ekYukle(tablo, kayitId, dosya) {
  const d = await resimKucult(dosya);
  const tur = d.type || (/\.pdf$/i.test(d.name) ? 'application/pdf' : '');
  if (!/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(tur)) throw new Error(dosya.name + ': yalnız fotoğraf (JPG, PNG, WEBP) ve PDF eklenebilir');
  if (d.size > EK_AZAMI) throw new Error(dosya.name + ': en çok 12 MB olabilir');
  const id = yeniId() + yeniId().slice(-4);
  if (CEVRIMDISI) await cdEkSakla(id, d, tur);   // telefonda çevrimdışı: dosya şifreli sırada bekler (cevrimdisi.js)
  else try { await api('/api/ekYukle?firma=' + encodeURIComponent(FIRMA) + '&id=' + id, { icerik: await dosyaBase64(d) }); }
  catch (e) { if (!(e.kopuk && await cdDevamEt())) throw e; await cdEkSakla(id, d, tur); }
  try { await kayitYaz('ekler', { _id: id, tablo, kayitId, ad: d.name.slice(0, 120), tur, boyut: d.size, tarih: bugun() }); }
  catch (e) { if (CEVRIMDISI) cdEkDosyaSil(id).catch(() => {}); else api('/api/ekSil?firma=' + encodeURIComponent(FIRMA) + '&id=' + id, {}).catch(() => {}); throw e; }
}
async function ekSil(e) {
  await kayitYaz('ekler', e, true);
  try { await api('/api/ekSil?firma=' + encodeURIComponent(FIRMA) + '&id=' + encodeURIComponent(e._id), {}); } catch (x) { /* dosya kalsa da kayıt yok; yedekte durur */ }
}
async function kayitEkleriniSil(kayitId) { for (const e of kayitEkleri(kayitId)) { try { await ekSil(e); } catch (x) { /* */ } } }

function ekBolumu(tablo, kayit) {
  if (!kayit._id) kayit._id = yeniId();
  const kayitId = kayit._id;
  const liste = el('div', { class: 'ek-liste' });
  const durum = el('small', { class: 'aciklama' });
  const yazabilir = !izleyiciMi();
  const ciz_ = () => {
    const l = kayitEkleri(kayitId);
    liste.replaceChildren(...(l.length ? l.map(e => el('div', { class: 'ek-kart' },
      /^image\//.test(e.tur) ? el('a', { href: ekAdres(e._id), target: '_blank', rel: 'noopener', title: 'Büyük aç' }, el('img', { src: ekAdres(e._id), alt: e.ad, loading: 'lazy' }))
        : el('a', { href: ekAdres(e._id), target: '_blank', rel: 'noopener', class: 'ek-pdf', title: 'PDF aç' }, 'PDF'),
      el('span', { class: 'ek-ad', title: e.ad }, e.ad), el('small', null, boyutYaz(e.boyut || 0) + ' · ' + tarihG(e.tarih)),
      yazabilir ? el('button', { type: 'button', class: 'ikon-d sil', title: 'Eki sil', 'data-kirletmez': '1', onclick: async () => {
        if (!(await onay(e.ad + ' eki silinsin mi?', 'Sil', true))) return;
        try { await ekSil(e); ciz_(); bildir('Ek silindi'); } catch (x) { bildir(x.message, 'hata'); }
      } }, '×') : null)) : [el('small', { class: 'aciklama' }, 'Ek yok — fiş / fatura fotoğrafı ya da PDF ekleyebilirsiniz.')]));
  };
  const yukle = async dosyalar => {
    const l = [...dosyalar]; if (!l.length) return;
    let n = 0;
    for (const f of l) {
      durum.textContent = 'Yükleniyor: ' + f.name + (l.length > 1 ? ' (' + (n + 1) + ' / ' + l.length + ')' : '') + '…';
      try { await ekYukle(tablo, kayitId, f); n++; } catch (x) { bildir(x.message, 'hata'); }
    }
    durum.textContent = ''; ciz_();
    if (n) bildir(n + ' ek eklendi', 'iyi');
  };
  const dosya = el('input', { type: 'file', accept: 'image/*,application/pdf', multiple: true, hidden: true, 'data-kirletmez': '1' });
  const kamera = el('input', { type: 'file', accept: 'image/*', capture: 'environment', hidden: true, 'data-kirletmez': '1' });
  for (const g of [dosya, kamera]) g.addEventListener('change', () => { yukle(g.files).finally(() => { g.value = ''; }); });
  const telefon = matchMedia('(pointer: coarse)').matches;
  const kap = el('fieldset', { class: 'ek-bolum', 'data-kirletmez': '1' }, el('legend', null, '📎 Ekler'), liste,
    yazabilir ? el('div', { class: 'dugmeler' }, dosya, kamera,
      el('button', { type: 'button', class: 'dugme', onclick: () => dosya.click() }, '+ Dosya ekle'),
      telefon ? el('button', { type: 'button', class: 'dugme', onclick: () => kamera.click() }, '📷 Fotoğraf çek') : null, durum) : null);
  kap.addEventListener('dragover', e => { if (yazabilir) { e.preventDefault(); kap.classList.add('surukle'); } });
  kap.addEventListener('dragleave', () => kap.classList.remove('surukle'));
  kap.addEventListener('drop', e => { kap.classList.remove('surukle'); if (!yazabilir) return; e.preventDefault(); yukle(e.dataTransfer.files); });
  ciz_();
  return kap;
}
