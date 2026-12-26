'use strict';

const STOK_TUR_AD = { giris: 'Giriş', cikis: 'Çıkış', transfer: 'Transfer', sayim: 'Sayım farkı', satis: 'Satış', iade: 'İade (tedarikçiye)', alis: 'Alış faturası' };
const depoAd = id => { const d = bul('depolar', id); return d ? d.ad : '—'; };
const depoSecenek = () => DB.depolar.filter(d => !d.arsiv).map(d => ({ d: d._id, a: d.ad }));
const mikYaz = n => (H.mik(n) || 0).toLocaleString('tr-TR', { maximumFractionDigits: 4 });
const urunAd = id => { const u = bul('urunler', id); return u ? u.ad : '—'; };

async function depoHazirla() {
  if (DB.depolar.some(d => !d.arsiv)) return;
  await kayitYaz('depolar', { ad: 'Merkez Depo', varsayilan: true });
}

const STOK_SEKME = [{ ad: 'durum', baslik: 'Stok Durumu' }, { ad: 'hareket', baslik: 'Hareketler' }, { ad: 'karlilik', baslik: 'Ürün Kârlılığı' }, { ad: 'parti', baslik: 'Partiler' }, { ad: 'depolar', baslik: 'Depolar' }];
EKRANLAR.stok = {
  ciz(k, sekme, depoId) {
    const s = STOK_SEKME.find(x => x.ad === sekme) || STOK_SEKME[0];
    const yazabilir = !izleyiciMi(), urunVar = DB.urunler.some(H.stokTakipli);
    const hareketAc = tur => stokHareketForm({ tur, depoId: $('#stokDepoSecimi', k)?.value || '' });
    const islemler = yazabilir && urunVar ? [dugme('Çıkış', () => hareketAc('cikis')),
      DB.depolar.filter(d => !d.arsiv).length > 1 ? dugme('Transfer', () => hareketAc('transfer')) : null, dugme('Sayım', sayimForm)] : [];
    const ana = yazabilir ? s.ad === 'depolar' ? dugme('+ Yeni depo', () => depoForm({}), 'ana')
      : urunVar ? dugme('+ Stok girişi', () => hareketAc('giris'), 'ana') : null : null;
    k.append(calismaBaslik('Stok & Depo', { simge: 'depo', alt: 'Depo bazında stok, hareket ve sayım takibi', ana, islemler }),
      calismaSekmeleri('Stok bölümleri', STOK_SEKME.map(x => ['stok/' + x.ad, x.baslik]), 'stok/' + s.ad));
    const kap = el('div', { class: 'stok-icerik' }); k.append(kap);
    if (!urunVar && s.ad === 'durum') kap.append(el('p', { class: 'uyari-kutu' }, 'Henüz stok takipli ürün yok.',
      ekranIzinli('urunler') ? el('a', { class: 'dugme', href: '#urunler' }, 'Ürün / Hizmet') : null));
    STOK_CIZ[s.ad](kap, depoId);
  }
};

const kritikStokta = (urun, miktar) => urun.kritikStok != null && urun.kritikStok !== '' && miktar <= +urun.kritikStok;

