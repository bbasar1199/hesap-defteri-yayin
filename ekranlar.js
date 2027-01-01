'use strict';

const GIDER_TURLERI = [
  { d: 'fis', a: 'Fiş / Fatura' }, { d: 'maas', a: 'Maaş / Prim' }, { d: 'vergi', a: 'Vergi / SGK' }, { d: 'banka', a: 'Banka Masrafı' }];
const giderTurAd = t => (GIDER_TURLERI.find(x => x.d === t) || GIDER_TURLERI[0]).a;
const BELGE_TIP = {
  satis: { ad: 'Satış', cogul: 'Satışlar', onek: 'S', cari: 'Müşteri', cariTur: 'musteri', yeni: { tur: 'satis', altTur: 'fatura' }, kat: 'gelirKategorileri', dahil: false, ekran: 'satislar' },
  alis: { ad: 'Alış Faturası', cogul: 'Alışlar', onek: 'A', cari: 'Tedarikçi', cariTur: 'tedarikci', yeni: { tur: 'gider', altTur: 'alis' }, kat: 'giderKategorileri', katVars: 'Mal Alışı', dahil: false, ekran: 'alislar' },
  gider: { ad: 'Gider', cogul: 'Giderler', onek: 'G', cari: 'Tedarikçi / Personel / Kişi', cariTur: '', yeni: { tur: 'gider', altTur: 'fis' }, kat: 'giderKategorileri', dahil: true, ekran: 'giderler' },
  gelir: { ad: 'Gelir', cogul: 'Diğer Gelirler', onek: 'GL', cari: 'Kimden (isteğe bağlı)', cariTur: '', yeni: { tur: 'satis', altTur: 'gelir' }, kat: 'gelirKategorileri', dahil: true, ekran: 'gelirler' },
  teklif: { ad: 'Teklif', cogul: 'Teklifler', onek: 'T', cari: 'Müşteri', cariTur: 'musteri', yeni: { tur: 'teklif' }, kat: 'gelirKategorileri', dahil: false, ekran: 'teklifler', tablo: 'teklifler', taslak: true },
  mustahsil: { ad: 'Müstahsil Makbuzu', cogul: 'Müstahsil Makbuzları', onek: 'MM', cari: 'Müstahsil (çiftçi)', cariTur: 'mustahsil', yeni: { tur: 'gider', altTur: 'mustahsil' }, kat: 'giderKategorileri', katVars: 'Mal Alışı', dahil: false, ekran: 'mustahsil' },
  smm: { ad: 'Serbest Meslek Makbuzu', cogul: 'Serbest Meslek Makbuzları', onek: 'SM', cari: 'Müşteri (hizmeti alan)', cariTur: 'musteri', yeni: { tur: 'satis', altTur: 'smm' }, kat: 'gelirKategorileri', katVars: 'Serbest Meslek', dahil: false, ekran: 'smm' },
  siparis: { ad: 'Sipariş', cogul: 'Siparişler', onek: 'SP', cari: 'Müşteri', cariTur: 'musteri', yeni: { tur: 'siparis' }, kat: 'gelirKategorileri', dahil: false, ekran: 'teklifler', tablo: 'teklifler', taslak: true },
  alissiparis: { ad: 'Satın Alma Siparişi', cogul: 'Verilen Siparişler', onek: 'VS', cari: 'Tedarikçi', cariTur: 'tedarikci', yeni: { tur: 'alissiparis' }, kat: 'giderKategorileri', katVars: 'Mal Alışı', dahil: false, ekran: 'teklifler', tablo: 'teklifler', taslak: true },
  irsaliye: { ad: 'İrsaliye', cogul: 'İrsaliyeler', onek: 'IR', cari: 'Alıcı', cariTur: 'musteri', yeni: { tur: 'irsaliye' }, kat: 'gelirKategorileri', dahil: false, ekran: 'edonusum', tablo: 'teklifler', taslak: true },
};
const belgeTip = b => b.tur === 'alissiparis' ? 'alissiparis' : b.tur === 'irsaliye' ? 'irsaliye' : b.tur === 'teklif' ? 'teklif' : b.tur === 'siparis' ? 'siparis' : b.tur === 'satis' ? (b.altTur === 'gelir' ? 'gelir' : b.altTur === 'smm' ? 'smm' : 'satis') : (b.altTur === 'alis' ? 'alis' : b.altTur === 'mustahsil' ? 'mustahsil' : 'gider');
const yeniBelge = tip => Object.assign({}, BELGE_TIP[tip].yeni);
const varsayilanKdv = () => DB.ayar.kdvVarsayilan != null && DB.ayar.kdvVarsayilan !== '' ? +DB.ayar.kdvVarsayilan : 20;
function vadeGunu(tip, c) {
  if (c && c.vadeGun != null && c.vadeGun !== '') return +c.vadeGun || 0;
  return tip === 'satis' ? +DB.ayar.satisVadeGun || 0 : tip === 'alis' ? +DB.ayar.alisVadeGun || 0 : 0;
}
const KDV_ORANLARI = [0, 1, 10, 20];
const FATURA_TIPLERI = [{ d: 'SATIS', a: 'Satış faturası' }, { d: 'IADE', a: 'İade faturası (tedarikçiye iade)' }];
const cariAd = id => { const c = bul('cariler', id); return c ? c.ad : ''; };
const hesapAd = id => { const a = bul('hesaplar', id); return a ? a.ad : ''; };
const hesapSecenek = () => DB.hesaplar.filter(a => !a.arsiv && H.nakitHesapMi(a)).map(a => ({ d: a._id, a: a.ad }));
async function hesapGerek() {
  if (hesapSecenek().length) return true;
  if (izleyiciMi()) { bildir('Kayıtlı kasa / banka hesabı yok', 'hata'); return false; }
  bildir('Önce hesabı açalım — kaydedince işleme devam edilir');
  await hesapForm({});
  return !!hesapSecenek().length;
}
const HESAP_TUR_AD = { kasa: 'Kasa', banka: 'Banka', kart: 'Kredi Kartı', cekAlinan: 'Çek portföyü', cekVerilen: 'Verilen çekler', kredi: 'Kredi (borç)' };
const HAREKET_AD = { tahsilat: 'Tahsilat', odeme: 'Ödeme', virman: 'Virman' };

function ozetKart(baslik, deger, alt, sinif, tik, ik, ek) {
  return el(tik ? 'button' : 'div', { class: 'kart ' + (sinif || '') + (ik ? ' simgeli' : ''), type: tik ? 'button' : null, onclick: tik || null },
    ik ? el('span', { class: 'kart-ikon' }, ikon(ik, 20)) : null,
    el('small', null, baslik), el('b', null, deger), alt ? el('span', null, alt) : null, ek || null);
}
function kisaPara(k) {
  const tl = (k || 0) / 100, m = Math.abs(tl), f = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 });
  return (tl < 0 ? '−' : '') + (m >= 1e6 ? f.format(m / 1e6) + ' Mn' : m >= 1e3 ? f.format(m / 1e3) + ' B' : f.format(m));
}
function zamanOnce(z) {
  if (!z) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(z)) return tarihG(z);
  const d = (Date.now() - new Date(z).getTime()) / 1000;
  if (!isFinite(d) || d < 0) return tarihG(z);
  return d < 60 ? 'az önce' : d < 3600 ? Math.floor(d / 60) + ' dk önce' : d < 86400 ? Math.floor(d / 3600) + ' saat önce' : d < 7 * 86400 ? Math.floor(d / 86400) + ' gün önce' : tarihG(z);
}
const DURUM_ISLER = [];
const DURUM_TARIH = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'full' });
const DURUM_VADE = { tahsilat: { tur: 'satis', ad: 'Tahsil edilecekler' }, odeme: { tur: 'gider', ad: 'Ödenecekler' } };
const durumGrafikSecimi = { aySayisi: 6, ay: '' };

function aylikKarsilastirmaGrafik(aylar, secili, {
  baslik = 'Gelir ve gider', altBaslik, donemler = [], ilkEtiket = 'Gelir', ikinciEtiket = 'Gider',
  ayTik, ekBilgi,
} = {}) {
  const secim = el('div', { class: 'durum-donem', role: 'group', 'aria-label': 'Grafik dönemi' });
  const cubuklar = el('div', { class: 'durum-cubuklar', role: 'group', 'aria-label': 'Aylar' });
  const olcek = el('div', { class: 'durum-olcek', 'aria-hidden': 'true' });
  const bilgi = el('div', { class: 'durum-grafik-bilgi', 'aria-live': 'polite' });
  const donemDugmeleri = donemler.map(n => el('button', { type: 'button', onclick: () => {
    secili.aySayisi = n;
    cizGrafik();
  } }, n + ' ay'));
  secim.append(...donemDugmeleri);
  function ayGorunurYap() {
    if (!cubuklar.isConnected) return;
    const hedef = $('[aria-pressed="true"]', cubuklar)?.getBoundingClientRect();
    if (!hedef) return;
    const alan = cubuklar.getBoundingClientRect();
    if (hedef.left < alan.left) cubuklar.scrollLeft += hedef.left - alan.left - 3;
    else if (hedef.right > alan.right) cubuklar.scrollLeft += hedef.right - alan.right + 3;
  }
  function aySec(a) {
    secili.ay = a.ay;
    for (const b of cubuklar.children) b.setAttribute('aria-pressed', String(b.dataset.ay === a.ay));
    bilgi.replaceChildren(el('strong', null, ayAdi(a.ay)),
      el('span', { class: 'durum-gelir' }, ilkEtiket + ' ', el('b', null, paraK(a.gelir) + ' ₺')),
      el('span', { class: 'durum-gider' }, ikinciEtiket + ' ', el('b', null, paraK(a.gider) + ' ₺')),
      el('span', { class: 'durum-net' }, 'Net ', el('b', { class: a.gelir < a.gider ? 'eksi' : '' }, paraK(a.gelir - a.gider) + ' ₺')),
      ...(ekBilgi ? ekBilgi(a) : []));
  }
  function cizGrafik() {
    const gorunen = secili.aySayisi ? aylar.slice(-secili.aySayisi) : aylar;
    const aktif = gorunen.find(a => a.ay === secili.ay) || gorunen[gorunen.length - 1];
    const degerler = gorunen.flatMap(a => [a.gelir, a.gider]);
    const ust = Math.max(0, ...degerler), alt = Math.min(0, ...degerler), aralik = ust - alt || 1;
    const yuzde = v => (v - alt) / aralik * 100;
    const seviyeler = ust === alt ? [0] : [ust, Math.round((ust + alt) / 2), alt];
    olcek.replaceChildren(...seviyeler.map(v => el('span', { style: 'bottom:' + yuzde(v) + '%' }, kisaPara(v))));
    const cubuk = (v, renk, plan = 0) => el('span', {
      class: 'durum-cubuk ' + renk,
      style: 'height:' + (Math.abs(v) / aralik * 100) + '%;bottom:' + yuzde(Math.min(0, v)) + '%'
    }, v > 0 && plan > 0 ? el('span', { class: 'durum-cubuk-plan', style: 'height:' + plan / v * 100 + '%' }) : null);
    donemDugmeleri.forEach((b, i) => b.setAttribute('aria-pressed', String(donemler[i] === secili.aySayisi)));
    cubuklar.replaceChildren(...gorunen.map(a => el('button', {
      type: 'button', class: 'durum-grafik-ay', 'data-ay': a.ay, 'aria-label': ayAdi(a.ay), onclick: () => {
        aySec(a);
        ayTik?.(a.ay);
      }
    }, el('span', { class: 'durum-grafik-cizim', 'aria-hidden': 'true' },
      el('span', { class: 'durum-grafik-sifir', style: 'bottom:' + yuzde(0) + '%' }),
      cubuk(a.gelir, 'durum-gelir', a.planGiris), cubuk(a.gider, 'durum-gider', a.planCikis)),
    el('span', null, AY_ADLARI[+a.ay.slice(5) - 1].slice(0, 3)))));
    aySec(aktif);
    requestAnimationFrame(ayGorunurYap);
  }
  cizGrafik();
  const bolum = el('section', { class: 'bolum durum-grafik' },
    el('div', { class: 'bolum-ust' }, el('div', null, el('h2', null, baslik), altBaslik ? el('p', { class: 'durum-alt' }, altBaslik) : null),
      donemler.length ? secim : null),
    el('div', { class: 'durum-grafik-alani' }, olcek, cubuklar), bilgi);
  return { bolum, ayGoster(ay) {
    const a = aylar.find(x => x.ay === ay);
    if (a && secili.ay !== ay) { aySec(a); ayGorunurYap(); }
  } };
}

function durumVadeTablosu(liste, kimlik) {
  const tabloKap = tablo({
    kimlik,
    kolonlar: [
      { ad: 'Vade', al: r => r.vade, tur: 'tarih' },
      { ad: 'Cari', al: r => cariAd(r.belge.cariId) || r.belge.aciklama || '—', sinif: 'kisalt' },
      { ad: 'Belge', al: r => r.belge.no || (r.belge.devir ? 'Devir' : '—') },
      { ad: 'Kalan', al: r => r.kalan, tur: 'paraK' },
    ],
    satirlar: liste, sirala: 'Vade', bos: 'Bu vade aralığında açık kayıt yok.',
    satirSinif: r => r.gecikti ? 'gecikti' : '',
    satirTik: r => r.belge.devir ? git('cari/' + r.belge.cariId) : belgeForm(r.belge),
  });
  tabloKap.classList.add('durum-vade-tablo');
  return tabloKap;
}

