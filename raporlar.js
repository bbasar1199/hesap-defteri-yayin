'use strict';

const RAPORLAR = [
  { ad: 'gelirgider', baslik: 'Satış · Alış · Gider', aciklama: 'Satışlar, alışlar, giderler ve diğer gelirler — kategori ve aya göre, KDV hariç' },
  { ad: 'nakit', baslik: 'Nakit Akışı', aciklama: 'Gerçekleşen + vadesi gelecek tahsilat/ödemeler' },
  { ad: 'kdv', baslik: 'KDV Özeti', aciklama: 'Hesaplanan − indirilecek KDV, aylık' },
  { ad: 'yaslandirma', baslik: 'Alacak / Borç Yaşlandırma', aciklama: 'Açık tutarların vadeye göre dağılımı' },
];

const RAPOR_GRUP = [
  ['Satış, gider ve nakit', ['gelirgider', 'analiz', 'nakit', 'yaslandirma', 'butce', 'etiket']],
  ['Vergi ve muhasebeci', ['kdv', 'muhasebe', 'babs', 'defterbeyan']]];
const RAPOR_IKON = { gelirgider: 'gelirgider', analiz: 'grafik', nakit: 'cuzdan', yaslandirma: 'saat', butce: 'takvim', etiket: 'depo', kdv: 'belge', muhasebe: 'kisiler', babs: 'cek', defterbeyan: 'kutu' };
const turkceAramaMetni = metin => kucuk(metin).normalize('NFD').replace(/\p{M}/gu, '').replace(/ı/g, 'i');
EKRANLAR.raporlar = {
  ciz(k, ad) {
    const r = RAPORLAR.find(x => x.ad === ad);
    if (!r) {
      const gruplu = new Set(RAPOR_GRUP.flatMap(g => g[1]));
      const gruplar = RAPOR_GRUP.map(([baslik, adlar]) => [baslik, adlar.map(a => RAPORLAR.find(x => x.ad === a)).filter(Boolean)])
        .concat([['Diğer', RAPORLAR.filter(x => !gruplu.has(x.ad))]]).filter(g => g[1].length);
      const ara = el('input', { type: 'search', placeholder: 'Örn. nakit, KDV, bütçe' });
      const bos = el('p', { class: 'bolum', role: 'status', hidden: true }, 'Aramaya uyan rapor yok.');
      const bolumler = gruplar.map(([baslik, liste]) => {
        const kartlar = liste.map(x => el('a', { href: '#raporlar/' + x.ad, class: 'rapor-kart' },
          el('span', { class: 'rapor-ikon' }, ikon(RAPOR_IKON[x.ad] || 'grafik', 22)),
          el('b', null, x.baslik), el('span', { class: 'rapor-aciklama' }, x.aciklama),
          el('span', { class: 'rapor-ok', 'aria-hidden': 'true' }, '↗')));
        return { bolum: el('section', { class: 'rapor-bolum' }, el('h2', { class: 'rapor-grup' }, baslik),
          el('div', { class: 'rapor-kartlar' }, kartlar)), kartlar };
      });
      const filtrele = () => {
        const kelimeler = turkceAramaMetni(ara.value.trim()).split(/\s+/);
        for (const { bolum, kartlar } of bolumler) {
          for (const kart of kartlar) kart.hidden = !kelimeler.every(kelime => turkceAramaMetni(kart.textContent).includes(kelime));
          bolum.hidden = kartlar.every(kart => kart.hidden);
        }
        bos.hidden = bolumler.some(({ bolum }) => !bolum.hidden);
      };
      const arama = listeSuzgeci('raporlar', [['Rapor ara', ara]], filtrele);
      arama.classList.add('rapor-ara');
      k.append(calismaBaslik('Raporlar', { simge: 'grafik', alt: 'Finans, nakit akışı ve muhasebe raporları' }),
        arama, bos, ...bolumler.map(({ bolum }) => bolum));
      filtrele();
      return;
    }
    const gecis = secim(RAPORLAR.map(x => ({ d: x.ad, a: x.baslik })), r.ad);
    gecis.setAttribute('aria-label', 'Başka rapora geç'); gecis.addEventListener('change', () => git('raporlar/' + gecis.value));
    k.append(calismaBaslik(r.baslik, { simge: RAPOR_IKON[r.ad] || 'grafik', alt: r.aciklama,
      geri: el('a', { href: '#raporlar', class: 'calisma-geri' }, '← Raporlar') }),
    el('div', { class: 'suzgec liste-suzgec rapor-gecis' }, alan('Rapor seç', gecis), dugme('Yazdır', () => print())));
    const kap = el('div', { class: 'rapor-icerik' });
    k.append(kap);
    RAPOR_CIZ[r.ad](kap);
  }
};

function yilSecici(yenile) {
  const yillar = new Set([bugun().slice(0, 4)]);
  for (const b of DB.belgeler) if (b.tarih) yillar.add(b.tarih.slice(0, 4));
  const s = secim([...yillar].sort().reverse().map(y => ({ d: y, a: y })), bugun().slice(0, 4));
  s.addEventListener('change', yenile);
  return s;
}