const STOK_CIZ = {
  durum(k, depoId) {
    const dur = H.stokDurumu(DB), depolar = DB.depolar.filter(d => !d.arsiv);
    const ara = el('input', { type: 'search', placeholder: 'Ürün, kod veya barkod' });
    const depo = secim(depoSecenek(), '', 'Tüm depolar');
    depo.id = 'stokDepoSecimi';
    const durum = secim([{ d: 'kritik', a: 'Kritik toplam' }, { d: 'bos', a: 'Stok yok' }, { d: 'eksi', a: 'Negatif stok' }], '', 'Tüm seviyeler');
    const stokFiltre = hizliSecenekler('Stok seviyesi', [...durum.options].map(o => [o.value, o.text]), durum);
    const ozet = el('div', { class: 'kartlar kucuk calisma-kartlar' });
    const sayi = el('span', { class: 'liste-sayi', role: 'status' });
    const urunler = () => {
      const a = kucuk(ara.value.trim());
      return DB.urunler.filter(u => H.stokTakipli(u) && (!a || kucuk([u.ad, u.kod, u.barkod].join(' ')).includes(a)))
        .map(u => {
          const x = dur.get(u._id);
          const mevcut = depo.value ? x.depolar[depo.value] || 0 : x.toplam;
          return { u, ...x, mevcut, deger: depo.value ? H.kurus(Math.max(mevcut, 0) * x.ortMaliyet) : x.deger };
        })
        .filter(r => (durum.value !== 'kritik' || kritikStokta(r.u, r.toplam)) &&
          (durum.value !== 'bos' || r.mevcut === 0) && (durum.value !== 'eksi' || r.mevcut < 0))
        .sort((x, y) => x.u.ad.localeCompare(y.u.ad, 'tr'));
    };
    const kolonlar = [{ ad: 'Kod', al: r => r.u.kod || '' }, { ad: 'Ürün', al: r => r.u.ad, sinif: 'uzun', mobil: 'mobil-kimlik' }, { ad: 'Birim', al: r => r.u.birim || '' }]
      .concat(depolar.length > 1 ? depolar.map(d => ({ ad: d.ad, al: r => r.depolar[d._id] || 0, ciz: r => mikYaz(r.depolar[d._id] || 0), sinif: 'sag', mobil: 'mobil-ayrinti' })) : [])
      .concat([
        { ad: 'Stok', al: r => r.mevcut, ciz: r => el('b', { class: r.mevcut < 0 ? 'eksi' : '' }, mikYaz(r.mevcut)), sinif: 'sag' },
        { ad: 'Kritik eşik', al: r => r.u.kritikStok ?? '', ciz: r => r.u.kritikStok != null && r.u.kritikStok !== '' ? mikYaz(r.u.kritikStok) : '', sinif: 'sag', mobil: 'mobil-ayrinti' },
        { ad: 'Seviye', al: r => r.mevcut < 0 ? 'Negatif' : r.mevcut === 0 ? 'Stok yok' : kritikStokta(r.u, r.toplam) ? 'Kritik toplam' : 'Normal',
          ciz: r => r.mevcut < 0 ? el('span', { class: 'rozet kirmizi' }, 'Negatif')
            : r.mevcut === 0 ? el('span', { class: 'rozet gri' }, 'Stok yok')
              : kritikStokta(r.u, r.toplam) ? el('span', { class: 'rozet sari' }, 'Kritik toplam') : 'Normal' },
        { ad: 'Ort. maliyet', al: r => r.ortMaliyet, tur: 'para', mobil: 'mobil-ayrinti' },
        { ad: 'Stok değeri', al: r => r.deger, tur: 'paraK', toplam: true },
      ]);
    const depoYolYaz = () => history.replaceState(null, '', '#stok/durum' + (depo.value ? '/' + encodeURIComponent(depo.value) : ''));
    let t;
    const suzgec = listeSuzgeci('stok/durum', [['Stok seviyesi', durum, stokFiltre.gorunum], ['Ara', ara], ['Depo', depo]],
      () => { stokFiltre.guncelle(); t?.firstChild._yenile(urunler()); }, depoYolYaz);
    if (depoId && depolar.some(d => d._id === depoId)) {
      depo.value = depoId;
      depo.dispatchEvent(new Event('change'));
    }
    depo.addEventListener('change', depoYolYaz);
    stokFiltre.guncelle();
    t = tablo({ kolonlar, satirlar: urunler(), satirTik: r => git('stokurun/' + r.u._id + (depo.value ? '/' + encodeURIComponent(depo.value) : '')),
      satirSinif: r => r.mevcut < 0 || kritikStokta(r.u, r.toplam) ? 'gecikti' : '', bos: 'Bu filtrelere uyan ürün yok.', gorunenDegisti: s => {
        const kritik = s.filter(r => kritikStokta(r.u, r.toplam)).length;
        const etiket = s.length + ' ürün';
        if (sayi.textContent !== etiket) sayi.textContent = etiket;
        ozet.replaceChildren(ozetKart('Stok değeri', paraK(s.reduce((x, r) => x + r.deger, 0)) + ' ₺', depo.value ? depoAd(depo.value) : 'Tüm depolar', '', null, 'depo'),
          ozetKart('Stok takipli ürün', String(s.length), '', '', null, 'kutu'),
          ozetKart('Kritik seviyede', String(kritik), 'Tüm depolardaki toplam stoka göre', kritik ? 'uyari' : '',
            kritik && durum.value !== 'kritik' ? () => stokFiltre.sec('kritik') : null, 'saat'));
      } });
    t.classList.add('calisma-liste');
    k.append(ozet, suzgec, el('div', { class: 'liste-ust bolum-ust' }, el('h2', null, 'Stok listesi'), sayi,
      dugme('Excel', () => csvIndir('stok-durumu' + (depo.value ? '-' + depoAd(depo.value) : ''), kolonlar, urunler()))), t);
  },

  hareket(k) {
    const g = bugun();
    const bas = el('input', { type: 'date', value: g.slice(0, 4) + '-01-01' }), bit = el('input', { type: 'date', value: g });
    const hizliTarih = hizliTarihAraligi(bas, bit, g, { bugunDahil: false, yilDahil: true });
    const depo = secim(depoSecenek(), '', 'Tüm depolar'), turSec = secim(Object.entries(STOK_TUR_AD).map(([d, a]) => ({ d, a })), '', 'Tüm hareketler');
    const kolonlar = [
      { ad: 'Tarih', al: r => r.tarih, tur: 'tarih' }, { ad: 'Hareket', al: r => STOK_TUR_AD[r.tur] || r.tur },
      { ad: 'Belge', al: r => r.no || '' }, { ad: 'Ürün', al: r => urunAd(r.urunId), sinif: 'uzun', mobil: 'mobil-kimlik' }, { ad: 'Depo', al: r => depoAd(r.depoId) },
      { ad: 'Giriş', al: r => r.miktar > 0 ? r.miktar : '', ciz: r => r.miktar > 0 ? mikYaz(r.miktar) : '', sinif: 'sag' },
      { ad: 'Çıkış', al: r => r.miktar < 0 ? -r.miktar : '', ciz: r => r.miktar < 0 ? mikYaz(-r.miktar) : '', sinif: 'sag' },
      { ad: 'Açıklama', al: r => r.aciklama || (r.cariId ? cariAd(r.cariId) : ''), sinif: 'uzun' },
    ];
    const ara = el('input', { type: 'search', placeholder: 'Ürün, belge veya açıklama' }), uyari = tarihAraligiUyarisi();
    const hareketler = H.stokHareketleri(DB).reverse();
    const satirlar = () => {
      const a = kucuk(ara.value.trim());
      return hareketler.filter(h => (!bas.value || h.tarih >= bas.value) && (!bit.value || h.tarih <= bit.value) &&
        (!depo.value || h.depoId === depo.value) && (!turSec.value || h.tur === turSec.value) &&
        (!a || kucuk([urunAd(h.urunId), h.no, h.aciklama, cariAd(h.cariId)].join(' ')).includes(a)));
    };
    const excel = dugme('Excel', () => csvIndir('stok-hareketleri', kolonlar, satirlar())), sayi = el('span', { class: 'liste-sayi', role: 'status' });
    const yenile = () => {
      hizliTarih.guncelle();
      excel.disabled = !tarihAraligiGecerli(bas, bit, uyari);
      t.firstChild._yenile(excel.disabled ? [] : satirlar());
    };
    const suzgec = listeSuzgeci('stok/hareket', [['Ara', ara], ['Depo', depo], ['Tür', turSec], ['Başlangıç', bas], ['Bitiş', bit]], yenile);
    suzgec.prepend(hizliTarih.gorunum);
    const t = tablo({ kolonlar, satirlar: [], satirTik: stokKaynakAc, bos: 'Bu filtrelere uyan hareket yok.', gorunenDegisti: s => {
      const etiket = s.length + ' hareket'; if (sayi.textContent !== etiket) sayi.textContent = etiket;
    } });
    t.classList.add('calisma-liste');
    k.append(suzgec, uyari, el('div', { class: 'liste-ust bolum-ust' }, el('h2', null, 'Stok hareketleri'), sayi, excel), t);
    yenile();
  },

  karlilik(k) {
    const g = bugun();
    const bas = el('input', { type: 'date', value: g.slice(0, 4) + '-01-01' }), bit = el('input', { type: 'date', value: g });
    const hizliTarih = hizliTarihAraligi(bas, bit, g, { bugunDahil: false, yilDahil: true });
    const ozet = el('div', { class: 'kartlar kucuk calisma-kartlar' }), uyari = tarihAraligiUyarisi();
    const kolonlar = [{ ad: 'Ürün', al: r => urunAd(r.id), sinif: 'uzun', mobil: 'mobil-kimlik' }, { ad: 'Satılan', al: r => r.miktar, ciz: r => mikYaz(r.miktar) + ' ' + ((bul('urunler', r.id) || {}).birim || ''), sinif: 'sag' },
      { ad: 'Satış (KDV hariç)', al: r => r.satis, tur: 'paraK', toplam: true }, { ad: 'Maliyet', al: r => r.maliyet, tur: 'paraK', toplam: true },
      { ad: 'Brüt kâr', al: r => r.kar, tur: 'paraK', toplam: true }, { ad: 'Kâr %', al: r => r.satis ? Math.round(r.kar * 1000 / r.satis) / 10 : 0, ciz: r => r.satis ? '%' + (Math.round(r.kar * 1000 / r.satis) / 10).toLocaleString('tr-TR') : '', sinif: 'sag' }];
    let satirlar = [];
    const excel = dugme('Excel', () => csvIndir('urun-karliligi', kolonlar, satirlar));
    const t = tablo({ kolonlar, satirlar, satirTik: r => git('stokurun/' + r.id), bos: 'Bu dönemde ürün satışı yok.', gorunenDegisti: s => {
      const top = s.reduce((a, r) => ({ satis: a.satis + r.satis, kar: a.kar + r.kar }), { satis: 0, kar: 0 });
      ozet.replaceChildren(ozetKart('Ürün satışı', paraK(top.satis) + ' ₺'), ozetKart('Brüt kâr', paraK(top.kar) + ' ₺', top.satis ? '%' + (Math.round(top.kar * 1000 / top.satis) / 10).toLocaleString('tr-TR') : '', top.kar < 0 ? 'eksi' : ''));
    } });
    t.classList.add('calisma-liste');
    const yenile = () => {
      hizliTarih.guncelle();
      excel.disabled = !tarihAraligiGecerli(bas, bit, uyari);
      satirlar = excel.disabled ? [] : [...H.urunKarlilik(DB, bas.value, bit.value)].map(([id, x]) => ({ id, ...x })).sort((a, b) => b.kar - a.kar);
      t.firstChild._yenile(satirlar);
    };
    const suzgec = listeSuzgeci('stok/karlilik', [['Başlangıç', bas], ['Bitiş', bit]], yenile);
    suzgec.prepend(hizliTarih.gorunum);
    k.append(suzgec, uyari, ozet,
      el('p', { class: 'aciklama' }, 'Maliyet, ağırlıklı ortalama alış maliyetidir. Alış hareketi bulunmayan ürünlerde karttaki alış fiyatı kullanılır.'),
      el('div', { class: 'liste-ust bolum-ust' }, el('h2', null, 'Ürün kârlılığı'), excel), t);
    yenile();
  },

  depolar(k) {
    const dur = H.stokDurumu(DB);
    const kolonlar = [{ ad: 'Depo', mobil: 'mobil-kimlik', al: d => d.ad + (d.varsayilan ? ' (varsayılan)' : '') + (d.arsiv ? ' (kapalı)' : '') }, { ad: 'Adres', al: d => d.adres || '', sinif: 'uzun' },
      { ad: 'Ürün çeşidi', al: d => [...dur.values()].filter(x => (x.depolar[d._id] || 0) > 0).length, sinif: 'sag' },
      { ad: 'Stok değeri', al: d => [...dur.values()].reduce((t, x) => t + H.kurus(Math.max(x.depolar[d._id] || 0, 0) * x.ortMaliyet), 0), tur: 'paraK', toplam: true }];
    const durum = secim([{ d: 'tum', a: 'Tüm depolar' }, { d: 'kapali', a: 'Kapalı depolar' }], '', 'Açık depolar');
    const depoFiltre = hizliSecenekler('Depo durumu', [...durum.options].map(o => [o.value, o.text]), durum);
    const ara = el('input', { type: 'search', placeholder: 'Depo adı veya adres' });
    const sayi = el('span', { class: 'liste-sayi', role: 'status' });
    const satirlar = () => {
      const a = kucuk(ara.value.trim());
      return DB.depolar.filter(d => (durum.value === 'tum' || !!d.arsiv === (durum.value === 'kapali')) &&
        (!a || kucuk([d.ad, d.adres].join(' ')).includes(a)));
    };
    const suzgec = listeSuzgeci('stok/depolar', [['Depo durumu', durum, depoFiltre.gorunum], ['Ara', ara]],
      () => { depoFiltre.guncelle(); t.firstChild._yenile(satirlar()); });
    depoFiltre.guncelle();
    const islemler = { ad: 'İşlemler', mobil: 'mobil-islemler', ciz: d => !d.arsiv
      ? el('a', { class: 'dugme calisma-liste-baglanti', href: '#stok/durum/' + encodeURIComponent(d._id) }, 'Stokları gör') : '' };
    const t = tablo({ kolonlar: [...kolonlar, islemler], satirlar: satirlar(), satirTik: izleyiciMi() ? null : depoForm,
      bos: 'Bu filtrelere uyan depo yok.', gorunenDegisti: s => {
        const etiket = s.length + ' depo'; if (sayi.textContent !== etiket) sayi.textContent = etiket;
      } });
    t.classList.add('calisma-liste');
    k.append(suzgec, el('div', { class: 'liste-ust bolum-ust' }, el('h2', null, 'Depo listesi'), sayi,
      dugme('Excel', () => csvIndir('depolar', kolonlar, satirlar()))), t);
  },
};

