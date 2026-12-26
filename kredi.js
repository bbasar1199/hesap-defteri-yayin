'use strict';

const bankaSecenek = () => DB.hesaplar.filter(a => !a.arsiv && H.nakitHesapMi(a)).map(a => ({ d: a._id, a: a.ad }));
const taksitSira = (a, b) => (a.vade || '').localeCompare(b.vade || '') || a.no - b.no;
const krediTaksitToplami = t => (H.kurus(t.anapara) + H.kurus(t.faiz) + H.kurus(t.vergi)) / 100;

EKRANLAR.krediler = {
  ciz(k) {
    const g = bugun(), ay = g.slice(0, 7), yazabilir = !izleyiciMi();
    const l = H.krediDurumlari(DB, g).sort((a, b) => (a.sonraki?.vade || '9999').localeCompare(b.sonraki?.vade || '9999') || a.kredi.ad.localeCompare(b.kredi.ad, 'tr'));
    const ara = el('input', { type: 'search', placeholder: 'Kredi adı, hesap veya açıklama' });
    const secenekler = [['', 'Tümü'], ['acik', 'Açık'], ['kapali', 'Kapanan'], ['gecikmis', 'Gecikmiş taksit'], ['buay', 'Bu ay vadeli']];
    const durumSec = secim(secenekler.map(([d, a]) => ({ d, a })), 'acik');
    const durumFiltre = hizliSecenekler('Kredi durumu', secenekler, durumSec);
    const ayVadeli = t => !t.odendi && t.vade?.slice(0, 7) === ay;
    const kosullar = { acik: r => !r.kapandi, kapali: r => r.kapandi, gecikmis: r => r.gecikmis.length, buay: r => r.taksitler.some(ayVadeli) };
    const bankalar = [...new Set(l.map(r => r.kredi.bankaHesapId).filter(Boolean))];
    const bankaSec = secim(bankalar.map(d => ({ d, a: hesapAd(d) || 'Hesap bulunamadı' })), '', 'Tüm hesaplar');
    const sayi = el('span', { class: 'liste-sayi', role: 'status' }), ozet = el('div', { class: 'kartlar kucuk calisma-kartlar' });
    const satirlar = () => {
      const aranan = kucuk(ara.value.trim()), uygun = kosullar[durumSec.value];
      return l.filter(r => (!bankaSec.value || r.kredi.bankaHesapId === bankaSec.value) &&
        (!uygun || uygun(r)) &&
        (!aranan || kucuk([r.kredi.ad, hesapAd(r.kredi.bankaHesapId), r.kredi.aciklama].join(' ')).includes(aranan)));
    };
    const kolonlar = [
      { ad: 'Kredi', al: r => r.kredi.ad, sinif: 'uzun', mobil: 'mobil-kimlik' }, { ad: 'Banka', al: r => hesapAd(r.kredi.bankaHesapId), sinif: 'sar' },
      { ad: 'Kullanım', al: r => r.kredi.kullanim, tur: 'tarih', mobil: 'mobil-ayrinti' },
      { ad: 'Anapara', al: r => H.kurus(r.kredi.anapara), tur: 'paraK', toplam: true }, { ad: 'Taksit', al: r => r.odenenSay + ' / ' + r.taksitler.length },
      { ad: 'Kalan anapara', al: r => r.kalanAnapara, tur: 'paraK', toplam: true }, { ad: 'Kalan toplam (faizli)', al: r => r.kalanToplam, tur: 'paraK', toplam: true },
      { ad: 'Sonraki taksit', al: r => r.sonraki?.vade || '', ciz: r => r.sonraki ? el('span', { class: r.sonraki.gecikti ? 'eksi' : '' }, tarihG(r.sonraki.vade) + ' · ' + para(r.sonraki.toplam) + ' ₺') : '—' },
      { ad: 'Durum', al: r => r.kapandi ? 'Kapandı' : r.gecikmis.length ? 'Gecikmiş' : 'Açık',
        ciz: r => el('span', { class: 'rozet ' + (r.kapandi ? 'gri' : r.gecikmis.length ? 'kirmizi' : 'yesil') }, r.kapandi ? 'Kapandı' : r.gecikmis.length ? 'Gecikmiş' : 'Açık') },
    ];
    const excelKolon = kolonlar.concat([{ ad: 'Sonraki taksit tutarı', al: r => r.sonraki?.toplam ?? '', tur: 'para' }]);
    if (yazabilir) kolonlar.push({ ad: '', al: () => '', mobil: 'mobil-islemler', ciz: r => r.sonraki ? dugme('Taksit öde', () => taksitOde(r.kredi, r.sonraki.no), 'ana') : '' });
    const suzgec = listeSuzgeci('krediler', [['Durum', durumSec, durumFiltre.gorunum], ['Ara', ara], ['Hesap', bankaSec]],
      () => { durumFiltre.guncelle(); t.firstChild._yenile(satirlar()); });
    durumFiltre.guncelle();
    const t = tablo({ kolonlar, satirlar: satirlar(), satirTik: r => krediForm(r.kredi), satirSinif: r => r.gecikmis.length ? 'gecikti' : '',
      bos: 'Bu filtrelere uyan kredi yok.', gorunenDegisti: s => {
        const acik = s.filter(x => !x.kapandi), buAy = acik.flatMap(x => x.taksitler.filter(ayVadeli));
        const gecikmis = acik.flatMap(x => x.gecikmis), etiket = s.length + ' kredi';
        if (sayi.textContent !== etiket) sayi.textContent = etiket;
        const taksitKart = (ad, liste, simge, filtre) => ozetKart(ad, paraK(liste.reduce((t, x) => t + H.kurus(x.toplam), 0)) + ' ₺',
          liste.length + ' taksit', liste.length && filtre === 'gecikmis' ? 'uyari' : '',
          liste.length && durumSec.value !== filtre ? () => durumFiltre.sec(filtre) : null, simge);
        ozet.replaceChildren(ozetKart('Kalan anapara', paraK(acik.reduce((t, x) => t + x.kalanAnapara, 0)) + ' ₺', acik.length + ' açık kredi', '', null, 'banka'),
          taksitKart('Bu ay vadeli', buAy, 'takvim', 'buay'), taksitKart('Gecikmiş taksit', gecikmis, 'saat', 'gecikmis'));
      } });
    t.classList.add('calisma-liste');
    k.append(calismaBaslik('Krediler', { simge: 'banka', alt: 'Kredi bakiyeleri ve taksit vadeleri', ana: yazabilir ? dugme('+ Yeni kredi', () => krediForm({}), 'ana') : null,
      islemler: ekranIzinli('raporlar') ? [el('a', { class: 'dugme', href: '#raporlar/nakit' }, 'Nakit akışı')] : [] }),
    ozet, suzgec, el('div', { class: 'liste-ust bolum-ust' }, el('h2', null, 'Kredi listesi'), sayi,
      dugme('Excel', () => csvIndir('krediler', excelKolon, satirlar()))), t);
  }
};

