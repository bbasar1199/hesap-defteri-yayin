'use strict';

const BIRIM_AD = { C62: 'Adet', NIU: 'Adet', KGM: 'Kg', TNE: 'Ton', LTR: 'Lt', MTR: 'Metre', MTK: 'M²', MTQ: 'M³', PA: 'Paket', BX: 'Koli',
  HUR: 'Saat', DAY: 'Gün', MON: 'Ay', ANN: 'Yıl', GRM: 'Gram' };

function ublOku(xml) {
  const d = new DOMParser().parseFromString(xml, 'application/xml');
  if (d.getElementsByTagName('parsererror').length) throw new Error('fatura XML okunamadı');
  const ilk = (k, ad) => { const x = k && k.getElementsByTagNameNS('*', ad)[0]; return x ? x.textContent.trim() : ''; };
  const kok = d.documentElement;
  const sup = kok.getElementsByTagNameNS('*', 'AccountingSupplierParty')[0];
  const taraf = { unvan: '', vkn: '', vergiDairesi: '', adres: '', il: '', ilce: '', tel: '', eposta: '' };
  if (sup) {
    for (const id of sup.getElementsByTagNameNS('*', 'PartyIdentification')) {
      const i = id.getElementsByTagNameNS('*', 'ID')[0];
      if (i && /^(VKN|TCKN)$/.test(i.getAttribute('schemeID') || '')) taraf.vkn = i.textContent.trim();
    }
    const pn = sup.getElementsByTagNameNS('*', 'PartyName')[0];
    taraf.unvan = pn ? ilk(pn, 'Name') : [ilk(sup, 'FirstName'), ilk(sup, 'FamilyName')].join(' ').trim();
    const ad = sup.getElementsByTagNameNS('*', 'PostalAddress')[0];
    if (ad) { taraf.adres = [ilk(ad, 'StreetName'), ilk(ad, 'BuildingNumber')].filter(Boolean).join(' '); taraf.il = ilk(ad, 'CityName'); taraf.ilce = ilk(ad, 'CitySubdivisionName'); }
    const vd = sup.getElementsByTagNameNS('*', 'PartyTaxScheme')[0];
    if (vd) taraf.vergiDairesi = ilk(vd, 'Name');
    taraf.tel = ilk(sup, 'Telephone'); taraf.eposta = ilk(sup, 'ElectronicMail');
  }
  const belgeOranlari = [...new Set([...kok.children].filter(x => x.localName === 'TaxTotal')
    .flatMap(t => [...t.getElementsByTagNameNS('*', 'TaxSubtotal')]).filter(st => /^(0015|KDV)$/i.test(ilk(st, 'TaxTypeCode') || 'KDV'))
    .map(st => parseFloat(ilk(st, 'Percent'))).filter(p => !isNaN(p)))];
  const satirlar = [...kok.children].filter(x => x.localName === 'InvoiceLine').map(l => {
    const q = l.getElementsByTagNameNS('*', 'InvoicedQuantity')[0];
    const ac = [...l.children].find(x => x.localName === 'AllowanceCharge');
    let isk = 0;
    if (ac && ilk(ac, 'ChargeIndicator') === 'false') {
      const m = parseFloat(ilk(ac, 'MultiplierFactorNumeric')), taban = parseFloat(ilk(ac, 'BaseAmount')), tutar = parseFloat(ilk(ac, 'Amount'));
      isk = m ? H.yuv(m * 100) : (taban ? H.yuv(tutar * 100 / taban) : 0);
    }
    const vergi = l.getElementsByTagNameNS('*', 'TaxSubtotal')[0];
    const item = [...l.children].find(x => x.localName === 'Item'), price = [...l.children].find(x => x.localName === 'Price');
    const miktar = parseFloat(q ? q.textContent : '1') || 1;
    let fiyat = parseFloat(ilk(price, 'PriceAmount')) || 0;
    const satirTutar = parseFloat([...l.children].filter(x => x.localName === 'LineExtensionAmount').map(x => x.textContent)[0]);
    if (!isNaN(satirTutar) && Math.abs(H.kurus(miktar * fiyat * (1 - isk / 100)) - H.kurus(satirTutar)) > 1) { fiyat = satirTutar / miktar; isk = 0; }
    return { aciklama: ilk(item, 'Name') || 'Mal / hizmet', miktar, kod: ilk([...(item ? item.children : [])].find(x => /ItemIdentification$/.test(x.localName)), 'ID'),
      birim: BIRIM_AD[(q && q.getAttribute('unitCode')) || ''] || 'Adet', fiyat,
      isk, kdv: vergi && ilk(vergi, 'Percent') !== '' ? (parseFloat(ilk(vergi, 'Percent')) || 0) : (belgeOranlari.length === 1 ? belgeOranlari[0] : 0) };
  });
  const lmt = kok.getElementsByTagNameNS('*', 'LegalMonetaryTotal')[0];
  const tvt = [...kok.children].find(x => x.localName === 'WithholdingTaxTotal');
  const kurEl = [...kok.children].find(x => x.localName === 'PricingExchangeRate');
  const kur = kurEl ? parseFloat(ilk(kurEl, 'CalculationRate')) || 0 : 0;
  const tevkifat = tvt ? { tevkifatKod: ilk(tvt, 'TaxTypeCode'), tevkifatOran: parseFloat(ilk(tvt, 'Percent')) || 0 } : {};
  const dogrudan = ad => { const x = [...kok.children].find(c => c.localName === ad); return x ? x.textContent.trim() : ''; };
  const irsaliyeNolar = [...kok.children].filter(x => x.localName === 'DespatchDocumentReference').map(x => ilk(x, 'ID')).filter(Boolean);
  return { irsaliyeNolar, no: dogrudan('ID'), ettn: dogrudan('UUID'), tarih: dogrudan('IssueDate'), vade: ilk(kok, 'PaymentDueDate'), tip: dogrudan('InvoiceTypeCode'),
    profil: dogrudan('ProfileID'), para: dogrudan('DocumentCurrencyCode') || 'TRY', taraf, satirlar, tevkifat, kur, odenecek: lmt ? parseFloat(ilk(lmt, 'PayableAmount')) || 0 : 0 };
}