function stokKaynakAc(r) {
  if (!r.kaynak) return;
  if (r.kaynak.tablo === 'belgeler') { const b = bul('belgeler', r.kaynak.id); if (b) belgeForm(b); }
  else { const h = bul('stokHareketleri', r.kaynak.id); if (h) stokHareketForm(h); }
}

EKRANLAR.stokurun = {
  menu: 'stok',
  ciz(k, id, depoId, kaynak) {
    const u = bul('urunler', id);
    if (!u) { git('stok'); return; }
    const depo = secim(DB.depolar.map(d => ({ d: d._id, a: d.ad + (d.arsiv ? ' (kapalı)' : '') })), depoId || '', 'Tüm depolar');
    const urunden = kaynak === 'urunler' && ekranIzinli('urunler');
    const geri = el('a', { class: 'calisma-geri' }, urunden ? '← Ürün / Hizmet' : '← Stok');
    const d = H.stokDurumu(DB).get(u._id) || { toplam: 0, ortMaliyet: 0, deger: 0, depolar: {} };
    const ozet = el('div', { class: 'kartlar kucuk calisma-kartlar' });
    const hareketler = H.stokHareketleri(DB).filter(h => h.urunId === u._id);
    const kolonlar = [{ ad: 'Tarih', al: r => r.tarih, tur: 'tarih' }, { ad: 'Hareket', mobil: 'mobil-kimlik', al: r => STOK_TUR_AD[r.tur] || r.tur }, { ad: 'Belge', al: r => r.no || '' },
      { ad: 'Depo', al: r => depoAd(r.depoId) }, { ad: 'Cari / açıklama', al: r => r.cariId ? cariAd(r.cariId) : (r.aciklama || ''), sinif: 'uzun' },
      { ad: 'Giriş', al: r => r.miktar > 0 ? r.miktar : '', ciz: r => r.miktar > 0 ? mikYaz(r.miktar) : '', sinif: 'sag' },
      { ad: 'Çıkış', al: r => r.miktar < 0 ? -r.miktar : '', ciz: r => r.miktar < 0 ? mikYaz(-r.miktar) : '', sinif: 'sag' },
      { ad: 'Kalan', al: r => r.kalan, ciz: r => mikYaz(r.kalan), sinif: 'sag' }];
    let satirlar = [];
    const yenile = () => {
      const acikDepo = DB.depolar.some(x => x._id === depo.value && !x.arsiv);
      geri.href = urunden ? '#urunler' : '#stok/durum' + (acikDepo ? '/' + encodeURIComponent(depo.value) : '');
      let kalan = 0;
      satirlar = hareketler.filter(h => !depo.value || h.depoId === depo.value).map(h => { kalan = H.mik(kalan + h.miktar); return { ...h, kalan }; }).reverse();
      const miktar = depo.value ? d.depolar[depo.value] || 0 : d.toplam, deger = depo.value ? H.kurus(Math.max(miktar, 0) * d.ortMaliyet) : d.deger;
      ozet.replaceChildren(ozetKart('Stok', mikYaz(miktar) + ' ' + (u.birim || ''), depo.value ? depoAd(depo.value) : 'Tüm depolar', miktar < 0 ? 'eksi' : '', null, 'kutu'),
        ozetKart('Ortalama maliyet', para(d.ortMaliyet) + ' ₺', '', '', null, 'grafik'), ozetKart('Stok değeri', paraK(deger) + ' ₺', '', '', null, 'depo'));
      t.firstChild._yenile(satirlar);
    };
    depo.addEventListener('change', () => {
      history.replaceState(null, '', '#stokurun/' + encodeURIComponent(id) + (depo.value || urunden ? '/' + encodeURIComponent(depo.value) : '') +
        (urunden ? '/urunler' : ''));
      yenile();
    });
    const suzgec = el('div', { class: 'suzgec liste-suzgec' }, alan('Depo', depo));
    const t = tablo({ kolonlar, satirlar, satirTik: stokKaynakAc, bos: 'Seçili depoda hareket yok.' });
    t.classList.add('calisma-liste');
    const yazabilir = !izleyiciMi();
    k.append(calismaBaslik(u.ad, { simge: 'kutu', geri,
      alt: [u.kod, u.birim].filter(Boolean).join(' · '),
      ana: yazabilir && H.stokTakipli(u) ? dugme('+ Stok girişi', () => stokHareketForm({ tur: 'giris', urunId: u._id,
        depoId: DB.depolar.some(x => x._id === depo.value && !x.arsiv) ? depo.value : '' }), 'ana') : null,
      islemler: yazabilir && ekranIzinli('urunler') ? [dugme('Ürün kartı', () => urunForm(u))] : [] }),
    ozet, suzgec, el('div', { class: 'liste-ust bolum-ust' }, el('h2', null, 'Ürün hareketleri'),
      dugme('Excel', () => csvIndir('stok-hareketleri-' + u.ad, kolonlar, satirlar))), t);
    yenile();
  }
};

