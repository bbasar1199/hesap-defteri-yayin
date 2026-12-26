'use strict';

const EB_SERVIS_SEVK = {
  digitalplanet: { TEST: 'https://netdespatchintegrationtest.eveelektronik.com.tr/', PROD: 'https://netdespatchintegration.digitalplanet.com.tr/' },
  edmbilisim: { TEST: 'https://test.edmbilisim.com.tr/EFaturaEDM21ea/EIrsaliyeEDM.svc', PROD: 'https://portal2.edmbilisim.com.tr/EFaturaEDM/EIrsaliyeEDM.svc' },
  izibiz: { TEST: 'https://efaturatest.izibiz.com.tr/EIrsaliyeWS/EIrsaliye', PROD: 'https://eirsaliyews.izibiz.com.tr/EIrsaliyeWS/EIrsaliye' },
  superentegrator: { TEST: 'https://edespatchinvoicerestapitest.superentegrator.com', PROD: 'https://edespatchinvoicerestapi.superentegrator.com' },
  datasoft: { TEST: 'https://apitest.datasoft.net.tr/edespatch', PROD: 'https://api.datasoft.net.tr/edespatch' },
};
const kgCinsi = b => ['kg', 'ton'].includes(kucuk(b));
const IL_KODU = ['ADANA', 'ADIYAMAN', 'AFYONKARAHİSAR', 'AĞRI', 'AMASYA', 'ANKARA', 'ANTALYA', 'ARTVİN', 'AYDIN', 'BALIKESİR', 'BİLECİK', 'BİNGÖL', 'BİTLİS', 'BOLU',
  'BURDUR', 'BURSA', 'ÇANAKKALE', 'ÇANKIRI', 'ÇORUM', 'DENİZLİ', 'DİYARBAKIR', 'EDİRNE', 'ELAZIĞ', 'ERZİNCAN', 'ERZURUM', 'ESKİŞEHİR', 'GAZİANTEP', 'GİRESUN',
  'GÜMÜŞHANE', 'HAKKARİ', 'HATAY', 'ISPARTA', 'MERSİN', 'İSTANBUL', 'İZMİR', 'KARS', 'KASTAMONU', 'KAYSERİ', 'KIRKLARELİ', 'KIRŞEHİR', 'KOCAELİ', 'KONYA', 'KÜTAHYA',
  'MALATYA', 'MANİSA', 'KAHRAMANMARAŞ', 'MARDİN', 'MUĞLA', 'MUŞ', 'NEVŞEHİR', 'NİĞDE', 'ORDU', 'RİZE', 'SAKARYA', 'SAMSUN', 'SİİRT', 'SİNOP', 'SİVAS', 'TEKİRDAĞ',
  'TOKAT', 'TRABZON', 'TUNCELİ', 'ŞANLIURFA', 'UŞAK', 'VAN', 'YOZGAT', 'ZONGULDAK', 'AKSARAY', 'BAYBURT', 'KARAMAN', 'KIRIKKALE', 'BATMAN', 'ŞIRNAK', 'BARTIN',
  'ARDAHAN', 'IĞDIR', 'YALOVA', 'KARABÜK', 'KİLİS', 'OSMANİYE', 'DÜZCE'];
function postaKodu(pk, il) {
  const p = String(pk || '').replace(/\D/g, '');
  if (p.length === 5) return p;
  const i = IL_KODU.indexOf(String(il || '').trim().toLocaleUpperCase('tr'));
  return i >= 0 ? String(i + 1).padStart(2, '0') + '000' : '';
}
const plakaDuz = p => String(p || '').toLocaleUpperCase('tr').replace(/[^0-9A-ZÇĞİÖŞÜ]/g, '');   // GİB plakayı BOŞLUKSUZ ister (63ABC123)