const RAPOR_CIZ = {
  gelirgider(k) {
    const kap = el('div'), grafikYeri = el('div');
    const ozet = el('div', { class: 'kartlar kucuk calisma-kartlar rapor-kart-ozeti' });
    const yil = yilSecici(() => yilYenile());
    const aylar = Array.from({ length: 12 }, (_, i) => i);
    const gorunum = secim([{ d: 'yil', a: 'Yıl toplamı' }, { d: 'aylar', a: 'Tüm aylar' }]
      .concat(aylar.map(i => ({ d: String(i), a: AY_ADLARI[i] }))), matchMedia('(max-width: 860px)').matches ? 'yil' : 'aylar');
    let r, grafik;
    const ayAnahtari = i => yil.value + '-' + String(i + 1).padStart(2, '0');
    function yilYenile() {
      r = H.gelirGider(DB, yil.value);
      const t = r.toplam;
      const secili = ['yil', 'aylar'].includes(gorunum.value) ? new Date().getMonth() : +gorunum.value;
      grafik = aylikKarsilastirmaGrafik(aylar.map(i => ({
        ay: ayAnahtari(i), gelir: t.satis[i] + t.digerGelir[i], gider: t.alis[i] + t.giderler[i],
      })), { ay: ayAnahtari(secili) }, { altBaslik: yil.value + ' · KDV hariç · Ay seçerek tabloyu süzün',
        ayTik: ay => { gorunum.value = String(+ay.slice(5) - 1); yenile(); } });
      grafikYeri.replaceChildren(grafik.bolum);
      yenile();
    }
    gorunum.addEventListener('change', () => yenile());
    const yenile = () => {
      const tekAy = gorunum.value !== 'yil' && gorunum.value !== 'aylar';
      const seciliAy = +gorunum.value;
      if (tekAy) grafik.ayGoster(ayAnahtari(seciliAy));
      const satir = (ad, dizi, sinif) => ({ ad, dizi, sinif, toplam: dizi.reduce((t, x) => t + x, 0) });
      const satirlar = [], T = r.toplam, top = d => tekAy ? d[seciliAy] : d.reduce((a, b) => a + b, 0);
      const bolum = (baslik, grup, toplamAd, toplamDizi) => {
        satirlar.push({ ad: baslik, baslik: true });
        const k2 = Object.entries(grup).sort((a, b) => a[0].localeCompare(b[0], 'tr'));
        if (!k2.length) satirlar.push({ ad: 'Kayıt yok', bos: true, dizi: Array(12).fill(0), toplam: 0 });
        for (const [kat, d] of k2) satirlar.push(satir(kat, d));
        satirlar.push(satir(toplamAd, toplamDizi, 'ara'));
      };
      bolum('SATIŞLAR', r.satis, 'Toplam satış', T.satis);
      if (Object.keys(r.digerGelir).length) bolum('DİĞER GELİRLER', r.digerGelir, 'Toplam diğer gelir', T.digerGelir);
      bolum('ALIŞLAR', r.alis, 'Toplam alış', T.alis);
      satirlar.push(satir('Satış − alış farkı', T.satis.map((x, i) => x - T.alis[i]), 'ara'));
      bolum('GİDERLER', r.giderler, 'Toplam gider', T.giderler);
      satirlar.push(satir('NET (satış + diğer gelir − alış − gider)', T.satis.map((x, i) => x + T.digerGelir[i] - T.alis[i] - T.giderler[i]), 'net'));
      const kolonlar = [{ ad: 'Kalem', al: s => s.ad, sinif: 'uzun' }]
        .concat(gorunum.value === 'aylar' ? aylar.map(i => ({ ad: AY_ADLARI[i].slice(0, 3), al: s => s.baslik ? '' : s.dizi[i] || '', tur: 'paraK' })) : [])
        .concat([{ ad: tekAy ? AY_ADLARI[seciliAy] : 'Yıl toplamı', al: s => s.baslik ? '' : tekAy ? s.dizi[seciliAy] : s.toplam, tur: 'paraK' }]);
      const baslik = tekAy ? AY_ADLARI[seciliAy] + ' ' + yil.value : yil.value + ' yılı';
      const t = tablo({ kolonlar, satirlar, siralama: false, araclar: true, satirSinif: s => s.baslik ? 'grup' : s.bos ? 'soluk' : s.sinif || '' });
      t.classList.add('rapor-tablo');
      const net = top(T.satis) + top(T.digerGelir) - top(T.alis) - top(T.giderler);
      ozet.replaceChildren(
        ozetKart('Satış', paraK(top(T.satis)) + ' ₺', top(T.digerGelir) ? '+ diğer gelir ' + paraK(top(T.digerGelir)) + ' ₺' : '', '', null, 'satis'),
        ozetKart('Alış', paraK(top(T.alis)) + ' ₺', '', '', null, 'sepet'),
        ozetKart('Gider', paraK(top(T.giderler)) + ' ₺', '', '', null, 'gelirgider'),
        ozetKart('Net', paraK(net) + ' ₺', baslik, net < 0 ? 'eksi' : '', null, 'grafik'));
      kap.replaceChildren(
        el('p', { class: 'aciklama' }, 'Tutarlar KDV hariçtir. Satış − alış farkı stok değişimini hesaba katmaz; satılan malın maliyetine göre kâr için Stok & Depo → Ürün Kârlılığı\'na bakın.'),
        el('div', { class: 'bolum-ust liste-ust' }, el('h2', null, baslik),
          dugme('Excel', () => csvIndir('gelir-gider-' + yil.value + (tekAy ? '-' + String(seciliAy + 1).padStart(2, '0') : ''), kolonlar, satirlar))), t);
    };
    k.append(el('div', { class: 'suzgec liste-suzgec rapor-donem' }, alan('Yıl', yil), alan('Görünüm', gorunum)), ozet, grafikYeri, kap);
    yilYenile();
  },

  nakit(k) {
    const g = bugun();
    const gecikme = el('input', { type: 'number', min: 0, max: 365, step: 5, value: 0, class: 'sayi kisa', 'data-kirletmez': '1' });
    const erteleme = el('input', { type: 'number', min: 0, max: 365, step: 5, value: 0, class: 'sayi kisa', 'data-kirletmez': '1' });
    const kap = el('div');
    const kolonlar = [
      { ad: 'Ay', al: s => s.ay, ciz: s => ayAdi(s.ay) + (s.ay === g.slice(0, 7) ? ' (bu ay)' : '') },
      { ad: 'Giriş', al: s => s.giris || '', tur: 'paraK', toplam: true },
      { ad: 'Çıkış', al: s => s.cikis || '', tur: 'paraK', toplam: true },
      { ad: 'Beklenen giriş', al: s => s.planGiris || '', tur: 'paraK', toplam: true },
      { ad: 'Beklenen çıkış', al: s => s.planCikis || '', tur: 'paraK', toplam: true },
      { ad: 'Net', al: s => s.net, tur: 'paraK' },
      { ad: 'Ay sonu kasa+banka', al: s => s.bakiye, tur: 'paraK' },
    ];
    const yenile = () => {
      const sn = { tahsilatGecikme: Math.max(0, +gecikme.value || 0), odemeErteleme: Math.max(0, +erteleme.value || 0) };
      const senaryoVar = sn.tahsilatGecikme || sn.odemeErteleme;
      const r = H.nakitAkisi(DB, g, 3, 6, sn);
      const grafik = aylikKarsilastirmaGrafik(r.map(s => ({ ...s, gelir: s.giris + s.planGiris, gider: s.cikis + s.planCikis })),
        { ay: g.slice(0, 7) }, {
          baslik: 'Aylık nakit hareketleri' + (senaryoVar ? ' — senaryo' : ''), altBaslik: 'Taralı kısımlar beklenen giriş ve çıkışları gösterir.',
          ilkEtiket: 'Toplam giriş', ikinciEtiket: 'Toplam çıkış',
          ekBilgi: s => [
            el('span', null, 'Beklenen giriş ', el('b', null, paraK(s.planGiris) + ' ₺')),
            el('span', null, 'Beklenen çıkış ', el('b', null, paraK(s.planCikis) + ' ₺')),
            el('span', null, 'Ay sonu bakiyesi ', el('b', null, paraK(s.bakiye) + ' ₺')),
          ],
        });
      const eksi = r.find(s => s.bakiye < 0 && s.ay >= g.slice(0, 7));
      const enDusuk = r.filter(s => s.ay >= g.slice(0, 7)).reduce((m, s) => Math.min(m, s.bakiye), Infinity);
      kap.replaceChildren(
        eksi ? el('p', { class: 'uyari-kutu' }, '⚠ ' + ayAdi(eksi.ay) + ' sonunda kasa + banka tahmini ' + paraK(eksi.bakiye) + ' ₺ — eksiye düşüyor. Tahsilatları öne almayı ya da ödemeleri ertelemeyi düşünün.')
          : senaryoVar ? el('p', { class: 'aciklama' }, '✓ Bu senaryoda kasa + banka eksiye düşmüyor (en düşük ay sonu ' + paraK(enDusuk) + ' ₺).') : null,
        nakitGunlukBolum(H.nakitGunluk(DB, g, 30, sn), g),
        grafik.bolum,
        el('p', { class: 'aciklama' }, 'Vadesi geçmiş ama henüz tahsil edilmemiş/ödenmemiş tutarlar bu aya yazılır.'),
        el('div', { class: 'bolum-ust liste-ust' }, el('h2', null, 'Aylık döküm'), dugme('Excel', () => csvIndir('nakit-akisi', kolonlar, r))),
        tablo({ kolonlar, satirlar: r, satirSinif: s => s.ay === g.slice(0, 7) ? 'vurgu' : '' }));
    };
    for (const x of [gecikme, erteleme]) x.addEventListener('input', () => { clearTimeout(x._z); x._z = setTimeout(yenile, 250); });
    k.append(el('div', { class: 'suzgec liste-suzgec senaryo' },
      alan('Müşteriler kaç gün geç öderse?', gecikme), alan('Ödemeleri kaç gün ertelersem?', erteleme),
      dugme('Sıfırla', () => { gecikme.value = 0; erteleme.value = 0; yenile(); })), kap);
    yenile();
  },

  kdv(k) {
    const kap = el('div');
    const yil = yilSecici(() => yenile());
    const yenile = () => {
      const r = H.kdvOzet(DB, yil.value);
      const kolonlar = [
        { ad: 'Ay', al: s => AY_ADLARI[s.ay - 1] },
        { ad: 'Satış matrahı', al: s => s.satisMatrah, tur: 'paraK', toplam: true },
        { ad: 'Hesaplanan KDV', al: s => s.hesaplanan, tur: 'paraK', toplam: true },
        { ad: 'Gider / alış matrahı', al: s => s.giderMatrah, tur: 'paraK', toplam: true },
        { ad: 'İndirilecek KDV', al: s => s.indirilecek, tur: 'paraK', toplam: true },
        { ad: 'Tevkif edilen (satış)', al: s => s.tevkifatSatis || '', tur: 'paraK', toplam: true },
        { ad: 'Tevkifat 2 No.lu (alış)', al: s => s.tevkifat2 || '', tur: 'paraK', toplam: true },
        { ad: 'Fark', al: s => s.fark, ciz: s => s.fark >= 0 ? paraK(s.fark) + ' ödenecek' : paraK(-s.fark) + ' devreden', sinif: 'sag' },
      ];
      kap.replaceChildren(el('div', { class: 'bolum-ust' }, el('span'), dugme('Excel', () => csvIndir('kdv-ozeti-' + yil.value, kolonlar, r))),
        tablo({ kolonlar, satirlar: r }),
        el('p', { class: 'aciklama' }, 'Bu döküm beyanname değildir; önceki aydan devreden KDV, tevkifat ve istisnalar muhasebecinizce hesaplanır.'));
    };
    k.append(el('div', { class: 'suzgec' }, alan('Yıl', yil)), kap);
    yenile();
  },

  yaslandirma(k) {
    const g = bugun(), d = H.dagitim(DB);
    const dilimler = [{ ad: 'Vadesi gelmemiş', min: -Infinity, max: 0 }, { ad: '1-30 gün', min: 1, max: 30 }, { ad: '31-60 gün', min: 31, max: 60 },
      { ad: '61-90 gün', min: 61, max: 90 }, { ad: '90+ gün', min: 91, max: Infinity }];
    const gunFark = v => Math.round((new Date(g + 'T12:00:00Z') - new Date(v + 'T12:00:00Z')) / 864e5);
    for (const [tur, baslik] of [['satis', 'Alacaklar (müşterilerden)'], ['gider', 'Borçlar (tedarikçilere)']]) {
      const cariler = new Map();
      for (const b of H.etkinBelgeler(DB).concat(d.sanal)) {
        const kal = d.kalan.get(b._id) || 0;
        if (b.tur !== tur || kal <= 0) continue;
        const anahtar = b.cariId || '—';
        if (!cariler.has(anahtar)) cariler.set(anahtar, { cariId: b.cariId, d: dilimler.map(() => 0), toplam: 0 });
        const r = cariler.get(anahtar);
        for (const p of H.vadeParcalari(b, kal)) {   // taksitli belge: her taksit kendi dilimine
          const f = gunFark(p.vade), i = dilimler.findIndex(x => f >= x.min && f <= x.max);
          r.d[i] += p.kalan; r.toplam += p.kalan;
        }
      }
      const kolonlar = [{ ad: 'Cari', al: r => r.cariId ? cariAd(r.cariId) : '(cari yok)', sinif: 'uzun' }]
        .concat(dilimler.map((x, i) => ({ ad: x.ad, al: r => r.d[i] || '', tur: 'paraK', toplam: true })))
        .concat([{ ad: 'Toplam', al: r => r.toplam, tur: 'paraK', toplam: true }]);
      const satirlar = [...cariler.values()].sort((a, b) => b.toplam - a.toplam);
      k.append(el('div', { class: 'bolum' }, el('div', { class: 'bolum-ust' }, el('h2', null, baslik), dugme('Excel', () => csvIndir('yaslandirma-' + tur, kolonlar, satirlar))),
        tablo({ kolonlar, satirlar, bos: 'Açık tutar yok', satirTik: r => r.cariId && git('cari/' + r.cariId) })));
    }
  },
};

