'use strict';

EKRANLAR.smm = { menu: 'satislar', ciz: k => belgeListesi(k, 'smm') };
const EB_SMM_RED = ['edmbilisim'];
const smmBekleyenMi = b => H.smmMi(b) && !b.iptal && !(b.eBelge && b.eBelge.no);
const smmVarsayilanStopaj = c => String((c || {}).vkn || '').replace(/\D/g, '').length === 10 ? H.SMM_STOPAJ : 0;

function eSmmXml(b, eb) {
  const t = H.belgeTutarK(b), st = (t.kesintiler || {}).stopaj || 0, oran = +((b.kesinti || {}).stopaj) || 0;
  let x = eFaturaXml(b, { tur: 'eArsiv', no: eb.no, ettn: eb.ettn, istisnaKod: eb.istisnaKod });
  const stopajAlt = st ? `
    <cac:TaxSubtotal><cbc:TaxableAmount currencyID="TRY">${paraX(t.net)}</cbc:TaxableAmount><cbc:TaxAmount currencyID="TRY">${paraX(st)}</cbc:TaxAmount>
      <cbc:Percent>${oranX(oran)}</cbc:Percent><cac:TaxCategory><cac:TaxScheme><cbc:Name>GV STOPAJI</cbc:Name><cbc:TaxTypeCode>0003</cbc:TaxTypeCode></cac:TaxScheme></cac:TaxCategory></cac:TaxSubtotal>` : '';
  if (st) {
    const bas = x.indexOf('<cac:TaxTotal><cbc:TaxAmount currencyID="TRY">', x.lastIndexOf('</cac:AccountingCustomerParty>'));
    const son = x.indexOf('</cac:TaxTotal>', bas);
    if (bas < 0 || son < 0) throw new Error('e-SMM: belge vergi toplamı bulunamadı');
    x = x.slice(0, bas) + x.slice(bas, son).replace(/^<cac:TaxTotal><cbc:TaxAmount currencyID="TRY">[\d.]+<\/cbc:TaxAmount>/, `<cac:TaxTotal><cbc:TaxAmount currencyID="TRY">${paraX(t.kdv + st)}</cbc:TaxAmount>`) + stopajAlt + '\n  ' + x.slice(son);
  }
  x = x.replace('<cbc:CustomizationID>TR1.2</cbc:CustomizationID>', '<cbc:CustomizationID>TR1.2.1</cbc:CustomizationID>')
    .replace('<cbc:ProfileID>EARSIVFATURA</cbc:ProfileID>', '<cbc:ProfileID>EARSIVBELGE</cbc:ProfileID>')
    .replace(/<cbc:InvoiceTypeCode>[A-Z]+<\/cbc:InvoiceTypeCode>/, '<cbc:InvoiceTypeCode>SERBESTMESLEKMAKBUZU</cbc:InvoiceTypeCode>' +
      (st ? `\n  <cbc:Note>${xmlK('GV stopajı %' + String(oran).replace('.', ',') + ': ' + paraK(st) + ' TL — tahsil edilen ' + paraK(t.toplam) + ' TL (' + tutarYazi(t.toplam / 100) + ')')}</cbc:Note>` : ''))
    .replace(/<cbc:PayableAmount currencyID="TRY">[\d.]+<\/cbc:PayableAmount>/, `<cbc:PayableAmount currencyID="TRY">${paraX(t.toplam)}</cbc:PayableAmount>`);
  return x;
}

function eSmmEksikler(b) {
  const a = DB.ayar, c = bul('cariler', b.cariId) || {}, e = [];
  if (!a.firmaAdi || !a.vergiDairesi || !a.adres || !a.il || !a.ilce) e.push('Ayarlar → Firma: unvan, vergi dairesi, adres, il ve ilçe');
  if (!b.cariId) e.push('Müşteri seçilmemiş');
  const v = String(c.vkn || '').replace(/\D/g, '');
  if (v && v.length !== 10 && v.length !== 11) e.push('Müşterinin vergi no 10, TCKN 11 hane olmalı');
  if (+((b.kesinti || {}).stopaj) > 0 && !v) e.push('Stopaj kesildiyse müşterinin vergi numarası gerekli (stopajı o beyan eder)');
  if (b.cariId && !c.il) e.push('Müşterinin ili (cari kartında)');
  if (b.tevkifatKod && !eTevkifatGecerli(b.tevkifatKod, b.tevkifatOran)) e.push('Tevkifat kodu / oranı GİB listesinde yok');
  if (!(b.satirlar || []).length) e.push('Makbuzda satır yok');
  return e;
}

