'use strict';

const EB_SERVIS_EMM = {
  digitalplanet: { TEST: 'https://netreceiptintegrationtest.eveelektronik.com.tr/IntegrationService.asmx', PROD: 'https://netreceiptintegration.digitalplanet.com.tr/IntegrationService.asmx' },
  edmbilisim: { TEST: 'https://test.edmbilisim.com.tr/EFaturaEDM21ea/EMmEDM.svc', PROD: 'https://portal2.edmbilisim.com.tr/EFaturaEDM/EMmEDM.svc' },
  izibiz: { TEST: 'https://efaturatest.izibiz.com.tr/CreditNoteWS/CreditNote', PROD: 'https://emustahsilws.izibiz.com.tr/CreditNoteWS/CreditNote' },
  superentegrator: { TEST: 'https://eproducersreceiptrestapitest.superentegrator.com', PROD: 'https://eproducersreceiptrestapi.superentegrator.com' },
  datasoft: { TEST: 'https://apitest.datasoft.net.tr/emm', PROD: 'https://api.datasoft.net.tr/emm' },
};
const EMM_SMS_ZORUNLU = '2027-06-30';
const MM_KESINTI_AD = { stopaj: 'GV stopajı', bagkur: 'Bağ-Kur kesintisi', borsa: 'Borsa tescil' };