const _ayarGit = (ad, hedef, metin) => el('div', { class: 'bolum' }, el('p', { class: 'aciklama' }, metin), dugme(ad, () => git(hedef)));
const AYAR_BOLUMLER = [
  { id: 'firma', ad: 'Firma', ikon: '🏢', acik: 'Unvan, vergi, adres, logo, firmalar', alt: () => [
    { id: 'bilgi', ad: 'Firma Bilgileri', kutular: () => [firmaBilgiBolumu()] },
    { id: 'logo', ad: 'Logo', kutular: () => [logoBolumu()] },
    { id: 'firmalar', ad: 'Firmalar', kutular: () => [firmalarBolumu()] }] },
  { id: 'belge', ad: 'Belge & Fatura', ikon: '🧾', acik: 'Vade, KDV, fatura çıktısı, dönem kilidi, e-posta, kategoriler, bordro', alt: () => [
    { id: 'varsayilan', ad: 'Varsayılanlar', arama: 'vade KDV teklif kesinti', kutular: () => [belgeAyarBolumu(), mmKesintiBolumu()] },
    { id: 'cikti', ad: 'Fatura Çıktısı', kutular: () => [faturaCiktiBolumu()] },
    { id: 'kilit', ad: 'Dönem Kilidi', kutular: () => [donemKilidiBolumu()] },
    { id: 'eposta', ad: 'E-posta & Hatırlatma', yonetici: true, kutular: () => [epostaBolumu(), otoHatirlatmaBolumu(), aylikOzetBolumu()] },
    { id: 'kategori', ad: 'Kategoriler & Şube', kutular: () => [kategoriBolumu()] },
    { id: 'bordro', ad: 'Bordro', kutular: () => [bordroAyarBolumu()] }] },
  { id: 'edonusum', ad: 'e-Dönüşüm', ikon: '⇄', yonetici: true, acik: 'Entegratör, şifre, seri ve sıra numaraları, e-Müstahsil SMS doğrulaması', alt: () => [
    { id: 'entegrator', ad: 'Entegratör & Seriler', kutular: () => [eAyarBolumu(),
      _ayarGit('⇄ e-Dönüşüm bölümüne git', 'edonusum', 'Gönderilen / bekleyen belgeler, mükellef sorgusu ve canlıya geçiş adımları e-Dönüşüm bölümündedir.')] },
    { id: 'sms', ad: 'e-Müstahsil SMS', kutular: () => [emmSmsBolumu()] }] },
  { id: 'erisim', ad: 'Kullanıcılar & Erişim', ikon: '☎', yonetici: true, acik: 'Kullanıcılar, telefon / ağ erişimi', alt: () => [
    { id: 'kullanici', ad: 'Kullanıcılar & Şifre', kutular: () => [kullaniciBolumu()] },
    { id: 'ag', ad: 'Telefon & Ağ', arama: 'Wi-Fi Tailscale HTTPS karekod', kutular: () => [agBolumu(), _ayarGit('☎ Telefon & Web', 'baglanti', 'Telefondan, başka bilgisayardan ve Tailscale ile dışarıdan bağlanma anlatımı:')] }] },
  { id: 'veri', ad: 'Veri Güvenliği', ikon: '🛡', yonetici: true, bant: true, acik: 'Yedek, geri yükleme, şifreleme, işlem günlüğü', alt: () => [
    { id: 'yedek', ad: 'Yedekleme', arama: 'geri yükleme', acik: 'Verilerin kopyası: günlük otomatik yedek, USB / OneDrive klasörü, geri yükleme', kutular: () => [yedekBolumu()] },
    { id: 'sifre', ad: 'Şifreleme', acik: 'Kayıtların diskte şifreli saklanması', kutular: () => [sifreBolumu()] },
    { id: 'gunluk', ad: 'İşlem Günlüğü', acik: 'Kim, ne zaman kayıt yazdı', kutular: () => [gunlukBolumu()] }] },
  { id: 'yz', ad: 'Yapay Zekâ', ikon: '✦', yonetici: true, acik: 'Aramada cümleyle soru (Bilge), öğrenilen sorular', alt: () => [{ id: 'bilge', ad: 'Yapay Zekâ (Bilge)', arama: 'bilge model python arama öğrenme', kutular: () => [yapayZekaBolumu()] }] },
  { id: 'gorunum', ad: 'Görünüm', ikon: '◐', acik: 'Tema ve yazı büyüklüğü (bu cihaz)', alt: () => [{ id: 'gorunum', ad: 'Görünüm', arama: 'tema yazı büyüklüğü tablo zebra', kutular: () => [gorunumBolumu()] }] },
  { id: 'program', ad: 'Lisans & Program', ikon: 'ⓘ', acik: 'Lisans, sürüm, güncelleme, programı kapat', alt: () => [
    { id: 'lisans', ad: 'Lisans', kutular: () => [lisansBolumu()] },
    { id: 'surum', ad: 'Program & Güncelleme', arama: 'sürüm programı kapat', kutular: () => [programBolumu(), OTURUM.yerel && yoneticiMi() ? guncellemeBolumu() : null] }] },
];
EKRANLAR.ayarlar = {
  ciz(k, secim_, altSecim) {
    const izinli = b => !b.yonetici || yoneticiMi();
    const bolumler = AYAR_BOLUMLER.filter(izinli).map(b => ({ ...b, gruplar: b.alt().filter(izinli) }));
    let son = '', altlar = {};
    try { son = localStorage.getItem('muhAyarBolum') || ''; altlar = JSON.parse(localStorage.getItem('muhAyarAlt') || '{}') || {}; } catch (e) { /* */ }
    const B = bolumler.find(b => b.id === secim_) || bolumler.find(b => b.id === son) || bolumler[0];
    try { localStorage.setItem('muhAyarBolum', B.id); } catch (e) { /* özel pencere */ }
    const ara = el('input', { type: 'search', placeholder: 'Örn. yedek, KDV, tema', 'aria-controls': 'ayarSonuclari' });
    const sonuc = el('div', { id: 'ayarSonuclari', class: 'ayar-sonuc', hidden: true });
    const serit = el('nav', { class: 'ayar-serit', 'aria-label': 'Ayar bölümleri' }, bolumler.map(b =>
      el('a', { href: '#ayarlar/' + b.id, class: 'ayar-cip' + (b.id === B.id ? ' etkin' : ''), title: b.acik, 'aria-current': b.id === B.id ? 'page' : null },
        el('span', { class: 'ayar-cip-ikon', 'aria-hidden': 'true' }, b.ikon), b.ad)));
    k.append(calismaBaslik('Ayarlar', { simge: 'ayar' }),
      el('div', { class: 'suzgec liste-suzgec ayar-ara' }, alan('Ayar ara', ara), sonuc),
      serit, el('p', { class: 'aciklama ayar-acik' }, B.acik));
    const gruplar = B.gruplar;
    gruplar.forEach((g, i) => { g.renk = 'r' + (i % 8 + 1); g.kap = el('div', { class: 'ayar-alt ' + g.renk, 'data-alt': g.id }); });
    const bant = el('div', { tabindex: '-1' });   // içinde bulunulan bölümün büyük başlığı
    const cipler = gruplar.length > 1 ? gruplar.map(g => el('button', { type: 'button', class: 'ayar-alt-cip ' + g.renk }, el('i'), g.ad)) : [];
    const sec = (id, tikla) => {
      const G = gruplar.find(g => g.id === id) || gruplar[0];
      if (!G.kap.hasChildNodes()) G.kap.append(...G.kutular().filter(Boolean));
      gruplar.forEach((g, i) => { g.kap.hidden = g !== G; if (cipler[i]) { cipler[i].classList.toggle('etkin', g === G); cipler[i].setAttribute('aria-pressed', g === G); } });
      bant.className = 'ayar-bant ' + G.renk;
      bant.replaceChildren(el('b', null, gruplar.length > 1 ? B.ad + '  ›  ' + G.ad : B.ad), G.acik ? el('small', null, G.acik) : null);
      altlar[B.id] = G.id;
      try { localStorage.setItem('muhAyarAlt', JSON.stringify(altlar)); } catch (e) { /* */ }
      history.replaceState(null, '', '#ayarlar/' + B.id + (gruplar.length > 1 ? '/' + G.id : ''));   // hashchange doğurmaz: sayfa yeniden çizilmez
      if (tikla && !matchMedia('(pointer: coarse)').matches) {
        const ilk = [...G.kap.querySelectorAll('input, select, textarea')].find(x => !['hidden', 'file', 'checkbox', 'radio', 'color'].includes(x.type) && !x.disabled && x.offsetParent);
        if (ilk) ilk.focus({ preventScroll: true });
      }
    };
    cipler.forEach((c, i) => c.addEventListener('click', () => sec(gruplar[i].id, true)));
    if (cipler.length) k.append(el('div', { class: 'ayar-alt-serit', role: 'group', 'aria-label': B.ad + ' alt bölümleri' }, cipler));
    k.append(bant);
    k.append(...gruplar.map(g => g.kap));
    sec(altSecim || altlar[B.id]);
    requestAnimationFrame(() => {
      const etkin = $('.ayar-cip.etkin', serit);
      if (!serit.isConnected || !etkin || serit.scrollWidth <= serit.clientWidth) return;
      serit.scrollLeft += etkin.getBoundingClientRect().left - serit.getBoundingClientRect().left - 4;
    });
    const dizin = bolumler.flatMap(b => b.gruplar.map(g => ({ b, g,
      metin: turkceAramaMetni([b.ad, g.ad, g.acik, g.arama, b.gruplar.length === 1 ? b.acik : ''].join(' ')) })));
    ara.addEventListener('input', () => {
      const ifade = turkceAramaMetni(ara.value.trim());
      sonuc.hidden = !ifade;
      if (!ifade) { sonuc.replaceChildren(); return; }
      const kelimeler = ifade.split(/\s+/);
      const eslesen = dizin.filter(x => kelimeler.every(soz => x.metin.includes(soz)));
      sonuc.replaceChildren(...(eslesen.length ? eslesen.map(({ b, g }) => el('a', {
        href: '#ayarlar/' + b.id + (b.gruplar.length > 1 ? '/' + g.id : ''),
        onclick: e => {
          if (b !== B || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
          e.preventDefault();
          sec(g.id);
          ara.value = '';
          sonuc.hidden = true;
          bant.focus({ preventScroll: true });
        },
      }, el('span', null, g.ad), b.gruplar.length > 1 ? el('small', null, b.ad) : null))
        : [el('p', { role: 'status' }, 'Aramaya uyan ayar yok.')]));
    });
  }
};

function firmaBilgiBolumu() {
  const a = DB.ayar;
  const firmaAdi = el('input', { type: 'text', value: a.firmaAdi || '' });
  const vkn = el('input', { type: 'text', inputmode: 'numeric', maxlength: 11, value: a.vkn || '' });
  const vd = el('input', { type: 'text', value: a.vergiDairesi || '' });
  const tel = el('input', { type: 'tel', value: a.tel || '' });
  const adres = el('textarea', { rows: 2 }, a.adres || '');
  const il = el('input', { type: 'text', value: a.il || '' }), ilce = el('input', { type: 'text', value: a.ilce || '' });
  const postaKodu = el('input', { type: 'text', inputmode: 'numeric', maxlength: 5, value: a.postaKodu || '' });
  const eposta = el('input', { type: 'email', value: a.eposta || '' }), web = el('input', { type: 'text', value: a.web || '' });
  const mersis = el('input', { type: 'text', value: a.mersis || '' }), sicil = el('input', { type: 'text', value: a.sicil || '' });
  const kaydet = async () => {
    try {
      const ad = firmaAdi.value.trim();
      if (!ad) throw new Error('Firma adı boş olamaz');
      const v = vkn.value.replace(/\D/g, '');
      if (v && v.length !== 10 && v.length !== 11) throw new Error('Vergi no 10, TC kimlik no 11 hane olmalı');
      await ayarYaz({ firmaAdi: ad, vkn: v, vergiDairesi: vd.value.trim(), tel: tel.value.trim(), adres: adres.value.trim(),
        il: il.value.trim(), ilce: ilce.value.trim(), postaKodu: postaKodu.value.trim(), eposta: eposta.value.trim(), web: web.value.trim(), mersis: mersis.value.trim(), sicil: sicil.value.trim() });
      const f = FIRMALAR.find(x => x.kod === FIRMA);
      if (f && f.ad !== ad) await firmalarYaz(FIRMALAR.map(x => x.kod === FIRMA ? Object.assign({}, x, { ad }) : x));
      firmaDugmeYaz(); bildir('Firma bilgileri kaydedildi', 'iyi');
    } catch (e) { bildir(e.message, 'hata'); }
  };
  return el('div', { class: 'bolum form' }, el('div', { class: 'bolum-ust' }, el('h2', null, 'Firma bilgileri'), dugme('Kaydet', kaydet, 'ana')),
    el('p', { class: 'aciklama' }, 'Fatura, teklif ve e-Fatura üzerinde görünür. e-Fatura için unvan, vergi no, vergi dairesi, il / ilçe ve adres zorunludur.'),
    el('div', { class: 'satir2' }, alan('Firma adı / unvan', firmaAdi), alan('Telefon', tel)),
    el('div', { class: 'satir2' }, alan('Vergi no / TC', vkn), alan('Vergi dairesi', vd)), alan('Adres', adres),
    el('div', { class: 'satir3' }, alan('İl', il), alan('İlçe', ilce), alan('Posta kodu', postaKodu)),
    el('div', { class: 'satir3' }, alan('E-posta', eposta), alan('Web', web), alan('MERSİS / Ticaret sicil no', el('span', { class: 'satir2' }, mersis, sicil))));
}
function firmalarBolumu() {
  return el('div', { class: 'bolum' }, el('h2', null, 'Firmalar'), el('p', { class: 'aciklama' }, 'Her firmanın defteri ayrıdır. Etkin firma: ', el('b', null, DB.ayar.firmaAdi || FIRMA),
    FIRMALAR.length > 1 ? ' · toplam ' + FIRMALAR.length + ' firma' : ''),
    el('div', { class: 'dugmeler' }, dugme('Firma değiştir', firmaSec), dugme('+ Yeni firma', async () => { const kd = await firmaOlustur(false); if (kd) { await firmaYukle(kd); firmaDugmeYaz(); git('durum'); } })));
}

function _ayarKutu(baslik, kaydet, ...icerik) {
  return el('div', { class: 'bolum form' }, el('div', { class: 'bolum-ust' }, el('h2', null, baslik),
    kaydet ? dugme('Kaydet', async () => { try { await kaydet(); bildir(baslik + ' kaydedildi', 'iyi'); ciz(); } catch (e) { bildir(e.message, 'hata'); } }, 'ana') : null), ...icerik);
}
function belgeAyarBolumu() {
  const a = DB.ayar;
  const gun = (d, ph) => el('input', { type: 'text', inputmode: 'numeric', class: 'sayi kisa', value: d != null && d !== '' ? String(d) : '', placeholder: ph || '0' });
  const satisVade = gun(a.satisVadeGun), alisVade = gun(a.alisVadeGun), teklifGun = gun(a.teklifGun, '15');
  const kdv = secim(KDV_ORANLARI.map(o => ({ d: String(o), a: '%' + o })), String(varsayilanKdv()));
  return _ayarKutu('Belge varsayılanları', async () => {
    const sayi = (k, ust) => { const v = k.value.trim(); if (v === '') return ''; const n = parseInt(v, 10); if (!(n >= 0 && n <= ust)) throw new Error('Gün sayısı 0–' + ust + ' arası olmalı'); return n; };
    await ayarYaz({ satisVadeGun: sayi(satisVade, 365), alisVadeGun: sayi(alisVade, 365), teklifGun: sayi(teklifGun, 365), kdvVarsayilan: +kdv.value });
  },
    el('p', { class: 'aciklama' }, 'Yeni belgede kendiliğinden gelen değerler; formda her zaman değiştirilebilir. Cari kartında ayrı vade günü yazılan cari için o geçerlidir.'),
    el('div', { class: 'satir3' }, alan('Satış vadesi (gün)', satisVade, '0 / boş = peşin'), alan('Alış vadesi (gün)', alisVade, '0 / boş = peşin'), alan('Teklif geçerliliği (gün)', teklifGun)),
    el('div', { class: 'satir3' }, alan('Varsayılan KDV oranı', kdv, 'Yeni fatura satırında'), el('span'), el('span')));
}
function mmKesintiBolumu() {
  const a = DB.ayar;
  const oran = (v, ph) => el('input', { type: 'text', inputmode: 'decimal', class: 'sayi kisa', value: v != null && v !== '' ? String(v).replace('.', ',') : '', placeholder: ph });
  const mmS = oran(a.mmStopaj, '2'), mmB = oran(a.mmBagkur, '0'), mmR = oran(a.mmBorsa, '0');
  return _ayarKutu('🌾 Müstahsil makbuzu varsayılan kesintileri (%)', async () => {
    await ayarYaz({ mmStopaj: mmS.value.trim() === '' ? '' : H.sayiCoz(mmS.value), mmBagkur: H.sayiCoz(mmB.value), mmBorsa: H.sayiCoz(mmR.value) });
  },
    el('div', { class: 'satir3' }, alan('GV stopajı', mmS, 'Bitkisel %2, hayvansal %1'), alan('Bağ-Kur', mmB), alan('Borsa tescil', mmR)));
}
function faturaCiktiBolumu() {
  const a = DB.ayar;
  const sablon = secim(Object.entries(FATURA_SABLON).map(([d, ad]) => ({ d, a: ad })), faturaSablon());
  const renk = el('input', { type: 'color', value: faturaRenk() });
  const iban = el('input', { type: 'checkbox', checked: a.faturaIban !== false });
  const not = el('textarea', { rows: 3, placeholder: 'Örn. Ödemelerinizi IBAN\'a açıklamaya fatura numarası yazarak yapınız. / İade süresi 14 gündür.' }, a.faturaNot || '');
  const ibanli = faturaIbanlar();
  const onizle = () => {
    const w = eBosPencere(); if (!w) return;
    const ornek = { tur: 'satis', no: 'ÖRNEK-0001', tarih: new Date().toISOString().slice(0, 10), satirlar: [
      { aciklama: 'Örnek ürün', miktar: 10, birim: 'Adet', fiyat: 125, kdv: 20 }, { aciklama: 'Örnek hizmet', miktar: 1, birim: 'Adet', fiyat: 750, kdv: 20 }] };
    w.document.open(); w.document.write(faturaHtml(ornek, { yazdir: false, sablon: sablon.value, renk: renk.value })); w.document.close();
  };
  return _ayarKutu('Fatura çıktısı', () => ayarYaz({ faturaSablon: sablon.value, faturaRenk: renk.value, faturaIban: iban.checked, faturaNot: not.value.trim() }),
    el('div', { class: 'satir3' }, alan('Şablon', sablon), alan('Renk', renk, 'Sade şablonda siyah basılır'), el('div', { class: 'dugmeler' }, dugme('👁 Önizle', onizle))),
    el('label', { class: 'onay-kutu' }, iban, ' Banka hesaplarının IBAN\'ı faturada yazsın'),
    el('p', { class: 'aciklama' }, ibanli.length ? 'Yazılacak: ' + ibanli.map(h => h.ad + ' (' + h.iban + ')').join(' · ')
      : 'IBAN\'ı girilmiş banka hesabı yok — Kasa & Banka\'da hesabın IBAN alanını doldurun.'),
    alan('Fatura alt notu', not, 'Her satış faturası ve teklifin altına yazılır, e-Faturada not olarak gider'));
}
function donemKilidiBolumu() {
  const kilit = el('input', { type: 'date', value: DB.ayar.kilitTarih || '', disabled: !yoneticiMi() });
  return _ayarKutu('🔒 Dönem kilidi', yoneticiMi() ? () => ayarYaz({ kilitTarih: kilit.value }) : null,
    el('div', { class: 'satir2' }, alan('Bu tarih ve öncesi kilitli', kilit, yoneticiMi() ? 'Boş = kilit yok. Örn. muhasebeciye teslim edilen ayın son günü' : 'Yalnız yönetici değiştirir'), el('span')),
    el('p', { class: 'aciklama' }, 'Kilitli dönemdeki fatura, gider, tahsilat / ödeme ve stok hareketi eklenemez, değiştirilemez, silinemez (KDV beyanı verilmiş ayın bozulmasını önler).'));
}
function kategoriBolumu() {
  const a = DB.ayar;
  const gelirK = el('textarea', { rows: 7 }, (a.gelirKategorileri || []).join('\n'));
  const giderK = el('textarea', { rows: 7 }, (a.giderKategorileri || []).join('\n'));
  const etiketK = el('textarea', { rows: 7, placeholder: 'Merkez\nŞube 2\nProje A' }, (a.etiketler || []).join('\n'));
  const satirListe = t => [...new Set(t.value.split('\n').map(x => x.trim()).filter(Boolean))];
  return el('div', { class: 'bolum form' }, el('div', { class: 'bolum-ust' }, el('h2', null, 'Kategoriler ve şube / proje etiketleri'),
    dugme('Kaydet', async () => { try { await ayarYaz({ gelirKategorileri: satirListe(gelirK), giderKategorileri: satirListe(giderK), etiketler: satirListe(etiketK).map(x => x.slice(0, 60)) }); bildir('Kategoriler kaydedildi', 'iyi'); } catch (e) { bildir(e.message, 'hata'); } }, 'ana')),
    el('p', { class: 'aciklama' }, 'Her satıra bir kategori. Formda yeni yazılan kategori buraya kendiliğinden eklenir. Raporlar bu kategorilere göre gruplanır. Şube / proje etiketi belgelere verilir; Raporlar → Şube / Proje kârı bu etiketlere göre çıkarır.'),
    el('div', { class: 'satir3' }, alan('Gelir kategorileri', gelirK), alan('Gider kategorileri', giderK), alan('Şube / proje etiketleri', etiketK)));
}

function gorunumBolumu() {
  let tema = '', yazi = ''; try { tema = localStorage.getItem('muhTema') || ''; yazi = localStorage.getItem('muhYazi') || ''; } catch (e) { /* */ }
  const temaSec = secim([{ d: '', a: 'Sistem (Windows / telefon ayarına uyar)' }, { d: 'acik', a: 'Açık' }, { d: 'koyu', a: 'Koyu' }], tema);
  let telSadeKapali = false; try { telSadeKapali = localStorage.getItem('muhTelSade') === '0'; } catch (e) { /* */ }
  const telSade = el('input', { type: 'checkbox', checked: !telSadeKapali, onchange: () => { telSadeUygula(telSade.checked ? '' : '0'); bildir('Telefon görünümü değişti', 'iyi'); } });
  const cihazUyari = el('input', { type: 'checkbox', checked: cihazBildirimAcik(), onchange: async () => { const ok = await cihazBildirimAyarla(cihazUyari.checked); if (!ok) cihazUyari.checked = false; else bildir(cihazUyari.checked ? 'Bildirim açıldı' : 'Bildirim kapatıldı', 'iyi'); } });
  const yaziSec = secim([{ d: '', a: 'Normal' }, { d: 'buyuk', a: 'Büyük' }, { d: 'cokbuyuk', a: 'Çok büyük' }], yazi);
  const aralikSec = secim([{ d: '', a: 'Normal' }, { d: 'sik', a: 'Sıkı (daha çok satır)' }, { d: 'rahat', a: 'Rahat' }], TB.oku('tabloYogunluk', ''));
  const zebraSec = secim([{ d: '1', a: 'Dönüşümlü renkli satırlar' }, { d: '0', a: 'Düz zemin' }], TB.oku('tabloZebra', '1'));
  aralikSec.addEventListener('change', () => { TB.yaz('tabloYogunluk', aralikSec.value); TB.sinifUygula(); bildir('Satır aralığı değişti', 'iyi'); });
  zebraSec.addEventListener('change', () => { TB.yaz('tabloZebra', zebraSec.value); TB.sinifUygula(); bildir('Satır rengi değişti', 'iyi'); });
  temaSec.addEventListener('change', () => { paletUygula(''); temaUygula(temaSec.value); paletCiz(); bildir('Tema değişti', 'iyi'); });
  yaziSec.addEventListener('change', () => { yaziUygula(yaziSec.value); bildir('Yazı büyüklüğü değişti', 'iyi'); });
  let renk = ''; try { renk = localStorage.getItem('muhRenk') || ''; } catch (e) { /* */ }
  const RENKLER = [{ d: '', a: 'Mavi (varsayılan)', r: '#1d5fc4', r2: '#0a1730' }].concat([{"d":"yesil","a":"Zümrüt yeşili","r":"#0f7a55","r2":"#07281d"},{"d":"mor","a":"Mor","r":"#6d3fc7","r2":"#1a1033"},{"d":"turuncu","a":"Turuncu","r":"#c4540f","r2":"#2d1507"},{"d":"bordo","a":"Bordo","r":"#a3213f","r2":"#2b0d15"},{"d":"turkuaz","a":"Turkuaz","r":"#0b7f93","r2":"#062a32"},{"d":"grafit","a":"Grafit","r":"#3d4a5f","r2":"#14181f"}]);
  const renkKap = el('div', { class: 'renk-sec', role: 'radiogroup', 'aria-label': 'Renk teması' });
  const paletAcik = () => !!document.documentElement.dataset.palet;
  const renkCiz = () => renkKap.replaceChildren(...RENKLER.map(x => el('button', { type: 'button', class: 'renk-kart' + (!paletAcik() && x.d === renk ? ' etkin' : ''), role: 'radio', 'aria-checked': !paletAcik() && x.d === renk ? 'true' : 'false', 'data-kirletmez': '1',
    onclick: () => { paletUygula(''); renk = x.d; renkUygula(renk); renkCiz(); paletCiz(); bildir('Renk teması: ' + x.a, 'iyi'); } },
    el('span', { class: 'renk-ornek', style: 'background:linear-gradient(135deg,' + x.r2 + ' 0 50%,' + x.r + ' 50% 100%)' }), el('span', null, x.a))));
  renkCiz();
  const paletKap = el('div');
  const paletCiz = () => {
    let secili = ''; try { secili = localStorage.getItem('muhPalet') || ''; } catch (e) { /* */ }
    const kart = (x, ad, ornek) => el('button', { type: 'button', class: 'renk-kart' + (x === secili ? ' etkin' : ''), role: 'radio', 'aria-checked': x === secili ? 'true' : 'false', 'data-kirletmez': '1',
      onclick: () => { paletUygula(x); renkCiz(); paletCiz(); bildir('Tema: ' + ad, 'iyi'); } }, ornek ? el('span', { class: 'renk-ornek', style: ornek }) : null, el('span', null, ad));
    paletKap.replaceChildren(el('div', { class: 'renk-sec' }, kart('', 'Kendi seçimim (yukarıdaki tema ve renk)')),
      ...[...new Set(PALETLER.map(p => p.g))].map(g => el('div', null, el('h3', null, g),
        el('div', { class: 'renk-sec', role: 'radiogroup', 'aria-label': g + ' temalar' }, PALETLER.filter(p => p.g === g).map(p => kart(p.d, p.a,
          'background:linear-gradient(135deg,' + p.v['yan-zemin'] + ' 0 34%,' + p.v.zemin + ' 34% 67%,' + p.v.ana + ' 67% 100%)'))))));
  };
  paletCiz();
  const panelSec = secim([{ d: '1', a: 'Özet yan panelde açılsın (ikinci tıkta form)' }, { d: '0', a: 'Doğrudan form açılsın' }], TB.oku('yanPanel', '1'));
  panelSec.addEventListener('change', () => { TB.yaz('yanPanel', panelSec.value); bildir('Liste tıklaması değişti', 'iyi'); });
  return el('div', { class: 'bolum form' }, el('h2', null, 'Görünüm'),
    el('p', { class: 'aciklama' }, 'Seçim hemen uygulanır ve yalnız bu cihazda (bu bilgisayar / bu telefon) saklanır. Üst çubuktaki ◐ düğmesi de temayı değiştirir.'),
    el('div', { class: 'satir2' }, alan('Tema', temaSec), alan('Yazı büyüklüğü', yaziSec)),
    el('label', { class: 'onay-kutu' }, telSade, ' Telefonda sade ekran (büyük dokunma düğmeleri, kısa başlık ve süzgeç)'),
    el('label', { class: 'onay-kutu' }, cihazUyari, ' Bu cihazda uyarı bildirimi (yalnız program açıkken; gecikmiş alacak, taksit, çek…)'),
    alan('Renk teması', renkKap),
    el('h3', null, 'Hazır temalar (ÇIRÇIR)'), paletKap,
    el('div', { class: 'satir2' }, alan('Tablo satır aralığı', aralikSec), alan('Tablo satır renkleri', zebraSec)),
    alan('Belge listesinde satıra tıklayınca', panelSec, 'Yan panel yalnız geniş ekranda açılır; telefonda satır her zaman formu açar.'));
}

function programBolumu() {
  const surum = el('b', null, '…');
  fetch('surum.txt', { cache: 'no-store' }).then(r => r.ok ? r.text() : '').then(t => { surum.textContent = t.trim() || 'geliştirme kopyası'; }).catch(() => { surum.textContent = 'geliştirme kopyası'; });
  return el('div', { class: 'bolum' }, el('div', { class: 'bolum-ust' }, el('h2', null, 'Program'),
    OTURUM.yerel ? dugme('Programı kapat', async () => {
      if (!(await onay('Program (arka plandaki sunucu) kapatılsın mı? Telefondan bağlananların bağlantısı da kesilir. Yeniden açmak için masaüstündeki Hesap Defteri simgesine tıklayın.', 'Kapat', true))) return;
      try { await api('/api/kapat', {}); } catch (e) { /* bağlantı kapanmış olabilir */ }
      document.body.replaceChildren(el('div', { class: 'giris-kart', style: 'margin:15vh auto' }, el('h1', null, 'Program kapatıldı'), el('p', { class: 'aciklama' }, 'Bu pencereyi kapatabilirsiniz.')));
    }, 'tehlike') : null),
    el('p', null, 'Sürüm: ', surum, ' · Firma: ', el('b', null, DB.ayar.firmaAdi || FIRMA), ' · Bağlantı: ', OTURUM.yerel ? 'bu bilgisayar' : 'uzaktan (' + (OTURUM.kullanici || '') + ')'),
    el('p', { class: 'aciklama' }, 'Pencere kapansa da program arka planda çalışmaya devam eder (günlük yedek ve telefon erişimi için).'),
    OTURUM.yerel && yoneticiMi() ? acilistaKutusu() : null);
}
function acilistaKutusu() {
  const kutu = el('input', { type: 'checkbox', disabled: true, 'data-kirletmez': '1' });
  const not = el('small', null, 'Durum okunuyor…');
  api('/api/acilista').then(r => { kutu.checked = !!r.acik; kutu.disabled = false; not.textContent = r.acik ? 'Açık: Windows açılınca sunucu gizli başlar.' : 'Kapalı: sunucu program simgesine tıklayınca başlar (ilk açılış 2-3 sn sürer).'; })
    .catch(e => { not.textContent = e.message; });
  kutu.addEventListener('change', async () => {
    kutu.disabled = true;
    try { const r = await api('/api/acilista', { acik: kutu.checked }); kutu.checked = !!r.acik; bildir(r.acik ? 'Windows açılınca sunucu başlayacak' : 'Windows açılışında sunucu başlamayacak', 'iyi'); not.textContent = r.acik ? 'Açık: Windows açılınca sunucu gizli başlar.' : 'Kapalı: sunucu program simgesine tıklayınca başlar (ilk açılış 2-3 sn sürer).'; }
    catch (e) { kutu.checked = !kutu.checked; bildir(e.message, 'hata'); }
    kutu.disabled = false;
  });
  return el('div', { class: 'ayar-satir' }, el('label', { class: 'onay-kutu' }, kutu, ' Windows açılınca sunucu kendiliğinden başlasın (hızlı açılış)'), not);
}

function guncellemeBolumu() {
  const dosya = el('input', { type: 'file', accept: '.hdg', 'data-kirletmez': '1' });
  const durum = el('div');
  const oku = f => new Promise((ok, red) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(',')[1] || ''); fr.onerror = () => red(new Error('Dosya okunamadı')); fr.readAsDataURL(f); });
  const bekleYeni = async eski => {
    durum.replaceChildren(el('p', { class: 'yukleniyor' }, 'Güncelleniyor… program kapanıp yeniden açılıyor, sayfa kendiliğinden yenilenecek (en çok 1-2 dakika).'));
    for (let i = 0; i < 90; i++) {
      await new Promise(r => setTimeout(r, 2000));
      try { const t = (await (await fetch('surum.txt', { cache: 'no-store' })).text()).trim(); if (t && t !== eski) { location.reload(); return; } } catch (e) { /* sunucu yeniden açılıyor */ }
    }
    durum.replaceChildren(el('p', { class: 'hata-kutu kucuk' }, 'Güncelleme 3 dakikada tamamlanmadı. Masaüstündeki Hesap Defteri simgesiyle programı açın; açılmazsa kurulum dosyasını (EXE) çalıştırın — kayıtlarınız korunur.'));
  };
  const kur = async (icerik, internetten) => {
    const o = await api('/api/guncelle', { icerik, onizle: true });
    if (internetten && !(o.surum > o.simdiki)) throw new Error('Yayındaki dosya henüz yeni sürüm değil (dosyada ' + (o.surum || '?') + '). Birkaç dakika sonra yeniden deneyin.');
    const soru = 'Şu anki sürüm ' + (o.simdiki || '?') + ', ' + (internetten ? 'yeni' : 'dosyadaki') + ' sürüm ' + (o.surum || '?') + '.' + (o.eski ? ' DİKKAT: dosyadaki sürüm DAHA ESKİ.' : '') +
      ' Önce verileriniz yedeklenir, program birkaç saniye kapanıp yeni sürümle açılır. Güncellensin mi?';
    if (!(await onay(soru, 'Güncelle', !!o.eski))) { durum.replaceChildren(); return; }
    const g = await api('/api/guncelle', { icerik });
    await bekleYeni(g.simdiki || o.simdiki || '');
  };
  const hata = e => durum.replaceChildren(el('p', { class: 'hata-kutu kucuk' }, e.message));
  dosya.addEventListener('change', async () => {
    const f = dosya.files[0]; if (!f) return;
    durum.replaceChildren(el('p', { class: 'aciklama' }, 'Dosya denetleniyor…'));
    try {
      if (f.size > 60 * 1024 * 1024) throw new Error('Dosya çok büyük');
      await kur(await oku(f), false);
    } catch (e) { hata(e); }
    dosya.value = '';
  });
  const yayinDurum = el('p');
  const indir = dugme('⬇ İndir ve güncelle', async () => {
    indir.disabled = true;
    durum.replaceChildren(el('p', { class: 'yukleniyor' }, 'Yeni sürüm indiriliyor…'));
    try {
      let r;
      try { r = await yayinGetir(YAYIN_DOSYASI); } catch (e) { throw new Error('Güncelleme indirilemedi (internet bağlantısını denetleyin).'); }
      if (!r.ok) throw new Error('Güncelleme indirilemedi (' + r.status + ').');
      await kur(await oku(await r.blob()), true);
    } catch (e) { hata(e); }
    indir.disabled = false;
  }, 'ana');
  const yayinYaz = () => {
    indir.hidden = !yeniSurumVar();
    yayinDurum.className = yeniSurumVar() ? 'yeni-surum-kutu' : '';
    yayinDurum.replaceChildren(!SURUM_METNI ? 'Geliştirme kopyası: internetten güncelleme yalnız kurulu programda çalışır.'
      : DB.ayar.demo ? 'DEMO sürümü internetten güncellenmez.'
        : YAYIN.hata ? YAYIN.hata
          : yeniSurumVar() ? 'Yeni sürüm hazır: ' + YAYIN.surum + ' (şu anki ' + SURUM_METNI + ')'
            : YAYIN.surum ? 'Program güncel (sürüm ' + SURUM_METNI + ').' : 'Henüz denetlenmedi.');
  };
  const denetle = dugme('Şimdi denetle', async () => { denetle.disabled = true; yayinDurum.replaceChildren('Denetleniyor…'); await guncellemeYokla(true); yayinYaz(); denetle.disabled = false; });
  indir.hidden = true;
  guncellemeYokla(true).then(yayinYaz);
  return el('div', { class: 'bolum form' }, el('h2', null, 'Güncelleme'),
    yayinDurum, el('div', { class: 'dugmeler' }, indir, denetle),
    el('p', { class: 'aciklama' }, 'İndirilen dosyanın imzası doğrulanır; kayıtlarınız, ayarlarınız ve lisansınız korunur.'),
    el('p', { class: 'aciklama' }, 'İnternet yoksa: size gelen "HesapDefteri-Guncelleme-….hdg" dosyasını (e-posta, USB) buradan seçin.'),
    alan('Güncelleme dosyası (.hdg)', dosya), durum);
}

