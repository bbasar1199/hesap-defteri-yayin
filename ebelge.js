'use strict';

const EB_ENTEGRATOR = [['edmbilisim', 'EDM Bilişim'], ['digitalplanet', 'Digital Planet'], ['izibiz', 'İzibiz'],
  ['superentegrator', 'Süper Entegratör'], ['datasoft', 'Datasoft']];
const EB_ENT_AD = Object.fromEntries(EB_ENTEGRATOR);
const EB_SERVIS = {
  digitalplanet: { eFatura: { TEST: 'https://integrationtest.eveelektronik.com.tr/IntegrationService.asmx', PROD: 'https://integration.digitalplanet.com.tr/IntegrationService.asmx' } },
  edmbilisim: { eFatura: { TEST: 'https://test.edmbilisim.com.tr/EFaturaEDM21ea/EFaturaEDM.svc', PROD: 'https://portal2.edmbilisim.com.tr/EFaturaEDM/EFaturaEDM.svc' } },
  izibiz: { kimlik: { TEST: 'https://efaturatest.izibiz.com.tr/AuthenticationWS', PROD: 'https://authenticationws.izibiz.com.tr/AuthenticationWS' },
    eFatura: { TEST: 'https://efaturatest.izibiz.com.tr/EInvoiceWS', PROD: 'https://efaturaws.izibiz.com.tr/EFaturaOIB' } },
  superentegrator: { kimlik: { TEST: 'https://authrestapitest.superentegrator.com', PROD: 'https://authrestapi.superentegrator.com' },
    eFatura: { TEST: 'https://einvoicerestapitest.superentegrator.com', PROD: 'https://einvoicerestapi.superentegrator.com' } },
  datasoft: { eFatura: { TEST: 'https://apitest.datasoft.net.tr/einvoice', PROD: 'https://api.datasoft.net.tr/einvoice' } },
};
const EB_TEST_HESAP = {
  digitalplanet: { firmaKodu: '', kullaniciAdi: '', parola: '', vkn: '', postaKutusu: '' },
  superentegrator: { firmaKodu: '', kullaniciAdi: '', parola: '', vkn: '', postaKutusu: '' },
  izibiz: { firmaKodu: '', kullaniciAdi: '', parola: '', vkn: '', postaKutusu: '' },
  edmbilisim: { firmaKodu: '', kullaniciAdi: '', parola: '', vkn: '', postaKutusu: '' },
  datasoft: { firmaKodu: '', kullaniciAdi: 'test01@datasoft.com.tr', parola: '', vkn: '1234567801', postaKutusu: 'urn:mail:defaultgb-datasoft-2-6-2-c-1@mersel.io' },
};
const EB_HESAP_ALAN = ['firmaKodu', 'kullaniciAdi', 'vkn', 'postaKutusu', 'eslemeKodu', 'sablonKodu'];
const EB_TASLAKLI = ['superentegrator', 'datasoft'];   // e-Faturayı taslak olarak alır, ayrıca onay ister
const EB_IPTAL_EDER = ['superentegrator', 'datasoft', 'digitalplanet'];   // e-Arşiv iptali olan entegratörler

const eAyar = () => DB.ayar.edonusum || {};
function eHesap(ent, ortam) {
  const A = eAyar(), e = ent || A.entegrator || '', o = (ortam || A.ortam) === 'PROD' ? 'PROD' : 'TEST';
  const h = ((A.hesaplar || {})[e] || {})[o] || {};
  const t = o === 'TEST' ? (EB_TEST_HESAP[e] || {}) : {};
  const r = {};
  for (const k of EB_HESAP_ALAN) r[k] = String(h[k] || t[k] || '').trim();
  return r;
}
const eServisUrl = (ent, ortam) => ((EB_SERVIS[ent] || {}).eFatura || {})[ortam] || '';
const eKimlikUrl = (ent, ortam) => ((EB_SERVIS[ent] || {}).kimlik || {})[ortam] || '';
const EB_SERI = [['eFatura', 'e-Fatura', 'EFT'], ['eArsiv', 'e-Arşiv', 'EAR'], ['eSevk', 'e-İrsaliye', 'IRS'], ['eMustahsil', 'e-Müstahsil', 'EMM'], ['eSmm', 'e-SMM', 'ESM']];
const eSeriVarsayilan = tur => (EB_SERI.find(x => x[0] === tur) || EB_SERI[0])[2];
function eSeriAyar(ent, ortam, ayar) {
  const A = ayar || eAyar(), e = ent === undefined ? A.entegrator : ent, o = (ortam || A.ortam) === 'PROD' ? 'PROD' : 'TEST';
  const x = e ? (A.seriler || {})[e + '_' + o] : null;
  return x || { seri: A.seri || {}, baslangic: A.baslangic || {} };
}
const eSeriDuz = (s, tur) => String(s || eSeriVarsayilan(tur)).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3).padEnd(3, 'X');
const eSeriKod = tur => eSeriDuz((eSeriAyar().seri || {})[tur], tur);

const xmlK = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
function ublUuid() {
  return (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); })).toUpperCase();
}
const paraX = k => (Math.round(k) / 100).toFixed(2);           // kuruş → "123.45"
const fiyatX = n => (Number(n) || 0).toFixed(4);
const oranX = n => (Number(n) || 0).toFixed(2).replace(/\.?0+$/, '') || '0';   // GİB "90" ister, "90.00" reddeder
const ublYer = x => String(x || '').trim() || 'Belirtilmemiş';   // il / ilçe zorunlu
const UBL_EXT = '<ext:UBLExtensions><ext:UBLExtension><ext:ExtensionContent></ext:ExtensionContent></ext:UBLExtension></ext:UBLExtensions>';
const BIRIM_KOD = { adet: 'C62', kg: 'KGM', ton: 'TNE', lt: 'LTR', litre: 'LTR', metre: 'MTR', m: 'MTR', 'm²': 'MTK', m2: 'MTK', 'm³': 'MTQ', m3: 'MTQ',
  paket: 'PA', koli: 'BX', kutu: 'BX', saat: 'HUR', 'gün': 'DAY', ay: 'MON', 'yıl': 'ANN', gram: 'GRM', gr: 'GRM' };
