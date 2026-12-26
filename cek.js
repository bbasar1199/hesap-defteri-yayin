'use strict';

const CEK_DURUM_AD = { portfoy: 'Portföyde', tahsil: 'Tahsil edildi', ciro: 'Ciro edildi', karsiliksiz: 'Karşılıksız', iade: 'İade edildi', odenecek: 'Ödenecek', odendi: 'Ödendi',
  kismi: 'Kısmen kapandı', karma: 'Parça parça kapandı' };
const CEK_DURUM_RENK = { portfoy: 'sari', odenecek: 'sari', tahsil: 'yesil', odendi: 'yesil', ciro: 'gri', karsiliksiz: 'kirmizi', iade: 'gri', kismi: 'sari', karma: 'yesil' };
const CEK_ISLEM_AD = { tahsil: 'Tahsil', ciro: 'Ciro', odendi: 'Ödendi', karsiliksiz: 'Karşılıksız' };
const cekKapatanAd = (k, yon) => CEK_ISLEM_AD[k.cekDurum || (k.tur === 'virman' ? (yon === 'alinan' ? 'tahsil' : 'odendi') : 'ciro')];
const nakitHesapSecenek = () => DB.hesaplar.filter(a => !a.arsiv && H.nakitHesapMi(a)).map(a => ({ d: a._id, a: a.ad }));

async function cekHesabi(tur) {
  let a = DB.hesaplar.find(x => x.tur === tur && !x.arsiv);
  if (!a) a = await kayitYaz('hesaplar', { ad: tur === 'cekAlinan' ? 'Alınan Çek / Senet' : 'Verilen Çek / Senet', tur, acilis: 0 });
  return a;
}