function logoBolumu() {
  const kap = el('div', { class: 'bolum form' });
  const ciz_ = () => {
    const logo = DB.ayar.logo;
    const dosya = el('input', { type: 'file', accept: 'image/png,image/jpeg', hidden: true });
    dosya.addEventListener('change', () => {
      const f = dosya.files[0]; if (!f) return;
      const img = new Image();
      img.onload = async () => {
        const o = Math.min(1, 360 / img.width, 140 / img.height);
        const cv = el('canvas', { width: Math.max(1, Math.round(img.width * o)), height: Math.max(1, Math.round(img.height * o)) });
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(img.src);
        const veri = cv.toDataURL('image/png');
        if (veri.length > 120000) { bildir('Logo çok ayrıntılı (küçültülünce de büyük). Daha sade bir görsel seçin.', 'hata'); return; }
        try { await ayarYaz({ logo: veri }); bildir('Logo kaydedildi', 'iyi'); ciz_(); } catch (e) { bildir(e.message, 'hata'); }
      };
      img.onerror = () => bildir('Görsel okunamadı', 'hata');
      img.src = URL.createObjectURL(f);
    });
    kap.replaceChildren(el('div', { class: 'bolum-ust' }, el('h2', null, 'Firma logosu'),
      el('div', { class: 'dugmeler' }, dugme(logo ? 'Değiştir' : 'Logo yükle', () => dosya.click(), logo ? '' : 'ana'),
        logo ? dugme('Kaldır', async () => { try { await ayarYaz({ logo: '' }); bildir('Logo kaldırıldı'); ciz_(); } catch (e) { bildir(e.message, 'hata'); } }, 'tehlike') : null, dosya)),
      el('p', { class: 'aciklama' }, 'Fatura, teklif ve sipariş çıktısında ve e-Fatura / e-Arşiv görüntüsünde sağ üstte çıkar. PNG ya da JPG; kendiliğinden küçültülür.'),
      logo ? el('img', { src: logo, alt: 'Firma logosu', class: 'logo-onizle' }) : el('p', null, 'Logo yüklenmemiş.'));
  };
  ciz_();
  return kap;
}

