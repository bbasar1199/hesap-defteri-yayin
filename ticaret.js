'use strict';

const fiyatListeleri = () => Array.isArray(DB.ayar.fiyatListeleri) ? DB.ayar.fiyatListeleri : [];
const oranYaz = o => !+o ? 'liste fiyatı' : '%' + String(Math.abs(o)).replace('.', ',') + (o < 0 ? ' indirimli' : ' zamlı');
function htmlYazdir(html) {
  const w = window.open('', '_blank');
  if (!w) { bildir('Açılır pencere engellendi — tarayıcıda bu siteye izin verin', 'hata'); return; }
  w.document.write(html.replace('</body>', '<script>window.onload=()=>setTimeout(()=>print(),250)</' + 'script></body>')); w.document.close();
}

async function fiyatListeForm() {
  if (izleyiciMi()) { bildir('Salt okunur kullanıcısınız', 'hata'); return; }
  const satirlar = fiyatListeleri().map(l => Object.assign({}, l));
  const govde = el('div', { class: 'fl-liste' });
  const sayi = id => DB.cariler.filter(c => c.fiyatListe === id).length;
  const ciz_ = () => govde.replaceChildren(...(satirlar.length ? satirlar.map((l, i) => {
    const ad = el('input', { type: 'text', value: l.ad || '', placeholder: 'Örn. Bayi, Toptan', 'aria-label': 'Liste adı' });
    const oran = el('input', { type: 'text', inputmode: 'decimal', class: 'sayi', value: l.oran ? String(l.oran).replace('.', ',') : '', placeholder: '0', 'aria-label': 'Satış fiyatına göre fark %' });
    ad.addEventListener('input', () => { l.ad = ad.value.trim(); }); oran.addEventListener('input', () => { l.oran = H.sayiCoz(oran.value); });
    return el('div', { class: 'fl-satir' }, ad, oran, el('small', null, sayi(l.id) + ' cari'),
      el('button', { type: 'button', class: 'ikon-d sil', title: 'Listeyi sil', 'aria-label': 'Listeyi sil', onclick: async () => {
        if (sayi(l.id) && !(await onay('"' + l.ad + '" listesi ' + sayi(l.id) + ' caride seçili. Silinirse bu cariler normal satış fiyatını alır. Silinsin mi?', 'Sil', true))) return;
        satirlar.splice(i, 1); ciz_();
      } }, '×'));
  }) : [el('p', { class: 'aciklama' }, 'Henüz liste yok. Örneğin "Bayi" adında, %-10 farklı bir liste ekleyin.')]));
  const kaydet = async () => {
    for (const l of satirlar) {
      if (!l.ad) throw new Error('Liste adını yazın');
      if (!(l.oran > -100 && l.oran <= 1000)) throw new Error(l.ad + ': fark -100 ile 1000 arasında olmalı');
    }
    if (new Set(satirlar.map(l => kucuk(l.ad))).size !== satirlar.length) throw new Error('İki liste aynı adı taşıyamaz');
    await ayarYaz({ fiyatListeleri: satirlar.map(l => ({ id: l.id, ad: l.ad, oran: +l.oran || 0 })) });
  };
  ciz_();
  await pencere('Fiyat listeleri', el('div', { class: 'form' },
    el('p', { class: 'aciklama' }, 'Fark, ürün kartındaki satış fiyatına uygulanır: -10 yazarsanız %10 indirimli olur. Cari kartında listeyi seçince faturaya fiyat kendiliğinden o listeden gelir.'),
    el('div', { class: 'fl-satir fl-baslik' }, el('small', null, 'Liste adı'), el('small', null, 'Fark %'), el('small', null, 'Kullanan'), el('span')), govde,
    el('div', null, dugme('+ Liste ekle', () => { satirlar.push({ id: yeniId(), ad: '', oran: 0 }); ciz_(); govde.lastChild.querySelector('input').focus(); }))),
  [{ ad: 'Vazgeç' }, { ad: 'Kaydet ve ürün fiyatlarını aç', tik: async () => { await kaydet(); if (!satirlar.length) throw new Error('Önce bir liste ekleyin'); setTimeout(fiyatListeUrunler, 60); return true; } },
    { ad: 'Kaydet', tur: 'ana', tik: async () => { await kaydet(); bildir('Fiyat listeleri kaydedildi', 'iyi'); ciz(); } }]);
}
async function fiyatListeUrunler() {
  const listeler = fiyatListeleri(), degisen = new Map(), SINIR = 150;
  const ara = el('input', { type: 'search', placeholder: 'Ürün adı, kod veya barkod', 'data-kirletmez': '1', 'data-enter-yok': '1' });
  const govde = el('tbody'), bilgi = el('p', { class: 'aciklama' });
  const ozel = (u, l) => { const k = u._id + '|' + l.id; return degisen.has(k) ? degisen.get(k).deger : +((u.fiyatlar || {})[l.id]) || 0; };
  const ciz_ = () => {
    const a = kucuk(ara.value.trim());
    const us = DB.urunler.filter(u => !u.arsiv && (!a || kucuk([u.ad, u.kod, u.barkod].join(' ')).includes(a))).sort((x, y) => x.ad.localeCompare(y.ad, 'tr'));
    bilgi.textContent = us.length > SINIR ? 'İlk ' + SINIR + ' / ' + us.length + ' ürün gösteriliyor; aradığınızı yukarıya yazın.' : us.length + ' ürün / hizmet';
    govde.replaceChildren(...us.slice(0, SINIR).map(u => el('tr', null, el('td', null, u.ad), el('td', { class: 'sag' }, para(u.satisFiyat || 0)),
      listeler.map(l => {
        const hesap = H.listeFiyat({ fiyatListeleri: [l] }, Object.assign({}, u, { fiyatlar: null }), { fiyatListe: l.id }).fiyat;
        const k = binlikBagla(el('input', { type: 'text', inputmode: 'decimal', class: 'sayi', value: ozel(u, l) ? para(ozel(u, l)) : '', placeholder: para(hesap), 'aria-label': u.ad + ' — ' + l.ad }));
        k.addEventListener('input', () => degisen.set(u._id + '|' + l.id, { u: u._id, l: l.id, deger: H.yuv(H.sayiCoz(k.value)) }));
        return el('td', null, k);
      }))));
  };
  ara.addEventListener('input', ciz_); ciz_();
  await pencere('Listelere göre ürün fiyatları', el('div', { class: 'form' },
    el('p', { class: 'aciklama' }, 'Gri yazan fiyat yüzdeden hesaplanır. Bir ürüne özel fiyat vermek isterseniz kutuya yazın; silerseniz yeniden hesaplanan fiyata döner. KDV hariç ₺.'),
    ara, bilgi, el('div', { class: 'tablo-kap fl-tablo' }, el('table', { class: 'liste' }, el('thead', null, el('tr', null, el('th', null, 'Ürün'), el('th', { class: 'sag' }, 'Satış fiyatı'), listeler.map(l => el('th', { class: 'sag' }, l.ad + ' (' + oranYaz(l.oran) + ')')))), govde))),
  [{ ad: 'Vazgeç' }, { ad: 'Kaydet', tur: 'ana', tik: async () => {
    const n = degisen.size ? await topluDegistir('urunler', u => {
      let d = false;
      for (const l of listeler) {
        const x = degisen.get(u._id + '|' + l.id); if (!x) continue;
        const eski = +((u.fiyatlar || {})[l.id]) || 0; if (eski === x.deger) continue;
        u.fiyatlar = Object.assign({}, u.fiyatlar); if (x.deger > 0) u.fiyatlar[l.id] = x.deger; else delete u.fiyatlar[l.id];
        d = true;
      }
      return d;
    }) : 0;
    bildir(n ? n + ' ürünün özel fiyatı güncellendi' : 'Değişiklik yok', 'iyi'); ciz();
  } }], { genis: true });
}

