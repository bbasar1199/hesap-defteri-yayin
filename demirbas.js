'use strict';

const DEMIRBAS_GRUP = [
  ['Bilgisayar ve çevre birimleri', '255', 4], ['Büro makineleri / elektronik', '255', 5], ['Mobilya ve döşeme', '255', 5],
  ['Taşıtlar (binek otomobil)', '254', 5], ['Taşıtlar (ticari)', '254', 5], ['Makine ve tesisat', '253', 10], ['Yazılım / haklar', '260', 3], ['Diğer demirbaş', '255', 5]];
const AMORTISMAN_YONTEM = { normal: 'Normal (eşit)', azalan: 'Azalan bakiyeler' };
const yeniDemirbasKodu = () => { let n = 0; for (const d of DB.demirbaslar || []) { const m = /^D(\d+)$/.exec(d.kod || ''); if (m) n = Math.max(n, +m[1]); } return 'D' + String(n + 1).padStart(4, '0'); };
function demirbasDurum(d, yil) {
  const p = H.amortismanPlani(d), mal = H.kurus(d.tutar), bu = p.find(x => x.yil === +yil);
  const kadar = p.filter(x => x.yil <= +yil), birikmis = kadar.length ? kadar[kadar.length - 1].birikmis : 0;
  const cikti = !!d.cikis?.tarih && d.cikis.tarih <= yil + '-12-31';
  return { maliyet: mal, buYil: bu ? bu.tutar : 0, birikmis, net: cikti ? 0 : mal - birikmis,
    cikisOncesiNet: cikti ? mal - birikmis : '', bitti: mal > 0 && birikmis >= mal, cikti };
}