EKRANLAR.durum = {
  ciz(k, vade, filtre) {
    const g = bugun();
    if (Object.hasOwn(DURUM_VADE, vade)) {
      const { tur, ad } = DURUM_VADE[vade];
      if (!['geciken', 'yaklasan'].includes(filtre)) filtre = '';
      const liste = H.ozet(DB, g, filtre === 'yaklasan' ? 30 : null).yaklasan
        .filter(y => y.belge.tur === tur && (filtre === 'geciken' ? y.gecikti : filtre === 'yaklasan' ? !y.gecikti : true));
      const yol = '#durum/' + vade;
      k.append(ekranBaslik(ad, el('a', { class: 'dugme', href: '#durum' }, '← Güncel Durum')),
        el('nav', { class: 'sekmeler', 'aria-label': 'Vade filtresi' },
          [['', 'Tümü'], ['geciken', 'Gecikmiş'], ['yaklasan', 'Bugün ve sonraki 30 gün']].map(([id, baslik]) => {
            const etkin = (filtre || '') === id;
            return el('a', { href: yol + (id ? '/' + id : ''), class: etkin ? 'etkin' : '', 'aria-current': etkin ? 'page' : null }, baslik);
          })),
        el('section', { class: 'bolum durum-vade-tam' }, el('p', { class: 'durum-vade-ozet' }, liste.length + ' vade kaydı',
          el('strong', null, 'Toplam ' + paraK(liste.reduce((t, y) => t + y.kalan, 0)) + ' ₺')), durumVadeTablosu(liste, vade + '-liste')));
      return;
    }
    const o = H.ozet(DB, g), simdi = new Date();
    const aylar = [], yillik = {};
    for (let i = 11; i >= 0; i--) {
      const ay = H.ayEkle(g.slice(0, 7), -i), yil = ay.slice(0, 4), m = +ay.slice(5) - 1;
      yillik[yil] ||= H.gelirGider(DB, yil).toplam;
      const t = yillik[yil];
      aylar.push({ ay, gelir: t.satis[m] + t.digerGelir[m], gider: t.alis[m] + t.giderler[m] });
    }
    const yazabilir = !izleyiciMi();
    const eBekleyen = eAyar().entegrator ? DB.belgeler.filter(b => !b.iptal && !(b.eBelge && b.eBelge.ettn) &&
      ((b.tur === 'satis' && b.altTur !== 'gelir') || b.altTur === 'mustahsil')).length : 0;
    const dur = H.stokDurumu(DB), stoklu = DB.urunler.filter(H.stokTakipli);
    const kritik = stoklu.filter(x => x.kritikStok !== '' && x.kritikStok != null && ((dur.get(x._id) || {}).toplam || 0) <= +x.kritikStok);

    const eylemler = [
      ['arti', 'Yeni satış', 'satislar', () => belgeForm(yeniBelge('satis')), 'ana'],
      ['sepet', 'Yeni alış', 'alislar', () => belgeForm(yeniBelge('alis'))],
      ['gelirgider', 'Yeni gider', 'giderler', () => belgeForm(yeniBelge('gider'))],
      ['alacak', 'Tahsilat', 'kasa', () => hareketForm({ tur: 'tahsilat' })],
      ['borc', 'Ödeme', 'kasa', () => hareketForm({ tur: 'odeme' })],
      ['simsek', 'Hızlı satış', 'satislar', () => git('hizlisatis')],
    ].filter(([, , ekran]) => yazabilir && ekranIzinli(ekran));
    k.append(el('header', { class: 'durum-baslik' },
      el('div', null, el('h1', null, 'Güncel Durum'), DB.ayar.firmaAdi ? el('p', null, DB.ayar.firmaAdi) : null),
      el('time', { datetime: g }, ikon('takvim', 17), DURUM_TARIH.format(simdi))));
    const bugunYeri = el('section', { class: 'bolum durum-bugun' });

    { const bugunB = DB.belgeler.filter(b => !b.iptal && b.tarih === g), bugunH = DB.hareketler.filter(h => h.tarih === g);
      const topB = f => bugunB.filter(f).reduce((t, b) => t + H.belgeTutarK(b).toplam, 0), topH = tur => bugunH.filter(h => h.tur === tur).reduce((t, h) => t + H.kurus(h.tutar), 0);
      const parca = [['Satış', topB(b => b.tur === 'satis' && b.altTur !== 'gelir' && !H.iadeMi(b)), 'satislar', 'satis'], ['Tahsilat', topH('tahsilat'), 'kasa', 'alacak'],
        ['Ödeme', topH('odeme'), 'kasa', 'borc'], ['Alış', topB(H.alisMi), 'alislar', 'sepet'],
        ['Gider', topB(b => b.tur === 'gider' && !H.alisMi(b)), 'giderler', 'gelirgider']].filter(p => p[1]);
      const bt = butceKaydi(g.slice(0, 4)), ayNo = +g.slice(5, 7) - 1, hedef = bt && bt.kalemler && bt.kalemler.satis ? H.kurus(bt.kalemler.satis[ayNo]) : 0;
      const ayGun = +H.gunEkle(H.ayEkle(g.slice(0, 7), 1) + '-01', -1).slice(8), beklenen = hedef * (+g.slice(8)) / ayGun;
      const yan = [
        o.cekPortfoy || o.cekBorc ? ['Çek / senet', paraK(o.cekPortfoy) + ' ₺' + (o.cekBorc ? ' · verilen ' + paraK(o.cekBorc) + ' ₺' : ''), 'cekler', 'cek', ''] : null,
        o.krediBorc ? ['Kredi borcu', paraK(o.krediBorc) + ' ₺', 'krediler', 'banka', ''] : null,
        stoklu.length ? ['Stok değeri', paraK(stoklu.reduce((t, x) => t + ((dur.get(x._id) || {}).deger || 0), 0)) + ' ₺', 'stok', 'kutu', ''] : null,
        hedef ? ['Satış hedefi', '%' + Math.round(o.aySatis * 100 / hedef) + ' · ' + kisaPara(o.aySatis) + ' / ' + kisaPara(hedef), 'raporlar/butce', 'grafik', o.aySatis >= beklenen ? 'iyi' : 'geride',
          'Ayın ' + (+g.slice(8)) + '. günü için beklenen: ' + paraK(Math.round(beklenen)) + ' ₺ — ' + (o.aySatis >= beklenen ? 'hedefin önünde' : 'hedefin gerisinde')] : null].filter(Boolean);
      bugunYeri.append(el('div', null, el('h2', null, 'Bugünün hareketleri'), el('div', { class: 'durum-bugun-liste' },
        parca.length ? parca.map(([ad, v, ekr, ik]) => el('a', { href: '#' + ekr, class: 'bugun-parca' }, ikon(ik, 15), el('span', null, ad), el('b', null, paraK(v) + ' ₺')))
          : bosDurum('Bugün henüz kayıt yok', 'Satış, tahsilat ya da gider girdiğinizde burada görünür.', 'takvim'))),
      yan.length ? el('div', null, el('h2', null, 'Diğer göstergeler'), el('div', { class: 'durum-bugun-liste' },
        yan.map(([ad, v, ekr, ik, sinif, ipucu]) => el('a', { href: '#' + ekr, class: 'bugun-parca yan ' + (sinif || ''), title: ipucu || null }, ikon(ik, 15), el('span', null, ad), el('b', null, v))))) : null); }

    const isler = [];
    {
      if (o.alacakGecikmis > 0) {
        const n = new Set(o.yaklasan.filter(y => y.gecikti && y.belge.tur === 'satis').map(y => y.belge.cariId).filter(Boolean)).size;
        isler.push({ ik: 'saat', onem: 'dikkat', metin: el('span', null, el('b', null, paraK(o.alacakGecikmis) + ' ₺'), ' alacağın vadesi geçti' + (n ? ' (' + n + ' cari)' : '')),
          dugmeler: [el('a', { class: 'dugme', href: '#durum/tahsilat/geciken' }, 'Gecikmiş alacaklar'), yazabilir && !window.CEP ? dugme('Hatırlat', () => topluHatirlatma()) : null] });
      }
      if (o.borcGecikmis > 0) isler.push({ ik: 'borc', onem: 'dikkat', metin: el('span', null, el('b', null, paraK(o.borcGecikmis) + ' ₺'), ' borcun ödeme günü geçti'),
        dugmeler: [el('a', { class: 'dugme', href: '#durum/odeme/geciken' }, 'Gecikmiş borçlar')] });
      { const yakin = o.krediYaklasan.filter(x => x.gecikti || x.taksit.vade <= H.gunEkle(g, 7));
        if (yakin.length) { const x = yakin[0]; isler.push({ ik: 'banka', onem: x.gecikti ? 'dikkat' : '',
          metin: el('span', null, el('b', null, x.kredi.ad), ' — ' + x.taksit.no + '. taksit ', el('b', null, para(x.taksit.toplam) + ' ₺'), (x.gecikti ? ', vadesi geçti (' : ', vadesi ') + tarihG(x.taksit.vade) + (x.gecikti ? ')' : '') + (yakin.length > 1 ? ' · ' + (yakin.length - 1) + ' taksit daha' : '')),
          dugmeler: [dugme('Krediler', () => git('krediler')), yazabilir ? dugme('Taksidi öde', () => taksitOde(x.kredi, x.taksit.no), 'ana') : null] }); } }
      { const yakin = o.cekYaklasan.filter(c => c.gecikti || c.vade <= H.gunEkle(g, 7));
        if (yakin.length) isler.push({ ik: 'cek', onem: yakin.some(c => c.gecikti) ? 'dikkat' : '', metin: el('span', null, el('b', null, yakin.length + ' çek / senedin'), ' vadesi ' + (yakin.some(c => c.gecikti) ? 'geçti ya da ' : '') + '7 gün içinde (' + paraK(yakin.reduce((t, c) => t + c.kalan, 0)) + ' ₺)'),
          dugmeler: [dugme('Çek / Senet', () => git('cekler/' + (yakin[0].yon === 'verilen' ? 'verilen' : 'alinan')))] }); }
      { const gelen = H.tekrarZamaniGelen(DB.tekrarlar, g);
        if (gelen.length) isler.push({ ik: 'takvim', metin: el('span', null, el('b', null, gelen.reduce((s, z) => s + z.tarihler.length, 0) + ' tekrarlayan işlemin'), ' zamanı geldi: ' + gelen.map(z => z.t.ad).slice(0, 3).join(', ') + (gelen.length > 3 ? '…' : '')),
          dugmeler: [dugme('Listeye bak', () => git('tekrarlar')), yazabilir ? dugme('Oluştur', () => tekrarOlusturSor(gelen), 'ana') : null] }); }
      if (eBekleyen) isler.push({ ik: 'esenk', metin: el('span', null, el('b', null, eBekleyen + ' belge'), ' e-Fatura / e-Arşiv olarak gönderilmeyi bekliyor'), dugmeler: [dugme('e-Dönüşüm', () => git('edonusum/bekleyen'))] });
      if (kritik.length) isler.push({ ik: 'kutu', metin: el('span', null, el('b', null, kritik.length + ' ürün'), ' kritik stok seviyesinde: ' + kritik.slice(0, 3).map(u => u.ad).join(', ') + (kritik.length > 3 ? '…' : '')), dugmeler: [dugme('Sipariş önerisi', () => git('stok/siparis'))] });
      { const gn = H.nakitGunluk(DB, g, 30), u = gn.acik ? null : H.nakitUyari(DB, g, 3);
        if (gn.acik) isler.push({ ik: 'cuzdan', onem: 'dikkat', metin: el('span', null, el('b', null, gn.acik.tarih === g ? 'Bugün' : tarihG(gn.acik.tarih) + ' günü'), ' kasa + banka tahmini ', el('b', null, paraK(gn.acik.bakiye) + ' ₺'), nakitNeden(gn.acik) ? ' — ' + nakitNeden(gn.acik) : ''),
          dugmeler: [dugme('Gün gün gör', () => git('raporlar/nakit'))] });
        if (u) isler.push({ ik: 'cuzdan', onem: 'dikkat', metin: el('span', null, el('b', null, ayAdi(u.ay) + ' sonunda'), ' kasa + banka tahmini ', el('b', null, paraK(u.bakiye) + ' ₺'), ' — eksiye düşebilir (vadeli tahsilat / ödemeler dahil)'),
          dugmeler: [dugme('Nakit akışı', () => git('raporlar/nakit'))] }); }
      for (const f of DURUM_ISLER) { try { isler.push(...(f(o, g) || [])); } catch (e) { /* ek uyarı çizilemedi */ } }
    }
    const yapilacaklar = el('section', { class: 'bolum isler durum-isler' },
      el('div', { class: 'bolum-ust' }, el('h2', null, 'Yapılacaklar'), el('span', { class: 'durum-is-sayi', 'aria-label': isler.length + ' konu' }, isler.length)),
      isler.length ? el('ul', { class: 'is-liste' }, isler.map(x => el('li', { class: x.onem || '' },
        el('span', { class: 'is-ikon' }, ikon(x.ik || 'saat', 17)),
        el('div', { class: 'is-metin' }, x.metin, el('div', { class: 'dugmeler' }, x.dugmeler || [])))))
        : bosDurum('Her şey yolunda', 'Dikkat gerektiren bir işlem yok.', 'saat'));

    const vadeAlti = tutar => tutar ? 'Gecikmiş ' + paraK(tutar) + ' ₺' : 'Gecikmiş vade yok';
    const kasaTik = ekranIzinli('kasa') ? () => git('kasa') : null;
    const raporTik = ekranIzinli('raporlar') ? () => git('raporlar/gelirgider') : null;
    const net = o.ayGelir - o.ayAlis - o.ayGider;
    k.append(el('section', { class: 'kartlar dort durum-kartlar', 'aria-label': 'Finansal özet' },
      ozetKart('Kasa ve banka', paraK(o.nakit) + ' ₺', o.hesaplar.filter(x => H.nakitHesapMi(x.hesap)).length + ' hesap · son 30 gün', 'durum-nakit' + (o.nakit < 0 ? ' eksi' : ''), kasaTik, 'cuzdan', miniCizgi(H.nakitSeyri(DB, H.gunEkle(g, -29), g).map(n => n.bakiye), 'var(--ana)')),
      ozetKart('Toplam alacak', paraK(o.alacak) + ' ₺', vadeAlti(o.alacakGecikmis), 'durum-alacak' + (o.alacakGecikmis ? ' uyari' : ''), () => git('durum/tahsilat'), 'alacak', payCubugu(o.alacak > 0 ? o.alacakGecikmis / o.alacak : 0, 'var(--vurgu)')),
      ozetKart('Toplam borç', paraK(o.borc) + ' ₺', vadeAlti(o.borcGecikmis), 'durum-borc' + (o.borcGecikmis ? ' uyari' : ''), () => git('durum/odeme'), 'borc', payCubugu(o.borc > 0 ? o.borcGecikmis / o.borc : 0, 'var(--kirmizi)')),
      ozetKart(AY_ADLARI[simdi.getMonth()] + ' ayı neti', paraK(net) + ' ₺', 'Gelir eksi gider · KDV hariç', net < 0 ? 'eksi' : '', raporTik, 'grafik', miniCizgi(aylar.slice(-6).map(x => x.gelir - x.gider), net < 0 ? 'var(--kirmizi)' : 'var(--yesil)'))),
    eylemler.length ? el('section', { class: 'durum-eylemler', 'aria-label': 'Hızlı işlemler' }, el('h2', null, 'Hızlı işlemler'),
      el('div', { class: 'hizli-islem' }, eylemler.map(([ik, ad, , f, tur]) =>
        el('button', { type: 'button', class: 'hizli ' + (tur || ''), onclick: f }, ikon(ik, 18), el('span', null, ad))))) : null,
    el('div', { class: 'iki-sutun durum-ana-izgara' }, aylikKarsilastirmaGrafik(aylar, durumGrafikSecimi, {
      altBaslik: 'Aylık tutarlar · KDV hariç', donemler: [3, 6, 12],
    }).bolum, yapilacaklar), bugunYeri);

    const iki = el('div', { class: 'iki-sutun' });
    for (const [id, { tur, ad }] of Object.entries(DURUM_VADE)) {
      const liste = o.yaklasan.filter(y => y.belge.tur === tur);
      iki.append(el('section', { class: 'bolum' },
        el('div', { class: 'bolum-ust' }, el('div', null, el('h2', null, ad), el('p', { class: 'durum-alt' }, 'Gecikmiş ve sonraki 30 gün')),
          el('a', { class: 'dugme', href: '#durum/' + id }, 'Tüm vadeler')),
        durumVadeTablosu(liste.slice(0, 4), id + '-ozet'),
        liste.length ? el('p', { class: 'durum-vade-ozet' }, liste.length + ' vade kaydı',
          el('strong', null, 'Toplam ' + paraK(liste.reduce((t, y) => t + y.kalan, 0)) + ' ₺')) : null));
    }
    k.append(iki);

    const ucAyBas = H.ayEkle(g.slice(0, 7), -2) + '-01';
    const dagilim = el('div', { class: 'bolum' }, el('div', { class: 'bolum-ust' }, el('h2', null, 'Gider dağılımı', el('small', null, ' — son 3 ay, mal alışı hariç')), dugme('Rapor', () => git('raporlar/gelirgider'))),
      halkaGrafik(H.giderDagilimi(DB, ucAyBas, g, 6).map(x => ({ ad: x.kategori, deger: x.tutar })), 'Gider'));

    const seyir = el('div', { class: 'bolum' }, el('div', { class: 'bolum-ust' }, el('h2', null, 'Kasa ve banka seyri', el('small', null, ' — son 90 gün')), dugme('Nakit akışı', () => git('raporlar/nakit'))),
      cizgiGrafik(H.nakitSeyri(DB, H.gunEkle(g, -89), g)));
    const musteri = el('div', { class: 'bolum' }, el('div', { class: 'bolum-ust' }, el('h2', null, 'En çok satış', el('small', null, ' — son 3 ay, KDV hariç')), dugme('Analiz', () => git('raporlar/analiz'))),
      yatayCubuk(H.enIyiMusteriler(DB, ucAyBas, g, 5).map(x => ({ ad: cariAd(x.cariId) || '—', deger: x.net, alt: x.belge + ' fatura', tik: () => git('cari/' + x.cariId) })), 'Son 3 ayda satış faturası yok.'));
    k.append(el('div', { class: 'iki-sutun genis-sol' }, seyir, dagilim));

    const son = DB.belgeler.filter(b => !b.iptal).map(b => ({ z: b._d || b.tarih || '', tur: 'belge', b }))
      .concat(DB.hareketler.map(h => ({ z: h._d || h.tarih || '', tur: 'hareket', h })))
      .sort((a, b) => b.z.localeCompare(a.z)).slice(0, 7);
    const akis = el('div', { class: 'bolum' }, el('div', { class: 'bolum-ust' }, el('h2', null, 'Son işlemler')),
      son.length ? el('ul', { class: 'akis' }, son.map(x => {
        if (x.tur === 'belge') {
          const b = x.b, t = BELGE_TIP[belgeTip(b)], gelir = b.tur === 'satis';
          return el('li', null, el('button', { type: 'button', onclick: () => belgeForm(b) },
            el('span', { class: 'akis-ikon ' + (gelir ? 'giris' : 'cikis') }, ikon(gelir ? 'satis' : 'sepet', 16)),
            el('span', { class: 'akis-metin' }, el('b', null, (cariAd(b.cariId) || b.aciklama || t.ad)), el('small', null, t.ad + ' · ' + (b.no || '') + ' · ' + zamanOnce(x.z))),
            el('span', { class: 'akis-tutar ' + (gelir ? 'arti' : '') }, paraK(H.belgeTutarK(b).toplam))));
        }
        const h = x.h, giris = h.tur === 'tahsilat';
        return el('li', null, el('button', { type: 'button', onclick: () => hareketForm(h) },
          el('span', { class: 'akis-ikon ' + (giris ? 'giris' : h.tur === 'odeme' ? 'cikis' : '') }, ikon(giris ? 'alacak' : h.tur === 'odeme' ? 'borc' : 'gelirgider', 16)),
          el('span', { class: 'akis-metin' }, el('b', null, cariAd(h.cariId) || h.aciklama || HAREKET_AD[h.tur] || ''), el('small', null, (HAREKET_AD[h.tur] || h.tur) + ' · ' + hesapAd(h.hesapId) + ' · ' + zamanOnce(x.z))),
          el('span', { class: 'akis-tutar ' + (giris ? 'arti' : '') }, (giris ? '+' : h.tur === 'odeme' ? '−' : '') + para(h.tutar))));
      })) : bosDurum('Henüz işlem kaydı yok', 'İlk satışınızı ya da giderinizi girin.', 'belge'));
    const hes = el('div', { class: 'bolum' }, el('div', { class: 'bolum-ust' }, el('h2', null, 'Hesaplar'), dugme('Kasa & Banka', () => git('kasa'))),
      el('ul', { class: 'akis hesap-liste' }, o.hesaplar.map(x => el('li', null, el('button', { type: 'button', onclick: () => git('hesap/' + x.hesap._id) },
        el('span', { class: 'akis-ikon' }, ikon(x.hesap.tur === 'kasa' ? 'cuzdan' : H.CEK_HESAP.includes(x.hesap.tur) ? 'cek' : 'banka', 16)),
        el('span', { class: 'akis-metin' }, el('b', null, x.hesap.ad), el('small', null, HESAP_TUR_AD[x.hesap.tur] || '')),
        el('span', { class: 'akis-tutar ' + (x.bakiye < 0 ? 'eksi' : '') }, paraK(x.bakiye)))))));
    k.append(el('div', { class: 'iki-sutun genis-sol' }, akis, hes), musteri);
  }
};

const listeSecimleri = new Map();
function listeSuzgeci(kimlik, alanlar, yenile, sifirla) {
  const anahtar = FIRMA + '/' + kimlik, onceki = listeSecimleri.get(anahtar);
  const kutular = alanlar.map(([, girdi]) => girdi);
  for (const [ad, girdi] of alanlar) {
    const deger = onceki?.get(ad);
    if (deger != null && (girdi.tagName !== 'SELECT' || [...girdi.options].some(o => o.value === deger))) girdi.value = deger;
  }
  const temizle = dugme('Temizle', () => {
    kutular.forEach(girdi => { girdi.value = ''; });
    sifirla?.();
    kutular.find(girdi => girdi.isConnected)?.focus();
    uygula();
  });
  temizle.setAttribute('aria-label', 'Liste filtrelerini temizle');
  temizle.hidden = !kutular.some(girdi => girdi.value);
  const uygula = () => {
    listeSecimleri.set(anahtar, new Map(alanlar.map(([ad, girdi]) => [ad, girdi.value])));
    temizle.hidden = !kutular.some(girdi => girdi.value);
    yenile();
  };
  kutular.forEach(girdi => girdi.addEventListener(girdi.type === 'search' ? 'input' : 'change', uygula));
  const kap = el('div', { class: 'suzgec liste-suzgec' },
    alanlar.map(([ad, girdi, gorunum]) => gorunum || alan(ad, girdi)), temizle);
  const gizlenen = alanlar.filter(([, , gorunum]) => !gorunum).map(([, girdi]) => girdi);
  if (gizlenen.length) {
    kap.classList.add('tel-kapanir');
    const ac = dugme('Ara / Süzgeç', () => { kap.classList.toggle('acik'); yaz(); if (kap.classList.contains('acik')) gizlenen.find(g => g.type === 'search')?.focus(); }, 'tel-suzgec-dugme');
    const yaz = () => { const n = gizlenen.filter(g => g.value).length; ac.textContent = '🔍 Süzgeç' + (n ? ' (' + n + ')' : '') + (kap.classList.contains('acik') ? ' ▴' : ' ▾'); ac.setAttribute('aria-expanded', String(kap.classList.contains('acik'))); };
    if (gizlenen.some(g => g.value)) kap.classList.add('acik');
    kap.addEventListener('change', yaz); kap.addEventListener('click', () => setTimeout(yaz, 0)); yaz();
    kap.append(ac);
  }
  return kap;
}

function hizliSuzgec(baslik, secenekler, secili, degistir) {
  const dugmeler = secenekler.map(([deger, ad]) => el('button', { type: 'button', onclick: () => degistir(deger) }, ad));
  const gorunum = el('div', { class: 'hizli-suzgec', role: 'group', 'aria-label': baslik }, dugmeler);
  const guncelle = () => dugmeler.forEach((b, i) => b.setAttribute('aria-pressed', String(secenekler[i][0] === secili())));
  return { gorunum, guncelle };
}

function hizliSecenekler(baslik, secenekler, girdi) {
  const sec = deger => { girdi.value = deger; girdi.dispatchEvent(new Event('change')); };
  const hizli = hizliSuzgec(baslik, secenekler, () => girdi.value, sec);
  return { ...hizli, sec(deger) {
    sec(deger);
    $('[aria-pressed="true"]', hizli.gorunum)?.focus();
  } };
}

function hizliTarihAraligi(bas, bit, g, { bugunDahil = true, yilDahil = false, tumDahil = true, son30Dahil = false, ayBuguneKadar = false } = {}) {
  const ay = g.slice(0, 7);
  const araliklar = [
    ...(tumDahil ? [['Tüm tarihler', '', '']] : []),
    ...(bugunDahil ? [['Bugün', g, g]] : []),
    ['Son 7 gün', H.gunEkle(g, -6), g],
    ...(son30Dahil ? [['Son 30 gün', H.gunEkle(g, -29), g]] : []),
    ['Bu ay', ay + '-01', ayBuguneKadar ? g : H.gunEkle(H.ayEkle(ay, 1) + '-01', -1)],
    ...(yilDahil ? [['Yılbaşından bugüne', g.slice(0, 4) + '-01-01', g]] : []),
  ];
  let sonSecim = -1;
  const uyuyor = ([, ilk, son]) => bas.value === ilk && bit.value === son;
  return hizliSuzgec('Tarih aralığı', araliklar.map(([ad], i) => [i, ad]),
    () => sonSecim >= 0 && uyuyor(araliklar[sonSecim]) ? sonSecim : araliklar.findIndex(uyuyor), i => {
      const [, ilk, son] = araliklar[i];
      bas.value = ilk; bit.value = son; sonSecim = i;
      bit.dispatchEvent(new Event('change'));
    });
}

const tarihAraligiUyarisi = () => el('p', { class: 'uyari-kutu', role: 'status', hidden: true }, 'Bitiş tarihi başlangıç tarihinden önce olamaz.');
function tarihAraligiGecerli(bas, bit, uyari) {
  const gecerli = !bas.value || !bit.value || bas.value <= bit.value;
  uyari.hidden = gecerli;
  bit.setAttribute('aria-invalid', String(!gecerli));
  return gecerli;
}