async function krediForm(kaynak) {
  const yeni = !kaynak._id;
  const k = JSON.parse(JSON.stringify(kaynak));
  const odenmisVar = (k.taksitler || []).some(t => t.odeme);
  const hesaplar = bankaSecenek(), eskiBanka = bul('hesaplar', k.bankaHesapId);
  if (yeni && !hesaplar.length) { if (await hesapGerek()) return krediForm(kaynak); return; }
  if (eskiBanka && !hesaplar.some(x => x.d === eskiBanka._id)) hesaplar.push({ d: eskiBanka._id, a: eskiBanka.ad + ' (kapalı)' });
  const ad = el('input', { type: 'text', value: k.ad || '', placeholder: 'Örn. İşletme kredisi — Ziraat' });
  const banka = secim(hesaplar, k.bankaHesapId || (hesaplar.find(x => bul('hesaplar', x.d)?.tur === 'banka') || hesaplar[0])?.d, 'Hesap seçin');
  const kullanim = el('input', { type: 'date', value: k.kullanim || bugun() });
  const anapara = sayiKutu(k.anapara);
  const taksitSay = el('input', { type: 'number', min: '1', max: '600', step: '1', inputmode: 'numeric', value: String(k.taksitSay || 12) });
  const faiz = el('input', { type: 'text', inputmode: 'decimal', class: 'sayi kisa', value: k.faizOran != null ? String(k.faizOran).replace('.', ',') : '', placeholder: 'Örn. 3,25' });
  const vergi = el('input', { type: 'text', inputmode: 'decimal', class: 'sayi kisa', value: k.vergiOran != null ? String(k.vergiOran).replace('.', ',') : '5' });
  const ilkVade = el('input', { type: 'date', value: (k.taksitler && k.taksitler[0] && k.taksitler[0].vade) || H.ayGunuEkle(kullanim.value, 1) });
  const bankayaGirsin = el('input', { type: 'checkbox', checked: true });
  const aciklama = el('input', { type: 'text', value: k.aciklama || '' });
  let taksitler = (k.taksitler || []).map(t => Object.assign({}, t));
  const planGovde = el('tbody'), planOzet = el('p', { class: 'aciklama' });
  const planOzetYaz = () => {
    const top = a => taksitler.reduce((s, t) => s + H.kurus(t[a]), 0), ana = H.kurus(H.sayiCoz(anapara.value));
    if (!taksitler.length) { planOzet.textContent = 'Geçerli tutar, taksit sayısı ve ilk vade girildiğinde plan görünür.'; return; }
    planOzet.replaceChildren(el('span', null, 'Anapara ', el('b', null, paraK(top('anapara')) + ' ₺')),
      el('span', null, 'Faiz ', el('b', null, paraK(top('faiz')) + ' ₺')),
      el('span', null, 'Vergi ', el('b', null, paraK(top('vergi')) + ' ₺')),
      el('span', null, 'Geri ödeme ', el('b', null, paraK(top('toplam')) + ' ₺')),
      ana && top('anapara') !== ana ? el('span', { class: 'eksi' }, 'Taksit anaparaları kredi tutarıyla eşleşmiyor.') : null);
  };
  planOzet.classList.add('kredi-plan-ozet');
  const satirKutu = (t, alanAd, etiket, toplam) => {
    const x = sayiKutu(t[alanAd], { disabled: !!t.odeme, 'aria-label': t.no + '. taksit ' + etiket.toLocaleLowerCase('tr') });
    x.addEventListener('input', () => {
      t[alanAd] = H.yuv(H.sayiCoz(x.value));
      t.toplam = krediTaksitToplami(t);
      toplam.textContent = para(t.toplam);
      planOzetYaz();
    });
    return el('td', { 'data-ad': etiket }, x);
  };
  const planYaz = () => {
    planGovde.replaceChildren(...taksitler.map(t => {
      const v = el('input', { type: 'date', value: t.vade, disabled: !!t.odeme, 'aria-label': t.no + '. taksit vadesi' });
      v.addEventListener('change', () => { t.vade = v.value; });
      const toplam = el('td', { class: 'sag', 'data-ad': 'Taksit' }, para(t.toplam));
      return el('tr', { class: t.odeme ? 'odendi' : '' }, el('td', { class: 'kredi-plan-no' }, t.no + '. taksit'), el('td', { 'data-ad': 'Vade' }, v),
        satirKutu(t, 'anapara', 'Anapara', toplam), satirKutu(t, 'faiz', 'Faiz', toplam), satirKutu(t, 'vergi', 'Vergi', toplam),
        toplam, el('td', null, t.odeme ? el('span', { class: 'rozet yesil' }, 'Ödendi ' + tarihG(t.odeme.tarih)) : ''));
    }));
    planOzetYaz();
  };
  const hesapla = () => {
    if (odenmisVar) return;
    const n = +taksitSay.value, P = H.sayiCoz(anapara.value), F = H.sayiCoz(faiz.value), V = H.sayiCoz(vergi.value);
    taksitler = n >= 1 && n <= 600 && Number.isInteger(n) && P > 0 && F >= 0 && V >= 0 && ilkVade.value ?
      H.krediPlani({ anapara: P, faizOran: F, vergiOran: V, taksitSay: n, ilkVade: ilkVade.value }) : [];
    planYaz();
  };
  kullanim.addEventListener('change', () => { if (yeni && kullanim.value) ilkVade.value = H.ayGunuEkle(kullanim.value, 1); hesapla(); });
  for (const e of [anapara, taksitSay, faiz, vergi, ilkVade]) e.addEventListener('change', hesapla);
  if (yeni) hesapla(); else planYaz();
  if (odenmisVar) for (const e of [anapara, taksitSay, faiz, vergi, ilkVade, kullanim, banka]) e.disabled = true;
  const dugmeler = [];
  if (!yeni && !izleyiciMi()) dugmeler.push({ ad: 'Sil', tur: 'tehlike sol', tik: async () => {
    if (odenmisVar) throw new Error('Ödenmiş taksidi olan kredi silinemez — önce taksit ödemelerini geri alın');
    if (!(await onay(k.ad + ' kredisi ve kullanım kaydı (bankaya giriş) silinsin mi?', 'Sil', true))) return false;
    for (const h of DB.hareketler.filter(x => x.krediId === k._id)) await kayitYaz('hareketler', h, true);
    await kayitYaz('krediler', k, true);
    const hs = bul('hesaplar', k.hesapId); if (hs && !DB.hareketler.some(h => h.hesapId === hs._id || h.hedefHesapId === hs._id)) await kayitYaz('hesaplar', hs, true);
    bildir('Kredi silindi'); ciz();
  } });
  if (!yeni && !izleyiciMi()) {
    const s = H.krediDurumlari({ krediler: [k] })[0]?.sonraki;
    if (odenmisVar) dugmeler.push({ ad: '↶ Son ödemeyi geri al', tik: () => { setTimeout(() => taksitGeriAl(k), 50); return true; } });
    if (s) dugmeler.push({ ad: 'Taksit öde (' + s.no + ')', tik: () => { setTimeout(() => taksitOde(k, s.no), 50); return true; } });
  }
  dugmeler.push({ ad: 'Vazgeç' }, { ad: 'Kaydet', tur: 'ana', tik: async () => {
    if (!ad.value.trim()) throw new Error('Krediye bir ad verin');
    const P = H.kurus(H.sayiCoz(anapara.value));
    if (!(P > 0)) throw new Error('Kredi tutarını (anapara) girin');
    if (!kullanim.value || !banka.value) throw new Error('Kullanım tarihini ve hesabı girin');
    if (yeni && !bankaSecenek().some(x => x.d === banka.value)) throw new Error('Açık bir hesap seçin');
    if (!taksitler.length) throw new Error('1–600 arası taksit sayısı, ilk vade ve geçerli faiz / vergi oranı girin');
    if (taksitler.reduce((s, t) => s + H.kurus(t.anapara), 0) !== P) throw new Error('Taksit anaparalarının toplamı kredi tutarına eşit olmalı');
    if (taksitler.some(t => !t.odeme && (!t.vade || t.vade < kullanim.value))) throw new Error('Taksit vadesi kullanım tarihinden önce olamaz');
    if (taksitler.some(t => !t.odeme && (t.anapara < 0 || t.faiz < 0 || t.vergi < 0))) throw new Error('Taksit kalemleri negatif olamaz');
    const kul = k.hesapId && DB.hareketler.find(h => h.krediId === k._id && h.hesapId === k.hesapId && !h.iptal);
    const kilit = DB.ayar.kilitTarih;
    if (kilit && ((yeni && bankayaGirsin.checked && kullanim.value <= kilit) ||
      (kul && !odenmisVar && (kul.tarih <= kilit || kullanim.value <= kilit) &&
        (kul.tarih !== kullanim.value || H.kurus(kul.tutar) !== P || kul.hedefHesapId !== banka.value))))
      throw new Error('Kredi kullanım hareketi kilitli döneme yazılamaz');
    Object.assign(k, { ad: ad.value.trim(), aciklama: aciklama.value.trim() });
    if (!odenmisVar) Object.assign(k, { bankaHesapId: banka.value, kullanim: kullanim.value, anapara: P / 100, faizOran: H.sayiCoz(faiz.value), vergiOran: H.sayiCoz(vergi.value), taksitSay: taksitler.length });
    k.taksitler = taksitler.slice().sort(taksitSira).map((t, i) => ({ ...t, no: odenmisVar ? t.no : i + 1 }));
    if (yeni) {
      if (!k._id) k._id = yeniId();
      k.hesapId = k._id + 'hesap';
      k.kullanimHareketiYok = !bankayaGirsin.checked;
      await kayitYaz('hesaplar', { _id: k.hesapId, ad: 'Kredi — ' + k.ad, tur: H.KREDI_HESAP, acilis: k.kullanimHareketiYok ? -k.anapara : 0 });
      await kayitYaz('krediler', k);
      if (!k.kullanimHareketiYok) await kayitYaz('hareketler', { _id: k._id + 'kullanim', tur: 'virman', tarih: k.kullanim, hesapId: k.hesapId, hedefHesapId: k.bankaHesapId, tutar: k.anapara, krediId: k._id, aciklama: 'Kredi kullanımı — ' + k.ad });
      else if (kul) await kayitYaz('hareketler', kul, true);
    } else {
      await kayitYaz('krediler', k);
      if (kul && !odenmisVar && (kul.tarih !== k.kullanim || kul.hedefHesapId !== k.bankaHesapId || H.kurus(kul.tutar) !== P))
        await kayitYaz('hareketler', { ...kul, tarih: k.kullanim, hedefHesapId: k.bankaHesapId, tutar: k.anapara });
      const hs = bul('hesaplar', k.hesapId);
      if (!odenmisVar && k.kullanimHareketiYok && hs && H.kurus(hs.acilis) !== -P) await kayitYaz('hesaplar', { ...hs, acilis: -k.anapara });
    }
    bildir('Kredi kaydedildi: ' + k.ad, 'iyi'); ciz();
  } });
  const form = el('div', { class: 'form' },
    kusak(1, 'Kredi bilgisi',
    el('div', { class: 'satir3' }, alan('Kredi adı', ad), alan('Banka hesabı', banka, 'Kullanım buraya girer, taksitler buradan ödenir'), alan('Kullanım tarihi', kullanim)),
    el('div', { class: 'satir3' }, alan('Kredi tutarı / anapara (₺)', anapara), alan('Taksit sayısı', taksitSay), alan('İlk taksit tarihi', ilkVade)),
    el('div', { class: 'satir3' }, alan('Aylık faiz %', faiz, 'Sözleşmedeki aylık akdi faiz'), alan('Faiz üzerinden vergi %', vergi, 'Ticari kredide BSMV %5; KKDF varsa ekleyin'),
      yeni ? el('label', { class: 'onay-kutu' }, bankayaGirsin, ' Kredi tutarı bankaya girsin (kullanım kaydı)') : el('span'))),
    odenmisVar ? el('p', { class: 'uyari-kutu' }, 'Ödenmiş taksit var: tutar, oran ve banka değiştirilemez; ödenmemiş taksitlerin tarih ve tutarları düzeltilebilir.') : null,
    kusak(2, 'Ödeme planı', el('p', { class: 'aciklama' }, 'Bankanın ödeme planı farklıysa satırlardaki tutarları ve tarihleri plana göre düzeltin.'),
      el('div', { class: 'tablo-kap kredi-plan-kap' }, el('table', { class: 'liste kredi-plan' },
        el('thead', null, el('tr', null, ['Taksit no', 'Vade', 'Anapara', 'Faiz', 'Vergi', 'Tutar', 'Durum'].map(x => el('th', { scope: 'col' }, x)))), planGovde)), planOzet),
    kusak(3, 'Açıklama ve ekler', alan('Açıklama', aciklama), ekBolumu('krediler', k)));
  if (izleyiciMi()) for (const e of form.querySelectorAll('input,select,textarea')) e.disabled = true;
  await pencere(yeni ? 'Yeni Kredi' : 'Kredi — ' + k.ad, form, izleyiciMi() ? [{ ad: 'Kapat' }] : dugmeler, { genis: true });
  if (yeni && !bul('krediler', k._id)) kayitEkleriniSil(k._id);
}