function eMmXml(b, eb) {
  const sat = eSatici(), c = bul('cariler', b.cariId) || {}, t = H.belgeTutarK(b), ks = t.kesintiler || {};
  const tarih = b.tarih || bugun(), saat = new Date().toTimeString().slice(0, 8);
  const tc = String(c.vkn || '').replace(/\D/g, '');
  const satirlar = (b.satirlar || []).filter(s => s.aciklama || s.fiyat);
  const oranOf = k => +((b.kesinti || {})[k]) || 0;
  const satirXml = satirlar.map((s, i) => {
    const st = H.satirTutar(Object.assign({}, s, { kdv: 0 })), pay = t.net ? st.net / t.net : 0;
    const sStopaj = Math.round((ks.stopaj || 0) * pay), sBagkur = Math.round((ks.bagkur || 0) * pay);
    const alt = (ad, kod, tutar, sira, oran) => tutar > 0 ? `<cac:TaxSubtotal><cbc:TaxableAmount currencyID="TRY">${paraX(st.net)}</cbc:TaxableAmount><cbc:TaxAmount currencyID="TRY">${paraX(tutar)}</cbc:TaxAmount><cbc:CalculationSequenceNumeric>${sira}</cbc:CalculationSequenceNumeric><cbc:Percent>${oranX(oran)}</cbc:Percent><cac:TaxCategory><cac:TaxScheme><cbc:Name>${ad}</cbc:Name><cbc:TaxTypeCode>${kod}</cbc:TaxTypeCode></cac:TaxScheme></cac:TaxCategory></cac:TaxSubtotal>` : '';
    const vergi = sStopaj + sBagkur;
    return `
  <cac:CreditNoteLine>
    <cbc:ID>${i + 1}</cbc:ID>
    <cbc:CreditedQuantity unitCode="${birimKod(s.birim)}">${(+s.miktar || 0).toFixed(4).replace(/\.?0+$/, '') || '0'}</cbc:CreditedQuantity>
    <cbc:LineExtensionAmount currencyID="TRY">${paraX(st.net)}</cbc:LineExtensionAmount>${vergi ? `
    <cac:TaxTotal><cbc:TaxAmount currencyID="TRY">${paraX(vergi)}</cbc:TaxAmount>${alt('GV. STOPAJI', '0003', sStopaj, 1, oranOf('stopaj'))}${alt('BAĞKUR PRİM KESİNTİSİ', '9040', sBagkur, 2, oranOf('bagkur'))}</cac:TaxTotal>` : ''}
    <cac:Item><cbc:Name>${xmlK(s.aciklama || 'Ürün')}</cbc:Name></cac:Item>
    <cac:Price><cbc:PriceAmount currencyID="TRY">${fiyatX(s.fiyat)}</cbc:PriceAmount></cac:Price>
  </cac:CreditNoteLine>`;
  }).join('');
  let sira = 0;
  const vergi = (ad, kod, k) => (ks[k] || 0) > 0 ? `
    <cac:TaxSubtotal><cbc:TaxableAmount currencyID="TRY">${paraX(t.net)}</cbc:TaxableAmount><cbc:TaxAmount currencyID="TRY">${paraX(ks[k])}</cbc:TaxAmount>
      <cbc:CalculationSequenceNumeric>${++sira}</cbc:CalculationSequenceNumeric><cbc:Percent>${oranX(oranOf(k))}</cbc:Percent>
      <cac:TaxCategory><cac:TaxScheme><cbc:Name>${ad}</cbc:Name><cbc:TaxTypeCode>${kod}</cbc:TaxTypeCode></cac:TaxScheme></cac:TaxCategory></cac:TaxSubtotal>` : '';
  const sVkn = String(sat.vkn).replace(/\D/g, '');
  const imza = `<cac:Signature><cbc:ID schemeID="VKN_TCKN">${xmlK(sVkn)}</cbc:ID><cac:SignatoryParty><cac:PartyIdentification><cbc:ID schemeID="${sVkn.length === 11 ? 'TCKN' : 'VKN'}">${xmlK(sVkn)}</cbc:ID></cac:PartyIdentification>
      <cac:PostalAddress><cbc:CitySubdivisionName>${xmlK(ublYer(sat.ilce))}</cbc:CitySubdivisionName><cbc:CityName>${xmlK(ublYer(sat.il))}</cbc:CityName><cac:Country><cbc:Name>Türkiye</cbc:Name></cac:Country></cac:PostalAddress></cac:SignatoryParty>
      <cac:DigitalSignatureAttachment><cac:ExternalReference><cbc:URI>#Signature</cbc:URI></cac:ExternalReference></cac:DigitalSignatureAttachment></cac:Signature>`;
  const kimlik = [c.babaAdi ? 'Baba adı: ' + c.babaAdi : '', c.adres ? 'Adres: ' + c.adres : ''].filter(Boolean).join(' · ');
  return `<?xml version="1.0" encoding="UTF-8"?>
<CreditNote xmlns="urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2" xmlns:ext="urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2">
  ${UBL_EXT}
  <cbc:UBLVersionID>2.1</cbc:UBLVersionID>
  <cbc:CustomizationID>TR1.2.1</cbc:CustomizationID>
  <cbc:ProfileID>EARSIVBELGE</cbc:ProfileID>
  <cbc:ID>${xmlK(eb.no)}</cbc:ID>
  <cbc:CopyIndicator>false</cbc:CopyIndicator>
  <cbc:UUID>${eb.ettn}</cbc:UUID>
  <cbc:IssueDate>${tarih}</cbc:IssueDate>
  <cbc:IssueTime>${saat}</cbc:IssueTime>
  <cbc:CreditNoteTypeCode>MUSTAHSILMAKBUZ</cbc:CreditNoteTypeCode>
  <cbc:Note>${xmlK(kimlik || ((satirlar[0] || {}).aciklama || 'Ürün') + ' BEDELİ')}</cbc:Note>
  <cbc:Note>${xmlK(tutarYazi(t.toplam / 100))}</cbc:Note>${b.aciklama ? `
  <cbc:Note>${xmlK(b.aciklama)}</cbc:Note>` : ''}
  <cbc:DocumentCurrencyCode>TRY</cbc:DocumentCurrencyCode>
  <cbc:LineCountNumeric>${satirlar.length}</cbc:LineCountNumeric>
  ${imza}
  ${ublTaraf(emmSmsTamam(b.sms) ? Object.assign({}, sat, { digerIletisim: { kanal: 'SMS_PROVIDER', ad: b.sms.saglayiciAd, deger: b.sms.saglayiciVkn } }) : sat, 'AccountingSupplierParty')}
  ${ublTaraf(Object.assign({ unvan: c.ad || '', vkn: tc, adres: c.adres, il: c.il, ilce: c.ilce, postaKodu: c.postaKodu, tel: c.tel, eposta: c.eposta },
    emmSmsTamam(b.sms) ? { tel: emmSmsXmlTel(b.sms.tel), iletisimId: b.sms.kod, iletisimAd: 'SMS' } : {}), 'AccountingCustomerParty')}
  <cac:Delivery><cbc:ActualDeliveryDate>${tarih}</cbc:ActualDeliveryDate></cac:Delivery>
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="TRY">${paraX(t.kesinti || 0)}</cbc:TaxAmount>${vergi('GV STOPAJI', '0003', 'stopaj')}${vergi('BAĞKUR PRİM KESİNTİSİ', '9040', 'bagkur')}${vergi('BORSA TESCİL', '9077', 'borsa')}
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="TRY">${paraX(t.net)}</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="TRY">${paraX(t.toplam)}</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="TRY">${paraX(t.net)}</cbc:TaxInclusiveAmount>
    <cbc:AllowanceTotalAmount currencyID="TRY">0.00</cbc:AllowanceTotalAmount>
    <cbc:PayableAmount currencyID="TRY">${paraX(t.toplam)}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>${satirXml}
</CreditNote>`;
}