function eIrsaliyeXml(b, ir) {
  const sat = eSatici(), c = bul('cariler', b.cariId) || {};
  const ali = { unvan: c.ad || '', vkn: String(c.vkn || '').replace(/\D/g, ''), vergiDairesi: c.vergiDairesi, adres: c.adres, il: c.il, ilce: c.ilce, postaKodu: c.postaKodu, tel: c.tel, eposta: c.eposta, alias: ir.pk };
  const teslim = ir.teslim || {};
  const satirlar = (b.satirlar || []).filter(s => s.aciklama && +s.miktar);
  const saat = new Date().toTimeString().slice(0, 8), tarih = ir.tarih || bugun();
  const sVkn = String(sat.vkn).replace(/\D/g, '');
  const kisi = adSoyadAyir(ir.sofor || '');
  const kg = satirlar.filter(s => kgCinsi(s.birim)).reduce((t, s) => t + (+s.miktar || 0) * (kucuk(s.birim) === 'ton' ? 1000 : 1), 0);
  const xslt = eHesap().sablonKodu ? '' : '';   // irsaliyede entegratörün varsayılan şablonu kullanılır
  return `<?xml version="1.0" encoding="UTF-8"?>
<DespatchAdvice xmlns="urn:oasis:names:specification:ubl:schema:xsd:DespatchAdvice-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2" xmlns:ext="urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2">
  ${UBL_EXT}
  <cbc:UBLVersionID>2.1</cbc:UBLVersionID>
  <cbc:CustomizationID>TR1.2.1</cbc:CustomizationID>
  <cbc:ProfileID>TEMELIRSALIYE</cbc:ProfileID>
  <cbc:ID>${xmlK(ir.no)}</cbc:ID>
  <cbc:CopyIndicator>false</cbc:CopyIndicator>
  <cbc:UUID>${ir.ettn}</cbc:UUID>
  <cbc:IssueDate>${tarih}</cbc:IssueDate>
  <cbc:IssueTime>${saat}</cbc:IssueTime>
  <cbc:DespatchAdviceTypeCode>SEVK</cbc:DespatchAdviceTypeCode>
  <cbc:Note>${xmlK((b.tur === 'siparis' ? 'Sipariş ' : b.tur === 'irsaliye' ? 'Sevk ' : 'Fatura ') + (b.no || '') + (b.tur === 'irsaliye' && b.aciklama ? ' — ' + b.aciklama : ''))}</cbc:Note>${xslt}
  <cac:Signature><cbc:ID schemeID="VKN_TCKN">${xmlK(sVkn)}</cbc:ID><cac:SignatoryParty><cac:PartyIdentification><cbc:ID schemeID="${sVkn.length === 11 ? 'TCKN' : 'VKN'}">${xmlK(sVkn)}</cbc:ID></cac:PartyIdentification>
    <cac:PostalAddress><cbc:CitySubdivisionName>${xmlK(ublYer(sat.ilce))}</cbc:CitySubdivisionName><cbc:CityName>${xmlK(ublYer(sat.il))}</cbc:CityName><cac:Country><cbc:Name>Türkiye</cbc:Name></cac:Country></cac:PostalAddress></cac:SignatoryParty>
    <cac:DigitalSignatureAttachment><cac:ExternalReference><cbc:URI>#Signature</cbc:URI></cac:ExternalReference></cac:DigitalSignatureAttachment></cac:Signature>
  ${ublTaraf(sat, 'DespatchSupplierParty')}
  ${ublTaraf(ali, 'DeliveryCustomerParty')}
  <cac:Shipment>
    <cbc:ID>1</cbc:ID>${kg ? `
    <cbc:GrossWeightMeasure unitCode="KGM">${kg.toFixed(2)}</cbc:GrossWeightMeasure>` : ''}
    <cac:ShipmentStage>
      <cac:TransportMeans><cac:RoadTransport><cbc:LicensePlateID schemeID="PLAKA">${xmlK(ir.plaka)}</cbc:LicensePlateID></cac:RoadTransport></cac:TransportMeans>
      <cac:DriverPerson><cbc:FirstName>${xmlK(kisi.ad)}</cbc:FirstName><cbc:FamilyName>${xmlK(kisi.soyad || '-')}</cbc:FamilyName><cbc:Title>Şoför</cbc:Title><cbc:NationalityID>${xmlK(ir.soforTc)}</cbc:NationalityID></cac:DriverPerson>
    </cac:ShipmentStage>
    <cac:Delivery>
      <cac:DeliveryAddress>${ublAdres({ adres: teslim.adres || c.adres, ilce: teslim.ilce || c.ilce, il: teslim.il || c.il, postaKodu: postaKodu(teslim.postaKodu || c.postaKodu, teslim.il || c.il) })}</cac:DeliveryAddress>${ir.tasiyici ? `
      <cac:CarrierParty>
        <cac:PartyIdentification><cbc:ID schemeID="${String(ir.tasiyiciVkn || '').length === 11 ? 'TCKN' : 'VKN'}">${xmlK(ir.tasiyiciVkn || '')}</cbc:ID></cac:PartyIdentification>
        <cac:PartyName><cbc:Name>${xmlK(ir.tasiyici)}</cbc:Name></cac:PartyName>
        <cac:PostalAddress>${ublAdres({ il: sat.il, ilce: sat.ilce })}</cac:PostalAddress>
      </cac:CarrierParty>` : ''}
      <cac:Despatch><cbc:ActualDespatchDate>${tarih}</cbc:ActualDespatchDate><cbc:ActualDespatchTime>${saat}</cbc:ActualDespatchTime></cac:Despatch>
    </cac:Delivery>${ir.dorse ? `
    <cac:TransportHandlingUnit><cac:TransportEquipment><cbc:ID schemeID="DORSEPLAKA">${xmlK(ir.dorse)}</cbc:ID></cac:TransportEquipment></cac:TransportHandlingUnit>` : ''}
  </cac:Shipment>${satirlar.map((s, i) => `
  <cac:DespatchLine>
    <cbc:ID>${i + 1}</cbc:ID>
    <cbc:DeliveredQuantity unitCode="${birimKod(s.birim)}">${(+s.miktar).toFixed(4).replace(/\.?0+$/, '')}</cbc:DeliveredQuantity>
    <cac:OrderLineReference><cbc:LineID>${i + 1}</cbc:LineID></cac:OrderLineReference>
    <cac:Item><cbc:Name>${xmlK(s.aciklama)}</cbc:Name></cac:Item>
  </cac:DespatchLine>`).join('')}
</DespatchAdvice>`;
}

