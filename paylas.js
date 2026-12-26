'use strict';

const b64Blob = (b64, tur) => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new Blob([u], { type: tur }); };
function blobIndir(blob, ad) { const a = el('a', { href: URL.createObjectURL(blob), download: ad }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); }
async function htmlPdf(html) { const r = await api('/api/pdf', { html }); if (!r.icerik) throw new Error('PDF oluşturulamadı'); return r.icerik; }
const belgeDosyaAdi = b => (BELGE_TIP[belgeTip(b)].ad + '-' + ((b.eBelge && b.eBelge.no) || b.no || '')).replace(/[^0-9A-Za-zÇĞİÖŞÜçğıöşü._-]+/g, '-') + '.pdf';
async function belgePdf(b) { return { ad: belgeDosyaAdi(b), tur: 'application/pdf', icerik: await htmlPdf(faturaHtml(b, { yazdir: false })) }; }

function belgeWhatsApp(b) {
  const tip = belgeTip(b), T = BELGE_TIP[tip], c = bul('cariler', b.cariId) || {}, a = DB.ayar, t = H.belgeTutarK(b), no = (b.eBelge && b.eBelge.no) || b.no;
  return dosyaWhatsApp({ baslik: 'WhatsApp ile gönder — ' + no, cari: c, pdf: () => belgePdf(b),
    mesaj: 'Sayın ' + (c.ad || 'Yetkili') + ', ' + tarihG(b.tarih) + ' tarihli ' + no + ' numaralı ' + T.ad.toLocaleLowerCase('tr-TR') + ' ektedir.\n' +
      'Tutar: ' + paraK((t.doviz || t).toplam) + (t.doviz ? ' ' + t.pb : ' ₺') + (b.vade && b.vade !== b.tarih && !T.taslak ? ' · Vade: ' + tarihG(b.vade) : '') + '\n' + (a.firmaAdi || '') });
}
async function dosyaWhatsApp(o) {
  const c = o.cari || {};
  const tel = el('input', { type: 'tel', value: c.tel || '', placeholder: '05xx xxx xx xx' });
  const mesaj = el('textarea', { rows: 5, 'data-enter-yok': '1' }, o.mesaj);
  const durum = el('p', { class: 'aciklama' }, 'PDF hazırlanıyor…');
  let dosya = null, hata = '';
  o.pdf().then(p => { dosya = new File([b64Blob(p.icerik, p.tur)], p.ad, { type: p.tur }); durum.textContent = '✓ ' + p.ad + ' hazır (' + Math.max(1, Math.round(dosya.size / 1024)) + ' KB)'; })
    .catch(e => { hata = e.message; durum.textContent = 'PDF oluşturulamadı: ' + e.message; durum.className = 'hata-kutu'; });
  const hazir = () => { if (hata) throw new Error('PDF oluşturulamadı: ' + hata); if (!dosya) throw new Error('PDF hâlâ hazırlanıyor — birkaç saniye sonra yeniden basın'); return dosya; };
  const paylasabilir = () => { try { return !!(navigator.canShare && navigator.canShare({ files: [new File([''], 'a.pdf', { type: 'application/pdf' })] })); } catch (e) { return false; } };
  const telefon = matchMedia('(pointer: coarse)').matches && paylasabilir();
  const dugmeler = [{ ad: 'Kapat' }, { ad: '⬇ PDF indir', tik: () => { blobIndir(hazir(), hazir().name); return false; } }];
  if (telefon) dugmeler.push({ ad: '📤 WhatsApp ile paylaş', tur: 'ana', tik: async () => {
    const f = hazir();
    try { await navigator.share({ files: [f], text: mesaj.value }); } catch (e) { if (e && e.name === 'AbortError') return false; throw new Error('Paylaşım açılamadı: ' + (e && e.message || e)); }
    return false;
  } });
  else dugmeler.push({ ad: '💬 PDF\'i indir ve WhatsApp\'ı aç', tur: 'ana', tik: () => {
    const f = hazir(), n = telefonWa(tel.value);
    if (!n) throw new Error('Geçerli bir cep telefonu yazın (05xx…) — ya da yalnız "PDF indir" deyin');
    const w = window.open('https://wa.me/' + n + '?text=' + encodeURIComponent(mesaj.value), '_blank', 'noopener');
    blobIndir(f, f.name);
    if (!w) bildir('Açılır pencere engellendi — tarayıcıda bu siteye izin verin', 'hata'); else bildir('PDF indi — WhatsApp penceresinde ataç (📎) ile ekleyin', 'iyi');
    return false;
  } });
  await pencere(o.baslik, el('div', { class: 'form' },
    telefon ? null : alan('Cep telefonu', tel, 'Cari kartındaki telefon; WhatsApp sohbeti bu numarayla açılır'),
    alan('Mesaj', mesaj), durum,
    el('p', { class: 'aciklama' }, telefon ? '"Paylaş"a basınca telefonun paylaşım menüsü açılır; WhatsApp\'ı ve kişiyi seçin — PDF ve mesaj birlikte gider.'
      : 'Bilgisayarda WhatsApp\'a dosya kendiliğinden eklenemez: PDF indirilir, WhatsApp sohbeti mesajınızla açılır; inen PDF\'i ataç (📎) ile ya da sürükleyerek ekleyin. Telefonda bu ekran doğrudan paylaşır.')),
  dugmeler, { sormadan: true });
}