function urunKutu(seciliId) {
  const id = 'su' + yeniId();
  const liste = el('datalist', { id }, DB.urunler.filter(H.stokTakipli).map(u => el('option', { value: u.ad }, u.kod || '')));
  const u = bul('urunler', seciliId);
  const k = el('input', { type: 'text', list: id, value: u ? u.ad : '', placeholder: 'Ürün adı yazın…', autocomplete: 'off' });
  const esle = () => { const x = DB.urunler.find(y => H.stokTakipli(y) && (kucuk(y.ad) === kucuk(k.value.trim()) || (y.barkod && y.barkod === k.value.trim()))); k.dataset.id = x ? x._id : ''; if (x && k.value !== x.ad) k.value = x.ad; };
  k.addEventListener('input', esle); k.addEventListener('change', esle);
  k.dataset.id = u ? u._id : '';
  return el('span', { class: 'cari-kutu' }, k, liste);
}
async function stokHareketForm(kaynak) {
  await depoHazirla();
  const yeni = !kaynak._id;
  const h = Object.assign({ tarih: bugun() }, JSON.parse(JSON.stringify(kaynak)));
  const tur = secim([{ d: 'giris', a: 'Giriş (stoğa ekle)' }, { d: 'cikis', a: 'Çıkış (fire, kullanım, numune…)' }, { d: 'transfer', a: 'Transfer (depodan depoya)' }], h.tur === 'sayim' ? 'giris' : h.tur);
  if (h.tur === 'sayim') tur.disabled = true;
  const tarih = el('input', { type: 'date', value: h.tarih });
  const urun = urunKutu(h.urunId);
  const acikDepolar = depoSecenek();
  const secenekler = acikDepolar.concat(DB.depolar.filter(d => d.arsiv && [h.depoId, h.hedefDepoId].includes(d._id))
    .map(d => ({ d: d._id, a: d.ad + ' (kapalı)' })));
  const kaynakId = h.depoId || H.varsayilanDepo(DB);
  const depo = secim(secenekler, kaynakId), hedef = secim(secenekler, h.hedefDepoId || acikDepolar.find(d => d.d !== kaynakId)?.d || '', 'Depo seçin');
  const miktar = miktarKutu(h.tur === 'sayim' ? h.fark : (h.miktar || ''), { class: 'sayi' });
  const maliyet = sayiKutu(h.birimMaliyet);
  const parti = el('input', { type: 'text', value: h.parti || '', placeholder: 'Partili üründe parti / lot no', autocomplete: 'off' });
  const aciklama = el('input', { type: 'text', value: h.aciklama || '' });
  const hedefAlan = alan('Hedef depo', hedef), maliyetAlan = alan('Birim maliyet (KDV hariç ₺)', maliyet, 'Ortalama maliyete girer; boşsa girmez');
  const goster = () => { hedefAlan.hidden = tur.value !== 'transfer'; maliyetAlan.hidden = tur.value !== 'giris'; };
  tur.addEventListener('change', goster); goster();
  const dugmeler = [];
  if (!yeni) dugmeler.push({ ad: 'Sil', tur: 'tehlike sol', tik: async () => { if (!(await onay('Bu stok hareketi silinsin mi?', 'Sil', true))) return false; await kayitYaz('stokHareketleri', h, true); ciz(); } });
  dugmeler.push({ ad: 'Vazgeç' }, { ad: 'Kaydet', tur: 'ana', tik: async () => {
    const urunId = urun.querySelector('input').dataset.id;
    if (!urunId) throw new Error('Listeden stok takipli bir ürün seçin');
    if (!tarih.value) throw new Error('Hareket tarihi girin');
    if (!depo.value || (tur.value === 'transfer' && !hedef.value)) throw new Error('İşlem için depo seçin');
    const m = H.mik(H.sayiCoz(miktar.value));
    if (h.tur === 'sayim') { if (!m) throw new Error('Fark girin'); }
    else if (!(m > 0)) throw new Error('Miktar girin');
    if (tur.value === 'transfer' && depo.value === hedef.value) throw new Error('Kaynak ve hedef depo aynı olamaz');
    const pu = bul('urunler', urunId);
    if (pu && pu.partiTakip && !parti.value.trim() && !(await onay(pu.ad + ' parti takipli; parti no boş. Partisiz kaydedilsin mi?', 'Kaydet'))) return false;
    if (h.tur === 'sayim') Object.assign(h, { tarih: tarih.value, urunId, depoId: depo.value, fark: H.mik(m), aciklama: aciklama.value.trim(), parti: parti.value.trim() || undefined });
    else Object.assign(h, { tur: tur.value, tarih: tarih.value, urunId, depoId: depo.value, hedefDepoId: tur.value === 'transfer' ? hedef.value : '', miktar: H.mik(m),
      birimMaliyet: tur.value === 'giris' && maliyet.value.trim() ? H.sayiCoz(maliyet.value) : null, aciklama: aciklama.value.trim(), parti: parti.value.trim() || undefined });
    if (h.tur === 'cikis' || h.tur === 'transfer') {
      const veri = yeni ? DB : { ...DB, stokHareketleri: DB.stokHareketleri.filter(x => x._id !== h._id) };
      const var_ = H.stokDurumu(veri, tarih.value).get(urunId)?.depolar[depo.value] || 0;
      if (m > var_ && !(await onay(`${tarihG(tarih.value)} tarihinde ${depoAd(depo.value)} deposunda ${mikYaz(var_)} var, ${mikYaz(m)} çıkılıyor. Stok eksiye düşecek; yine de kaydedilsin mi?`, 'Kaydet'))) return false;
    }
    await kayitYaz('stokHareketleri', h); bildir('Stok hareketi kaydedildi', 'iyi'); ciz();
  } });
  await pencere(h.tur === 'sayim' ? 'Sayım farkı' : (yeni ? 'Yeni stok hareketi' : 'Stok hareketi'), el('div', { class: 'form' },
    el('div', { class: 'satir2' }, alan('İşlem', tur), alan('Tarih', tarih)), alan('Ürün', urun),
    el('div', { class: 'satir2' }, alan('Depo', depo), hedefAlan),
    el('div', { class: 'satir2' }, alan(h.tur === 'sayim' ? 'Fark (+ fazla / − eksik)' : 'Miktar', miktar), maliyetAlan),
    el('div', { class: 'satir2' }, alan('Parti / lot no', parti), alan('Açıklama', aciklama))), dugmeler);
}