EKRANLAR.cekler = {
  ciz(k, yonP, id) {
    const yon = yonP === 'verilen' ? 'verilen' : 'alinan', g = bugun();
    const hepsi = H.cekDurumlari(DB, g).filter(c => c.yon === yon && (!id || c.hareket._id === id));
    const secenekler = [['', 'Tümü'], ['acik', yon === 'alinan' ? 'Portföyde' : 'Ödenecek'],
      ['kapali', 'Kapanan'], ['gecikmis', 'Vadesi geçmiş'], ['yaklasan', '30 gün içinde']];
    const durumSec = secim(secenekler.map(([d, a]) => ({ d, a })), id ? '' : 'acik');
    const vadeFiltre = hizliSecenekler('Çek ve senet durumu', secenekler, durumSec);
    const turSec = secim([{ d: 'cek', a: 'Çek' }, { d: 'senet', a: 'Senet' }], '', 'Her iki tür');
    const ara = el('input', { type: 'search', placeholder: 'Belge no, banka veya cari' });
    const yol = 'cekler/' + yon, yazabilir = !izleyiciMi(), son = H.gunEkle(g, 30);
    const ozet = el('div', { class: 'kartlar kucuk calisma-kartlar dort', 'aria-label': 'Görünen çek ve senetlerin özeti' });
    const sayi = el('span', { class: 'liste-sayi', role: 'status' });
    k.append(calismaBaslik('Çek / Senet', { simge: 'cek', alt: yon === 'alinan' ? 'Alınan belgeler, vadeler ve tahsilatlar' : 'Verilen belgeler, vadeler ve ödemeler',
      ana: yazabilir && !id ? dugme(yon === 'alinan' ? '+ Çek / Senet Al' : '+ Çek / Senet Ver', () => cekForm(yon, {}), 'ana') : null }),
      calismaSekmeleri('Çek ve senet yönü', [['cekler/alinan', 'Alınan'], ['cekler/verilen', 'Verilen']], yol), ozet);
    const kolonlar = [
      { ad: 'Vade', al: c => c.vade, tur: 'tarih' }, { ad: 'Tür', al: c => (c.hareket.cek.seri === 'senet' ? 'Senet' : 'Çek') },
      { ad: 'No', al: c => c.hareket.cek.no || '' }, { ad: 'Banka', al: c => c.hareket.cek.banka || '' },
      { ad: yon === 'alinan' ? 'Müşteri / keşideci' : 'Alıcı', al: c => cariAd(c.hareket.cariId) + (c.hareket.cek.kesideci && kucuk(c.hareket.cek.kesideci) !== kucuk(cariAd(c.hareket.cariId)) ? ' · ' + c.hareket.cek.kesideci : '') || '—', sinif: 'uzun', mobil: 'mobil-kimlik' },
      { ad: 'Tutar', al: c => c.tutar, tur: 'paraK' },
      { ad: yon === 'alinan' ? 'Kalan' : 'Kalan borç', al: c => c.kalan, tur: 'paraK', toplam: true },
      { ad: 'Durum', al: c => CEK_DURUM_AD[c.durum], ciz: c => {
        const yazi = (c.gecikti ? 'Vadesi geçti · ' : '') + CEK_DURUM_AD[c.durum] + (c.kapanis && c.durum === 'ciro' ? ' → ' + cariAd(c.kapanis.cariId) : '');
        const sinif = 'rozet ' + (c.gecikti ? 'kirmizi' : CEK_DURUM_RENK[c.durum]);
        return c.kapanislar.length
          ? el('button', { type: 'button', class: sinif, title: 'Kapanan: ' + paraK(c.kapatilan) + ' ₺ — parçaları göster', onclick: e => { e.stopPropagation(); cekGecmis(c).catch(x => bildir(x.message, 'hata')); } }, yazi + ' ▾')
          : el('span', { class: sinif }, yazi);
      } },
    ];
    const yaklasan = c => c.acik && !c.gecikti && !!c.vade && c.vade <= son;
    const excelKolon = kolonlar.concat([{ ad: 'Kapanan tutar', al: c => c.kapatilan, tur: 'paraK' },
      { ad: 'Vade durumu', al: c => c.gecikti ? 'Vadesi geçmiş' : yaklasan(c) ? '30 gün içinde' : '' }]);
    if (yazabilir) kolonlar.push({ ad: 'İşlem', al: () => '', siralama: false, mobil: 'mobil-islemler', ciz: c => el('span', { class: 'dugmeler' }, cekIslemleri(c)) });
    const kosullar = { acik: c => c.acik, kapali: c => !c.acik, gecikmis: c => c.gecikti, yaklasan };
    const satirlar = () => {
      const a = kucuk(ara.value.trim());
      const uyuyor = kosullar[durumSec.value];
      return hepsi.filter(c => (!uyuyor || uyuyor(c)) &&
        (!turSec.value || turSec.value === (c.hareket.cek.seri === 'senet' ? 'senet' : 'cek')) &&
        (!a || kucuk([c.hareket.cek.no, c.hareket.cek.banka, c.hareket.cek.kesideci, cariAd(c.hareket.cariId)].join(' ')).includes(a)));
    };
    const suzgec = id ? null : listeSuzgeci(yol, [['Durum', durumSec, vadeFiltre.gorunum], ['Ara', ara], ['Tür', turSec]],
      () => { vadeFiltre.guncelle(); t.firstChild._yenile(satirlar()); });
    vadeFiltre.guncelle();
    const t = tablo({ kolonlar, satirlar: satirlar(), satirSinif: c => c.gecikti ? 'gecikti' : '',
      satirTik: c => c.acik && yazabilir ? cekForm(c.yon, c.hareket) : cekGecmis(c),
      bos: id ? 'Bağlı çek veya senet bulunamadı.' : 'Bu filtrelere uyan çek veya senet yok.', gorunenDegisti: s => {
        const acik = s.filter(c => c.acik), gecikmis = acik.filter(c => c.gecikti), yakin = acik.filter(yaklasan);
        const kart = (ad, liste, deger, simge, filtre, sinif) => ozetKart(ad,
          paraK(liste.reduce((t, c) => t + c[deger], 0)) + ' ₺', liste.length + ' adet', sinif,
          !id && liste.length && durumSec.value !== filtre ? () => vadeFiltre.sec(filtre) : null, simge);
        const etiket = s.length + ' kayıt';
        if (sayi.textContent !== etiket) sayi.textContent = etiket;
        ozet.replaceChildren(kart('Belge toplamı', s, 'tutar', 'belge', durumSec.value),
          kart(yon === 'alinan' ? 'Portföyde kalan' : 'Ödenecek kalan', acik, 'kalan', 'cek', 'acik'),
          kart('Vadesi geçmiş', gecikmis, 'kalan', 'saat', 'gecikmis', gecikmis.length ? 'uyari' : ''),
          kart('30 gün içinde', yakin, 'kalan', 'takvim', 'yaklasan'));
      } });
    t.classList.add('calisma-liste', 'cek-liste');
    if (suzgec) k.append(suzgec);
    k.append(el('div', { class: 'liste-ust bolum-ust' }, el('h2', null, id ? 'Bağlı kayıt' : yon === 'alinan' ? 'Alınan çek ve senetler' : 'Verilen çek ve senetler'), sayi,
      id ? el('a', { class: 'dugme calisma-liste-baglanti', href: '#' + yol }, 'Listeye dön') : null, dugme('Excel', () => csvIndir('cek-senet-' + yon, excelKolon, satirlar()))), t);
  }
};