async function eSmmPencere(b) {
  const eks = eSmmEksikler(b), T = H.belgeTutarK(b), c = bul('cariler', b.cariId) || {}, A = eAyar();
  const portalNo = el('input', { type: 'text', placeholder: 'Örn. ESM2026000000001', maxlength: 16 });
  const portalEttn = el('input', { type: 'text', placeholder: 'ETTN (isteğe bağlı)' });
  const xmlIndir = async () => {
    await eXsltGetir();
    const eb = { no: eSiradakiNo('eSmm', b.tarih.slice(0, 4)), ettn: ublUuid() };
    dosyaIndir(eb.no + '.xml', eSmmXml(b, eb), 'application/xml');
  };
  const sonuc = await pencere('e-Serbest Meslek Makbuzu', el('div', { class: 'form' },
    el('p', null, el('b', null, c.ad || '—'), ' · ' + (b.no || '') + ' · ' + tarihG(b.tarih)),
    el('p', null, 'Brüt ' + paraK(T.net) + ' + KDV ' + paraK(T.kdv) + (T.tevk ? ' − tevkifat ' + paraK(T.tevk) : '') + (T.kesinti ? ' − GV stopajı ' + paraK(T.kesinti) : '') + ' = tahsil edilecek ', el('b', null, paraK(T.toplam) + ' ₺')),
    eks.length ? el('div', { class: 'hata-kutu' }, el('b', null, 'Eksik bilgi:'), el('ul', null, eks.map(x => el('li', null, x)))) : null,
    EB_SMM_RED.includes(A.entegrator) ? el('p', { class: 'uyari-kutu' }, (EB_ENT_AD[A.entegrator] || 'Entegratörünüz') + ' e-SMM\'yi e-Arşiv servisinden almıyor (ayrı e-SMM hizmeti). Makbuzu ' + (EB_ENT_AD[A.entegrator] || 'entegratör') + ' portalında kesin, numarasını aşağıya yazın. XML indir ile bilgileri kontrol edebilirsiniz.') :
    el('fieldset', null, el('legend', null, '1 · Entegratörle gönder'),
      el('p', { class: 'aciklama' }, 'Makbuz UBL olarak (e-Arşiv altyapısı, EARSIVBELGE / SERBESTMESLEKMAKBUZU) ' + (EB_ENT_AD[A.entegrator] || 'entegratöre') + ' gönderilir — ' +
        (A.ortam === 'PROD' ? 'CANLI ortam, geri alınamaz.' : 'DENEME (TEST) ortamı.') + ' Entegratörünüz e-SMM\'yi bu yoldan almıyorsa hata döner; o zaman 2. yolu kullanın.')),
    el('fieldset', null, el('legend', null, '2 · Portalda kestim, numarasını yaz'),
      el('p', { class: 'aciklama' }, 'e-SMM\'yi entegratör ya da GİB e-Arşiv portalında kestiyseniz numarasını girin: makbuz "e-SMM düzenlendi" olarak işaretlenir.'),
      el('div', { class: 'satir2' }, alan('e-SMM numarası', portalNo), alan('ETTN', portalEttn)))),
  [{ ad: 'XML indir', tik: async () => { try { await xmlIndir(); } catch (e) { bildir(e.message, 'hata'); } return false; } },
   { ad: 'Vazgeç' },
   { ad: '✓ Numarayı kaydet', tik: async () => {
     const no = portalNo.value.trim().toUpperCase();
     if (!/^[A-Z0-9]{3}\d{13}$/.test(no)) throw new Error('e-SMM numarası 3 harf/rakam seri + 13 rakam olmalı (16 karakter)');
     const et = portalEttn.value.trim();
     if (et && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(et)) throw new Error('ETTN biçimi geçersiz');
     b.eBelge = { tur: 'eSmm', no, ettn: et, elle: true, ortam: 'ELLE', tarih: new Date().toISOString(), durum: 'Portalda düzenlendi' };
     await kayitYaz('belgeler', b); bildir('e-SMM numarası kaydedildi: ' + no, 'iyi'); return 'tamam';
   } },
   ...(EB_SMM_RED.includes(A.entegrator) ? [] : [{ ad: '📤 Entegratöre gönder', tur: 'ana', tik: async () => {
     if (!A.entegrator) throw new Error('Ayarlar → e-Dönüşüm: entegratör seçilmemiş');
     if (eks.length) throw new Error('Önce eksik bilgileri tamamlayın: ' + eks[0]);
     if (A.ortam === 'PROD' && !(await onay('e-SMM CANLI ortamda gönderilecek ve geri alınamaz. Devam edilsin mi?', 'Gönder'))) return false;
     await eTestParolaHazirla(); await eXsltGetir();
     const eb = { tur: 'eSmm', no: eSiradakiNo('eSmm', b.tarih.slice(0, 4)), ettn: ublUuid() };
     const xml = eSmmXml(b, eb);
     const istek = eIstek('gonder', 'eSmm');
     Object.assign(istek, { belgeNo: eb.no, ettn: eb.ettn, aliciVkn: String(c.vkn || '').replace(/\D/g, '') || NIHAI_TCKN, aliciEposta: c.eposta || '',
       gonderimTipi: A.gonderimTipi || 'ELEKTRONIK', tutar: String(T.toplam / 100), xml });
     const r = await eKopru(istek);
     if (!r.ok) throw new Error('Entegratör kabul etmedi: ' + (r.hata || 'bilinmeyen hata') + ' — makbuzu portalda kesip numarasını "2" ile yazabilirsiniz.');
     b.eBelge = { tur: 'eSmm', no: r.no || eb.no, ettn: r.ettn || eb.ettn, entegrator: istek.entegrator, ortam: istek.ortam, tarih: new Date().toISOString(),
       durum: EB_TASLAKLI.includes(istek.entegrator) ? 'Taslak' : 'Gönderildi', mesaj: r.mesaj || '' };
     await kayitYaz('belgeler', b); bildir('e-SMM gönderildi: ' + b.eBelge.no, 'iyi'); return 'tamam';
   } }])], { genis: true });
  if (sonuc === 'tamam') ciz();
}

