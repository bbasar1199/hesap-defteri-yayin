'use strict';

const AKILLI_KART_ADAY = [
  ['nakit', 'Cevap: Kasa ve banka', 'cuzdan', ['elimizde ne kadar para var', 'hesaplarımızda ne kadar var', 'paramız ne kadar']],
  ['nakitTahmin', 'Cevap: Nakit tahmini', 'cuzdan', ['paramız ay sonuna yeter mi', 'nakit sıkışıklığı olur mu', 'ilerde para açığı var mı']],
  ['alacak', 'Cevap: Alacaklarımız', 'alacak', ['bize kim borçlu', 'toplam alacağımız ne kadar', 'müşterilerden toplanacak para']],
  ['borc', 'Cevap: Borçlarımız', 'borc', ['biz kime borçluyuz', 'toplam borcumuz ne kadar', 'tedarikçilere ne kadar ödeyeceğiz']],
  ['gecikmis', 'Cevap: Vadesi geçmiş tutarlar', 'saat', ['ödemesini geciktirenler', 'zamanında ödemeyen müşteriler', 'vadesi dolmuş alacaklar']],
  ['kar', 'Cevap: Kâr / zarar', 'gelirgider', ['para kazanıyor muyuz', 'işler kârlı mı', 'kazancımız ne kadar']],
  ['kdv', 'Cevap: KDV', 'belge', ['bu ay ne kadar vergi ödeyeceğiz', 'katma değer vergisi tutarı', 'devreden vergi']],
  ['satis', 'Cevap: Satışlar', 'satis', ['ne kadar ciro yaptık', 'satış tutarımız', 'hasılat ne kadar']],
  ['gider', 'Cevap: Giderler', 'gelirgider', ['nereye para harcadık', 'masraflarımız ne kadar', 'harcamalar']],
  ['enIyi', 'Cevap: En çok satış yapılan müşteriler', 'kisiler', ['en iyi müşterilerimiz', 'en çok alışveriş yapanlar', 'en büyük alıcılar']],
  ['stok', 'Cevap: Stok değeri', 'kutu', ['depoda ne kadar mal var', 'envanter değeri', 'malların değeri']],
  ['cek', 'Cevap: Çek / senet', 'cek', ['portföydeki çekler', 'elimizdeki senetler', 'vadesi gelen çekler']],
  ['ozet', 'Cevap: Güncel durum', 'grafik', ['işler nasıl gidiyor', 'firmanın durumu ne', 'genel tablo']],
];
for (const [, ad, , ornek] of AKILLI_KART_ADAY) BILGE_ORNEK[ad] = ornek;
const akilliKartKomutlari = () => AKILLI_KART_ADAY.map(([kalip, ad, ik]) => ({ ad, alt: 'Cevap kartı', ikon: ik, kalip, f: () => {} }));
const akilliKart = soru => { try { return AKILLI.soruCevap(DB, soru, bugun()); } catch (e) { console.warn(e); return null; } };
const akilliKalipKart = (kalip, soru) => { try { return AKILLI.kalipKart(DB, kalip, soru, bugun()); } catch (e) { console.warn(e); return null; } };
const YZ_HARF_ACIKLAMA = { K: 'Kendi kuralları: soru kalıbı tanındı, rakam rapordan', B: 'Bilge: yerel yapay zekâ anlamca eşledi', 'Ö': 'Öğrenilen: bu cümlede daha önce bunu seçtiniz' };

function akilliKartEl(kart, harf, acSatir) {
  const deger = x => x.k != null ? paraK(x.k) + ' ₺' : x.m;
  return el('div', { class: 'yz-kart' },
    el('div', { class: 'yz-kart-ust' }, el('b', null, kart.baslik), el('i', { class: 'yz-rozet' + (harf === 'Ö' ? ' ogrenilen' : harf === 'K' ? ' kendi' : ''), title: YZ_HARF_ACIKLAMA[harf] }, harf),
      kart.alt ? el('small', null, kart.alt) : null),
    (kart.rozetler || []).length ? el('div', { class: 'yz-rozetler' }, kart.rozetler.map(r => el('span', { class: 'rozet gri' }, r))) : null,
    kart.satirlar.length ? el('dl', { class: 'yz-kart-satirlar' }, kart.satirlar.flatMap(x => [el('dt', null, x.ad), el('dd', { class: x.vurgu || '' }, deger(x))])) : null,
    kart.liste.length ? el('div', { class: 'yz-kart-liste' }, kart.listeBaslik ? el('small', null, kart.listeBaslik) : null,
      el('ol', null, kart.liste.map(x => el('li', null, el('span', null, x.ad, x.alt ? el('small', null, ' · ' + x.alt) : null), el('b', null, paraK(x.k) + ' ₺'))))) : null,
    kart.not ? el('p', { class: 'yz-kart-not' }, kart.not) : null,
    acSatir);
}