function cekIslemleri(c) {
  const d = [];
  const sar = f => async () => { try { await f(); } catch (e) { bildir(e.message, 'hata'); } };
  if (c.acik) {
    if (c.yon === 'alinan') {
      d.push(el('button', { type: 'button', class: 'dugme ana', onclick: sar(() => cekKapat(c, 'tahsil')) }, 'Tahsil'));
      d.push(el('button', { type: 'button', class: 'dugme', onclick: sar(() => cekKapat(c, 'ciro')) }, 'Ciro'));
      d.push(el('button', { type: 'button', class: 'dugme tehlike', onclick: sar(() => cekKapat(c, 'karsiliksiz')) }, 'Karşılıksız'));
    } else d.push(el('button', { type: 'button', class: 'dugme ana', onclick: sar(() => cekKapat(c, 'odendi')) }, 'Ödendi'));
  } else if (c.kapanis) {
    d.push(el('button', { type: 'button', class: 'dugme', onclick: sar(async () => {
      if (!(await onay('Son işlem (' + cekKapatanAd(c.kapanis, c.yon) + ' ' + paraK(H.kurus(c.kapanis.tutar)) + ' ₺) geri alınsın mı? Tutar çekin kalanına döner.', 'Geri al', true))) return;
      await kayitYaz('hareketler', c.kapanis, true); bildir('İşlem geri alındı'); ciz();
    }) }, 'Geri al'));
  }
  return d;
}

async function cekGecmis(c) {
  const h0 = c.hareket, ad = (h0.cek.seri === 'senet' ? 'Senet ' : 'Çek ') + (h0.cek.no || '');
  const hedef = k => k.tur === 'virman' ? hesapAd(c.yon === 'alinan' ? k.hedefHesapId : k.hesapId) : cariAd(k.cariId);
  const liste = el('div', { class: 'tablo-kap' }), ust = el('p');
  const bilgi = el('p', { class: 'aciklama' }, [cariAd(h0.cariId), h0.cek.banka, 'Vade ' + tarihG(c.vade)].filter(Boolean).join(' · '));
  const yaz = () => {
    const T = H.cekDurumlari(DB).find(x => x.hareket._id === h0._id), ks = T.kapanislar;
    ust.replaceChildren(el('b', null, ad), ' · toplam ' + paraK(T.tutar) + ' ₺ · kapanan ' + paraK(T.kapatilan) + ' ₺ · kalan ', el('b', null, paraK(T.kalan) + ' ₺'));
    liste.replaceChildren(ks.length ? el('table', { class: 'liste' }, el('thead', null, el('tr', null, ['Tarih', 'İşlem', 'Tutar', 'Nereye / kime', ''].map(x => el('th', null, x)))),
      el('tbody', null, ks.map(k => el('tr', null, el('td', null, tarihG(k.tarih)), el('td', null, cekKapatanAd(k, c.yon)), el('td', { class: 'sag' }, paraK(H.kurus(k.tutar))),
        el('td', null, hedef(k)), el('td', null, izleyiciMi() ? '' : el('button', { type: 'button', class: 'dugme', onclick: async () => {
          if (!(await onay(cekKapatanAd(k, c.yon) + ' ' + paraK(H.kurus(k.tutar)) + ' ₺ geri alınsın mı?', 'Geri al', true))) return;
          try { await kayitYaz('hareketler', k, true); bildir('Parça geri alındı'); yaz(); ciz.sessiz = true; ciz(); } catch (e) { bildir(e.message, 'hata'); }
        } }, 'Geri al')))))) : el('p', { class: 'aciklama' }, 'Kapanan parça yok.'));
  };
  yaz();
  await pencere('Çek / Senet Geçmişi', el('div', { class: 'form' }, ust, bilgi, liste), [{ ad: 'Kapat', tur: 'ana' }], { genis: true });
}