function eSmmDugmeleri(b, yeni) {
  if (yeni) return [];
  const eb = b.eBelge, ic = f => async () => { try { await f(b); ciz(); } catch (e) { bildir(e.message, 'hata'); } return false; };
  if (!eb || !eb.no) return izleyiciMi() ? [] : [{ ad: '📤 e-SMM', tik: async () => { setTimeout(() => eSmmPencere(b), 50); return true; } }];
  if (eb.elle) return [];
  const d = [{ ad: '📄 Resmî Görüntü', tik: ic(eResmiGoster) }, { ad: 'Durum', tik: ic(eDurumSor) }];
  if (!b.iptal && EB_IPTAL_EDER.includes(eb.entegrator)) d.push({ ad: 'İptal', tur: 'tehlike', tik: ic(eIptal) });
  return d;
}

function smmYazdir(b) {
  const w = window.open('', '_blank');
  if (!w) { bildir('Açılır pencere engellendi', 'hata'); return; }
  w.document.write(smmHtml(b)); w.document.close();
}
function smmHtml(b) {
  const a = DB.ayar, c = bul('cariler', b.cariId) || {}, t = H.belgeTutarK(b), oran = +((b.kesinti || {}).stopaj) || 0, k = s => xmlK(String(s == null ? '' : s));
  const no = (b.eBelge && b.eBelge.no) || b.no;
  const sat = (b.satirlar || []).map((s, i) => { const st = H.satirTutar(s); return `<tr><td>${i + 1}</td><td>${k(s.aciklama)}</td><td class="s">%${k(s.kdv)}</td><td class="s">${paraK(st.net)}</td></tr>`; }).join('');
  const kdvO = [...new Set((b.satirlar || []).map(s => +s.kdv || 0))].join(' / ');
  const satir = (ad, tutar, ek) => `<tr${ek ? ' class="' + ek + '"' : ''}><td>${ad}</td><td class="s">${tutar}</td></tr>`;
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Serbest Meslek Makbuzu ${k(no)}</title>
<style>body{font:12px/1.45 "Segoe UI",Arial,sans-serif;margin:24px;color:#111}h1{font-size:18px;margin:0 0 6px;color:${faturaRenk()}}.ust{display:flex;justify-content:space-between;gap:20px;border-bottom:2px solid ${faturaRenk()};padding-bottom:10px}
table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border-bottom:1px solid #ddd;padding:5px 6px;text-align:left}th{background:#f1f4f2}.s{text-align:right}.top{width:380px;margin-left:auto}
.genel td{font-weight:700;font-size:14px;border-top:2px solid #111}.kutu{border:1px solid #bbb;border-radius:6px;padding:8px 10px;margin-top:12px}.imza{display:flex;justify-content:space-around;margin-top:48px}@media print{body{margin:10mm}}</style></head><body>
<div class="ust"><div><h1>${k(a.firmaAdi || '')}</h1>${k(a.adres || '')}<br>${k([a.ilce, a.il].filter(Boolean).join(' / '))}<br>${k(a.vergiDairesi || '')} V.D. · ${String(a.vkn || '').length === 11 ? 'TCKN' : 'VKN'} ${k(a.vkn || '')}</div>
<div style="text-align:right"><h1>${b.eBelge && b.eBelge.no ? 'e-' : ''}SERBEST MESLEK MAKBUZU</h1>No: <b>${k(no)}</b><br>Tarih: ${tarihG(b.tarih)}${b.eBelge && b.eBelge.ettn ? '<br><small>ETTN ' + k(b.eBelge.ettn) + '</small>' : ''}</div></div>
<div class="kutu"><small>HİZMETİ ALAN</small><br><b>${k(c.ad || '')}</b>${c.vkn ? ' · ' + (String(c.vkn).length === 11 ? 'TCKN ' : 'VKN ') + k(c.vkn) : ''}${c.vergiDairesi ? ' · ' + k(c.vergiDairesi) + ' V.D.' : ''}<br>${k([c.adres, c.ilce, c.il].filter(Boolean).join(', '))}</div>
<table><thead><tr><th>#</th><th>Hizmetin açıklaması</th><th class="s">KDV</th><th class="s">Brüt ücret</th></tr></thead><tbody>${sat}</tbody></table>
<table class="top">${satir('Brüt ücret', paraK(t.net))}${t.kesinti ? satir('Gelir vergisi stopajı (%' + k(String(oran).replace('.', ',')) + ')', '−' + paraK(t.kesinti)) : ''}
${satir('Net ücret', paraK(t.net - (t.kesinti || 0)))}${satir('KDV (%' + k(kdvO) + ')', paraK(t.kdv))}${t.tevk ? satir('KDV tevkifatı (' + k(b.tevkifatKod) + ' — ' + k(b.tevkifatOran / 10) + '/10)', '−' + paraK(t.tevk)) : ''}
${satir('Tahsil edilen', paraK(t.toplam) + ' ₺', 'genel')}</table>
<p>${k(tutarYazi(t.toplam / 100))}</p>${b.aciklama ? '<p>' + k(b.aciklama) + '</p>' : ''}
${t.kesinti ? '<p><small>Gelir vergisi stopajı hizmeti alan tarafından kesilip muhtasar beyannameyle beyan edilir (GVK 94/2-b).</small></p>' : ''}
<div class="imza"><div>Tahsil eden<br><br>…………………</div><div>Ödeyen<br><br>…………………</div></div>
<script>window.onload=()=>setTimeout(()=>print(),200)</script></body></html>`;
}