const GELEN_DURUM = { SUCCEED: 'Alındı', WAIT_APPLICATION_RESPONSE: 'Yanıt bekliyor', ACCEPTED: 'Kabul edildi', REJECTED: 'Reddedildi', KABUL: 'Kabul edildi', RED: 'Reddedildi',
  ACCEPT: 'Kabul edildi', REJECT: 'Reddedildi', 'ACCEPT - SUCCEED': 'Kabul edildi', 'REJECT - SUCCEED': 'Reddedildi', WAITING: 'Yanıt bekliyor' };
const gelenDurumAd = x => { const d = String(x.yanit || x.durum || ''); return GELEN_DURUM[d.toUpperCase()] || d; };
const gelenYanitaAcik = x => !x.yanit && !/^(ACCEPTED|REJECTED|KABUL|RED)$/i.test(x.durum || '');
async function eGelenIndir(k) {
  const istek = eIstek('belge', 'eFatura');
  Object.assign(istek, { ettn: k.ettn, belgeNo: k.no, bicim: 'UBL', yon: 'gelen' });
  const r = await eKopru(istek);
  if (!r.ok || !r.icerik) throw new Error(r.hata || 'fatura indirilemedi');
  return new TextDecoder().decode(Uint8Array.from(atob(r.icerik), ch => ch.charCodeAt(0)));
}
async function eGelenAktar(k) {
  const u = ublOku(await eGelenIndir(k));
  if (u.para !== 'TRY' && !(u.kur > 0)) throw new Error('Dövizli fatura (' + u.para + ') kursuz geldi — elle girin');
  let cari = DB.cariler.find(c => u.taraf.vkn && c.vkn === u.taraf.vkn);
  if (!cari) cari = await kayitYaz('cariler', { kod: yeniCariKodu(), ad: u.taraf.unvan || k.unvan || u.taraf.vkn, tur: 'tedarikci', vkn: u.taraf.vkn,
    vergiDairesi: u.taraf.vergiDairesi, adres: u.taraf.adres, il: u.taraf.il, ilce: u.taraf.ilce, tel: u.taraf.tel, eposta: u.taraf.eposta, acilis: 0 });
  for (const s of u.satirlar) {
    const x = DB.urunler.find(y => !y.arsiv && (kucuk(y.ad) === kucuk(s.aciklama) || (y.kod && y.kod === s.kod) || (y.barkod && y.barkod === s.kod)));
    if (x) s.urunId = x._id;
  }
  const b = { tur: 'gider', altTur: 'alis', no: u.no, tarih: u.tarih || bugun(), vade: u.vade || u.tarih || bugun(), cariId: cari._id, kategori: 'Mal Alışı',
    aciklama: 'Gelen e-Fatura ' + u.no, satirlar: u.satirlar, kdvDahil: false, tevkifatKod: u.tevkifat.tevkifatKod || '', tevkifatOran: u.tevkifat.tevkifatOran || 0,
    paraBirimi: u.para !== 'TRY' ? u.para : '', kur: u.para !== 'TRY' ? u.kur : 0, eGelen: { ettn: u.ettn || k.ettn, no: u.no, profil: u.profil, tip: u.tip } };
  const irs = [...new Set((DB.stokHareketleri || []).filter(h => !h.iptal && h.irsaliyeEttn && h.cariId === cari._id && (u.irsaliyeNolar || []).includes(h.irsaliyeNo)).map(h => h.irsaliyeEttn))];
  if (irs.length) { b.irsaliyeEttn = irs; b.irsaliyeNo = u.irsaliyeNolar; }
  const bt = H.belgeTutarK(b), fark = H.kurus(u.odenecek) - (bt.doviz || bt).toplam;
  if (Math.abs(fark) > 5) b.aciklama += ` (UYARI: faturanın ödenecek tutarı ${para(u.odenecek)}, hesaplanan ${paraK(H.belgeTutarK(b).toplam)} — tevkifat / ek vergi olabilir, kontrol edin)`;
  await kayitYaz('belgeler', b);
  return { b, fark };
}

