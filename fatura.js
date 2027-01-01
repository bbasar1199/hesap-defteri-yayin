'use strict';

const _BIR = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
const _ON = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan'];
const _BOLUK = ['', 'bin', 'milyon', 'milyar', 'trilyon'];
function _ucBasamak(n) {
  const y = Math.floor(n / 100), o = Math.floor((n % 100) / 10), b = n % 10, w = [];
  if (y) w.push((y > 1 ? _BIR[y] + ' ' : '') + 'yüz');
  if (o) w.push(_ON[o]);
  if (b) w.push(_BIR[b]);
  return w.join(' ');
}
function sayiYazi(n) {
  n = Math.floor(Math.abs(n));
  if (!n) return 'sıfır';
  const parca = [];
  for (let i = 0; n > 0; i++, n = Math.floor(n / 1000)) {
    const u = n % 1000;
    if (!u) continue;
    parca.unshift(i === 1 && u === 1 ? 'bin' : _ucBasamak(u) + (i ? ' ' + _BOLUK[i] : ''));
  }
  return parca.join(' ');
}
function tutarYazi(tl) {
  const k = H.kurus(tl), lira = Math.floor(Math.abs(k) / 100), kr = Math.abs(k) % 100;
  const ilk = s => s.charAt(0).toLocaleUpperCase('tr') + s.slice(1);
  return 'Yalnız ' + ilk(sayiYazi(lira)) + ' TL' + (kr ? ' ' + ilk(sayiYazi(kr)) + ' Kr' : '');
}

