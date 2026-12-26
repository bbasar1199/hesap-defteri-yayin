
const ED_SEKMELER = [['giden', 'Gönderilenler'], ['bekleyen', 'Bekleyenler'], ['earsiv', 'e-Arşiv'], ['emustahsil', 'e-Müstahsil'], ['esmm', 'e-SMM'], ['irsaliye', 'e-İrsaliye'],
  ['gelen', 'Gelen e-Fatura'], ['girsaliye', 'Gelen e-İrsaliye'], ['mukellef', 'Mükellef sorgusu'], ['ayar', 'Ayarlar']];
const edBekleyenMi = b => b.tur === 'satis' && b.altTur !== 'gelir' && b.altTur !== 'smm' && !b.iptal && !(b.eBelge && b.eBelge.ettn);
const edIrsaliyeAdayi = b => !b.iptal && !(b.eIrsaliye && b.eIrsaliye.ettn) && !(b.irsaliyeRef || []).length && ['satis', 'siparis'].includes(belgeTip(b)) && !H.iadeMi(b)
  && b.durum !== 'faturalandi' && !(b.tur === 'siparis' && teklifBagli(b, 'satis')) && (b.satirlar || []).some(s => s.aciklama && +s.miktar);
const edMmBekleyenMi = b => b.altTur === 'mustahsil' && !b.iptal && !(b.eBelge && b.eBelge.ettn);
const edArsivAdayi = b => { const c = bul('cariler', b.cariId) || {}; return !c.pk && String(c.vkn || '').replace(/\D/g, '').length !== 10; };
function edSatirDugmeleri(b) {
  const eb = b.eBelge, ic = f => async e => {
    const dugme = e.currentTarget;
    dugme.disabled = true;
    try { await f(b); if (dugme.isConnected) ciz(); }
    catch (x) { bildir(x.message, 'hata'); }
    finally { dugme.disabled = false; }
  };
  const d = [el('button', { type: 'button', class: 'dugme', onclick: e => { e.stopPropagation(); (eb.tur === 'eMustahsil' ? eMmGoruntu : eResmiGoster)(b).catch(x => bildir(x.message, 'hata')); } }, 'Görüntü'),
    !izleyiciMi() ? el('button', { type: 'button', class: 'dugme', onclick: ic(eDurumSor) }, 'Durum') : null];
  if (eb.durum === 'Taslak' && !izleyiciMi()) d.push(el('button', { type: 'button', class: 'dugme', onclick: ic(eTaslakOnayla) }, 'Onayla'));
  if ((eb.tur === 'eArsiv' || eb.tur === 'eSmm') && !b.iptal && EB_IPTAL_EDER.includes(eb.entegrator) && !izleyiciMi()) d.push(el('button', { type: 'button', class: 'dugme tehlike', onclick: ic(eIptal) }, 'İptal'));
  return el('div', { class: 'dugmeler' }, d);
}
const edTurAd = t => ({ eFatura: 'e-Fatura', eArsiv: 'e-Arşiv', eMustahsil: 'e-Müstahsil', eSmm: 'e-SMM' })[t] || t || '';
const edTarih = b => String(b.eBelge?.tarih || b.eBelge?.gonderim || b.tarih || '').slice(0, 10);
const edDurum = b => b.iptal ? 'İptal' : eDurumTr(b.eBelge.durum) || 'Durum bilinmiyor';
const edHedef = id => ({ gelen: 'gelen', girsaliye: 'gelenirsaliye' })[id] || 'edonusum/' + id;
const edOrtam = A => el('span', { class: 'ed-ortam' },
  el('span', { class: 'ed-ortam-rozet' + (A.ortam === 'PROD' ? ' canli' : '') }, A.ortam === 'PROD' ? 'Canlı ortam' : 'Deneme ortamı'),
  A.entegrator ? EB_ENT_AD[A.entegrator] || A.entegrator : 'Entegratör seçilmedi');

function edGezinti(etkin) {
  const yollar = ED_SEKMELER.map(([id, ad]) => [edHedef(id), ad]);
  const secimKutu = secim(yollar.map(([d, a]) => ({ d, a })), edHedef(etkin));
  secimKutu.addEventListener('change', () => git(secimKutu.value));
  return el('div', { class: 'ed-gezinti' }, calismaSekmeleri('e-Dönüşüm bölümleri', yollar, edHedef(etkin)),
    el('div', { class: 'ed-mobil-gezinti' }, calismaSekmeleri('Sık kullanılan e-Dönüşüm bölümleri', yollar.slice(0, 2), edHedef(etkin)),
      alan('e-Dönüşüm bölümü', secimKutu)));
}