async function taksitOde(kaynak, no) {
  if (izleyiciMi()) return;
  const k = JSON.parse(JSON.stringify(bul('krediler', kaynak._id) || kaynak));
  const t = (k.taksitler || []).find(x => x.no === no); if (!t || t.odeme) return;
  const tarih = el('input', { type: 'date', value: bugun() });
  const banka = secim(bankaSecenek(), k.bankaHesapId, 'Hesap seçin');
  const ana = sayiKutu(t.anapara), faiz = sayiKutu(t.faiz), vergi = sayiKutu(t.vergi);
  const toplam = el('b');
  const tutarOku = () => ({ anapara: H.yuv(H.sayiCoz(ana.value)), faiz: H.yuv(H.sayiCoz(faiz.value)), vergi: H.yuv(H.sayiCoz(vergi.value)) });
  const toplamYaz = () => { toplam.textContent = para(krediTaksitToplami(tutarOku())) + ' ₺'; };
  for (const x of [ana, faiz, vergi]) x.addEventListener('input', toplamYaz);
  toplamYaz();
  const sonuc = await pencere(k.ad + ' — ' + t.no + '. taksit', el('div', { class: 'form' },
    el('p', null, 'Vade ', el('b', null, tarihG(t.vade)), ' · taksit ', el('b', null, para(t.toplam) + ' ₺')),
    el('div', { class: 'satir2' }, alan('Ödeme tarihi', tarih), alan('Ödenen hesap', banka)),
    el('div', { class: 'satir3' }, alan('Anapara (₺)', ana, 'Kredi borcundan düşer'), alan('Faiz (₺)', faiz, 'Gider (finansman)'), alan('Vergi — BSMV / KKDF (₺)', vergi, 'Gider')),
    el('p', { class: 'kredi-odeme-toplam', role: 'status' }, 'Hesaptan çıkacak ', toplam)),
  [{ ad: 'Vazgeç' }, { ad: 'Taksidi öde', tur: 'ana', tik: async () => {
    const { anapara: A, faiz: F, vergi: V } = tutarOku();
    const tutar = krediTaksitToplami({ anapara: A, faiz: F, vergi: V });
    if (A < 0 || F < 0 || V < 0 || tutar <= 0) throw new Error('Tutarları kontrol edin');
    if (!tarih.value || (k.kullanim && tarih.value < k.kullanim)) throw new Error('Ödeme tarihi kredi kullanımından önce olamaz');
    if (!bankaSecenek().some(x => x.d === banka.value)) throw new Error('Ödeme için açık bir hesap seçin');
    if (!bul('hesaplar', k.hesapId)) throw new Error('Kredi hesabı bulunamadı');
    if (DB.ayar.kilitTarih && tarih.value <= DB.ayar.kilitTarih) throw new Error('Ödeme tarihi kilitli dönemde');
    const acik = k.taksitler.filter(x => !x.odeme && x !== t).sort(taksitSira), son = acik[acik.length - 1];
    const fark = H.kurus(t.anapara) - H.kurus(A);
    if (fark && (!son || H.kurus(son.anapara) + fark < 0))
      throw new Error(son ? 'Anapara farkı son açık takside sığmıyor. Ödeme planını düzenleyin.' : 'Son taksidin anaparası kalan borca eşit olmalı');
    const onceki = { anapara: t.anapara, faiz: t.faiz, vergi: t.vergi, toplam: t.toplam };
    const odeme = { tarih: tarih.value, zaman: new Date().toISOString(), onceki };
    const kod = k._id + 't' + t.no, virmanId = kod + 'anapara', belgeId = kod + 'faiz', hareketId = kod + 'odeme';
    if (A > 0) odeme.virmanId = (await kayitYaz('hareketler', { _id: virmanId, tur: 'virman', tarih: tarih.value, hesapId: banka.value, hedefHesapId: k.hesapId, tutar: A, krediId: k._id, aciklama: k.ad + ' — ' + t.no + '. taksit anapara' }))._id;
    else if (bul('hareketler', virmanId)) await kayitYaz('hareketler', bul('hareketler', virmanId), true);
    if (F + V > 0) {
      const b = await kayitYaz('belgeler', { _id: belgeId, tur: 'gider', altTur: 'banka', tarih: tarih.value, vade: tarih.value,
        no: bul('belgeler', belgeId)?.no || H.sonrakiNo(DB.belgeler.filter(x => belgeTip(x) === 'gider'), 'G', tarih.value.slice(0, 4)),
        kategori: 'Kredi Faizi', aciklama: k.ad + ' — ' + t.no + '. taksit faiz', krediId: k._id, kdvDahil: false, cariId: '',
        satirlar: [['Kredi faizi', F], ['BSMV / KKDF', V]].filter(x => x[1] > 0).map(([a, f]) => ({ aciklama: a, miktar: 1, birim: 'Adet', fiyat: f, kdv: 0 })), toplam: H.yuv(F + V) });
      odeme.belgeId = b._id;
      odeme.hareketId = (await kayitYaz('hareketler', { _id: hareketId, tur: 'odeme', tarih: tarih.value, hesapId: banka.value, cariId: '', belgeId: b._id, tutar: H.yuv(F + V), krediId: k._id, aciklama: k.ad + ' — ' + t.no + '. taksit faiz / vergi' }))._id;
    } else {
      for (const [tablo, id] of [['hareketler', hareketId], ['belgeler', belgeId]]) {
        const kayit = bul(tablo, id);
        if (kayit) await kayitYaz(tablo, kayit, true);
      }
    }
    const yeniTaksitler = k.taksitler.map(x => {
      if (x === t) return { ...x, anapara: A, faiz: F, vergi: V, toplam: tutar, odeme };
      if (x !== son || !fark) return x;
      odeme.aktarilanFark = { no: x.no, kurus: fark };
      const duzeltilen = { ...x, anapara: (H.kurus(x.anapara) + fark) / 100 };
      return { ...duzeltilen, toplam: krediTaksitToplami(duzeltilen) };
    });
    await kayitYaz('krediler', { ...k, taksitler: yeniTaksitler });
    return true;
  } }]);
  if (sonuc === true) { bildir(t.no + '. taksit ödendi', 'iyi'); ciz(); }
}