function belgeListesi(k, tip) {
  const T = BELGE_TIP[tip], tur = T.yeni.tur;
  const fatura = tip === 'satis' || tip === 'alis';
  const gelirGider = tip === 'gider' || tip === 'gelir', calismali = fatura || gelirGider;
  const g = bugun(), d = H.dagitim(DB);
  const yillar = [...new Set(DB.belgeler.filter(b => belgeTip(b) === tip).map(b => (b.tarih || '').slice(0, 4)))].filter(Boolean).sort().reverse();
  const tahsilDurumu = tip === 'satis' || tip === 'gelir';
  const durumSec = secim([{ d: 'acik', a: tahsilDurumu ? 'Tahsil edilmemiş' : 'Ödenmemiş' }, { d: 'gecikti', a: 'Gecikmiş' },
    { d: 'odendi', a: tahsilDurumu ? 'Tahsil edilmiş' : 'Ödenmiş' }], '', 'Tüm durumlar');
  const hizliDurum = calismali ? hizliSecenekler(tahsilDurumu ? 'Tahsilat durumu' : 'Ödeme durumu', [
    ['', 'Tümü'], ['acik', tahsilDurumu ? 'Açık alacak' : 'Açık borç'], ['gecikti', 'Gecikmiş'], ['odendi', tahsilDurumu ? 'Tahsil edilmiş' : 'Ödenmiş'],
  ], durumSec) : null;
  const yilSec = secim([...(gelirGider ? [{ d: 'bugun', a: 'Bugün' }] : []),
    { d: 'buay', a: 'Bu ay' }, { d: 'gecenay', a: 'Geçen ay' }, { d: 'son3', a: 'Son 3 ay' }].concat(yillar.map(y => ({ d: y, a: y }))), '', 'Tüm dönemler');
  try { const v = localStorage.getItem('muhDonem_' + tip); if (v && [...yilSec.options].some(o => o.value === v)) yilSec.value = v; } catch (e) { /* */ }
  const donemKaydet = () => { try { localStorage.setItem('muhDonem_' + tip, yilSec.value); } catch (e) { /* */ } };
  yilSec.addEventListener('change', donemKaydet);
  const donemde = t => { const v = yilSec.value, a = (t || '').slice(0, 7), bu = g.slice(0, 7);
    return !v || (v === 'bugun' ? t === g : v === 'buay' ? a === bu : v === 'gecenay' ? a === H.ayEkle(bu, -1) : v === 'son3' ? a >= H.ayEkle(bu, -2) && a <= bu : (t || '').slice(0, 4) === v); };
  const turSec = tip === 'gider' ? secim(GIDER_TURLERI, '', 'Tüm türler') : null;
  const kategoriler = gelirGider ? [...new Set(DB.belgeler.filter(b => !b.iptal && belgeTip(b) === tip && b.kategori)
    .map(b => b.kategori))].sort((a, b) => a.localeCompare(b, 'tr')) : [];
  const kategoriSec = kategoriler.length ? secim(kategoriler.map(a => ({ d: 'kat:' + a, a })).concat([{ d: 'bos', a: 'Kategorisiz' }]), '', 'Tüm kategoriler') : null;
  const etiketler = [...new Set(DB.belgeler.filter(b => belgeTip(b) === tip && b.etiket).map(b => b.etiket))].sort((a, b) => a.localeCompare(b, 'tr'));
  const etiketSec = etiketler.length ? secim(etiketler.map(e => ({ d: e, a: e })).concat([{ d: '-', a: '(etiketsiz)' }]), '', 'Tüm şube / projeler') : null;
  const ara = el('input', { type: 'search', placeholder: gelirGider ? 'Belge no, cari veya açıklama' : 'Cari, belge no veya tutar' });
  const belgeler = DB.belgeler.filter(b => belgeTip(b) === tip && !b.iptal).map(b => {
      const t = H.belgeTutarK(b), kal = d.kalan.get(b._id) || 0;
      const vade = H.acikVade(b, kal);
      return { b, toplam: t.toplam, kdv: t.kdv, kalan: kal, vade, gecikmis: H.gecikmisK(b, kal, g),
        durum: H.belgeDurum(t.toplam, kal, vade, g),
        arama: kucuk([b.no, cariAd(b.cariId), b.aciklama, b.kategori, b.etiket, (b.eBelge || {}).no, paraK(t.toplam)].join(' ')) };
    }).sort((x, y) => (y.b.tarih || '').localeCompare(x.b.tarih || '') || (y.b.no || '').localeCompare(x.b.no || ''));
  const satirlar = () => {
    const a = kucuk(ara.value.trim());
    return belgeler.filter(r => {
      if (!donemde(r.b.tarih)) return false;
      if (turSec && turSec.value && (r.b.altTur || 'fis') !== turSec.value) return false;
      if (kategoriSec?.value && kategoriSec.value !== (r.b.kategori ? 'kat:' + r.b.kategori : 'bos')) return false;
      if (etiketSec && etiketSec.value && (etiketSec.value === '-' ? !!r.b.etiket : r.b.etiket !== etiketSec.value)) return false;
      if (durumSec.value === 'acik' && r.kalan <= 0) return false;
      if (durumSec.value === 'gecikti' && !r.durum.gecikti) return false;
      if (durumSec.value === 'odendi' && r.kalan > 0) return false;
      return !a || r.arama.includes(a);
    });
  };
  const kolonlar = [
    { ad: 'Tarih', al: r => r.b.tarih, tur: 'tarih' },
    { ad: 'No', al: r => r.b.no, ciz: r => el('span', { class: 'no-hucre' }, r.b.no, eBelgeRozet(r.b), ekRozet(r.b._id)) },
    { ad: tip === 'gider' ? 'Cari' : T.cari.replace(' (isteğe bağlı)', ''), al: r => cariAd(r.b.cariId) || '—', sinif: 'kisalt', mobil: fatura ? 'mobil-kimlik' : '' },
  ].concat(tip === 'gider' ? [{ ad: 'Tür', al: r => giderTurAd(r.b.altTur) }] : []).concat([
    { ad: 'Kategori', sinif: 'sar', mobil: gelirGider ? 'mobil-kimlik' : fatura ? 'mobil-ayrinti' : '',
      al: r => r.b.kategori || '', ciz: r => el('span', { class: 'no-hucre' }, r.b.kategori || (gelirGider ? 'Kategorisiz' : ''),
        r.b.etiket ? el('span', { class: 'rozet gri etiket-rozet', title: 'Şube / proje' }, r.b.etiket) : null) },
    { ad: 'Açıklama', al: r => r.b.aciklama || '', sinif: 'uzun kisalt', mobil: gelirGider ? 'mobil-tam' : fatura ? 'mobil-ayrinti' : '' },
    { ad: 'Vade', al: r => r.kalan > 0 ? r.vade : r.b.vade || r.b.tarih, tur: 'tarih' },
  ]).concat(tip === 'smm' ? [{ ad: 'Stopaj', al: r => (H.belgeTutarK(r.b).kesintiler || {}).stopaj || 0, tur: 'paraK', toplam: true }] : []).concat([
    { ad: 'Toplam', al: r => r.toplam, tur: 'paraK', toplam: true },
    { ad: 'Kalan', al: r => r.kalan, tur: 'paraK', toplam: true },
    { ad: 'Durum', al: r => r.durum.gecikti ? 'Gecikti' : tahsilDurumu && r.durum.durum === 'odendi' ? 'Tahsil edildi' : DURUM_AD[r.durum.durum],
      ciz: r => tahsilDurumu && r.durum.durum === 'odendi' ? el('span', { class: 'rozet yesil' }, 'Tahsil edildi') : durumRozet(r.toplam, r.kalan, r.vade) },
  ]);
  const excelKolon = kolonlar.concat([{ ad: 'Şube / proje', al: r => r.b.etiket || '' }, { ad: 'KDV', al: r => r.kdv, tur: 'paraK' }, { ad: 'e-Belge no', al: r => (r.b.eBelge || {}).no || '' }, { ad: 'ETTN', al: r => (r.b.eBelge || {}).ettn || '' }]);
  const ozet = el('div', { class: 'kartlar kucuk' + (calismali ? ' calisma-kartlar' : ''), 'aria-label': 'Görünen belgelerin özeti' });
  const sayi = el('span', { class: 'liste-sayi', role: 'status' });
  const panel = { gorunen: [], hepsi: belgeler, menu: T.taslak ? null : r => satirMenu(r), tablo: () => t };
  const gorunenDegisti = s => {
    panel.gorunen = s;
    const top = s.reduce((x, r) => x + r.toplam, 0), kal = s.reduce((x, r) => x + r.kalan, 0), gec = s.reduce((x, r) => x + r.gecikmis, 0);
    const etiket = s.length + ' belge';
    const acikTik = gelirGider && kal > 0 && !['acik', 'gecikti'].includes(durumSec.value) ? () => hizliDurum.sec('acik') : null;
    if (sayi.textContent !== etiket) sayi.textContent = etiket;
    ozet.replaceChildren(ozetKart(gelirGider ? (tip === 'gider' ? 'Gider toplamı' : 'Diğer gelir toplamı') : 'Belge toplamı', paraK(top) + ' ₺', 'KDV dahil · ' + etiket,
      '', null, gelirGider ? 'gelirgider' : fatura ? (tip === 'satis' ? 'satis' : 'sepet') : null),
      ozetKart(tur === 'satis' ? 'Tahsil edilen' : 'Ödenen', paraK(top - kal) + ' ₺', '', 'durum-alacak', null, calismali ? 'cuzdan' : null),
      ozetKart(tur === 'satis' ? 'Tahsil edilecek' : 'Ödenecek', paraK(kal) + ' ₺', gec ? 'Gecikmiş ' + paraK(gec) + ' ₺' : '', gec ? 'uyari' : '', acikTik, calismali ? 'saat' : null));
  };
  const suzgec = listeSuzgeci(T.ekran,
    [['Ara', ara], ['Dönem', yilSec], [tip === 'gelir' ? 'Tahsilat durumu' : 'Ödeme durumu', durumSec, hizliDurum?.gorunum],
      ['Tür', turSec], ['Kategori', kategoriSec], ['Şube / proje', etiketSec]].filter(([, girdi]) => girdi),
    () => { hizliDurum?.guncelle(); t.firstChild._yenile(satirlar()); }, donemKaydet);
  hizliDurum?.guncelle();
  const satirMenu = r => {
    const b = r.b, satisB = b.tur === 'satis', yaz = !izleyiciMi();
    const dugmeler = [
      yaz && r.kalan > 0 && b.cariId ? [satisB ? '💰 Tahsilat al' : '💸 Ödeme yap', () => hareketForm({ tur: satisB ? 'tahsilat' : 'odeme', cariId: b.cariId, belgeId: b._id, tutar: r.kalan / 100 })] : null,
      ['🖨 Yazdır', () => faturaYazdir(b)],
      yaz ? ['⧉ Çoğalt', () => belgeForm(belgeKopya(b))] : null,
      yaz && tip === 'satis' && !(b.eBelge && b.eBelge.ettn) && ekranIzinli('edonusum') ? ['📤 e-Fatura / e-Arşiv gönder', () => eGonderPencere(b)] : null,
      ['Belgeyi aç', () => belgeForm(b)],
    ].filter(Boolean);
    const kap = el('div', { class: 'satir-menu' }, ...dugmeler.map(([ad, f]) => el('button', { type: 'button', class: 'dugme', onclick: () => { const p = document.querySelector('.perde'); if (p && p.kapat) p.kapat(null); setTimeout(f, 40); } }, ad)));
    pencere((b.no || '') + ' — ' + (cariAd(b.cariId) || T.ad), kap, [{ ad: 'Kapat' }], { sormadan: true });
  };
  const islemKolon = { ad: '', sinif: 'sec-hucre', ciz: r => el('button', { type: 'button', class: 'satir-menu-dugme', title: 'Hızlı işlemler', 'aria-label': 'Hızlı işlemler', onclick: e => { e.stopPropagation(); satirMenu(r); } }, '⋯') };
  const t = tablo({ kolonlar: kolonlar.concat(T.taslak ? [] : [islemKolon]), satirlar: satirlar(), satirTik: r => YP.tik(r),
    satirSinif: r => (r.durum.gecikti ? 'gecikti' : '') + (r.b._id === YP.id ? ' panelde' : ''),
    bos: () => !belgeler.length ? { baslik: 'Henüz ' + T.ad.toLocaleLowerCase('tr') + ' kaydı yok', alt: izleyiciMi() ? '' : 'İlk kaydı “+ Yeni ' + T.ad + '” düğmesiyle ekleyin.' }
      : { baslik: 'Bu süzgeçlere uyan belge yok', alt: belgeler.length + ' belge süzgeç dışında kaldı' + (yilSec.value ? ' (dönem: ' + yilSec.options[yilSec.selectedIndex].text + ')' : '') + '.',
        eylem: { ad: 'Süzgeçleri temizle', tik: () => { ara.value = ''; for (const x of [durumSec, yilSec, turSec, kategoriSec, etiketSec]) if (x) x.value = ''; donemKaydet(); hizliDurum?.guncelle(); t.firstChild._yenile(satirlar()); } } },
    gorunenDegisti,
    secim: izleyiciMi() || T.taslak ? null : { anahtar: r => r.b._id, islemler: [
      ...(tip === 'satis' || tip === 'alis' || tip === 'gider' || tip === 'gelir' ? [{ ad: tur === 'satis' ? 'Tahsil edildi' : 'Ödendi', ana: true, tik: s => topluOdeme(s, tur) }] : []),
      { ad: '🖨 Seçilenleri yazdır / PDF', tik: s => topluYazdir(s.map(r => r.b)) },
      ...(tip === 'satis' && ekranIzinli('edonusum') ? [{ ad: '📤 e-Dönüşüm\'e sırayla gönder', tik: s => topluEGonder(s.map(r => r.b)) }] : []),
      { ad: 'Seçilenleri Excel olarak aktar', tik: s => csvIndir(T.ekran + '-secilen', excelKolon, s) },
    ] } });
  if (calismali) t.classList.add('calisma-liste');
  t.classList.add('panelli'); YP.liste = panel;
  const excel = dugme('Excel', () => csvIndir(T.ekran, excelKolon, satirlar()));
  const islemler = [
    tip === 'satis' ? dugme('🧾 Serbest Meslek Makbuzları', () => git('smm')) : null,
    tip === 'smm' ? dugme('← Satışlar', () => git('satislar')) : null,
    tip === 'alis' && ekranIzinli('edonusum') ? dugme('Gelen e-Faturalar', () => git('gelen')) : null,
    tip === 'alis' && ekranIzinli('edonusum') ? dugme('Gelen e-İrsaliyeler', () => git('gelenirsaliye')) : null,
    tip === 'satis' && ekranIzinli('edonusum') ? dugme('e-İrsaliye', () => git('edonusum/irsaliye')) : null,
    tip === 'alis' ? dugme('🌾 Müstahsil Makbuzları', () => git('mustahsil')) : null,
    tip === 'satis' ? dugme('Tahsilat panosu', () => git('pano')) : tip === 'alis' ? dugme('Ödeme panosu', () => git('pano/odeme')) : null,
    (tip === 'alis' || tip === 'gider') && !izleyiciMi() ? dugme(window.CEP ? '📷 Fiş fotoğrafı' : '📷 Fişten oku', () => fisOku(tip)) : null,
    tip === 'mustahsil' ? dugme('← Alışlar', () => git('alislar')) : null,
    tip === 'gider' ? dugme('Bordro', () => git('bordro')) : null,
    gelirGider && ekranIzinli('raporlar') ? el('a', { class: 'dugme', href: '#raporlar/gelirgider' }, 'Gelir ve gider raporu') : null,
    !T.taslak && ekranIzinli('giderler') ? dugme('Tekrarlayan işlemler', () => git('tekrarlar')) : null,
  ];
  const ana = izleyiciMi() ? null : dugme('+ Yeni ' + T.ad, () => belgeForm(yeniBelge(tip)), 'ana');
  const baslik = calismali ? calismaBaslik(gelirGider ? 'Gelir & Gider' : T.cogul, {
    simge: gelirGider ? 'gelirgider' : tip === 'satis' ? 'satis' : 'sepet',
    alt: fatura ? (tip === 'satis' ? 'Satış faturaları ve tahsilat takibi' : 'Tedarikçi faturaları ve ödeme takibi')
      : tip === 'gider' ? 'Gider kayıtları ve ödeme takibi' : 'Diğer gelirler ve tahsilat takibi', ana, islemler,
  }) :
    ekranBaslik(T.cogul, excel, ...islemler, ana);
  k.append(...[baslik,
  gelirGider ? calismaSekmeleri('Gelir ve gider kayıtları', [['giderler', 'Giderler'], ['gelirler', 'Diğer Gelirler']], T.ekran) : null,
  tip === 'smm' ? el('p', { class: 'aciklama' }, 'Avukat, mali müşavir, doktor, mühendis gibi serbest meslek erbabının hizmet makbuzları. Müşteri işletme / şirketse brütün %20\'si gelir vergisi stopajı olarak kesilir (müşteri beyan eder), tahsil edilen tutar ondan sonra kalandır. e-SMM formdaki "📤 e-SMM" düğmesiyle.') : null,
  ozet, suzgec, calismali ? el('div', { class: 'liste-ust bolum-ust' }, el('h2', null, gelirGider ? T.cogul : 'Faturalar'), sayi, excel) : null, t].filter(Boolean));
}
EKRANLAR.satislar = { ciz: k => belgeListesi(k, 'satis') };
EKRANLAR.alislar = { ciz: k => belgeListesi(k, 'alis') };
EKRANLAR.giderler = { ciz: k => belgeListesi(k, 'gider') };
EKRANLAR.gelirler = { menu: 'giderler', ciz: k => belgeListesi(k, 'gelir') };

function topluYazdir(belgeler) {
  if (!belgeler.length) return;
  const w = window.open('', '_blank');
  if (!w) { bildir('Açılır pencere engellendi — tarayıcıda bu siteye izin verin', 'hata'); return; }
  const htmller = belgeler.map(b => faturaHtml(b, { yazdir: false }));
  const bas = htmller[0].replace(/<body[^>]*>[\s\S]*$/, '<body>');
  const govde = h => h.replace(/^[\s\S]*?<body[^>]*>/, '').replace(/<\/body>[\s\S]*$/, '');
  w.document.write(bas + htmller.map((h, i) => '<div style="' + (i < htmller.length - 1 ? 'page-break-after:always;' : '') + '">' + govde(h) + '</div>').join('') + '<script>window.onload=()=>setTimeout(()=>print(),300)</script></body></html>');
  w.document.close();
}
async function topluEGonder(belgeler) {
  const bekleyen = belgeler.filter(b => b.tur === 'satis' && !(b.eBelge && b.eBelge.ettn));
  if (!bekleyen.length) { bildir('Seçilenlerin hepsi zaten gönderilmiş', 'hata'); return; }
  if (!(await onay(bekleyen.length + ' belge için gönderim penceresi sırayla açılacak. Her birinde alıcı türünü ve GİB denetimini görüp onaylarsınız. Başlansın mı?', 'Başla'))) return;
  for (const b of bekleyen) { const guncel = bul('belgeler', b._id); if (guncel && !(guncel.eBelge && guncel.eBelge.ettn)) await eGonderPencere(guncel); }
  ciz();
}

async function topluOdeme(satirlar, tur) {
  const acik = satirlar.filter(r => r.kalan > 0);
  if (!acik.length) { bildir('Seçilenlerde açık tutar yok', 'hata'); return; }
  if (!(await hesapGerek())) return;
  const hesaplar = DB.hesaplar.filter(a => !a.arsiv && H.nakitHesapMi(a));
  const hesap = secim(hesaplar.map(a => ({ d: a._id, a: a.ad })), hesaplar[0]._id);
  const tarih = el('input', { type: 'date', value: bugun() });
  const toplam = acik.reduce((t, r) => t + r.kalan, 0);
  const gov = el('div', null, el('p', null, el('b', null, acik.length + ' belgenin'), ' kalan tutarı (' + paraK(toplam) + ' ₺) ' + (tur === 'satis' ? 'tahsil edilmiş' : 'ödenmiş') + ' sayılacak.'),
    el('div', { class: 'satir2' }, alan(tur === 'satis' ? 'Yatan hesap' : 'Çıkan hesap', hesap), alan('Tarih', tarih)));
  if (!(await pencere(tur === 'satis' ? 'Toplu tahsilat' : 'Toplu ödeme', gov, [{ ad: 'Vazgeç' }, { ad: 'Onayla', tur: 'ana', tik: () => true }]))) return;
  let n = 0;
  for (const r of acik) {
    await kayitYaz('hareketler', { _id: r.topluId = r.topluId || yeniId(), tur: tur === 'satis' ? 'tahsilat' : 'odeme', tarih: tarih.value || bugun(), hesapId: hesap.value, cariId: r.b.cariId || '', belgeId: r.b._id, tutar: r.kalan / 100, aciklama: 'Toplu ' + (tur === 'satis' ? 'tahsilat' : 'ödeme') + ' · ' + (r.b.no || '') });
    n++;
  }
  bildir(n + ' belge kapatıldı', 'iyi'); ciz();
}