function eMmEksikler(b) {
  const a = DB.ayar, c = bul('cariler', b.cariId) || {}, e = [];
  if (!eAyar().entegrator) e.push('Ayarlar → e-Dönüşüm: entegratör seçilmemiş');
  if (!EB_SERVIS_EMM[eAyar().entegrator]) e.push('Seçili entegratörün e-Müstahsil servisi tanımlı değil');
  if (!a.firmaAdi || !a.vergiDairesi || !a.adres || !a.il || !a.ilce) e.push('Ayarlar → Firma: unvan, vergi dairesi, adres, il ve ilçe');
  if (!b.cariId) e.push('Müstahsil (çiftçi) seçilmemiş');
  if (String(c.vkn || '').replace(/\D/g, '').length !== 11) e.push('Müstahsilin 11 haneli TC kimlik numarası (cari kartında Vergi no / TC)');
  if (b.cariId && !c.il) e.push('Müstahsilin ili (cari kartında)');
  if (!(b.satirlar || []).length) e.push('Makbuzda satır yok');
  if ((b.satirlar || []).some(s => +s.kdv)) e.push('Müstahsil makbuzunda KDV olmaz — satırlarda KDV %0 olmalı');
  return e;
}

async function eMmPencere(b) {
  const eks = eMmEksikler(b);
  const sg = emmSmsSaglayici(), cc = bul('cariler', b.cariId) || {};
  const smsTel = el('input', { type: 'tel', value: (b.sms && b.sms.tel) || cc.tel || '', placeholder: '05xx xxx xx xx' });
  const smsKod = el('input', { type: 'text', inputmode: 'numeric', maxlength: 8, value: (b.sms && b.sms.kod) || '', placeholder: 'Müstahsile giden kod' });
  const smsMetin = el('textarea', { rows: 3, readonly: true, 'data-enter-yok': '1' });
  const smsTeyit = el('input', { type: 'checkbox', checked: emmSmsTamam(b.sms) });
  const metinYaz = () => { const t = H.belgeTutarK(b); smsMetin.value = (DB.ayar.firmaAdi || '') + ' müstahsil makbuzu ' + tarihG(b.tarih) + ' tutar ' + paraK(t.toplam) + ' TL. Onay kodunuz: ' + (smsKod.value || '……'); };
  smsKod.addEventListener('input', metinYaz); metinYaz();
  const gerekli = emmSmsGerekli(b);
  const smsAlan = el('fieldset', null, el('legend', null, '📱 SMS doğrulaması' + (gerekli ? ' (ZORUNLU)' : ' (30.06.2027\'ye kadar isteğe bağlı)')),
    !sg.ad || sg.vkn.length !== 10 ? el('p', { class: 'uyari-kutu' }, 'SMS sağlayıcınızın adı ve VKN\'si girilmemiş (Ayarlar → e-Dönüşüm → e-Müstahsil SMS doğrulaması).') : null,
    el('div', { class: 'satir2' }, alan('Müstahsilin cep telefonu', smsTel), alan('Doğrulama kodu', el('span', { class: 'satir2' }, smsKod, dugme('Kod üret', () => { smsKod.value = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000)); metinYaz(); })))),
    alan('SMS metni (sağlayıcınızın panelinden / uygulamasından müstahsilin telefonuna gönderin)', smsMetin),
    el('label', { class: 'onay-kutu' }, smsTeyit, ' Kod müstahsilin telefonuna SMS ile gitti ve müstahsil kodu teyit etti'));

  const T = H.belgeTutarK(b), c = bul('cariler', b.cariId) || {};
  const ortam = eAyar().ortam === 'PROD' ? 'CANLI' : 'DENEME (TEST)';
  await pencere('e-Müstahsil Makbuzu Gönder', el('div', { class: 'form' },
    el('p', null, el('b', null, c.ad || '—'), ' · TC ' + (c.vkn || '—') + ' · ' + (b.no || 'kaydedilmemiş') + ' · ' + tarihG(b.tarih || bugun())),
    el('p', null, 'Brüt ' + paraK(T.net) + ' ₺ − kesinti ' + paraK(T.kesinti || 0) + ' ₺ = müstahsile ödenecek ', el('b', null, paraK(T.toplam) + ' ₺')),
    eks.length ? el('div', { class: 'hata-kutu' }, el('b', null, 'Eksik bilgi:'), el('ul', null, eks.map(x => el('li', null, x)))) : null,
    smsAlan,
    el('p', { class: 'aciklama' }, ortam + ' ortamı — entegratör: ' + (EB_ENT_AD[eAyar().entegrator] || '—') + '. Gönderimden önce GİB kural denetimi çalışır.')),
  [{ ad: 'Vazgeç' }, { ad: '📤 Gönder', tur: 'ana', tik: async () => {
    if (eks.length) throw new Error('Önce eksik bilgileri tamamlayın: ' + eks[0]);
    const tel = emmSmsTel(smsTel.value), kod = smsKod.value.replace(/\D/g, '');
    if (kod || smsTeyit.checked || gerekli) {
      if (!/^5\d{9}$/.test(tel)) throw new Error('SMS doğrulaması: müstahsilin cep telefonu 05xx ile başlayan 11 hane olmalı');
      if (kod.length < 4) throw new Error('SMS doğrulaması: kodu yazın ("Kod üret")');
      if (!smsTeyit.checked) throw new Error('SMS doğrulaması: kodun müstahsile gittiğini ve teyit edildiğini işaretleyin');
      if (!sg.ad || sg.vkn.length !== 10) throw new Error('SMS sağlayıcısının adı ve 10 haneli VKN\'si gerekli (Ayarlar → e-Dönüşüm)');
      b.sms = { tel, kod, saglayiciAd: sg.ad, saglayiciVkn: sg.vkn, zaman: new Date().toISOString(), no: b.no, tarih: b.tarih, tutar: H.belgeTutarK(b).toplam / 100 };
    } else delete b.sms;
    await eTestParolaHazirla();
    const eb = { tur: 'eMustahsil', no: eSiradakiNo('eMustahsil', b.tarih.slice(0, 4)), ettn: ublUuid() };
    const xml = eMmXml(b, eb);
    const den = await eGibDenetle([{ no: eb.no, xml }]);
    const hatalar = den && den[0] ? den[0].hatalar : [];
    if (b.sms) for (let i = 0; i < hatalar.length; i++) if (/kod listesine bak/.test(hatalar[i]) && hatalar[i].includes(b.sms.saglayiciAd)) hatalar[i] += ' — GİB kılavuzu (V1.1) ile kural dosyası arasındaki bilinen çelişki: SMS sağlayıcı satırı. Digital Planet kabul ediyor; EDM / Süper reddedebilir.';
    if (hatalar.length && (await pencere('GİB Kural Denetimi', el('ul', { class: 'gib-hata' }, hatalar.slice(0, 20).map(x => el('li', null, x))), [{ ad: 'Yine de gönder' }, { ad: 'Vazgeç', tur: 'ana', tik: () => 'v' }])) !== 'Yine de gönder') return false;
    const istek = eIstek('gonder', 'eMustahsil');
    Object.assign(istek, { belgeNo: eb.no, ettn: eb.ettn, aliciVkn: String(c.vkn || '').replace(/\D/g, ''), aliciEposta: c.eposta || '', tutar: String(T.toplam / 100), xml });
    const r = await eKopru(istek);
    if (!r.ok) {
      const h = r.hata || 'bilinmeyen hata';
      throw new Error('Entegratör kabul etmedi: ' + h + (/daha önce|mükerrer|duplicate|kullanılmış/i.test(h) ? ' — numara entegratörde kullanılmış; Ayarlar → e-Dönüşüm → e-Müstahsil son sıra no\'yu yükseltin.' : ''));
    }
    b.eBelge = { tur: 'eMustahsil', no: r.no || eb.no, ettn: r.ettn || eb.ettn, entegrator: istek.entegrator, ortam: istek.ortam, tarih: new Date().toISOString(),
      durum: EB_TASLAKLI.includes(istek.entegrator) ? 'Taslak' : 'Gönderildi', mesaj: r.mesaj || '' };
    await kayitYaz('belgeler', b);
    bildir('e-Müstahsil makbuzu gönderildi: ' + b.eBelge.no, 'iyi'); ciz();
  } }], { genis: true });
}
function eMmDugmeleri(b, yeni) {
  if (yeni) return [];
  const eb = b.eBelge;
  const ic = f => async () => { try { await f(b); ciz(); } catch (e) { bildir(e.message, 'hata'); } return false; };
  if (!eb || !eb.ettn) return [{ ad: '📤 e-Müstahsil Gönder', tik: async () => { setTimeout(() => eMmPencere(b), 50); return true; } }];
  const d = [{ ad: '📄 Görüntü', tik: () => { eMmGoruntu(b); return false; } }, { ad: 'Durum', tik: ic(eDurumSor) }];
  if (eb.durum === 'Taslak') d.push({ ad: 'Taslağı Onayla', tik: ic(eTaslakOnayla) });
  return d;
}
function makbuzHtml(b) {
  const a = DB.ayar, c = bul('cariler', b.cariId) || {}, t = H.belgeTutarK(b), ks = t.kesintiler || {}, o = b.kesinti || {};
  const sat = (b.satirlar || []).map((s, i) => `<tr><td>${i + 1}</td><td>${xmlK(s.aciklama)}</td><td class="s">${(+s.miktar || 0).toLocaleString('tr-TR')} ${xmlK(s.birim || '')}</td><td class="s">${para(+s.fiyat || 0)}</td><td class="s">${paraK(H.satirTutar(Object.assign({}, s, { kdv: 0 })).net)}</td></tr>`).join('');
  const kes = H.MM_KESINTI.filter(([k]) => ks[k]).map(([k, ad]) => `<tr><td>${ad} (%${xmlK(String(o[k]).replace('.', ','))})</td><td class="s">−${paraK(ks[k])}</td></tr>`).join('');
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Müstahsil Makbuzu ${xmlK((b.eBelge && b.eBelge.no) || b.no)}</title>
<style>body{font:12px/1.45 "Segoe UI",Arial,sans-serif;margin:24px;color:#111}h1{font-size:18px;margin:0 0 6px;color:${faturaRenk()}}.ust{display:flex;justify-content:space-between;border-bottom:2px solid ${faturaRenk()};padding-bottom:10px}
table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border-bottom:1px solid #ddd;padding:5px 6px;text-align:left}th{background:#f1f4f2}.s{text-align:right}.top{width:360px;margin-left:auto}.genel td{font-weight:700;font-size:14px;border-top:2px solid #111}
.kutu{border:1px solid #bbb;border-radius:6px;padding:8px 10px;margin-top:12px}.imza{display:flex;justify-content:space-around;margin-top:48px}@media print{body{margin:10mm}}</style></head><body>
<div class="ust"><div><h1>${xmlK(a.firmaAdi || '')}</h1>${xmlK(a.adres || '')}<br>${xmlK(a.vergiDairesi || '')} V.D. · VKN ${xmlK(a.vkn || '')}</div>
<div style="text-align:right"><h1>MÜSTAHSİL MAKBUZU</h1>No: <b>${xmlK((b.eBelge && b.eBelge.no) || b.no)}</b><br>Tarih: ${tarihG(b.tarih)}</div></div>
<div class="kutu"><small>MÜSTAHSİL</small><br><b>${xmlK(c.ad || '')}</b> · TC ${xmlK(c.vkn || '')}<br>${xmlK([c.adres, c.ilce, c.il].filter(Boolean).join(', '))}</div>
<table><thead><tr><th>#</th><th>Ürün</th><th class="s">Miktar</th><th class="s">Birim fiyat</th><th class="s">Tutar</th></tr></thead><tbody>${sat}</tbody></table>
<table class="top"><tr><td>Brüt tutar</td><td class="s">${paraK(t.net)}</td></tr>${kes}<tr class="genel"><td>Müstahsile ödenecek</td><td class="s">${paraK(t.toplam)} ₺</td></tr></table>
<p>${xmlK(tutarYazi(t.toplam / 100))}</p>
<div class="imza"><div>Teslim eden (müstahsil)<br><br>…………………</div><div>Teslim alan<br><br>…………………</div></div>
<script>window.onload=()=>setTimeout(()=>print(),200)</script></body></html>`;
}
EKRANLAR.mustahsil = { menu: 'alislar', ciz: k => belgeListesi(k, 'mustahsil') };

function emmSmsTel(t) { return String(t || '').replace(/\D/g, '').replace(/^90(?=5\d{9}$)/, '').replace(/^0(?=5\d{9}$)/, ''); }
function emmSmsXmlTel(t) { const n = emmSmsTel(t); return /^[1-9]\d{9}$/.test(n) ? '0' + n : n; }
function emmSmsSaglayici() { const x = DB.ayar.smsSaglayici || {}; return { ad: String(x.ad || '').trim(), vkn: String(x.vkn || '').replace(/\D/g, '') }; }
function emmSmsGerekli(b) { return !!b && String(b.tarih || '') >= EMM_SMS_ZORUNLU; }
function emmSmsTamam(x) { return !!(x && x.kod && x.tel && x.saglayiciAd && x.saglayiciVkn); }
function emmSmsBolumu() {
  const sg = emmSmsSaglayici();
  const ad = el('input', { type: 'text', value: sg.ad, placeholder: 'Örn. sağlayıcı firma unvanı' }), vkn = el('input', { type: 'text', inputmode: 'numeric', maxlength: 10, value: sg.vkn });
  return el('div', { class: 'bolum form' }, el('div', { class: 'bolum-ust' }, el('h2', null, 'e-Müstahsil SMS doğrulaması'),
    dugme('Kaydet', async () => { try { const v = vkn.value.replace(/\D/g, ''); if (v && v.length !== 10) throw new Error('VKN 10 hane olmalı'); await ayarYaz({ smsSaglayici: { ad: ad.value.trim(), vkn: v } }); bildir('SMS sağlayıcı bilgisi kaydedildi', 'iyi'); } catch (e) { bildir(e.message, 'hata'); } }, 'ana')),
    el('p', { class: 'aciklama' }, '30.06.2027 ve sonrası e-Müstahsil makbuzlarında müstahsile SMS ile tek kullanımlık kod gönderilmesi zorunludur. Kodu ve SMS metnini program üretir; SMS\'i anlaştığınız yetkili sağlayıcı iletir. Sağlayıcının adı ve VKN\'si makbuza yazılır.'),
    el('div', { class: 'satir2' }, alan('SMS sağlayıcısının adı / unvanı', ad), alan('SMS sağlayıcısının VKN\'si', vkn)));
}
async function eMmGoruntu(b) {
  const w = eBosPencere(); if (!w) return;
  const eb = b.eBelge || {};
  try {
    const istek = eIstek('belge', 'eMustahsil', eb.entegrator); Object.assign(istek, { ettn: eb.ettn, belgeNo: eb.no, bicim: 'PDF' });
    const r = await eKopru(istek);
    if (r.ok && r.icerik && /pdf/i.test(r.bicim || '')) { w.location.href = URL.createObjectURL(new Blob([Uint8Array.from(atob(r.icerik), ch => ch.charCodeAt(0))], { type: 'application/pdf' })); return; }
  } catch (e) { /* makbuz çıktısına düşülür */ }
  w.document.open(); w.document.write(makbuzHtml(b).replace(/<script>window\.onload[\s\S]*?<\/script>/, '') .replace('</body>', '<p style="color:#666;font-size:11px">Programın makbuz görünümü — resmî belge entegratör portalındadır (ETTN ' + xmlK(eb.ettn || '') + ').</p></body>')); w.document.close();
}