const _kac = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function faturaIbanlar() {
  if (DB.ayar.faturaIban === false) return [];
  return DB.hesaplar.filter(h => h.tur === 'banka' && !h.arsiv && String(h.iban || '').replace(/\s/g, '').length >= 16);
}
const FATURA_SABLON = { modern: 'Modern (renkli başlık)', klasik: 'Klasik (çizgili)', sade: 'Sade (siyah-beyaz)' };
const faturaRenk = () => /^#[0-9a-fA-F]{6}$/.test(DB.ayar.faturaRenk || '') ? DB.ayar.faturaRenk : '#1658c9';
const faturaSablon = () => FATURA_SABLON[DB.ayar.faturaSablon] ? DB.ayar.faturaSablon : 'modern';
function faturaHtml(b, sec) {
  sec = sec || {};
  const sablon = FATURA_SABLON[sec.sablon] ? sec.sablon : faturaSablon(), renk = sablon === 'sade' ? '#111111' : /^#[0-9a-fA-F]{6}$/.test(sec.renk || '') ? sec.renk : faturaRenk();
  const a = DB.ayar, c = bul('cariler', b.cariId) || {}, tTL = H.belgeTutarK(b), t = tTL.doviz || tTL, pb = tTL.doviz ? ' ' + _kac(tTL.pb) : ' ₺';
  const kirilim = H.belgeKdvKirilim(b);
  const iskT = (b.satirlar || []).reduce((x, s) => x + H.satirTutar(s).isk, 0);
  const eb = b.eBelge || {};
  const baslik = b.tur === 'teklif' ? 'FİYAT TEKLİFİ' : b.tur === 'siparis' ? 'SİPARİŞ FORMU' : b.tur === 'alissiparis' ? 'SATIN ALMA SİPARİŞİ' : b.altTur === 'alis' ? 'ALIŞ FATURASI'
    : eb.ettn ? (eb.tur === 'eArsiv' ? 'e-ARŞİV FATURA' : 'e-FATURA') : (H.iadeMi(b) ? 'İADE FATURASI' : 'FATURA');
  const vadeAd = b.tur === 'teklif' ? 'Geçerlilik' : b.tur === 'siparis' || b.tur === 'alissiparis' ? 'Teslim' : 'Vade';
  const iskVar = (b.satirlar || []).some(s => +s.isk);
  const satirlar = (b.satirlar || []).map((s, i) => {
    const st = H.satirTutar(s);
    return `<tr><td class="no">${i + 1}</td><td>${_kac(s.aciklama)}</td><td class="s">${_kac(String(s.miktar).replace('.', ','))} ${_kac(s.birim)}</td>
      <td class="s">${para(s.dahil ? (+s.fiyat || 0) * 100 / (100 + (+s.kdv || 0)) : s.fiyat)}</td>${iskVar ? `<td class="s">${s.isk ? '%' + _kac(s.isk) : ''}</td>` : ''}
      <td class="s">%${_kac(s.kdv)}</td><td class="s">${paraK(st.net)}</td></tr>`;
  }).join('');
  const kdvSatir = Object.entries(kirilim).filter(([, v]) => v.kdv).map(([o, v]) => `<tr><td>KDV %${o} <small>(matrah ${paraK(v.net)})</small></td><td class="s">${paraK(v.kdv)}</td></tr>`).join('');
  const ib = b.tur !== 'gider' && b.tur !== 'alissiparis' ? faturaIbanlar() : [];
  const iletisim = [a.tel ? 'Tel ' + _kac(a.tel) : '', a.eposta ? _kac(a.eposta) : '', a.web ? _kac(a.web) : ''].filter(Boolean).join(' · ');
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>${_kac(baslik + ' ' + (eb.no || b.no))}</title>
<style>
  *{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  body{font:12px/1.5 "Segoe UI",Arial,sans-serif;color:#16202e;margin:28px;--r:${renk}}
  h1{font-size:19px;margin:0 0 3px} small{color:#5d6878}
  .ust{display:flex;justify-content:space-between;gap:24px;align-items:flex-start}
  .firma{max-width:58%} .firma img{max-height:72px;max-width:230px;display:block;margin-bottom:8px}
  .belge{text-align:right;min-width:230px} .belge h1{letter-spacing:.04em}
  .bilgi{margin-left:auto;border-collapse:collapse} .bilgi td{border:0;padding:1px 0 1px 14px;text-align:right} .bilgi td:first-child{color:#5d6878;text-align:left;padding-left:0}
  .alici{margin-top:18px;padding:10px 14px;border-radius:8px} .alici small{display:block;font-size:10px;letter-spacing:.1em;font-weight:700} .alici b{display:block;font-size:14px}
  table.satir{width:100%;border-collapse:collapse;margin-top:16px}
  table.satir th,table.satir td{padding:7px 8px;text-align:left;vertical-align:top} table.satir th{font-size:10.5px;text-transform:uppercase;letter-spacing:.05em}
  table.satir td{border-bottom:1px solid #e3e8ef} .s{text-align:right!important;white-space:nowrap} .no{width:26px;color:#5d6878}
  .alt{display:flex;justify-content:space-between;gap:24px;margin-top:14px;align-items:flex-start}
  .yazi{flex:1;color:#333c4a} .toplam{width:330px;border-collapse:collapse} .toplam td{border:0;padding:4px 8px}
  .genel td{font-size:15px;font-weight:700}
  .kutu{border:1px solid #d5dbe5;border-radius:8px;padding:9px 12px;margin-top:14px} .kutu small{display:block;font-size:10px;letter-spacing:.1em;font-weight:700;margin-bottom:2px}
  .not{margin-top:12px;color:#333c4a} .dip{margin-top:22px;padding-top:8px;border-top:1px solid #d5dbe5;color:#5d6878;font-size:11px;text-align:center}
  body.modern .belge{background:var(--r);color:#fff;padding:14px 18px;border-radius:10px} body.modern .belge .bilgi td:first-child{color:rgba(255,255,255,.78)}
  body.modern .firma h1{color:var(--r)} body.modern .alici{background:#f3f6fb;border-left:4px solid var(--r)} body.modern .alici small{color:var(--r)}
  body.modern table.satir th{background:var(--r);color:#fff} body.modern table.satir th:first-child{border-radius:6px 0 0 6px} body.modern table.satir th:last-child{border-radius:0 6px 6px 0}
  body.modern table.satir tbody tr:nth-child(even) td{background:#f7f9fc}
  body.modern .genel td{background:var(--r);color:#fff} body.modern .genel td:first-child{border-radius:6px 0 0 6px} body.modern .genel td:last-child{border-radius:0 6px 6px 0}
  body.modern .kutu small{color:var(--r)}
  body.klasik .ust{border-bottom:2px solid var(--r);padding-bottom:12px} body.klasik h1{color:var(--r)}
  body.klasik .alici{border:1px solid #b9c0cc} body.klasik table.satir th{background:#eef1f6;border-bottom:1px solid #b9c0cc}
  body.klasik .genel td{border-top:2px solid #16202e}
  body.sade{color:#000} body.sade .ust{border-bottom:1px solid #000;padding-bottom:10px} body.sade .alici{border:1px solid #000;border-radius:0}
  body.sade table.satir th{border-top:1px solid #000;border-bottom:1px solid #000} body.sade table.satir td{border-bottom:1px solid #bbb}
  body.sade .genel td{border-top:1px solid #000;border-bottom:1px solid #000} body.sade .kutu{border-radius:0;border-color:#000} body.sade small,body.sade .no,body.sade .bilgi td:first-child{color:#000}
  @page{margin:12mm} @media print{body{margin:0}}
</style></head><body class="${sablon}">
<div class="ust"><div class="firma">${guvenliLogo(a.logo) ? `<img src="${guvenliLogo(a.logo)}" alt="">` : ''}<h1>${_kac(a.firmaAdi || '')}</h1>${_kac(a.adres || '')}${a.ilce || a.il ? '<br>' + _kac([a.ilce, a.il].filter(Boolean).join(' / ')) : ''}<br>${a.vergiDairesi ? _kac(a.vergiDairesi) + ' V.D. · ' : ''}${a.vkn ? 'VKN/TCKN ' + _kac(a.vkn) : ''}</div>
<div class="belge"><h1>${baslik}</h1><table class="bilgi"><tr><td>${b.tur === 'teklif' ? 'Teklif no' : b.tur === 'siparis' || b.tur === 'alissiparis' ? 'Sipariş no' : 'Fatura no'}</td><td><b>${_kac(eb.no || b.no)}</b></td></tr>
<tr><td>Tarih</td><td>${tarihG(b.tarih)}</td></tr>${b.vade && b.vade !== b.tarih ? `<tr><td>${vadeAd}</td><td>${tarihG(b.vade)}</td></tr>` : ''}
${eb.ettn ? `<tr><td>ETTN</td><td style="font-size:9px">${_kac(eb.ettn)}</td></tr>` : ''}</table></div></div>
<div class="alici"><small>SAYIN</small><b>${_kac(c.ad || '—')}</b>${_kac(c.adres || '')}${c.ilce || c.il ? ' ' + _kac([c.ilce, c.il].filter(Boolean).join(' / ')) : ''}${c.vkn || c.vergiDairesi ? '<br>' : ''}${c.vergiDairesi ? _kac(c.vergiDairesi) + ' V.D. · ' : ''}${c.vkn ? (c.vkn.length === 11 ? 'TCKN ' : 'VKN ') + _kac(c.vkn) : ''}</div>
<table class="satir"><thead><tr><th>#</th><th>Mal / hizmet</th><th class="s">Miktar</th><th class="s">Birim fiyat</th>${iskVar ? '<th class="s">İsk.</th>' : ''}<th class="s">KDV</th><th class="s">Tutar</th></tr></thead><tbody>${satirlar}</tbody></table>
<div class="alt"><div class="yazi">${_kac(tTL.doviz ? 'Yalnız ' + paraK(t.toplam) + pb : tutarYazi(t.toplam / 100))}${b.aciklama ? '<br>' + _kac(b.aciklama) : ''}</div>
<table class="toplam">${iskT ? `<tr><td>Toplam iskonto</td><td class="s">${paraK(iskT)}</td></tr>` : ''}<tr><td>Mal / hizmet toplamı</td><td class="s">${paraK(t.net)}</td></tr>
${kdvSatir}${t.tevk ? `<tr><td>Vergiler dahil toplam</td><td class="s">${paraK(t.brut)}</td></tr><tr><td>KDV tevkifatı (${_kac(b.tevkifatKod)} · %${_kac(b.tevkifatOran)}) — alıcı öder</td><td class="s">−${paraK(t.tevk)}</td></tr>` : ''}<tr class="genel"><td>ÖDENECEK TUTAR</td><td class="s">${paraK(t.toplam)}${pb}</td></tr>${tTL.doviz ? `<tr><td>TL karşılığı (TCMB kur ${String(tTL.kur).replace('.', ',')})</td><td class="s">${paraK(tTL.toplam)} ₺</td></tr>` : ''}</table></div>
${ib.length ? `<div class="kutu"><small>BANKA HESAPLARIMIZ</small>${ib.map(h => _kac(h.ad) + ' · <b>' + _kac(h.iban) + '</b>').join('<br>')}</div>` : ''}
${a.faturaNot && b.tur !== 'gider' && b.tur !== 'alissiparis' ? `<p class="not">${_kac(a.faturaNot).replace(/\n/g, '<br>')}</p>` : ''}
${iletisim ? `<div class="dip">${iletisim}</div>` : ''}
${sec.yazdir === false ? '' : '<script>window.onload=()=>setTimeout(()=>print(),200)</script>'}</body></html>`;
}
function faturaYazdir(b) {
  const w = window.open('', '_blank');
  if (!w) { bildir('Açılır pencere engellendi — tarayıcıda bu siteye izin verin', 'hata'); return; }
  w.document.write(faturaHtml(b)); w.document.close();
}