EKRANLAR.gelen = {
  menu: 'edonusum',
  ciz(k) {
    const aktarilmis = ettn => DB.belgeler.find(b => b.eGelen && b.eGelen.ettn === ettn);
    const goruntule = async x => {
      const w = eBosPencere(); if (!w) return;
      try { await eGoruntule(await eGelenIndir(x), w); } catch (e) { w.close(); bildir(e.message, 'hata'); }
    };
    const islemler = x => {
      const var_ = aktarilmis(x.ettn);
      const d = [var_ ? el('button', { type: 'button', class: 'dugme', onclick: () => belgeForm(var_) }, 'Defterde ✓')
        : !izleyiciMi() ? el('button', { type: 'button', class: 'dugme ana', onclick: async e => {
          const b = e.currentTarget; b.disabled = true; b.textContent = 'Aktarılıyor…';
          try {
            const s = await eGelenAktar(x);
            bildir('Alış faturası deftere yazıldı: ' + s.b.no + (Math.abs(s.fark) > 5 ? ' — tutar farkı var, kontrol edin' : ''), Math.abs(s.fark) > 5 ? 'hata' : 'iyi');
            getir();
          } catch (h) { bildir(h.message, 'hata'); }
          finally { b.disabled = false; b.textContent = 'Alışa aktar'; }
        } }, 'Alışa aktar') : null];
      d.push(dugme('Görüntüle', () => goruntule(x)));
      if (!izleyiciMi() && /TICARI/.test(x.profil || '') && gelenYanitaAcik(x)) for (const [ad, kabul] of [['Kabul', true], ['Red', false]]) d.push(el('button', {
        type: 'button', class: 'dugme' + (kabul ? '' : ' tehlike'), onclick: async () => {
          let aciklama = '';
          if (kabul) { if (!(await onay(x.no + ' kabul edilsin mi? Yanıt geri alınamaz.', 'Kabul'))) return; }
          else {
            const neden = el('input', { type: 'text', placeholder: 'Red nedeni' });
            aciklama = await pencere('Faturayı Reddet', el('div', { class: 'form' }, el('p', null, x.no + ' reddedilecek. Yanıt geri alınamaz.'), alan('Neden', neden)),
              [{ ad: 'Vazgeç' }, { ad: 'Reddet', tur: 'tehlike ana', tik: () => { if (!neden.value.trim()) { bildir('Red nedeni yazın', 'hata'); return false; } return neden.value.trim(); } }]);
            if (!aciklama) return;
          }
          const i = eIstek(kabul ? 'kabul' : 'red', 'eFatura');
          Object.assign(i, { ettn: x.ettn, belgeNo: x.no, aciklama, karsiPk: '', aliciVkn: x.gonderenVkn || '' });
          try {
            const g = await eKopru(i);
            if (!g.ok) throw new Error(g.hata || 'Yanıt gönderilemedi');
            bildir(kabul ? 'Kabul edildi' : 'Reddedildi', 'iyi'); getir();
          } catch (e) { bildir(e.message, 'hata'); }
        } }, ad));
      return el('span', { class: 'dugmeler' }, d);
    };
    const getir = edGelenEkrani(k, { baslik: 'Gelen e-Faturalar', sekme: 'gelen', istek: () => eIstek('gelen', 'eFatura'),
      tabloCiz: liste => {
        const kolonlar = [
          { ad: 'Tarih', al: x => x.tarih, tur: 'tarih' }, { ad: 'Fatura no', al: x => x.no },
          { ad: 'Gönderen', al: x => x.unvan || x.gonderenVkn, sinif: 'uzun', mobil: 'mobil-kimlik' },
          { ad: 'Tutar', al: x => +x.tutar || '', tur: 'para', toplam: true },
          { ad: 'Senaryo', al: x => /TICARI/.test(x.profil || '') ? 'Ticari' : 'Temel' },
          { ad: 'Durum', al: x => gelenDurumAd(x) },
          { ad: 'İşlem', al: () => '', ciz: islemler, mobil: 'mobil-islemler', siralama: false },
        ];
        const t = tablo({ kolonlar, satirlar: liste, satirTik: goruntule, bos: 'Bu tarih aralığında gelen e-Fatura yok.' });
        t.classList.add('calisma-liste', 'ed-liste');
        return [el('p', { class: 'liste-not' }, liste.filter(x => aktarilmis(x.ettn)).length + ' fatura defterde'), t];
      } });
  }
};
