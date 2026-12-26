'use strict';

const butceKaydi = yil => (DB.butceler || []).find(b => String(b.yil) === String(yil));
const yuzdeYaz = (g, h) => h ? Math.round(g * 100 / h) + '%' : '—';
function ilerleme(g, h, gider) {
  if (!h) return el('span', { class: 'aciklama' }, 'hedef yok');
  const y = g * 100 / h, iyi = gider ? y <= 100 : y >= 100;
  return el('span', { class: 'ilerleme' + (iyi ? ' iyi' : gider ? ' kotu' : '') }, el('i', { style: 'width:' + Math.min(100, Math.max(0, y)).toFixed(1) + '%' }), el('b', null, Math.round(y) + '%'));
}

RAPORLAR.push({ ad: 'butce', baslik: 'Bütçe & Hedef', aciklama: 'Aylık satış hedefi ve gider bütçesi; gerçekleşenle karşılaştırma (KDV hariç)' });
RAPOR_CIZ.butce = k => {
  const kap = el('div');
  let kip = 'karsilastir';
  const yil = yilSecici(() => yenile());
  const sekme = el('div', { class: 'sekmeler kucuk' });
  const yenile = () => {
    sekme.replaceChildren(...[['karsilastir', 'Karşılaştır'], ['duzenle', 'Hedefleri gir']].map(([d, a]) => el('a', { href: '#raporlar/butce', class: kip === d ? 'etkin' : '', onclick: e => { e.preventDefault(); kip = d; yenile(); } }, a)));
    if (kip === 'duzenle' && !izleyiciMi()) butceDuzenle(kap, yil.value); else butceKarsilastir(kap, yil.value);
  };
  k.append(el('div', { class: 'suzgec' }, alan('Yıl', yil), sekme), kap);
  yenile();
};

function butceKarsilastir(kap, yil) {
  const b = butceKaydi(yil);
  const r = H.butceKarsilastir(DB, yil, b);
  const buAy = yil === bugun().slice(0, 4) ? +bugun().slice(5, 7) - 1 : -1;
  const top = d => d.reduce((t, x) => t + x, 0);
  const satir = x => Object.assign({}, x, { hY: top(x.hedef), gY: top(x.gercek), hA: buAy >= 0 ? x.hedef[buAy] : 0, gA: buAy >= 0 ? x.gercek[buAy] : 0,
    hK: buAy >= 0 ? top(x.hedef.slice(0, buAy + 1)) : top(x.hedef), gK: buAy >= 0 ? top(x.gercek.slice(0, buAy + 1)) : top(x.gercek) });
  const gelir = r.filter(x => x.grup === 'gelir').map(satir), gider = r.filter(x => x.grup === 'gider' && (top(x.hedef) || top(x.gercek))).map(satir);
  const toplam = (ad, l, grup) => ({ ad, grup, toplamSatir: true, hY: top(l.map(x => x.hY)), gY: top(l.map(x => x.gY)), hA: top(l.map(x => x.hA)), gA: top(l.map(x => x.gA)), hK: top(l.map(x => x.hK)), gK: top(l.map(x => x.gK)) });
  const tg = toplam('Gelir toplamı', gelir, 'gelir'), td = toplam('Gider toplamı (alış dahil)', gider, 'gider');
  const net = { ad: 'Net (gelir − gider)', grup: 'gelir', toplamSatir: true }; for (const a of ['hY', 'gY', 'hA', 'gA', 'hK', 'gK']) net[a] = tg[a] - td[a];
  const kol = [{ ad: 'Kalem', al: x => x.ad, ciz: x => x.toplamSatir ? el('b', null, x.ad) : x.ad, sinif: 'uzun' }]
    .concat(buAy >= 0 ? [{ ad: ayAdi(yil + '-' + String(buAy + 1).padStart(2, '0')) + ' hedef', al: x => x.hA, tur: 'paraK' }, { ad: 'Bu ay gerçek', al: x => x.gA, tur: 'paraK' },
      { ad: 'Bu ay', al: x => x.hA ? x.gA / x.hA : 0, ciz: x => ilerleme(x.gA, x.hA, x.grup === 'gider') }] : [])
    .concat([{ ad: buAy >= 0 ? 'Yıl başından hedef' : 'Yıllık hedef', al: x => x.hK, tur: 'paraK' }, { ad: buAy >= 0 ? 'Yıl başından gerçek' : 'Gerçekleşen', al: x => x.gK, tur: 'paraK' },
      { ad: 'Fark', al: x => x.gK - x.hK, ciz: x => el('span', { class: (x.grup === 'gider' ? x.gK > x.hK : x.gK < x.hK) && x.hK ? 'eksi' : '' }, paraK(x.gK - x.hK)), sinif: 'sag' },
      { ad: 'Gerçekleşme', al: x => x.hK ? x.gK / x.hK : 0, ciz: x => ilerleme(x.gK, x.hK, x.grup === 'gider') }, { ad: 'Yıllık hedef ', al: x => x.hY, tur: 'paraK' }]);
  const satirlar = [...gelir, tg, ...gider, td, net];
  kap.replaceChildren(
    b ? null : el('p', { class: 'uyari-kutu' }, yil + ' için hedef girilmemiş. "Hedefleri gir" sekmesinden satış hedefi ve gider bütçesi yazın (geçen yılın gerçekleşeninden tek tıkla doldurulabilir).'),
    el('div', { class: 'kartlar kucuk' },
      ozetKart('Satış', paraK(gelir[0].gK), 'Hedef ' + paraK(gelir[0].hK) + ' · ' + yuzdeYaz(gelir[0].gK, gelir[0].hK), gelir[0].hK && gelir[0].gK < gelir[0].hK ? 'uyari' : '', null, 'satis'),
      ozetKart('Gider (alış dahil)', paraK(td.gK), 'Bütçe ' + paraK(td.hK) + ' · ' + yuzdeYaz(td.gK, td.hK), td.hK && td.gK > td.hK ? 'uyari' : '', null, 'sepet'),
      ozetKart('Net', paraK(net.gK), 'Hedef ' + paraK(net.hK), net.gK < 0 ? 'eksi' : '', null, 'grafik')),
    tablo({ kolonlar: kol, satirlar, satirSinif: x => x.toplamSatir ? 'toplam-satir' : '' }),
    el('div', { class: 'dugmeler' }, dugme('Excel', () => csvIndir('butce-' + yil, kol.map(x => Object.assign({}, x, { ciz: null, al: x.ad === 'Bu ay' || x.ad === 'Gerçekleşme' ? (y => yuzdeYaz(x.ad === 'Bu ay' ? y.gA : y.gK, x.ad === 'Bu ay' ? y.hA : y.hK)) : x.al })), satirlar))),
    el('p', { class: 'aciklama' }, 'Gerçekleşen, Satış · Alış · Gider raporuyla aynıdır (KDV hariç, belge tarihine göre). Giderde yeşil = bütçenin altında.'));
}