async function cekForm(yon, kaynak) {
  const yeni = !kaynak._id, h = JSON.parse(JSON.stringify(kaynak)), c = h.cek || {};
  const cari = cariKutu(h.cariId, yon === 'alinan' ? 'musteri' : 'tedarikci');
  const seri = secim([{ d: 'cek', a: 'Çek' }, { d: 'senet', a: 'Senet' }], c.seri || 'cek');
  const tarih = el('input', { type: 'date', value: h.tarih || bugun() }), vade = el('input', { type: 'date', value: c.vade || H.gunEkle(bugun(), 30) });
  const tutar = sayiKutu(h.tutar), no = el('input', { type: 'text', value: c.no || '' }), banka = el('input', { type: 'text', value: c.banka || '' });
  const kesideci = el('input', { type: 'text', value: c.kesideci || '', placeholder: 'Çeki yazan (müşteriden farklıysa)' });
  const aciklama = el('input', { type: 'text', value: h.aciklama || '' });
  const belge = el('select');
  const belgeDoldur = () => {
    const cid = cariKutuId(cari), bt = yon === 'alinan' ? 'satis' : 'gider', d = H.dagitim(DB);
    belge.replaceChildren(el('option', { value: '' }, '— otomatik (en eski vade) —'), ...DB.belgeler.filter(b => !b.iptal && b.tur === bt && cid && b.cariId === cid && ((d.kalan.get(b._id) || 0) > 0 || b._id === h.belgeId))
      .map(b => el('option', { value: b._id, selected: b._id === h.belgeId }, b.no + ' · ' + tarihG(b.vade || b.tarih) + ' · kalan ' + paraK(d.kalan.get(b._id) || 0))));
  };
  cari.querySelector('input').addEventListener('change', belgeDoldur); belgeDoldur();
  const dugmeler = [];
  if (!yeni) dugmeler.push({ ad: 'Sil', tur: 'tehlike sol', tik: async () => {
    if (DB.hareketler.some(x => x.cekId === h._id && !x.iptal)) throw new Error('Kaydı silmek için önce bağlı işlemleri Geçmiş ekranından geri alın.');
    if (!(await onay('Bu ' + (c.seri === 'senet' ? 'senet' : 'çek') + ' kaydı silinsin mi?', 'Sil', true))) return false;
    await kayitYaz('hareketler', h, true); ciz();
  } });
  dugmeler.push({ ad: 'Vazgeç' }, { ad: 'Kaydet', tur: 'ana', tik: async () => {
    const cid = cariKutuId(cari), t = H.yuv(H.sayiCoz(tutar.value));
    if (!cid) throw new Error('Listeden cari seçin');
    if (t <= 0) throw new Error('Tutar girin');
    if (!tarih.value) throw new Error('Alış / veriliş tarihini girin');
    if (!yeni) { const T = H.cekDurumlari(DB).find(x => x.hareket._id === h._id); if (T && H.kurus(t) < T.kapatilan) throw new Error('Tutar, çekten şimdiye kadar kapanan ' + paraK(T.kapatilan) + ' ₺\'nin altına inemez (önce Geçmiş\'ten parçayı geri alın)'); }
    if (!vade.value) throw new Error('Vade girin');
    const hesap = await cekHesabi(yon === 'alinan' ? 'cekAlinan' : 'cekVerilen');
    Object.assign(h, { tur: yon === 'alinan' ? 'tahsilat' : 'odeme', tarih: tarih.value, hesapId: hesap._id, cariId: cid, belgeId: belge.value, tutar: t,
      aciklama: aciklama.value.trim() || ((seri.value === 'senet' ? 'Senet ' : 'Çek ') + (no.value.trim() || '')),
      cek: { seri: seri.value, no: no.value.trim(), banka: banka.value.trim(), vade: vade.value, kesideci: kesideci.value.trim() } });
    await kayitYaz('hareketler', h); bildir((seri.value === 'senet' ? 'Senet' : 'Çek') + ' kaydedildi', 'iyi'); ciz();
  } });
  await pencere(yon === 'alinan' ? 'Müşteriden Çek / Senet' : 'Tedarikçiye Çek / Senet', el('div', { class: 'form' },
    kusak(1, 'Çek / senet bilgisi',
    el('div', { class: 'satir3' }, alan(yon === 'alinan' ? 'Müşteri' : 'Tedarikçi', cari), alan('Tür', seri), alan('Alış / veriliş tarihi', tarih)),
    el('div', { class: 'satir3' }, alan('Tutar (₺)', tutar), alan('Vade', vade), alan(yon === 'alinan' ? 'Çek / senet no' : 'Çek no', no)),
    el('div', { class: 'satir2' }, alan('Banka / şube', banka), yon === 'alinan' ? alan('Keşideci', kesideci) : el('span'))),
    kusak(3, 'Belge ve açıklama', alan('Kapattığı belge', belge, 'Boş bırakılırsa carinin en eski vadeli belgesi kapanır'), alan('Açıklama', aciklama))), dugmeler, { genis: true });
}