const birimKod = b => BIRIM_KOD[kucuk(b).trim()] || 'C62';
function adSoyadAyir(tam) {
  const p = String(tam || '').trim().split(/\s+/).filter(Boolean);
  if (p.length < 2) return { ad: p[0] || '', soyad: '' };
  const n = p.length >= 4 ? 2 : 1;
  return { ad: p.slice(0, -n).join(' '), soyad: p.slice(-n).join(' ') };
}
function ublAdres(t) {   // UBL-TR sırası: Room · StreetName · BuildingNumber · CitySubdivisionName · CityName · PostalZone · Country
  return [t.adres ? `<cbc:StreetName>${xmlK(t.adres)}</cbc:StreetName>` : '',
    `<cbc:CitySubdivisionName>${xmlK(ublYer(t.ilce))}</cbc:CitySubdivisionName>`, `<cbc:CityName>${xmlK(ublYer(t.il))}</cbc:CityName>`,
    t.postaKodu ? `<cbc:PostalZone>${xmlK(t.postaKodu)}</cbc:PostalZone>` : '',
    `<cac:Country><cbc:Name>${xmlK(t.ulke || 'Türkiye')}</cbc:Name></cac:Country>`].join('');
}
function ublTaraf(t, rol) {
  const vkn = String(t.vkn || '').replace(/\D/g, ''), sema = vkn.length === 11 ? 'TCKN' : 'VKN';
  const kisi = adSoyadAyir(t.unvan);
  const smsBas = (t.iletisimId ? `<cbc:ID>${xmlK(t.iletisimId)}</cbc:ID>` : '') + (t.iletisimAd ? `<cbc:Name>${xmlK(t.iletisimAd)}</cbc:Name>` : '');
  const smsSon = t.digerIletisim ? `<cac:OtherCommunication><cbc:ChannelCode name="${xmlK(t.digerIletisim.kanal)}">${xmlK(t.digerIletisim.ad)}</cbc:ChannelCode><cbc:Value>${xmlK(t.digerIletisim.deger)}</cbc:Value></cac:OtherCommunication>` : '';
  const iletisim = (t.tel || t.eposta || smsBas || smsSon) ? `<cac:Contact>${smsBas}${t.tel ? `<cbc:Telephone>${xmlK(t.tel)}</cbc:Telephone>` : ''}${t.eposta ? `<cbc:ElectronicMail>${xmlK(t.eposta)}</cbc:ElectronicMail>` : ''}${smsSon}</cac:Contact>` : '';
  return `<cac:${rol}><cac:Party>
    ${t.web ? `<cbc:WebsiteURI>${xmlK(t.web)}</cbc:WebsiteURI>` : ''}${t.alias ? `<cbc:EndpointID schemeID="GB">${xmlK(t.alias)}</cbc:EndpointID>` : ''}
    <cac:PartyIdentification><cbc:ID schemeID="${sema}">${xmlK(vkn)}</cbc:ID></cac:PartyIdentification>
    ${t.mersis ? `<cac:PartyIdentification><cbc:ID schemeID="MERSISNO">${xmlK(t.mersis)}</cbc:ID></cac:PartyIdentification>` : ''}
    ${t.sicil ? `<cac:PartyIdentification><cbc:ID schemeID="TICARETSICILNO">${xmlK(t.sicil)}</cbc:ID></cac:PartyIdentification>` : ''}
    <cac:PartyName><cbc:Name>${xmlK(t.unvan)}</cbc:Name></cac:PartyName>
    <cac:PostalAddress>${ublAdres(t)}</cac:PostalAddress>
    ${t.vergiDairesi ? `<cac:PartyTaxScheme><cac:TaxScheme><cbc:Name>${xmlK(t.vergiDairesi)}</cbc:Name></cac:TaxScheme></cac:PartyTaxScheme>` : ''}
    ${iletisim}
    ${sema === 'TCKN' ? `<cac:Person><cbc:FirstName>${xmlK(kisi.ad)}</cbc:FirstName><cbc:FamilyName>${xmlK(kisi.soyad || '-')}</cbc:FamilyName></cac:Person>` : ''}
  </cac:Party></cac:${rol}>`;
}
function eSatici() {
  const a = DB.ayar, h = eHesap();
  return { unvan: a.firmaAdi || '', vkn: (eAyar().ortam === 'PROD' ? a.vkn : (h.vkn || a.vkn)) || '', vergiDairesi: a.vergiDairesi, adres: a.adres,
    il: a.il, ilce: a.ilce, postaKodu: a.postaKodu, tel: a.tel, eposta: a.eposta, web: a.web, mersis: a.mersis, sicil: a.sicil, alias: h.postaKutusu };
}
const NIHAI_TCKN = '11111111111';
function eAlici(b, eb) {
  const c = bul('cariler', b.cariId) || {};
  let vkn = String(c.vkn || '').replace(/\D/g, '');
  if (!vkn && eb.tur === 'eArsiv') vkn = NIHAI_TCKN;
  return { unvan: c.ad || 'Nihai Tüketici', vkn, vergiDairesi: c.vergiDairesi, adres: c.adres, il: c.il, ilce: c.ilce, postaKodu: c.postaKodu,
    tel: c.tel, eposta: c.eposta, alias: eb.tur === 'eFatura' ? eb.pk : '' };
}
let EB_XSLT = null, EB_XSLT_HAZIR = '';   // fatura.xslt ham hâli / logo yerleşmiş hâli (belgeye bu gömülür)
async function eXsltGetir() {
  if (EB_XSLT === null) {
    try { const r = await fetch('fatura.xslt', { cache: 'reload' }); EB_XSLT = r.ok ? await r.text() : ''; } catch (e) { EB_XSLT = ''; }
  }
  const logo = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(DB.ayar.logo || '') ? '<img src="' + DB.ayar.logo + '" style="max-height:80px;max-width:220px" alt=""/>' : '';
  EB_XSLT_HAZIR = EB_XSLT.split('{FirmaLogo}').join(logo).split('{İmza}').join('').split('{Imza}').join('');
  return EB_XSLT_HAZIR;
}
function eB64(metin) {
  const b = new TextEncoder().encode(metin); let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(s);
}