function kullaniciBolumu() {
  const kap = el('div', { class: 'bolum' });
  const yenile = async () => {
    let liste = [];
    try { liste = (await api('/api/kullanicilar')).liste || []; } catch (e) { kap.replaceChildren(el('p', { class: 'hata-kutu' }, e.message)); return; }
    kap.replaceChildren(el('div', { class: 'bolum-ust' }, el('h2', null, 'Kullanıcılar'), dugme('+ Kullanıcı', () => kullaniciForm(null, liste.length === 0, yenile))),
      el('p', { class: 'aciklama' }, 'Kullanıcı eklenince program açılışta kullanıcı adı ve şifre sorar (telefondan ve başka bilgisayardan bağlananlar da bunlarla girer). İlk kullanıcı yöneticidir.'),
      liste.length && OTURUM.yerel ? yerelGirisKutusu() : '',
      liste.length ? tablo({ kolonlar: [{ ad: 'Kullanıcı', al: r => r.ad }, { ad: 'Yetki', al: r => YETKI_AD[r.yetki] || 'Kullanıcı' },
        { ad: 'Ekranlar', al: r => r.yetki === 'yonetici' || !r.ekranlar ? 'Hepsi' : r.ekranlar.split(',').map(a => (MENU.find(m => m.ad === a) || {}).baslik || a).join(', '), sinif: 'uzun' }],
        satirlar: liste, satirTik: r => kullaniciForm(r, false, yenile) }) : el('p', null, el('b', null, 'Henüz kullanıcı yok. '), 'Telefon erişimi için önce bir kullanıcı ekleyin.'));
  };
  yenile();
  return kap;
}
function yerelGirisKutusu() {
  const kutu = el('input', { type: 'checkbox', checked: true, disabled: true });
  api('/api/ag').then(a => { kutu.checked = !!a.yerelGiris; kutu.disabled = false; }).catch(e => bildir(e.message, 'hata'));
  kutu.addEventListener('change', async () => {
    try {
      await api('/api/ag', { yerelGiris: kutu.checked });
      if (kutu.checked) { location.reload(); return; }   // açılınca hemen giriş ekranı gelir
      bildir('Bu bilgisayarda artık şifre sorulmayacak', 'iyi');
      OTURUM = await api('/api/oturum');
    } catch (e) { kutu.checked = !kutu.checked; bildir(e.message, 'hata'); }
  });
  return el('label', { class: 'onay-kutu', 'data-kirletmez': '' }, kutu, ' Bu bilgisayarda da açılışta şifre sorulsun');
}
async function kullaniciForm(k, ilk, yenile) {
  const yeni = !k;
  const ad = el('input', { type: 'text', value: k ? k.ad : '', disabled: !yeni, autocomplete: 'off', autocapitalize: 'none' });
  const sifre = el('input', { type: 'password', autocomplete: 'new-password', placeholder: yeni ? 'En az 6 karakter' : 'Değiştirmeyecekseniz boş bırakın' });
  const sifre2 = el('input', { type: 'password', autocomplete: 'new-password' });
  const yetki = secim([{ d: 'kullanici', a: 'Kullanıcı (kayıt girer)' }, { d: 'izleyici', a: 'Salt okunur (yalnız görür: muhasebeci, ortak)' }, { d: 'yonetici', a: 'Yönetici (kullanıcı ve ayar yönetir)' }], ilk ? 'yonetici' : (k ? k.yetki : 'kullanici'));
  if (ilk) yetki.disabled = true;
  const secili = new Set(k && k.ekranlar ? k.ekranlar.split(',') : []);
  const kutular = MENU.filter(m => m.ad !== 'yardim').map(m => [m.ad, el('input', { type: 'checkbox', checked: !secili.size || secili.has(m.ad) })]);
  const ekranAlan = el('fieldset', null, el('legend', null, 'Görebileceği ekranlar'),
    el('p', { class: 'aciklama' }, 'Örn. kasiyer yalnız Satışlar + Cariler. İşaretsiz bölümler menüde ve aramada görünmez. Arayüz düzenidir; gizli bilgi için ayrı firma kullanın.'),
    el('div', { class: 'ekran-secim' }, kutular.map(([a, kt]) => el('label', { class: 'onay-kutu' }, kt, ' ' + MENU.find(m => m.ad === a).baslik))));
  const ekranGoster = () => { ekranAlan.hidden = yetki.value === 'yonetici'; };
  yetki.addEventListener('change', ekranGoster); ekranGoster();
  const dugmeler = [];
  if (!yeni) dugmeler.push({ ad: 'Sil', tur: 'tehlike sol', tik: async () => {
    if (!(await onay(k.ad + ' kullanıcısı silinsin mi? Açık oturumları da kapanır.', 'Sil', true))) return false;
    await api('/api/kullanicilar', { ad: k.ad, sil: true }); bildir('Kullanıcı silindi'); yenile();
  } });
  dugmeler.push({ ad: 'Vazgeç' }, { ad: 'Kaydet', tur: 'ana', tik: async () => {
    if (yeni && !ad.value.trim()) throw new Error('Kullanıcı adı girin');
    if ((yeni || sifre.value) && sifre.value.length < 6) throw new Error('Şifre en az 6 karakter olmalı');
    if (sifre.value !== sifre2.value) throw new Error('Şifreler aynı değil');
    const isaretli = kutular.filter(([, kt]) => kt.checked).map(([a]) => a);
    if (yetki.value !== 'yonetici' && !isaretli.length) throw new Error('En az bir ekran seçin');
    await api('/api/kullanicilar', { ad: yeni ? ad.value.trim() : k.ad, sifre: sifre.value, yetki: yetki.value, ekranlar: isaretli.length === kutular.length ? '' : isaretli.join(',') });
    if (ilk && OTURUM.yerel) { bildir('Kullanıcı kaydedildi. Program artık şifre soracak.', 'iyi'); setTimeout(() => location.reload(), 1500); return; }
    bildir('Kullanıcı kaydedildi', 'iyi'); yenile(); ciz();
  } });
  await pencere(yeni ? 'Yeni Kullanıcı' : 'Kullanıcı — ' + k.ad, el('div', { class: 'form' },
    alan('Kullanıcı adı', ad), el('div', { class: 'satir2' }, alan('Şifre', sifre), alan('Şifre (tekrar)', sifre2)), alan('Yetki', yetki, ilk ? 'İlk kullanıcı yönetici olur' : null), ekranAlan), dugmeler);
}