async function sayimForm() {
  await depoHazirla();
  const depo = secim(depoSecenek(), H.varsayilanDepo(DB));
  const tarih = el('input', { type: 'date', value: bugun() });
  const govde = el('tbody');
  const doldur = () => {
    const dur = H.stokDurumu(DB, tarih.value);
    govde.replaceChildren(...DB.urunler.filter(H.stokTakipli).sort((a, b) => a.ad.localeCompare(b.ad, 'tr')).map(u => {
      const kayitli = (dur.get(u._id) || { depolar: {} }).depolar[depo.value] || 0;
      const k = miktarKutu('', { placeholder: mikYaz(kayitli) });
      const fark = el('td', { class: 'sag' });
      k.addEventListener('input', () => { const f = k.value.trim() === '' ? null : H.mik(H.sayiCoz(k.value) - kayitli); fark.textContent = f == null ? '' : (f > 0 ? '+' : '') + mikYaz(f); fark.className = 'sag' + (f < 0 ? ' eksi' : ''); });
      const tr = el('tr', null, el('td', null, u.ad), el('td', { class: 'sag' }, mikYaz(kayitli) + ' ' + (u.birim || '')), el('td', null, k), fark);
      tr.dataset.id = u._id; tr.dataset.kayitli = kayitli;
      return tr;
    }));
  };
  depo.addEventListener('change', doldur); tarih.addEventListener('change', doldur); doldur();
  await pencere('Stok Sayımı', el('div', { class: 'form' },
    el('p', { class: 'aciklama' }, 'Saydığınız miktarı yazın; boş bıraktığınız ürüne dokunulmaz. Fark, "Sayım farkı" hareketi olarak yazılır. 📷 ile telefon kamerasından her okutuş o ürünün sayılanını 1 artırır.'),
    el('div', { class: 'dugmeler' }, el('button', { type: 'button', class: 'dugme', onclick: () => barkodOku({ surekli: true, baslik: 'Barkodla say', okundu: kod => {
      const u = DB.urunler.find(x => H.stokTakipli(x) && String(x.barkod || '') === kod);
      const tr = u && [...govde.children].find(r => r.dataset.id === u._id);
      if (!tr) { bildir('Bu barkodla stok takipli ürün yok: ' + kod, 'hata'); return; }
      const k = tr.querySelector('input'); k.value = String(H.mik(H.sayiCoz(k.value) + 1)).replace('.', ','); k.dispatchEvent(new Event('input')); tr.scrollIntoView({ block: 'nearest' });
    } }) }, '📷 Barkodla say')),
    el('div', { class: 'satir2' }, alan('Depo', depo), alan('Sayım tarihi', tarih)),
    el('div', { class: 'tablo-kap' }, el('table', { class: 'liste' }, el('thead', null, el('tr', null, ['Ürün', 'Kayıtlı', 'Sayılan', 'Fark'].map(x => el('th', null, x)))), govde))),
  [{ ad: 'Vazgeç' }, { ad: 'Farkları Kaydet', tur: 'ana', tik: async () => {
    let n = 0;
    for (const tr of govde.children) {
      const v = tr.querySelector('input').value.trim();
      if (v === '') continue;
      const f = H.mik(H.sayiCoz(v) - +tr.dataset.kayitli);
      if (!f) continue;
      await kayitYaz('stokHareketleri', { tur: 'sayim', tarih: tarih.value, urunId: tr.dataset.id, depoId: depo.value, fark: f, aciklama: 'Sayım ' + tarihG(tarih.value) });
      n++;
    }
    bildir(n ? n + ' üründe sayım farkı yazıldı' : 'Fark yok — stok sayımla aynı', 'iyi'); ciz();
  } }], { genis: true });
}