function eFaturaXml(b, eb) {
  const A = eAyar(), h = eHesap(), sat = eSatici(), ali = eAlici(b, eb);
  const satirlar = (b.satirlar || []).filter(s => s.aciklama || s.fiyat);
  const istisna = eb.istisnaKod || '351';
  const istisnaXml = o => o === 0 ? `<cbc:TaxExemptionReasonCode>${xmlK(istisna)}</cbc:TaxExemptionReasonCode><cbc:TaxExemptionReason>${xmlK(EB_ISTISNA[istisna] || 'İstisna')}</cbc:TaxExemptionReason>` : '';
  const kdvVergi = o => `<cac:TaxCategory>${istisnaXml(o)}<cac:TaxScheme><cbc:Name>KDV</cbc:Name><cbc:TaxTypeCode>0015</cbc:TaxTypeCode></cac:TaxScheme></cac:TaxCategory>`;
  const gruplar = new Map();
  const PB = H.dovizli(b) ? b.paraBirimi : 'TRY', KUR = H.dovizli(b) ? +b.kur : 0;
  let net = 0, kdv = 0, tevk = 0;
  const tvOran = b.tevkifatKod ? (+b.tevkifatOran || 0) : 0, tvKod = b.tevkifatKod || '';
  const tvBlok = (matrahKdv, tutar) => `<cac:WithholdingTaxTotal><cbc:TaxAmount currencyID="TRY">${paraX(tutar)}</cbc:TaxAmount>
      <cac:TaxSubtotal><cbc:TaxableAmount currencyID="TRY">${paraX(matrahKdv)}</cbc:TaxableAmount><cbc:TaxAmount currencyID="TRY">${paraX(tutar)}</cbc:TaxAmount>
        <cbc:Percent>${oranX(tvOran)}</cbc:Percent><cac:TaxCategory><cac:TaxScheme><cbc:Name>${xmlK(eTevkifatAd(tvKod) || 'KDV TEVKİFATI')}</cbc:Name><cbc:TaxTypeCode>${xmlK(tvKod)}</cbc:TaxTypeCode></cac:TaxScheme></cac:TaxCategory></cac:TaxSubtotal></cac:WithholdingTaxTotal>`;
  const satirXml = satirlar.map((s, i) => {
    const t = H.satirTutar(s), o = +s.kdv || 0, tv = tvOran ? Math.round(t.kdv * tvOran / 100) : 0;
    net += t.net; kdv += t.kdv; tevk += tv;
    const g = gruplar.get(o) || { net: 0, kdv: 0 }; g.net += t.net; g.kdv += t.kdv; gruplar.set(o, g);
    const birimNet = s.dahil ? (+s.fiyat || 0) * 100 / (100 + o) : (+s.fiyat || 0);
    const taban = H.kurus((+s.miktar || 0) * birimNet), iskK = Math.max(taban - t.net, 0);
    return `
  <cac:InvoiceLine>
    <cbc:ID>${i + 1}</cbc:ID>
    <cbc:InvoicedQuantity unitCode="${birimKod(s.birim)}">${(+s.miktar || 0).toFixed(4).replace(/\.?0+$/, '') || '0'}</cbc:InvoicedQuantity>
    <cbc:LineExtensionAmount currencyID="TRY">${paraX(t.net)}</cbc:LineExtensionAmount>${s.isk ? `
    <cac:AllowanceCharge><cbc:ChargeIndicator>false</cbc:ChargeIndicator><cbc:MultiplierFactorNumeric>${((+s.isk || 0) / 100).toFixed(4)}</cbc:MultiplierFactorNumeric>
      <cbc:Amount currencyID="TRY">${paraX(iskK)}</cbc:Amount><cbc:BaseAmount currencyID="TRY">${paraX(taban)}</cbc:BaseAmount></cac:AllowanceCharge>` : ''}
    <cac:TaxTotal><cbc:TaxAmount currencyID="TRY">${paraX(t.kdv)}</cbc:TaxAmount>
      <cac:TaxSubtotal><cbc:TaxableAmount currencyID="TRY">${paraX(t.net)}</cbc:TaxableAmount><cbc:TaxAmount currencyID="TRY">${paraX(t.kdv)}</cbc:TaxAmount>
        <cbc:CalculationSequenceNumeric>1</cbc:CalculationSequenceNumeric><cbc:Percent>${oranX(o)}</cbc:Percent>${kdvVergi(o)}</cac:TaxSubtotal></cac:TaxTotal>${tv ? '\n    ' + tvBlok(t.kdv, tv) : ''}
    <cac:Item><cbc:Name>${xmlK(s.aciklama || 'Mal / hizmet')}</cbc:Name></cac:Item>
    <cac:Price><cbc:PriceAmount currencyID="TRY">${fiyatX(birimNet)}</cbc:PriceAmount></cac:Price>
  </cac:InvoiceLine>`;
  }).join('');
  const tip = H.iadeMi(b) ? 'IADE' : tevk ? 'TEVKIFAT' : ([...gruplar.keys()].some(o => o === 0) && !['351', '555'].includes(istisna) ? 'ISTISNA' : 'SATIS');
  const saat = (b.saat || new Date().toTimeString().slice(0, 8));
  const tarih = b.tarih || bugun();
  const xslt = h.sablonKodu ? '' : EB_XSLT_HAZIR;   // önce eXsltGetir() çağrılmış olmalı (gönder / önizle çağırır)
  const ekBelge = (h.sablonKodu ? `<cac:AdditionalDocumentReference><cbc:ID>${xmlK(h.sablonKodu)}</cbc:ID><cbc:IssueDate>${tarih}</cbc:IssueDate><cbc:DocumentType>XSLT</cbc:DocumentType></cac:AdditionalDocumentReference>` : '')
    + (eb.tur === 'eArsiv' ? `<cac:AdditionalDocumentReference><cbc:ID>${xmlK(eb.no)}</cbc:ID><cbc:IssueDate>${tarih}</cbc:IssueDate><cbc:DocumentTypeCode>SendingType</cbc:DocumentTypeCode><cbc:DocumentType>${xmlK(A.gonderimTipi || 'ELEKTRONIK')}</cbc:DocumentType></cac:AdditionalDocumentReference>` : '')
    + (xslt ? `<cac:AdditionalDocumentReference><cbc:ID>${xmlK(eb.no)}</cbc:ID><cbc:IssueDate>${tarih}</cbc:IssueDate><cbc:DocumentType>XSLT</cbc:DocumentType><cac:Attachment><cbc:EmbeddedDocumentBinaryObject characterSetCode="UTF-8" encodingCode="Base64" filename="${xmlK(eb.no)}.xslt" mimeCode="application/xml">${eB64(xslt)}</cbc:EmbeddedDocumentBinaryObject></cac:Attachment></cac:AdditionalDocumentReference>` : '');
  const iade = tip === 'IADE' && b.iadeNo ? `<cac:BillingReference><cac:InvoiceDocumentReference><cbc:ID>${xmlK(b.iadeNo)}</cbc:ID><cbc:IssueDate>${xmlK(b.iadeTarih || tarih)}</cbc:IssueDate><cbc:DocumentTypeCode>IADE</cbc:DocumentTypeCode></cac:InvoiceDocumentReference></cac:BillingReference>` : '';
  const irsRef = (b.irsaliyeRef || []).concat(b.eIrsaliye && b.eIrsaliye.no ? [b.eIrsaliye] : [])
    .map(r => `<cac:DespatchDocumentReference><cbc:ID>${xmlK(r.no)}</cbc:ID><cbc:IssueDate>${xmlK(r.tarih || tarih)}</cbc:IssueDate></cac:DespatchDocumentReference>`).join('');
  const sVkn = String(sat.vkn).replace(/\D/g, '');
  const imza = `<cac:Signature><cbc:ID schemeID="VKN_TCKN">${xmlK(sVkn)}</cbc:ID><cac:SignatoryParty><cac:PartyIdentification><cbc:ID schemeID="${sVkn.length === 11 ? 'TCKN' : 'VKN'}">${xmlK(sVkn)}</cbc:ID></cac:PartyIdentification>
      <cac:PostalAddress><cbc:CitySubdivisionName>${xmlK(ublYer(sat.ilce))}</cbc:CitySubdivisionName><cbc:CityName>${xmlK(ublYer(sat.il))}</cbc:CityName><cac:Country><cbc:Name>Türkiye</cbc:Name></cac:Country></cac:PostalAddress></cac:SignatoryParty>
      <cac:DigitalSignatureAttachment><cac:ExternalReference><cbc:URI>#Signature</cbc:URI></cac:ExternalReference></cac:DigitalSignatureAttachment></cac:Signature>`;
  const vergiAlt = [...gruplar.entries()].sort((x, y) => x[0] - y[0]).map(([o, g]) => `
    <cac:TaxSubtotal><cbc:TaxableAmount currencyID="TRY">${paraX(g.net)}</cbc:TaxableAmount><cbc:TaxAmount currencyID="TRY">${paraX(g.kdv)}</cbc:TaxAmount>
      <cbc:Percent>${oranX(o)}</cbc:Percent>${kdvVergi(o)}</cac:TaxSubtotal>`).join('');
  let x = `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2" xmlns:ext="urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2">
  ${UBL_EXT}
  <cbc:UBLVersionID>2.1</cbc:UBLVersionID>
  <cbc:CustomizationID>TR1.2</cbc:CustomizationID>
  <cbc:ProfileID>${eb.tur === 'eArsiv' ? 'EARSIVFATURA' : 'TICARIFATURA'}</cbc:ProfileID>
  <cbc:ID>${xmlK(eb.no)}</cbc:ID>
  <cbc:CopyIndicator>false</cbc:CopyIndicator>
  <cbc:UUID>${eb.ettn}</cbc:UUID>
  <cbc:IssueDate>${tarih}</cbc:IssueDate>
  <cbc:IssueTime>${saat.length === 5 ? saat + ':00' : saat}</cbc:IssueTime>
  <cbc:InvoiceTypeCode>${tip}</cbc:InvoiceTypeCode>
  ${b.aciklama ? `<cbc:Note>${xmlK(b.aciklama)}</cbc:Note>` : ''}
  <cbc:Note>${xmlK(PB === 'TRY' ? tutarYazi((net + kdv - tevk) / 100) : 'Yalnız ' + paraK(net + kdv - tevk) + ' ' + PB + ' (kur ' + String(KUR).replace('.', ',') + ' — TL karşılığı ' + paraK(Math.round((net + kdv - tevk) * KUR)) + ' TL)')}</cbc:Note>
  ${b.vade && b.vade !== tarih ? `<cbc:Note>${xmlK('Vade: ' + tarihG(b.vade))}</cbc:Note>` : ''}
  ${faturaIbanlar().map(h => `<cbc:Note>${xmlK(h.ad + ' IBAN: ' + h.iban)}</cbc:Note>`).join('')}
  ${DB.ayar.faturaNot ? `<cbc:Note>${xmlK(String(DB.ayar.faturaNot).replace(/\s+/g, ' ').trim())}</cbc:Note>` : ''}
  <cbc:DocumentCurrencyCode>${PB}</cbc:DocumentCurrencyCode>
  <cbc:LineCountNumeric>${satirlar.length}</cbc:LineCountNumeric>
  ${iade}${irsRef}${ekBelge}
  ${imza}
  ${ublTaraf(sat, 'AccountingSupplierParty')}
  ${ublTaraf(ali, 'AccountingCustomerParty')}
  ${b.vade && b.vade !== tarih ? `<cac:PaymentTerms><cbc:Note>${xmlK('Vade tarihi ' + tarihG(b.vade))}</cbc:Note><cbc:PaymentDueDate>${b.vade}</cbc:PaymentDueDate></cac:PaymentTerms>` : ''}<!--KUR-->
  <cac:TaxTotal><cbc:TaxAmount currencyID="TRY">${paraX(kdv)}</cbc:TaxAmount>${vergiAlt}
  </cac:TaxTotal><!--TL-->${tevk ? '\n  ' + tvBlok(kdv, tevk) : ''}
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="TRY">${paraX(net)}</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="TRY">${paraX(net)}</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="TRY">${paraX(net + kdv)}</cbc:TaxInclusiveAmount>
    <cbc:AllowanceTotalAmount currencyID="TRY">0.00</cbc:AllowanceTotalAmount>
    <cbc:PayableAmount currencyID="TRY">${paraX(net + kdv - tevk)}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>${satirXml}
</Invoice>`;
  if (PB === 'TRY') return x.replace('<!--KUR-->', '').replace('<!--TL-->', '');
  const tl = n => paraX(Math.round(n * KUR));
  const tlVergi = '\n  <cac:TaxTotal><cbc:TaxAmount currencyID="TL_">' + tl(kdv) + '</cbc:TaxAmount>' + [...gruplar.entries()].sort((p, q) => p[0] - q[0]).map(([o, g]) =>
    '<cac:TaxSubtotal><cbc:TaxableAmount currencyID="TL_">' + tl(g.net) + '</cbc:TaxableAmount><cbc:TaxAmount currencyID="TL_">' + tl(g.kdv) + '</cbc:TaxAmount><cbc:Percent>' + oranX(o) + '</cbc:Percent>' + kdvVergi(o) + '</cac:TaxSubtotal>').join('') + '</cac:TaxTotal>';
  x = x.replace(/currencyID="TRY"/g, 'currencyID="' + PB + '"')
    .replace('<!--KUR-->', '\n  <cac:PricingExchangeRate><cbc:SourceCurrencyCode>' + PB + '</cbc:SourceCurrencyCode><cbc:TargetCurrencyCode>TRY</cbc:TargetCurrencyCode><cbc:CalculationRate>' + fiyatX(KUR) + '</cbc:CalculationRate></cac:PricingExchangeRate>')
    .replace('<!--TL-->', tlVergi).replace(/currencyID="TL_"/g, 'currencyID="TRY"');
  return x;
}
const EB_TEVKIFAT = [
  ['601', 'Yapım işleri ve birlikte ifa edilen mühendislik-mimarlık, etüt-proje hizmetleri', 40, [30, 40]],
  ['602', 'Etüt, plan-proje, danışmanlık, denetim ve benzeri hizmetler', 90, [90]],
  ['603', 'Makine, teçhizat, demirbaş ve taşıt tadil, bakım ve onarım hizmetleri', 70, [50, 70]],
  ['604', 'Yemek servis hizmeti', 50, [50]], ['605', 'Organizasyon hizmeti', 50, [50]], ['606', 'İşgücü temin hizmetleri', 90, [90]],
  ['607', 'Özel güvenlik hizmeti', 90, [90]], ['608', 'Yapı denetim hizmetleri', 90, [90]],
  ['609', 'Fason tekstil-konfeksiyon, çanta ve ayakkabı dikim işleri', 70, [50, 70]],
  ['610', 'Turistik mağazalara müşteri bulma / götürme hizmetleri', 90, [90]], ['611', 'Spor kulüplerinin yayın, reklam ve isim hakkı gelirleri', 90, [90]],
  ['612', 'Temizlik hizmeti', 90, [70, 90]], ['613', 'Çevre ve bahçe bakım hizmetleri', 90, [70, 90]], ['614', 'Servis taşımacılığı hizmeti', 50, [50]],
  ['615', 'Her türlü baskı ve basım hizmetleri', 70, [50, 70]], ['616', '5018 sayılı Kanun cetvellerindeki kurumlara diğer hizmetler', 50, [50]],
  ['617', 'Hurda metalden elde edilen külçe teslimleri', 70, [70]], ['618', 'Hurda dışı bakır, çinko ve alüminyum külçe teslimleri', 70, [70]],
  ['619', 'Bakır, çinko ve alüminyum ürünlerinin teslimi', 70, [70]], ['620', 'İstisnadan vazgeçenlerin hurda ve atık teslimi', 70, [70]],
  ['621', 'Metal, plastik, lastik, kâğıt, cam hurda ve atıktan hammadde teslimi', 90, [90]],
  ['622', 'Pamuk, tiftik, yün ve yapağı ile ham post ve deri teslimleri', 90, [90]], ['623', 'Ağaç ve orman ürünleri teslimi', 50, [50]],
  ['624', 'Yük taşımacılığı hizmeti', 20, [20]], ['625', 'Ticari reklam hizmetleri', 30, [30]], ['626', 'Diğer teslimler', 20, [20]],
  ['627', 'Demir-çelik ürünlerinin teslimi', 50, [40, 50]],
];
const eTevkifatAd = kod => (EB_TEVKIFAT.find(x => x[0] === String(kod || '')) || [])[1] || '';
const eTevkifatGecerli = (kod, oran) => { const k = EB_TEVKIFAT.find(x => x[0] === String(kod || '')); return !!k && k[3].includes(+oran); };
const EB_ISTISNA = { '351': 'KDV - İstisna Olmayan Diğer', '301': '11/1-a Mal ihracatı', '302': '11/1-a Hizmet ihracatı',
  '308': '13/a Deniz, hava ve demiryolu taşıma araçlarının teslimi', '317': '17/4-s Engellilere yönelik araç ve gereçler',
  '350': 'Diğerleri' };