function baglantiAdres(adres, etiket) {
  const alan = el('input', { type: 'text', readonly: true, value: adres, 'aria-label': etiket });
  const durum = el('small', { role: 'status', class: 'baglanti-kopya-durum' });
  const kopyala = async () => {
    try {
      await navigator.clipboard.writeText(adres);
      durum.textContent = 'Adres kopyalandı.';
    } catch (e) {
      alan.focus(); alan.select();
      durum.textContent = 'Adres seçildi. Kopyalama kısayolunu veya dokunmatik menüyü kullanın.';
    }
  };
  return el('div', { class: 'baglanti-adres' }, el('div', { class: 'baglanti-adres-satir' }, alan, dugme('Kopyala', kopyala)), durum);
}

function agBolumu() {
  const kap = el('section', { class: 'bolum ag-bolum' });
  const baslik = el('h2', null, 'Telefon / Ağ Erişimi');
  const durum = el('span', { role: 'status', class: 'rozet gri' }, 'Kontrol ediliyor…');
  const icerik = el('div');
  const eylemler = el('div', { class: 'dugmeler' });
  const yenileDugme = dugme('Yenile', () => yenile());
  kap.append(el('div', { class: 'bolum-ust' }, baslik, durum, eylemler), icerik);
  const yenile = async () => {
    let a;
    durum.textContent = 'Kontrol ediliyor…';
    durum.className = 'rozet gri';
    yenileDugme.disabled = true;
    eylemler.replaceChildren(yenileDugme);
    try { a = await api('/api/ag'); } catch (e) {
      durum.textContent = 'Durum alınamadı';
      icerik.replaceChildren(el('p', { class: 'hata-kutu' }, e.message));
      return;
    } finally { yenileDugme.disabled = false; }
    durum.className = 'rozet ' + (a.acik ? (a.calisiyor ? 'yesil' : 'sari') : 'gri');
    durum.textContent = a.acik ? (a.calisiyor ? 'Ağ erişimi açık' : 'Ağ erişimi başlatılamadı') : 'Ağ erişimi kapalı';
    const ts_ = OTURUM.yerel && yoneticiMi() ? await api('/api/tsServe').catch(() => null) : null;
    const adresler = (a.ipler || []).filter(ip => !(ts_ && ts_.acik && ip.startsWith('100.'))).map(ip => `https://${ip}:${a.port}/`);
    if (OTURUM.yerel && yoneticiMi()) eylemler.append(dugme(a.acik ? 'Erişimi kapat' : 'Erişimi aç', async e => {
      const dugme = e.currentTarget;
      dugme.disabled = yenileDugme.disabled = true;
      try {
        await api('/api/ag', { acik: !a.acik });
        await yenile();
      } catch (x) { bildir(x.message, 'hata'); }
      finally { dugme.disabled = yenileDugme.disabled = false; }
    }, a.acik ? 'tehlike' : 'ana'));
    const govde = [];
    if (!a.acik) {
      govde.push(el('p', { class: 'aciklama' }, 'Açıldığında aynı ağdaki telefon ve bilgisayarlar programa şifreli (HTTPS) bağlantıyla, kullanıcı girişi yaparak ulaşır. Bu bilgisayar açık ve program çalışıyor olmalıdır.'));
      if (!OTURUM.yerel) govde.push(el('p', null, 'Erişim yalnız ana bilgisayardan açılır.'));
    } else {
      if (!a.calisiyor) govde.push(el('p', { class: 'hata-kutu' }, 'Erişim açık ama bağlantı noktası başlatılamadı: ' + (a.hata || 'kullanıcı yok')));
      if (!a.duvar) govde.push(el('div', { class: 'uyari-kutu' }, el('b', null, 'Windows güvenlik duvarı: '), `${a.port} numaralı kapı için izin kuralı bulunamadı; telefon bağlanamayabilir. `,
        OTURUM.yerel ? dugme('İzin ver (yönetici onayı ister)', async () => {
          try { const r = await api('/api/duvar', {}); bildir(r.duvar ? 'Güvenlik duvarı izni eklendi' : 'Kural eklenemedi', r.duvar ? 'iyi' : 'hata'); yenile(); } catch (e) { bildir(e.message, 'hata'); }
        }) : null));
      if (a.calisiyor) govde.push(el('div', { class: 'ag-adresler' }, adresler.length ? adresler.map(u => {
        const qr = karekodSvg(u, 168);
        const ts = /^https:\/\/100\./.test(u);
        const etiket = ts ? 'Tailscale adresi' : 'Yerel ağ adresi';
        return el('div', { class: 'ag-adres' }, el('strong', null, etiket),
          qr, baglantiAdres(u, etiket), el('a', { href: u, target: '_blank', rel: 'noopener' }, 'Adresi aç'));
      }) : el('p', null, 'Bu bilgisayarın ağ adresi bulunamadı.')));
      govde.push(el('ol', { class: 'adimlar' },
        el('li', null, 'Telefon bu bilgisayarla aynı Wi-Fi ağında olsun.'),
        el('li', null, 'Kamerayla karekodu okutun ya da adresi tarayıcıya yazın.'),
        el('li', null, '"Bağlantınız gizli değil" uyarısında ', el('b', null, 'Gelişmiş → Devam et'), ' deyin (sertifika bu bilgisayarın kendi sertifikasıdır).'),
        el('li', null, 'Kullanıcı adı ve şifreyle girin. Tarayıcı menüsünden "Ana ekrana ekle" ile uygulama gibi açabilirsiniz.')),
        a.parmakIzi ? el('p', { class: 'aciklama kucuk-yazi' }, 'Sertifika parmak izi (SHA-256): ' + a.parmakIzi.replace(/(..)(?!$)/g, '$1:')) : null);
    }
    icerik.replaceChildren(...govde);
  };
  yenile();
  return kap;
}