function edGelenEkrani(k, { baslik, sekme, istek, tabloCiz }) {
  const g = bugun();
  const bas = el('input', { type: 'date', value: H.gunEkle(g, -29) }), bit = el('input', { type: 'date', value: g });
  const hizliTarih = hizliTarihAraligi(bas, bit, g, { tumDahil: false, son30Dahil: true, ayBuguneKadar: true });
  hizliTarih.guncelle();
  const uyari = tarihAraligiUyarisi(), durum = el('p', { class: 'ed-baglanti', role: 'status' }, 'Tarih aralığını seçip Getir’e basın.');
  const kap = el('div', { class: 'ed-icerik' });
  const getir = async () => {
    if (du.disabled) return;
    if (!bas.value || !bit.value) { durum.textContent = 'Başlangıç ve bitiş tarihini girin.'; return; }
    if (!tarihAraligiGecerli(bas, bit, uyari)) return;
    if (!eAyar().entegrator) { durum.textContent = 'e-Dönüşüm ayarlarından bir entegratör seçin.'; return; }
    du.disabled = bas.disabled = bit.disabled = true;
    for (const b of hizliTarih.gorunum.children) b.disabled = true;
    du.textContent = 'Getiriliyor…';
    durum.textContent = 'Entegratörden alınıyor…';
    try {
      await eTestParolaHazirla();
      const r = await eKopru({ ...istek(), basTarih: bas.value, bitTarih: bit.value });
      if (!r.ok) throw new Error(r.hata || 'Liste alınamadı');
      if (!kap.isConnected) return;
      const liste = [...(r.kayitlar || [])].sort((x, y) => (y.tarih || '').localeCompare(x.tarih || ''));
      kap.replaceChildren(...tabloCiz(liste));
      durum.textContent = liste.length + ' kayıt getirildi.';
    } catch (e) { durum.textContent = 'Liste alınamadı. ' + e.message; }
    finally {
      du.disabled = bas.disabled = bit.disabled = false;
      for (const b of hizliTarih.gorunum.children) b.disabled = false;
      du.textContent = 'Getir';
    }
  };
  const du = dugme('Getir', getir, 'ana');
  for (const a of [bas, bit]) a.addEventListener('change', () => {
    const gecerli = tarihAraligiGecerli(bas, bit, uyari);
    hizliTarih.guncelle();
    du.disabled = !gecerli;
    kap.replaceChildren();
    k.querySelector('.tablo-arac')?.remove();
    durum.textContent = gecerli ? 'Seçili tarih aralığı için Getir’e basın.' : '';
  });
  k.append(calismaBaslik(baslik, { simge: 'belge', alt: edOrtam(eAyar()), geri: el('a', { class: 'calisma-geri', href: '#edonusum' }, '← e-Dönüşüm'),
    ana: du, islemler: [ekranIzinli('alislar') ? el('a', { class: 'dugme', href: '#alislar' }, 'Alışlar') : null] }),
    edGezinti(sekme), el('div', { class: 'suzgec liste-suzgec' }, hizliTarih.gorunum, alan('Başlangıç', bas), alan('Bitiş', bit)), uyari, durum, kap);
  return getir;
}

function edListe(govde, { baslik, kimlik, kolonlar, belge, arama, suzgecler = [], eylemler, excel, bos, satirTik }) {
  const ara = el('input', { type: 'search', placeholder: 'Belge no, cari veya ETTN', 'aria-label': baslik + ' içinde ara' });
  const sayi = el('span', { class: 'liste-sayi', role: 'status' });
  const satirlar = () => {
    const a = kucuk(ara.value.trim());
    return belge.filter(b => (!a || kucuk(arama(b).join(' ')).includes(a)) &&
      suzgecler.every(([, s, deger]) => !s.value || s.value === deger(b)));
  };
  const secimleriGuncelle = () => suzgecler.forEach(([, , , hizli]) => hizli?.guncelle());
  const suzgec = listeSuzgeci(kimlik, [['Ara', ara], ...suzgecler.map(([ad, s, , hizli]) => [ad, s, hizli?.gorunum])],
    () => { secimleriGuncelle(); t.firstChild._yenile(satirlar()); });
  secimleriGuncelle();
  const t = tablo({ kolonlar, satirlar: satirlar(), satirTik, bos, gorunenDegisti: s => {
    const etiket = s.length + ' kayıt';
    if (sayi.textContent !== etiket) sayi.textContent = etiket;
  } });
  t.classList.add('calisma-liste', 'ed-liste');
  const gorunen = () => t.firstChild._tb.satirlar();
  govde.append(suzgec, el('div', { class: 'liste-ust bolum-ust' }, el('h2', null, baslik), sayi,
    ...(eylemler?.(gorunen) || []), excel ? dugme('Excel', () => csvIndir(excel, kolonlar.filter(k => k.ad), satirlar())) : null), t);
}

const edArama = b => [b.eBelge?.no, b.eBelge?.ettn, b.no, cariAd(b.cariId), b.aciklama];
const edDurumKolonu = { ad: 'Durum', al: edDurum, ciz: b => el('span', { class: 'ed-durum' }, eBelgeRozet(b), ' ', edDurum(b)) };
const edIslemKolonu = { ad: '', al: () => '', mobil: 'mobil-islemler', ciz: edSatirDugmeleri };
const edGonderKolonu = (ad, ac) => ({ ad: '', al: () => '', mobil: 'mobil-islemler', ciz: b => dugme(ad, () => ac(b), 'ana') });
const edCariKolonu = ad => ({ ad, al: b => cariAd(b.cariId) || '—', sinif: 'uzun', mobil: 'mobil-kimlik' });