async function belgeForm(kaynak) {
  const yeni = !kaynak._id || !!kaynak._onDolu;   // _onDolu: kimliği önceden verilmiş (fişten okunan, eki yüklenmiş) henüz kaydedilmemiş taslak
  const b = JSON.parse(JSON.stringify(kaynak)); delete b._onDolu;
  const geri = b._taslaktan ? { no: b._noElle, cari: b._cariMetin, odendi: b._odendi, hesap: b._odemeHesap } : null;   // yarım kalan belge (pratik.js TASLAK)
  for (const a of ['_taslaktan', '_noElle', '_cariMetin', '_odendi', '_odemeHesap']) delete b[a];
  const tur = b.tur;
  const satis = tur === 'satis';   // yön: satış / gelir cariyi borçlandırır; alış / gider alacaklandırır
  if (yeni) b.altTur = b.altTur || (satis ? 'fatura' : 'fis');
  const tip = belgeTip(b), T = BELGE_TIP[tip], TB = T.tablo || 'belgeler', taslak = !!T.taslak;
  const verilen = tip === 'alissiparis';
  const satisYonu = satis || (taslak && !verilen);   // teklif / sipariş fiyatı satış fiyatıdır; verilen siparişte alış fiyatı
  if (yeni) {
    b.tarih = b.tarih || bugun();
    b.no = H.sonrakiNo(DB[TB].filter(x => belgeTip(x) === tip), T.onek, b.tarih.slice(0, 4));
    if (tip === 'alissiparis' && !b.vade) b.vade = H.gunEkle(b.tarih, 7);   // teslim: bir hafta sonrası önerilir
    if (tip === 'teklif' && !b.vade) b.vade = H.gunEkle(b.tarih, +DB.ayar.teklifGun || 15);   // Ayarlar → Belge & Fatura
    b.satirlar = b.satirlar && b.satirlar.length ? b.satirlar : [{ aciklama: '', miktar: 1, birim: 'Adet', fiyat: 0, kdv: tip === 'gelir' || tip === 'mustahsil' ? 0 : varsayilanKdv() }];
    if (tip === 'mustahsil' && !b.kesinti) b.kesinti = Object.fromEntries(H.MM_KESINTI.map(([k, , , o]) => [k, k === 'stopaj' ? (DB.ayar.mmStopaj != null ? +DB.ayar.mmStopaj : o) : k === 'bagkur' ? (+DB.ayar.mmBagkur || 0) : (+DB.ayar.mmBorsa || 0)]));
    b.kdvDahil = b.kdvDahil != null ? b.kdvDahil : T.dahil;   // fişte tutar genelde KDV dahil yazılır
    if (!b.kategori && T.katVars) b.kategori = T.katVars;
  }
  const tarih = el('input', { type: 'date', value: b.tarih });
  const vade = el('input', { type: 'date', value: b.vade || b.tarih });
  let vadeElle = !!b.vade && b.vade !== b.tarih;
  vade.addEventListener('change', () => { vadeElle = true; });
  const vadeYenile = () => { if (vadeElle) return; const g = vadeGunu(tip, bul('cariler', cariKutuId(cari))); vade.value = g ? H.gunEkle(tarih.value, g) : tarih.value; };
  tarih.addEventListener('change', vadeYenile);
  const otoNo = b.no || '';
  if (geri && geri.no) b.no = geri.no;
  const no = el('input', { type: 'text', value: b.no || '' });
  const cari = cariKutu(b.cariId, T.cariTur);
  if (geri && geri.cari && !b.cariId) cari.querySelector('input').value = geri.cari;
  cari.querySelector('input').addEventListener('change', () => vadeYenile());
  const altTur = tip === 'gider' ? secim(GIDER_TURLERI, b.altTur || 'fis') : null;
  const katId = 'kat' + yeniId();
  const kategori = el('input', { type: 'text', list: katId, value: b.kategori || '', placeholder: 'Seçin ya da yazın' });
  const katListe = el('datalist', { id: katId }, (DB.ayar[T.kat] || []).map(x => el('option', { value: x })));
  const aciklama = el('input', { type: 'text', value: b.aciklama || '' });
  const etiketId = 'et' + yeniId();
  const etiket = el('input', { type: 'text', list: etiketId, value: b.etiket || '', placeholder: 'İsteğe bağlı: Merkez, Şube 2, Proje A…' });
  const etiketDl = el('datalist', { id: etiketId }, etiketListesi().map(x => el('option', { value: x })));
  const faturaTipi = tip === 'satis' ? secim(FATURA_TIPLERI, b.faturaTipi || 'SATIS') : null;
  const iadeNo = el('input', { type: 'text', value: b.iadeNo || '', placeholder: 'İade edilen faturanın no' });
  const iadeTarih = el('input', { type: 'date', value: b.iadeTarih || '' });
  const iadeSatir = el('div', { class: 'satir2' }, alan('İade edilen fatura no', iadeNo), alan('İade edilen fatura tarihi', iadeTarih));
  const iadeGoster = () => { iadeSatir.hidden = !(faturaTipi && faturaTipi.value === 'IADE'); };
  if (faturaTipi) faturaTipi.addEventListener('change', iadeGoster);
  const irs = tip === 'irsaliye';
  const gonderilmis = !!(b.eBelge && b.eBelge.ettn);
  const sevkli = irs && !!(b.eIrsaliye && b.eIrsaliye.ettn);   // gönderilmiş irsaliyenin satır / alıcısı değişmez
  const stoklu = tip === 'satis' || tip === 'alis' || tip === 'mustahsil';
  const mm = tip === 'mustahsil';
  const mmKutu = Object.fromEntries(H.MM_KESINTI.map(([k]) => [k, el('input', { type: 'text', inputmode: 'decimal', class: 'sayi kisa', value: String(((b.kesinti || {})[k]) || 0).replace('.', ',') })]));
  const mmAlan = el('fieldset', { hidden: !mm }, el('legend', null, 'Kesintiler (brütten, %)'), el('div', { class: 'satir3' },
    alan('GV stopajı', mmKutu.stopaj, 'Bitkisel ürün %2, hayvansal %1'), alan('Bağ-Kur', mmKutu.bagkur, 'Bağ-Kur kesintisi yapılıyorsa'), alan('Borsa tescil', mmKutu.borsa)));
  const smm = tip === 'smm';
  if (smm && yeni && !b.kesinti) b.kesinti = { stopaj: smmVarsayilanStopaj(bul('cariler', b.cariId)) };
  const smmStopaj = el('input', { type: 'text', inputmode: 'decimal', class: 'sayi kisa', value: String(((b.kesinti || {}).stopaj) || 0).replace('.', ',') });
  let smmStopajElle = !yeni;
  smmStopaj.addEventListener('input', () => { smmStopajElle = true; hesapla(); });
  const smmAlan = el('fieldset', { hidden: !smm }, el('legend', null, 'Gelir vergisi stopajı'), el('div', { class: 'satir2' },
    alan('Stopaj oranı %', smmStopaj, 'Müşteri şirket / işletme: %20 · nihai tüketici (şahıs): %0'), el('p', { class: 'aciklama' }, 'Stopajı müşteri keser ve muhtasarda beyan eder; size kalan tahsil edilecek tutardır. Kesilen stopaj yıllık beyannamede vergiden düşülür.')));
  if (smm) cari.querySelector('input').addEventListener('change', () => { if (!smmStopajElle) { smmStopaj.value = String(smmVarsayilanStopaj(bul('cariler', cariKutuId(cari)))); hesapla(); } });
  const mmBilgi = () => mm ? { altTur: 'mustahsil', kesinti: Object.fromEntries(H.MM_KESINTI.map(([k]) => [k, H.sayiCoz(mmKutu[k].value)])) }
    : smm ? { altTur: 'smm', kesinti: { stopaj: H.sayiCoz(smmStopaj.value) } } : {};
  mmAlan.addEventListener('input', () => hesapla());
  if (taslak) vadeElle = true;   // geçerlilik / teslim tarihi belge tarihiyle birlikte kaymasın
  if (yeni) vadeYenile();
  const depoSec = secim(DB.depolar.filter(d => !d.arsiv).map(d => ({ d: d._id, a: d.ad })), b.depoId || H.varsayilanDepo(DB));
  const depoAlan = alan('Depo', depoSec);
  depoAlan.hidden = !stoklu || DB.depolar.filter(d => !d.arsiv).length < 2;
  const urunListeId = 'ur' + yeniId();
  const urunListe = el('datalist', { id: urunListeId }, DB.urunler.filter(u => !u.arsiv).map(u => el('option', { value: u.ad }, u.kod || '')));
  const dahil = el('input', { type: 'checkbox', checked: !!b.kdvDahil });
  const tevkSec = secim(EB_TEVKIFAT.map(x => ({ d: x[0], a: x[0] + ' — ' + x[1] })), b.tevkifatKod || '', 'Tevkifat yok');
  const tevkOran = el('select');
  const tevkOranDoldur = () => {
    const k = EB_TEVKIFAT.find(x => x[0] === tevkSec.value);
    tevkOran.replaceChildren(...(k ? k[3] : []).map(o => el('option', { value: String(o), selected: String(o) === String(b.tevkifatKod === tevkSec.value ? b.tevkifatOran : k[2]) }, (o / 10) + '/10 (%' + o + ')')));
    tevkOran.hidden = !k;
  };
  tevkSec.addEventListener('change', () => { tevkOranDoldur(); hesapla(); }); tevkOran.addEventListener('change', () => hesapla());
  tevkOranDoldur();
  const tevkAlan = alan('KDV tevkifatı', el('span', { class: 'satir2' }, tevkSec, tevkOran));
  const pbSec = secim(['TRY', 'USD', 'EUR', 'GBP'].map(x => ({ d: x, a: x === 'TRY' ? 'TL' : x })), b.paraBirimi || 'TRY');
  const kurK = el('input', { type: 'text', inputmode: 'decimal', class: 'sayi kisa', placeholder: 'Kur', value: b.kur ? String(b.kur).replace('.', ',') : '' });
  let kurIstek = 0, kurOto = '';   // kurOto: programın getirdiği kur (kullanıcı elle değiştirmediyse tarih değişince yenilenir)
  const kurGetir = async () => {
    const pb = pbSec.value, gun = tarih.value;
    if (pb === 'TRY') return;
    const id = ++kurIstek, guncel = () => id === kurIstek && pbSec.value === pb && tarih.value === gun && kurK.isConnected;
    try {
      const r = await api('/api/kur?pb=' + pb + '&tarih=' + gun);
      if (!guncel()) return;
      kurK.value = kurOto = String(r.kur).replace('.', ',');
      bildir('TCMB ' + pb + ' satış kuru ' + r.tarih + ': ' + kurK.value, 'iyi'); hesapla();
    } catch (e) { if (guncel()) bildir(e.message + ' — kuru elle yazın', 'hata'); }
  };
  const kurDugme = el('button', { type: 'button', class: 'dugme', title: 'Fatura tarihinin TCMB döviz satış kuru', onclick: kurGetir }, 'TCMB');
  const pbGoster = () => { kurK.hidden = kurDugme.hidden = pbSec.value === 'TRY'; };
  pbSec.addEventListener('change', () => { kurIstek++; pbGoster(); kurK.value = kurOto = ''; if (pbSec.value !== 'TRY') kurGetir(); hesapla(); });
  tarih.addEventListener('change', () => { if (pbSec.value !== 'TRY' && kurOto && kurK.value === kurOto) { kurK.value = kurOto = ''; kurGetir(); } });
  kurK.addEventListener('input', () => { kurIstek++; hesapla(); });
  pbGoster();
  const pbAlan = alan('Para birimi / kur', el('span', { class: 'pb-satir' }, pbSec, kurK, kurDugme));
  pbAlan.hidden = !['satis', 'alis', 'teklif', 'siparis', 'alissiparis'].includes(tip);
  const pbBilgi = () => pbSec.value !== 'TRY' ? { paraBirimi: pbSec.value, kur: H.sayiCoz(kurK.value) } : {};
  tevkAlan.hidden = taslak || tip === 'gelir';
  const tevkBilgi = () => (tevkSec.value ? { tevkifatKod: tevkSec.value, tevkifatOran: +tevkOran.value } : {});

  const govde = el('tbody');
  const toplamKutu = el('div', { class: 'toplamlar' });
  const satirOku = tr => ({
    urunId: tr.dataset.urun || '',
    aciklama: tr.querySelector('[data-a=ac]').value.trim(),
    miktar: H.sayiCoz(tr.querySelector('[data-a=mi]').value),
    birim: tr.querySelector('[data-a=bi]').value.trim(),
    fiyat: H.sayiCoz(tr.querySelector('[data-a=fi]').value),
    isk: H.sayiCoz(tr.querySelector('[data-a=is]').value),
    kdv: +tr.querySelector('[data-a=kd]').value,
    dahil: dahil.checked,
    parti: (tr.querySelector('[data-a=pa]') || {}).value ? tr.querySelector('[data-a=pa]').value.trim() : undefined,
  });
  const satirlariOku = () => [...govde.children].map(satirOku).filter(s => s.aciklama || s.fiyat);
  const hesapla = () => {
    const t = H.belgeTutarK(Object.assign({ satirlar: satirlariOku() }, tevkBilgi(), pbBilgi(), mmBilgi()));
    const dv = t.doviz || t, pb = t.doviz ? ' ' + t.pb : ' ₺';
    for (const tr of govde.children) tr.querySelector('.satir-toplam').textContent = paraK(H.satirTutar(satirOku(tr)).toplam);
    const iskT = satirlariOku().reduce((x, s) => x + H.satirTutar(s).isk, 0);
    toplamKutu.replaceChildren(iskT ? el('div', null, el('span', null, 'İskonto'), el('b', null, '−' + paraK(iskT))) : '',
      el('div', null, el('span', null, 'Ara toplam (KDV hariç)'), el('b', null, paraK(dv.net))),
      el('div', null, el('span', null, 'KDV'), el('b', null, paraK(dv.kdv))),
      dv.tevk ? el('div', null, el('span', null, 'Vergiler dahil'), el('b', null, paraK(dv.brut))) : '',
      dv.tevk ? el('div', null, el('span', null, 'Tevkifat (alıcı öder)'), el('b', null, '−' + paraK(dv.tevk))) : '',
      ...(t.kesintiler ? H.MM_KESINTI.filter(([k]) => t.kesintiler[k]).map(([k, ad]) => el('div', null, el('span', null, MM_KESINTI_AD[k] || ad), el('b', null, '−' + paraK(t.kesintiler[k])))) : []),
      el('div', { class: 'genel' }, el('span', null, smm ? 'Tahsil edilecek' : dv.tevk ? 'Ödenecek' : t.kesintiler ? 'Müstahsile ödenecek' : 'Genel toplam'), el('b', null, paraK(dv.toplam) + pb)),
      t.doviz ? el('div', null, el('span', null, 'TL karşılığı (kur ' + String(t.kur).replace('.', ',') + ')'), el('b', null, paraK(t.toplam) + ' ₺')) : '');
    return t;
  };
  const satirEkle = s => {
    const kd = secim(KDV_ORANLARI.map(o => ({ d: String(o), a: '%' + o })), String(s.kdv != null ? s.kdv : 20));
    kd.dataset.a = 'kd';
    const ac = el('input', { type: 'text', 'data-a': 'ac', list: urunListeId, value: s.aciklama || '', placeholder: 'Ürün / hizmet / açıklama', autocomplete: 'off' });
    const pa = el('input', { type: 'text', 'data-a': 'pa', class: 'parti-kutu', value: s.parti || '', placeholder: 'Parti / lot no', autocomplete: 'off' });
    const partiGoster = () => { const u = bul('urunler', tr.dataset.urun || ''); pa.hidden = !(u && u.partiTakip) && !pa.value; };
    const son = el('div', { class: 'son-fiyat', hidden: true });
    const tr = el('tr', null,
      el('td', null, ac, pa, son),
      el('td', null, miktarKutu(s.miktar != null ? s.miktar : 1, { 'data-a': 'mi' })),
      el('td', null, el('input', { type: 'text', class: 'kisa', 'data-a': 'bi', value: s.birim || 'Adet' })),
      el('td', null, sayiKutu(s.fiyat, { 'data-a': 'fi' })),
      el('td', null, el('input', { type: 'text', inputmode: 'decimal', class: 'sayi cok-kisa', 'data-a': 'is', value: s.isk ? String(s.isk).replace('.', ',') : '', placeholder: '%' })),
      el('td', null, kd),
      el('td', { class: 'sag satir-toplam' }),
      el('td', null, el('button', { type: 'button', class: 'ikon-d sil', title: 'Satırı sil', onclick: () => { if (govde.children.length > 1) { tr.remove(); hesapla(); } } }, '×')));
    if (s.urunId) tr.dataset.urun = s.urunId;
    partiGoster();
    const kartFiyat = u => {
      const kurN = pbSec.value !== 'TRY' ? H.sayiCoz(kurK.value) : 0, lf = satisYonu ? H.listeFiyat(DB.ayar, u, bul('cariler', cariKutuId(cari))) : { fiyat: +u.alisFiyat || 0 };
      tr.listeAd = lf.liste ? lf.liste.ad : '';
      const net = lf.fiyat / (kurN > 0 ? kurN : 1);
      return net ? para(dahil.checked ? net * (100 + (+kd.value || 0)) / 100 : net) : '';
    };
    tr.kartFiyatYaz = () => { const u = bul('urunler', tr.dataset.urun || ''), f = u && kartFiyat(u); if (f) { tr.querySelector('[data-a=fi]').value = f; tr.dataset.oto = f; } };
    tr.cariDegisti = () => {
      const u = bul('urunler', tr.dataset.urun || ''), fiK = tr.querySelector('[data-a=fi]');
      if (!u || !satisYonu || !tr.dataset.oto || tr.dataset.oto !== fiK.value) return;
      const f = kartFiyat(u); if (f) { fiK.value = f; tr.dataset.oto = f; }
    };
    tr.sonFiyat = () => {
      const f = tip === 'satis' || tip === 'alis' || tip === 'teklif' || tip === 'siparis' || verilen ? H.sonFiyat(DB, { urunId: tr.dataset.urun, cariId: cariKutuId(cari),
        yon: satisYonu ? 'satis' : 'gider', pb: pbSec.value === 'TRY' ? '' : pbSec.value, haric: b._id }) : null;
      const listeli = tr.listeAd && tr.dataset.oto === tr.querySelector('[data-a=fi]').value ? el('span', { class: 'fiyat-liste' }, tr.listeAd + ' fiyatı') : null;
      son.hidden = !f && !listeli;
      if (!f) { son.replaceChildren(...(listeli ? [listeli] : [])); return; }
      const fiK = tr.querySelector('[data-a=fi]'), isK = tr.querySelector('[data-a=is]');
      const yazilacak = () => para(dahil.checked ? f.fiyat * (100 + (+kd.value || 0)) / 100 : f.fiyat);
      const ayni = H.kurus(H.sayiCoz(fiK.value)) === H.kurus(H.sayiCoz(yazilacak())) && H.sayiCoz(isK.value) === f.isk;
      const yazi = (satisYonu ? 'Bu müşteriye son satış: ' : 'Bu tedarikçiden son alış: ') + yazilacak() + ' ' + (pbSec.value === 'TRY' ? '₺' : pbSec.value) + (f.isk ? ' · %' + String(f.isk).replace('.', ',') + ' iskonto' : '') + ' (' + tarihG(f.tarih) + ')';
      son.replaceChildren(...(listeli ? [listeli] : []), el('span', null, yazi), ayni ? el('i', null, '✓ aynı') : el('button', { type: 'button', title: f.no ? 'Belge ' + f.no : null, onclick: () => {
        fiK.value = yazilacak(); isK.value = f.isk ? String(f.isk).replace('.', ',') : '';
        fiK.dispatchEvent(new Event('input', { bubbles: true })); fiK.focus();
      } }, 'Uygula'));
    };
    ac.addEventListener('change', () => {
      const u = DB.urunler.find(x => !x.arsiv && kucuk(x.ad) === kucuk(ac.value.trim()));
      tr.dataset.urun = u ? u._id : '';
      partiGoster();
      if (!u) { tr.sonFiyat(); return; }
      tr.querySelector('[data-a=bi]').value = u.birim || 'Adet';
      kd.value = String(+u.kdv || 0);
      const f = kartFiyat(u);
      if (f) { tr.querySelector('[data-a=fi]').value = f; tr.dataset.oto = f; }
      hesapla(); tr.sonFiyat();
      tr.querySelector('[data-a=mi]').focus(); tr.querySelector('[data-a=mi]').select();
    });
    tr.addEventListener('input', e => { hesapla(); if (!son.hidden && e.target !== ac) tr.sonFiyat(); }); tr.addEventListener('change', hesapla);
    govde.append(tr);
  };
  b.satirlar.forEach(satirEkle);
  const sonFiyatlar = () => { if (!gonderilmis) for (const tr of govde.children) tr.sonFiyat(); };
  cari.querySelector('input').addEventListener('change', () => { if (!gonderilmis) { for (const tr of govde.children) tr.cariDegisti(); hesapla(); } sonFiyatlar(); }); pbSec.addEventListener('change', sonFiyatlar);
  if (yeni) sonFiyatlar();
  const sonKopya = el('div', { class: 'son-kopya', hidden: true });
  const sonKopyaYaz = () => {
    sonKopya.hidden = true; sonKopya.replaceChildren();
    if (!yeni || gonderilmis || !(tip === 'satis' || tip === 'alis')) return;
    const cid = cariKutuId(cari); if (!cid) return;
    const e = DB.belgeler.filter(x => x.cariId === cid && x._id !== b._id && belgeTip(x) === tip && !H.iadeMi(x) && !x.iptal && (x.paraBirimi || 'TRY') === pbSec.value && (x.satirlar || []).length)
      .sort((x, y) => (y.tarih || '').localeCompare(x.tarih || '') || (y.no || '').localeCompare(x.no || ''))[0];
    if (!e) return;
    sonKopya.append(el('button', { type: 'button', class: 'dugme kucuk hayalet', 'data-enter-yok': '', onclick: async () => {
      const dolu = [...govde.children].some(tr => tr.querySelector('[data-a=ac]').value.trim());
      if (dolu && !(await onay('Yazdığınız kalemler silinip ' + e.no + ' belgesinin kalemleri gelsin mi?', 'Kopyala'))) return;
      govde.replaceChildren();
      e.satirlar.forEach(x => { const k = Object.assign({}, x); delete k.parti; satirEkle(k); });
      dahil.checked = !!e.kdvDahil;
      if (!kategori.value.trim() && e.kategori) kategori.value = e.kategori;
      if (!etiket.value.trim() && e.etiket) etiket.value = e.etiket;
      hesapla(); sonFiyatlar(); ayrOzetYaz();
      form.dispatchEvent(new Event('input', { bubbles: true }));
      bildir(e.no + ' kalemleri kopyalandı — miktar ve fiyatı kontrol edin', 'iyi');
    } }, '⧉ Son ' + (tip === 'satis' ? 'satışı' : 'alışı') + ' kopyala: ' + e.no + ' · ' + tarihG(e.tarih) + ' · ' + e.satirlar.length + ' kalem · ' + paraK(H.belgeTutarK(e).toplam) + ' ₺'));
    sonKopya.hidden = false;
  };
  cari.querySelector('input').addEventListener('change', sonKopyaYaz); pbSec.addEventListener('change', sonKopyaYaz);
  const sipBag = el('div', { class: 'son-kopya', hidden: true });
  const sipBagYaz = () => {
    sipBag.hidden = true; sipBag.replaceChildren();
    if (tip !== 'alis') return;
    const cid = cariKutuId(cari), bagli = b.alisSiparisId ? bul('teklifler', b.alisSiparisId) : null;
    if (bagli) {
      sipBag.append(el('span', null, '📝 Sipariş: ' + bagli.no + ' · ' + tarihG(bagli.tarih) + ' '), izleyiciMi() ? '' : el('button', { type: 'button', class: 'bag', 'data-enter-yok': '', onclick: () => {
        b.alisSiparisId = ''; sipBagYaz(); form.dispatchEvent(new Event('input', { bubbles: true }));
      } }, 'Bağı kaldır'));
      sipBag.hidden = false; return;
    }
    if (!cid || izleyiciMi()) return;
    for (const s of DB.teklifler.filter(x => !x.iptal && x.tur === 'alissiparis' && x.cariId === cid && ['acik', 'kismi'].includes(H.siparisDurumu(DB, x).durum)).slice(-3))
      sipBag.append(el('button', { type: 'button', class: 'dugme kucuk hayalet', 'data-enter-yok': '', onclick: () => {
        b.alisSiparisId = s._id;
        if (![...govde.children].some(tr => tr.querySelector('[data-a=ac]').value.trim())) {
          govde.replaceChildren(); siparisKalanSatirlar(s).forEach(satirEkle); dahil.checked = !!s.kdvDahil; hesapla(); sonFiyatlar();
        }
        sipBagYaz(); form.dispatchEvent(new Event('input', { bubbles: true }));
      } }, '🔗 Siparişe bağla: ' + s.no + ' · ' + tarihG(s.tarih)));
    sipBag.hidden = !sipBag.childElementCount;
  };
  cari.querySelector('input').addEventListener('change', sipBagYaz);
  const yeniSatir = () => { satirEkle({ miktar: 1, birim: 'Adet', kdv: +((govde.lastChild && govde.lastChild.querySelector('[data-a=kd]').value) || varsayilanKdv()) }); govde.lastChild.querySelector('input').focus(); };
  govde.yeniSatir = yeniSatir;   // son satırın son alanında Enter (pencere → enterIlerle)
  dahil.addEventListener('change', () => { hesapla(); sonFiyatlar(); });

  const odemeBolum = el('div', { class: 'odeme-bolum' });
  let odendi = null, odemeHesap = null, durumSec = null;
  if (irs) {
    const f = b.belgeId ? bul('belgeler', b.belgeId) : null;
    odemeBolum.append(el('p', { class: 'aciklama' }, 'İrsaliye hesaplara ve stoğa işlemez; fiyat yazmak zorunlu değildir. Stok ve cari, faturaya çevirince işler.'),
      f ? el('p', null, 'Faturası: ', el('button', { type: 'button', class: 'dugme', onclick: () => belgeForm(f) }, f.no)) : '');
  } else if (verilen) {
    durumSec = secim([{ d: 'acik', a: 'Açık' }, { d: 'red', a: 'Kapatıldı (kalanı gelmeyecek)' }], b.durum === 'red' ? 'red' : 'acik');
    odemeBolum.append(alan('Durum', durumSec), siparisGelenler(b));
  } else if (taslak) {
    durumSec = secim(Object.entries(TEKLIF_DURUM).map(([d, a]) => ({ d, a })), b.durum || 'acik');
    odemeBolum.append(el('div', { class: 'satir2' }, alan('Durum', durumSec),
      b.belgeId ? alan('Faturası', el('button', { type: 'button', class: 'dugme', onclick: () => { const f = bul('belgeler', b.belgeId); if (f) belgeForm(f); } }, (bul('belgeler', b.belgeId) || {}).no || 'aç')) : el('span')),
      el('p', { class: 'aciklama' }, 'Teklif / sipariş hesaplara ve stoğa işlemez.'));
  } else if (yeni) {
    odendi = secim([{ d: '', a: satis ? 'Tahsil edilecek (vadeli)' : 'Ödenecek (vadeli)' }, { d: '1', a: satis ? 'Tahsil edildi' : 'Ödendi' }], '');
    odemeHesap = secim(hesapSecenek(), (hesapSecenek()[0] || {}).d);
    const hesapAlan = alan(satis ? 'Tahsil edilen hesap' : 'Ödenen hesap', odemeHesap);
    hesapAlan.hidden = true;
    if (geri) { odendi.value = geri.odendi || ''; if (geri.hesap && bul('hesaplar', geri.hesap)) odemeHesap.value = geri.hesap; hesapAlan.hidden = !odendi.value; }
    odendi.addEventListener('change', async () => {
      hesapAlan.hidden = !odendi.value;
      if (odendi.value && !hesapSecenek().length && await hesapGerek()) odemeHesap.replaceChildren(...hesapSecenek().map(o => el('option', { value: o.d }, o.a)));
    });
    odemeBolum.append(el('div', { class: 'satir2' }, alan('Ödeme durumu', odendi), hesapAlan));
  } else {
    const d = H.dagitim(DB), kal = d.kalan.get(b._id) || 0;
    const bagli = DB.hareketler.filter(h => h.belgeId === b._id && !h.iptal);
    odemeBolum.append(el('h3', null, satis ? 'Tahsilatlar' : 'Ödemeler'),
      bagli.length ? el('ul', { class: 'bagli' }, bagli.map(h => el('li', null, tarihG(h.tarih) + ' · ' + hesapAd(h.hesapId) + ' · ', el('b', null, para(h.tutar) + ' ₺'),
        el('button', { type: 'button', class: 'bag', onclick: () => hareketForm(h) }, 'aç')))) : el('p', { class: 'aciklama' }, 'Bu belgeye bağlı kayıt yok.'),
      el('p', null, 'Kalan: ', el('b', null, paraK(kal) + ' ₺'), ' ', durumRozet(H.belgeTutarK(b).toplam, kal, H.acikVade(b, kal)), b.taksitler && b.taksitler.length ? el('span', { class: 'rozet gri' }, b.taksitler.length + ' taksit') : null),
      kal > 0 ? dugme(satis ? '+ Tahsilat Ekle' : '+ Ödeme Ekle', () => hareketForm({ tur: satis ? 'tahsilat' : 'odeme', cariId: b.cariId, belgeId: b._id, tutar: kal / 100 })) : null);
  }

  const ayrOzet = el('b');
  const giderMi = tip === 'gider', noOnde = tip === 'alis' || giderMi;
  const ayrOzetYaz = () => { ayrOzet.textContent = [noOnde ? '' : no.value.trim(), noOnde ? '' : kategori.value.trim(), faturaTipi && faturaTipi.value === 'IADE' ? 'İADE' : '', pbSec.value !== 'TRY' ? pbSec.value : '', tevkSec.value ? 'tevkifat ' + tevkSec.value : '', etiket.value.trim(),
    !depoAlan.hidden && depoSec.selectedOptions[0] ? depoSec.selectedOptions[0].textContent : '', giderMi ? '' : aciklama.value.trim()].filter(Boolean).join(' · '); };
  const ayrinti = el('details', { class: 'diger-ayrinti', open: !!(b.paraBirimi || b.tevkifatKod || b.faturaTipi === 'IADE') },
    el('summary', null, 'Diğer ayrıntılar', el('em', null, ' — ' + [noOnde ? '' : 'belge no', noOnde ? '' : 'kategori', giderMi ? '' : 'açıklama', depoAlan.hidden ? '' : 'depo', pbAlan.hidden ? '' : 'döviz', tevkAlan.hidden ? '' : 'KDV tevkifatı', 'şube / proje'].filter(Boolean).join(', ')), ayrOzet),
    noOnde ? null : el('div', { class: 'satir3' }, alan('Belge no', no), faturaTipi ? alan('Fatura tipi', faturaTipi) : null, alan('Kategori', el('span', null, kategori, katListe))),
    satis ? iadeSatir : null,
    giderMi ? null : alan('Açıklama', aciklama),
    el('div', { class: 'satir2' }, depoAlan, alan('Şube / proje', el('span', null, etiket, etiketDl))),
    el('div', { class: 'satir2' }, pbAlan, tevkAlan));
  for (const t of ['input', 'change']) ayrinti.addEventListener(t, ayrOzetYaz);
  ayrOzetYaz();
  const form = el('div', { class: 'form belge-duzen' }, el('div', { class: 'belge-sol' },
    kusak(1, 'Belge ve cari',
    el('div', { class: 'satir3' }, alan(T.cari, cari, tip === 'gider' ? 'Fişte cari şart değil' : null), alan('Tarih', tarih), alan(tip === 'teklif' ? 'Geçerlilik' : tip === 'siparis' || verilen || irs ? 'Teslim tarihi' : 'Vade', vade)),
    sonKopya, sipBag,
    noOnde ? el('div', { class: giderMi ? 'satir3' : 'satir2' }, alan(giderMi ? 'Belge no' : 'Fatura no (tedarikçinin)', no), altTur ? alan('Gider türü', altTur) : null, alan('Kategori', el('span', null, kategori, katListe))) : null,
    mmAlan, smmAlan,
    gonderilmis ? el('div', { class: 'uyari-kutu' }, eBelgeRozet(b), ' ', b.eBelge.no, ' · ', b.eBelge.durum || '', ' — gönderilmiş e-belgenin tutar, satır ve alıcı bilgisi değiştirilemez.') : null,
    sevkli ? el('div', { class: 'uyari-kutu' }, '🚚 e-İrsaliye ' + b.eIrsaliye.no + ' gönderildi — satır ve alıcı bilgisi değiştirilemez.') : null,
    (b.irsaliyeRef || []).length ? el('p', { class: 'aciklama' }, '🚚 Sevk irsaliyesi: ' + b.irsaliyeRef.map(r => r.no + ' (' + tarihG(r.tarih) + ')').join(', ')) : null,
    giderMi ? alan('Açıklama', aciklama) : null,
    ayrinti),
    kusak(2, 'Kalemler',
    el('div', { class: 'tablo-kap' }, el('table', { class: 'satirlar' },
      el('thead', null, el('tr', null, ['Ürün / hizmet / açıklama', 'Miktar', 'Birim', 'Birim fiyat', 'İsk. %', 'KDV', 'Tutar', ''].map(x => el('th', null, x)))), govde), urunListe),
    el('div', { class: 'satir-alt' },
      el('div', null, dugme('+ Satır', yeniSatir),
        !gonderilmis && !sevkli ? el('button', { type: 'button', class: 'dugme', title: 'Excel ya da başka programdan kopyalanan kalemleri (kod / barkod / ad, miktar, fiyat) toplu ekle', onclick: () => kalemYapistir(l => {
          for (const tr of [...govde.children]) if (!tr.querySelector('[data-a=ac]').value.trim() && !H.sayiCoz(tr.querySelector('[data-a=fi]').value)) tr.remove();
          for (let x of l) {
            const u = x.urun, kdvO = x.kdv != null && KDV_ORANLARI.includes(x.kdv) ? x.kdv : u ? +u.kdv || 0 : varsayilanKdv();
            if (x.fiyat != null && x.fiyatDahil !== undefined && x.fiyatDahil !== dahil.checked) x = Object.assign({}, x, { fiyat: H.yuv(x.fiyatDahil ? x.fiyat * 100 / (100 + kdvO) : x.fiyat * (100 + kdvO) / 100) });
            satirEkle({ urunId: u ? u._id : '', aciklama: u ? u.ad : x.ara, miktar: x.miktar, birim: x.birim || (u && u.birim) || 'Adet', isk: x.isk || 0, fiyat: x.fiyat != null ? x.fiyat : 0,
              kdv: kdvO });
            if (u && x.fiyat == null) govde.lastChild.kartFiyatYaz();
          }
          hesapla(); sonFiyatlar(); form.dispatchEvent(new Event('input', { bubbles: true }));
        }) }, '📋 Excel’den yapıştır') : null,
        stoklu && !gonderilmis ? el('button', { type: 'button', class: 'dugme', title: 'Kamerayla barkod okutup ürün satırı ekle (aynı ürün miktarı artırır)', onclick: async () => {
          const kod = await barkodOku(); if (!kod) return;
          const u = DB.urunler.find(x => !x.arsiv && String(x.barkod || '') === kod);
          if (!u) { bildir('Bu barkodla ürün yok: ' + kod + ' — Ürün / Hizmet kartına barkodu yazın', 'hata'); return; }
          const var_ = [...govde.children].find(tr => tr.dataset.urun === u._id);
          if (var_) { const m = var_.querySelector('[data-a=mi]'); m.value = String(H.mik(H.sayiCoz(m.value) + 1)).replace('.', ','); hesapla(); return; }
          const bos = [...govde.children].find(tr => !tr.querySelector('[data-a=ac]').value.trim());
          if (bos) bos.remove();
          satirEkle({ miktar: 1, birim: u.birim || 'Adet', kdv: +u.kdv || 0 });
          const ac = govde.lastChild.querySelector('[data-a=ac]'); ac.value = u.ad; ac.dispatchEvent(new Event('change'));
        } }, '📷 Barkod') : null,
        el('label', { class: 'onay-kutu' }, dahil, ' Fiyatlar KDV dahil'))))),
    el('div', { class: 'belge-yan' }, toplamKutu,
    kusak(3, irs ? 'İrsaliye' : taslak ? 'Durum' : satis ? 'Tahsilat' : 'Ödeme', odemeBolum),
    taslak ? null : ekBolumu('belgeler', b)));
  if (!taslak || !b._id) b._id = b._id || yeniId();
  hesapla();
  iadeGoster();
  sipBagYaz();
  if (gonderilmis || sevkli) {
    for (const x of form.querySelectorAll('table.satirlar input, table.satirlar select, table.satirlar button')) x.disabled = true;
    for (const x of [tarih, no, faturaTipi, dahil, cari.querySelector('input'), iadeNo, iadeTarih, tevkSec, tevkOran, pbSec, kurK, kurDugme]) if (x) x.disabled = true;
    for (const x of form.querySelectorAll('.satir-alt button')) x.disabled = true;
  }

  let kayitli = null;
  const odemeId = yeniId();   // belge yazılıp ödemesi yarıda kalırsa "Kaydet" yeniden basıldığında ikinci ödeme OLUŞMAZ
  const kaydet = async () => {
    const satirlar = satirlariOku();
    if (mm) for (const s of satirlar) s.kdv = 0;   // müstahsil makbuzunda KDV yok
    const t = H.belgeTutarK(Object.assign({ satirlar }, tevkBilgi(), pbBilgi(), mmBilgi()));
    if (mm && !cariKutuId(cari) && !cariKutuMetin(cari)) throw new Error('Müstahsili (çiftçiyi) seçin');
    if (smm && !cariKutuId(cari) && !cariKutuMetin(cari)) throw new Error('Hizmeti alan müşteriyi seçin');
    if (smm && (H.sayiCoz(smmStopaj.value) < 0 || H.sayiCoz(smmStopaj.value) > 40)) throw new Error('Stopaj oranı 0 ile 40 arasında olmalı');
    if (pbSec.value !== 'TRY' && !(H.sayiCoz(kurK.value) > 0)) throw new Error('Dövizli belgede kur girin (TCMB düğmesi fatura tarihinin kurunu getirir)');
    if (!tarih.value) throw new Error('Tarih girin');
    if (irs) {
      if (!satirlar.some(s => s.aciklama && +s.miktar > 0)) throw new Error('En az bir satıra mal adı ve miktar girin');
      if (!cariKutuId(cari) && !cariKutuMetin(cari)) throw new Error('Alıcıyı seçin');
    } else if (verilen) {   // siparişte fiyat henüz belli olmayabilir
      if (!satirlar.some(s => s.aciklama && +s.miktar > 0)) throw new Error('En az bir satıra ürün adı ve miktar girin');
      if (!cariKutuId(cari) && !cariKutuMetin(cari)) throw new Error('Tedarikçiyi seçin');
    } else if (!satirlar.length || t.toplam <= 0) throw new Error('En az bir satıra tutar girin');
    const cariMetin = cariKutuMetin(cari);
    let cariId = cariKutuId(cari);
    if (cariMetin && !cariId) {
      if (!(await onay(`"${cariMetin}" kayıtlı bir cari değil. Yeni cari olarak eklensin mi?`, 'Ekle'))) return false;
      cariId = (await kayitYaz('cariler', { kod: yeniCariKodu(), ad: cariMetin, tur: satisYonu ? 'musteri' : mm ? 'mustahsil' : 'tedarikci', acilis: 0 }))._id;
    }
    if ((tip === 'satis' || tip === 'alis') && !cariId && !(odendi && odendi.value)) throw new Error('Vadeli ' + (tip === 'satis' ? 'satışta müşteri' : 'alışta tedarikçi') + ' seçin (ya da "' + (satis ? 'Tahsil edildi' : 'Ödendi') + '" deyin)');
    if (satis && !gonderilmis) {
      const dur = H.stokDurumu(Object.assign({}, DB, { belgeler: DB.belgeler.filter(x => x._id !== b._id) })), depoId = depoSec.value || H.varsayilanDepo(DB), istek = {};
      for (const s of satirlar) if (s.urunId && H.stokTakipli(bul('urunler', s.urunId))) istek[s.urunId] = (istek[s.urunId] || 0) + (+s.miktar || 0);
      const eksik = Object.entries(istek).filter(([id, m]) => m > ((dur.get(id) || { depolar: {} }).depolar[depoId] || 0))
        .map(([id, m]) => urunAd(id) + ': stok ' + mikYaz((dur.get(id) || { depolar: {} }).depolar[depoId] || 0) + ', satılan ' + mikYaz(m));
      if (eksik.length && !(await onay('Stok yetersiz — ' + eksik.join(' · ') + '. Yine de kaydedilsin mi?', 'Kaydet'))) return false;
    }
    if (tip === 'satis' && cariId && !gonderilmis) {
      const rk = H.cariRisk(DB, cariId, b._id);
      if (rk.limit > 0 && rk.bakiye + t.toplam > rk.limit && !(await onay('Risk limiti aşılıyor — ' + cariAd(cariId) + ': mevcut borç ' + paraK(rk.bakiye) + ' ₺ + bu satış ' + paraK(t.toplam) + ' ₺ > limit ' + paraK(rk.limit) + ' ₺. Yine de kaydedilsin mi?', 'Kaydet'))) return false;
    }
    const noV = no.value.trim();
    if (noV && DB[TB].some(x => x._id !== b._id && belgeTip(x) === tip && x.no === noV && (tip !== 'alis' || x.cariId === cariId))) { ayrinti.open = true; no.focus(); throw new Error('Bu belge numarası zaten kayıtlı: ' + noV); }
    if (TB === 'belgeler' && !gonderilmis && typeof akilliKayitOnay === 'function' && !(await akilliKayitOnay(Object.assign({}, b, { tarih: tarih.value, vade: vade.value || tarih.value,
      no: noV, cariId: cariId || '', kategori: kategori.value.trim(), satirlar, altTur: altTur ? altTur.value : T.yeni.altTur, paraBirimi: pbSec.value === 'TRY' ? '' : pbSec.value })))) return false;
    if (yeni && b.kaynakTeklif) {
      const kaynak = bul('teklifler', b.kaynakTeklif);
      if (!kaynak) throw new Error('Dönüştürülen kaynak kayıt bulunamadı');
      const bagli = [teklifBagli(kaynak, 'satis'), teklifBagli(kaynak, 'siparis')].find(x => x && x._id !== b._id);
      if (bagli) throw new Error('Kaynak kayıt zaten ' + (bagli.no || 'başka bir belge') + ' ile bağlı');
    }
    Object.assign(b, { tarih: tarih.value, vade: vade.value || tarih.value, no: noV, cariId: cariId || '', kategori: kategori.value.trim(),
      aciklama: aciklama.value.trim(), satirlar, kdvDahil: dahil.checked, altTur: altTur ? altTur.value : T.yeni.altTur, toplam: t.toplam / 100 });
    if (etiket.value.trim()) b.etiket = etiket.value.trim().slice(0, 60); else delete b.etiket;
    if (b.alisSiparisId) { const s = bul('teklifler', b.alisSiparisId); if (!s || (s.cariId && b.cariId !== s.cariId)) delete b.alisSiparisId; }
    else delete b.alisSiparisId;
    b.depoId = depoSec.value || '';
    b.paraBirimi = pbSec.value === 'TRY' ? '' : pbSec.value; b.kur = pbSec.value === 'TRY' ? 0 : H.sayiCoz(kurK.value);
    b.tevkifatKod = tevkSec.value || ''; b.tevkifatOran = tevkSec.value ? +tevkOran.value : 0;
    if (mm || smm) b.kesinti = mmBilgi().kesinti;
    if (b.taksitler && b.taksitler.length && b.taksitler.reduce((x, k) => x + H.kurus(k.tutar), 0) !== t.toplam) {
      const n = b.taksitler.length, pay = Math.floor(t.toplam / n);
      b.taksitler = b.taksitler.slice().sort((x, y) => x.vade.localeCompare(y.vade)).map((k, i) => ({ vade: k.vade, tutar: (i === n - 1 ? t.toplam - pay * (n - 1) : pay) / 100 }));
      b.vade = b.taksitler[0].vade;
      bildir('Tutar değiştiği için ' + n + ' taksit yeni toplama göre eşit dağıtıldı (📅 Taksit ile düzeltebilirsiniz)', 'iyi');
    }
    if (durumSec) b.durum = durumSec.value;
    if (faturaTipi) { b.faturaTipi = faturaTipi.value; b.iadeNo = b.faturaTipi === 'IADE' ? iadeNo.value.trim() : ''; b.iadeTarih = b.faturaTipi === 'IADE' ? iadeTarih.value : ''; }
    kayitli = (await kayitYaz(TB, b)) || b;
    if (b.kaynakTeklif && (yeni || !b._bagli)) { await teklifBagla(b.kaynakTeklif, b); }
    if (odendi && odendi.value) {
      await kayitYaz('hareketler', { _id: odemeId, tur: satis ? 'tahsilat' : 'odeme', tarih: b.tarih, hesapId: odemeHesap.value, cariId: b.cariId, belgeId: b._id,
        tutar: t.toplam / 100, aciklama: T.ad + ' ' + b.no });
    }
    if (kategori.value.trim()) {
      const anahtar = T.kat;
      const l = DB.ayar[anahtar] || [];
      if (!l.includes(kategori.value.trim())) await ayarYaz({ [anahtar]: l.concat([kategori.value.trim()]) });
    }
    if (b.etiket && !(DB.ayar.etiketler || []).includes(b.etiket)) await ayarYaz({ etiketler: (DB.ayar.etiketler || []).concat([b.etiket]) }).catch(() => {});
    const acikKaldi = yeni && !taslak && !(odendi && odendi.value);   // yeni kayıt vadeli bırakıldıysa tahsilat / ödeme kısayolu
    bildir(T.ad + ' kaydedildi: ' + b.no, 'iyi', izleyiciMi() ? null : [
      tip === 'satis' || tip === 'alis' || (taslak && !irs) ? { ad: 'Yazdır', tik: () => faturaYazdir(bul(TB, b._id) || b) } : null,
      (tip === 'satis' || tip === 'alis' || tip === 'gider') && acikKaldi && b.cariId
        ? { ad: satis ? 'Tahsilat al' : 'Ödeme yap', tik: () => hareketForm({ tur: satis ? 'tahsilat' : 'odeme', cariId: b.cariId, belgeId: b._id, tutar: H.belgeTutarK(b).toplam / 100 }) } : null,
      { ad: 'Aç', tik: () => belgeForm(bul(TB, b._id) || b) }]);
    ciz();
  };
  const dugmeler = [];
  if (!yeni && !(gonderilmis && b.eBelge.ortam === 'PROD') && !(sevkli && b.eIrsaliye.ortam === 'PROD')) dugmeler.push({ ad: 'Sil', tur: 'tehlike sol', tik: async () => {
    const bagli = DB.hareketler.filter(h => h.belgeId === b._id).length;
    if (!(await onay(`${b.no} silinsin mi?` + (bagli ? ` Bağlı ${bagli} tahsilat/ödeme silinmez, cariye avans olarak kalır.` : ''), 'Sil', true))) return false;
    await kayitYaz(TB, b, true); await kayitEkleriniSil(b._id); bildir('Silindi'); ciz();
  } });
  if (!yeni && (tip === 'satis' || tip === 'alis' || (taslak && !irs))) dugmeler.push({ ad: 'Yazdır', tik: () => { faturaYazdir(b); return false; } });
  if (!yeni && smm) dugmeler.push({ ad: 'Makbuz yazdır', tik: () => { smmYazdir(b); return false; } });
  if (smm && typeof eSmmDugmeleri === 'function') dugmeler.push(...eSmmDugmeleri(b, yeni));
  if (!yeni && mm) dugmeler.push({ ad: 'Makbuz yazdır', tik: () => { const w = window.open('', '_blank'); if (!w) { bildir('Açılır pencere engellendi', 'hata'); return false; } w.document.write(makbuzHtml(b)); w.document.close(); return false; } });
  if (mm && typeof eMmDugmeleri === 'function') dugmeler.push(...eMmDugmeleri(b, yeni));
  if (!yeni && taslak) {
    if (!irs && !verilen) dugmeler.push({ ad: '💬 Paylaş', tik: () => { teklifPaylas(b); return false; } });
    if (verilen && !izleyiciMi() && ekranIzinli('alislar') && ['acik', 'kismi'].includes(H.siparisDurumu(DB, b).durum))
      dugmeler.push({ ad: '📥 Mal geldi: alış faturası', tik: () => { setTimeout(() => siparisTeslim(bul('teklifler', b._id) || b), 50); return true; } });
    const fatura = teklifBagli(b, 'satis'), siparis = tip === 'teklif' && teklifBagli(b, 'siparis'), bagli = fatura || siparis;
    if (bagli && (!fatura || ekranIzinli('satislar'))) dugmeler.push({
      ad: (fatura ? 'Faturayı aç' : 'Siparişi aç'), tik: () => { setTimeout(() => belgeForm(bagli), 50); return true; }
    });
    if (!bagli && !verilen && !izleyiciMi()) {
      if (tip === 'teklif') dugmeler.push({ ad: 'Siparişe çevir', tik: () => { setTimeout(() => teklifCevir(b, 'siparis'), 50); return true; } });
      if (ekranIzinli('satislar')) dugmeler.push({ ad: 'Faturaya çevir', tik: () => { setTimeout(() => teklifCevir(b, 'satis'), 50); return true; } });
    }
  }
  if (tip === 'satis' && typeof eBelgeDugmeleri === 'function') dugmeler.push(...eBelgeDugmeleri(b, yeni));
  if (typeof eIrsaliyeDugmeleri === 'function') dugmeler.push(...eIrsaliyeDugmeleri(b, yeni));
  if (!yeni && (tip === 'satis' || (taslak && !irs))) dugmeler.push({ ad: '✉ E-posta', diger: true, tik: () => { belgeEposta(b); return false; } });
  if (!yeni && (tip === 'satis' || (taslak && !irs))) dugmeler.push({ ad: '💬 WhatsApp', diger: true, tik: () => { belgeWhatsApp(b); return false; } });
  if (!yeni) dugmeler.push(Object.assign(gecmisDugmesi(TB, b, T.ad + ' ' + (b.no || '')), { diger: true }));
  if (!yeni && !taslak && (tip === 'satis' || tip === 'smm' || tip === 'alis' || tip === 'gider')) dugmeler.push({ ad: '📅 Taksit' + (b.taksitler && b.taksitler.length ? ' (' + b.taksitler.length + ')' : ''), diger: true, tik: () => { setTimeout(() => taksitForm(b), 50); return true; } });
  if (!yeni) dugmeler.push({ ad: '⧉ Çoğalt', diger: true, tik: () => { setTimeout(() => belgeForm(belgeKopya(b)), 50); return true; } });
  if (!yeni && !taslak && !H.dovizli(b) && !H.iadeMi(b)) dugmeler.push({ ad: '🔁 Tekrarla', diger: true, tik: () => { setTimeout(() => tekrarForm({ belge: b }), 50); return true; } });
  if (irs && !sevkli) dugmeler.push({ ad: '🚚 Kaydet ve Gönder', tik: async () => {
    const r = await kaydet(); if (r === false) return false;
    setTimeout(() => eIrsaliyePencere(bul('teklifler', kayitli._id) || kayitli), 80);
    return true;
  } });
  dugmeler.push({ ad: 'Vazgeç' }, { ad: 'Kaydet', tur: 'ana', tik: kaydet });
  if (yeni && !b.kaynakTeklif && !irs) kaydetVeYeni(dugmeler, () => belgeForm(yeniBelge(tip)));
  const kameraGirdi = taslak || izleyiciMi() || !matchMedia('(pointer: coarse)').matches ? null : form.querySelector('.ek-bolum input[capture]');
  if (kameraGirdi) dugmeler.splice(dugmeler.findIndex(d => d.ad === 'Vazgeç'), 0, { ad: '📷 Fotoğraf', sinif: 'foto-dugme', tik: () => { kameraGirdi.click(); return false; } });
  const kilitli = !taslak && DB.ayar.kilitTarih && b.tarih && b.tarih <= DB.ayar.kilitTarih;
  if (kilitli) form.prepend(el('p', { class: 'uyari-kutu' }, '🔒 Bu belge kilitli dönemde (' + tarihG(DB.ayar.kilitTarih) + ' ve öncesi): değiştirilemez, silinemez. Yazdırılabilir, çoğaltılabilir.'));
  let gezin;
  if (!yeni) {
    const sira = DB[TB].filter(x => belgeTip(x) === tip).sort((x, y) => (y.tarih || '').localeCompare(x.tarih || '') || String(y.no || '').localeCompare(String(x.no || ''), 'tr', { numeric: true }));
    const i = sira.findIndex(x => x._id === b._id);
    if (i >= 0) gezin = { onceki: i > 0 ? () => belgeForm(sira[i - 1]) : null, sonraki: i < sira.length - 1 ? () => belgeForm(sira[i + 1]) : null };
  }
  let onizGovde = form;
  if (!irs && !mm && typeof faturaHtml === 'function') {
    const cerceve = el('iframe', { class: 'belge-oniz-cerceve', title: 'Çıktı önizlemesi', sandbox: '' });
    const onizKap = el('div', { class: 'belge-oniz', hidden: true }, el('div', { class: 'belge-oniz-baslik' }, 'Çıktı önizlemesi', el('small', null, ' — yazdıkça güncellenir')), cerceve);
    onizGovde = el('div', { class: 'belge-oniz-duzen' }, form, onizKap);
    const onizBelge = () => { try { return Object.assign({}, b, { satirlar: satirlariOku() }, tevkBilgi(), pbBilgi(), mmBilgi(), { tarih: tarih.value, vade: vade.value || tarih.value,
      no: no.value.trim() || '(taslak)', cariId: cariKutuId(cari) || b.cariId || '', aciklama: aciklama.value.trim(), kdvDahil: dahil.checked }); } catch (e) { return b; } };
    let z = null;
    const yenileOniz = () => { if (onizKap.hidden) return; clearTimeout(z); z = setTimeout(() => { try { cerceve.srcdoc = faturaHtml(onizBelge(), { yazdir: false }); } catch (e) { /* */ } }, 400); };
    form.addEventListener('input', yenileOniz); form.addEventListener('change', yenileOniz); form.addEventListener('click', () => setTimeout(yenileOniz, 50));
    const ac = acik => { onizKap.hidden = !acik; onizGovde.classList.toggle('acik', acik); localStorage.setItem('muhOnizleme', acik ? '1' : ''); if (acik) yenileOniz(); };
    dugmeler.unshift({ ad: '👁 Önizleme', sinif: 'oniz-dugme', tik: () => { ac(onizKap.hidden); return false; } });
    if (localStorage.getItem('muhOnizleme') && matchMedia('(min-width: 1400px)').matches) setTimeout(() => ac(true), 0);
  }
  const taslakBitir = yeni && !izleyiciMi() ? TASLAK.izle(b._id, form, () => {
    const satirlar = satirlariOku();
    if (!satirlar.length && !cariKutuMetin(cari)) return null;
    return Object.assign({}, b, { tarih: tarih.value, vade: vade.value, cariId: cariKutuId(cari), _cariMetin: cariKutuMetin(cari), _noElle: no.value.trim() !== otoNo ? no.value.trim() : '',
      kategori: kategori.value.trim(), aciklama: aciklama.value.trim(), etiket: etiket.value.trim(), satirlar, kdvDahil: dahil.checked, altTur: altTur ? altTur.value : b.altTur,
      depoId: depoSec.value || '', _odendi: odendi ? odendi.value : '', _odemeHesap: odemeHesap ? odemeHesap.value : '' },
    { paraBirimi: pbSec.value === 'TRY' ? '' : pbSec.value, kur: pbSec.value === 'TRY' ? 0 : H.sayiCoz(kurK.value) }, tevkSec.value ? tevkBilgi() : { tevkifatKod: '', tevkifatOran: 0 },
    mm || smm ? { kesinti: mmBilgi().kesinti } : {}, durumSec ? { durum: durumSec.value } : {},
    faturaTipi ? { faturaTipi: faturaTipi.value, iadeNo: iadeNo.value.trim(), iadeTarih: iadeTarih.value } : {});
  }) : null;
  await pencere((yeni ? 'Yeni ' : '') + T.ad + (yeni ? '' : ' — ' + b.no), onizGovde, dugmeler, { genis: true, gezin, sinif: 'belge-pencere', kirli: !!geri });
  if (taslakBitir) taslakBitir();
  if (yeni && !taslak && !bul(TB, b._id)) kayitEkleriniSil(b._id);   // kaydedilmeden kapatıldı: yüklenen ekler sahipsiz kalmasın
}