async function taksitGeriAl(kaynak) {
  const k = JSON.parse(JSON.stringify(bul('krediler', kaynak._id) || kaynak));
  const odenen = (k.taksitler || []).filter(t => t.odeme).sort((x, y) => String(x.odeme.zaman || x.odeme.tarih || '').localeCompare(String(y.odeme.zaman || y.odeme.tarih || '')));
  const t = odenen[odenen.length - 1]; if (!t || izleyiciMi()) return;
  if (!(await onay(t.no + '. taksit ödemesi geri alınsın mı? Anapara virmanı, faiz gideri ve ödemesi silinir.', 'Geri al', true))) return;
  try {
    const { onceki, aktarilanFark } = t.odeme;
    const hedef = aktarilanFark && k.taksitler.find(x => x.no === aktarilanFark.no);
    if (aktarilanFark && (!hedef || hedef.odeme || H.kurus(hedef.anapara) - aktarilanFark.kurus < 0))
      throw new Error('Sonraki taksit değiştiği için anapara farkı geri alınamıyor. Ödeme planını kontrol edin.');
    const kayitlar = [['hareketler', t.odeme.virmanId], ['hareketler', t.odeme.hareketId], ['belgeler', t.odeme.belgeId]]
      .map(([tablo, id]) => [tablo, id && bul(tablo, id)]).filter(([, x]) => x);
    if (DB.ayar.kilitTarih && kayitlar.some(([tablo, x]) => H.kilitIhlali(DB.ayar.kilitTarih, tablo, x, null)))
      throw new Error('Ödeme kilitli dönemde olduğu için geri alınamıyor');
    for (const [tablo, x] of kayitlar) await kayitYaz(tablo, x, true);
    if (hedef) { hedef.anapara = (H.kurus(hedef.anapara) - aktarilanFark.kurus) / 100; hedef.toplam = krediTaksitToplami(hedef); }
    if (onceki) Object.assign(t, onceki);
    delete t.odeme;
    await kayitYaz('krediler', k); bildir('Taksit ödemesi geri alındı'); ciz();
  } catch (e) { bildir(e.message, 'hata'); }
}