async function akilliKayitOnay(aday) {
  if (DB.ayar.yzKayitDenetim === false) return true;
  let l = [];
  try { l = AKILLI.kayitDenetim(DB, aday, bugun()); } catch (e) { console.warn(e); return true; }
  if (!l.length) return true;
  const r = await pencere('Olağan dışı görünüyor — kontrol edin', el('div', { class: 'yz-onay' },
    el('p', { class: 'aciklama' }, 'Bu bir HATA değil, ŞÜPHE: geçmiş kayıtlarınıza göre alışılmadık. Doğruysa "Yine de kaydet" deyin.'),
    l.map(x => el('div', { class: 'yz-bulgu' }, el('b', null, x.baslik), el('ul', null, x.gerekce.map(g => el('li', null, g)))))),
  [{ ad: 'Düzelt' }, { ad: 'Yine de kaydet', tur: 'ana', tik: () => true }]);
  return r === true;
}

RAPOR_GRUP.push(['Akıllı raporlar (yapay zekâ)', ['denetim', 'nakittakvim', 'caririsk', 'eslestir', 'kapanis']]);
Object.assign(RAPOR_IKON, { denetim: 'ara', nakittakvim: 'takvim', caririsk: 'kisiler', eslestir: 'alacak', kapanis: 'belge' });
RAPORLAR.push(
  { ad: 'denetim', baslik: 'Veri Denetimi', aciklama: 'Şüpheli kayıtlar: olağan dışı fiyat / tutar, olası mükerrer, yanlış vade, KDV oranı, eksi kasa — hiçbir kayıt değiştirilmez' },
  { ad: 'nakittakvim', baslik: 'Nakit Takvimi & Öngörü', aciklama: 'Kesin takvim (gecikmiş · 7 gün · 30 · 60 · 90 · sonrası) ve geçmiş aylardan aralık tahmini' },
  { ad: 'caririsk', baslik: 'Cari Riski', aciklama: 'Müşteri başına risk puanı, adım adım gerekçe ve rozetler (geç öder, karşılıksız çek, sadık…)' },
  { ad: 'eslestir', baslik: 'Tahsilat Eşleştirme', aciklama: '30 günlük nakit açığını hangi alacakların kapattığı — kimi önce aramalı' },
  { ad: 'kapanis', baslik: 'Dönem Kapanışı', aciklama: 'Ay sonu kontrol listesi: her madde için ne yapılacağı yazılı' });

const yzSeviye = s => s === 'supheli' ? el('span', { class: 'rozet sari' }, 'Şüpheli') : el('span', { class: 'rozet gri' }, 'Bilgi');
const yzGerekce = l => el('ul', { class: 'yz-gerekce' }, l.map(g => el('li', null, g)));