const GECMIS_ALAN = { tarih: 'Tarih', vade: 'Vade', no: 'Belge no', cariId: 'Cari', kategori: 'Kategori', aciklama: 'Açıklama', satirlar: 'Satırlar', toplam: 'Tutar', tutar: 'Tutar', kdvDahil: 'KDV dahil',
  altTur: 'Tür', tur: 'İşlem türü', depoId: 'Depo', paraBirimi: 'Para birimi', kur: 'Kur', tevkifatKod: 'Tevkifat', tevkifatOran: 'Tevkifat oranı', kesinti: 'Kesinti', taksitler: 'Taksitler', etiket: 'Şube / proje',
  eBelge: 'e-Belge', eIrsaliye: 'e-İrsaliye', epostaGonderim: 'E-posta gönderimi', sms: 'SMS', faturaTipi: 'Fatura tipi', iadeNo: 'İade fatura no', iadeTarih: 'İade tarihi', durum: 'Durum', iptal: 'İptal',
  hesapId: 'Hesap', hedefHesapId: 'Hedef hesap', belgeId: 'Bağlı belge', cek: 'Çek bilgisi', cekId: 'Çek', ad: 'Ad', kod: 'Kod', vkn: 'Vergi / TC no', vergiDairesi: 'Vergi dairesi', tel: 'Telefon', eposta: 'E-posta',
  adres: 'Adres', il: 'İl', ilce: 'İlçe', postaKodu: 'Posta kodu', acilis: 'Açılış bakiyesi', acilisTarih: 'Açılış tarihi', not: 'Not', vadeGun: 'Vade günü', arsiv: 'Pasif', maas: 'Net maaş', brutMaas: 'Brüt ücret',
  muhKod: 'Muhasebe kodu', fiyatListe: 'Fiyat listesi', fiyatlar: 'Liste fiyatları', riskLimit: 'Risk limiti', satisFiyat: 'Satış fiyatı', alisFiyat: 'Alış fiyatı', kdv: 'KDV oranı', birim: 'Birim', barkod: 'Barkod', kritikStok: 'Kritik stok', stokTakip: 'Stok takibi', partiTakip: 'Parti takibi', bordro: 'Bordro' };
const GECMIS_ISLEM = { ekle: 'Eklendi', degis: 'Değiştirildi', sil: 'Silindi' };
async function kayitGecmisi(tablo, kayit, baslik) {
  let l; try { l = (await api('/api/gecmis?firma=' + encodeURIComponent(FIRMA) + '&tablo=' + encodeURIComponent(tablo) + '&id=' + encodeURIComponent(kayit._id))).gecmis || []; } catch (e) { bildir(e.message, 'hata'); return; }
  l = l.slice().reverse();
  const alanAd = s => String(s || '').split(',').filter(Boolean).map(a => GECMIS_ALAN[a] || a).join(', ');
  await pencere('Geçmiş — ' + (baslik || kayit.no || kayit.ad || ''), el('div', { class: 'form' },
    l.length ? tablo_gecmis(l, alanAd) : el('p', { class: 'aciklama' }, 'Bu kayıt için tutulmuş geçmiş yok. Geçmiş, bu sürümden (Aralık 2026) sonra yapılan kayıt ve değişiklikler için tutulur.'),
    el('p', { class: 'aciklama' }, 'Kim, ne zaman, hangi alanı değiştirdi görünür; eski değerler tutulmaz. Bu bilgisayardan girişsiz yapılan işlemler "bu bilgisayar" olarak görünür.')),
  [{ ad: 'Kapat', tur: 'ana' }], { genis: true, sormadan: true });
}
function tablo_gecmis(l, alanAd) {
  return tablo({ kolonlar: [{ ad: 'Zaman', al: r => r.z, ciz: r => tarihG(r.z.slice(0, 10)) + ' ' + r.z.slice(11, 16) }, { ad: 'Kim', al: r => r.kim },
    { ad: 'İşlem', al: r => GECMIS_ISLEM[r.islem] || r.islem, ciz: r => el('span', { class: 'rozet ' + (r.islem === 'sil' ? 'kirmizi' : r.islem === 'ekle' ? 'yesil' : 'gri') }, GECMIS_ISLEM[r.islem] || r.islem) },
    { ad: 'Değişen alanlar', al: r => alanAd(r.alanlar), sinif: 'uzun' }], satirlar: l });
}
const gecmisDugmesi = (tablo, kayit, baslik) => ({ ad: '🕘 Geçmiş', tik: () => { setTimeout(() => kayitGecmisi(tablo, kayit, baslik), 50); return true; } });