function butceDuzenle(kap, yil) {
  const b = butceKaydi(yil), K = JSON.parse(JSON.stringify((b && b.kalemler) || {}));
  const katlar = [...new Set((DB.ayar.giderKategorileri || []).concat(Object.keys(K).filter(a => a.startsWith('gider:')).map(a => a.slice(6))))];
  const kalemler = [['satis', 'Satışlar'], ['digerGelir', 'Diğer gelirler'], ['alis', 'Mal alışları']].concat(katlar.map(x => ['gider:' + x, x]));
  const kutular = {};
  const govde = el('tbody', null, kalemler.map(([a, ad]) => {
    const dizi = (K[a] || []).concat(Array(12).fill(0)).slice(0, 12);
    kutular[a] = dizi.map(v => binlikBagla(el('input', { type: 'text', inputmode: 'decimal', class: 'sayi butce-kutu', value: v ? para(v) : '' })));
    const yillik = binlikBagla(el('input', { type: 'text', inputmode: 'decimal', class: 'sayi butce-kutu yillik', title: 'Yıllık tutarı yazıp Enter: 12 aya eşit dağıtılır', value: dizi.some(Boolean) ? para(dizi.reduce((t, x) => t + (+x || 0), 0)) : '' }));
    const topla = () => { yillik.value = para(kutular[a].reduce((t, x) => t + H.sayiCoz(x.value), 0)); };
    for (const x of kutular[a]) x.addEventListener('change', () => { if (x.value.trim()) x.value = para(H.sayiCoz(x.value)); topla(); });
    yillik.addEventListener('change', () => { const t = H.kurus(H.sayiCoz(yillik.value)), p = Math.floor(t / 12); kutular[a].forEach((x, i) => { const v = i === 11 ? t - p * 11 : p; x.value = v ? paraK(v) : ''; }); });
    return el('tr', { class: a.startsWith('gider:') || a === 'alis' ? 'gider' : 'gelir' }, el('td', null, ad), el('td', null, yillik), kutular[a].map(x => el('td', null, x)));
  }));
  const artis = el('input', { type: 'text', inputmode: 'decimal', class: 'sayi kisa', placeholder: '%', value: '10' });
  const gecenden = () => {
    const r = H.butceKarsilastir(DB, String(+yil - 1), null), o = 1 + H.sayiCoz(artis.value) / 100;
    let n = 0;
    for (const x of r) if (kutular[x.anahtar]) x.gercek.forEach((v, i) => { if (v > 0) { kutular[x.anahtar][i].value = paraK(Math.round(v * o)); n++; } });
    for (const a in kutular) kutular[a][0].dispatchEvent(new Event('change'));
    bildir(n ? (+yil - 1) + ' gerçekleşeninden dolduruldu (%' + String(H.sayiCoz(artis.value)).replace('.', ',') + ')' : (+yil - 1) + ' yılında kayıt yok', n ? 'iyi' : 'hata');
  };
  const kaydet = async () => {
    try {
      const kal = {};
      for (const [a] of kalemler) { const d = kutular[a].map(x => H.yuv(H.sayiCoz(x.value))); if (d.some(v => v < 0)) throw new Error('Hedefler eksi olamaz'); if (d.some(Boolean)) kal[a] = d; }
      await kayitYaz('butceler', Object.assign({}, b || {}, { yil: +yil, kalemler: kal })); bildir(yil + ' bütçesi kaydedildi', 'iyi'); ciz();
    } catch (e) { bildir(e.message, 'hata'); }
  };
  kap.replaceChildren(el('div', { class: 'bolum' },
    el('div', { class: 'bolum-ust' }, el('h2', null, yil + ' hedefleri (KDV hariç ₺)'), el('div', { class: 'dugmeler' },
      el('span', { class: 'satir-ic' }, (+yil - 1) + ' gerçekleşeni + ', artis, ' '), dugme('Geçen yıldan doldur', gecenden), dugme('Kaydet', kaydet, 'ana'))),
    el('p', { class: 'aciklama' }, 'Satır başındaki "Yıl" kutusuna yıllık tutarı yazıp Enter\'a basarsanız 12 aya eşit dağıtılır. Gider kategorileri Ayarlar → Belge & Fatura → Kategoriler\'den gelir.'),
    el('div', { class: 'tablo-kap' }, el('table', { class: 'liste butce-tablo' }, el('thead', null, el('tr', null, el('th', null, 'Kalem'), el('th', null, 'Yıl'), AY_ADLARI.map(a => el('th', null, a.slice(0, 3))))), govde))));
}