async function hareketForm(kaynak) {
  if (kaynak.cek || kaynak.cekId) {
    const cek = kaynak.cek ? kaynak : bul('hareketler', kaynak.cekId);
    const yon = bul('hesaplar', cek?.hesapId)?.tur === 'cekVerilen' ? 'verilen' : 'alinan';
    git('cekler/' + yon + (cek?._id ? '/' + encodeURIComponent(cek._id) : ''));
    return;
  }
  if (kaynak.krediId) { const kr = bul('krediler', kaynak.krediId); if (kr) { krediForm(kr); return; } }
  const yeni = !kaynak._id;
  const h = Object.assign({ tarih: bugun() }, JSON.parse(JSON.stringify(kaynak)));
  if (!(await hesapGerek())) return;
  const tur = secim([{ d: 'tahsilat', a: 'Tahsilat (para girişi)' }, { d: 'odeme', a: 'Ödeme (para çıkışı)' }, { d: 'virman', a: 'Virman (hesaplar arası)' }], h.tur || 'tahsilat');
  const tarih = el('input', { type: 'date', value: h.tarih });
  const hesap = secim(hesapSecenek(), h.hesapId || hesapSecenek()[0].d);
  const hedef = secim(hesapSecenek(), h.hedefHesapId || (hesapSecenek()[1] || hesapSecenek()[0]).d);
  const cari = cariKutu(h.cariId);
  const belge = el('select');
  const tutar = sayiKutu(h.tutar);
  const aciklama = el('input', { type: 'text', value: h.aciklama || '' });
  const hedefAlan = alan('Hedef hesap', hedef), cariAlan = alan('Cari', cari, 'İsteğe bağlı'), belgeAlan = alan('Bağlı belge', belge, 'Boş bırakılırsa en eski vadeli belge kapanır');
  const hesapAlanEl = alan('Hesap', hesap);
  const belgeleriDoldur = () => {
    const cid = cariKutuId(cari), bt = tur.value === 'tahsilat' ? 'satis' : 'gider', d = H.dagitim(DB);
    const acik = DB.belgeler.filter(b => !b.iptal && b.tur === bt && (cid ? b.cariId === cid : !b.cariId) && ((d.kalan.get(b._id) || 0) > 0 || b._id === h.belgeId));
    belge.replaceChildren(el('option', { value: '' }, '— otomatik (en eski vade) —'), ...acik.map(b => el('option', { value: b._id, selected: b._id === h.belgeId },
      `${b.no} · ${tarihG(b.vade || b.tarih)} · kalan ${paraK(d.kalan.get(b._id) || 0)}`)));
  };
  const goster = () => {
    const v = tur.value === 'virman';
    hedefAlan.hidden = !v; cariAlan.hidden = v; belgeAlan.hidden = v;
    hesapAlanEl.querySelector('span').textContent = v ? 'Kaynak hesap' : (tur.value === 'tahsilat' ? 'Giren hesap' : 'Çıkan hesap');
    if (!v) belgeleriDoldur();
  };
  tur.addEventListener('change', goster);
  cari.querySelector('input').addEventListener('change', goster);
  belge.addEventListener('change', () => {
    if (!belge.value) return;
    const kal = H.dagitim(DB).kalan.get(belge.value) || 0;
    if (!H.sayiCoz(tutar.value) && kal > 0) tutar.value = paraK(kal);
  });
  goster();
  const form = el('div', { class: 'form' },
    kusak(1, 'İşlem',
      el('div', { class: 'satir2' }, alan('İşlem', tur), alan('Tarih', tarih)),
      el('div', { class: 'satir2' }, hesapAlanEl, hedefAlan, cariAlan),
      belgeAlan),
    kusak(3, 'Tutar', el('div', { class: 'satir2' }, alan('Tutar (₺)', tutar), alan('Açıklama', aciklama))));
  const dugmeler = [];
  if (!yeni) dugmeler.push({ ad: 'Sil', tur: 'tehlike sol', tik: async () => {
    if (!(await onay('Bu ' + HAREKET_AD[h.tur].toLocaleLowerCase('tr') + ' kaydı silinsin mi?', 'Sil', true))) return false;
    await kayitYaz('hareketler', h, true); bildir('Silindi'); ciz();
  } });
  if (!yeni) dugmeler.push(gecmisDugmesi('hareketler', h, HAREKET_AD[h.tur] + ' ' + tarihG(h.tarih)));
  if (!yeni && h.tur !== 'virman') dugmeler.push({ ad: '🖨 Makbuz', tik: () => { const w = window.open('', '_blank'); if (!w) { bildir('Açılır pencere engellendi', 'hata'); return false; } w.document.write(hareketMakbuzHtml(h)); w.document.close(); return false; } });
  dugmeler.push({ ad: 'Vazgeç' }, { ad: 'Kaydet', tur: 'ana', tik: async () => {
    const t = H.yuv(H.sayiCoz(tutar.value));
    if (!tarih.value) throw new Error('Tarih girin');
    if (t <= 0) throw new Error('Tutar girin');
    const v = tur.value === 'virman';
    if (!hesap.value || (v && !hedef.value)) throw new Error(v ? 'Kaynak ve hedef hesap seçin' : 'Hesap seçin');
    if (v && hesap.value === hedef.value) throw new Error('Kaynak ve hedef hesap aynı olamaz');
    let cariId = v ? '' : cariKutuId(cari);
    const cm = cariKutuMetin(cari);
    if (!v && cm && !cariId) {
      if (!(await onay(`"${cm}" kayıtlı bir cari değil. Yeni cari olarak eklensin mi?`, 'Ekle'))) return false;
      cariId = (await kayitYaz('cariler', { kod: yeniCariKodu(), ad: cm, tur: tur.value === 'tahsilat' ? 'musteri' : 'tedarikci', acilis: 0 }))._id;
    }
    Object.assign(h, { tur: tur.value, tarih: tarih.value, hesapId: hesap.value, hedefHesapId: v ? hedef.value : '', cariId,
      belgeId: v ? '' : belge.value, tutar: t, aciklama: aciklama.value.trim() });
    await kayitYaz('hareketler', h);
    bildir(HAREKET_AD[h.tur] + ' kaydedildi', 'iyi');
    ciz();
  } });
  if (yeni) { const sonTur = () => ({ tur: tur.value }); kaydetVeYeni(dugmeler, () => hareketForm(sonTur())); }
  await pencere((yeni ? 'Yeni ' : '') + 'Tahsilat / Ödeme / Virman', form, dugmeler);
}