RAPOR_CIZ.denetim = k => {
  const g = bugun(), bas = el('input', { type: 'date', value: H.gunEkle(g, -365) }), bit = el('input', { type: 'date', value: g });
  const kural = secim([{ d: '', a: 'Hepsi' }].concat(Object.entries(AKILLI.KURAL_AD).map(([d, a]) => ({ d, a }))), '');
  const kap = el('div');
  const ciz = () => {
    const l = AKILLI.denetim(DB, g, { bas: bas.value, bit: bit.value }).filter(x => !kural.value || x.kural === kural.value);
    const say = {}; for (const x of l) say[x.kural] = (say[x.kural] || 0) + 1;
    kap.replaceChildren(
      el('div', { class: 'kartlar kucuk calisma-kartlar' }, ozetKart('Şüpheli kayıt', String(l.length), l.length ? 'tek tek bakın' : 'temiz', l.length ? 'uyari' : 'iyi', null, 'ara'),
        ...Object.entries(say).map(([a, n]) => ozetKart(AKILLI.KURAL_AD[a], String(n), '', '', () => { kural.value = a; ciz(); }))),
      el('p', { class: 'aciklama' }, 'Bunlar HATA değil ŞÜPHE: geçmişinize göre alışılmadık kayıtlar. Program hiçbir kaydı kendiliğinden değiştirmez. ' +
        'Ölçüt: medyan + MAD (değiştirilmiş z ≥ ' + AKILLI.ESIK.z + ') VE göreli kapı (fiyat %' + Math.round(AKILLI.ESIK.fiyatOran * 100) + ', tutar ' + AKILLI.ESIK.belgeUst + ' kat); karşılaştırma önce carinin kendi geçmişi (≥' + AKILLI.ESIK.kendi + '), sonra ürün / kategori, sonra genel.'),
      tablo({ kolonlar: [
        { ad: 'Tarih', al: x => x.tarih, tur: 'tarih' },
        { ad: 'Kayıt', al: x => x.belge || (x.tablo === 'hesaplar' ? 'Kasa' : ''), ciz: x => el('span', null, x.belge || (x.tablo === 'hesaplar' ? 'Kasa' : ''), el('br'), el('small', { class: 'aciklama' }, x.cari)) },
        { ad: 'Şüphe', al: x => x.baslik, ciz: x => el('div', null, yzSeviye(x.seviye), ' ', el('b', null, x.baslik), yzGerekce(x.gerekce)), sinif: 'uzun' },
        { ad: 'Tutar', al: x => x.tutar, tur: 'paraK' }],
      satirlar: l, bos: 'Bu dönemde şüpheli kayıt yok', satirTik: x => x.tablo === 'belgeler' ? belgeForm(bul('belgeler', x.id)) : git(x.hedef || 'kasa') }));
  };
  for (const x of [bas, bit, kural]) x.addEventListener('change', ciz);
  k.append(el('div', { class: 'suzgec' }, alan('Başlangıç', bas), alan('Bitiş', bit), alan('Kural', kural)), kap);
  ciz();
};

RAPOR_CIZ.nakittakvim = k => {
  const g = bugun(), t = AKILLI.nakitTakvimi(DB, g), o = AKILLI.ongoru(DB, g, 3);
  const acik = new Set();
  const liste = el('div');
  const cizListe = () => liste.replaceChildren(...t.kovalar.filter(x => acik.has(x.ad)).map(x => el('div', { class: 'bolum' }, el('h2', null, x.baslik),
    tablo({ kolonlar: [{ ad: 'Vade', al: y => y.vade, tur: 'tarih' }, { ad: 'Kalem', al: y => y.ad }, { ad: 'Cari', al: y => y.cari, sinif: 'uzun' },
      { ad: 'Giriş', al: y => y.yon === 'giris' ? y.tutar : '', tur: 'paraK', toplam: true }, { ad: 'Çıkış', al: y => y.yon === 'cikis' ? y.tutar : '', tur: 'paraK', toplam: true }],
    satirlar: x.kalemler, bos: 'Kalem yok', satirTik: y => y.belgeId ? belgeForm(bul('belgeler', y.belgeId)) : y.cariId && git('cari/' + y.cariId) }))));
  k.append(el('div', { class: 'bolum' }, el('h2', null, 'Kesin takvim'),
    el('p', { class: 'aciklama' }, 'Bugünkü nakit (kasa + banka + kart): ' + paraK(t.nakit) + ' ₺. Açık fatura kalanları, çekler ve kredi taksitleri vadesine göre. Satıra basınca kalemler açılır.'),
    tablo({ kolonlar: [{ ad: 'Dönem', al: x => x.baslik, ciz: x => el('b', null, x.baslik), sinif: 'uzun' }, { ad: 'Girecek', al: x => x.giris, tur: 'paraK', toplam: true },
      { ad: 'Çıkacak', al: x => x.cikis, tur: 'paraK', toplam: true }, { ad: 'Net', al: x => x.giris - x.cikis, tur: 'paraK' },
      { ad: 'Dönem sonu nakit', al: x => x.bakiye, ciz: x => el('b', { class: x.bakiye < 0 ? 'eksi' : '' }, paraK(x.bakiye)) }, { ad: 'Kalem', al: x => x.kalemler.length }],
    satirlar: t.kovalar, satirTik: x => { acik.has(x.ad) ? acik.delete(x.ad) : acik.add(x.ad); cizListe(); } })), liste);
  const ar = x => paraK(x.alt) + ' – ' + paraK(x.ust);
  k.append(el('div', { class: 'bolum' }, el('h2', null, 'Öngörü (tahmin — kesin değil)'),
    o.yeterli ? el('div', null, el('p', { class: 'aciklama' }, 'Son ' + o.ay + ' ayın alt ve üst çeyreği' + (o.aylar.some(x => x.gecenYil) ? '; geçen yılın aynı ayı aralığa katıldı' : '') + '. Tek sayı değil, ARALIK: gerçekleşen çoğunlukla bu bandın içinde kalır.'),
      tablo({ kolonlar: [{ ad: 'Ay', al: x => ayAdi(x.ay) }, { ad: 'Satış (KDV hariç)', al: x => ar(x.satis) }, { ad: 'Alış + gider', al: x => ar(x.gider) },
        { ad: 'Tahsilat (nakit giriş)', al: x => ar(x.giris) }, { ad: 'Ödeme (nakit çıkış)', al: x => ar(x.cikis) }], satirlar: o.aylar }))
      : el('p', { class: 'aciklama' }, 'Tahmin için en az 3 aylık geçmiş gerekir (şu an ' + o.ay + ' ay).')));
};