function eIrsaliyeIstek(islem) {
  const r = eIstek(islem, 'eSevk'), A = eAyar(), o = A.ortam === 'PROD' ? 'PROD' : 'TEST';
  r.url = (EB_SERVIS_SEVK[r.entegrator] || {})[o] || '';
  r.girisUrl = eServisUrl(r.entegrator, o);   // İzibiz oturumu e-Fatura servisinden açılır
  return r;
}

async function eIrsaliyePencere(b) {
  if (!eAyar().entegrator) { bildir('Önce Ayarlar → e-Dönüşüm bölümünden entegratörü seçin', 'hata'); git('ayarlar/edonusum/entegrator'); return; }
  const c = bul('cariler', b.cariId) || {};
  const onceki = b.eIrsaliye || {};
  const tarih = el('input', { type: 'date', value: bugun() });
  const plaka = el('input', { type: 'text', value: onceki.plaka || '', placeholder: '63 ABC 123', autocomplete: 'off' });
  const dorse = el('input', { type: 'text', value: onceki.dorse || '' });
  const sofor = el('input', { type: 'text', value: onceki.sofor || '', placeholder: 'Ad Soyad' });
  const soforTc = el('input', { type: 'text', inputmode: 'numeric', maxlength: 11, value: onceki.soforTc || '' });
  const tasiyici = el('input', { type: 'text', value: onceki.tasiyici || '', placeholder: 'Nakliye firması (kendi aracınızsa boş)' });
  const tasiyiciVkn = el('input', { type: 'text', inputmode: 'numeric', maxlength: 11, value: onceki.tasiyiciVkn || '' });
  const adres = el('input', { type: 'text', value: c.adres || '' }), il = el('input', { type: 'text', value: c.il || '' }), ilce = el('input', { type: 'text', value: c.ilce || '' });
  const pkod = el('input', { type: 'text', inputmode: 'numeric', maxlength: 5, value: c.postaKodu || '', placeholder: 'boşsa il merkezi' });
  const pk = el('input', { type: 'text', value: c.pkIrsaliye || '', placeholder: 'urn:mail:…' });
  const durum = el('div', { class: 'eb-durum' }, 'Alıcının e-İrsaliye posta kutusu sorgulanıyor…');
  (async () => {
    const v = String(c.vkn || '').replace(/\D/g, '');
    if (!v) { durum.textContent = 'Alıcının vergi numarası yok — e-İrsaliye için cari kartına VKN/TCKN yazın.'; return; }
    try { await eTestParolaHazirla(); } catch (e) { /* */ }
    const istek = eIstek('mukellef', 'eFatura'); istek.sorguVkn = v;
    const r = await eKopru(istek);
    if (!r.ok) { durum.textContent = 'Sorgulanamadı: ' + r.hata + ' — posta kutusunu elle yazın.'; return; }
    const hepsi = r.kayitlar || [], turlu = hepsi.some(k => k.belgeTuru);
    const d = turlu ? hepsi.filter(k => /DESPATCH/i.test(k.belgeTuru || '')) : hepsi;
    if (!d.length) { durum.textContent = 'Alıcı e-İrsaliye kullanıcısı görünmüyor. Entegratörünüz kayıtlı olmayan alıcıya gönderime izin veriyorsa posta kutusunu elle yazın; yoksa kâğıt irsaliye kesin.'; return; }
    const sec = d.find(k => /default/i.test(k.postaKutusu || '')) || d[0];
    pk.value = sec.postaKutusu || ''; durum.textContent = 'Alıcı e-İrsaliye kullanıcısı (' + pk.value + ').';
  })();
  const satirOzet = (b.satirlar || []).filter(s => s.aciklama && +s.miktar).map(s => s.aciklama + ': ' + mikYaz(s.miktar) + ' ' + (s.birim || '')).join(' · ');
  await pencere('e-İrsaliye — ' + (c.ad || ''), el('div', { class: 'form' },
    el('p', null, el('b', null, b.no), ' · ', satirOzet), durum,
    el('div', { class: 'satir3' }, alan('Sevk tarihi', tarih), alan('Araç plakası', plaka), alan('Dorse plakası', dorse)),
    el('div', { class: 'satir2' }, alan('Şoför adı soyadı', sofor), alan('Şoför TC kimlik no', soforTc)),
    el('div', { class: 'satir2' }, alan('Taşıyıcı firma', tasiyici), alan('Taşıyıcı VKN / TCKN', tasiyiciVkn)),
    el('div', { class: 'satir3' }, alan('Teslim adresi', adres), alan('İl', il), alan('İlçe', ilce)), alan('Posta kodu', pkod),
    alan('Alıcının e-İrsaliye posta kutusu (PK)', pk),
    el('p', { class: 'aciklama' }, (eAyar().ortam === 'PROD' ? 'CANLI ortam — irsaliye GİB\'e gider. ' : 'DENEME (TEST) ortamı. ') + 'e-İrsaliye stoğu değiştirmez; stok faturayla düşer.')),
  [{ ad: 'Vazgeç' }, { ad: '🚚 Gönder', tur: 'ana', tik: async () => {
    const tc = soforTc.value.replace(/\D/g, '');
    if (!plaka.value.trim()) throw new Error('Araç plakası girin');
    if (!sofor.value.trim() || tc.length !== 11) throw new Error('Şoför adı ve 11 haneli TC kimlik no gerekli');
    if (!il.value.trim() || !ilce.value.trim()) throw new Error('Teslim il ve ilçesi gerekli');
    if (!pk.value.trim() && eAyar().entegrator !== 'superentegrator') throw new Error('Alıcının e-İrsaliye posta kutusu gerekli');
    const eks = eEksikler(Object.assign({}, b, { tevkifatKod: '' }), 'eFatura').filter(x => !/İade/.test(x));
    if (eks.length) throw new Error('Eksik bilgi: ' + eks[0]);
    const ir = { no: eSiradakiNo('eSevk', tarih.value.slice(0, 4)), ettn: ublUuid(), tarih: tarih.value, plaka: plakaDuz(plaka.value), dorse: plakaDuz(dorse.value),
      sofor: sofor.value.trim(), soforTc: tc, tasiyici: tasiyici.value.trim(), tasiyiciVkn: tasiyiciVkn.value.replace(/\D/g, ''), pk: pk.value.trim(),
      teslim: { adres: adres.value.trim(), il: il.value.trim(), ilce: ilce.value.trim(), postaKodu: postaKodu(pkod.value, il.value) } };
    if (!ir.teslim.postaKodu) throw new Error('Teslim posta kodu gerekli (il adı tanınmadı) — 5 haneli posta kodunu yazın');
    const xml = eIrsaliyeXml(b, ir);
    const den = await eGibDenetle([{ no: ir.no, xml }]);
    const hatalar = den && den[0] ? den[0].hatalar : [];
    if (hatalar.length && (await pencere('GİB Kural Denetimi', el('ul', { class: 'gib-hata' }, hatalar.slice(0, 20).map(x => el('li', null, x))), [{ ad: 'Yine de gönder' }, { ad: 'Vazgeç', tur: 'ana', tik: () => 'v' }])) !== 'Yine de gönder') return false;
    const istek = eIrsaliyeIstek('gonder');
    Object.assign(istek, { belgeNo: ir.no, ettn: ir.ettn, aliciVkn: String(c.vkn || '').replace(/\D/g, ''), aliciEposta: ir.pk, karsiPk: ir.pk, tutar: '0', xml });
    const r = await eKopru(istek);
    if (!r.ok) throw new Error('Entegratör kabul etmedi: ' + (r.hata || 'bilinmeyen hata'));
    if (ir.pk && c._id && c.pkIrsaliye !== ir.pk) { c.pkIrsaliye = ir.pk; await kayitYaz('cariler', c); }
    b.eIrsaliye = Object.assign(ir, { no: r.no || ir.no, ettn: r.ettn || ir.ettn, entegrator: istek.entegrator, ortam: istek.ortam, gonderim: new Date().toISOString(),
      durum: EB_TASLAKLI.includes(istek.entegrator) ? 'Taslak' : 'Gönderildi' });
    await kayitYaz(b.tur === 'siparis' || b.tur === 'irsaliye' ? 'teklifler' : 'belgeler', b);
    bildir('e-İrsaliye gönderildi: ' + b.eIrsaliye.no, 'iyi'); ciz();
  } }], { genis: true });
}
async function eIrsaliyeGoster(b) {
  const w = eBosPencere(); if (!w) return;
  const ir = b.eIrsaliye, istek = eIrsaliyeIstek('belge');
  Object.assign(istek, { entegrator: ir.entegrator, ettn: ir.ettn, belgeNo: ir.no, bicim: 'PDF' });
  let r = await eKopru(istek);
  if (r.ok && r.icerik && /pdf/i.test(r.bicim || '')) { w.location.href = URL.createObjectURL(new Blob([Uint8Array.from(atob(r.icerik), ch => ch.charCodeAt(0))], { type: 'application/pdf' })); return; }
  if (!r.ok || !r.icerik) { istek.bicim = 'UBL'; r = await eKopru(istek); }
  if (!r.ok || !r.icerik) { w.close(); bildir(r.hata || 'irsaliye alınamadı', 'hata'); return; }
  const xml = new TextDecoder().decode(Uint8Array.from(atob(r.icerik), ch => ch.charCodeAt(0)));
  w.document.open(); w.document.write('<pre style="white-space:pre-wrap;font:12px monospace">' + xmlK(xml) + '</pre>'); w.document.close();
}
function eIrsaliyeDugmeleri(b, yeni) {
  if (yeni || !['satis', 'siparis', 'irsaliye'].includes(belgeTip(b)) || H.iadeMi(b)) return [];
  if (b.eIrsaliye && b.eIrsaliye.ettn) return [{ ad: '🚚 İrsaliye ' + b.eIrsaliye.no, tik: () => { eIrsaliyeGoster(b); return false; } }];
  if ((b.irsaliyeRef || []).length) return [];   // malı zaten irsaliyeyle sevk edildi
  return [{ ad: '🚚 e-İrsaliye', tik: async () => { setTimeout(() => eIrsaliyePencere(b), 50); return true; } }];
}