EKRANLAR.kasa = {
  ciz(k) {
    const hb = H.hesapBakiyeleri(DB);
    const yazabilir = !izleyiciMi(), nakit = hesapSecenek();
    const arsivGoster = el('input', { type: 'checkbox' });
    const yeniHesap = dugme('+ Yeni hesap', () => hesapForm({ tur: 'banka' }), 'ana');
    k.append(calismaBaslik('Kasa & Banka', { simge: 'banka', alt: 'Hesap bakiyeleri, tahsilatlar ve ödemeler', ana: yazabilir ? (nakit.length ? dugme('+ Tahsilat', () => hareketForm({ tur: 'tahsilat' }), 'ana') : yeniHesap) : null,
      islemler: yazabilir && nakit.length ? [dugme('+ Ödeme', () => hareketForm({ tur: 'odeme' })),
        nakit.length > 1 ? dugme('Virman', () => hareketForm({ tur: 'virman' })) : null, dugme('Ekstre aktar', () => ekstreAktar()), dugme('+ Yeni hesap', () => hesapForm({ tur: 'banka' }))] : [] }));
    const kartlar = el('div', { class: 'hesap-ag' });
    const kartCiz = () => kartlar.replaceChildren(...DB.hesaplar.filter(a => arsivGoster.checked || !a.arsiv).map(a => el('button', {
      type: 'button', class: 'hesap-kart' + (a.arsiv ? ' arsiv' : ''), onclick: () => git('hesap/' + a._id)
    }, el('small', null, (HESAP_TUR_AD[a.tur] || '') + (a.arsiv ? ' · Kapalı' : '')), el('b', null, a.ad), el('span', { class: (hb.get(a._id) || 0) < 0 ? 'eksi' : '' }, paraK(hb.get(a._id) || 0) + ' ₺'))));
    arsivGoster.addEventListener('change', kartCiz);
    kartCiz();
    const toplam = (f = () => true) => DB.hesaplar.filter(a => !a.arsiv && H.nakitHesapMi(a) && f(a)).reduce((t, a) => t + (hb.get(a._id) || 0), 0);
    const nakitKart = (ad, tutar, alt, simge) => ozetKart(ad, paraK(tutar) + ' ₺', alt, tutar < 0 ? 'eksi' : '', null, simge);
    k.append(el('div', { class: 'kartlar kucuk calisma-kartlar' },
      nakitKart('Toplam bakiye', toplam(), 'Kasa, banka ve kart', 'cuzdan'),
      nakitKart('Kasa', toplam(a => a.tur === 'kasa'), '', 'cuzdan'),
      nakitKart('Banka ve kart', toplam(a => a.tur !== 'kasa'), '', 'banka')),
      el('section', { class: 'bolum' }, el('div', { class: 'bolum-ust' }, el('h2', null, 'Hesaplar'),
        dugme('Hareketlere git', () => { suzgec.scrollIntoView({ block: 'start' }); suzgec.focus({ preventScroll: true }); }),
        DB.hesaplar.some(a => a.arsiv) ? el('label', { class: 'onay-kutu' }, arsivGoster, ' Kapalı hesapları göster') : null),
      kartlar, DB.hesaplar.length ? null : bosDurum('Henüz hesap yok', 'Kasa ya da banka hesabı ekleyerek başlayın.', 'banka')));

    const ara = el('input', { type: 'search', placeholder: 'Cari, açıklama veya hesap' });
    const turSec = secim(Object.entries(HAREKET_AD).map(([d, a]) => ({ d, a })), '', 'Tüm işlemler');
    const hesapSec = secim(DB.hesaplar.map(a => ({ d: a._id, a: a.ad + (a.arsiv ? ' (kapalı)' : '') })), '', 'Tüm hesaplar');
    const bas = el('input', { type: 'date' }), bit = el('input', { type: 'date' }), uyari = tarihAraligiUyarisi();
    const sayi = el('span', { class: 'liste-sayi', role: 'status' });
    const hareketOzet = el('dl', { class: 'kasa-hareket-ozet', 'aria-label': 'Görünen hareketlerin özeti' });
    const hizliTarih = hizliTarihAraligi(bas, bit, bugun());
    hizliTarih.gorunum.setAttribute('aria-label', 'Hareket dönemi');
    const kolonlar = [
      { ad: 'Tarih', al: r => r.tarih, tur: 'tarih' },
      { ad: 'İşlem', mobil: 'mobil-kimlik', al: r => (HAREKET_AD[r.tur] || r.tur || '') + (r.cek || r.cekId ? ' (' + ((r.cek || bul('hareketler', r.cekId)?.cek)?.seri === 'senet' ? 'senet' : 'çek') + ')' : '') },
      { ad: 'Hesap', sinif: 'sar', al: r => r.tur === 'virman' ? hesapAd(r.hesapId) + ' → ' + hesapAd(r.hedefHesapId) : hesapAd(r.hesapId) },
      { ad: 'Cari', sinif: 'kisalt', al: r => cariAd(r.cariId) },
      { ad: 'Açıklama', al: r => r.aciklama || (r.belgeId ? (bul('belgeler', r.belgeId) || {}).no || '' : ''), sinif: 'uzun kisalt' },
      { ad: 'Giriş', al: r => r.tur === 'tahsilat' ? r.tutar : '', tur: 'para', toplam: true },
      { ad: 'Çıkış', al: r => r.tur === 'odeme' ? r.tutar : '', tur: 'para', toplam: true },
      { ad: 'Virman', al: r => r.tur === 'virman' ? r.tutar : '', tur: 'para' },
    ];
    const satirlar = () => {
      const a = kucuk(ara.value.trim());
      return DB.hareketler.filter(h => !h.iptal && (!turSec.value || h.tur === turSec.value) &&
        (!hesapSec.value || h.hesapId === hesapSec.value || h.hedefHesapId === hesapSec.value) &&
        (!bas.value || h.tarih >= bas.value) && (!bit.value || h.tarih <= bit.value) &&
        (!a || kucuk([cariAd(h.cariId), h.aciklama, hesapAd(h.hesapId), hesapAd(h.hedefHesapId)].join(' ')).includes(a)))
        .sort((x, y) => (y.tarih || '').localeCompare(x.tarih || '') || (y._d || '').localeCompare(x._d || ''));
    };
    const excel = dugme('Excel', () => csvIndir('kasa-banka-hareketleri', kolonlar, satirlar()));
    const yenile = () => {
      hizliTarih.guncelle();
      excel.disabled = !tarihAraligiGecerli(bas, bit, uyari);
      t.firstChild._yenile(excel.disabled ? [] : satirlar());
    };
    const suzgec = listeSuzgeci('kasa', [['Ara', ara], ['Hesap', hesapSec], ['İşlem türü', turSec], ['Başlangıç', bas], ['Bitiş', bit]], yenile);
    suzgec.prepend(hizliTarih.gorunum);
    suzgec.tabIndex = -1;
    const t = tablo({ kolonlar, satirlar: [], satirTik: hareketForm, bos: 'Bu filtrelere uyan hareket yok.',
      gorunenDegisti: s => {
        const etiket = s.length + ' hareket';
        if (sayi.textContent !== etiket) sayi.textContent = etiket;
        const toplamlar = { tahsilat: 0, odeme: 0, virman: 0 };
        for (const h of s) if (Object.hasOwn(toplamlar, h.tur)) toplamlar[h.tur] += H.kurus(h.tutar);
        const tutar = (ad, deger, sinif) => el('div', null, el('dt', null, ad), el('dd', { class: sinif }, paraK(deger) + ' ₺'));
        hareketOzet.replaceChildren(tutar('Giriş', toplamlar.tahsilat, 'kasa-giris'), tutar('Çıkış', toplamlar.odeme, 'kasa-cikis'),
          tutar('Virman', toplamlar.virman), tutar('Giriş − çıkış', toplamlar.tahsilat - toplamlar.odeme));
      } });
    t.classList.add('calisma-liste');
    k.append(suzgec, uyari, el('div', { class: 'liste-ust bolum-ust' }, el('h2', null, 'Hareketler'), sayi, excel), hareketOzet, t);
    yenile();
  }
};

async function hesapForm(kaynak) {
  const yeni = !kaynak._id;
  const a = JSON.parse(JSON.stringify(kaynak));
  const ad = el('input', { type: 'text', value: a.ad || '', placeholder: 'Örn. Ziraat Bankası TL' });
  const tur = secim(Object.entries(HESAP_TUR_AD).map(([d, x]) => ({ d, a: x })), a.tur || 'banka');
  const iban = el('input', { type: 'text', value: a.iban || '', placeholder: 'TR..' });
  const acilis = sayiKutu(a.acilis);
  const arsiv = el('input', { type: 'checkbox', checked: !!a.arsiv });
  const dugmeler = [{ ad: 'Vazgeç' }, { ad: 'Kaydet', tur: 'ana', tik: async () => {
    if (!ad.value.trim()) throw new Error('Hesap adı girin');
    Object.assign(a, { ad: ad.value.trim(), tur: tur.value, iban: iban.value.trim(), acilis: H.yuv(H.sayiCoz(acilis.value)), arsiv: arsiv.checked });
    await kayitYaz('hesaplar', a); bildir('Hesap kaydedildi', 'iyi'); ciz();
  } }];
  if (!yeni && !DB.hareketler.some(h => h.hesapId === a._id || h.hedefHesapId === a._id))
    dugmeler.unshift({ ad: 'Sil', tur: 'tehlike sol', tik: async () => { if (!(await onay(a.ad + ' silinsin mi?', 'Sil', true))) return false; await kayitYaz('hesaplar', a, true); git('kasa'); } });
  await pencere(yeni ? 'Yeni Hesap' : 'Hesap — ' + a.ad, el('div', { class: 'form' },
    kusak(1, 'Hesap',
    el('div', { class: 'satir2' }, alan('Hesap adı', ad), alan('Tür', tur)), alan('IBAN', iban),
    alan('Açılış bakiyesi (₺)', acilis, 'Programa başladığınız gündeki bakiye'),
    yeni ? null : el('label', { class: 'onay-kutu' }, arsiv, ' Hesap kapatıldı (listelerde gizle)'))), dugmeler);
}