RAPOR_CIZ.caririsk = k => {
  const l = AKILLI.cariRiskleri(DB, bugun());
  const sinif = s => el('span', { class: 'rozet ' + (s === 'yüksek' ? 'kirmizi' : s === 'orta' ? 'sari' : 'yesil') }, s);
  k.append(el('div', { class: 'kartlar kucuk calisma-kartlar' }, ['yüksek', 'orta', 'düşük'].map(s => ozetKart(s[0].toLocaleUpperCase('tr') + s.slice(1) + ' risk', String(l.filter(x => x.sinif === s).length), 'müşteri', s === 'yüksek' ? 'uyari' : ''))),
    el('p', { class: 'aciklama' }, 'Puan: gecikme (1-30 gün +1, 31-90 +2, 90+ +3), borcun yarısı gecikmiş +1, ortalama ödeme 45 günü geçiyor +1, karşılıksız çek +3, limit aşımı +2 (%80 +1), 90 gündür tahsilat yok +1. 0-1 düşük · 2-3 orta · 4+ yüksek. Gerekçe satırda yazılı.'),
    tablo({ kolonlar: [{ ad: 'Müşteri', al: x => x.cari.ad, ciz: x => el('span', null, el('b', null, x.cari.ad), ' ', x.rozetler.map(r => el('span', { class: 'rozet gri' }, r))), sinif: 'uzun' },
      { ad: 'Risk', al: x => x.puan, ciz: x => el('span', null, sinif(x.sinif), ' ', String(x.puan)) },
      { ad: 'Gerekçe (adım adım)', al: x => x.gerekce.map(g => g.ad).join(' · '), ciz: x => x.gerekce.length ? el('ol', { class: 'yz-gerekce' }, x.gerekce.map(g => el('li', null, '+' + g.puan + ' ' + g.ad, el('small', { class: 'aciklama' }, ' — ' + g.acik)))) : el('small', { class: 'aciklama' }, 'sorun görülmedi') },
      { ad: 'Bakiye', al: x => x.bakiye, tur: 'paraK' }, { ad: 'Gecikmiş', al: x => x.gecikmis, tur: 'paraK' }],
    satirlar: l, bos: 'Müşteri yok', satirTik: x => git('cari/' + x.cari._id) }));
};