EKRANLAR.edonusum = {
  ciz(k, sekme, filtre) {
    sekme = ED_SEKMELER.some(s => s[0] === sekme) ? sekme : 'giden';
    if (sekme === 'gelen') { git('gelen'); return; }
    if (sekme === 'girsaliye') { git('gelenirsaliye'); return; }
    const A = eAyar();
    const giden = DB.belgeler.filter(b => b.eBelge && b.eBelge.ettn);
    const bekleyen = DB.belgeler.filter(edBekleyenMi);
    const buAy = bugun().slice(0, 7);
    const mmBekleyen = DB.belgeler.filter(edMmBekleyenMi);
    const ayGiden = giden.filter(b => edTarih(b).slice(0, 7) === buAy);
    const durumSatir = el('p', { class: 'ed-baglanti', role: 'status' }, 'Bağlantı durumu kontrol ediliyor…');
    (async () => {
      try {
        const d = await api('/api/edonusumDurum?firma=' + FIRMA);
        const sifre = A.entegrator && (d.parolali || []).includes(A.entegrator + '_' + (A.ortam || 'TEST'));
        durumSatir.replaceChildren(d.kopru ? 'e-Dönüşüm köprüsü hazır' : el('span', { class: 'eksi' }, 'e-Dönüşüm köprüsü bulunamadı'),
          ' · ', A.entegrator ? (sifre ? 'Şifre kayıtlı' : (A.ortam !== 'PROD' ? 'Deneme hesabı' : el('span', { class: 'eksi' }, 'Canlı şifre girilmemiş'))) : 'Entegratör seçilmedi');
      } catch (e) { durumSatir.textContent = e.message; }
    })();
    const govde = el('div', { class: 'ed-icerik' });
    const yazabilir = !izleyiciMi();
    k.append(calismaBaslik('e-Dönüşüm', { simge: 'esenk', alt: edOrtam(A),
      ana: yazabilir && ekranIzinli('satislar') ? dugme('+ Satış faturası', () => belgeForm(yeniBelge('satis')), 'ana') : null,
      islemler: yazabilir ? [dugme('+ e-İrsaliye', () => belgeForm(yeniBelge('irsaliye'))),
        ekranIzinli('alislar') ? dugme('+ Müstahsil makbuzu', () => belgeForm(yeniBelge('mustahsil'))) : null] : [] }),
      edGezinti(sekme), durumSatir, govde);

    if (sekme === 'giden') {
      const smmBekleyen = DB.belgeler.filter(smmBekleyenMi).length, makbuzlar = mmBekleyen.length + smmBekleyen;
      const donemSec = secim([{ d: buAy, a: 'Bu ay' }], '', 'Tüm tarihler');
      govde.append(el('div', { class: 'kartlar kucuk calisma-kartlar ed-ozet' },
        ozetKart('Bu ay giden', String(ayGiden.length), '', '', ayGiden.length ? () => {
          donemSec.value = buAy;
          donemSec.dispatchEvent(new Event('change'));
          donemSec.focus();
        } : null, 'esenk'),
        ozetKart('Bekleyen fatura', String(bekleyen.length), '', bekleyen.length ? 'uyari' : '', () => git('edonusum/bekleyen'), 'saat'),
        ozetKart('Bekleyen makbuz', String(makbuzlar), '', makbuzlar ? 'uyari' : '',
          makbuzlar ? () => git('edonusum/' + (mmBekleyen.length ? 'emustahsil' : 'esmm')) : null, 'belge')));
      const turSec = secim(['eFatura', 'eArsiv', 'eMustahsil', 'eSmm'].map(d => ({ d, a: edTurAd(d) })), '', 'Tüm türler');
      const durumSec = secim([...new Set(giden.map(edDurum))].sort((x, y) => x.localeCompare(y, 'tr')).map(d => ({ d, a: d })), '', 'Tüm durumlar');
      const ortamSec = secim([{ d: 'PROD', a: 'Canlı' }, { d: 'TEST', a: 'Deneme' }, { d: 'bilinmiyor', a: 'Kayıtlı değil' }], '', 'Tüm ortamlar');
      const ortamFiltre = hizliSecenekler('Belge ortamı', [...ortamSec.options].map(o => [o.value, o.text]), ortamSec);
      const bOrt = b => ['PROD', 'TEST'].includes(b.eBelge.ortam) ? b.eBelge.ortam : 'bilinmiyor';
      const kol = [{ ad: 'Tarih', al: edTarih, tur: 'tarih' }, { ad: 'e-Belge no', al: b => b.eBelge.no }, { ad: 'Tür', al: b => edTurAd(b.eBelge.tur) },
        { ad: 'Cari', al: b => cariAd(b.cariId) || '—', sinif: 'uzun', mobil: 'mobil-kimlik' },
        { ad: 'Tutar', al: b => H.belgeTutarK(b).toplam, tur: 'paraK', toplam: true },
        { ad: 'Ortam', al: b => ({ PROD: 'Canlı', TEST: 'Deneme' })[bOrt(b)] || 'Kayıtlı değil' }, edDurumKolonu, edIslemKolonu];
      const guncellenebilir = b => !b.iptal && !/onay|kabul|başarı|basari|iptal|red|succe|accept|reject|cancel/i.test(b.eBelge.durum || '');
      const eylemler = gorunen => {
        if (!yazabilir || !giden.some(guncellenebilir)) return [];
        const du = dugme('Durumları güncelle', async () => {
          const hedef = gorunen().filter(guncellenebilir);
          if (!hedef.length) { bildir('Görünen kayıtlarda güncellenecek durum yok', 'bilgi'); return; }
          du.disabled = true; du.textContent = 'Güncelleniyor…';
          const hatalar = [];
          for (const b of hedef) {
            try { await eDurumSor(b, true); }
            catch (e) { hatalar.push((b.eBelge.no || b.no) + ' · ' + e.message); }
          }
          bildir(hedef.length - hatalar.length + ' belge güncellendi' + (hatalar.length ? ' · ' + hatalar.length + ' sorgulanamadı (' + hatalar[0] + ')' : ''),
            hatalar.length ? 'hata' : 'iyi');
          if (du.isConnected) ciz();
        });
        return [du];
      };
      edListe(govde, { baslik: 'Gönderilen e-belgeler', kimlik: 'edonusum/giden', kolonlar: kol,
        belge: giden.slice().sort((x, y) => edTarih(y).localeCompare(edTarih(x))), arama: edArama,
        suzgecler: [['Ortam', ortamSec, bOrt, ortamFiltre], ['Tür', turSec, b => b.eBelge.tur], ['Durum', durumSec, edDurum],
          ['Dönem', donemSec, b => edTarih(b).slice(0, 7)]],
        eylemler, excel: 'e-belgeler', bos: 'Bu filtrelere uyan gönderilmiş e-belge yok.', satirTik: belgeForm });
    }
    if (sekme === 'bekleyen') {
      const tip = b => bul('cariler', b.cariId)?.pk ? 'efatura' : edArsivAdayi(b) ? 'earsiv' : 'belirsiz';
      const tipAd = { efatura: 'e-Fatura mükellefi', earsiv: 'e-Arşiv adayı', belirsiz: 'Sorgulanacak' };
      const tipSec = secim(Object.entries(tipAd).map(([d, a]) => ({ d, a })), filtre === 'earsiv' ? filtre : '', 'Tüm alıcılar');
      const aliciFiltre = hizliSecenekler('Alıcı türü', [...tipSec.options].map(o => [o.value, o.text]), tipSec);
      const kol = [{ ad: 'Tarih', al: b => b.tarih, tur: 'tarih' }, { ad: 'No', al: b => b.no },
        { ad: 'Cari', al: b => cariAd(b.cariId) || '—', sinif: 'uzun', mobil: 'mobil-kimlik' },
        { ad: 'Alıcı', al: b => tipAd[tip(b)] },
        { ad: 'Tutar', al: b => H.belgeTutarK(b).toplam, tur: 'paraK', toplam: true },
      ];
      if (yazabilir) kol.push({ ad: '', al: () => '', mobil: 'mobil-islemler', ciz: b => dugme('Gönderimi hazırla', () => eGonderPencere(b), 'ana') });
      edListe(govde, { baslik: 'Bekleyen satış faturaları', kimlik: 'edonusum/bekleyen/' + (filtre === 'earsiv' ? 'earsiv' : ''), kolonlar: kol,
        belge: bekleyen.sort((x, y) => (y.tarih || '').localeCompare(x.tarih || '')), arama: edArama,
        suzgecler: [['Alıcı türü', tipSec, tip, aliciFiltre]], excel: 'bekleyen-e-belgeler', bos: 'Bu filtrelere uyan bekleyen fatura yok.', satirTik: belgeForm });
    }
    if (sekme === 'earsiv') {
      const ea = giden.filter(b => b.eBelge.tur === 'eArsiv');
      const ay = ea.filter(b => edTarih(b).slice(0, 7) === buAy && !b.iptal);
      const aday = bekleyen.filter(edArsivAdayi);
      const kol = [{ ad: 'Tarih', al: edTarih, tur: 'tarih' }, { ad: 'e-Arşiv no', al: b => b.eBelge.no },
        { ad: 'Alıcı', al: b => cariAd(b.cariId) || 'Nihai tüketici', sinif: 'uzun', mobil: 'mobil-kimlik' },
        { ad: 'Tutar', al: b => H.belgeTutarK(b).toplam, tur: 'paraK', toplam: true }, edDurumKolonu, edIslemKolonu];
      govde.append(
        el('div', { class: 'kartlar kucuk calisma-kartlar' },
          ozetKart('Bu ay e-Arşiv', String(ay.length), paraK(ay.reduce((t, b) => t + H.belgeTutarK(b).toplam, 0)) + ' ₺', '', null, 'belge'),
          ozetKart('Toplam gönderilen', String(ea.length), ea.filter(b => b.iptal).length + ' iptal', '', null, 'esenk'),
          ozetKart('Bekleyen e-Arşiv adayları', String(aday.length), 'Alıcı gönderim sırasında sorgulanır', aday.length ? 'uyari' : '',
            () => git('edonusum/bekleyen/earsiv'), 'saat')));
      edListe(govde, { baslik: 'Gönderilen e-Arşiv faturaları', kimlik: 'edonusum/earsiv', kolonlar: kol, arama: edArama,
        belge: ea.sort((x, y) => edTarih(y).localeCompare(edTarih(x))), excel: 'e-arsiv', bos: 'Bu aramaya uyan e-Arşiv faturası yok.', satirTik: belgeForm });
    }
    if (sekme === 'emustahsil') {
      const mm = giden.filter(b => b.eBelge.tur === 'eMustahsil');
      const ay = mm.filter(b => edTarih(b).slice(0, 7) === buAy && !b.iptal);
      const ayT = ay.map(b => H.belgeTutarK(b));
      const sg = emmSmsSaglayici(), smsYakin = bugun() >= '2027-06-01';
      const odenecek = { ad: 'Ödenecek', al: b => H.belgeTutarK(b).toplam, tur: 'paraK', toplam: true };
      const kol = [{ ad: 'Tarih', al: edTarih, tur: 'tarih' }, { ad: 'Makbuz no', al: b => b.eBelge.no }, edCariKolonu('Müstahsil'),
        { ad: 'Brüt', al: b => H.belgeTutarK(b).net, tur: 'paraK', toplam: true }, { ad: 'Stopaj', al: b => (H.belgeTutarK(b).kesintiler || {}).stopaj || 0, tur: 'paraK', toplam: true },
        odenecek,
        edDurumKolonu, edIslemKolonu];
      govde.append(
        el('p', { class: 'aciklama' }, 'e-Müstahsil makbuzu, çiftçiden (müstahsil) yapılan alımda kesilir: KDV yoktur, gelir vergisi stopajı (ve varsa Bağ-Kur / borsa) brütten düşülür. ' +
          'Makbuzu Alışlar → 🌾 Müstahsil Makbuzları’ndan ya da buradaki düğmeyle girin, sonra "Gönder" ile entegratöre iletin.'),
        smsYakin && !(sg.ad && sg.vkn) ? el('div', { class: 'uyari-kutu' }, '30.06.2027 ve sonrası makbuzlarda SMS doğrulaması zorunlu — SMS sağlayıcısını girin: ', el('a', { href: '#ayarlar/edonusum/sms' }, 'Ayarlar → e-Dönüşüm')) : null,
        el('div', { class: 'kartlar kucuk calisma-kartlar rapor-kart-ozeti' },
          ozetKart('Bu ay makbuz', String(ay.length), 'Brüt ' + paraK(ayT.reduce((t, x) => t + x.net, 0)) + ' ₺', '', null, 'belge'),
          ozetKart('Bu ay stopaj', paraK(ayT.reduce((t, x) => t + ((x.kesintiler || {}).stopaj || 0), 0)), 'Muhtasar beyannamede beyan edilir', '', null, 'grafik'),
          ozetKart('Müstahsile ödenecek', paraK(ayT.reduce((t, x) => t + x.toplam, 0)), 'Bu ayın makbuzları', '', null, 'cuzdan'),
          ozetKart('Gönderilmemiş', String(mmBekleyen.length), 'Müstahsil makbuzu', mmBekleyen.length ? 'uyari' : '', null, 'saat')));
      if (mmBekleyen.length) {
        const bekKol = [{ ad: 'Tarih', al: b => b.tarih, tur: 'tarih' }, { ad: 'No', al: b => b.no }, edCariKolonu('Müstahsil'), odenecek];
        if (yazabilir) bekKol.push(edGonderKolonu('Gönderimi hazırla', eMmPencere));
        edListe(govde, { baslik: 'Bekleyen müstahsil makbuzları', kimlik: 'edonusum/emustahsil/bekleyen', kolonlar: bekKol, arama: edArama,
          belge: mmBekleyen.sort((x, y) => (y.tarih || '').localeCompare(x.tarih || '')), bos: 'Bu aramaya uyan bekleyen makbuz yok.', satirTik: belgeForm });
      }
      edListe(govde, { baslik: 'Gönderilen e-Müstahsil makbuzları', kimlik: 'edonusum/emustahsil/giden', kolonlar: kol, arama: edArama,
        belge: mm.sort((x, y) => edTarih(y).localeCompare(edTarih(x))), excel: 'e-mustahsil', bos: 'Bu aramaya uyan gönderilmiş makbuz yok.', satirTik: belgeForm,
        eylemler: () => yazabilir ? [dugme('+ Yeni makbuz', () => belgeForm(yeniBelge('mustahsil')), 'ana')] : [] });
    }
    if (sekme === 'esmm') {
      const sm = DB.belgeler.filter(H.smmMi), gid = sm.filter(b => b.eBelge && b.eBelge.no), bek = sm.filter(smmBekleyenMi);
      const ay = sm.filter(b => !b.iptal && (b.tarih || '').slice(0, 7) === buAy), ayT = ay.map(b => H.belgeTutarK(b));
      const tahsil = { ad: 'Tahsil edilecek', al: b => H.belgeTutarK(b).toplam, tur: 'paraK', toplam: true };
      const kol = [{ ad: 'Tarih', al: edTarih, tur: 'tarih' }, { ad: 'e-SMM no', al: b => b.eBelge.no }, edCariKolonu('Müşteri'),
        { ad: 'Brüt', al: b => H.belgeTutarK(b).net, tur: 'paraK', toplam: true }, { ad: 'Stopaj', al: b => (H.belgeTutarK(b).kesintiler || {}).stopaj || 0, tur: 'paraK', toplam: true },
        tahsil,
        edDurumKolonu, { ...edIslemKolonu, ciz: b => b.eBelge.elle ? '' : edSatirDugmeleri(b) }];
      govde.append(
        el('p', { class: 'aciklama' }, 'e-Serbest Meslek Makbuzu (e-SMM): serbest meslek erbabı hizmet bedelini bununla belgeler. Müşteri işletmeyse brütün %20\'si gelir vergisi stopajıdır. ' +
          'Makbuzu Satışlar → 🧾 Serbest Meslek Makbuzları’ndan girin, sonra entegratöre gönderin ya da portalda kestiğiniz makbuzun numarasını yazın.'),
        el('div', { class: 'kartlar kucuk calisma-kartlar' },
          ozetKart('Bu ay makbuz', String(ay.length), 'Brüt ' + paraK(ayT.reduce((t, x) => t + x.net, 0)) + ' ₺', '', null, 'belge'),
          ozetKart('Bu ay kesilen stopaj', paraK(ayT.reduce((t, x) => t + ((x.kesintiler || {}).stopaj || 0), 0)), 'Yıllık beyanda vergiden düşülür', '', null, 'grafik'),
          ozetKart('e-SMM\'si kesilmemiş', String(bek.length), 'Serbest meslek makbuzu', bek.length ? 'uyari' : '', null, 'saat')));
      if (bek.length) {
        const bekKol = [{ ad: 'Tarih', al: b => b.tarih, tur: 'tarih' }, { ad: 'No', al: b => b.no }, edCariKolonu('Müşteri'), tahsil];
        if (yazabilir) bekKol.push(edGonderKolonu('e-SMM hazırla', eSmmPencere));
        edListe(govde, { baslik: 'e-SMM bekleyen makbuzlar', kimlik: 'edonusum/esmm/bekleyen', kolonlar: bekKol, arama: edArama,
          belge: bek.sort((x, y) => (y.tarih || '').localeCompare(x.tarih || '')), bos: 'Bu aramaya uyan bekleyen makbuz yok.', satirTik: belgeForm });
      }
      edListe(govde, { baslik: 'e-SMM kaydı olan makbuzlar', kimlik: 'edonusum/esmm/giden', kolonlar: kol, arama: edArama,
        belge: gid.sort((x, y) => edTarih(y).localeCompare(edTarih(x))), excel: 'e-smm', bos: 'Bu aramaya uyan e-SMM kaydı yok.', satirTik: belgeForm,
        eylemler: () => yazabilir ? [dugme('+ Yeni makbuz', () => belgeForm(yeniBelge('smm')), 'ana')] : [] });
    }
    if (sekme === 'irsaliye') {
      const hepsi = DB.belgeler.concat(DB.teklifler || []);
      const giden_ = hepsi.filter(b => b.eIrsaliye && b.eIrsaliye.ettn).sort((x, y) => String(y.eIrsaliye.gonderim || '').localeCompare(String(x.eIrsaliye.gonderim || '')));
      const taslaklar = (DB.teklifler || []).filter(b => b.tur === 'irsaliye' && !(b.eIrsaliye && b.eIrsaliye.ettn)).sort((x, y) => (y.tarih || '').localeCompare(x.tarih || ''));
      const adaylar = hepsi.filter(edIrsaliyeAdayi).sort((x, y) => (y.tarih || '').localeCompare(x.tarih || ''));
      const mallar = b => (b.satirlar || []).filter(s => s.aciklama && +s.miktar).map(s => s.aciklama + ' ' + mikYaz(s.miktar) + ' ' + (s.birim || '')).join(', ');
      const arama = b => [b.no, b.eIrsaliye?.no, b.eIrsaliye?.ettn, cariAd(b.cariId), mallar(b)];
      const aKol = [{ ad: 'Tarih', al: b => b.tarih, tur: 'tarih' }, { ad: 'Belge', al: b => BELGE_TIP[belgeTip(b)].ad + ' ' + (b.no || '') }, edCariKolonu('Alıcı'),
        { ad: 'Mallar', al: mallar, sinif: 'uzun kisalt' }];
      if (yazabilir) aKol.push(edGonderKolonu('Gönderimi hazırla', eIrsaliyePencere));
      const kol = [{ ad: 'Tarih', al: b => b.eIrsaliye.tarih || (b.eIrsaliye.gonderim || b.tarih || '').slice(0, 10), tur: 'tarih' }, { ad: 'İrsaliye no', al: b => b.eIrsaliye.no },
        { ad: 'Kaynak', al: b => BELGE_TIP[belgeTip(b)].ad + ' ' + (b.no || '') }, edCariKolonu('Alıcı'),
        { ad: 'Plaka', al: b => b.eIrsaliye.plaka || '' }, { ad: 'Ortam', al: b => b.eIrsaliye.ortam === 'PROD' ? 'Canlı' : 'Deneme' },
        { ad: '', al: () => '', mobil: 'mobil-islemler', ciz: b => dugme('Görüntü', () => eIrsaliyeGoster(b)) }];
      edListe(govde, { baslik: 'Bekleyen e-İrsaliyeler', kimlik: 'edonusum/irsaliye/bekleyen', kolonlar: aKol, belge: taslaklar, arama,
        satirTik: belgeForm, bos: 'Bu aramaya uyan bekleyen irsaliye yok.',
        eylemler: () => yazabilir ? [dugme('+ Yeni e-İrsaliye', () => belgeForm(yeniBelge('irsaliye')), 'ana')] : [] });
      if (adaylar.length) edListe(govde, { baslik: 'Satış faturası veya siparişten hazırla', kimlik: 'edonusum/irsaliye/adaylar', kolonlar: aKol,
        belge: adaylar, arama, satirTik: belgeForm, bos: 'Bu aramaya uyan kaynak belge yok.' });
      edListe(govde, { baslik: 'Gönderilen e-İrsaliyeler', kimlik: 'edonusum/irsaliye/giden', kolonlar: kol,
        belge: giden_, arama, satirTik: belgeForm, excel: 'e-irsaliyeler', bos: 'Bu aramaya uyan gönderilmiş irsaliye yok.' });
    }
    if (sekme === 'mukellef') {
      const vkn = el('input', { type: 'text', inputmode: 'numeric', maxlength: 11, placeholder: '10 haneli vergi no ya da 11 haneli TCKN' });
      const sonuc = el('div', { role: 'status' });
      const dugmeSorgula = el('button', { type: 'submit', class: 'dugme ana' }, 'Sorgula');
      const merkez = el('form', { class: 'bolum form ed-sorgu' }, el('h2', null, 'Mükellef sorgusu'),
        el('div', { class: 'satir2' }, alan('Vergi no / TCKN', vkn), dugmeSorgula), sonuc);
      const hata = mesaj => sonuc.replaceChildren(el('p', { class: 'uyari-kutu' }, mesaj));
      merkez.addEventListener('submit', async e => {
        e.preventDefault();
        if (dugmeSorgula.disabled) return;
        const v = vkn.value.replace(/\D/g, '');
        if (v.length !== 10 && v.length !== 11) { hata('Vergi no 10, TCKN 11 hane olmalı.'); vkn.focus(); return; }
        dugmeSorgula.disabled = vkn.disabled = true;
        sonuc.textContent = 'Sorgulanıyor…';
        try {
          await eTestParolaHazirla();
          const r = await eMukellefSorgula(v);
          if (!r.ok) throw new Error(r.hata || 'Sorgulanamadı');
          if (!merkez.isConnected) return;
          const c = DB.cariler.find(x => String(x.vkn || '').replace(/\D/g, '') === v);
          const aktar = c && yazabilir && ekranIzinli('cariler') && r.pk && c.pk !== r.pk ? dugme('Posta kutusunu cariye yaz', async () => {
            aktar.disabled = true;
            try {
              const kayit = bul('cariler', c._id);
              if (!kayit) throw new Error('Cari kaydı bulunamadı');
              await kayitYaz('cariler', { ...kayit, pk: r.pk });
              aktar.replaceWith(el('p', null, 'Posta kutusu cariye yazıldı.'));
            } catch (e) { bildir(e.message, 'hata'); aktar.disabled = false; }
          }) : null;
          sonuc.replaceChildren(el('div', { class: r.tur === 'eFatura' ? 'iyi-kutu' : 'uyari-kutu' },
            el('b', null, r.tur === 'eFatura' ? 'e-Fatura mükellefi' : 'e-Arşiv alıcısı'),
            r.unvan ? el('p', null, r.unvan) : null, r.pk ? el('p', null, 'Posta kutusu: ' + r.pk) : null,
            c ? el('p', null, 'Cari ', ekranIzinli('cariler') ? el('a', { href: '#cari/' + c._id }, c.ad) : c.ad) : null, aktar));
        } catch (e) { hata(e.message); }
        finally { dugmeSorgula.disabled = vkn.disabled = false; }
      });
      vkn.addEventListener('input', () => sonuc.replaceChildren());
      govde.append(merkez);
    }
    if (sekme === 'ayar') {
      if (!yoneticiMi()) { govde.append(el('p', { class: 'uyari-kutu' }, 'e-Dönüşüm ayarlarını yalnız yönetici değiştirir.')); return; }
      govde.append(eAyarBolumu(), el('div', { class: 'bolum' }, el('h2', null, 'Canlıya geçiş adımları'),
        el('ol', { class: 'adimlar' },
          el('li', null, 'Bir özel entegratörle (EDM, Digital Planet, İzibiz, Süper, Datasoft) sözleşme yapın; size kullanıcı adı, şifre ve gönderici posta kutusu (GB etiketi) verilir.'),
          el('li', null, 'Ayarlar → Firma bilgilerinde unvan, vergi no, vergi dairesi, il / ilçe ve adres tam olsun.'),
          el('li', null, 'Önce Ortam: Deneme (TEST) ile bir fatura gönderip resmî görüntüsüne bakın.'),
          el('li', null, 'Ortamı Canlı yapın, canlı kullanıcı adı ve şifreyi girip "Bağlantıyı Sına"ya basın.'),
          el('li', null, 'Daha önce başka programla e-Fatura kestiyseniz "son sıra no" alanlarına entegratördeki son numarayı yazın (numara atlamasın, tekrar etmesin).'),
          el('li', null, 'Her gönderimden önce GİB kural denetimi kendiliğinden çalışır; hata varsa gönderim öncesi gösterilir.'))));
    }
  }
};