EKRANLAR.hesap = {
  menu: 'kasa',
  ciz(k, id) {
    const a = bul('hesaplar', id);
    if (!a) { git('kasa'); return; }
    const bas = el('input', { type: 'date', value: bugun().slice(0, 4) + '-01-01' }), bit = el('input', { type: 'date', value: bugun() });
    const kolonlar = [
      { ad: 'Tarih', al: r => r.tarih, tur: 'tarih' },
      { ad: 'İşlem', mobil: 'mobil-kimlik', al: r => HAREKET_AD[r.hareket.tur] + (r.hareket.tur === 'virman' ? (r.giris ? ' ← ' + hesapAd(r.hareket.hesapId) : ' → ' + hesapAd(r.hareket.hedefHesapId)) : '') },
      { ad: 'Cari', al: r => cariAd(r.hareket.cariId) },
      { ad: 'Açıklama', al: r => r.hareket.aciklama || '', sinif: 'uzun' },
      { ad: 'Giriş', al: r => r.giris || '', tur: 'paraK', toplam: true },
      { ad: 'Çıkış', al: r => r.cikis || '', tur: 'paraK', toplam: true },
      { ad: 'Bakiye', al: r => r.bakiye, tur: 'paraK' },
    ];
    const ozet = el('div', { class: 'kartlar kucuk calisma-kartlar rapor-kart-ozeti' }), uyari = tarihAraligiUyarisi();
    let satirlar = [];
    const excel = dugme('Excel', () => csvIndir('hesap-' + a.ad, kolonlar, satirlar)), yazdir = dugme('Yazdır', () => print());
    const yenile = () => {
      const gecerli = tarihAraligiGecerli(bas, bit, uyari);
      excel.disabled = yazdir.disabled = !gecerli;
      const e = gecerli ? H.hesapEkstre(DB, a._id, bas.value, bit.value) : null;
      ozet.replaceChildren(...(e ? [ozetKart('Dönem başı', paraK(e.devir) + ' ₺'), ozetKart('Giriş', paraK(e.giris) + ' ₺'), ozetKart('Çıkış', paraK(e.cikis) + ' ₺'),
        ozetKart('Dönem sonu', paraK(e.son) + ' ₺', '', e.son < 0 ? 'eksi' : '')] : []));
      satirlar = e?.satirlar || [];
      t.firstChild._yenile(satirlar);
    };
    const suzgec = listeSuzgeci('hesap/' + a._id, [['Başlangıç', bas], ['Bitiş', bit]], yenile);
    const t = tablo({ kolonlar, satirlar, satirTik: r => hareketForm(r.hareket), bos: 'Bu dönemde hesap hareketi yok.' });
    t.classList.add('calisma-liste');
    const nakit = !a.arsiv && H.nakitHesapMi(a), yazabilir = !izleyiciMi();
    k.append(calismaBaslik(a.ad, { simge: a.tur === 'kasa' ? 'cuzdan' : 'banka', geri: el('a', { class: 'calisma-geri', href: '#kasa' }, '← Kasa & Banka'),
      alt: [HESAP_TUR_AD[a.tur], a.arsiv && 'Kapalı hesap', a.iban].filter(Boolean).join(' · '),
      ana: nakit && yazabilir ? dugme('+ Hareket', () => hareketForm({ tur: 'tahsilat', hesapId: a._id }), 'ana') : null,
      islemler: yazabilir ? [dugme('Düzenle', () => hesapForm(a)), nakit ? dugme('Ekstre aktar', () => ekstreAktar(a._id)) : null] : [] }),
    suzgec, uyari, ozet, el('div', { class: 'liste-ust bolum-ust' }, el('h2', null, 'Hesap ekstresi'), excel, yazdir), t);
    yenile();
  }
};

const CARI_TUR_AD = { musteri: 'Müşteri', tedarikci: 'Tedarikçi', ikisi: 'Müşteri + Tedarikçi', mustahsil: 'Müstahsil (çiftçi)', personel: 'Personel' };
const bakiyeMetin = k => k > 0 ? paraK(k) + ' (A)' : k < 0 ? paraK(-k) + ' (B)' : '0,00';

EKRANLAR.cariler = {
  ciz(k) {
    const dur = H.cariDurumlari(DB, bugun());
    const ara = el('input', { type: 'search', placeholder: 'Ad, kod, vergi no veya telefon' });
    const turSec = secim(Object.entries(CARI_TUR_AD).map(([d, a]) => ({ d, a })), '', 'Tüm cariler');
    const bakSec = secim([{ d: 'alacak', a: 'Alacağımız var' }, { d: 'borc', a: 'Borcumuz var' }, { d: 'gecikmis', a: 'Gecikmiş bakiye' }], '', 'Tüm bakiyeler');
    const bakiyeFiltre = hizliSecenekler('Cari bakiye filtresi', [
      ['', 'Tüm bakiyeler'], ['alacak', 'Alacağımız var'], ['borc', 'Borcumuz var'], ['gecikmis', 'Vadesi geçmiş'],
    ], bakSec);
    const arsivSec = secim([{ d: 'tumu', a: 'Tümü' }, { d: 'pasif', a: 'Pasif cariler' }], '', 'Aktif cariler');
    const sayi = el('span', { class: 'liste-sayi', role: 'status' });
    const ozet = el('div', { class: 'kartlar kucuk calisma-kartlar', 'aria-label': 'Görünen carilerin özeti' });
    const kolonlar = [
      { ad: 'Kod', al: r => r.kod || '' },
      { ad: 'Ad / Unvan', al: r => r.ad, sinif: 'uzun', mobil: 'mobil-kimlik',
        ciz: r => { const lim = H.kurus(r.riskLimit || 0), bak = dur.get(r._id).bakiye, oran = lim > 0 ? bak / lim : 0;
          return el('span', { class: 'no-hucre' }, r.ad, r.arsiv ? el('span', { class: 'rozet gri' }, 'Pasif') : null,
            oran >= 0.8 ? el('span', { class: 'rozet ' + (oran >= 1 ? 'kirmizi' : 'sari'), title: 'Risk limiti ' + paraK(lim) + ' ₺ — bakiye ' + paraK(bak) + ' ₺' }, oran >= 1 ? 'Limit aşıldı' : 'Limite yakın') : null); } },
      { ad: 'Tür', al: r => CARI_TUR_AD[r.tur] || '' },
      { ad: 'Telefon', al: r => r.tel || '', mobil: 'mobil-ayrinti' },
      { ad: 'Alacak', al: r => Math.max(dur.get(r._id).bakiye, 0) || '', tur: 'paraK', toplam: true },
      { ad: 'Borç', al: r => Math.max(-dur.get(r._id).bakiye, 0) || '', tur: 'paraK', toplam: true },
      { ad: 'Gecikmiş', al: r => dur.get(r._id).gecikmisToplam || '', tur: 'paraK', toplam: true },
    ];
    const satirlar = () => {
      const a = kucuk(ara.value.trim());
      const rakamlar = /^[\d+().\s-]+$/.test(a) ? a.replace(/\D/g, '') : '';
      const eslesir = c => !a || kucuk([c.ad, c.kod, c.vkn, c.tel, c.eposta].join(' ')).includes(a) ||
        (rakamlar && [c.vkn, c.tel].some(x => String(x || '').replace(/\D/g, '').includes(rakamlar)));
      return DB.cariler.filter(c => (arsivSec.value === 'tumu' || !!c.arsiv === (arsivSec.value === 'pasif')) && (!turSec.value || c.tur === turSec.value) &&
        eslesir(c) &&
        (bakSec.value !== 'alacak' || dur.get(c._id).bakiye > 0) && (bakSec.value !== 'borc' || dur.get(c._id).bakiye < 0) &&
        (bakSec.value !== 'gecikmis' || dur.get(c._id).gecikmisToplam)).sort((x, y) => x.ad.localeCompare(y.ad, 'tr'));
    };
    const suzgec = listeSuzgeci('cariler', [['Bakiye', bakSec, bakiyeFiltre.gorunum], ['Ara', ara], ['Cari türü', turSec], ['Kayıt durumu', arsivSec]],
      () => { bakiyeFiltre.guncelle(); t.firstChild._yenile(satirlar()); });
    bakiyeFiltre.guncelle();
    const t = tablo({ kolonlar, satirlar: satirlar(), satirTik: r => git('cari/' + r._id), bos: 'Bu filtrelere uyan cari yok.',
      satirSinif: r => dur.get(r._id).gecikmisToplam ? 'gecikti' : '', gorunenDegisti: s => {
        const toplam = (alan, f) => s.reduce((t, r) => t + f(dur.get(r._id)[alan]), 0);
        const etiket = s.length + ' cari', gecikmis = s.reduce((t, r) => t + dur.get(r._id).gecikmisToplam, 0);
        if (sayi.textContent !== etiket) sayi.textContent = etiket;
        ozet.replaceChildren(ozetKart('Toplam alacak', paraK(toplam('bakiye', v => Math.max(v, 0))) + ' ₺', '', 'durum-alacak', null, 'alacak'),
          ozetKart('Toplam borç', paraK(toplam('bakiye', v => Math.max(-v, 0))) + ' ₺', '', 'durum-borc', null, 'borc'),
          ozetKart('Vadesi geçmiş', paraK(gecikmis) + ' ₺', 'Gecikmiş alacak ve borçlar', gecikmis ? 'uyari' : '',
            gecikmis && bakSec.value !== 'gecikmis' ? () => bakiyeFiltre.sec('gecikmis') : null, 'saat'));
      } });
    t.classList.add('calisma-liste');
    k.append(calismaBaslik('Cariler', { simge: 'kisiler', alt: 'Cari kartları, alacaklar ve borçlar', ana: !izleyiciMi() ? dugme('+ Yeni Cari', () => cariForm({}), 'ana') : null,
      islemler: [!izleyiciMi() ? dugme('Excel’den aktar', () => excelAktar('cari')) : null] }),
    ozet, suzgec, el('div', { class: 'liste-ust bolum-ust' }, el('h2', null, 'Cari listesi'), sayi,
      dugme('Excel', () => csvIndir('cariler', kolonlar, satirlar()))), t);
  }
};

async function cariForm(kaynak) {
  const yeni = !kaynak._id;
  const c = JSON.parse(JSON.stringify(kaynak));
  const ad = el('input', { type: 'text', value: c.ad || '' });
  const kod = el('input', { type: 'text', value: c.kod || yeniCariKodu() });
  const tur = secim(Object.entries(CARI_TUR_AD).map(([d, a]) => ({ d, a })), c.tur || 'musteri');
  const vkn = el('input', { type: 'text', inputmode: 'numeric', value: c.vkn || '', maxlength: 11 });
  const vd = el('input', { type: 'text', value: c.vergiDairesi || '' });
  const tel = el('input', { type: 'tel', value: c.tel || '' });
  const eposta = el('input', { type: 'email', value: c.eposta || '' });
  const adres = el('textarea', { rows: 2 }, c.adres || '');
  const il = el('input', { type: 'text', value: c.il || '' }), ilce = el('input', { type: 'text', value: c.ilce || '' }), postaKodu = el('input', { type: 'text', inputmode: 'numeric', maxlength: 5, value: c.postaKodu || '' });
  const acilisYon = secim([{ d: 'A', a: 'Bize borçlu (alacağımız)' }, { d: 'B', a: 'Biz borçluyuz (borcumuz)' }], (+c.acilis || 0) < 0 ? 'B' : 'A');
  const acilis = sayiKutu(Math.abs(+c.acilis || 0));
  const acilisTarih = el('input', { type: 'date', value: c.acilisTarih || bugun() });
  const not = el('textarea', { rows: 2 }, c.not || '');
  const vadeGun = el('input', { type: 'text', inputmode: 'numeric', class: 'sayi kisa', value: c.vadeGun != null ? String(c.vadeGun) : '', placeholder: 'Genel ayar' });
  const muhKod = el('input', { type: 'text', value: c.muhKod || '', placeholder: 'Örn. 120.01.005' });
  const riskLimit = sayiKutu(+c.riskLimit || 0);
  const fiyatListe = secim(fiyatListeleri().map(l => ({ d: l.id, a: l.ad + ' (' + oranYaz(l.oran) + ')' })), c.fiyatListe || '', 'Normal satış fiyatı');
  const maas = sayiKutu(c.maas);
  const brutMaas = sayiKutu(c.brutMaas);
  const gd = c.gvDevir || {};
  const iseGiris = el('input', { type: 'date', value: c.iseGiris || '' }), istenCikis = el('input', { type: 'date', value: c.istenCikis || '' });
  const devirTutar = sayiKutu(gd.tutar), devirAy = secim(AY_ADLARI.map((a, i) => ({ d: String(i + 1), a })), String(gd.ay || ''), '—');
  const maasAlan = el('div', null, el('div', { class: 'satir2' }, alan('Aylık brüt ücret (₺)', brutMaas, 'Bordro bu tutarla hesaplar (SGK, vergi, net)'),
    alan('Aylık net maaş (₺)', maas, 'Bordrosuz "+ Maaş / Prim" bu tutarla açılır')),
    el('div', { class: 'satir2' }, alan('Bu yıl önceki kümülatif GV matrahı (₺)', devirTutar, 'Yıl ortasında programa geçtiyseniz: son bordrodaki kümülatif matrah'),
      alan('…hangi aya kadar', devirAy, 'Program bu aydan sonraki bordrolarda ekler')),
    el('div', { class: 'satir2' }, alan('İşe giriş tarihi', iseGiris, 'Kıdem / ihbar ve SGK listesi için'), alan('İşten çıkış tarihi', istenCikis, 'Çalışıyorsa boş')));
  const maasGoster = () => { maasAlan.hidden = tur.value !== 'personel'; };
  tur.addEventListener('change', maasGoster); maasGoster();
  const arsiv = el('input', { type: 'checkbox', checked: !!c.arsiv });
  const dugmeler = [{ ad: 'Vazgeç' }, { ad: 'Kaydet', tur: 'ana', tik: async () => {
    const a = ad.value.trim();
    if (!a) throw new Error('Ad / unvan girin');
    if (DB.cariler.some(x => x._id !== c._id && kucuk(x.ad) === kucuk(a))) throw new Error('Bu adla bir cari zaten var');
    const v = vkn.value.replace(/\D/g, '');
    if (v && v.length !== 10 && v.length !== 11) throw new Error('Vergi no 10, TC kimlik no 11 hane olmalı');
    const ac = H.yuv(H.sayiCoz(acilis.value));
    if (muhKod.value.trim() && !/^[0-9][0-9.]{2,30}$/.test(muhKod.value.trim())) throw new Error('Muhasebe kodu yalnız rakam ve nokta olabilir (örn. 120.01.005)');
    c.muhKod = muhKod.value.trim() || undefined;
    c.riskLimit = H.yuv(H.sayiCoz(riskLimit.value)) || undefined;
    c.fiyatListe = fiyatListe.value || undefined;
    Object.assign(c, { ad: a, kod: kod.value.trim(), tur: tur.value, vkn: v, vergiDairesi: vd.value.trim(), tel: tel.value.trim(), eposta: eposta.value.trim(),
      adres: adres.value.trim(), il: il.value.trim(), ilce: ilce.value.trim(), postaKodu: postaKodu.value.trim(), acilis: acilisYon.value === 'B' ? -ac : ac, acilisTarih: acilisTarih.value, not: not.value.trim(), vadeGun: vadeGun.value.trim() === '' ? undefined : Math.max(0, parseInt(vadeGun.value, 10) || 0), arsiv: arsiv.checked, maas: tur.value === 'personel' ? H.yuv(H.sayiCoz(maas.value)) : undefined,
      brutMaas: tur.value === 'personel' && brutMaas.value.trim() ? H.yuv(H.sayiCoz(brutMaas.value)) : undefined,
      iseGiris: tur.value === 'personel' && iseGiris.value ? iseGiris.value : undefined, istenCikis: tur.value === 'personel' && istenCikis.value ? istenCikis.value : undefined,
      gvDevir: tur.value === 'personel' && H.sayiCoz(devirTutar.value) > 0 && devirAy.value ? { yil: +bugun().slice(0, 4), ay: +devirAy.value, tutar: H.yuv(H.sayiCoz(devirTutar.value)) } : undefined });
    await kayitYaz('cariler', c); bildir('Cari kaydedildi', 'iyi');
    if (kaynak._donus) { kaynak._donus(c); return; }   // belge / tahsilat formundan F4 ile açıldı: altındaki ekran değişmez
    if (yeni) git('cari/' + c._id); else ciz();
  } }];
  if (yeni && !kaynak._donus) kaydetVeYeni(dugmeler, () => cariForm({ tur: kaynak.tur }));
  if (!yeni) dugmeler.unshift(gecmisDugmesi('cariler', c, c.ad));
  const kullanilmis = !yeni && (DB.belgeler.some(b => b.cariId === c._id) || DB.hareketler.some(h => h.cariId === c._id));
  if (!yeni && !kullanilmis) dugmeler.unshift({ ad: 'Sil', tur: 'tehlike sol', tik: async () => { if (!(await onay(c.ad + ' silinsin mi?', 'Sil', true))) return false; await kayitYaz('cariler', c, true); git('cariler'); } });
  let gezin;
  if (!yeni) {
    const sira = DB.cariler.filter(x => !x.arsiv || x._id === c._id).sort((x, y) => x.ad.localeCompare(y.ad, 'tr'));
    const i = sira.findIndex(x => x._id === c._id);
    if (i >= 0) gezin = { onceki: i > 0 ? () => cariForm(sira[i - 1]) : null, sonraki: i < sira.length - 1 ? () => cariForm(sira[i + 1]) : null };
  }
  await pencere(yeni ? 'Yeni Cari' : 'Cari — ' + c.ad, el('div', { class: 'form' },
    kusak(1, 'Kimlik',
      el('div', { class: 'satir3' }, alan('Ad / Unvan', ad), alan('Kod', kod), alan('Tür', tur)),
      el('div', { class: 'satir2' }, alan('Vergi no / TC kimlik no', vkn), alan('Vergi dairesi', vd))),
    kusak(2, 'İletişim ve adres',
      el('div', { class: 'satir2' }, alan('Telefon', tel), alan('E-posta', eposta)),
      alan('Adres', adres),
      el('div', { class: 'satir3' }, alan('İl', il), alan('İlçe', ilce), alan('Posta kodu', postaKodu)),
      c.pk ? el('p', { class: 'aciklama' }, 'e-Fatura posta kutusu: ' + c.pk) : null),
    el('fieldset', null, el('legend', null, 'Açılış bakiyesi (programa başlarken)'),
      el('div', { class: 'satir3' }, alan('Yön', acilisYon), alan('Tutar (₺)', acilis), alan('Tarih', acilisTarih))),
    maasAlan,
    el('div', { class: 'satir2' }, alan('Vade (gün)', vadeGun, 'Bu carinin faturalarında vade; boşsa Ayarlar’daki genel vade'),
      alan('Muhasebe kodu (isteğe bağlı)', muhKod, 'Muhasebecinin planındaki tam kod; Luca aktarımında bu cari bu kodla gider')),
    el('div', { class: 'satir2' }, alan('Risk limiti (₺)', riskLimit, 'Bu carinin bize borcu limiti aşacak satışta uyarılır; 0 = limitsiz'),
      (() => { const o = c._id ? H.ortalamaOdeme(DB, c._id) : null; return alan('Ortalama ödeme süresi', el('div', { class: 'salt-bilgi' }, o ? o.gun + ' gün (' + o.adet + ' ödemeden)' : 'Henüz belgeye bağlı ödeme yok')); })()),
    fiyatListeleri().length || c.fiyatListe ? el('div', { class: 'satir2' }, alan('Fiyat listesi', fiyatListe, 'Satış faturasına ürün fiyatı bu listeden gelir'), el('span')) : null,
    alan('Not', not),
    kullanilmis ? el('label', { class: 'onay-kutu' }, arsiv, ' Pasif (listelerde gizle)') : null), dugmeler, { genis: true, gezin });
}