STOK_SEKME.splice(1, 0, { ad: 'siparis', baslik: 'Sipariş Önerisi' });
function siparisHtml(c, satirlar) {
  const a = DB.ayar;
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Sipariş — ${_kac(c ? c.ad : '')}</title>
<style>body{font:13px/1.5 "Segoe UI",Arial,sans-serif;margin:28px;color:#111}h1{font-size:18px;margin:0}.ust{display:flex;justify-content:space-between;gap:20px;border-bottom:2px solid #222;padding-bottom:10px}
table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border-bottom:1px solid #ddd;padding:7px 6px;text-align:left}th{font-size:11.5px;color:#555}.s{text-align:right;white-space:nowrap}@media print{body{margin:10mm}}</style></head><body>
<div class="ust"><div>${guvenliLogo(a.logo) ? `<img src="${guvenliLogo(a.logo)}" alt="" style="max-height:56px;display:block;margin-bottom:6px">` : ''}<h1>${_kac(a.firmaAdi)}</h1>${_kac(a.adres)}${a.tel ? '<br>Tel ' + _kac(a.tel) : ''}</div><div style="text-align:right"><h1>SİPARİŞ</h1>${tarihG(bugun())}</div></div>
${c ? `<p>Sayın <b>${_kac(c.ad)}</b>,</p>` : ''}<p>Aşağıdaki ürünleri sipariş etmek istiyoruz. Fiyat ve teslim tarihini bildirmenizi rica ederiz.</p>
<table><thead><tr><th>#</th><th>Ürün</th><th>Kod</th><th class="s">Miktar</th></tr></thead><tbody>${satirlar.map((s, i) => `<tr><td>${i + 1}</td><td>${_kac(s.u.ad)}</td><td>${_kac(s.u.kod)}</td><td class="s">${_kac(mikYaz(s.miktar))} ${_kac(s.u.birim)}</td></tr>`).join('')}</tbody></table>
</body></html>`;
}
const siparisMetni = (c, satirlar) => 'Sayın ' + (c ? c.ad : 'Yetkili') + ',\n\nAşağıdaki ürünleri sipariş etmek istiyoruz:\n' + satirlar.map(s => '• ' + s.u.ad + ': ' + mikYaz(s.miktar) + ' ' + (s.u.birim || '')).join('\n') +
  '\n\nFiyat ve teslim tarihini bildirir misiniz?\n' + (DB.ayar.firmaAdi || '');
STOK_CIZ.siparis = k => {
  const donem = secim([{ d: '30', a: 'Son 30 günün satışı' }, { d: '60', a: 'Son 60 günün satışı' }, { d: '90', a: 'Son 90 günün satışı' }], TB.oku('siparisDonem', '60'));
  const hedef = secim([{ d: '15', a: '15 gün yetsin' }, { d: '30', a: '30 gün yetsin' }, { d: '45', a: '45 gün yetsin' }, { d: '60', a: '60 gün yetsin' }], TB.oku('siparisHedef', '30'));
  const kap = el('div');
  const yaz = () => {
    TB.yaz('siparisDonem', donem.value); TB.yaz('siparisHedef', hedef.value);
    const l = H.siparisOneri(DB, bugun(), { donem: +donem.value, hedef: +hedef.value });
    const gruplar = new Map();
    for (const r of l) { const id = r.cariId && bul('cariler', r.cariId) ? r.cariId : ''; if (!gruplar.has(id)) gruplar.set(id, []); gruplar.get(id).push(r); }
    const sirali = [...gruplar].sort(([a], [b]) => !a - !b || cariAd(a).localeCompare(cariAd(b), 'tr'));
    const acil = l.filter(r => r.acil).length, toplam = l.reduce((t, r) => t + H.kurus(r.miktar * r.fiyat), 0);
    kap.replaceChildren(...(l.length ? [el('div', { class: 'kartlar kucuk calisma-kartlar' },
      ozetKart('Sipariş verilecek ürün', String(l.length), sirali.filter(([id]) => id).length + ' tedarikçi', '', null, 'kutu'),
      ozetKart('Acil', String(acil), '7 günden az yetecek ya da kritik', acil ? 'uyari' : '', null, 'saat'),
      ozetKart('Tahmini tutar', paraK(toplam) + ' ₺', 'Son alış fiyatıyla · KDV hariç', '', null, 'cuzdan')),
    ...sirali.map(([id, rl]) => siparisGrup(id, rl))] : [bosDurum('Sipariş gerekmiyor', 'Stokta takip edilen ürünler, satış hızına göre seçtiğiniz süreye yetiyor.', 'kutu')]));
  };
  donem.addEventListener('change', yaz); hedef.addEventListener('change', yaz);
  k.append(el('div', { class: 'suzgec liste-suzgec' }, alan('Satış hızı', donem), alan('Stok ne kadar yetsin', hedef),
    el('p', { class: 'aciklama sip-not' }, 'Öneri = günlük ortalama satış × süre + kritik stok − eldeki stok. Miktarı değiştirebilir, istemediğiniz ürünün işaretini kaldırabilirsiniz.')), kap);
  yaz();
};
function siparisGrup(cariId, liste) {
  const c = cariId ? bul('cariler', cariId) : null, yazabilir = !izleyiciMi();
  const satirlar = liste.map(r => ({ r, u: r.urun, miktar: r.miktar, sec: true }));
  const toplam = el('b'), toplamYaz = () => { toplam.textContent = paraK(satirlar.filter(s => s.sec).reduce((t, s) => t + H.kurus(s.miktar * s.r.fiyat), 0)) + ' ₺'; };
  const secilen = () => { const l = satirlar.filter(s => s.sec && s.miktar > 0); if (!l.length) throw new Error('En az bir ürün seçin'); return l; };
  const dene_ = f => () => { try { f(secilen()); } catch (e) { bildir(e.message, 'hata'); } };
  const satirYap = l => l.map(s => ({ urunId: s.u._id, aciklama: s.u.ad, miktar: s.miktar, birim: s.u.birim || 'Adet', fiyat: s.r.fiyat || 0, kdv: +s.u.kdv || 0 }));
  const govde = el('tbody', null, satirlar.map(s => {
    const sec = el('input', { type: 'checkbox', checked: true, 'aria-label': s.u.ad + ' siparişe girsin' });
    const mik = miktarKutu(s.miktar, { 'aria-label': s.u.ad + ' sipariş miktarı' });
    const tutar = el('td', { class: 'sag', 'data-ad': 'Tutar' });
    const yaz = () => { s.sec = sec.checked; s.miktar = Math.max(0, H.mik(H.sayiCoz(mik.value))); tutar.textContent = s.r.fiyat ? paraK(H.kurus(s.miktar * s.r.fiyat)) : '—'; tr.classList.toggle('sip-yok', !s.sec); toplamYaz(); };
    sec.addEventListener('change', yaz); mik.addEventListener('input', yaz);
    const tr = el('tr', null, el('td', { 'data-ad': '' }, sec), el('td', { 'data-ad': 'Ürün' }, s.u.ad, s.r.acil ? el('span', { class: 'rozet kirmizi' }, s.r.mevcut <= 0 ? 'Stok yok' : 'Acil') : null),
      el('td', { class: 'sag', 'data-ad': 'Stok' }, mikYaz(s.r.mevcut) + ' ' + (s.u.birim || ''), s.r.yolda ? el('span', { class: 'rozet gri' }, mikYaz(s.r.yolda) + ' yolda') : null), el('td', { class: 'sag', 'data-ad': 'Günlük satış' }, s.r.gunluk ? s.r.gunluk.toLocaleString('tr-TR', { maximumFractionDigits: 1 }) : '—'),
      el('td', { class: 'sag', 'data-ad': 'Kaç gün yeter' }, s.r.yeter == null ? '—' : Math.floor(s.r.yeter) + ' gün'), el('td', { class: 'sag', 'data-ad': 'Sipariş' }, mik), el('td', { class: 'sag', 'data-ad': 'Son alış' }, s.r.fiyat ? para(s.r.fiyat) : '—'), tutar);
    yaz(); return tr;
  }));
  return el('section', { class: 'bolum sip-grup' },
    el('div', { class: 'bolum-ust' }, el('h2', null, c ? c.ad : 'Tedarikçisi bilinmeyen ürünler'), el('span', { class: 'liste-sayi' }, 'Tahmini ', toplam)),
    el('div', { class: 'tablo-kap' }, el('table', { class: 'liste sip-tablo' }, el('thead', null, el('tr', null, ['', 'Ürün', 'Stok', 'Günlük satış', 'Kaç gün yeter', 'Sipariş', 'Son alış', 'Tutar'].map((x, i) => el('th', { class: i > 1 ? 'sag' : '' }, x)))), govde)),
    el('div', { class: 'dugmeler' },
      dugme('🖨 Yazdır', dene_(l => htmlYazdir(siparisHtml(c, l)))),
      dugme('⧉ Metni kopyala', dene_(l => navigator.clipboard.writeText(siparisMetni(c, l)).then(() => bildir('Sipariş metni kopyalandı', 'iyi'), () => bildir('Panoya yazılamadı', 'hata')))),
      c && c.tel ? dugme('💬 WhatsApp', dene_(l => { const n = telefonWa(c.tel); if (!n) throw new Error('Cari kartındaki telefon geçerli değil'); window.open('https://wa.me/' + n + '?text=' + encodeURIComponent(siparisMetni(c, l)), '_blank', 'noopener'); })) : null,
      c && yazabilir ? dugme('✉ E-posta', dene_(l => epostaPencere({ kime: c.eposta || '', konu: (DB.ayar.firmaAdi || '') + ' — Sipariş ' + tarihG(bugun()), govde: siparisMetni(c, l),
        ekSecenek: [{ ad: 'Siparis.pdf', al: async () => ({ ad: 'Siparis-' + bugun() + '.pdf', tur: 'application/pdf', icerik: await htmlPdf(siparisHtml(c, l)) }) }] }))) : null,
      yazabilir && ekranIzinli('teklifler') ? dugme('📝 Siparişi kaydet', dene_(l => belgeForm(Object.assign(yeniBelge('alissiparis'), { cariId: cariId || '', kdvDahil: false, satirlar: satirYap(l) }))), 'ana') : null,
      yazabilir && ekranIzinli('alislar') ? dugme('Mal geldiyse: alış faturası aç', dene_(l => belgeForm(Object.assign(yeniBelge('alis'), { cariId: cariId || '', kdvDahil: false, satirlar: satirYap(l) })))) : null));
}
DURUM_ISLER.push(() => {
  if (!ekranIzinli('teklifler')) return [];
  const g = bugun(), l = DB.teklifler.filter(b => !b.iptal && b.tur === 'alissiparis' && b.vade && b.vade < g && ['acik', 'kismi'].includes(H.siparisDurumu(DB, b).durum));
  return l.length ? [{ ik: 'kutu', metin: el('span', null, el('b', null, l.length + ' sipariş'), ' teslim tarihi geçti, mal bekleniyor'), dugmeler: [dugme('Listeyi gör', () => git('teklifler/verilen'))] }] : [];
});

function mutabakatHtml(c, tarih, yanitGun) {
  const a = DB.ayar, b = H.cariEkstre(DB, c._id, '', tarih).son, t = Math.abs(b);
  const yon = b > 0 ? 'BORÇ bakiyesi (tarafınızın firmamıza borcu)' : b < 0 ? 'ALACAK bakiyesi (firmamızın tarafınıza borcu)' : '';
  const kutu = '<span style="display:inline-block;width:13px;height:13px;border:1.5px solid #222;margin-right:8px;vertical-align:-2px"></span>';
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Mutabakat — ${_kac(c.ad)}</title>
<style>body{font:14px/1.65 "Segoe UI",Arial,sans-serif;margin:36px;color:#111}h1{font-size:18px;margin:0;line-height:1.3;color:${faturaRenk()}}h2{font-size:16px;color:${faturaRenk()};text-align:center;margin:28px 0 18px;letter-spacing:.04em}
.ust{display:flex;justify-content:space-between;gap:24px;border-bottom:2px solid ${faturaRenk()};padding-bottom:10px;font-size:13px}.tutar{border:1px solid ${faturaRenk()}55;background:${faturaRenk()}12;border-radius:8px;padding:14px 18px;margin:16px 0}.tutar b{font-size:22px}
.yanit{border-top:1px dashed #888;margin-top:30px;padding-top:16px}.imza{display:flex;justify-content:space-between;gap:40px;margin-top:34px}.imza div{flex:1;border-top:1px solid #999;padding-top:6px;font-size:12.5px;min-height:74px}@media print{body{margin:12mm}}</style></head><body>
<div class="ust"><div>${guvenliLogo(a.logo) ? `<img src="${guvenliLogo(a.logo)}" alt="" style="max-height:56px;display:block;margin-bottom:6px">` : ''}<h1>${_kac(a.firmaAdi)}</h1>${_kac(a.adres)}${a.vkn ? '<br>VKN / TCKN ' + _kac(a.vkn) : ''}${a.tel ? '<br>Tel ' + _kac(a.tel) : ''}</div><div style="text-align:right">${tarihG(bugun())}</div></div>
<h2>CARİ HESAP MUTABAKAT MEKTUBU</h2>
<p>Sayın <b>${_kac(c.ad)}</b>${c.vkn ? ' (VKN / TCKN ' + _kac(c.vkn) + ')' : ''},</p>
<p>Kayıtlarımıza göre cari hesabınız <b>${tarihG(tarih)}</b> tarihi itibarıyla ${b ? 'aşağıdaki bakiyeyi vermektedir:' : '<b>bakiye vermemektedir (sıfırdır)</b>.'}</p>
${b ? `<div class="tutar"><b>${paraK(t)} ₺</b><br>${yon}<br><small>${_kac(tutarYazi(t / 100))}</small></div>` : ''}
<p>Kayıtlarınızla karşılaştırıp aşağıdaki bölümü doldurarak ${+yanitGun > 0 ? '<b>' + (+yanitGun) + ' gün içinde</b> ' : ''}tarafımıza iletmenizi rica ederiz.</p>
<div class="imza"><div>${_kac(a.firmaAdi)}<br>Kaşe / imza</div><div style="border:0"></div></div>
<div class="yanit"><b>YANIT</b><p>${kutu}Yukarıdaki bakiyede <b>mutabıkız</b>.</p><p>${kutu}<b>Mutabık değiliz.</b> Kayıtlarımızdaki bakiye: ______________________ ₺ &nbsp; (borç / alacak)</p>
<p>Açıklama: ____________________________________________________________</p>
<div class="imza"><div>${_kac(c.ad)}<br>Yetkili adı, kaşe / imza</div><div>Tarih</div></div></div></body></html>`;
}
async function mutabakatForm(c) {
  const g = bugun(), tarih = el('input', { type: 'date', value: g, max: g }), gun = el('input', { type: 'text', inputmode: 'numeric', class: 'sayi', value: '7' });
  const ekstreli = el('input', { type: 'checkbox', checked: true });
  const bak = el('p', { class: 'mut-bakiye' });
  const son = () => H.cariEkstre(DB, c._id, '', tarih.value || g).son;
  const yaz = () => { const b = son(); bak.replaceChildren(el('b', null, paraK(Math.abs(b)) + ' ₺'), ' ', b > 0 ? 'cari bize borçlu' : b < 0 ? 'biz cariye borçluyuz' : 'bakiye yok'); };
  tarih.addEventListener('change', yaz); yaz();
  const html = () => { if (!tarih.value) throw new Error('Tarih seçin'); return mutabakatHtml(c, tarih.value, Math.max(0, parseInt(gun.value, 10) || 0)); };
  const dosya = 'Mutabakat-' + c.ad.replace(/[^0-9A-Za-zÇĞİÖŞÜçğıöşü-]+/g, '-');
  const mesaj = () => { const b = son(); return 'Sayın ' + c.ad + ',\n\n' + tarihG(tarih.value) + ' tarihi itibarıyla kayıtlarımızdaki cari hesap bakiyeniz: ' + paraK(Math.abs(b)) + ' ₺' + (b > 0 ? ' (tarafınızın borcu)' : b < 0 ? ' (tarafınızın alacağı)' : '') +
    '.\nMutabakat mektubumuz ektedir; kontrol edip yanıtınızı iletmenizi rica ederiz.\n\n' + (DB.ayar.firmaAdi || ''); };
  const dugmeler = [{ ad: 'Kapat' }, { ad: '💬 WhatsApp', tik: () => { const h = html(), m = mesaj(); setTimeout(() => dosyaWhatsApp({ baslik: 'Mutabakat — ' + c.ad, cari: c, mesaj: m, pdf: async () => ({ ad: dosya + '.pdf', tur: 'application/pdf', icerik: await htmlPdf(h) }) }), 60); return true; } }];
  if (!izleyiciMi()) dugmeler.push({ ad: '✉ E-posta', tik: () => {
    const h = html(), t = tarih.value, eks = ekstreli.checked;
    setTimeout(() => epostaPencere({ kime: c.eposta || '', konu: (DB.ayar.firmaAdi || '') + ' — Cari hesap mutabakatı (' + tarihG(t) + ')', govde: mesaj(), ekSecenek: [
      { ad: 'Mutabakat mektubu.pdf', al: async () => ({ ad: dosya + '.pdf', tur: 'application/pdf', icerik: await htmlPdf(h) }) },
      { ad: 'Hesap ekstresi.pdf', secili: eks, al: async () => ({ ad: 'Ekstre-' + dosya.slice(10) + '.pdf', tur: 'application/pdf', icerik: await htmlPdf(cariEkstreHtml(c, '', t)) }) }] }), 60);
    return true;
  } });
  dugmeler.push({ ad: '🖨 Yazdır', tur: 'ana', tik: () => { htmlYazdir(html()); return false; } });
  await pencere('Mutabakat mektubu — ' + c.ad, el('div', { class: 'form' }, el('div', { class: 'satir2' }, alan('Hangi tarih itibarıyla', tarih), alan('Yanıt süresi (gün)', gun, '0 yazarsanız süre yazılmaz')), bak,
    izleyiciMi() ? null : el('label', { class: 'onay-kutu' }, ekstreli, ' E-postaya hesap ekstresini de ekle')), dugmeler, { sormadan: true });
}

(() => {
  const ekle = (ekran, f) => { const asil = EKRANLAR[ekran].ciz; EKRANLAR[ekran].ciz = function (k, ...p) { asil.call(this, k, ...p); const d = f(...p); if (d) baslikIslem(k, d); }; };
  ekle('urunler', () => izleyiciMi() ? null : dugme('Fiyat listeleri', fiyatListeForm));
  ekle('cari', id => { const c = bul('cariler', id); return c && c.tur !== 'personel' ? dugme('Mutabakat mektubu', () => mutabakatForm(c)) : null; });
})();

async function kalemYapistir(ekle) {
  const metin = el('textarea', { rows: 7, 'data-enter-yok': '1', placeholder: 'Excel’de satırları seçip kopyalayın, buraya yapıştırın.\nSıra: ürün kodu ya da barkodu ya da adı · miktar · birim fiyat (isteğe bağlı)\nBaşlık satırı varsa sütunlar kendiliğinden tanınır.' });
  const kap = el('div'); let l = [];
  const coz = () => {
    l = H.kalemCoz(metin.value, DB.urunler);
    if (!l.length) { kap.replaceChildren(metin.value.trim() ? el('p', { class: 'uyari-kutu' }, 'Kalem okunamadı.') : ''); return; }
    const yok = l.filter(x => !x.hata && !x.urun).length, hatali = l.filter(x => x.hata).length;
    kap.replaceChildren(el('p', { class: 'aciklama' }, l.length + ' satır · ' + l.filter(x => x.urun && !x.hata).length + ' ürün bulundu', yok ? el('b', { class: 'eksi' }, ' · ' + yok + ' ürün listede yok (serbest satır olarak eklenir, stoğa işlemez)') : '', hatali ? el('b', { class: 'eksi' }, ' · ' + hatali + ' satır okunamadı (eklenmez)') : ''),
      el('div', { class: 'tablo-kap aktar-onizle' }, el('table', { class: 'liste' }, el('thead', null, el('tr', null, ['Yazılan', 'Ürün', 'Miktar', 'Fiyat'].map((x, i) => el('th', { class: i > 1 ? 'sag' : '' }, x)))),
        el('tbody', null, l.map(x => el('tr', null, el('td', null, x.ara), el('td', { class: x.urun && !x.hata ? '' : 'eksi' }, x.hata ? '✗ ' + x.hata : x.urun ? x.urun.ad : 'listede yok', x.kdv != null && !KDV_ORANLARI.includes(x.kdv) ? el('small', { class: 'eksi' }, ' · KDV %' + x.kdv + ' geçersiz, ürünün oranı kullanılacak') : x.kdv != null ? el('small', null, ' · KDV %' + x.kdv) : null), el('td', { class: 'sag' }, mikYaz(x.miktar) + ' ' + (x.birim || (x.urun && x.urun.birim) || '')), el('td', { class: 'sag' }, x.fiyat != null ? para(x.fiyat) + (x.fiyatDahil === true ? ' (KDV dahil)' : x.fiyatDahil === false ? ' (KDV hariç)' : '') : x.urun ? 'karttan' : '—')))))));
  };
  metin.addEventListener('input', coz);
  const r = await pencere('Excel’den kalem yapıştır', el('div', { class: 'form' }, metin, el('p', { class: 'aciklama' }, 'Fiyatlar formdaki “KDV dahil” kutusuna göre okunur; fiyat yoksa ürün kartındaki (ya da carinin fiyat listesindeki) fiyat gelir.'), kap),
    [{ ad: 'Vazgeç' }, { ad: 'Forma ekle', tur: 'ana', tik: () => { const s = l.filter(x => !x.hata); if (!s.length) throw new Error('Eklenecek kalem yok'); return s; } }], { genis: true });
  if (Array.isArray(r)) { ekle(r); bildir(r.length + ' kalem eklendi — kontrol edin', 'iyi'); }
}

const nakitNeden = g => g.kalemler.filter(x => !x.giris).sort((a, b) => b.tutar - a.tutar).slice(0, 2).map(x => (x.cari || x.ad) + ' ' + paraK(x.tutar) + ' ₺').join(', ');
function nakitGunlukBolum(r, bugunT) {
  const dolu = r.gunler.filter(g => g.giris || g.cikis), a = r.acik;
  const ust = r.acik ? el('p', { class: 'uyari-kutu' }, '⚠ ', el('b', null, a.tarih === bugunT ? 'Bugün' : tarihG(a.tarih) + ' günü'), ' kasa + banka ', el('b', null, paraK(a.bakiye) + ' ₺'), ' olarak görünüyor.' + (nakitNeden(a) ? ' O gün çıkan: ' + nakitNeden(a) + '.' : ''))
    : el('p', { class: 'aciklama' }, '✓ Önümüzdeki 30 günde kasa + banka hiçbir gün eksiye düşmüyor (bugün ' + paraK(r.bas) + ' ₺).');
  const gec = r.gecikmisAlacak || r.gecikmisBorc ? el('p', { class: 'aciklama' }, 'Vadesi geçmiş faturalar ne gün ödeneceği belli olmadığı için katılmadı (zamanı gelmiş tekrarlayan işlemler bugüne yazılır): alacak ' + paraK(r.gecikmisAlacak) + ' ₺, borç ' + paraK(r.gecikmisBorc) + ' ₺.') : null;
  return el('section', { class: 'bolum nakit-gunluk' }, el('div', { class: 'bolum-ust' }, el('h2', null, 'Önümüzdeki 30 gün, gün gün')), ust, gec,
    dolu.length ? tablo({ kolonlar: [{ ad: 'Gün', al: g => g.tarih, tur: 'tarih' }, { ad: 'Hareket', al: g => g.kalemler.map(x => (x.giris ? '+ ' : '− ') + [x.cari, x.ad].filter(Boolean).join(' ') + ' ' + paraK(x.tutar)).join(' · '), sinif: 'uzun',
        ciz: g => el('span', { class: 'nakit-kalemler' }, g.kalemler.map(x => { const b = x.belgeId && bul('belgeler', x.belgeId), yazi = (x.giris ? '+ ' : '− ') + [x.cari, x.ad].filter(Boolean).join(' ') + ' ' + paraK(x.tutar);
          return b ? el('button', { type: 'button', class: 'nakit-kalem ' + (x.giris ? 'arti' : 'eksi'), title: 'Belgeyi aç', onclick: () => belgeForm(b) }, yazi) : el('span', { class: 'nakit-kalem' + (x.tekrar ? ' tekrar' : '') }, yazi); })) },
      { ad: 'Giriş', al: g => g.giris || '', tur: 'paraK', toplam: true }, { ad: 'Çıkış', al: g => g.cikis || '', tur: 'paraK', toplam: true }, { ad: 'Gün sonu', al: g => g.bakiye, tur: 'paraK' }], satirlar: dolu, satirSinif: g => g.bakiye < 0 ? 'nakit-eksi' : '' }) : null);
}