RAPOR_CIZ.eslestir = k => {
  const e = AKILLI.tahsilatEslestir(DB, bugun(), 30);
  k.append(el('div', { class: 'kartlar kucuk calisma-kartlar' },
    ozetKart('Bugünkü nakit', paraK(e.nakit) + ' ₺', 'kasa + banka + kart', '', null, 'cuzdan'),
    ozetKart('30 günde girecek', paraK(e.giris) + ' ₺', 'vadesi gelecek alacak + çek', '', null, 'alacak'),
    ozetKart('30 günde çıkacak', paraK(e.cikis) + ' ₺', 'gecikmiş dahil borç, çek, taksit', '', null, 'borc'),
    ozetKart(e.acik < 0 ? 'NAKİT AÇIĞI' : '30. gün nakit', paraK(e.acik) + ' ₺', e.acik < 0 ? (e.kapaniyor ? 'gecikmiş alacaklar kapatıyor' : 'gecikmiş alacaklar da yetmiyor') : 'açık yok', e.acik < 0 ? 'uyari' : 'iyi')),
  el('p', { class: 'aciklama' }, e.acik < 0 ? 'Açığı kapatmak için önce bu müşteriler aranmalı (gecikmişi olan → düşük riskli → büyük tutar). "Yeter" işaretli satıra kadar tahsil edilirse açık kapanır.'
    : '30 gün içinde nakit açığı görünmüyor. Yine de gecikmiş alacaklar aşağıda, aranma sırasıyla.'),
  tablo({ kolonlar: [{ ad: 'Sıra', al: (x, i) => '', ciz: x => String(e.oneriler.indexOf(x) + 1) }, { ad: 'Müşteri', al: x => x.cari, sinif: 'uzun' },
    { ad: 'Gecikmiş', al: x => x.gecikmis, tur: 'paraK', toplam: true }, { ad: '30 gün içinde', al: x => x.yakin, tur: 'paraK', toplam: true },
    { ad: 'Risk', al: x => x.risk }, { ad: 'Birikimli', al: x => x.kumulatif, ciz: x => el('span', null, paraK(x.kumulatif), x.yeter ? el('span', { class: 'rozet yesil' }, ' yeter') : null) }],
  satirlar: e.oneriler, bos: 'Açık alacak yok', satirTik: x => git('cari/' + x.cariId) }));
};

RAPOR_CIZ.kapanis = k => {
  const g = bugun(), aylar = [];
  for (let i = 0; i < 12; i++) aylar.push(H.ayEkle(g.slice(0, 7), -i));
  const ay = secim(aylar.map(a => ({ d: a, a: ayAdi(a) })), H.ayEkle(g.slice(0, 7), g.slice(8) <= '10' ? -1 : 0));
  const kap = el('div');
  const ciz = () => {
    const eBek = typeof edBekleyenMi === 'function' ? DB.belgeler.filter(b => { try { return edBekleyenMi(b); } catch (e) { return false; } }).length : null;
    const m = AKILLI.kapanisListesi(DB, ay.value, g, { eBekleyen: eBek });
    const DURUM = { tamam: ['yesil', '✓ Tamam'], bak: ['sari', 'Bakılacak'], el: ['gri', 'Elle'], bilgi: ['gri', 'Bilgi'] };
    kap.replaceChildren(el('p', { class: 'aciklama' }, m.filter(x => x.durum === 'bak').length + ' madde bakılacak, ' + m.filter(x => x.durum === 'el').length + ' madde elle yapılacak.'),
      el('ol', { class: 'yz-kapanis' }, m.map(x => el('li', { class: x.durum }, el('span', { class: 'rozet ' + DURUM[x.durum][0] }, DURUM[x.durum][1]), el('b', null, x.ad), el('p', null, x.ne),
        x.hedef ? el('a', { href: '#' + x.hedef }, 'Aç →') : null))));
  };
  ay.addEventListener('change', ciz);
  k.append(el('div', { class: 'suzgec' }, alan('Kapanacak ay', ay)), kap);
  ciz();
};