function eIstek(islem, tur, ent) {
  const seriTur = tur; if (tur === 'eSmm') tur = 'eArsiv';
  const A = eAyar(), e = ent || A.entegrator, o = A.ortam === 'PROD' ? 'PROD' : 'TEST', h = eHesap(e, o);
  const url = tur === 'eMustahsil' && typeof EB_SERVIS_EMM !== 'undefined' ? ((EB_SERVIS_EMM[e] || {})[o] || '') : eServisUrl(e, o);
  return { entegrator: e, tur: tur || 'eFatura', islem, ortam: o, url, kimlikUrl: eKimlikUrl(e, o), girisUrl: eServisUrl(e, o),
    firmaKodu: h.firmaKodu, kullanici: h.kullaniciAdi, mapKodu: h.eslemeKodu, postaKutusu: h.postaKutusu,
    gonderenVkn: h.vkn || DB.ayar.vkn || '',
    gonderenEposta: h.postaKutusu || DB.ayar.eposta || '', seriOnek: eSeriKod(seriTur || 'eFatura'), sablonKodu: h.sablonKodu };
}
async function eKopru(istek) {
  try { return await api('/api/edonusum?firma=' + FIRMA, istek); }
  catch (e) { return { ok: false, hata: e.message }; }
}
async function eTestParolaHazirla() {
  const A = eAyar(), e = A.entegrator, t = EB_TEST_HESAP[e];
  if (A.ortam === 'PROD' || !t || !t.parola) return;
  const d = await api('/api/edonusumDurum?firma=' + FIRMA);
  if (!(d.parolali || []).includes(e + '_TEST')) await api('/api/edonusumParola', { firma: FIRMA, entegrator: e, ortam: 'TEST', parola: t.parola });
}