function irsaliyeOku(xml) {
  const d = new DOMParser().parseFromString(xml, 'application/xml');
  if (d.getElementsByTagName('parsererror').length) throw new Error('irsaliye XML okunamadı');
  const ilk = (k, ad) => { const x = k && k.getElementsByTagNameNS('*', ad)[0]; return x ? x.textContent.trim() : ''; };
  const kok = d.documentElement, dogrudan = ad => { const x = [...kok.children].find(c => c.localName === ad); return x ? x.textContent.trim() : ''; };
  const sup = [...kok.children].find(x => x.localName === 'DespatchSupplierParty');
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
  const satirlar = [...kok.children].filter(x => x.localName === 'DespatchLine').map(l => {
    const q = l.getElementsByTagNameNS('*', 'DeliveredQuantity')[0], item = [...l.children].find(x => x.localName === 'Item');
    const kod = item ? (ilk([...item.children].find(x => x.localName === 'SellersItemIdentification'), 'ID') || ilk([...item.children].find(x => x.localName === 'BuyersItemIdentification'), 'ID')) : '';
    return { aciklama: ilk(item, 'Name') || 'Mal', kod, miktar: parseFloat(q ? q.textContent : '0') || 0, birim: BIRIM_AD[(q && q.getAttribute('unitCode')) || ''] || 'Adet' };
  });
  return { no: dogrudan('ID'), ettn: dogrudan('UUID'), tarih: dogrudan('IssueDate'), tip: dogrudan('DespatchAdviceTypeCode'), taraf, satirlar,
    sevkTarih: ilk(kok, 'ActualDespatchDate'), plaka: ilk(kok, 'LicensePlateID') };
}
async function eGelenIrsaliyeIndir(k) {
  const istek = eIrsaliyeIstek('belge');
  Object.assign(istek, { ettn: k.ettn, belgeNo: k.no, bicim: 'UBL', yon: 'gelen' });
  const r = await eKopru(istek);
  if (!r.ok || !r.icerik) throw new Error(r.hata || 'irsaliye indirilemedi');
  return new TextDecoder().decode(Uint8Array.from(atob(r.icerik), ch => ch.charCodeAt(0)));
}
async function gelenIrsaliyeCari(u, k) {
  let cari = DB.cariler.find(c => u.taraf.vkn && c.vkn === u.taraf.vkn);
  if (!cari) cari = await kayitYaz('cariler', { kod: yeniCariKodu(), ad: u.taraf.unvan || k.unvan || u.taraf.vkn, tur: 'tedarikci', vkn: u.taraf.vkn,
    vergiDairesi: u.taraf.vergiDairesi, adres: u.taraf.adres, il: u.taraf.il, ilce: u.taraf.ilce, tel: u.taraf.tel, eposta: u.taraf.eposta, acilis: 0 });
  return cari;
}
const irsaliyeUrunBul = s => DB.urunler.find(y => !y.arsiv && (kucuk(y.ad) === kucuk(s.aciklama) || (s.kod && (y.kod === s.kod || y.barkod === s.kod))));
const gelenIrsaliyeStokta = ettn => (DB.stokHareketleri || []).filter(h => !h.iptal && h.irsaliyeEttn === ettn);
const gelenIrsaliyeFatura = ettn => DB.belgeler.find(b => !b.iptal && (b.irsaliyeEttn || []).includes(ettn));
async function gelenIrsaliyeStogaAl(k) {
  const u = irsaliyeOku(await eGelenIrsaliyeIndir(k));
  const cari = await gelenIrsaliyeCari(u, k), depo = H.varsayilanDepo(DB);
  const eslesme = u.satirlar.filter(s => s.miktar > 0).map(s => ({ s, urun: irsaliyeUrunBul(s) }));
  const yeniUrun = eslesme.filter(x => !x.urun);
  if (yeniUrun.length && !(await onay(yeniUrun.length + ' satır kayıtlı bir ürünle eşleşmedi (' + yeniUrun.slice(0, 3).map(x => x.s.aciklama).join(', ') + (yeniUrun.length > 3 ? '…' : '') + '). Yeni ürün olarak açılsın mı?', 'Aç')))
    throw new Error('Vazgeçildi — ürünleri Ürün / Hizmet ekranında açıp yeniden deneyin');
  for (const x of yeniUrun) x.urun = await kayitYaz('urunler', { kod: x.s.kod || '', ad: x.s.aciklama, birim: x.s.birim, tur: 'urun', kdv: varsayilanKdv(), satisFiyat: 0, alisFiyat: 0 });
  for (const x of eslesme) await kayitYaz('stokHareketleri', { tur: 'giris', tarih: u.sevkTarih || u.tarih || bugun(), urunId: x.urun._id, depoId: depo, miktar: x.s.miktar,
    birimMaliyet: null, no: u.no, aciklama: 'Gelen e-İrsaliye ' + u.no + ' · ' + cari.ad, irsaliyeEttn: u.ettn || k.ettn, irsaliyeNo: u.no, cariId: cari._id });
  return { u, adet: eslesme.length };
}
async function gelenIrsaliyeFaturaAc(k) {
  const u = irsaliyeOku(await eGelenIrsaliyeIndir(k));
  const cari = await gelenIrsaliyeCari(u, k);
  const b = Object.assign(yeniBelge('alis'), { cariId: cari._id, tarih: bugun(), aciklama: 'e-İrsaliye ' + u.no, irsaliyeEttn: [u.ettn || k.ettn], irsaliyeNo: [u.no],
    satirlar: u.satirlar.filter(s => s.miktar > 0).map(s => { const x = irsaliyeUrunBul(s); return { urunId: x ? x._id : '', aciklama: x ? x.ad : s.aciklama, miktar: s.miktar, birim: s.birim, fiyat: x ? +x.alisFiyat || 0 : 0, kdv: x ? +x.kdv || 0 : varsayilanKdv() }; }) });
  belgeForm(b);
}