EKRANLAR.cari = {
  menu: 'cariler',
  ciz(k, id) {
    const c = bul('cariler', id);
    if (!c) { git('cariler'); return; }
    const dur = H.cariDurumlari(DB, bugun()).get(c._id);
    const bas = el('input', { type: 'date', value: '' }), bit = el('input', { type: 'date', value: '' });
    const kolonlar = [
      { ad: 'Tarih', al: r => r.tarih, tur: 'tarih' },
      { ad: 'İşlem', al: r => r.islem, mobil: 'mobil-kimlik' },
      { ad: 'Belge', al: r => r.no },
      { ad: 'Açıklama', al: r => r.aciklama, sinif: 'uzun', mobil: 'mobil-ayrinti' },
      { ad: 'Vade', al: r => r.vade || '', tur: 'tarih' },
      { ad: 'Borç', al: r => r.borc || '', tur: 'paraK', toplam: true },
      { ad: 'Alacak', al: r => r.alacak || '', tur: 'paraK', toplam: true },
      { ad: 'Bakiye', al: r => r.bakiye, ciz: r => bakiyeMetin(r.bakiye), sinif: 'sag' },
    ];
    const ozet = el('div', { class: 'kartlar kucuk calisma-kartlar' });
    const uyari = tarihAraligiUyarisi();
    const hizliTarih = hizliTarihAraligi(bas, bit, bugun());
    const sayi = el('span', { class: 'liste-sayi', role: 'status' });
    let satirlar = [];
    const excel = dugme('Excel', () => csvIndir('ekstre-' + c.ad, kolonlar, satirlar));
    const yazdir = dugme('Yazdır', () => print());
    const yenile = () => {
      const ters = !tarihAraligiGecerli(bas, bit, uyari);
      hizliTarih.guncelle();
      excel.disabled = yazdir.disabled = ters;
      const e = ters ? null : H.cariEkstre(DB, c._id, bas.value, bit.value);
      ozet.replaceChildren(ozetKart('Güncel bakiye', bakiyeMetin(dur.bakiye), dur.bakiye > 0 ? 'Cari bize borçlu' : dur.bakiye < 0 ? 'Biz cariye borçluyuz' : 'Bakiye yok', '', null, 'cuzdan'),
        ozetKart('Vadesi geçmiş', paraK(dur.gecikmisToplam) + ' ₺', 'Gecikmiş alacak ve borçlar', dur.gecikmisToplam ? 'uyari' : '', null, 'saat'),
        (() => { const o = H.ortalamaOdeme(DB, c._id); return ozetKart('Ortalama ödeme süresi', o ? o.gun + ' gün' : '—', o ? o.adet + ' ödemeden' : 'Belgeye bağlı ödeme yok', o && o.gun > 60 ? 'uyari' : '', null, 'takvim'); })(),
        (() => { const lim = H.kurus(c.riskLimit || 0); if (!lim) return null; const oran = Math.max(dur.bakiye, 0) / lim;
          return ozetKart('Risk limiti', paraK(lim) + ' ₺', '%' + Math.round(oran * 100) + ' dolu' + (oran >= 1 ? ' — aşıldı' : ''), oran >= 1 ? 'uyari' : '', null, 'cuzdan',
            payCubugu(oran, oran >= 1 ? 'var(--kirmizi, #d33)' : oran >= 0.8 ? '#e8a317' : 'var(--ana)')); })(),
        e && bas.value ? ozetKart('Dönem başı', bakiyeMetin(e.devir), tarihG(bas.value), '', null, 'takvim') : null);
      satirlar = e?.satirlar || [];
      t.firstChild._yenile(satirlar);
    };
    const suzgec = listeSuzgeci('cari/' + c._id, [['Başlangıç', bas], ['Bitiş', bit]], yenile);
    suzgec.prepend(hizliTarih.gorunum);
    const t = tablo({ kolonlar, satirlar, bos: 'Bu dönemde hareket yok.', gorunenDegisti: s => {
      const etiket = s.length + ' satır';
      if (sayi.textContent !== etiket) sayi.textContent = etiket;
    }, satirTik: r => {
      if (!r.kaynak) { cariForm(c); return; }
      const kayit = bul(r.kaynak.tablo, r.kaynak.id);
      if (kayit) (r.kaynak.tablo === 'belgeler' ? belgeForm : hareketForm)(kayit);
    } });
    t.classList.add('calisma-liste');
    const personel = c.tur === 'personel', musteri = ['musteri', 'ikisi'].includes(c.tur), tedarikci = ['tedarikci', 'ikisi', 'mustahsil'].includes(c.tur);
    const yazabilir = !izleyiciMi();
    const ana = yazabilir && ekranIzinli('kasa') ? musteri ? dugme('+ Tahsilat', () => hareketForm({ tur: 'tahsilat', cariId: c._id }), 'ana')
      : tedarikci || personel ? dugme('+ Ödeme', () => hareketForm({ tur: 'odeme', cariId: c._id }), 'ana') : null : null;
    const islemler = [
      dugme(yazabilir ? 'Düzenle' : 'Cari bilgileri', () => cariForm(c)),
      ...(yazabilir ? [
      musteri ? dugme('+ Satış', () => belgeForm(Object.assign(yeniBelge('satis'), { cariId: c._id }))) : null,
      tedarikci ? (c.tur === 'mustahsil' ? dugme('+ Müstahsil Makbuzu', () => belgeForm(Object.assign(yeniBelge('mustahsil'), { cariId: c._id })))
        : dugme('+ Alış', () => belgeForm(Object.assign(yeniBelge('alis'), { cariId: c._id })))) : null,
      personel ? dugme('+ Maaş / Prim', () => belgeForm(Object.assign(yeniBelge('gider'), { altTur: 'maas', cariId: c._id, kategori: 'Personel Maaş', satirlar: [{ aciklama: 'Maaş — ' + AY_ADLARI[new Date().getMonth()], miktar: 1, birim: 'Ay', fiyat: +c.maas || 0, kdv: 0 }] }))) : null,
      musteri && tedarikci && ekranIzinli('kasa') ? dugme('+ Ödeme', () => hareketForm({ tur: 'odeme', cariId: c._id })) : null,
      dur.bakiye > 0 ? dugme('Hatırlat', () => cariHatirlat(c)) : null,
      ] : [])
    ];
    k.append(calismaBaslik(c.ad, { simge: 'kisiler', geri: el('a', { href: '#cariler', class: 'calisma-geri' }, '← Cariler'),
      alt: [c.kod, CARI_TUR_AD[c.tur], c.arsiv && 'Pasif', c.vkn && 'VKN/TC ' + c.vkn, c.vergiDairesi, c.tel, c.eposta].filter(Boolean).join(' · '), ana, islemler }),
    ozet, suzgec, uyari, el('div', { class: 'liste-ust bolum-ust' }, el('h2', null, 'Hesap ekstresi'), sayi, excel, yazdir), t);
    const waNo = telefonWa(c.tel);
    const hizliIletisim = el('div', { class: 'cari-hizli' },
      c.tel ? el('a', { class: 'dugme', href: 'tel:' + String(c.tel).replace(/[^\d+]/g, '') }, '📞 Ara') : null,
      waNo ? el('a', { class: 'dugme', href: 'https://wa.me/' + waNo, target: '_blank', rel: 'noopener' }, '💬 WhatsApp') : null,
      dugme('📄 Ekstre gönder', () => dosyaWhatsApp({ baslik: 'Ekstre — ' + c.ad, cari: c, mesaj: 'Sayın ' + c.ad + ', ' + tarihG(bugun()) + ' itibarıyla hesap ekstreniz ektedir.' + (DB.ayar.firmaAdi ? '\n' + DB.ayar.firmaAdi : ''),
        pdf: async () => ({ ad: ('Ekstre-' + c.ad).replace(/[^\wçğıöşüÇĞİÖŞÜ-]+/g, '-') + '.pdf', tur: 'application/pdf', icerik: await htmlPdf(cariEkstreHtml(c, '', bugun())) }) })));
    k.querySelector('.calisma-baslik').after(hizliIletisim);
    yenile();
  }
};

function yeniCariKodu() {
  const enb = DB.cariler.reduce((m, c) => { const r = /^C(\d+)$/.exec(c.kod || ''); return r ? Math.max(m, +r[1]) : m; }, 0);
  return 'C' + String(enb + 1).padStart(4, '0');
}

const URUN_TUR_AD = { urun: 'Ürün', hizmet: 'Hizmet' };
const BIRIMLER = ['Adet', 'Kg', 'Ton', 'Lt', 'Metre', 'M²', 'M³', 'Paket', 'Koli', 'Saat', 'Gün', 'Ay', 'Hizmet'];
EKRANLAR.urunler = {
  ciz(k) {
    const stokD = H.stokDurumu(DB);
    const ara = el('input', { type: 'search', placeholder: 'Ad, kod veya barkod' });
    const turSec = secim(Object.entries(URUN_TUR_AD).map(([d, a]) => ({ d, a })), '', 'Tüm türler');
    const turFiltre = hizliSecenekler('Ürün ve hizmet türü', [['', 'Tümü'], ['urun', 'Ürünler'], ['hizmet', 'Hizmetler']], turSec);
    const durum = secim([{ d: 'tumu', a: 'Tüm kayıtlar' }, { d: 'pasif', a: 'Pasif kayıtlar' }], '', 'Aktif kayıtlar');
    const stok = secim([{ d: 'takip', a: 'Stok takipli' }, { d: 'kritik', a: 'Kritik stok' }, { d: 'bos', a: 'Stok yok' }, { d: 'eksi', a: 'Negatif stok' }], '', 'Tüm stok seviyeleri');
    const miktar = u => stokD.get(u._id)?.toplam || 0;
    const kritik = u => H.stokTakipli(u) && kritikStokta(u, miktar(u));
    const stokIzinli = ekranIzinli('stok');
    const stokHucre = u => {
      if (!H.stokTakipli(u)) return '—';
      const sayi = miktar(u), sinif = sayi < 0 ? 'eksi' : '';
      const deger = stokIzinli ? el('a', { class: 'calisma-liste-baglanti urun-stok-baglanti ' + sinif,
        href: '#stokurun/' + encodeURIComponent(u._id) + '//urunler',
        'aria-label': u.ad + ' stok hareketleri, mevcut ' + mikYaz(sayi) + ' ' + (u.birim || ''),
      }, mikYaz(sayi), el('span', { 'aria-hidden': 'true' }, ' ↗')) : el('span', { class: sinif }, mikYaz(sayi));
      return el('span', { class: 'no-hucre' }, deger, kritik(u) ? el('span', { class: 'rozet sari' }, 'Kritik') : null);
    };
    const ozet = el('div', { class: 'kartlar kucuk calisma-kartlar' }), sayi = el('span', { class: 'liste-sayi', role: 'status' });
    const kolonlar = [
      { ad: 'Kod', al: r => r.kod || '' },
      { ad: 'Ad', al: r => r.ad, sinif: 'uzun', mobil: 'mobil-kimlik',
        ciz: r => el('span', { class: 'no-hucre' }, r.ad, r.arsiv ? el('span', { class: 'rozet gri' }, 'Pasif') : null) },
      { ad: 'Tür', al: r => URUN_TUR_AD[r.tur || 'urun'] || '' },
      { ad: 'Birim', al: r => r.birim || '' },
      { ad: 'Alış fiyatı', al: r => r.alisFiyat ?? '', tur: 'para' },
      { ad: 'Satış fiyatı', al: r => r.satisFiyat ?? '', tur: 'para' },
      { ad: 'KDV %', al: r => r.kdv, sinif: 'sag', mobil: 'mobil-ayrinti' },
      { ad: 'Stok', al: r => H.stokTakipli(r) ? miktar(r) : '', ciz: stokHucre, sinif: 'sag' },
    ];
    const excelKolon = kolonlar.concat(fiyatListeleri().map(l => ({ ad: l.ad + ' fiyatı', al: r => H.listeFiyat(DB.ayar, r, { fiyatListe: l.id }).fiyat, tur: 'para' })), [{ ad: 'Barkod', al: r => r.barkod || '' }, { ad: 'Kayıt durumu', al: r => r.arsiv ? 'Pasif' : 'Aktif' }]);
    const satirlar = () => {
      const a = kucuk(ara.value.trim());
      return DB.urunler.filter(u => (durum.value === 'tumu' || !!u.arsiv === (durum.value === 'pasif')) && (!turSec.value || (u.tur || 'urun') === turSec.value) &&
        (!stok.value || H.stokTakipli(u) && (stok.value === 'takip' ||
          (stok.value === 'kritik' ? kritik(u) : stok.value === 'bos' ? miktar(u) === 0 : miktar(u) < 0))) &&
        (!a || kucuk([u.ad, u.kod, u.barkod].join(' ')).includes(a))).sort((x, y) => x.ad.localeCompare(y.ad, 'tr'));
    };
    const yeni = izleyiciMi() ? null : dugme('+ Yeni kayıt', () => urunForm(turSec.value ? { tur: turSec.value } : {}), 'ana');
    const esle = () => {
      stok.disabled = turSec.value === 'hizmet';
      if (stok.disabled) stok.value = '';
      if (yeni) yeni.textContent = turSec.value ? '+ Yeni ' + kucuk(URUN_TUR_AD[turSec.value]) : '+ Yeni kayıt';
      turFiltre.guncelle();
    };
    turSec.addEventListener('change', esle);
    const suzgec = listeSuzgeci('urunler', [['Tür', turSec, turFiltre.gorunum], ['Ara', ara], ['Kayıt durumu', durum], ['Stok', stok]],
      () => { esle(); t.firstChild._yenile(satirlar()); });
    esle();
    const t = tablo({ kolonlar, satirlar: satirlar(), satirTik: urunForm, bos: 'Bu filtrelere uyan ürün veya hizmet yok.',
      satirSinif: r => kritik(r) || miktar(r) < 0 ? 'gecikti' : '', gorunenDegisti: s => {
        const hizmet = s.filter(r => r.tur === 'hizmet').length, k = s.filter(kritik).length, etiket = s.length + ' kayıt';
        if (sayi.textContent !== etiket) sayi.textContent = etiket;
        ozet.replaceChildren(ozetKart('Ürün', String(s.length - hizmet), '', '', hizmet < s.length && !turSec.value ? () => turFiltre.sec('urun') : null, 'kutu'),
          ozetKart('Hizmet', String(hizmet), '', '', hizmet && !turSec.value ? () => turFiltre.sec('hizmet') : null, 'belge'),
          ozetKart('Kritik stok', String(k), '', k ? 'uyari' : '', k && stok.value !== 'kritik' ? () => { stok.value = 'kritik'; stok.dispatchEvent(new Event('change')); stok.focus(); } : null, 'saat'));
      } });
    t.classList.add('calisma-liste');
    k.append(calismaBaslik('Ürün / Hizmet', { simge: 'kutu', alt: 'Ürün, hizmet, fiyat ve stok kayıtları', ana: yeni,
      islemler: [!izleyiciMi() ? dugme('Excel’den aktar', () => excelAktar('urun')) : null,
        stokIzinli ? el('a', { class: 'dugme', href: '#stok' }, 'Stok & Depo') : null] }),
      ozet, suzgec, el('div', { class: 'liste-ust bolum-ust' }, el('h2', null, 'Ürün ve hizmet listesi'), sayi,
        dugme('Excel', () => csvIndir('urun-hizmet', excelKolon, satirlar()))),
      el('p', { class: 'liste-not' }, 'Fiyatlar KDV hariçtir.'), t);
  }
};
function yeniUrunKodu() {
  const enb = DB.urunler.reduce((m, u) => { const r = /^U(\d+)$/.exec(u.kod || ''); return r ? Math.max(m, +r[1]) : m; }, 0);
  return 'U' + String(enb + 1).padStart(4, '0');
}
async function urunForm(kaynak) {
  const yeni = !kaynak._id;
  const u = JSON.parse(JSON.stringify(kaynak));
  const ad = el('input', { type: 'text', value: u.ad || '' });
  const kod = el('input', { type: 'text', value: u.kod || yeniUrunKodu() });
  const tur = secim(Object.entries(URUN_TUR_AD).map(([d, a]) => ({ d, a })), u.tur || 'urun');
  const birimId = 'bl' + yeniId();
  const birim = el('input', { type: 'text', list: birimId, value: u.birim || 'Adet' });
  const birimListe = el('datalist', { id: birimId }, BIRIMLER.map(x => el('option', { value: x })));
  const alis = sayiKutu(u.alisFiyat), satisF = sayiKutu(u.satisFiyat);
  const listeFiyatlari = fiyatListeleri().map(l => {
    const k = sayiKutu((u.fiyatlar || {})[l.id]);
    const ipucu = () => { k.placeholder = para(H.yuv(H.sayiCoz(satisF.value) * (1 + (+l.oran || 0) / 100))); };
    satisF.addEventListener('input', ipucu); ipucu();
    return { l, k };
  });
  const kdv = secim(KDV_ORANLARI.map(o => ({ d: String(o), a: '%' + o })), String(u.kdv != null ? u.kdv : 20));
  const barkod = el('input', { type: 'text', value: u.barkod || '', inputmode: 'numeric' });
  const stokTakip = el('input', { type: 'checkbox', checked: u.stokTakip !== false });
  const kritik = miktarKutu(u.kritikStok, { class: 'sayi' });
  const acilisStok = miktarKutu('', { class: 'sayi', placeholder: '0' });
  const partiTakip = el('input', { type: 'checkbox', checked: !!u.partiTakip });
  const stokAyrinti = el('div', { class: 'form' }, el('label', { class: 'onay-kutu' }, partiTakip, ' Parti / lot takibi'),
    el('div', { class: 'satir2' }, alan('Kritik stok (uyarı seviyesi)', kritik),
      yeni ? alan('Açılış stoğu (şu an elde olan)', acilisStok, 'Varsayılan depoya, alış fiyatıyla girer') : null));
  const stokAlan = el('fieldset', null, el('legend', null, 'Stok'), el('label', { class: 'onay-kutu' }, stokTakip, ' Stok takibi yap (faturalarla düşer / artar)'),
    stokAyrinti);
  const stokGoster = () => { stokAlan.hidden = tur.value === 'hizmet'; stokAyrinti.hidden = !stokTakip.checked; };
  tur.addEventListener('change', stokGoster); stokTakip.addEventListener('change', stokGoster); stokGoster();
  const arsiv = el('input', { type: 'checkbox', checked: !!u.arsiv });
  const dugmeler = [{ ad: 'Vazgeç' }, { ad: 'Kaydet', tur: 'ana', tik: async () => {
    const a = ad.value.trim();
    if (!a) throw new Error('Ad girin');
    if (DB.urunler.some(x => x._id !== u._id && kucuk(x.ad) === kucuk(a))) throw new Error('Bu adla bir ürün / hizmet zaten var');
    const kodV = kod.value.trim(), barkodV = barkod.value.trim();
    const baska = x => x._id !== u._id;
    if (kodV && kucuk(kodV) !== kucuk(kaynak.kod || '') && DB.urunler.some(x => baska(x) && kucuk(x.kod || '') === kucuk(kodV)))
      throw new Error('Bu kod başka bir ürün / hizmette kullanılıyor');
    if (barkodV && barkodV !== (kaynak.barkod || '') && DB.urunler.some(x => baska(x) && x.barkod === barkodV))
      throw new Error('Bu barkod başka bir ürün / hizmette kullanılıyor');
    const ac = H.mik(H.sayiCoz(acilisStok.value)), stoklu = tur.value !== 'hizmet' && stokTakip.checked && !arsiv.checked;
    if (yeni && stoklu && acilisStok.value.trim() && ac <= 0 && H.sayiCoz(acilisStok.value) !== 0)
      throw new Error('Açılış stoğu pozitif bir miktar olmalı');
    if (yeni && stoklu && ac > 0) await depoHazirla();
    Object.assign(u, { ad: a, kod: kodV, tur: tur.value, birim: birim.value.trim() || 'Adet', alisFiyat: H.yuv(H.sayiCoz(alis.value)),
      satisFiyat: H.yuv(H.sayiCoz(satisF.value)), kdv: +kdv.value, barkod: barkodV, arsiv: arsiv.checked, stokTakip: stokTakip.checked,
      partiTakip: partiTakip.checked, kritikStok: kritik.value.trim() === '' ? '' : H.sayiCoz(kritik.value) });
    if (listeFiyatlari.length) {
      const f = Object.assign({}, u.fiyatlar);
      for (const { l, k } of listeFiyatlari) { const v = H.yuv(H.sayiCoz(k.value)); if (v > 0) f[l.id] = v; else delete f[l.id]; }
      if (Object.keys(f).length) u.fiyatlar = f; else delete u.fiyatlar;
    }
    await kayitYaz('urunler', u);
    if (yeni && stoklu && ac > 0) {
      await kayitYaz('stokHareketleri', { _id: u._id + 'acilis', tur: 'giris', tarih: bugun(), urunId: u._id, depoId: H.varsayilanDepo(DB),
        miktar: ac, birimMaliyet: u.alisFiyat || null, aciklama: 'Açılış stoğu', acilis: true });
    }
    bildir('Kaydedildi', 'iyi'); ciz();
  } }];
  if (yeni) kaydetVeYeni(dugmeler, () => urunForm({ tur: kaynak.tur }));
  if (!yeni && !DB.belgeler.concat(DB.teklifler).some(b => (b.satirlar || []).some(s => s.urunId === u._id)) && !DB.stokHareketleri.some(h => h.urunId === u._id))
    dugmeler.unshift({ ad: 'Sil', tur: 'tehlike sol', tik: async () => { if (!(await onay(u.ad + ' silinsin mi?', 'Sil', true))) return false; await kayitYaz('urunler', u, true); ciz(); } });
  const form = el('div', { class: 'form' },
    kusak(1, 'Tanım',
      el('div', { class: 'satir3' }, alan('Ad', ad), alan('Kod', kod), alan('Tür', tur)),
      el('div', { class: 'satir3' }, alan('Birim', el('span', null, birim, birimListe)), alan('KDV oranı', kdv), alan('Barkod', el('span', { class: 'barkod-satir' }, barkod, barkodDugmesi(barkod))))),
    kusak(3, 'Fiyat', el('div', { class: 'satir2' }, alan('Alış fiyatı (KDV hariç ₺)', alis), alan('Satış fiyatı (KDV hariç ₺)', satisF)),
      listeFiyatlari.length ? el('div', { class: 'satir3' }, listeFiyatlari.map(({ l, k }) => alan(l.ad + ' fiyatı', k, 'Boşsa ' + oranYaz(l.oran)))) : null),
    stokAlan,
    yeni ? null : el('label', { class: 'onay-kutu' }, arsiv, ' Pasif (seçim listelerinde gizle)'));
  if (izleyiciMi()) for (const e of form.querySelectorAll('input, select, button')) e.disabled = true;
  await pencere(yeni ? 'Yeni Ürün / Hizmet' : u.ad, form, izleyiciMi() ? [{ ad: 'Kapat' }] : dugmeler);
}

function telefonWa(tel) {
  let d = String(tel || '').replace(/\D/g, '');
  if (d.startsWith('0')) d = d.slice(1);
  if (d.length === 10) d = '90' + d;
  return d.length >= 11 ? d : '';
}
async function cariHatirlat(c) {
  const dur = H.cariDurumlari(DB, bugun()).get(c._id);
  const firma = DB.ayar.firmaAdi || '';
  const metin = el('textarea', { rows: 6 }, 'Sayın ' + c.ad + ',\n' + tarihG(bugun()) + ' itibarıyla ' + (firma ? firma + ' nezdindeki ' : '') + 'hesabınızda ' + paraK(dur.bakiye) + ' TL borç bakiyesi bulunmaktadır'
    + (dur.gecikmis > 0 ? ' (vadesi geçmiş: ' + paraK(dur.gecikmis) + ' TL)' : '') + '.\nÖdemeniz için şimdiden teşekkür ederiz.' + (DB.ayar.tel ? '\n' + firma + ' · ' + DB.ayar.tel : ''));
  const wa = telefonWa(c.tel);
  await pencere('Borç Hatırlatma — ' + c.ad, el('div', { class: 'form' }, el('p', { class: 'aciklama' }, 'Mesajı düzenleyip WhatsApp ya da e-postayla gönderin. Gönderim sizin telefonunuzdan / e-posta hesabınızdan yapılır.'),
    alan('Mesaj', metin), !wa ? el('p', { class: 'uyari-kutu' }, 'Carinin telefonu kayıtlı değil — WhatsApp için cari kartına telefon ekleyin.') : null),
  [{ ad: 'Kopyala', tik: async () => { try { await navigator.clipboard.writeText(metin.value); } catch (e) { metin.select(); document.execCommand('copy'); } bildir('Mesaj kopyalandı', 'iyi'); return false; } },
    c.eposta ? { ad: '✉ Programdan gönder', tik: () => { epostaPencere({ kime: c.eposta, konu: 'Hesap bakiyesi hatırlatma — ' + (DB.ayar.firmaAdi || ''), govde: metin.value }); return false; } } : null,
    c.eposta ? { ad: '✉ E-posta programı', tik: () => { location.href = 'mailto:' + encodeURIComponent(c.eposta) + '?subject=' + encodeURIComponent('Hesap bakiyesi hatırlatma') + '&body=' + encodeURIComponent(metin.value); return false; } } : null,
    wa ? { ad: '💬 WhatsApp', tur: 'ana', tik: () => { window.open('https://wa.me/' + wa + '?text=' + encodeURIComponent(metin.value), '_blank', 'noopener'); return false; } } : null,
  ].filter(Boolean));
}