async function eMukellefSorgula(vkn) {
  const istek = eIstek('mukellef', 'eFatura');
  istek.sorguVkn = String(vkn || '').replace(/\D/g, '');
  const c = await eKopru(istek);
  if (!c.ok) return c;
  const f = (c.kayitlar || []).filter(k => !k.belgeTuru || k.belgeTuru === 'INVOICE');
  if (!f.length) return { ok: true, tur: 'eArsiv', pk: '' };
  const v = f.find(k => /default/i.test(k.postaKutusu || '')) || f[0];
  return { ok: true, tur: 'eFatura', pk: v.postaKutusu || '', unvan: v.unvan || '' };
}

function eOnekSonraki(on, bas, ortam) {
  const o = ortam === 'PROD' ? 'PROD' : 'TEST';
  let enb = +bas || 0;
  for (const b of DB.belgeler.concat(DB.teklifler || [])) for (const g of [b.eBelge, b.eIrsaliye]) {
    const n = (g && g.no) || '';
    if (n.startsWith(on) && /^\d{9}$/.test(n.slice(7)) && (!g.ortam || g.ortam === o)) enb = Math.max(enb, +n.slice(7));
  }
  return on + String(enb + 1).padStart(9, '0');
}
const eSiradakiNo = (tur, yil) => eOnekSonraki(eSeriKod(tur) + yil, (eSeriAyar().baslangic || {})[tur], eAyar().ortam);

function eEksikler(b, tur) {
  const a = DB.ayar, A = eAyar(), c = bul('cariler', b.cariId) || {}, h = eHesap();
  const e = [];
  if (!A.entegrator) e.push('Ayarlar → e-Dönüşüm: entegratör seçilmemiş');
  if (A.ortam === 'PROD') {
    if (!/^\d{10,11}$/.test(String(a.vkn || ''))) e.push('Ayarlar → Firma: vergi no / TCKN (10-11 hane)');
    if (!h.kullaniciAdi) e.push('Ayarlar → e-Dönüşüm: canlı hesap kullanıcı adı');
  }
  if (!a.firmaAdi) e.push('Ayarlar → Firma: unvan');
  if (!a.vergiDairesi) e.push('Ayarlar → Firma: vergi dairesi');
  if (!a.il || !a.ilce) e.push('Ayarlar → Firma: il ve ilçe');
  if (!a.adres) e.push('Ayarlar → Firma: adres');
  const v = String(c.vkn || '').replace(/\D/g, '');
  if (tur === 'eFatura' && v.length !== 10 && v.length !== 11) e.push('Cari: vergi no (10) / TCKN (11) — e-Faturada zorunlu');
  if (v && v.length !== 10 && v.length !== 11) e.push('Cari: vergi no 10, TCKN 11 hane olmalı');
  if (b.cariId && !c.il) e.push('Cari: il (ilçe de önerilir)');
  if (H.iadeMi(b) && !b.iadeNo) e.push('İade faturası: iade edilen faturanın numarası');
  if (b.paraBirimi && b.paraBirimi !== 'TRY' && !(+b.kur > 0)) e.push('Dövizli faturada kur girilmemiş');
  if (b.tevkifatKod && !eTevkifatGecerli(b.tevkifatKod, b.tevkifatOran)) e.push('Tevkifat kodu / oranı GİB listesinde yok: ' + b.tevkifatKod + ' %' + b.tevkifatOran);
  if (!(b.satirlar || []).length) e.push('Faturada satır yok');
  return e;
}