function yedekBolumu() {
  const kap = el('div', { class: 'bolum form' });
  const yenile = async () => {
    let a;
    try { a = await api('/api/yedekAyar'); } catch (e) { kap.replaceChildren(el('p', { class: 'hata-kutu' }, e.message)); return; }
    let sifreAcik = true;   // şifreleme kapalıysa yedek ZIP'i açık okunur: USB / OneDrive'a giden yedek için uyarı gösterilir
    try { sifreAcik = !!(await api('/api/sifreleme')).acik; } catch (e) { }
    const hedef = el('input', { type: 'text', value: a.hedef || '', placeholder: 'Örn. E:\\YEDEK  ya da  C:\\Users\\…\\OneDrive\\Hesap Defteri Yedek', disabled: !OTURUM.yerel });
    const sakla = el('input', { type: 'text', inputmode: 'numeric', class: 'sayi kisa', value: String(a.sakla || 30), disabled: !OTURUM.yerel });
    kap.replaceChildren(el('div', { class: 'bolum-ust' }, el('h2', null, 'Yedek'),
      el('div', { class: 'dugmeler' },
        OTURUM.yerel ? dugme('Kaydet', async () => { try { await api('/api/yedekAyar', { hedef: hedef.value.trim(), sakla: parseInt(sakla.value, 10) || 30 }); bildir('Yedek ayarı kaydedildi', 'iyi'); yenile(); } catch (e) { bildir(e.message, 'hata'); } }) : null,
        dugme('Şimdi yedekle', async () => { try { const r = await api('/api/yedek', {}); bildir(r.hedefHata ? r.hedefHata : 'Yedek alındı', r.hedefHata ? 'hata' : 'iyi'); yenile(); } catch (e) { bildir(e.message, 'hata'); } }, 'ana'))),
    el('p', { class: 'aciklama' }, 'Program her gün kendiliğinden bütün verinin ZIP yedeğini alır (bilgisayar ve program açıkken). Hedef klasör verirseniz yedek oraya da kopyalanır — USB bellek ya da OneDrive klasörü seçin ki bilgisayar bozulsa da veri kaybolmasın.'),
    !sifreAcik ? el('div', { class: 'hata-kutu' }, '⚠ Veri şifreleme KAPALI: yedek dosyaları şifresiz ZIP olarak durur; USB bellek ya da OneDrive kaybolur / ele geçerse müşteri ve finans kayıtları okunabilir. ',
      el('a', { href: '#ayarlar/veri/sifre' }, 'Şifrelemeyi aç →'), ' (yedekler de şifreli alınır; parolayı yazıp saklayın — kaybolursa yedek açılmaz).') : null,
    el('div', { class: 'satir2' }, alan('Hedef klasör (USB / OneDrive)', hedef, a.hedef ? (a.hedefVar ? 'Klasöre ulaşılıyor ✓' : '⚠ Klasöre şu an ulaşılamıyor (USB takılı mı?)') : 'Boş: yalnız bu bilgisayardaki YEDEK klasörüne alınır'),
      alan('Kaç yedek saklansın', sakla)),
    el('p', null, 'Son yedek: ', el('b', null, a.son || 'henüz yok'), a.hedefHata ? el('span', { class: 'eksi' }, ' — ' + a.hedefHata) : ''),
    a.liste.length ? el('details', null, el('summary', null, 'Bu bilgisayardaki yedekler (' + a.klasor + ')'),
      el('ul', { class: 'yedek-liste' }, a.liste.map(x => el('li', null, el('span', null, yedekAdOku(x.ad) + ' · ' + (x.boyut / 1024 / 1024).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' MB'),
        OTURUM.yerel ? dugme('Geri yükle', () => geriYukle({ dosya: x.ad }, yedekAdOku(x.ad))) : null)))) : null,
    OTURUM.yerel ? el('div', { class: 'dugmeler' }, dugme('Başka yerden yedek yükle (USB)…', () => {
      const d = el('input', { type: 'file', accept: '.zip' });
      d.onchange = () => {
        const f = d.files[0]; if (!f) return;
        if (f.size > 70 * 1024 * 1024) { bildir('Dosya çok büyük (70 MB üstü)', 'hata'); return; }
        const r = new FileReader();
        r.onload = () => geriYukle({ icerik: String(r.result).split(',')[1] }, f.name);
        r.readAsDataURL(f);
      };
      d.click();
    })) : null);
  };
  yenile();
  return kap;
}
function yedekAdOku(ad) {
  const m = /(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})/.exec(ad);
  return m ? `${m[3]}.${m[2]}.${m[1]} ${m[4]}:${m[5]}` + (ad.startsWith('yuklenen') ? ' (yüklenen)' : '') : ad;
}
async function geriYukle(istek, ad) {
  if (!(await onay('"' + ad + '" yedeği geri yüklenecek. BÜTÜN FİRMALARIN şu anki kayıtları bu yedektekilerle DEĞİŞTİRİLİR. ' +
    'Önce şu anki verinin yedeği kendiliğinden alınır (gerekirse ona geri dönebilirsiniz). Devam edilsin mi?', 'Geri yükle', true))) return;
  try {
    const r = await api('/api/geriYukle', istek);
    await onay('Geri yükleme tamamlandı (' + r.tablo + ' tablo). Önceki veri şu yedekte saklandı: ' + yedekAdOku(String(r.oncekiYedek || '').split(/[\\/]/).pop()) +
      (r.kilitli ? '. Yedek şifreli: program veri parolasını soracak.' : '') + ' Program yeniden açılıyor.', 'Tamam');
    location.reload();
  } catch (e) { bildir(e.message, 'hata'); }
}

const TABLO_ADI = { cariler: 'Cariler', hesaplar: 'Kasa / banka hesapları', belgeler: 'Faturalar / belgeler', hareketler: 'Tahsilat / ödeme / virman',
  urunler: 'Ürün / hizmet', depolar: 'Depolar', stokHareketleri: 'Stok hareketleri', teklifler: 'Teklif / sipariş', ayar: 'Ayarlar' };
function gunlukBolumu() {
  const kap = el('div', { class: 'bolum' });
  const ac = async () => {
    let d; try { d = await api('/api/gunluk?firma=' + encodeURIComponent(FIRMA)); } catch (e) { kap.replaceChildren(el('p', { class: 'hata-kutu' }, e.message)); return; }
    const satirlar = (d.satirlar || []).map(s => { const p = s.split('|'); return { zaman: p[0], kim: p[1], ip: p[2], tablo: p[3], sayi: p[4] }; }).reverse();
    kap.replaceChildren(el('div', { class: 'bolum-ust' }, el('h2', null, 'İşlem Günlüğü'), dugme('Yenile', ac)),
      el('p', { class: 'aciklama' }, 'Bu firmada yapılan son kayıt değişiklikleri: kim, ne zaman, hangi bölüm (son 300). Kaydın içeriği günlüğe yazılmaz.'),
      satirlar.length ? tablo({ kolonlar: [{ ad: 'Zaman', al: r => r.zaman }, { ad: 'Kullanıcı', al: r => r.kim }, { ad: 'Bölüm', al: r => TABLO_ADI[r.tablo] || r.tablo },
        { ad: 'Adres', al: r => r.ip }], satirlar }) : el('p', null, 'Henüz kayıt yok.'));
  };
  kap.append(el('div', { class: 'bolum-ust' }, el('h2', null, 'İşlem Günlüğü'), dugme('Göster', ac)));
  return kap;
}