EKRANLAR.demirbas = {
  ciz(k) {
    const yil = String(bugun().slice(0, 4));
    const demirbaslar = DB.demirbaslar.filter(d => !d.iptal);
    const tarihler = demirbaslar.flatMap(d => [d.alisTarih, d.cikis?.tarih]).map(t => Number((t || '').slice(0, 4)))
      .filter(n => Number.isInteger(n) && n > 0);
    const ilk = Math.min(+yil, ...tarihler), son = Math.max(+yil, ...tarihler);
    const yilSec = secim(Array.from({ length: son - ilk + 1 }, (_, i) => { const y = String(son - i).padStart(4, '0'); return { d: y, a: y }; }), yil);
    const ara = el('input', { type: 'search', placeholder: 'Ad, kod veya grup' });
    const secenekler = [['', 'Yıla ait'], ['aktif', 'Elden çıkmamış'], ['tumu', 'Tümü'], ['itfa', 'Tamamen itfa'], ['cikis', 'Elden çıkanlar']];
    const durumSec = secim(secenekler.map(([d, a]) => ({ d, a })), '');
    const durumFiltre = hizliSecenekler('Demirbaş durumu', secenekler, durumSec);
    const gruplar = [...new Set(demirbaslar.map(d => d.grup).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr'));
    const grupSec = secim(gruplar.map(d => ({ d, a: d })), '', 'Tüm gruplar');
    const ozet = el('div', { class: 'kartlar kucuk calisma-kartlar' }), sayi = el('span', { class: 'liste-sayi', role: 'status' });
    const kolonlar = [
      { ad: 'Kod', al: r => r.d.kod || '' }, { ad: 'Demirbaş', al: r => r.d.ad, ciz: r => el('span', { class: 'no-hucre' }, r.d.ad, ekRozet(r.d._id)),
        sinif: 'uzun', mobil: 'mobil-kimlik' }, { ad: 'Grup', al: r => r.d.grup || '', sinif: 'sar' },
      { ad: 'Alış', al: r => r.d.alisTarih, tur: 'tarih' }, { ad: 'Maliyet', al: r => r.s.maliyet, tur: 'paraK', toplam: true },
      { ad: 'Ömür', al: r => r.d.omur ? r.d.omur + ' yıl' : '', mobil: 'mobil-ayrinti' },
      { ad: 'Yöntem', al: r => (AMORTISMAN_YONTEM[r.d.yontem || 'normal'] || '') + (r.d.kist ? ' · kıst' : ''), mobil: 'mobil-ayrinti' },
      { ad: 'Yılın amortismanı', al: r => r.s.buYil, tur: 'paraK', toplam: true }, { ad: 'Birikmiş (yıl sonu)', al: r => r.s.birikmis, tur: 'paraK', toplam: true },
      { ad: 'Net defter değeri', al: r => r.s.net, tur: 'paraK', toplam: true },
      { ad: 'Durum', al: r => r.s.cikti ? 'Elden çıktı' : r.s.bitti ? 'İtfa edildi' : 'Kullanımda', ciz: r => el('span', { class: 'rozet ' + (r.s.cikti ? 'gri' : r.s.bitti ? 'sari' : 'yesil') }, r.s.cikti ? 'Elden çıktı ' + tarihG(r.d.cikis.tarih) : r.s.bitti ? 'Tamamen itfa' : 'Kullanımda') },
    ];
    const seciliYil = () => yilSec.value || yil;
    const satirlar = () => {
      const a = kucuk(ara.value.trim()), y = seciliYil(), durum = durumSec.value;
      const uygun = ({ d, s }) => {
        if (durum === 'tumu') return true;
        if (durum === 'cikis') return s.cikti;
        if (durum === 'aktif') return !s.cikti;
        if (durum === 'itfa') return !s.cikti && s.bitti;
        return !s.cikti || d.cikis.tarih.slice(0, 4) === y;
      };
      return demirbaslar.filter(d => String(d.alisTarih || '') <= y + '-12-31' && (!grupSec.value || d.grup === grupSec.value) &&
        (!a || kucuk([d.ad, d.kod, d.grup, d.aciklama, bul('belgeler', d.belgeId)?.no].join(' ')).includes(a)))
        .map(d => ({ d, s: demirbasDurum(d, y) })).filter(uygun).sort((x, z) => (x.d.kod || '').localeCompare(z.d.kod || '', 'tr', { numeric: true }));
    };
    const suzgec = listeSuzgeci('demirbas', [['Durum', durumSec, durumFiltre.gorunum], ['Ara', ara], ['Yıl', yilSec], ['Grup', grupSec]],
      () => { durumFiltre.guncelle(); t.firstChild._yenile(satirlar()); }, () => { yilSec.value = yil; });
    durumFiltre.guncelle();
    const amortismanAc = () => amortismanTablosu(seciliYil(), t.firstChild._tb.satirlar().map(r => r.d));
    const t = tablo({ kolonlar, satirlar: satirlar(), satirTik: r => demirbasForm(r.d), bos: 'Bu filtrelere uyan demirbaş yok.', gorunenDegisti: s => {
      const deger = alan => paraK(s.reduce((t, r) => t + r.s[alan], 0)) + ' ₺';
      const etiket = s.length + ' demirbaş';
      if (sayi.textContent !== etiket) sayi.textContent = etiket;
      ozet.replaceChildren(ozetKart('Toplam maliyet', deger('maliyet'), 'KDV hariç · ' + etiket, '', null, 'kutu'),
        ozetKart(seciliYil() + ' amortismanı', deger('buYil'), '', '', s.some(r => r.s.buYil > 0) ? amortismanAc : null, 'grafik'),
        ozetKart('Net defter değeri', deger('net'), seciliYil() + ' yıl sonu', '', null, 'belge'));
    } });
    t.classList.add('calisma-liste');
    const excelKolon = kolonlar.concat([{ ad: 'Elden çıkış', al: r => r.s.cikti ? r.d.cikis.tarih : '', tur: 'tarih' },
      { ad: 'Çıkış öncesi net değer', al: r => r.s.cikisOncesiNet, tur: 'paraK' },
      { ad: 'Bağlı belge', al: r => bul('belgeler', r.d.belgeId)?.no || '' }]);
    k.append(calismaBaslik('Demirbaşlar', { simge: 'kutu', alt: 'Maliyet, amortisman ve net defter değeri', ana: !izleyiciMi() ? dugme('+ Yeni demirbaş', () => demirbasForm({}), 'ana') : null }),
    ozet, suzgec, el('div', { class: 'liste-ust bolum-ust' }, el('h2', null, 'Demirbaş listesi'), sayi,
      dugme('Amortisman tablosu', amortismanAc),
      dugme('Excel', () => csvIndir('demirbaslar-' + seciliYil(), excelKolon, satirlar()))), t);
  }
};

async function amortismanTablosu(yil, kayitlar = DB.demirbaslar) {
  const l = kayitlar.filter(d => !d.iptal).map(d => ({ d, p: H.amortismanPlani(d).find(x => x.yil === +yil) })).filter(x => x.p);
  const kol = [{ ad: 'Kod', al: r => r.d.kod }, { ad: 'Demirbaş', al: r => r.d.ad, sinif: 'uzun' }, { ad: 'Hesap', al: r => r.d.hesapKod || '255' }, { ad: 'Maliyet', al: r => H.kurus(r.d.tutar), tur: 'paraK', toplam: true },
    { ad: 'Oran %', al: r => String(r.p.oran).replace('.', ',') }, { ad: 'Amortisman', al: r => r.p.tutar, tur: 'paraK', toplam: true }, { ad: 'Birikmiş', al: r => r.p.birikmis, tur: 'paraK', toplam: true }, { ad: 'Net değer', al: r => r.p.net, tur: 'paraK', toplam: true }];
  await pencere(yil + ' amortisman tablosu', el('div', { class: 'form' }, el('p', { class: 'aciklama' }, '31.12.' + yil + ' tarihli amortisman kaydı: 770 Genel Yönetim Giderleri borç / 257 Birikmiş Amortismanlar alacak (Muhasebeci Aktarımı → yevmiyede "Amortisman" kutucuğu).'),
    tablo({ kolonlar: kol, satirlar: l, bos: 'Bu yıl amortisman yok' })), [{ ad: 'Excel', tik: () => { csvIndir('amortisman-' + yil, kol, l); return false; } }, { ad: 'Kapat', tur: 'ana' }], { genis: true });
}

async function demirbasForm(kaynak) {
  const yeni = !kaynak._id;
  const d = JSON.parse(JSON.stringify(kaynak));
  if (yeni) Object.assign(d, { kod: yeniDemirbasKodu(), alisTarih: bugun(), yontem: 'normal', omur: 5, hesapKod: '255' });
  const ad = el('input', { type: 'text', value: d.ad || '', placeholder: 'Örn. Dizüstü bilgisayar — muhasebe' });
  const kod = el('input', { type: 'text', value: d.kod || '' });
  const grupId = 'dg' + yeniId();
  const grup = el('input', { type: 'text', list: grupId, value: d.grup || '', placeholder: 'Seçin ya da yazın' });
  const grupListe = el('datalist', { id: grupId }, DEMIRBAS_GRUP.map(g => el('option', { value: g[0] }, g[2] + ' yıl')));
  const hesapKod = el('input', { type: 'text', class: 'kisa', value: d.hesapKod || '255', placeholder: '255' });
  const alisTarih = el('input', { type: 'date', value: d.alisTarih || bugun() });
  const tutar = sayiKutu(d.tutar);
  const omur = el('input', { type: 'number', inputmode: 'numeric', min: '1', max: '50', step: '1', value: String(d.omur || 5) });
  const yontem = secim(Object.entries(AMORTISMAN_YONTEM).map(([x, a]) => ({ d: x, a })), d.yontem || 'normal');
  const kist = el('input', { type: 'checkbox', checked: !!d.kist });
  const aciklama = el('input', { type: 'text', value: d.aciklama || '' });
  const bagli = new Set(DB.demirbaslar.filter(x => x._id !== d._id && !x.iptal && x.belgeId).map(x => x.belgeId));
  const adaylar = DB.belgeler.filter(b => !b.iptal && b.tur === 'gider' && !bagli.has(b._id) && ['alis', 'fis'].includes(b.altTur || 'fis'))
    .sort((a, b) => (b.tarih || '').localeCompare(a.tarih || ''));
  const belgeAra = el('input', { type: 'search', placeholder: 'Belge no, cari veya açıklama' });
  const belge = el('select');
  const belgeDoldur = secili => {
    const ara = kucuk(belgeAra.value.trim());
    const liste = adaylar.filter(b => !ara || kucuk([b.no, cariAd(b.cariId), b.aciklama, tarihG(b.tarih)].join(' ')).includes(ara)).slice(0, 300);
    if (secili && !liste.some(b => b._id === secili)) {
      const onceki = bul('belgeler', secili);
      if (onceki) liste.unshift(onceki);
    }
    belge.replaceChildren(el('option', { value: '' }, 'Bağlı belge yok'), ...liste.map(b => el('option', { value: b._id },
      [tarihG(b.tarih), b.no, cariAd(b.cariId) || b.aciklama, paraK(H.belgeTutarK(b).net) + ' ₺'].filter(Boolean).join(' · '))),
    secili && !liste.some(b => b._id === secili) ? el('option', { value: secili }, 'Eski bağlantı · belge bulunamadı') : null);
    belge.value = secili || '';
  };
  belgeDoldur(d.belgeId);
  belgeAra.addEventListener('input', () => belgeDoldur(belge.value));
  belge.addEventListener('change', () => { const b = bul('belgeler', belge.value); if (!b) return; tutar.value = paraK(H.belgeTutarK(b).net); alisTarih.value = b.tarih; if (!ad.value.trim()) ad.value = (b.satirlar && b.satirlar[0] && b.satirlar[0].aciklama) || b.aciklama || ''; planYaz(); });
  grup.addEventListener('change', () => { const g = DEMIRBAS_GRUP.find(x => x[0] === grup.value); if (g) { hesapKod.value = g[1]; omur.value = String(g[2]); kist.checked = /binek/i.test(g[0]); planYaz(); } });
  const cikisTarih = el('input', { type: 'date', value: (d.cikis && d.cikis.tarih) || '' });
  const cikisTutar = sayiKutu(d.cikis && d.cikis.tutar);
  const cikisAc = el('input', { type: 'text', value: (d.cikis && d.cikis.aciklama) || '', placeholder: 'Satış / hurda / kayıp' });
  const plan = el('div');
  const oku = () => ({ tutar: H.sayiCoz(tutar.value), alisTarih: alisTarih.value, omur: +omur.value, yontem: yontem.value, kist: kist.checked && yontem.value === 'normal',
    cikis: cikisTarih.value ? { tarih: cikisTarih.value, tutar: H.yuv(H.sayiCoz(cikisTutar.value)), aciklama: cikisAc.value.trim() } : null });
  const planYaz = () => {
    const o = oku();
    kist.disabled = o.yontem === 'azalan' || izleyiciMi();
    const p = o.tutar > 0 && o.omur >= 1 && o.omur <= 50 && Number.isInteger(o.omur) && (!o.cikis || o.cikis.tarih >= o.alisTarih) ? H.amortismanPlani(o) : [];
    plan.replaceChildren(p.length ? tablo({ kolonlar: [{ ad: 'Yıl', al: r => r.yil }, { ad: 'Oran %', al: r => String(r.oran).replace('.', ',') }, { ad: 'Amortisman', al: r => r.tutar, tur: 'paraK', toplam: true },
      { ad: 'Birikmiş', al: r => r.birikmis, tur: 'paraK' }, { ad: 'Net değer', al: r => r.net, tur: 'paraK' }], satirlar: p }) : el('p', { class: 'aciklama' }, 'Tutar, alış tarihi ve ömür girilince amortisman planı burada görünür.'));
  };
  for (const e of [tutar, alisTarih, omur, yontem, kist, cikisTarih]) { e.addEventListener('input', planYaz); e.addEventListener('change', planYaz); }
  const dugmeler = [];
  if (!yeni && !izleyiciMi()) dugmeler.push({ ad: 'Sil', tur: 'tehlike sol', tik: async () => {
    if (!(await onay(d.ad + ' demirbaş kaydı silinsin mi? Bağlı alış belgesi silinmez (yeniden gider sayılır).', 'Sil', true))) return false;
    await kayitYaz('demirbaslar', d, true); await kayitEkleriniSil(d._id); bildir('Silindi'); ciz();
  } });
  dugmeler.push({ ad: 'Vazgeç' }, { ad: 'Kaydet', tur: 'ana', tik: async () => {
    const o = oku();
    if (!ad.value.trim()) throw new Error('Demirbaşın adını yazın');
    if (!(o.tutar > 0)) throw new Error('Maliyeti (KDV hariç) girin');
    if (!o.alisTarih) throw new Error('Alış tarihini girin');
    if (!(o.omur >= 1 && o.omur <= 50 && Number.isInteger(o.omur))) throw new Error('Faydalı ömür 1–50 arasında tam yıl olmalı');
    if (o.cikis && o.cikis.tarih < o.alisTarih) throw new Error('Elden çıkarma tarihi alış tarihinden önce olamaz');
    if (!/^[0-9.]{3,20}$/.test(hesapKod.value.trim() || '255')) throw new Error('Hesap kodu yalnız rakam ve nokta olabilir (örn. 255 ya da 255.01)');
    const kodV = kod.value.trim() || yeniDemirbasKodu();
    if (kucuk(kodV) !== kucuk(kaynak.kod || '') && DB.demirbaslar.some(x => x._id !== d._id && !x.iptal && kucuk(x.kod || '') === kucuk(kodV)))
      throw new Error('Bu demirbaş kodu başka bir kayıtta kullanılıyor');
    if (belge.value && belge.value !== (kaynak.belgeId || '') && DB.demirbaslar.some(x => x._id !== d._id && !x.iptal && x.belgeId === belge.value))
      throw new Error('Bu belge başka bir demirbaşa bağlı');
    Object.assign(d, { kod: kodV, ad: ad.value.trim(), grup: grup.value.trim(), hesapKod: hesapKod.value.trim() || '255', alisTarih: o.alisTarih, tutar: H.yuv(o.tutar),
      omur: o.omur, yontem: o.yontem, kist: o.kist, belgeId: belge.value || '', cikis: o.cikis, aciklama: aciklama.value.trim() });
    await kayitYaz('demirbaslar', d); bildir('Demirbaş kaydedildi: ' + d.ad, 'iyi'); ciz();
  } });
  const ekB = ekBolumu('demirbaslar', d);
  planYaz();
  const govde = el('div', { class: 'form' },
    kusak(1, 'Demirbaş',
    el('div', { class: 'satir3' }, alan('Demirbaş adı', ad), alan('Kod', kod), alan('Grup', el('span', null, grup, grupListe), 'Seçince hesap kodu ve ömür gelir')),
    el('div', { class: 'satir3' }, alan('Alış tarihi', alisTarih), alan('Maliyet (KDV hariç ₺)', tutar), alan('Muhasebe hesabı', hesapKod, '253 tesis · 254 taşıt · 255 demirbaş · 260 haklar')),
    el('div', { class: 'satir3' }, alan('Faydalı ömür (yıl)', omur, 'VUK amortisman listesindeki süre'), alan('Yöntem', yontem), el('label', { class: 'onay-kutu', title: 'Binek otomobillerde ilk yıl, alındığı aydan yıl sonuna kadar olan kısım ayrılır' }, kist, ' Kıst amortisman (binek oto)')),
    ),
    kusak(2, 'Alış belgesi', alan('Belge ara', belgeAra),
      alan('Bağlı alış faturası / gider fişi', belge, 'Seçilince tutar ve tarih belgeden gelir.'), alan('Açıklama', aciklama)),
    kusak(3, 'Amortisman planı', plan),
    kusak(4, 'Elden çıkarma (satış / hurda)', el('div', { class: 'satir3' }, alan('Tarih', cikisTarih), alan('Satış bedeli (₺)', cikisTutar), alan('Açıklama', cikisAc)),
      el('p', { class: 'aciklama' }, 'Elden çıkarılan yıl ve sonrası amortisman ayrılmaz. Satışın faturasını Satışlar\'dan kesin; kâr / zarar kaydını muhasebeciniz yapar.')),
    ekB);
  if (izleyiciMi()) for (const e of govde.querySelectorAll('input,select,textarea')) e.disabled = true;
  await pencere(yeni ? 'Yeni Demirbaş' : 'Demirbaş — ' + (d.kod || '') + ' ' + d.ad, govde, izleyiciMi() ? [{ ad: 'Kapat' }] : dugmeler, { genis: true });
  if (yeni && !bul('demirbaslar', d._id)) kayitEkleriniSil(d._id);   // kaydedilmeden kapatıldı: yüklenen ekler sahipsiz kalmasın
}