async function eGonderPencere(b) {
  if (!eAyar().entegrator) { bildir('Önce Ayarlar → e-Dönüşüm bölümünden entegratörü seçin', 'hata'); git('ayarlar/edonusum/entegrator'); return; }
  const c = bul('cariler', b.cariId) || {};
  const durum = el('div', { class: 'eb-durum' }, 'Alıcı sorgulanıyor…');
  const turSec = secim([{ d: 'eFatura', a: 'e-Fatura (alıcı e-Fatura mükellefi)' }, { d: 'eArsiv', a: 'e-Arşiv Fatura' }], 'eArsiv');
  const pk = el('input', { type: 'text', placeholder: 'urn:mail:defaultpk@…', value: c.pk || '' });
  const pkAlan = alan('Alıcının posta kutusu (PK)', pk);
  const istisna = secim(Object.entries(EB_ISTISNA).map(([d, a]) => ({ d, a: d + ' — ' + a })), b.istisnaKod || '351');
  const istisnaAlan = alan('KDV %0 satır için istisna kodu', istisna);
  istisnaAlan.hidden = !(b.satirlar || []).some(s => !(+s.kdv));
  const eksikKutu = el('div');
  const goster = () => {
    pkAlan.hidden = turSec.value !== 'eFatura';
    const e = eEksikler(b, turSec.value);
    eksikKutu.replaceChildren(e.length ? el('div', { class: 'hata-kutu kucuk' }, el('b', null, 'Eksik bilgi:'), el('ul', null, e.map(x => el('li', null, x)))) : '');
  };
  turSec.addEventListener('change', goster);
  const t = H.belgeTutarK(b);
  const govde = el('div', { class: 'form' },
    el('p', null, el('b', null, c.ad || 'Nihai tüketici'), ' · ', b.no, ' · ', tarihG(b.tarih), ' · ', el('b', null, paraK(t.toplam) + ' ₺')),
    durum, el('div', { class: 'satir2' }, alan('Belge türü', turSec), pkAlan), istisnaAlan, eksikKutu,
    el('p', { class: 'aciklama' }, (eAyar().ortam === 'PROD' ? 'CANLI ortam — belge GİB\'e gider ve geri alınamaz. ' : 'DENEME (TEST) ortamı — resmî değildir. ') +
      'Entegratör: ' + (EB_ENT_AD[eAyar().entegrator] || '')));
  goster();
  const vkn = String(c.vkn || '').replace(/\D/g, '');
  (async () => {
    if (!vkn) { durum.textContent = 'Alıcının vergi numarası yok → e-Arşiv (nihai tüketici).'; return; }
    try { await eTestParolaHazirla(); } catch (e) { /* sorgu hatası aşağıda görünür */ }
    const m = await eMukellefSorgula(vkn);
    if (!m.ok) { durum.replaceChildren(el('span', { class: 'eksi' }, 'Mükellef sorgulanamadı: ' + m.hata), ' — türü elle seçin.'); return; }
    turSec.value = m.tur; if (m.pk) pk.value = m.pk;
    durum.textContent = m.tur === 'eFatura' ? `Alıcı e-Fatura mükellefi (${m.pk}) → e-Fatura.` : 'Alıcı e-Fatura mükellefi değil → e-Arşiv.';
    if (b.cariId && (c.pk || '') !== (m.pk || '')) { c.pk = m.pk || ''; c.eFaturaMukellef = m.tur === 'eFatura'; try { await kayitYaz('cariler', c); } catch (e) { /* */ } }
    goster();
  })();
  await pencere('e-Belge Gönder', govde, [
    { ad: 'Önizle', tik: async () => { const w = eBosPencere(); await eXsltGetir(); await eGoruntule(eFaturaXml(b, { tur: turSec.value, no: eSiradakiNo(turSec.value, b.tarih.slice(0, 4)), ettn: ublUuid(), pk: pk.value.trim(), istisnaKod: istisna.value }), w); return false; } },
    { ad: 'Vazgeç' },
    { ad: 'Gönder', tur: 'ana', tik: async () => {
      const tur = turSec.value, e = eEksikler(b, tur);
      if (e.length) throw new Error('Eksik bilgi var: ' + e[0]);
      if (tur === 'eFatura' && !pk.value.trim() && eAyar().entegrator !== 'superentegrator') throw new Error('Alıcının posta kutusu (PK) gerekli — Sorgula sonucunu bekleyin');
      if (eAyar().ortam === 'PROD' && !(await onay('Fatura CANLI ortamda GİB\'e gönderilecek ve geri alınamaz. Devam edilsin mi?', 'Gönder'))) return false;
      await eTestParolaHazirla();
      await eXsltGetir();
      const eb = { tur, no: eSiradakiNo(tur, b.tarih.slice(0, 4)), ettn: ublUuid(), pk: pk.value.trim(), istisnaKod: istisna.value };
      const xmlD = eFaturaXml(b, eb), den = await eGibDenetle([{ no: eb.no, xml: xmlD }]);
      const hatalar = den && den[0] ? den[0].hatalar : [];
      if (hatalar.length) {
        const sec = await pencere('GİB Kural Denetimi', el('div', { class: 'form' }, el('p', { class: 'hata-kutu kucuk' }, el('b', null, hatalar.length + ' kural hatası: '), 'entegratör büyük olasılıkla reddeder.'),
          el('ul', { class: 'gib-hata' }, hatalar.slice(0, 20).map(x => el('li', null, x)))), [{ ad: 'Yine de gönder' }, { ad: 'Vazgeç', tur: 'ana', tik: () => 'vazgec' }]);
        if (sec !== 'Yine de gönder') return false;
      }
      const istek = eIstek('gonder', tur);
      Object.assign(istek, { belgeNo: eb.no, ettn: eb.ettn, aliciVkn: eAlici(b, eb).vkn,
        aliciEposta: tur === 'eFatura' ? eb.pk : (c.eposta || ''), karsiPk: tur === 'eFatura' ? eb.pk : '',
        gonderimTipi: tur === 'eArsiv' ? (eAyar().gonderimTipi || 'ELEKTRONIK') : '', tutar: String(t.toplam / 100), xml: eFaturaXml(b, eb) });
      const r = await eKopru(istek);
      if (!r.ok) {
        const h = r.hata || 'bilinmeyen hata';
        const ipucu = /daha önce|tekrar gönder|already|mükerrer|duplicate|kullanılmış/i.test(h)
          ? ' — Bu fatura numarası entegratörde zaten kullanılmış. Ayarlar → e-Fatura → başlangıç numarasını entegratördeki son numaraya getirin.' : '';
        throw new Error('Entegratör kabul etmedi: ' + h + ipucu);
      }
      b.eBelge = { tur, no: r.no || eb.no, ettn: r.ettn || eb.ettn, pk: eb.pk, entegrator: istek.entegrator, ortam: istek.ortam, tarih: new Date().toISOString(),
        durum: EB_TASLAKLI.includes(istek.entegrator) && tur === 'eFatura' ? 'Taslak' : 'Gönderildi', mesaj: r.mesaj || '' };
      b.istisnaKod = eb.istisnaKod;
      await kayitYaz('belgeler', b);
      bildir((tur === 'eArsiv' ? 'e-Arşiv' : 'e-Fatura') + ' gönderildi: ' + b.eBelge.no, 'iyi');
      ciz();
    } }], { genis: true });
}

async function eGibDenetle(belgeler) {
  try { const r = await api('/api/gibDenetle', { belgeler }); return r.ok ? r.sonuclar : null; } catch (e) { return null; }
}

const EB_DURUM_TR = { SUCCEED: 'Başarılı', SUCCESS: 'Başarılı', WAIT_APPLICATION_RESPONSE: 'Alıcı yanıtı bekleniyor', ACCEPTED: 'Kabul edildi',
  REJECTED: 'Reddedildi', DECLINED: 'Reddedildi', FAIL: 'Hatalı', FAILED: 'Hatalı', PROCESSING: 'İşleniyor', SEND: 'Gönderildi', SENT: 'Gönderildi',
  CANCEL: 'İptal edildi', CANCELLED: 'İptal edildi', RECEIVED: 'Alıcıya ulaştı', WAITING: 'Bekliyor', LOAD: 'Yüklendi', PACKAGED: 'Paketlendi' };