function akilliAyarBolumu() {
  const kutu = el('input', { type: 'checkbox' }); kutu.checked = DB.ayar.yzKayitDenetim !== false;
  kutu.addEventListener('change', async () => { try { await ayarYaz({ yzKayitDenetim: kutu.checked }); bildir(kutu.checked ? 'Kayıtta denetim açık' : 'Kayıtta denetim kapalı'); } catch (e) { bildir(e.message, 'hata'); kutu.checked = !kutu.checked; } });
  if (izleyiciMi()) kutu.disabled = true;
  return el('div', { class: 'bolum form' }, el('h2', null, 'Programın kendi yapay zekâsı'),
    el('p', { class: 'aciklama' }, 'Bilge kapalıyken de çalışır; internete bağlanmaz. Ara (Ctrl+K) sorulara CEVAP KARTI verir (harf K: kendi kuralları, B: Bilge eşledi, Ö: daha önce seçtiniz) — kartın rakamı her zaman ilgili rapordan gelir. ' +
      'Raporlar → Akıllı raporlar: Veri Denetimi, Nakit Takvimi & Öngörü, Cari Riski, Tahsilat Eşleştirme, Dönem Kapanışı.'),
    el('label', { class: 'kutu-etiket' }, kutu, ' Belge kaydederken olağan dışı fiyat / tutar, olası mükerrer, yanlış vade ve KDV oranını sor ("Düzelt / Yine de kaydet")'),
    el('div', { class: 'dugmeler' }, dugme('Veri Denetimi', () => git('raporlar/denetim')), dugme('Dönem Kapanışı', () => git('raporlar/kapanis'))));
}

const BELGE_ESIK = 0.36;
let BELGE_SONUC = { q: '', liste: [], zaman: 0 }, BELGE_ZAMAN = null, BELGE_ESITLENDI = '';
const pdfEkler = () => (DB.ekler || []).filter(e => /pdf/i.test(e.tur || '') || /\.pdf$/i.test(e.ad || ''));
async function sha1Hex(s) { const b = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
async function akilliBelgeEsitle() {   // dönüş: bu çağrıda dizine yeni dosya gönderildi mi
  if (BELGE_ESITLENDI === FIRMA) return 0;
  BELGE_ESITLENDI = FIRMA;
  let n = 0;
  const ekler = await Promise.all(pdfEkler().map(async e => ({ id: e._id, h: await sha1Hex(e._id), ad: e.ad || 'ek' })));
  for (let i = 0; ekler.length && i < 20; i++) { let c; try { c = await api('/api/bilge/esitle', { firma: FIRMA, ekler }); } catch (e) { return n; } n += c.gonderilen || 0; if (!c.ok || !c.kalan) break; }
  return n;
}
function akilliBelgeAra(soru, yenile) {   // sonuç sonradan gelir → yenile(); o zamana kadar []
  if (BELGE_SONUC.q === soru && (BELGE_SONUC.liste.length || Date.now() - BELGE_SONUC.zaman < 15000)) return BELGE_SONUC.liste;
  clearTimeout(BELGE_ZAMAN);
  const pdf = pdfEkler();
  if (!pdf.length || !(window.crypto && crypto.subtle) || AKILLI.norm(soru).split(' ').length < 2) return [];
  BELGE_ZAMAN = setTimeout(async () => {
    let c;
    try {
      if (await akilliBelgeEsitle()) await new Promise(r => setTimeout(r, 3000));   // yeni gönderilen PDF'lerin okunması için
      c = await api('/api/bilge/ara', { firma: FIRMA, soru: soru.slice(0, 300), n: 5 });
    } catch (e) { return; }
    if (!c || !c.ok || !c.sonuclar) return;
    const harita = new Map(await Promise.all(pdf.map(async e => [await sha1Hex(e._id), e])));
    BELGE_SONUC = { q: soru, zaman: Date.now(), liste: c.sonuclar.filter(x => x.skor >= BELGE_ESIK && harita.has(x.id)).map(x => Object.assign({}, x, { ek: harita.get(x.id) })) };
    if (BELGE_SONUC.liste.length && document.querySelector('.komut-paleti')) yenile();
  }, 600);
  return [];
}
const ekKaydiAdi = e => { const b = e.tablo === 'belgeler' && (DB.belgeler || []).find(x => x._id === e.kayitId); return b ? (b.no || 'belge') + ' · ' + tarihG(b.tarih) : ''; };