EKRANLAR.gelenirsaliye = {
  menu: 'edonusum',
  ciz(k) {
    const goruntule = async x => {
      const w = eBosPencere(); if (!w) return;
      try { await eGoruntule(await eGelenIrsaliyeIndir(x), w); } catch (e) { w.close(); bildir(e.message, 'hata'); }
    };
    const islemler = x => {
      const stok = gelenIrsaliyeStokta(x.ettn), fat = gelenIrsaliyeFatura(x.ettn), d = [];
      const dugmeIs = (ad, f, sinif) => el('button', { type: 'button', class: 'dugme' + (sinif ? ' ' + sinif : ''), onclick: async e => {
        e.stopPropagation(); const t = e.currentTarget, eski = t.textContent; t.disabled = true; t.textContent = '…';
        try { await f(); } catch (h) { bildir(h.message, 'hata'); }
        finally { t.disabled = false; t.textContent = eski; }
      } }, ad);
      if (fat) d.push(el('button', { type: 'button', class: 'dugme', onclick: () => belgeForm(fat) }, 'Faturası ' + fat.no + ' ✓'));
      else {
        if (!izleyiciMi()) d.push(stok.length ? el('span', { class: 'rozet yesil', title: 'Faturası gelince stok faturayla yürür' }, 'Stokta ✓')
          : dugmeIs('Stoğa al', async () => { const s = await gelenIrsaliyeStogaAl(x); bildir(s.adet + ' kalem stoğa girdi (irsaliye ' + s.u.no + ')', 'iyi'); getir(); }, 'ana'));
        if (!izleyiciMi()) d.push(dugmeIs('Alış faturası aç', () => gelenIrsaliyeFaturaAc(x)));
      }
      d.push(dugmeIs('Görüntüle', () => goruntule(x)));
      if (gelenYanitaAcik(x) && !izleyiciMi()) for (const [ad, kabul] of [['Kabul', true], ['Red', false]]) d.push(dugmeIs(ad, async () => {
        let aciklama = '';
        if (kabul) { if (!(await onay(x.no + ' irsaliyesi kabul edilsin mi? Yanıt geri alınamaz.', 'Kabul'))) return; }
        else {
          const neden = el('input', { type: 'text', placeholder: 'Red nedeni' });
          aciklama = await pencere('İrsaliyeyi Reddet', el('div', { class: 'form' }, el('p', null, x.no + ' reddedilecek. Yanıt geri alınamaz.'), alan('Neden', neden)),
            [{ ad: 'Vazgeç' }, { ad: 'Reddet', tur: 'tehlike ana', tik: () => { if (!neden.value.trim()) { bildir('Red nedeni yazın', 'hata'); return false; } return neden.value.trim(); } }]);
          if (!aciklama) return;
        }
        const i = eIrsaliyeIstek(kabul ? 'kabul' : 'red');
        Object.assign(i, { ettn: x.ettn, belgeNo: x.no, aciklama, aliciVkn: x.gonderenVkn || '' });
        const g = await eKopru(i);
        if (!g.ok) throw new Error(g.hata || 'yanıt gönderilemedi');
        bildir(kabul ? 'İrsaliye kabul edildi' : 'İrsaliye reddedildi', 'iyi'); getir();
      }, kabul ? '' : 'tehlike'));
      return el('span', { class: 'dugmeler' }, d);
    };
    const getir = edGelenEkrani(k, { baslik: 'Gelen e-İrsaliyeler', sekme: 'girsaliye', istek: () => eIrsaliyeIstek('gelen'),
      tabloCiz: liste => {
        const kolonlar = [{ ad: 'Tarih', al: x => x.tarih, tur: 'tarih' }, { ad: 'İrsaliye no', al: x => x.no },
          { ad: 'Gönderen', al: x => x.unvan || x.gonderenVkn, sinif: 'uzun', mobil: 'mobil-kimlik' },
          { ad: 'Durum', al: x => gelenDurumAd(x) }, { ad: 'İşlem', al: () => '', ciz: islemler, mobil: 'mobil-islemler', siralama: false }];
        const t = tablo({ kolonlar, satirlar: liste, satirTik: goruntule, bos: 'Bu tarih aralığında gelen e-İrsaliye yok.' });
        t.classList.add('calisma-liste', 'ed-liste');
        return [el('p', { class: 'liste-not' }, liste.filter(x => gelenIrsaliyeStokta(x.ettn).length || gelenIrsaliyeFatura(x.ettn)).length + ' irsaliye işlendi'), t];
      } });
  }
};