RAPORLAR.push({ ad: 'etiket', baslik: 'Şube / Proje', aciklama: 'Belgelere verilen şube / proje etiketine göre satış, alış, gider ve kâr (KDV hariç)' });
RAPOR_CIZ.etiket = k => {
  const y = bugun().slice(0, 4);
  const bas = el('input', { type: 'date', value: y + '-01-01' }), bit = el('input', { type: 'date', value: y + '-12-31' });
  const kap = el('div');
  const kol = [{ ad: 'Şube / proje', al: r => r.etiket || '(etiketsiz)', ciz: r => r.etiket ? el('b', null, r.etiket) : el('span', { class: 'aciklama' }, '(etiketsiz)'), sinif: 'uzun' },
    { ad: 'Belge', al: r => r.belge }, { ad: 'Satış', al: r => r.satis, tur: 'paraK', toplam: true }, { ad: 'Diğer gelir', al: r => r.digerGelir, tur: 'paraK', toplam: true },
    { ad: 'Alış', al: r => r.alis, tur: 'paraK', toplam: true }, { ad: 'Gider', al: r => r.gider, tur: 'paraK', toplam: true },
    { ad: 'Kâr', al: r => r.kar, ciz: r => el('b', { class: r.kar < 0 ? 'eksi' : '' }, paraK(r.kar)), tur: 'paraK', toplam: true, sinif: 'sag' },
    { ad: 'Kâr marjı', al: r => r.satis + r.digerGelir ? Math.round(r.kar * 1000 / (r.satis + r.digerGelir)) / 10 + '%' : '—', sinif: 'sag' }];
  const yenile = () => {
    const l = H.etiketKar(DB, bas.value, bit.value), etiketli = l.filter(x => x.etiket);
    kap.replaceChildren(etiketli.length ? null : el('p', { class: 'uyari-kutu' }, 'Bu dönemde şube / proje etiketi verilmiş belge yok. Satış, alış ve gider formundaki "Şube / proje" kutusuna etiket yazın (örn. Merkez, Şube 2, Proje A). Etiket listesi Ayarlar → Belge & Fatura → Kategoriler\'de.'),
      tablo({ kolonlar: kol, satirlar: l, bos: 'Bu dönemde belge yok' }),
      el('div', { class: 'dugmeler' }, dugme('Excel', () => csvIndir('sube-proje-' + bas.value + '_' + bit.value, kol.map(x => Object.assign({}, x, { ciz: null })), l))),
      el('p', { class: 'aciklama' }, 'Ortak giderler (kira, maaş…) etiketlenmezse "(etiketsiz)" satırında kalır; şubeye yüklemek için belgeye o şubenin etiketini verin.'));
  };
  for (const x of [bas, bit]) x.addEventListener('change', yenile);
  k.append(el('div', { class: 'suzgec' }, alan('Başlangıç', bas), alan('Bitiş', bit)), kap);
  yenile();
};
const etiketListesi = () => [...new Set((DB.ayar.etiketler || []).concat(DB.belgeler.map(b => b.etiket).filter(Boolean)))].sort((a, b) => a.localeCompare(b, 'tr'));