const eDurumTr = d => EB_DURUM_TR[String(d || '').trim().toUpperCase()] || d;
async function eDurumSor(b, sessiz) {
  const eb = b.eBelge, istek = eIstek('durum', eb.tur, eb.entegrator);
  istek.ettn = eb.ettn; istek.belgeNo = eb.no;
  const r = await eKopru(istek);
  if (!r.ok) throw new Error(r.hata || 'durum alınamadı');
  eb.durum = eDurumTr(r.durum || r.mesaj) || eb.durum; eb.durumTarih = new Date().toISOString();
  await kayitYaz('belgeler', b);
  if (!sessiz) bildir('Durum: ' + eb.durum, 'iyi');
}
async function eTaslakOnayla(b) {
  if (!(await onay('Taslak onaylanınca fatura GİB\'e gider ve geri alınamaz. Onaylansın mı?', 'Onayla'))) return;
  const eb = b.eBelge, istek = eIstek('onayla', eb.tur, eb.entegrator);
  istek.ettn = eb.ettn; istek.belgeNo = eb.no;
  const r = await eKopru(istek);
  if (!r.ok) throw new Error(r.hata || 'onaylanamadı');
  eb.durum = 'Onaylandı'; await kayitYaz('belgeler', b); bildir('Taslak onaylandı', 'iyi');
}
async function eIptal(b) {
  const neden = el('input', { type: 'text', placeholder: 'İptal nedeni' });
  const r0 = await pencere('e-Arşiv İptali', el('div', { class: 'form' }, el('p', null, b.eBelge.no + ' iptal edilecek. Bu işlem geri alınamaz.'), alan('Neden', neden)),
    [{ ad: 'Vazgeç' }, { ad: 'İptal Et', tur: 'tehlike ana', tik: () => neden.value.trim() || 'İptal' }]);
  if (!r0) return;
  const eb = b.eBelge, istek = eIstek('iptal', eb.tur, eb.entegrator);
  Object.assign(istek, { ettn: eb.ettn, belgeNo: eb.no, tutar: String(H.belgeTutarK(b).toplam / 100), aciklama: r0 });
  const r = await eKopru(istek);
  if (!r.ok) throw new Error(r.hata || 'iptal edilemedi');
  eb.durum = 'İptal edildi'; b.iptal = true; await kayitYaz('belgeler', b);
  bildir('e-Arşiv fatura iptal edildi; kayıt deftere girmez (iptal)', 'iyi');
}
async function eResmiGoster(b) {
  const w = eBosPencere(); if (!w) return;
  const eb = b.eBelge, istek = eIstek('belge', eb.tur, eb.entegrator);
  Object.assign(istek, { ettn: eb.ettn, belgeNo: eb.no, bicim: 'PDF' });
  let r = await eKopru(istek);
  if (r.ok && r.icerik && /pdf/i.test(r.bicim || '')) {
    const bayt = Uint8Array.from(atob(r.icerik), ch => ch.charCodeAt(0));
    w.location.href = URL.createObjectURL(new Blob([bayt], { type: 'application/pdf' }));
    return;
  }
  if (!r.ok || !r.icerik) { istek.bicim = 'UBL'; r = await eKopru(istek); }
  if (!r.ok || !r.icerik) { w.close(); throw new Error(r.hata || 'belge alınamadı'); }
  const xml = new TextDecoder().decode(Uint8Array.from(atob(r.icerik), ch => ch.charCodeAt(0)));
  await eGoruntule(xml, w);
}
function eBosPencere() {
  const w = window.open('', '_blank');
  if (!w) { bildir('Açılır pencere engellendi — tarayıcıda bu siteye izin verin', 'hata'); return null; }
  w.document.write('<p style="font:15px sans-serif;padding:30px">Belge hazırlanıyor…</p>');
  return w;
}
async function eGoruntule(xml, w) {
  w = w || eBosPencere(); if (!w) return;
  try {
    const r = await api('/api/goruntule', { xml });
    const kac = h => String(h).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
    w.document.open();
    w.document.write('<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>e-Belge görüntüsü</title><style>html,body{margin:0;height:100%}' +
      'iframe{border:0;width:100%;height:100%;display:block}@media print{iframe{height:auto;min-height:100vh}}</style></head><body>' +
      '<iframe sandbox="allow-popups allow-modals" referrerpolicy="no-referrer" srcdoc="' + kac(r.html) + '"></iframe></body></html>');
    w.document.close();
  } catch (e) { w.document.open(); w.document.write('<pre>' + xmlK(e.message) + '\n\n' + xmlK(xml) + '</pre>'); w.document.close(); }
}

function eBelgeDugmeleri(b, yeni) {
  if (yeni) return [];
  const eb = b.eBelge;
  const ic = f => async () => { try { await f(b); ciz(); } catch (e) { bildir(e.message, 'hata'); } return false; };
  if (!eb || !eb.ettn) return [{ ad: '📤 e-Fatura / e-Arşiv Gönder', tik: async () => { await eGonderPencere(b); return true; } }];
  const d = [{ ad: '📄 Resmî Görüntü', tik: ic(eResmiGoster) }, { ad: 'Durum', tik: ic(eDurumSor) }];
  if (eb.durum === 'Taslak') d.push({ ad: 'Taslağı Onayla', tik: ic(eTaslakOnayla) });
  if (eb.tur === 'eArsiv' && !b.iptal && EB_IPTAL_EDER.includes(eb.entegrator)) d.push({ ad: 'İptal', tur: 'tehlike', tik: ic(eIptal) });
  return d;
}
function eBelgeRozet(b) {
  const eb = b.eBelge;
  if (!eb || !(eb.ettn || eb.elle)) return null;
  const sinif = /iptal/i.test(eb.durum) ? 'kirmizi' : /taslak/i.test(eb.durum) ? 'sari' : 'yesil';
  return el('span', { class: 'rozet ' + sinif, title: (eb.ortam === 'TEST' ? 'DENEME · ' : '') + eb.no + ' · ' + (eb.durum || '') }, (eb.tur === 'eArsiv' ? 'e-Arşiv' : eb.tur === 'eMustahsil' ? 'e-Müstahsil' : eb.tur === 'eSmm' ? 'e-SMM' : 'e-Fatura') + (eb.ortam === 'TEST' ? ' (test)' : ''));
}