function sifreBolumu() {
  const kap = el('div', { class: 'bolum form' });
  const yenile = async () => {
    let d; try { d = await api('/api/sifreleme'); } catch (e) { kap.replaceChildren(el('p', { class: 'hata-kutu' }, e.message)); return; }
    const p1 = el('input', { type: 'password', autocomplete: 'new-password', placeholder: 'En az 8 karakter' }), p2 = el('input', { type: 'password', autocomplete: 'new-password' });
    kap.replaceChildren(el('h2', null, 'Veri Şifreleme ', d.acik ? el('span', { class: 'rozet yesil' }, 'Açık') : el('span', { class: 'rozet gri' }, 'Kapalı')),
      el('p', { class: 'aciklama' }, 'Açıkken cari, fatura ve kasa kayıtları diskte AES-256 ile şifreli durur; dosyalar ya da yedekler kopyalansa da parola olmadan okunamaz (KVKK). Bu bilgisayarda veri parolası sorulmaz. Veri başka bilgisayara taşınırsa parola istenir.'),
      el('p', { class: 'uyari-kutu' }, el('b', null, 'Parolayı kaybederseniz veri açılamaz. '), 'Parolayı güvenli bir yere yazın.'),
      !OTURUM.yerel ? el('p', null, 'Şifreleme yalnız ana bilgisayardan açılıp kapatılır.') :
      el('div', null, el('div', { class: 'satir2' }, alan(d.acik ? 'Kapatmak için veri parolası' : 'Veri parolası', p1), d.acik ? el('span') : alan('Parola (tekrar)', p2)),
        dugme(d.acik ? 'Şifrelemeyi kapat' : 'Şifrelemeyi aç', async () => {
          try {
            if (!d.acik && p1.value.length < 8) throw new Error('Parola en az 8 karakter olmalı');
            if (!d.acik && p1.value !== p2.value) throw new Error('Parolalar aynı değil');
            if (!(await onay(d.acik ? 'Bütün veri şifresiz hâle getirilecek. Devam edilsin mi?' : 'Bütün veri bu parolayla şifrelenecek. Parolayı kaybederseniz veri açılamaz. Devam edilsin mi?', d.acik ? 'Kapat' : 'Şifrele', !d.acik))) return;
            const r = await api('/api/sifreleme', d.acik ? { kapat: true, parola: p1.value } : { parola: p1.value });
            bildir(r.acik ? 'Veri şifrelendi (' + r.dosya + ' tablo)' : 'Şifreleme kapatıldı', 'iyi'); yenile();
          } catch (e) { bildir(e.message, 'hata'); }
        }, d.acik ? 'tehlike' : 'ana'),
        d.acik ? el('details', { class: 'parola-degis' }, el('summary', null, 'Parolayı değiştir'), (() => {
          const e = el('input', { type: 'password', autocomplete: 'current-password', placeholder: 'Şu anki parola' });
          const y1 = el('input', { type: 'password', autocomplete: 'new-password', placeholder: 'En az 8 karakter' }), y2 = el('input', { type: 'password', autocomplete: 'new-password' });
          return el('div', { class: 'form' }, el('div', { class: 'satir3' }, alan('Şu anki parola', e), alan('Yeni parola', y1), alan('Yeni parola (tekrar)', y2)),
            el('p', { class: 'aciklama' }, 'Değiştirmeden önce kendiliğinden tam yedek alınır. Eski yedekler ESKİ parolayla açılır.'),
            dugme('Parolayı değiştir', async () => {
              try {
                if (y1.value.length < 8) throw new Error('Yeni parola en az 8 karakter olmalı');
                if (y1.value !== y2.value) throw new Error('Yeni parolalar aynı değil');
                const r = await api('/api/sifreleme', { degistir: true, parola: e.value, yeni: y1.value });
                bildir('Parola değiştirildi (' + r.dosya + ' tablo yeniden şifrelendi)', 'iyi'); yenile();
              } catch (x) { bildir(x.message, 'hata'); }
            }, 'ana'));
        })()) : null));
  };
  yenile();
  return kap;
}

let LISANS = null;
async function lisansYukle() { try { LISANS = await api('/api/lisans'); } catch (e) { LISANS = null; } return LISANS; }
function lisansBolumu() {
  const kap = el('div', { class: 'bolum form' });
  (async () => {
    const d = await lisansYukle();
    if (!d) { kap.replaceChildren(el('p', { class: 'hata-kutu' }, 'Lisans bilgisi alınamadı')); return; }
    const anahtar = el('input', { type: 'text', autocomplete: 'off', placeholder: 'HD2-…' });
    const durumMetin = { gelistirme: ['Geliştirme kopyası', 'gri', 'Bu klasörde lisans denetimi yapılmaz.'],
      deneme: ['Deneme sürümü', 'sari', d.kalan + ' gün kaldı. Süre bitince kayıtlar görünür ama yeni kayıt girilemez.'],
      lisansli: ['Lisanslı', 'yesil', (d.firma || '') + ' · seri ' + (d.seri || '') + (d.bitis ? ' · bitiş ' + tarihG(d.bitis) : ' · süresiz')],
      baskaMakine: window.CEP ? ['Başka cihazın lisansı', 'kirmizi', 'Girilen lisans başka bir cihaz için üretilmiş (' + (d.lisansMakine || '') + '). Kayıtlar okunabilir; yeni kayıt için bu telefonun koduyla lisans isteyin.'] : ['Başka bilgisayarın lisansı', 'kirmizi', 'Girilen lisans başka bir bilgisayar için üretilmiş (lisanstaki makine kodu ' + (d.lisansMakine || '') + '). Kayıtlar okunabilir; yeni kayıt için bu bilgisayarın makine koduyla lisans isteyin.'],
      bitti: ['Süre doldu', 'kirmizi', d.bitis ? 'Lisans bitişi ' + tarihG(d.bitis) + '. Yeni kayıt için lisansı yenileyin.' : 'Deneme süresi bitti. Yeni kayıt için lisans anahtarı girin.'] }[d.iptal ? '' : d.durum] ||
      (d.iptal ? ['İptal edildi', 'kirmizi', d.iptal + ' Kayıtlar görünür; ekleme, değiştirme ve silme yapılamaz.'] : ['?', 'gri', '']);
    const merkezSatir = d.merkez ? el('p', { class: 'aciklama' }, (window.CEP ? 'Lisans internet varken kendiliğinden doğrulanır; satıcınız lisansı uzaktan açabilir.' : 'Lisans internetten 7 günde bir doğrulanır.') + ' Son doğrulama: ', el('b', null, d.merkezKontrol ? tarihG(d.merkezKontrol) : 'henüz yapılmadı'), '. ',
      yoneticiMi() ? dugme('Şimdi doğrula', async e => {
        const b = e && e.currentTarget; if (b) b.disabled = true;
        try {
          await api('/api/lisans', { merkez: true });
          let s = null;
          for (let i = 0; i < 40; i++) { await new Promise(r => setTimeout(r, 1000)); s = await api('/api/lisans'); if (!s.merkezSuruyor) break; }
          LISANS = s; await lisansSerit(); ciz();
          if (s.merkezSuruyor) bildir('Doğrulama sürüyor, biraz sonra yeniden bakın', 'bilgi');
          else if (s.merkezHata) bildir('Lisans doğrulanamadı — internet bağlantısını kontrol edip yeniden deneyin', 'hata');
          else bildir('Lisans doğrulandı', 'iyi');
        }
        catch (x) { bildir(x.message, 'hata'); if (b) b.disabled = false; }
      }) : null,
      el('br'), el('small', null, window.CEP ? 'Doğrulamada yurt dışındaki lisans sunucusuna gönderilenler: firma unvanı, telefon, e-posta, adres, il, vergi dairesi, 10 haneli vergi no; program sürümü, kurulum kimliği, ilk kullanım tarihi, cihaz kodu; lisanstaki ad, lisans bitişi ve lisans anahtarı (imzası doğrulansın diye). TC kimlik no, cari, fatura, tutar ve belge ekleri gönderilmez. Birden çok firma varsa listedeki ilk firmanın bilgisi gider.' : 'Doğrulamada yurt dışındaki lisans sunucusuna gönderilenler: firma unvanı, telefon, e-posta, adres, il, vergi dairesi, 10 haneli vergi no; program sürümü, kurulum kimliği, kurulum tarihi, makine kodu; lisanstaki ad, lisans bitişi ve lisans anahtarı (imzası doğrulansın diye). TC kimlik no, cari, fatura, tutar ve belge ekleri gönderilmez. Birden çok firma varsa listedeki ilk firmanın bilgisi gider. Veri şifreleme açıksa firma bilgileri gönderilmez, yalnız lisanstaki ad ve lisans bilgileri gider.')) : null;
    const makineSatir = d.makine ? el('p', { class: 'makine-kodu' }, window.CEP ? 'Bu telefonun cihaz kodu: ' : 'Bu bilgisayarın makine kodu: ', el('b', null, d.makine), ' ',
      dugme('Kopyala', async () => { try { await navigator.clipboard.writeText(d.makine); } catch (e) { /* */ } bildir('Kod kopyalandı', 'iyi'); }),
      el('small', null, ' — lisans isterken bu kodu bildirin; lisans yalnız bu ' + (window.CEP ? 'telefonda' : 'bilgisayarda') + ' geçer.')) : null;
    kap.replaceChildren(el('h2', null, 'Lisans ', el('span', { class: 'rozet ' + durumMetin[1] }, durumMetin[0])), el('p', { class: 'aciklama' }, durumMetin[2]), makineSatir, merkezSatir,
      d.durum === 'gelistirme' || !yoneticiMi() ? '' : el('div', { class: 'satir2' }, alan('Lisans anahtarı', anahtar),
        el('div', { style: 'align-self:end' }, dugme('Lisansı gir', async () => {
          try { const r = await api('/api/lisans', { anahtar: anahtar.value }); LISANS = r; bildir('Lisans kaydedildi: ' + (r.firma || ''), 'iyi'); ciz(); lisansSerit(); }
          catch (e) { bildir(e.message, 'hata'); }
        }, 'ana'))));
  })();
  return kap;
}
async function lisansSerit() {
  const d = LISANS || await lisansYukle();
  if (d) lisansIptalUygula(d.iptal);
  let s = document.getElementById('lisansSerit');
  const goster = d && !d.iptal && (d.merkezGecikme || d.durum === 'bitti' || d.durum === 'baskaMakine' || (d.durum === 'deneme' && d.kalan <= 7) || (d.durum === 'lisansli' && d.kalan <= 15));
  if (!goster) { if (s) s.remove(); return; }
  if (!s) { s = el('div', { id: 'lisansSerit', class: 'lisans-serit' }); document.getElementById('icerik').before(s); }
  const sureli = d.durum === 'bitti' || d.durum === 'baskaMakine' || d.kalan <= 15;
  const gecikme = d.merkezGecikme ? 'Lisans ' + d.merkezGecikme + ' gündür doğrulanamadı — ' + (window.CEP ? 'telefonu' : 'bilgisayarı') + ' internete bağlayın. ' : '';
  if (gecikme && !sureli) { s.replaceChildren(gecikme + 'Program çalışmaya devam eder.'); return; }
  s.replaceChildren(gecikme, d.durum === 'baskaMakine' ? 'Lisans başka bir cihaza ait — kayıtlar okunabilir, yeni kayıt girilemez. ' : d.durum === 'bitti' ? 'Lisans / deneme süresi doldu — kayıtlar okunabilir, yeni kayıt girilemez. ' : (d.durum === 'deneme' ? 'Deneme sürümü: ' + d.kalan + ' gün kaldı. ' : 'Lisansın bitmesine ' + d.kalan + ' gün kaldı. '),
    el('a', { href: '#ayarlar/program/lisans' }, 'Lisans gir'));
}
setTimeout(lisansSerit, 1500);
setInterval(() => { if (FIRMA && !CEVRIMDISI && !document.hidden) { LISANS = null; lisansSerit(); } }, 30 * 60000);   // merkezden iptal / açılma program açıkken de görünsün