function tsGuvenliBolum() {
  const kap = el('section', { class: 'bolum ts-guvenli' }, el('h2', null, 'Güvenilir telefon adresi (Tailscale)'), bosDurum('Durum okunuyor…', null, 'telefon'));
  const ciz_ = d => {
    const govde = [];
    if (!d.kurulu) govde.push(el('p', null, 'Bu bilgisayarda Tailscale kurulu değil. tailscale.com adresinden kurup hesabınızla girin; sonra bu sayfayı yenileyin.'));
    else if (!d.calisiyor) govde.push(el('p', { class: 'uyari-kutu' }, 'Tailscale kurulu ama bağlı değil. Görev çubuğundaki Tailscale simgesinden bağlanın.'));
    else if (!d.https) govde.push(el('p', { class: 'uyari-kutu' }, 'Tailscale hesabınızda HTTPS sertifikaları kapalı. Tailscale yönetim panelinde DNS → "HTTPS Certificates" seçeneğini açın.'));
    else {
      govde.push(el('p', { class: 'aciklama' }, 'Açıkken telefon, Tailscale uygulaması açıkken bu adresle (mobil veride de) bağlanır. Sertifika Tailscale\'den gelir; tarayıcı uyarı vermez, kamera ve barkod okuma çalışır. Giriş yine kullanıcı adı ve şifre ister.'));
      if (d.acik && d.adres) {
        const al = d.adres.replace(/\/?$/, '/') + '#telefona-al';
        const kart = (ad, u) => el('div', { class: 'ag-adres' }, el('strong', null, ad), karekodSvg(u, 168), baglantiAdres(u, ad));
        govde.push(el('div', { class: 'ag-adresler' }, kart('Programı telefonda aç', d.adres), kart('Telefona Al (bilgisayar kapalıyken)', al)));
      }
      govde.push(el('div', { class: 'dugmeler' }, dugme(d.acik ? 'Kapat' : 'Güvenilir adresi aç', async () => {
        try { const r = await api('/api/tsServe', { acik: !d.acik }); ciz_(r); bildir(r.acik ? 'Güvenilir adres açıldı' : 'Güvenilir adres kapatıldı', 'iyi'); } catch (e) { bildir(e.message, 'hata'); }
      }, d.acik ? '' : 'ana')));
    }
    kap.replaceChildren(el('div', { class: 'bolum-ust' }, el('h2', null, 'Güvenilir telefon adresi (Tailscale)'),
      el('span', { class: 'rozet ' + (d.acik ? 'yesil' : 'gri') }, d.acik ? 'Açık' : 'Kapalı')), ...govde);
  };
  api('/api/tsServe').then(ciz_).catch(e => kap.replaceChildren(el('h2', null, 'Güvenilir telefon adresi (Tailscale)'), el('p', { class: 'aciklama' }, e.message)));
  return kap;
}
EKRANLAR.baglanti = {
  ciz(k, secim) {
    const yonetici = yoneticiMi(), adres = location.origin + '/';
    const sekmeler = [['baglanti', 'Bağlantı'], ...(yonetici ? [['baglanti/kullanicilar', 'Kullanıcılar']] : []), ['baglanti/kurulum', 'Kurulum rehberi']];
    const yol = sekmeler.find(([id]) => id === 'baglanti/' + secim)?.[0] || 'baglanti';
    k.append(calismaBaslik('Telefon & Web', { simge: 'telefon', alt: 'Bağlantı adresleri ve kullanıcı erişimi' }),
      calismaSekmeleri('Telefon ve web bölümleri', sekmeler, yol));
    if (yol === 'baglanti') {
      k.append(el('section', { class: 'bolum baglanti-mevcut' },
        el('div', { class: 'bolum-ust' }, el('h2', null, 'Bu oturumun adresi'), el('span', { class: 'rozet gri' }, OTURUM.yerel ? 'Ana bilgisayar' : 'Ağ bağlantısı')),
        baglantiAdres(adres, 'Bu oturumun adresi')),
      yonetici && OTURUM.yerel ? tsGuvenliBolum() : null,
      yonetici ? agBolumu() : el('p', { class: 'uyari-kutu' }, 'Ağ erişimini ve kullanıcıları yalnız yönetici yönetir.'));
      return;
    }
    if (yol === 'baglanti/kullanicilar') { k.append(kullaniciBolumu()); return; }
    k.append(el('div', { class: 'bolum' }, el('h2', null, 'Aynı Wi-Fi üzerinden bağlanmak'),
      el('ol', { class: 'adimlar' },
        el('li', null, 'Ana bilgisayarda Bağlantı sekmesinden ağ erişimini açın.'),
        el('li', null, 'Telefonu aynı ağa bağlayın ve yerel ağ karekodunu okutun.'),
        el('li', null, 'Kullanıcı adı ve şifreyle giriş yapın.'))),
      el('div', { class: 'bolum' }, el('h2', null, 'Telefonda uygulama gibi kullanmak'),
        el('ol', { class: 'adimlar' },
          el('li', null, 'Telefonda adresi Chrome (Android) ya da Safari (iPhone) ile açın, kullanıcı adı ve şifreyle girin.'),
          el('li', null, 'Android: menü ⋮ → "Ana ekrana ekle". iPhone: Paylaş → "Ana Ekrana Ekle".'),
          el('li', null, 'Ana ekrandaki simgeyle açılır; fatura, tahsilat, cari ve stok işlemleri telefondan yapılır.'),
          el('li', null, 'Bu bilgisayar kapalıyken telefon bağlanamaz (veri bu bilgisayardadır).'))),
      el('div', { class: 'bolum' }, el('h2', null, 'Tailscale kurulumu (dışarıdan erişim)'),
        el('ol', { class: 'adimlar' },
          el('li', null, 'Bu bilgisayarda tailscale.com adresinden Windows sürümünü indirip kurun, Google / Microsoft hesabıyla girin.'),
          el('li', null, 'Telefona Play Store / App Store\'dan "Tailscale" kurun, AYNI hesapla girin.'),
          el('li', null, 'Bağlantı sekmesinde Yenile düğmesine basın ve Tailscale adresini seçin.'),
          el('li', null, 'Telefonda Tailscale açıkken karekodu okutun; mobil veriyle de bağlanır.'))));
  }
};