function eAyarBolumu() {
  const A = JSON.parse(JSON.stringify(eAyar()));
  A.hesaplar = A.hesaplar || {};
  const ent = secim(EB_ENTEGRATOR.map(([d, a]) => ({ d, a })), A.entegrator || '', '— seçin —');
  const ortam = secim([{ d: 'TEST', a: 'Deneme (TEST)' }, { d: 'PROD', a: 'Canlı (resmî)' }], A.ortam || 'TEST');
  const alanlar = {};
  for (const k of EB_HESAP_ALAN) alanlar[k] = el('input', { type: 'text', autocomplete: 'off' });
  const parola = el('input', { type: 'password', autocomplete: 'new-password', placeholder: 'Değiştirmek için yazın' });
  const seriKutu = Object.fromEntries(EB_SERI.map(([k, ad]) => [k, {
    seri: el('input', { type: 'text', maxlength: 3, class: 'kisa', autocomplete: 'off', 'aria-label': ad + ' seri kodu' }),
    bas: el('input', { type: 'text', inputmode: 'numeric', maxlength: 9, class: 'kisa', placeholder: '0', autocomplete: 'off', 'aria-label': ad + ' son sıra no' }),
    sira: el('b'),
  }]));
  const seriBaslik = el('h3');
  const seriYaz = () => { for (const [k] of EB_SERI) { const s = seriKutu[k]; s.sira.textContent = eOnekSonraki(eSeriDuz(s.seri.value, k) + bugun().slice(0, 4), parseInt(s.bas.value, 10), ortam.value); } };
  const seriDoldur = () => {
    const x = eSeriAyar(ent.value, ortam.value, A);
    for (const [k] of EB_SERI) { seriKutu[k].seri.value = eSeriDuz((x.seri || {})[k], k); seriKutu[k].bas.value = (x.baslangic || {})[k] || ''; }
    seriBaslik.textContent = 'Seri ve sıra numaraları' + (ent.value ? ' — ' + EB_ENT_AD[ent.value] + ' · ' + (ortam.value === 'PROD' ? 'Canlı' : 'Deneme') : '');
    seriYaz();
  };
  const seriTut = () => {
    const x = { seri: {}, baslangic: {} };
    for (const [k] of EB_SERI) { x.seri[k] = seriKutu[k].seri.value.trim().toUpperCase() || eSeriVarsayilan(k); x.baslangic[k] = parseInt(seriKutu[k].bas.value, 10) || 0; }
    if (ent.value) (A.seriler = A.seriler || {})[ent.value + '_' + ortam.value] = x; else { A.seri = x.seri; A.baslangic = x.baslangic; }
  };
  const seriDenetle = () => {
    const kullanilan = {};
    for (const [k, ad] of EB_SERI) {
      const s = seriKutu[k].seri.value.trim().toUpperCase() || eSeriVarsayilan(k);
      if (!/^[A-Z0-9]{3}$/.test(s)) throw new Error(ad + ' seri kodu 3 karakter olmalı (Türkçe harf ve boşluk olmadan)');
      if (kullanilan[s]) throw new Error(ad + ' ile ' + kullanilan[s] + ' aynı seri kodunu (' + s + ') kullanamaz');
      kullanilan[s] = ad;
    }
  };
  const seriTablo = el('div', { class: 'tablo-kap' }, el('table', { class: 'liste seri-tablo' },
    el('thead', null, el('tr', null, ['Belge', 'Seri kodu', 'Son sıra no', 'Sıradaki numara'].map(x => el('th', null, x)))),
    el('tbody', null, EB_SERI.map(([k, ad]) => el('tr', null, el('td', null, ad), el('td', null, seriKutu[k].seri), el('td', null, seriKutu[k].bas), el('td', null, seriKutu[k].sira))))));
  seriTablo.addEventListener('input', seriYaz);
  const gonderim = secim([{ d: 'ELEKTRONIK', a: 'Elektronik (e-posta)' }, { d: 'KAGIT', a: 'Kâğıt (yazdırılıp verilir)' }], A.gonderimTipi || 'ELEKTRONIK');
  const parolaDurum = el('small');
  const doldur = async () => {
    const h = eHesap(ent.value, ortam.value);
    const kayit = ((A.hesaplar[ent.value] || {})[ortam.value]) || {};
    for (const k of EB_HESAP_ALAN) { alanlar[k].value = kayit[k] || ''; alanlar[k].placeholder = h[k] || ''; }
    parolaDurum.textContent = '';
    if (!ent.value) return;
    try {
      const d = await api('/api/edonusumDurum?firma=' + FIRMA);
      const var_ = (d.parolali || []).includes(ent.value + '_' + ortam.value);
      parolaDurum.textContent = (!d.kopru ? '⚠ EDONUSUM.exe yok (kaynak\\derle.ps1). ' : '') + (var_ ? 'Şifre bu bilgisayarda kayıtlı.' :
        (ortam.value === 'TEST' && (EB_TEST_HESAP[ent.value] || {}).parola ? 'Deneme hesabının şifresi kendiliğinden kullanılır.' : 'Şifre girilmemiş.'));
    } catch (e) { parolaDurum.textContent = e.message; }
  };
  const tut = () => { if (!ent.value) return; const o = (A.hesaplar[ent.value] = A.hesaplar[ent.value] || {}); o[ortam.value] = {}; for (const k of EB_HESAP_ALAN) o[ortam.value][k] = alanlar[k].value.trim(); };
  let oncekiEnt = ent.value, oncekiOrtam = ortam.value;
  let seriDegisti = false;
  seriTablo.addEventListener('input', () => { seriDegisti = true; });
  const degis = () => {
    const s1 = ent.value, s2 = ortam.value; ent.value = oncekiEnt; ortam.value = oncekiOrtam; tut(); if (seriDegisti) seriTut(); ent.value = s1; ortam.value = s2;
    oncekiEnt = s1; oncekiOrtam = s2; seriDegisti = false; doldur(); seriDoldur();
  };
  ent.addEventListener('change', degis); ortam.addEventListener('change', degis);
  doldur(); seriDoldur();
  const kaydet = async () => {
    seriDenetle();
    tut(); if (seriDegisti) seriTut();
    Object.assign(A, { entegrator: ent.value, ortam: ortam.value, gonderimTipi: gonderim.value });
    await ayarYaz({ edonusum: A });
    if (parola.value) { await api('/api/edonusumParola', { firma: FIRMA, entegrator: ent.value, ortam: ortam.value, parola: parola.value }); parola.value = ''; }
    seriDegisti = false;
    bildir('e-Dönüşüm ayarları kaydedildi', 'iyi'); doldur(); seriDoldur();
  };
  const sina = async () => {
    await kaydet(); await eTestParolaHazirla();
    const r = await eKopru(eIstek('baglan', 'eFatura'));
    bildir(r.ok ? 'Bağlantı başarılı: ' + (r.mesaj || '') : 'Bağlanamadı: ' + r.hata, r.ok ? 'iyi' : 'hata');
  };
  const sar = f => async () => { try { await f(); } catch (e) { bildir(e.message, 'hata'); } };
  return el('div', { class: 'bolum form' }, el('div', { class: 'bolum-ust' }, el('h2', null, 'Entegratör — e-Fatura, e-Arşiv, e-İrsaliye, e-Müstahsil, e-SMM'),
    el('div', { class: 'dugmeler' }, dugme('Bağlantıyı Sına', sar(sina)), dugme('Kaydet', sar(kaydet), 'ana'))),
  el('p', { class: 'aciklama' }, 'Entegratörünüzden aldığınız bilgileri girin. Deneme (TEST) ortamında entegratörün hazır deneme hesabı kendiliğinden kullanılır; boş alanlarda gri yazan değerler odur.'),
  el('div', { class: 'satir3' }, alan('Entegratör', ent), alan('Ortam', ortam), alan('e-Arşiv gönderim şekli', gonderim)),
  el('div', { class: 'satir3' }, alan('Kullanıcı adı', alanlar.kullaniciAdi), alan('Şifre / API anahtarı', parola, parolaDurum), alan('Firma kodu', alanlar.firmaKodu)),
  el('div', { class: 'satir3' }, alan('Gönderici posta kutusu (GB)', alanlar.postaKutusu), alan('Entegratördeki VKN', alanlar.vkn, 'Boşsa firmanın VKN\'si'), alan('Eşleme (map) kodu', alanlar.eslemeKodu)),
  el('div', { class: 'satir3' }, alan('XSLT şablon kodu', alanlar.sablonKodu, 'Boşsa programın şablonu belgeye gömülür'), el('span'), el('span')),
  seriBaslik,
  el('p', { class: 'aciklama' }, 'Her entegratör ve ortam (deneme / canlı) için ayrı saklanır. Seri kodu 3 harf / rakamdır. Daha önce başka programdan ya da portaldan belge kestiyseniz "Son sıra no"ya ' +
    'o serideki son numaranın sıra kısmını yazın (ör. ABC2026000000125 → 125).'),
  seriTablo);
}