async function depoForm(kaynak) {
  const yeni = !kaynak._id;
  const d = JSON.parse(JSON.stringify(kaynak));
  const ad = el('input', { type: 'text', value: d.ad || '', placeholder: 'Örn. Şube deposu' });
  const adres = el('input', { type: 'text', value: d.adres || '' });
  const vars = el('input', { type: 'checkbox', checked: !!d.varsayilan || !DB.depolar.length, disabled: !!d.arsiv });
  const kullanilmis = !yeni && (DB.stokHareketleri.some(h => h.depoId === d._id || h.hedefDepoId === d._id) || DB.belgeler.some(b => b.depoId === d._id));
  const dugmeler = [{ ad: 'Vazgeç' }, { ad: 'Kaydet', tur: 'ana', tik: async () => {
    if (!ad.value.trim()) throw new Error('Depo adı girin');
    Object.assign(d, { ad: ad.value.trim(), adres: adres.value.trim(), varsayilan: vars.checked });
    if (vars.checked) for (const x of DB.depolar.filter(x => x._id !== d._id && x.varsayilan)) await kayitYaz('depolar', Object.assign({}, x, { varsayilan: false }));
    await kayitYaz('depolar', d); bildir('Depo kaydedildi', 'iyi'); ciz();
  } }];
  if (d.arsiv) dugmeler.unshift({ ad: 'Yeniden aç', tur: 'sol', tik: async () => {
    await kayitYaz('depolar', { ...d, arsiv: false }); bildir('Depo yeniden açıldı', 'iyi'); ciz();
  } });
  if (!yeni && !d.varsayilan && !d.arsiv) dugmeler.unshift({ ad: kullanilmis ? 'Kapat' : 'Sil', tur: 'tehlike sol', tik: async () => {
    if (!(await onay(d.ad + (kullanilmis ? ' kapatılsın mı? Hareketleri kalır, listelerde görünmez.' : ' silinsin mi?'), kullanilmis ? 'Kapat' : 'Sil', true))) return false;
    if (kullanilmis) await kayitYaz('depolar', Object.assign(d, { arsiv: true })); else await kayitYaz('depolar', d, true);
    ciz();
  } });
  await pencere(yeni ? 'Yeni Depo' : d.ad, el('div', { class: 'form' }, alan('Depo adı', ad), alan('Adres', adres),
    el('label', { class: 'onay-kutu' }, vars, ' Varsayılan depo (faturalar buradan düşer / buraya girer)')), dugmeler);
}