async function cekKapat(c, islem) {
  const h0 = c.hareket, ad = (h0.cek.seri === 'senet' ? 'Senet ' : 'Çek ') + (h0.cek.no || '');
  const tarih = el('input', { type: 'date', value: bugun() > c.vade ? bugun() : c.vade });
  const hesap = secim(nakitHesapSecenek(), (nakitHesapSecenek().find(x => (bul('hesaplar', x.d) || {}).tur === 'banka') || nakitHesapSecenek()[0] || {}).d);
  const cari = cariKutu('', 'tedarikci');
  const aciklama = el('input', { type: 'text' });
  const tutarK = sayiKutu(c.kalan / 100);   // PARÇALI: varsayılan kalanın tamamı; daha küçük yazılırsa çek kalanla açık kalır
  const baslik = { tahsil: 'Tahsil et', ciro: 'Ciro et (tedarikçiye ver)', karsiliksiz: 'Karşılıksız / iade', odendi: 'Ödendi' }[islem];
  const govde = el('div', { class: 'form' }, el('p', null, el('b', null, ad), ' · ', paraK(c.tutar) + ' ₺' + (c.kapatilan ? ' (kapanan ' + paraK(c.kapatilan) + ' · kalan ' + paraK(c.kalan) + ')' : '') + ' · vade ' + tarihG(c.vade) + ' · ' + cariAd(h0.cariId)),
    el('div', { class: 'satir2' }, alan('Tutar (₺)', tutarK, 'Kalan ' + paraK(c.kalan) + ' ₺ — daha azını yazarsanız çek parça parça kapanır'), alan('Tarih', tarih)),
    el('div', { class: 'satir2' },
      islem === 'tahsil' ? alan('Yatan hesap', hesap) : islem === 'odendi' ? alan('Ödenen hesap', hesap) : islem === 'ciro' ? alan('Ciro edilen tedarikçi', cari) : el('span'), el('span')),
    islem === 'karsiliksiz' ? el('p', { class: 'uyari-kutu' }, 'Çek portföyden çıkar ve tutar müşterinin borcuna geri yazılır.') : null,
    alan('Açıklama', aciklama));
  const sonuc = await pencere(baslik, govde, [{ ad: 'Vazgeç' }, { ad: baslik, tur: islem === 'karsiliksiz' ? 'tehlike ana' : 'ana', tik: async () => {
    const t = H.yuv(H.sayiCoz(tutarK.value)), a = aciklama.value.trim(), parca = H.kurus(t) < c.kalan;
    if (!tarih.value) throw new Error('İşlem tarihi girin');
    if (tarih.value < h0.tarih) throw new Error('İşlem tarihi çekin kayıt tarihinden önce olamaz');
    if (!(H.kurus(t) > 0)) throw new Error('Tutar girin');
    if (H.kurus(t) > c.kalan) throw new Error('Tutar çekin kalanından (' + paraK(c.kalan) + ' ₺) büyük olamaz');
    const ek = parca ? ' (parça)' : '';
    let k;
    if (islem === 'tahsil') k = { tur: 'virman', hesapId: h0.hesapId, hedefHesapId: hesap.value, tutar: t, aciklama: a || ad + ' tahsil' + ek };
    else if (islem === 'odendi') k = { tur: 'virman', hesapId: hesap.value, hedefHesapId: h0.hesapId, tutar: t, aciklama: a || ad + ' ödendi' + ek };
    else if (islem === 'ciro') {
      const cid = cariKutuId(cari); if (!cid) throw new Error('Listeden tedarikçi seçin');
      k = { tur: 'odeme', hesapId: h0.hesapId, cariId: cid, tutar: t, aciklama: a || ad + ' ciro (' + cariAd(h0.cariId) + ')' + ek };
    } else k = { tur: 'odeme', hesapId: h0.hesapId, cariId: h0.cariId, tutar: t, cekDurum: 'karsiliksiz', aciklama: a || ad + ' karşılıksız' + ek };
    if ((islem === 'tahsil' || islem === 'odendi') && !hesap.value) throw new Error('Kasa / banka hesabı yok');
    await kayitYaz('hareketler', Object.assign(k, { tarih: tarih.value, cekId: h0._id }));
    return true;
  } }]);
  if (sonuc) { bildir(baslik + ': ' + ad, 'iyi'); ciz(); }
}
