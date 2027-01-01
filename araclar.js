
function belgeKopya(b) {
  const k = JSON.parse(JSON.stringify(b));
  for (const a of ['_id', '_d', '_s', 'no', 'tarih', 'vade', 'eBelge', 'eIrsaliye', 'eGelen', 'kaynakTeklif', 'tekrarId', 'iptal', 'durum', 'alisSiparisId', 'ekstreAnahtar', 'iadeNo', 'iadeTarih', 'irsaliyeRef', 'belgeId', 'siparisId', 'taksitler', 'epostaGonderim', 'sms', 'irsaliyeEttn', 'irsaliyeNo', 'bordro', 'bordroTahakkuk', 'tazminat']) delete k[a];
  if (H.dovizli(k)) delete k.kur;   // kur yeni tarihe göre yeniden alınır
  return k;
}

const TEKRAR_SABLON_ALAN = ['tur', 'altTur', 'cariId', 'kategori', 'aciklama', 'satirlar', 'kdvDahil', 'depoId', 'tevkifatKod', 'tevkifatOran', 'kesinti'];   // kesinti: müstahsil stopajı
async function tekrarForm(kaynak) {
  const yeni = !kaynak._id;
  if (yeni && (H.dovizli(kaynak.belge) || H.iadeMi(kaynak.belge))) { bildir('Dövizli ve iade belgeleri tekrarlanamaz (kur her ay değişir) — belgeyi “Çoğalt” ile açın', 'hata'); return; }
  const t = yeni ? (() => {
    const b = kaynak.belge, tip = belgeTip(b);
    const sablon = {}; for (const a of TEKRAR_SABLON_ALAN) if (b[a] !== undefined) sablon[a] = JSON.parse(JSON.stringify(b[a]));
    return { ad: (cariAd(b.cariId) || b.kategori || BELGE_TIP[tip].ad) + ' — ' + (b.kategori || BELGE_TIP[tip].ad), tip, sablon, periyot: 'ay', gun: +b.tarih.slice(8, 10),
      sonraki: H.tekrarIleri(b.tarih, 'ay', +b.tarih.slice(8, 10)), bitis: '' };
  })() : JSON.parse(JSON.stringify(kaynak));
  const ad = el('input', { type: 'text', value: t.ad || '' });
  const periyot = secim(Object.entries(H.TEKRAR_PERIYOT).map(([d, a]) => ({ d, a })), t.periyot || 'ay');
  const sonraki = el('input', { type: 'date', value: t.sonraki || bugun() });
  const bitis = el('input', { type: 'date', value: t.bitis || '' });
  const pasif = el('input', { type: 'checkbox', checked: !!t.pasif });
  const tutar = H.belgeTutarK(t.sablon);
  const dugmeler = [];
  if (!yeni) dugmeler.push({ ad: 'Sil', tur: 'tehlike sol', tik: async () => {
    if (!(await onay('"' + t.ad + '" tekrarı silinsin mi? Daha önce oluşturulan belgeler silinmez.', 'Sil', true))) return false;
    await kayitYaz('tekrarlar', t, true); bildir('Tekrar silindi'); ciz();
  } });
  dugmeler.push({ ad: 'Vazgeç' }, { ad: 'Kaydet', tur: 'ana', tik: async () => {
    if (!ad.value.trim()) throw new Error('Ad girin');
    if (!sonraki.value) throw new Error('İlk / sonraki tarih girin');
    if (bitis.value && bitis.value < sonraki.value) throw new Error('Bitiş, sonraki tarihten önce olamaz');
    Object.assign(t, { ad: ad.value.trim(), periyot: periyot.value, sonraki: sonraki.value, gun: periyot.value === 'hafta' ? undefined : +sonraki.value.slice(8, 10),
      bitis: bitis.value, pasif: pasif.checked });
    await kayitYaz('tekrarlar', t); bildir('Tekrarlayan işlem kaydedildi — ' + H.TEKRAR_PERIYOT[t.periyot] + ', sonraki ' + tarihG(t.sonraki), 'iyi');
    if (location.hash.startsWith('#tekrarlar')) ciz();
  } });
  await pencere(yeni ? 'Tekrarlayan İşlem Oluştur' : 'Tekrarlayan İşlem', el('div', { class: 'form' },
    el('p', { class: 'aciklama' }, BELGE_TIP[t.tip].ad + ' · ' + (cariAd(t.sablon.cariId) || 'carisiz') + ' · ' + paraK(tutar.toplam) + ' ₺ · ' + (t.sablon.satirlar || []).length + ' satır. ' +
      'Zamanı gelince Güncel Durum\'da hatırlatılır; "Oluştur" ile aynı belge o tarihle yazılır (ödeme / tahsilat ayrıca girilir).'),
    alan('Ad', ad), el('div', { class: 'satir3' }, alan('Sıklık', periyot), alan(yeni ? 'İlk oluşturulacak tarih' : 'Sonraki tarih', sonraki), alan('Bitiş (isteğe bağlı)', bitis, 'Boş = süresiz')),
    yeni ? null : el('label', { class: 'onay-kutu' }, pasif, ' Durduruldu (oluşturma yapılmaz)')), dugmeler);
}
async function tekrarOlustur(liste) {
  let sayi = 0; const hatalar = [];
  for (const z of liste) {
    const t = z.t, T = BELGE_TIP[t.tip];
    let son = null;
    for (const tarih of z.tarihler) {
      try {
        const bid = 'tk' + t._id + tarih.replace(/-/g, '');
        if (bul('belgeler', bid)) { son = tarih; continue; }
        const b = Object.assign(JSON.parse(JSON.stringify(t.sablon)), { _id: bid, tarih, tekrarId: t._id });
        const g = vadeGunu(t.tip, bul('cariler', b.cariId));
        b.vade = g ? H.gunEkle(tarih, g) : tarih;
        b.no = H.sonrakiNo(DB.belgeler.filter(x => belgeTip(x) === t.tip), T.onek, tarih.slice(0, 4));
        await kayitYaz('belgeler', b); sayi++; son = tarih;
      } catch (e) { hatalar.push(t.ad + ' (' + tarihG(tarih) + '): ' + e.message); break; }
    }
    if (son) {
      const g = JSON.parse(JSON.stringify(bul('tekrarlar', t._id) || t));   // canlı tablodaki kayıt değil KOPYA değiştirilir
      g.sonOlusan = son; g.sonraki = H.tekrarIleri(son, g.periyot, g.gun);
      await kayitYaz('tekrarlar', g);
    }
  }
  return { sayi, hatalar };
}
async function tekrarOlusturSor(liste) {
  const adet = liste.reduce((s, z) => s + z.tarihler.length, 0);
  if (!(await onay(adet + ' belge oluşturulacak: ' + liste.map(z => z.t.ad + ' (' + z.tarihler.map(tarihG).join(', ') + ')').join(' · ') + '. Devam edilsin mi?', 'Oluştur'))) return;
  const r = await tekrarOlustur(liste);
  bildir(r.sayi + ' belge oluşturuldu' + (r.hatalar.length ? ' · ' + r.hatalar[0] : ''), r.hatalar.length ? 'hata' : 'iyi');
  ciz();
}
EKRANLAR.tekrarlar = {
  menu: 'giderler',
  ciz(k) {
    const gelen = H.tekrarZamaniGelen(DB.tekrarlar, bugun());
    const kol = [{ ad: 'Ad', al: t => t.ad, sinif: 'uzun' }, { ad: 'Tür', al: t => BELGE_TIP[t.tip].ad }, { ad: 'Cari', al: t => cariAd(t.sablon.cariId) },
      { ad: 'Tutar', al: t => H.belgeTutarK(t.sablon).toplam, tur: 'paraK' }, { ad: 'Sıklık', al: t => H.TEKRAR_PERIYOT[t.periyot] },
      { ad: 'Sonraki', al: t => t.sonraki, tur: 'tarih' }, { ad: 'Bitiş', al: t => t.bitis || '', tur: 'tarih' },
      { ad: 'Durum', al: t => t.pasif ? 'Durduruldu' : gelen.some(z => z.t._id === t._id) ? 'Zamanı geldi' : 'Bekliyor',
        ciz: t => t.pasif ? el('span', { class: 'rozet gri' }, 'Durduruldu') : gelen.some(z => z.t._id === t._id) ? el('span', { class: 'rozet sari' }, 'Zamanı geldi') : el('span', { class: 'rozet yesil' }, 'Bekliyor') }];
    k.append(ekranBaslik('Tekrarlayan İşlemler', gelen.length ? dugme('Zamanı gelenleri oluştur (' + gelen.reduce((s, z) => s + z.tarihler.length, 0) + ')', () => tekrarOlusturSor(gelen), 'ana') : null),
      el('p', { class: 'aciklama' }, 'Kira, abonelik, aidat, maaş gibi düzenli satış / alış / gider / gelirler. Yeni tekrar: kayıtlı bir belgeyi açıp "🔁 Tekrarla"ya basın.'),
      tablo({ kolonlar: kol, satirlar: (DB.tekrarlar || []).slice().sort((a, b) => (a.sonraki || '').localeCompare(b.sonraki || '')), satirTik: t => tekrarForm(t),
        bos: 'Henüz tekrarlayan işlem yok. Bir fatura ya da gideri açıp "🔁 Tekrarla" deyin.' }));
  }
};

const KISAYOLLAR = [
  { tus: 's', ad: 'Yeni satış faturası', ikon: 'satis', yaz: true, f: () => belgeForm(yeniBelge('satis')) },
  { tus: 'a', ad: 'Yeni alış faturası', ikon: 'sepet', yaz: true, f: () => belgeForm(yeniBelge('alis')) },
  { tus: 'g', ad: 'Yeni gider', ikon: 'gelirgider', yaz: true, f: () => belgeForm(yeniBelge('gider')) },
  { tus: 't', ad: 'Tahsilat al', ikon: 'alacak', yaz: true, f: () => hareketForm({ tur: 'tahsilat' }) },
  { tus: 'o', ad: 'Ödeme yap', ikon: 'borc', yaz: true, f: () => hareketForm({ tur: 'odeme' }) },
  { tus: 'h', ad: 'Hızlı satış (kasa)', ikon: 'simsek', yaz: true, f: () => git('hizlisatis') },
  { tus: 'c', ad: 'Yeni cari', ikon: 'kisiler', yaz: true, f: () => cariForm({}) },
  { tus: 'u', ad: 'Yeni ürün / hizmet', ikon: 'kutu', yaz: true, f: () => urunForm({}) },
  { tus: 'k', ad: 'Yeni teklif', ikon: 'belge', yaz: true, f: () => belgeForm(yeniBelge('teklif')) },
  { ad: 'Yeni e-İrsaliye', ikon: 'belge', ekran: 'edonusum', yaz: true, f: () => belgeForm(yeniBelge('irsaliye')) },
  { tus: 'm', ad: 'Yeni müstahsil makbuzu', ikon: 'kutu', yaz: true, f: () => belgeForm(yeniBelge('mustahsil')) },
  { tus: 'e', ad: 'e-Dönüşüm: gönderilmeyi bekleyenler', ikon: 'esenk', f: () => git('edonusum/bekleyen') },
  { tus: 'b', ad: 'Bordro (maaş, SGK, vergi)', ikon: 'kisiler', f: () => git('bordro') },
];
const KISAYOL_EKRAN = { s: 'satislar', a: 'alislar', g: 'giderler', t: 'kasa', o: 'kasa', h: 'satislar', c: 'cariler', u: 'urunler', k: 'teklifler', m: 'alislar', e: 'edonusum', b: 'giderler' };
const kisayolIzinli = k => (!k.yaz || !izleyiciMi()) && ekranIzinli(KISAYOL_EKRAN[k.tus] || k.ekran || 'durum');
const komutlar = () => KISAYOLLAR.filter(kisayolIzinli).map(k => ({ ad: k.ad, alt: k.tus ? 'Alt+' + k.tus.toUpperCase() : 'Komut', ikon: k.ikon, f: k.f }))
  .concat(MENU.filter(m => ekranIzinli(m.ad)).map(m => ({ ad: m.baslik, alt: 'Ekrana git', ikon: m.ikon, f: () => git(m.ad) })))
  .concat([['earsiv', 'e-Arşiv faturaları'], ['emustahsil', 'e-Müstahsil makbuzları'], ['esmm', 'e-SMM (serbest meslek makbuzları)'], ['girsaliye', 'Gelen e-İrsaliyeler'],['giden', 'Gönderilen e-belgeler'], ['irsaliye', 'e-İrsaliyeler'], ['mukellef', 'Mükellef sorgula (e-Fatura mı?)']]
    .filter(() => ekranIzinli('edonusum')).map(([s, ad]) => ({ ad, alt: 'e-Dönüşüm', ikon: 'esenk', f: () => git('edonusum/' + s) })))
  .concat([
    ...(ekranIzinli('teklifler') ? [{ ad: 'Verilen siparişler (tedarikçi)', alt: 'Teklif & Sipariş', ikon: 'belge', f: () => git('teklifler/verilen') }] : []),
    ...(ekranIzinli('stok') ? [{ ad: 'Sipariş önerisi (azalan ürünler)', alt: 'Stok & Depo', ikon: 'kutu', f: () => git('stok/siparis') }] : []),
    ...(ekranIzinli('urunler') && !izleyiciMi() ? [{ ad: 'Fiyat listeleri (bayi, toptan)', alt: 'Komut', ikon: 'kutu', f: () => fiyatListeForm() }, { ad: 'Toplu fiyat güncelleme', alt: 'Komut', ikon: 'kutu', f: () => topluFiyatForm() }] : []),
    { ad: 'Son işlemi geri al', alt: 'Ctrl+Z', ikon: 'saat', f: sonIslemiGeriAl },
    ...(izleyiciMi() ? [] : [{ ad: 'Fişten oku (fotoğraf)', alt: 'Komut', ikon: 'belge', f: () => fisOku('gider') }]),
    ...(ekranIzinli('satislar') ? [{ ad: 'Tahsilat panosu', alt: 'Komut', ikon: 'alacak', f: () => git('pano') }] : []),
    ...(ekranIzinli('alislar') ? [{ ad: 'Ödeme panosu', alt: 'Komut', ikon: 'borc', f: () => git('pano/odeme') }] : []),
    ...(ekranIzinli('raporlar') ? [{ ad: 'Nakit akışı ve kasa tahmini', alt: 'Rapor', ikon: 'cuzdan', f: () => git('raporlar/nakit') }] : []),
    ...(ekranIzinli('cariler') && !izleyiciMi() && !window.CEP ? [{ ad: 'Gecikmiş alacakları toplu hatırlat', alt: 'Komut', ikon: 'esenk', f: () => topluHatirlatma() }] : []),
  ])
    .concat(ekranIzinli('raporlar') ? RAPORLAR.filter(r => r.ad !== 'nakit').map(r => ({ ad: r.baslik, alt: 'Rapor', ikon: 'grafik', f: () => git('raporlar/' + r.ad) })) : [])
    .concat(yoneticiMi() ? [{ ad: 'Yedekleme ayarları', alt: 'Ayarlar', ikon: 'ayar', f: () => git('ayarlar/veri/yedek') },
      { ad: 'Kullanıcılar ve şifre', alt: 'Ayarlar', ikon: 'kisiler', f: () => git('ayarlar/erisim/kullanici') }] : [])
    .concat([{ ad: 'Gece / gündüz görünümü', alt: 'Tema', ikon: 'ay', f: () => document.getElementById('temaDugme').click() },
    { ad: 'Klavye kısayolları', alt: '?', ikon: 'klavye', f: kisayolPenceresi }]);
const sonBakilanAnahtar = () => 'muhSonBakilan_' + FIRMA;
const sonBakilanlar = () => { try { return JSON.parse(localStorage.getItem(sonBakilanAnahtar())) || []; } catch (e) { return []; } };
window.addEventListener('hashchange', () => {
  const m = /^#cari\/([^/]+)/.exec(location.hash); if (!m) return;
  const id = decodeURIComponent(m[1]);
  try { localStorage.setItem(sonBakilanAnahtar(), JSON.stringify([id].concat(sonBakilanlar().filter(x => x !== id)).slice(0, 5))); } catch (e) { /* */ }
});
function genelArama() {
  if (document.querySelector('.perde')) return;
  const kutu = el('input', { type: 'search', placeholder: 'Ne yapmak istersiniz? Cari, belge no, ürün, tutar ya da komut yazın…', autocomplete: 'off', 'data-enter-yok': '1', 'aria-label': 'Ara' });
  const sonuc = el('div', { class: 'arama-sonuc', role: 'listbox' });
  let kapat = null, secili = 0, zorlaKart = null;
  const ac = f => () => { if (kapat) kapat(null); setTimeout(f, 30); };
  const satirlar = () => [...sonuc.querySelectorAll('.arama-satir')];
  const sec = i => { const l = satirlar(); if (!l.length) return; secili = (i + l.length) % l.length; l.forEach((x, j) => x.classList.toggle('secili', j === secili)); l[secili].scrollIntoView({ block: 'nearest' }); };
  const satirEl = (a, alt, f, ik, rozet) => el('button', { type: 'button', class: 'arama-satir', role: 'option', onclick: f, onmousemove: e => { const i = satirlar().indexOf(e.currentTarget); if (i !== secili) sec(i); } },
    ik ? ikon(ik, 18) : null, el('span', { class: 'arama-metin' }, el('b', null, a, rozet ? el('i', { class: 'yz-rozet' + (rozet === 'Ö' ? ' ogrenilen' : ''), title: YZ_HARF_ACIKLAMA[rozet] || '' }, rozet) : null), alt ? el('small', null, alt) : null));
  const ara = () => {
    const q = kucuk(kutu.value.trim());
    const gruplar = [];
    const km = komutlar().filter(k => !q || kucuk(k.ad).includes(q)).slice(0, q ? 6 : 30);
    if (!q && ekranIzinli('cariler')) {
      const son = sonBakilanlar().map(id => DB.cariler.find(c => c._id === id)).filter(Boolean);
      if (son.length) gruplar.push(['Son bakılan cariler', son.map(c => [c.ad, [c.kod, CARI_TUR_AD[c.tur], c.tel].filter(Boolean).join(' · '), ac(() => git('cari/' + c._id)), 'kisiler'])]);
    }
    if (q.length >= 2) {
      const sayi = /^[\d.,]+$/.test(q) ? H.kurus(H.sayiCoz(q)) : 0;
      const icinde = (...a) => kucuk(a.filter(Boolean).join(' ')).includes(q);
      const cariler = DB.cariler.filter(c => icinde(c.ad, c.kod, c.vkn, c.tel, c.eposta)).slice(0, 8);
      if (cariler.length) gruplar.push(['Cariler', cariler.map(c => [c.ad, [c.kod, CARI_TUR_AD[c.tur], c.tel].filter(Boolean).join(' · '), ac(() => git('cari/' + c._id)), 'kisiler'])]);
      const belgeler = DB.belgeler.concat(DB.teklifler || []).filter(b => icinde(b.no, b.eBelge && b.eBelge.no, cariAd(b.cariId), b.aciklama, b.kategori, (b.satirlar || []).map(x => x.aciklama).join(' ')) ||
        (sayi && (H.belgeTutarK(b).toplam === sayi || H.belgeTutarK(b).net === sayi))).sort((a, b) => (b.tarih || '').localeCompare(a.tarih || '')).slice(0, 10);
      if (belgeler.length) gruplar.push(['Belgeler', belgeler.map(b => [b.no + ' · ' + BELGE_TIP[belgeTip(b)].ad, [tarihG(b.tarih), cariAd(b.cariId), paraK(H.belgeTutarK(b).toplam) + ' ₺'].filter(Boolean).join(' · '), ac(() => belgeForm(b)), 'belge'])]);
      const urunler = DB.urunler.filter(u => icinde(u.ad, u.kod, u.barkod)).slice(0, 8);
      if (urunler.length) gruplar.push(['Ürün / Hizmet', urunler.map(u => [u.ad, [u.kod, u.satisFiyat ? para(u.satisFiyat) + ' ₺' : ''].filter(Boolean).join(' · '), ac(() => urunForm(u)), 'kutu'])]);
      const har = DB.hareketler.filter(h => icinde(h.aciklama, cariAd(h.cariId)) || (sayi && H.kurus(h.tutar) === sayi)).sort((a, b) => (b.tarih || '').localeCompare(a.tarih || '')).slice(0, 8);
      if (har.length) gruplar.push(['Tahsilat / Ödeme', har.map(h => [(HAREKET_AD[h.tur] || h.tur) + ' · ' + para(h.tutar) + ' ₺', [tarihG(h.tarih), cariAd(h.cariId) || hesapAd(h.hesapId), h.aciklama].filter(Boolean).join(' · '), ac(() => hareketForm(h)), 'cuzdan'])]);
    }
    const soru = kutu.value.trim();
    const sec_ = k => k.kalip ? () => { bilgeOgren(soru, k); zorlaKart = { q: soru, kalip: k.kalip }; ara(); } : ac(() => { bilgeOgren(soru, k); k.f(); });   // seçilen komut cümleye bağlanır (yalnız iki sözcük ve üstü)
    if (km.length) gruplar.push(['Komutlar', km.map(k => [k.ad, k.alt, sec_(k), k.ikon])]);
    const adaylar = komutlar().concat(akilliKartKomutlari());
    let kart = null, harf = 'K';
    if (zorlaKart && zorlaKart.q === soru) kart = akilliKalipKart(zorlaKart.kalip, soru);
    else if (q.length >= 3) kart = akilliKart(soru);
    const belgeL = q.length >= 3 ? akilliBelgeAra(soru, ara) : [];   // PDF eklerinin içinde (Bilge)
    if (belgeL.length) gruplar.push(['Belgelerde (eklerde) bulunanlar', belgeL.map(x => ['📎 ' + x.ek.ad + (x.sayfa ? ' · sayfa ' + x.sayfa : ''),
      [ekKaydiAdi(x.ek), String(x.metin || '').slice(0, 140) + '…'].filter(Boolean).join(' · '), () => { window.open(ekAdres(x.ek._id), '_blank', 'noopener'); if (kapat) kapat(null); }, 'belge', 'B'])]);
    const oneri = kart ? [] : bilgeOneri(soru, adaylar, ara);
    const kartOneri = oneri.find(([k]) => k.kalip);
    if (!kart && kartOneri) { kart = akilliKalipKart(kartOneri[0].kalip, soru); harf = kartOneri[1]; }
    const komutOneri = oneri.filter(([k]) => !k.kalip);
    if (komutOneri.length) gruplar.unshift(['Öneri', komutOneri.map(([k, r]) => [k.ad, r === 'Ö' ? 'öğrenilen' : 'Bilge önerisi', sec_(k), k.ikon, r])]);
    else if (!kart && !belgeL.length && !gruplar.length && q.length >= 3) {   // 2026-12-13: boş "Sonuç bulunamadı" yerine en yakın komutlar (seçilen öğrenilir)
      const yakin = bilgeYakin(soru, adaylar);
      if (yakin.length) gruplar.push(['Bunu mu demek istediniz?', yakin.map(k => [k.ad, k.alt, sec_(k), k.ikon])]);
    }
    const kartGrup = kart ? el('div', { class: 'arama-grup' }, el('h3', null, 'Cevap'), akilliKartEl(kart, harf, kart.hedef ? satirEl(kart.hedefAd || 'Aç', 'ayrıntı', ac(() => git(kart.hedef)), 'grafik') : null)) : null;
    sonuc.replaceChildren(...(kartGrup ? [kartGrup] : []), ...(gruplar.length || kartGrup ? gruplar.map(([b, l]) => el('div', { class: 'arama-grup' }, el('h3', null, b), l.map(([a, alt, f, ik, r]) => satirEl(a, alt, f, ik, r))))
      : [q.length < 2 ? el('p', { class: 'aciklama arama-bos' }, 'Biraz daha yazın…') : bosDurum('Sonuç bulunamadı', 'Cari adı, belge no, ürün ya da tutar deneyin.', 'ara')]));
    sec(0);
  };
  kutu.addEventListener('input', ara);
  kutu.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); sec(secili + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sec(secili - 1); }
    else if (e.key === 'Enter') { const l = satirlar(); if (l[secili]) l[secili].click(); }
  });
  ara();
  bilgeAc(ara);
  pencere('Ara ya da komut çalıştır', el('div', { class: 'form komut-paleti' }, el('div', { class: 'arama-giris' }, ikon('ara', 20), kutu), sonuc,
    el('p', { class: 'arama-ipucu' }, el('kbd', null, '↑'), el('kbd', null, '↓'), ' seç · ', el('kbd', null, 'Enter'), ' aç · ', el('kbd', null, 'Esc'), ' kapat · her yerden ', el('kbd', null, 'Ctrl'), el('kbd', null, 'K'))),
  [], { acildi: k => { kapat = k; }, sinif: 'palet' });
}
function kisayolPenceresi() {
  if (document.querySelector('.perde')) return;
  const satir = (t, a) => el('div', { class: 'kisayol' }, el('span', null, a), el('span', null, t.map(x => el('kbd', null, x))));
  pencere('Klavye kısayolları', el('div', { class: 'kisayol-liste' },
    satir(['Ctrl', 'K'], 'Ara / komut paleti'), satir(['/'], 'Ara / komut paleti'), satir(['N'], 'Bu ekranda yeni kayıt'), satir(['F'], 'Bu listede ara'), satir(['↑', '↓'], 'Yan panel açıkken önceki / sonraki belge'), satir(['?'], 'Bu pencere'),
    KISAYOLLAR.filter(k => k.tus && kisayolIzinli(k)).map(k => satir(['Alt', k.tus.toUpperCase()], k.ad)),
    satir(['Enter'], 'Formda sonraki alan'), satir(['Shift', 'Enter'], 'Formda önceki alan'), satir(['F2'], 'Formu kaydet (Ctrl+S de olur)'), satir(['F4'], 'Formda yeni cari aç (Ins de olur)'), satir(['F1'], 'Açık kaydı sil (onay sorar)'), satir(['Ctrl', 'P'], 'Formda makbuz / yazdır'), satir(['Ins'], 'Bu ekranda yeni kayıt'), satir(['F3'], 'Bu listede ara'), satir(['PgUp', 'PgDn'], 'Önceki / sonraki kayıt'), satir(['Esc'], 'Pencereyi kapat')), [{ ad: 'Tamam', tur: 'ana' }]);
}
(() => {
  const d = el('button', { id: 'aramaDugme', class: 'arama-pill', type: 'button', title: 'Ara (Ctrl+K)', 'aria-label': 'Ara' },
    ikon('ara', 17), el('span', { class: 'arama-pill-metin' }, 'Ara ya da komut yaz…'), el('kbd', null, 'Ctrl K'));
  d.addEventListener('click', genelArama);
  const bosluk = document.querySelector('#ust .bosluk'); if (bosluk) bosluk.before(d);
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); genelArama(); return; }
    if (document.querySelector('.perde') || document.body.classList.contains('giris-kipi')) return;
    const yaziyor = e.target.closest && e.target.closest('input, textarea, select, [contenteditable]');
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === 'z' || e.key === 'Z') && !yaziyor) { e.preventDefault(); sonIslemiGeriAl(); return; }
    if (e.altKey && !e.ctrlKey && !e.metaKey) {
      const k = KISAYOLLAR.find(x => x.tus === kucuk(e.key));
      if (k && kisayolIzinli(k)) { e.preventDefault(); k.f(); }
      return;
    }
    if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && !e.isComposing && location.hash.startsWith('#ayarlar') && yaziyor
        && /^(INPUT|SELECT)$/.test(e.target.tagName) && !e.target.dataset.enterYok && !['button', 'submit', 'file', 'checkbox', 'radio'].includes(e.target.type)) {
      const kutu = e.target.closest('.bolum'), icerik = document.getElementById('icerik');
      if (kutu && icerik && icerik.contains(kutu)) {
        const L = [...kutu.querySelectorAll('input, select')].filter(x => !['hidden', 'file', 'checkbox', 'radio', 'button', 'submit'].includes(x.type) && !x.disabled && !x.readOnly && x.getClientRects().length && !x.dataset.enterYok);
        const i = L.indexOf(e.target);
        if (i >= 0) {
          e.preventDefault();
          if (i < L.length - 1) { L[i + 1].focus(); if (L[i + 1].select && L[i + 1].type !== 'date') L[i + 1].select(); }
          else { const kd = [...kutu.querySelectorAll('button.ana')].pop(); if (kd && !kd.disabled) kd.click(); }
          return;
        }
      }
    }
    if (e.key === 'F3') { e.preventDefault(); const k = document.querySelector('#icerik input[type=search]'); if (k) { k.focus(); k.select(); } else genelArama(); return; }
    if (e.key === 'Insert' && !yaziyor && !e.ctrlKey && !e.shiftKey) { const b = document.querySelector('#icerik .calisma-eylemler > .ana'); if (b) { e.preventDefault(); b.click(); } return; }
    if (yaziyor || e.ctrlKey || e.metaKey) return;
    if (e.key === '/') { e.preventDefault(); genelArama(); }
    else if (!e.altKey && kucuk(e.key) === 'n') { const b = document.querySelector('#icerik .calisma-eylemler > .ana'); if (b) { e.preventDefault(); b.click(); } }
    else if (!e.altKey && kucuk(e.key) === 'f') { const k = document.querySelector('#icerik input[type=search]'); if (k) { e.preventDefault(); k.focus(); k.select(); } }
    else if (e.key === '?') { e.preventDefault(); kisayolPenceresi(); }
  });
})();

RAPORLAR.splice(1, 0, { ad: 'analiz', baslik: 'Satış & Alış Analizi', aciklama: 'Hangi müşteriye / tedarikçiye, hangi ürünü, hangi ayda — KDV hariç, iadeler alıştan düşülür' });
RAPOR_CIZ.analiz = k => {
  const yon = secim([{ d: 'satis', a: 'Satışlar' }, { d: 'alis', a: 'Alışlar' }], 'satis');
  const grup = secim([{ d: 'cari', a: 'Cariye göre' }, { d: 'urun', a: 'Ürün / hizmete göre' }, { d: 'ay', a: 'Aya göre' }], 'cari');
  const bas = el('input', { type: 'date', value: bugun().slice(0, 4) + '-01-01' }), bit = el('input', { type: 'date', value: bugun() });
  const kap = el('div');
  const yenile = () => {
    const r = H.analiz(DB, yon.value, bas.value, bit.value), T = r.toplam, net = T.net || 1;
    let satirlar, kol;
    const pay = x => el('span', { class: 'pay' }, el('span', { class: 'pay-iz' }, el('i', { style: 'width:' + Math.max(0, Math.min(100, x / net * 100)).toFixed(1) + '%' })), '%' + (x / net * 100).toLocaleString('tr-TR', { maximumFractionDigits: 1 }));
    if (grup.value === 'cari') {
      satirlar = [...r.cari.values()].sort((a, b) => b.net - a.net);
      kol = [{ ad: yon.value === 'satis' ? 'Müşteri' : 'Tedarikçi', al: x => cariAd(x.cariId) || '(carisiz)', sinif: 'uzun' }, { ad: 'Belge', al: x => x.belge, sinif: 'sag' },
        { ad: 'Net (KDV hariç)', al: x => x.net, tur: 'paraK', toplam: true }, { ad: 'KDV', al: x => x.kdv, tur: 'paraK', toplam: true },
        { ad: 'Toplam', al: x => x.toplam, tur: 'paraK', toplam: true }, { ad: 'Pay', al: x => x.net, ciz: x => pay(x.net) }, { ad: 'Son belge', al: x => x.son, tur: 'tarih' }];
    } else if (grup.value === 'urun') {
      satirlar = [...r.urun.values()].sort((a, b) => b.net - a.net);
      kol = [{ ad: 'Ürün / hizmet', al: x => x.ad, sinif: 'uzun' }, { ad: 'Miktar', al: x => x.miktar, ciz: x => mikYaz(x.miktar) + ' ' + (x.birim || ''), sinif: 'sag' },
        { ad: 'Ort. birim fiyat', al: x => x.miktar ? Math.round(x.net / x.miktar) : 0, tur: 'paraK' },
        { ad: 'Net (KDV hariç)', al: x => x.net, tur: 'paraK', toplam: true }, { ad: 'Pay', al: x => x.net, ciz: x => pay(x.net) }];
    } else {
      satirlar = [...r.ay.entries()].map(([ay, n]) => ({ ay, net: n })).sort((a, b) => a.ay.localeCompare(b.ay));
      kol = [{ ad: 'Ay', al: x => x.ay, ciz: x => x.ay ? ayAdi(x.ay) : '' }, { ad: 'Net (KDV hariç)', al: x => x.net, tur: 'paraK', toplam: true }, { ad: 'Pay', al: x => x.net, ciz: x => pay(x.net) }];
    }
    kap.replaceChildren(el('div', { class: 'kartlar kucuk' },
      ozetKart(yon.value === 'satis' ? 'Satış (net)' : 'Alış (net)', paraK(T.net), T.belge + ' belge'),
      ozetKart('KDV', paraK(T.kdv)), ozetKart('Belge başı ortalama', paraK(T.belge ? Math.round(T.net / T.belge) : 0)),
      ozetKart(grup.value === 'cari' ? 'Cari sayısı' : grup.value === 'urun' ? 'Kalem sayısı' : 'Ay sayısı', String(satirlar.length))),
      el('div', { class: 'dugmeler' }, dugme('Excel', () => csvIndir('analiz-' + yon.value + '-' + grup.value, kol, satirlar))),
      tablo({ kolonlar: kol, satirlar, bos: 'Bu dönemde kayıt yok' }));
  };
  for (const e of [yon, grup, bas, bit]) e.addEventListener('change', yenile);
  k.append(el('div', { class: 'suzgec' }, yon, grup, alan('Başlangıç', bas), alan('Bitiş', bit)), kap);
  yenile();
};

const MUH_KOD_AD = { alicilar: 'Alıcılar', saticilar: 'Satıcılar', personel: 'Personele borçlar', satis: 'Yurt içi satışlar', digerGelir: 'Diğer gelirler',
  hesaplananKdv: 'Hesaplanan KDV', indirilecekKdv: 'İndirilecek KDV', ticariMal: 'Ticari mallar (alış)', gider: 'Genel yönetim giderleri',
  sorumluKdv: 'Ödenecek vergi (sorumlu KDV)', kasa: 'Kasa', banka: 'Bankalar', alinanCek: 'Alınan çekler', verilenCek: 'Verilen çekler', kart: 'Kredi kartı borçları' };
async function muhKodForm() {
  const K = Object.assign({}, H.MUH_KOD, DB.ayar.muhKod || {});
  const kutular = {};
  const govde = el('div', { class: 'form' }, el('p', { class: 'aciklama' }, 'Muhasebecinizin hesap planındaki kodları yazın (alt hesap kırılımı gerekiyorsa örn. 120.01). Boş bırakılan varsayılana döner.'),
    el('div', { class: 'aktar-sutunlar' }, Object.keys(H.MUH_KOD).map(a => alan(MUH_KOD_AD[a] || a, kutular[a] = el('input', { type: 'text', value: K[a], placeholder: H.MUH_KOD[a] })))));
  await pencere('Muhasebe Hesap Kodları', govde, [{ ad: 'Varsayılanlar', tur: 'sol', tik: () => { for (const a in kutular) kutular[a].value = H.MUH_KOD[a]; return false; } },
    { ad: 'Vazgeç' }, { ad: 'Kaydet', tur: 'ana', tik: async () => {
      const m = {}; for (const a in kutular) { const v = kutular[a].value.trim(); if (v && v !== H.MUH_KOD[a]) m[a] = v; }
      await ayarYaz({ muhKod: m }); bildir('Hesap kodları kaydedildi', 'iyi'); ciz();
    } }], { genis: true });
}
RAPORLAR.push({ ad: 'muhasebe', baslik: 'Muhasebeci Aktarımı', aciklama: 'Ay sonu muhasebeciye: KDV oranlı satış / alış / gider listeleri ve hesap kodlu yevmiye (Excel / CSV)' });
RAPOR_CIZ.muhasebe = k => {
  const onceki = H.ayEkle(bugun().slice(0, 7), -1);
  const ay = el('input', { type: 'month', value: onceki });
  const bas = el('input', { type: 'date' }), bit = el('input', { type: 'date' });
  const ayDoldur = () => { if (!ay.value) return; bas.value = ay.value + '-01'; bit.value = H.gunEkle(H.ayEkle(ay.value, 1) + '-01', -1); };
  ayDoldur();
  const kap = el('div');
  const smm = el('input', { type: 'checkbox', checked: !!DB.ayar.muhSmm });
  smm.addEventListener('change', () => { ayarYaz({ muhSmm: smm.checked }).catch(() => {}); yenile(); });
  const acilisK = el('input', { type: 'checkbox', checked: !!DB.ayar.muhAcilis });
  acilisK.addEventListener('change', () => { ayarYaz({ muhAcilis: acilisK.checked }).catch(() => {}); yenile(); });
  const amortK = el('input', { type: 'checkbox', checked: DB.ayar.muhAmortisman !== false });
  amortK.addEventListener('change', () => { ayarYaz({ muhAmortisman: amortK.checked }).catch(() => {}); yenile(); });
  const flKol = [{ ad: 'Tarih', al: r => r.tarih, tur: 'tarih' }, { ad: 'Belge no', al: r => r.no }, { ad: 'e-Belge no', al: r => r.eBelgeNo }, { ad: 'Belge türü', al: r => r.belgeTuru },
    { ad: 'Unvan', al: r => r.unvan }, { ad: 'VKN / TCKN', al: r => r.vkn }, { ad: 'Vergi dairesi', al: r => r.vergiDairesi }, { ad: 'Kategori', al: r => r.kategori },
    { ad: 'Matrah %0', al: r => r.m0, tur: 'paraK' }, { ad: 'Matrah %1', al: r => r.m1, tur: 'paraK' }, { ad: 'KDV %1', al: r => r.k1, tur: 'paraK' },
    { ad: 'Matrah %10', al: r => r.m10, tur: 'paraK' }, { ad: 'KDV %10', al: r => r.k10, tur: 'paraK' }, { ad: 'Matrah %20', al: r => r.m20, tur: 'paraK' }, { ad: 'KDV %20', al: r => r.k20, tur: 'paraK' },
    { ad: 'Diğer oran matrah', al: r => r.mDiger, tur: 'paraK' }, { ad: 'Tevkifat', al: r => r.tevk, tur: 'paraK' }, { ad: 'Toplam (ödenecek)', al: r => r.toplam, tur: 'paraK' }, { ad: 'Döviz', al: r => r.doviz }];
  const yKol = [{ ad: 'Fiş', al: r => r.fis }, { ad: 'Tarih', al: r => r.tarih, tur: 'tarih' }, { ad: 'Belge no', al: r => r.belge }, { ad: 'Açıklama', al: r => r.aciklama, sinif: 'uzun' },
    { ad: 'Hesap kodu', al: r => r.hesap }, { ad: 'Alt hesap', al: r => r.alt }, { ad: 'Alt hesap adı', al: r => r.altAd },
    { ad: 'Borç', al: r => r.borc || '', tur: 'paraK', toplam: true }, { ad: 'Alacak', al: r => r.alacak || '', tur: 'paraK', toplam: true }];
  const yenile = () => {
    const ek = '-' + bas.value + '_' + bit.value;
    const s = H.faturaListesi(DB, 'satis', bas.value, bit.value), a = H.faturaListesi(DB, 'alis', bas.value, bit.value), g = H.faturaListesi(DB, 'gider', bas.value, bit.value);
    const y = H.yevmiye(DB, bas.value, bit.value, DB.ayar.muhKod, { smm: smm.checked, acilis: acilisK.checked, amortisman: amortK.checked });
    const top = (l, f) => l.reduce((t, x) => t + (x.iade ? -1 : 1) * f(x), 0);
    const borc = y.reduce((t, x) => t + x.borc, 0), alacak = y.reduce((t, x) => t + x.alacak, 0);
    const fisSay = new Set(y.map(x => x.fis)).size;
    kap.replaceChildren(el('div', { class: 'kartlar kucuk' },
      ozetKart('Satış (KDV hariç)', paraK(top(s, x => x.net)), s.length + ' belge · hesaplanan KDV ' + paraK(top(s, x => x.kdv - x.tevk))),
      ozetKart('Alış + gider (KDV hariç)', paraK(top(a, x => x.net) + top(g, x => x.net)), (a.length + g.length) + ' belge · indirilecek KDV ' + paraK(top(a, x => x.kdv) + top(g, x => x.kdv))),
      ozetKart('Yevmiye', fisSay + ' fiş', borc === alacak ? 'Borç = alacak ✓' : '⚠ Borç ' + paraK(borc) + ' ≠ alacak ' + paraK(alacak), borc === alacak ? '' : 'uyari')),
      el('div', { class: 'dugmeler' },
        dugme('📄 Satış faturaları (' + s.length + ')', () => csvIndir('satis-faturalari' + ek, flKol, s)),
        dugme('📄 Alış faturaları (' + a.length + ')', () => csvIndir('alis-faturalari' + ek, flKol.concat([{ ad: 'İade', al: r => r.iade ? 'İADE (alıştan düşülür)' : '' }]), a)),
        dugme('📄 Giderler (' + g.length + ')', () => csvIndir('giderler' + ek, flKol, g)),
        dugme('📒 Yevmiye — hesap kodlu (' + y.length + ' satır)', () => csvIndir('yevmiye' + ek, yKol, y), 'ana'),
        dugme('📗 Luca fiş aktarımı (Excel)', () => lucaIndir(y, ek)), dugme('Luca sütunları…', lucaSutunForm),
        dugme('Hesap kodları…', muhKodForm)),
      el('p', { class: 'aciklama' }, 'Dosyalar Excel’de açılır (noktalı virgül ayraçlı, Türkçe karakterli). Yevmiyede alt hesap = cari kodu; carisiz kayıtlar "Çeşitli". ' +
        'Açılış bakiyeleri yevmiyeye girmez; satılan malın maliyeti isteğe bağlıdır (kutucuk). Muhasebeci dönem sonu kayıtlarını kendi yapar.'),
      el('h3', null, 'Yevmiye önizleme'), tablo({ kolonlar: yKol, satirlar: y.slice(0, 300), bos: 'Bu dönemde kayıt yok' }),
      y.length > 300 ? el('p', { class: 'aciklama' }, 'İlk 300 satır gösteriliyor; tamamı dosyada.') : '');
  };
  ay.addEventListener('change', () => { ayDoldur(); yenile(); });
  bas.addEventListener('change', yenile); bit.addEventListener('change', yenile);
  k.append(el('div', { class: 'suzgec' }, alan('Ay', ay), alan('Başlangıç', bas), alan('Bitiş', bit), el('label', { class: 'onay-kutu' }, smm, ' Satılan malın maliyetini ekle (621/153, ortalama maliyet)'),
    el('label', { class: 'onay-kutu', title: 'Kasa / banka, cari ve stok açılış bakiyeleri dönem başı tarihli tek fişte; fark 500 Sermaye. Muhasebeci ilk dönemde bir kez girer.' }, acilisK, ' Açılış fişini ekle (500 Sermaye)'),
    el('label', { class: 'onay-kutu', title: 'Demirbaşların yıllık amortismanı 31 Aralık tarihli fişte (770 / 257); dönem 31 Aralık\'ı kapsıyorsa' }, amortK, ' Amortismanı ekle (770 / 257)')), kap);
  yenile();
};

const LUCA_ALANLAR = { fisNo: 'Fiş no (sıra)', fisTarihi: 'Fiş tarihi', fisAciklama: 'Fiş açıklaması', hesapKodu: 'Hesap kodu (cari kodu varsa o)', anaHesap: 'Ana hesap kodu',
  altHesap: 'Alt hesap (cari kodu)', altHesapAd: 'Alt hesap adı', evrakNo: 'Evrak (belge) no', evrakTarihi: 'Evrak tarihi', detayAciklama: 'Satır açıklaması', borc: 'Borç', alacak: 'Alacak', bos: '(boş sütun)' };
const LUCA_VARSAYILAN = [['Fiş No', 'fisNo'], ['Fiş Tarihi', 'fisTarihi'], ['Fiş Açıklama', 'fisAciklama'], ['Hesap Kodu', 'hesapKodu'], ['Evrak No', 'evrakNo'],
  ['Evrak Tarihi', 'evrakTarihi'], ['Detay Açıklama', 'detayAciklama'], ['Borç', 'borc'], ['Alacak', 'alacak']];
const lucaSutunlar = () => Array.isArray(DB.ayar.lucaSutun) && DB.ayar.lucaSutun.length ? DB.ayar.lucaSutun : LUCA_VARSAYILAN;
function lucaIndir(y, ek) {
  if (!y.length) { bildir('Bu dönemde yevmiye satırı yok', 'hata'); return; }
  const fisler = [...new Set(y.map(x => x.fis))], no = new Map(fisler.map((f, i) => [f, i + 1]));
  const deger = (x, a) => ({ fisNo: { sayi: no.get(x.fis), bicim: 'tam' }, fisTarihi: { tarih: x.tarih }, fisAciklama: x.aciklama, hesapKodu: x.tam || x.hesap, anaHesap: x.hesap,
    altHesap: x.alt || '', altHesapAd: x.altAd || '', evrakNo: x.belge || '', evrakTarihi: { tarih: x.tarih }, detayAciklama: [x.aciklama, x.tam && x.tam !== x.hesap ? '' : x.altAd].filter(Boolean).join(' · '),
    borc: x.borc ? x.borc / 100 : 0, alacak: x.alacak ? x.alacak / 100 : 0, bos: '' }[a]);
  const s = lucaSutunlar();
  xlsxIndir('luca-fis-aktarim' + ek, 'Fişler', [s.map(x => x[0])].concat(y.map(x => s.map(([, a]) => deger(x, a)))));
  bildir(fisler.length + ' fiş · ' + y.length + ' satır Excel olarak indi', 'iyi');
}
async function lucaSutunForm() {
  const metin = el('textarea', { rows: 12, 'data-enter-yok': '1' }, lucaSutunlar().map(([b, a]) => b + ' = ' + a).join('\n'));
  await pencere('Luca sütunları', el('div', { class: 'form' },
    el('p', { class: 'aciklama' }, 'Her satır bir sütun: "Başlık = alan". Sıra, Excel\'deki sütun sırasıdır. Muhasebecinizin Luca şablonundaki başlıkları aynen yazın.'),
    metin, el('p', { class: 'aciklama' }, 'Alanlar: ' + Object.entries(LUCA_ALANLAR).map(([a, x]) => a + ' (' + x + ')').join(' · '))),
  [{ ad: 'Varsayılanlar', tur: 'sol', tik: () => { metin.value = LUCA_VARSAYILAN.map(([b, a]) => b + ' = ' + a).join('\n'); return false; } }, { ad: 'Vazgeç' }, { ad: 'Kaydet', tur: 'ana', tik: async () => {
    const l = metin.value.split('\n').map(x => x.trim()).filter(Boolean).map(x => { const m = /^(.+?)\s*=\s*([A-Za-z]+)$/.exec(x); if (!m || !LUCA_ALANLAR[m[2]]) throw new Error('Satır anlaşılmadı: "' + x + '" — biçim: Başlık = alan'); return [m[1].trim().slice(0, 60), m[2]]; });
    if (!l.length) throw new Error('En az bir sütun yazın');
    await ayarYaz({ lucaSutun: l }); bildir('Luca sütunları kaydedildi', 'iyi');
  } }], { genis: true });
}

const OTO_VARSAYILAN = { acik: false, gun: '1', saat: 9, enAzGun: 3, aralik: 7, sablon: 'Sayın {AD},\n{TARIH} itibarıyla hesabınızda {BAKIYE} TL borç bakiyesi, bunun {GECIKMIS} TL\'si vadesi geçmiş tutardır.\nÖdemeniz için şimdiden teşekkür ederiz.' };
const otoAyar = () => Object.assign({}, OTO_VARSAYILAN, DB.ayar.otoHatirlatma || {});
function cariGecikmeGunu(cariId, g) {
  const d = H.dagitim(DB); let en = '';
  for (const b of H.etkinBelgeler(DB).concat(d.sanal)) { if (b.tur !== 'satis' || b.cariId !== cariId) continue; const k = d.kalan.get(b._id) || 0; if (k <= 0) continue;
    for (const p of H.vadeParcalari(b, k)) if (p.vade < g && (!en || p.vade < en)) en = p.vade; }
  return en ? H.gunFarki(en, g) : 0;
}
function otoAdaylar(a, g) {
  const dur = H.cariDurumlari(DB, g), kayit = (DB.ayar.otoHatirlatmaKayit || {}).cariler || {};
  return DB.cariler.filter(c => !c.arsiv && c.eposta && (dur.get(c._id) || {}).gecikmis > 0 && cariGecikmeGunu(c._id, g) >= (+a.enAzGun || 0)
    && (!kayit[c._id] || H.gunFarki(kayit[c._id], g) >= (+a.aralik || 7))).map(c => ({ c, d: dur.get(c._id) }));
}
let _otoCalisiyor = false;
async function otoHatirlatmaCalistir() {
  try {
    const a = otoAyar(), g = bugun(), simdi = new Date();
    if (!a.acik || _otoCalisiyor || izleyiciMi() || !FIRMA || document.hidden) return;
    if (a.gun !== 'her' && String(simdi.getDay()) !== String(a.gun)) return;
    if (simdi.getHours() < (+a.saat || 0)) return;
    if ((DB.ayar.otoHatirlatmaKayit || {}).tarih === g) return;
    _otoCalisiyor = true;
    const yeni = Object.assign({}, DB.ayar, { otoHatirlatmaKayit: Object.assign({}, DB.ayar.otoHatirlatmaKayit || {}, { tarih: g, kim: (OTURUM && OTURUM.kullanici) || 'bu bilgisayar' }) });
    const c = await api(`/api/kaydet?firma=${FIRMA}&tablo=ayar&surum=${SURUM.ayar || 0}`, yeni);
    if (!c.ok) { if (c.catisma) { DB.ayar = c.veri && !Array.isArray(c.veri) ? c.veri : DB.ayar; SURUM.ayar = c.surum; } return; }
    DB.ayar = yeni; SURUM.ayar = c.surum;
    const l = otoAdaylar(a, g); if (!l.length) return;
    const gonderilen = {}; let hata = '';
    for (const { c: cr, d } of l) {
      const metin = a.sablon.replace(/\{AD\}/g, cr.ad).replace(/\{TARIH\}/g, tarihG(g)).replace(/\{BAKIYE\}/g, paraK(d.bakiye)).replace(/\{GECIKMIS\}/g, paraK(d.gecikmis))
        + '\n\n' + (DB.ayar.firmaAdi || '') + (DB.ayar.tel ? '\n' + DB.ayar.tel : '');
      try { await api('/api/epostaGonder', { firma: FIRMA, kime: cr.eposta, konu: (DB.ayar.firmaAdi || '') + ' — vadesi geçmiş bakiye hatırlatması', govde: metin }); gonderilen[cr._id] = g; }
      catch (e) { hata = e.message; if (/ayari yapilmamis|sinir|limit/i.test(e.message)) break; }
    }
    const n = Object.keys(gonderilen).length;
    const k = DB.ayar.otoHatirlatmaKayit || {};
    await ayarYaz({ otoHatirlatmaKayit: Object.assign({}, k, { tarih: g, sonSayi: n, sonHata: hata, cariler: Object.assign({}, k.cariler || {}, gonderilen) }) });
    bildir('Otomatik vade hatırlatması: ' + n + ' müşteriye e-posta gönderildi' + (hata ? ' · hata: ' + hata : ''), hata && !n ? 'hata' : 'iyi');
  } catch (e) { /* sessiz: bir sonraki denemede yeniden */ } finally { _otoCalisiyor = false; }
}
setInterval(otoHatirlatmaCalistir, 15 * 60 * 1000);
setTimeout(otoHatirlatmaCalistir, 20000);
function otoHatirlatmaBolumu() {
  const a = otoAyar(), k = DB.ayar.otoHatirlatmaKayit || {};
  const acik = el('input', { type: 'checkbox', checked: !!a.acik });
  const gun = secim([{ d: 'her', a: 'Her gün' }].concat(['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma'].map((x, i) => ({ d: String(i + 1), a: 'Her ' + x }))), String(a.gun));
  const saat = secim(Array.from({ length: 15 }, (_, i) => ({ d: String(i + 7), a: String(i + 7).padStart(2, '0') + ':00 sonrası' })), String(a.saat));
  const enAz = el('input', { type: 'text', inputmode: 'numeric', class: 'sayi kisa', value: String(a.enAzGun) });
  const aralik = el('input', { type: 'text', inputmode: 'numeric', class: 'sayi kisa', value: String(a.aralik) });
  const sablon = el('textarea', { rows: 5 }, a.sablon);
  const onizle = el('p', { class: 'aciklama' });
  const yaz = () => { const l = otoAdaylar(Object.assign({}, a, { enAzGun: parseInt(enAz.value, 10) || 0, aralik: parseInt(aralik.value, 10) || 1 }), bugun());
    onizle.textContent = 'Şu an gönderilecek: ' + (l.length ? l.length + ' müşteri (' + l.slice(0, 4).map(x => x.c.ad).join(', ') + (l.length > 4 ? '…' : '') + ')' : 'yok') +
      (k.tarih ? ' · son çalışma ' + tarihG(k.tarih) + (k.sonSayi != null ? ': ' + k.sonSayi + ' e-posta' : '') + (k.sonHata ? ' (hata: ' + k.sonHata + ')' : '') : ''); };
  for (const x of [enAz, aralik]) x.addEventListener('input', yaz);
  yaz();
  const kaydet = async () => {
    try {
      const n = (x, ust) => { const v = parseInt(x.value, 10); if (!(v >= 0 && v <= ust)) throw new Error('Gün sayısı 0–' + ust + ' arası olmalı'); return v; };
      if (!/\{AD\}|\{BAKIYE\}|\{GECIKMIS\}/.test(sablon.value)) throw new Error('Şablonda en az {AD}, {BAKIYE} ya da {GECIKMIS} geçmeli');
      await ayarYaz({ otoHatirlatma: { acik: acik.checked, gun: gun.value, saat: +saat.value, enAzGun: n(enAz, 365), aralik: Math.max(1, n(aralik, 365)), sablon: sablon.value.trim() } });
      bildir('Otomatik hatırlatma ' + (acik.checked ? 'açıldı' : 'kapalı'), 'iyi'); ciz();
    } catch (e) { bildir(e.message, 'hata'); }
  };
  return el('div', { class: 'bolum form' }, el('div', { class: 'bolum-ust' }, el('h2', null, '⏰ Otomatik vade hatırlatması'), dugme('Kaydet', kaydet, 'ana')),
    el('p', { class: 'aciklama' }, 'Vadesi geçmiş alacağı olan ve e-posta adresi kayıtlı müşterilere seçilen günde kendiliğinden hatırlatma gider (e-posta ayarı yukarıda yapılmış olmalı). ' +
      'Gönderim, program o gün bir pencerede (bu bilgisayar, telefon ya da başka kullanıcı) açıkken yapılır; aynı gün bir kez gider.'),
    el('label', { class: 'onay-kutu' }, acik, ' Otomatik hatırlatmayı aç'),
    el('div', { class: 'satir3' }, alan('Ne zaman', gun), alan('Saat', saat), el('span')),
    el('div', { class: 'satir2' }, alan('Vadesi en az kaç gün geçmiş', enAz), alan('Aynı müşteriye en sık (gün)', aralik, 'Örn. 7: bir müşteri haftada bir kezden sık hatırlatılmaz')),
    alan('Mesaj ({AD} {TARIH} {BAKIYE} {GECIKMIS}; firma adı ve telefon sona eklenir)', sablon), onizle);
}

function aylikOzetHtml(o) {
  const a = DB.ayar, k = x => _kac(x), tl = x => paraK(x) + ' ₺';
  const satir = (ad, deger, kalin, renk) => `<tr><td style="padding:6px 10px;border-bottom:1px solid #e3e8ef">${ad}</td><td style="padding:6px 10px;border-bottom:1px solid #e3e8ef;text-align:right;white-space:nowrap;${kalin ? 'font-weight:700;' : ''}${renk ? 'color:' + renk : ''}">${deger}</td></tr>`;
  const baslik = t => `<tr><td colspan="2" style="padding:12px 10px 4px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:${faturaRenk()};font-weight:700">${t}</td></tr>`;
  return `<div style="font:14px/1.5 Segoe UI,Arial,sans-serif;color:#16202e;max-width:560px">
<h2 style="margin:0 0 2px;color:${faturaRenk()}">${k(a.firmaAdi || 'Hesap Defteri')}</h2><p style="margin:0 0 12px;color:#5d6878">${k(ayAdi(o.ay))} özeti · ${o.belge} belge</p>
<table style="border-collapse:collapse;width:100%">
${baslik('Ayın sonucu (KDV hariç)')}${satir('Satışlar', tl(o.satis))}${o.digerGelir ? satir('Diğer gelirler', tl(o.digerGelir)) : ''}${satir('Mal alışları', tl(o.alis))}${satir('Giderler', tl(o.gider))}
${satir('Net', tl(o.net), true, o.net < 0 ? '#c23a2f' : '#12855a')}
${baslik('Para')}${satir('Tahsilat (kasa / banka)', tl(o.tahsilat))}${satir('Ödeme (kasa / banka)', tl(o.odeme))}${satir('Ay sonu kasa + banka', tl(o.nakitSon), true)}
${baslik('Bugünkü durum')}${satir('Alacaklar', tl(o.alacak) + (o.alacakGecikmis ? ' <span style="color:#8f5f00">(gecikmiş ' + tl(o.alacakGecikmis) + ')</span>' : ''))}
${satir('Borçlar', tl(o.borc) + (o.borcGecikmis ? ' <span style="color:#8f5f00">(gecikmiş ' + tl(o.borcGecikmis) + ')</span>' : ''))}
${satir('KDV (hesaplanan − indirilecek)', tl(o.kdvFark) + (o.kdvFark < 0 ? ' devreden' : ' ödenecek'))}
${o.musteriler.length ? baslik('En çok satış yapılan müşteriler') + o.musteriler.map(m => satir(k(m.ad), tl(m.net))).join('') : ''}
</table><p style="color:#5d6878;font-size:12px;margin-top:14px">Bu e-posta Hesap Defteri tarafından kendiliğinden gönderildi (Ayarlar → Belge & Fatura → Aylık özet). Tutarlar ön muhasebe kayıtlarınıza göredir; resmî beyan için muhasebecinizle teyit edin.</p></div>`;
}
async function aylikOzetGonder(ay, kime) {
  const o = H.aylikOzet(DB, ay, bugun());
  await api('/api/epostaGonder', { firma: FIRMA, kime, konu: (DB.ayar.firmaAdi || 'Hesap Defteri') + ' — ' + ayAdi(ay) + ' özeti', govde: aylikOzetHtml(o), html: true });
  return o;
}
let _ozetCalisiyor = false;
async function aylikOzetCalistir() {
  try {
    const a = DB.ayar.aylikOzet || {}, ay = H.ayEkle(bugun().slice(0, 7), -1);
    if (!a.acik || !a.kime || _ozetCalisiyor || izleyiciMi() || !FIRMA || document.hidden) return;
    if ((DB.ayar.aylikOzetSon || '') >= ay) return;
    if (!DB.belgeler.some(b => !b.iptal && (b.tarih || '').slice(0, 7) === ay)) return;   // o ay hiç kayıt yoksa boş özet gönderme
    _ozetCalisiyor = true;
    const yeni = Object.assign({}, DB.ayar, { aylikOzetSon: ay });
    const c = await api(`/api/kaydet?firma=${FIRMA}&tablo=ayar&surum=${SURUM.ayar || 0}`, yeni);
    if (!c.ok) { if (c.catisma) { DB.ayar = c.veri && !Array.isArray(c.veri) ? c.veri : DB.ayar; SURUM.ayar = c.surum; } return; }
    DB.ayar = yeni; SURUM.ayar = c.surum;
    try { await aylikOzetGonder(ay, a.kime); bildir(ayAdi(ay) + ' özeti e-postayla gönderildi: ' + a.kime, 'iyi'); }
    catch (e) { await ayarYaz({ aylikOzetHata: ayAdi(ay) + ': ' + e.message }).catch(() => {}); bildir(ayAdi(ay) + ' özeti gönderilemedi: ' + e.message, 'hata'); return; }
    if (DB.ayar.aylikOzetHata) await ayarYaz({ aylikOzetHata: '' }).catch(() => {});
  } catch (e) { /* sessiz */ } finally { _ozetCalisiyor = false; }
}
setInterval(aylikOzetCalistir, 15 * 60 * 1000);
setTimeout(aylikOzetCalistir, 35000);
function aylikOzetBolumu() {
  const a = DB.ayar.aylikOzet || {}, gecen = H.ayEkle(bugun().slice(0, 7), -1);
  const acik = el('input', { type: 'checkbox', checked: !!a.acik });
  const kime = el('input', { type: 'text', value: a.kime || DB.ayar.eposta || '', placeholder: 'ornek@firma.com (birden çoksa virgülle, en çok 5)' });
  const kaydet = async () => {
    try {
      if (acik.checked && !/^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}/.test(kime.value.trim())) throw new Error('Özetin gideceği e-posta adresini yazın');
      await ayarYaz({ aylikOzet: { acik: acik.checked, kime: kime.value.trim() } }); bildir('Aylık özet ' + (acik.checked ? 'açıldı' : 'kapalı'), 'iyi'); ciz();
    } catch (e) { bildir(e.message, 'hata'); }
  };
  const onizle = () => { const w = window.open('', '_blank'); if (!w) { bildir('Açılır pencere engellendi', 'hata'); return; } w.document.write('<!doctype html><meta charset="utf-8"><title>Aylık özet</title><body style="margin:24px">' + aylikOzetHtml(H.aylikOzet(DB, gecen, bugun()))); w.document.close(); };
  const simdi = async () => {
    try { if (!kime.value.trim()) throw new Error('E-posta adresini yazın'); await aylikOzetGonder(gecen, kime.value.trim()); bildir(ayAdi(gecen) + ' özeti gönderildi: ' + kime.value.trim(), 'iyi'); }
    catch (e) { bildir(e.message, 'hata'); }
  };
  return el('div', { class: 'bolum form' }, el('div', { class: 'bolum-ust' }, el('h2', null, '📊 Aylık özet e-postası'), dugme('Kaydet', kaydet, 'ana')),
    el('p', { class: 'aciklama' }, 'Her ay bittiğinde geçen ayın özeti (satış, alış, gider, net, tahsilat / ödeme, kasa-banka, alacak / borç, KDV, en çok satış yapılan müşteriler) bu adrese gönderilir. ' +
      'Gönderim, yeni ayda program ilk açıldığında yapılır; e-posta ayarı yukarıda yapılmış olmalıdır.'),
    el('label', { class: 'onay-kutu' }, acik, ' Aylık özeti gönder'),
    alan('Kime', kime, DB.ayar.aylikOzetSon ? 'Son gönderilen: ' + ayAdi(DB.ayar.aylikOzetSon) : null),
    DB.ayar.aylikOzetHata ? el('p', { class: 'hata-kutu kucuk' }, 'Son otomatik gönderim başarısız — ' + DB.ayar.aylikOzetHata + '. Sorunu giderip "Şimdi gönder" deyin.') : null,
    el('div', { class: 'dugmeler' }, dugme('Önizle (' + ayAdi(gecen) + ')', onizle), dugme('✉ Şimdi gönder', simdi)));
}

const EPOSTA_HAZIR = { gmail: ['smtp.gmail.com', 587, 'Gmail: Google hesabında 2 adımlı doğrulamayı açıp "Uygulama şifresi" alın; normal şifre çalışmaz.'],
  outlook: ['smtp.office365.com', 587, 'Outlook / Hotmail / Microsoft 365'], yandex: ['smtp.yandex.com', 587, 'Yandex: uygulama şifresi gerekir.'],
  diger: ['', 587, 'Barındırma firmanızın SMTP bilgileri (genelde mail.alanadiniz.com, kapı 587)'] };
const EPOSTA_HAZIR_AD = { gmail: 'Gmail', outlook: 'Outlook / Hotmail', yandex: 'Yandex', diger: 'Diğer' };
function epostaBolumu() {
  const kap = el('div', { class: 'bolum form' });
  (async () => {
    let a; try { a = await api('/api/epostaAyar?firma=' + encodeURIComponent(FIRMA)); } catch (e) { kap.replaceChildren(el('p', { class: 'hata-kutu' }, e.message)); return; }
    const hazir = secim(Object.keys(EPOSTA_HAZIR).map(d => ({ d, a: EPOSTA_HAZIR_AD[d] })), Object.keys(EPOSTA_HAZIR).find(d => EPOSTA_HAZIR[d][0] && EPOSTA_HAZIR[d][0] === a.sunucu) || (a.sunucu ? 'diger' : 'gmail'));
    const sunucu = el('input', { type: 'text', value: a.sunucu || '', placeholder: 'smtp.ornek.com' });
    const kapi = el('input', { type: 'text', inputmode: 'numeric', class: 'sayi kisa', value: String(a.kapi || 587) });
    const ssl = el('input', { type: 'checkbox', checked: a.ssl !== false });
    const kullanici = el('input', { type: 'text', value: a.kullanici || '', autocomplete: 'off', autocapitalize: 'none' });
    const parola = el('input', { type: 'password', autocomplete: 'new-password', placeholder: a.parolaVar ? 'Kayıtlı — değiştirmek için yazın' : 'Uygulama şifresi' });
    const gonderen = el('input', { type: 'email', value: a.gonderen || DB.ayar.eposta || '' });
    const gonderenAd = el('input', { type: 'text', value: a.gonderenAd || DB.ayar.firmaAdi || '' });
    const bilgi = el('input', { type: 'text', value: a.bilgi || '', placeholder: 'İsteğe bağlı: her gönderimin gizli kopyası' });
    const ipucu = el('p', { class: 'aciklama' }, EPOSTA_HAZIR[hazir.value][2]);
    hazir.addEventListener('change', () => { const h = EPOSTA_HAZIR[hazir.value]; if (h[0]) sunucu.value = h[0]; kapi.value = h[1]; ipucu.textContent = h[2]; });
    const kaydet = async () => {
      if (!sunucu.value.trim()) throw new Error('SMTP sunucusunu yazın');
      if (!gonderen.value.trim()) throw new Error('Gönderen adresini yazın');
      await api('/api/epostaAyar?firma=' + encodeURIComponent(FIRMA), { sunucu: sunucu.value.trim(), kapi: parseInt(kapi.value, 10) || 587, ssl: ssl.checked,
        kullanici: kullanici.value.trim(), parola: parola.value, gonderen: gonderen.value.trim(), gonderenAd: gonderenAd.value.trim(), bilgi: bilgi.value.trim() });
      parola.value = ''; bildir('E-posta ayarı kaydedildi', 'iyi');
    };
    const sar = f => async () => { try { await f(); } catch (e) { bildir(e.message, 'hata'); } };
    kap.replaceChildren(el('div', { class: 'bolum-ust' }, el('h2', null, 'E-posta (fatura gönderimi)'),
      el('div', { class: 'dugmeler' }, a.parolaVar ? dugme('Şifreyi kaldır', sar(async () => {
        if (!(await onay('Kayıtlı e-posta şifresi bu bilgisayardan silinsin mi?', 'Sil', true))) return;
        await api('/api/epostaAyar?firma=' + encodeURIComponent(FIRMA), { sunucu: sunucu.value.trim(), kapi: parseInt(kapi.value, 10) || 587, ssl: ssl.checked, kullanici: kullanici.value.trim(), gonderen: gonderen.value.trim(), gonderenAd: gonderenAd.value.trim(), bilgi: bilgi.value.trim(), parolaSil: true });
        bildir('Şifre silindi', 'iyi'); ciz();
      }), 'tehlike') : null, dugme('Deneme gönder', sar(async () => {
        await kaydet();
        const r = await api('/api/epostaGonder', { firma: FIRMA, kime: gonderen.value.trim(), konu: 'Hesap Defteri deneme e-postası', govde: 'Bu bir deneme e-postasıdır. Programdan fatura gönderimi çalışıyor.' });
        bildir('Deneme e-postası gönderildi: ' + r.kime, 'iyi');
      })), dugme('Kaydet', sar(kaydet), 'ana'))),
      el('p', { class: 'aciklama' }, 'Fatura, teklif ve borç hatırlatmasını programdan e-postayla göndermek için kendi e-posta hesabınızın SMTP bilgileri. Şifre bu bilgisayarda şifreli saklanır.'),
      el('div', { class: 'satir3' }, alan('Hazır ayar', hazir), alan('SMTP sunucusu', sunucu), alan('Kapı', el('span', { class: 'satir2' }, kapi, el('label', { class: 'onay-kutu' }, ssl, ' SSL/TLS')))),
      ipucu,
      el('div', { class: 'satir2' }, alan('Kullanıcı adı (genelde e-posta adresi)', kullanici), alan('Şifre', parola)),
      el('div', { class: 'satir3' }, alan('Gönderen adresi', gonderen), alan('Gönderen adı', gonderenAd), alan('Gizli kopya (BCC)', bilgi)));
  })();
  return kap;
}
async function epostaPencere(o) {
  const kime = el('input', { type: 'text', value: o.kime || '', placeholder: 'ornek@firma.com (birden çoksa virgülle)' });
  const konu = el('input', { type: 'text', value: o.konu || '' });
  const govde = el('textarea', { rows: 7, 'data-enter-yok': '1' }, o.govde || '');
  const ekKutular = (o.ekSecenek || []).map(e => ({ e, k: el('input', { type: 'checkbox', checked: e.secili !== false }) }));
  await pencere('E-posta Gönder', el('div', { class: 'form' },
    alan('Kime', kime), alan('Konu', konu), alan('Mesaj', govde),
    ekKutular.length ? el('fieldset', null, el('legend', null, 'Ekler'), ekKutular.map(x => el('label', { class: 'onay-kutu' }, x.k, ' ' + x.e.ad))) : null,
    el('p', { class: 'aciklama' }, 'Gönderim Ayarlar → Belge & Fatura → E-posta bölümündeki hesaptan yapılır.')),
  [{ ad: 'Vazgeç' }, { ad: '✉ Gönder', tur: 'ana', tik: async () => {
    if (!kime.value.trim()) throw new Error('Alıcı e-posta adresini yazın');
    const ekler = [];
    for (const x of ekKutular) if (x.k.checked) { const e = await x.e.al(); if (e) ekler.push(e); }
    const r = await api('/api/epostaGonder', { firma: FIRMA, kime: kime.value.trim(), konu: konu.value.trim(), govde: govde.value, ekler });
    bildir('E-posta gönderildi: ' + r.kime, 'iyi');
    if (o.gonderildi) await o.gonderildi(r);
  } }], { genis: true });
}
function belgeEposta(b) {
  const tip = belgeTip(b), T = BELGE_TIP[tip], c = bul('cariler', b.cariId) || {}, a = DB.ayar, t = H.belgeTutarK(b);
  const eb = b.eBelge && b.eBelge.ettn ? b.eBelge : null;
  const ad = eb ? eb.no : b.no;
  const ekSecenek = [{ ad: T.ad + ' ' + ad + '.pdf', al: async () => belgePdf(b) },
    { ad: T.ad + ' ' + ad + '.html (yazdırılabilir görünüm)', secili: false, al: async () => ({ ad: T.ad.replace(/\s+/g, '-') + '-' + ad + '.html', tur: 'text/html',
      icerik: eB64(faturaHtml(b, { yazdir: false })) }) }];
  if (eb) ekSecenek.push({ ad: 'Resmî ' + (eb.tur === 'eArsiv' ? 'e-Arşiv' : 'e-Fatura') + ' dosyası (entegratörden PDF, yoksa XML)', al: async () => {
    const istek = eIstek('belge', eb.tur, eb.entegrator); Object.assign(istek, { ettn: eb.ettn, belgeNo: eb.no, bicim: 'PDF' });
    let r = await eKopru(istek);
    if (r.ok && r.icerik && /pdf/i.test(r.bicim || '')) return { ad: ad + '.pdf', tur: 'application/pdf', icerik: r.icerik };
    istek.bicim = 'UBL'; r = await eKopru(istek);
    if (r.ok && r.icerik) return { ad: ad + '.xml', tur: 'application/xml', icerik: r.icerik };
    throw new Error('Resmî belge entegratörden alınamadı: ' + (r.hata || ''));
  } });
  const iban = faturaIbanlar();
  return epostaPencere({ kime: c.eposta || '', konu: (a.firmaAdi || '') + ' — ' + T.ad + ' ' + ad,
    govde: 'Sayın ' + (c.ad || 'Yetkili') + ',\n\n' + tarihG(b.tarih) + ' tarihli ' + ad + ' numaralı ' + T.ad.toLocaleLowerCase('tr-TR') + ' ektedir.\n' +
      'Tutar: ' + paraK(t.toplam) + ' ₺' + (b.vade && b.vade !== b.tarih && !T.taslak ? ' · Vade: ' + tarihG(b.vade) : '') + '\n' +
      (iban.length && !T.taslak ? '\nÖdeme için: ' + iban.map(h => h.ad + ' ' + h.iban).join(' · ') + '\n' : '') +
      '\nSaygılarımızla,\n' + (a.firmaAdi || '') + (a.tel ? '\n' + a.tel : ''),
    ekSecenek,
    gonderildi: async () => {
      const g = bul(T.tablo || 'belgeler', b._id); if (!g || izleyiciMi()) return;
      const k = JSON.parse(JSON.stringify(g)); k.epostaGonderim = new Date().toISOString();
      try { await kayitYaz(T.tablo || 'belgeler', k); } catch (e) { /* iz düşülemedi; canlı kayıt değişmediği için tablo temiz kalır */ }
    } });
}

STOK_CIZ.parti = k => {
  const ps = H.partiStok(DB);
  const partili = DB.urunler.filter(u => u.partiTakip && H.stokTakipli(u));
  if (!partili.length) { k.append(el('p', { class: 'uyari-kutu' }, 'Parti takipli ürün yok. Ürün kartında "Parti / lot takibi"ni açın; fatura satırında ve stok hareketinde parti no sorulur.')); return; }
  const ara = el('input', { type: 'search', placeholder: 'Ürün, kod veya parti no' });
  const durum = secim([{ d: 'tum', a: 'Tüm partiler' }, { d: 'biten', a: 'Biten partiler' }], '', 'Kalan miktarı olanlar');
  const satirlar = () => {
    const r = [];
    const a = kucuk(ara.value.trim());
    for (const u of partili) for (const [parti, p] of (ps.get(u._id) || new Map())) {
      if ((!durum.value && p.miktar === 0) || (durum.value === 'biten' && p.miktar !== 0)) continue;
      if (!a || kucuk([u.ad, u.kod, parti].join(' ')).includes(a)) r.push({ urun: u, parti, ...p });
    }
    return r.sort((a, b) => a.urun.ad.localeCompare(b.urun.ad, 'tr') || a.ilk.localeCompare(b.ilk));
  };
  const kol = [{ ad: 'Ürün', al: r => r.urun.ad, sinif: 'uzun', mobil: 'mobil-kimlik' }, { ad: 'Parti / lot', al: r => r.parti || '(partisiz)' },
    { ad: 'İlk giriş', al: r => r.ilk, tur: 'tarih' }, { ad: 'Son hareket', al: r => r.son, tur: 'tarih' },
    { ad: 'Giren', al: r => r.giris, ciz: r => mikYaz(r.giris), sinif: 'sag' },
    { ad: 'Kalan', al: r => r.miktar, ciz: r => el('b', { class: r.miktar < 0 ? 'eksi' : '' }, mikYaz(r.miktar) + ' ' + (r.urun.birim || '')), sinif: 'sag' },
    { ad: 'Depolar', al: r => Object.entries(r.depolar).filter(([, m]) => m).map(([d, m]) => depoAd(d) + ': ' + mikYaz(m)).join(' · ') }];
  const suzgec = listeSuzgeci('stok/parti', [['Ara', ara], ['Parti durumu', durum]], () => t.firstChild._yenile(satirlar()));
  const t = tablo({ kolonlar: kol, satirlar: satirlar(), bos: 'Bu filtrelere uyan parti yok.', satirTik: r => git('stokurun/' + r.urun._id) });
  t.classList.add('calisma-liste');
  k.append(suzgec, el('div', { class: 'liste-ust bolum-ust' }, el('h2', null, 'Parti listesi'),
    dugme('Excel', () => csvIndir('parti-stok', kol, satirlar()))), t);
};

async function taksitForm(kaynak) {
  const b = bul('belgeler', kaynak._id) || kaynak;
  const toplam = H.belgeTutarK(b).toplam;
  const mevcut = (b.taksitler || []).slice();
  const sayi = el('input', { type: 'text', inputmode: 'numeric', class: 'sayi kisa', value: String(mevcut.length || 3) });
  const ilk = el('input', { type: 'date', value: (mevcut[0] || {}).vade || (b.vade && b.vade > b.tarih ? b.vade : H.gunEkle(b.tarih, 30)) });
  const aralik = secim([{ d: '1', a: 'Her ay' }, { d: '2', a: '2 ayda bir' }, { d: '3', a: '3 ayda bir' }], '1');
  const govde = el('tbody'), ozet = el('p', { class: 'aciklama' });
  const satirYaz = liste => {
    govde.replaceChildren(...liste.map((t, i) => el('tr', null, el('td', null, String(i + 1) + '.'),
      el('td', null, el('input', { type: 'date', value: t.vade, 'data-a': 'v' })), el('td', null, sayiKutu(t.tutar, { 'data-a': 't' })))));
    hesapla();
  };
  const oku = () => [...govde.children].map(tr => ({ vade: tr.querySelector('[data-a=v]').value, tutar: H.yuv(H.sayiCoz(tr.querySelector('[data-a=t]').value)) }));
  const hesapla = () => { const t = oku().reduce((s, x) => s + H.kurus(x.tutar), 0); ozet.replaceChildren('Taksit toplamı: ', el('b', { class: t === toplam ? '' : 'eksi' }, paraK(t) + ' ₺'), ' · Belge toplamı: ' + paraK(toplam) + ' ₺' + (t === toplam ? ' ✓' : ' — eşit olmalı')); };
  govde.addEventListener('input', hesapla); govde.addEventListener('change', hesapla);
  const uret = () => { const n = Math.min(Math.max(parseInt(sayi.value, 10) || 0, 2), 60); sayi.value = String(n); satirYaz(H.taksitPlani(toplam, n, ilk.value || bugun(), +aralik.value)); };
  if (mevcut.length) satirYaz(mevcut); else uret();
  for (const e of [sayi, ilk, aralik]) e.addEventListener('change', uret);
  const dugmeler = [];
  if (mevcut.length) dugmeler.push({ ad: 'Taksiti kaldır', tur: 'tehlike sol', tik: async () => {
    const g = JSON.parse(JSON.stringify(b)); delete g.taksitler; g.vade = mevcut[mevcut.length - 1].vade;
    await kayitYaz('belgeler', g); bildir('Taksit planı kaldırıldı (vade son taksit tarihi)', 'iyi'); ciz();
  } });
  dugmeler.push({ ad: 'Vazgeç' }, { ad: 'Kaydet', tur: 'ana', tik: async () => {
    const l = oku().sort((x, y) => x.vade.localeCompare(y.vade));
    if (l.some(x => !x.vade || !(x.tutar > 0))) throw new Error('Her taksitte vade ve tutar olmalı');
    if (l.reduce((s, x) => s + H.kurus(x.tutar), 0) !== toplam) throw new Error('Taksitlerin toplamı belge toplamına (' + paraK(toplam) + ' ₺) eşit olmalı');
    const g = JSON.parse(JSON.stringify(b)); g.taksitler = l; g.vade = l[0].vade;
    await kayitYaz('belgeler', g); bildir(l.length + ' taksit kaydedildi', 'iyi'); ciz();
  } });
  await pencere('Taksit Planı — ' + b.no, el('div', { class: 'form' },
    el('p', { class: 'aciklama' }, 'Tutar ' + paraK(toplam) + ' ₺. Tahsilat / ödeme önce en eski taksidi kapatır; gecikme, yaklaşan ödemeler, nakit akışı ve yaşlandırma taksit taksit izlenir.'),
    el('div', { class: 'satir3' }, alan('Taksit sayısı', sayi), alan('İlk vade', ilk), alan('Aralık', aralik)),
    el('table', { class: 'liste taksit-tablo' }, el('thead', null, el('tr', null, el('th', null, '#'), el('th', null, 'Vade'), el('th', { class: 'sag' }, 'Tutar (₺)'))), govde), ozet), dugmeler);
}

(() => {
  const asil = EKRANLAR.cari.ciz;
  EKRANLAR.cari.ciz = function (k, id, ...p) {
    asil.call(this, k, id, ...p);
    const dv = H.dovizAcik(DB, id), pb = Object.keys(dv);
    if (!pb.length) return;
    const kartlar = pb.map(x => ozetKart('Açık ' + x, (dv[x].satis ? paraK(dv[x].satis) + ' ' + x + ' alacak' : '') + (dv[x].satis && dv[x].gider ? ' · ' : '') + (dv[x].gider ? paraK(dv[x].gider) + ' ' + x + ' borç' : ''),
      'Fatura kuruyla · defterde ' + paraK(Math.abs(dv[x].tl)) + ' ₺'));
    const yer = k.querySelector('.kartlar.kucuk'); if (yer) yer.after(el('div', { class: 'kartlar kucuk doviz-kart' }, kartlar));
  };
})();

MENU.splice(MENU.findIndex(m => m.ad === 'ayarlar') + 1, 0, { ad: 'yardim', baslik: 'Yardım', ikon: 'yardim', grup: 'Sistem' });
const BASLANGIC_ADIM = [
  ['Firma bilgilerini girin (unvan, vergi no, adres)', () => !!(DB.ayar.firmaAdi && DB.ayar.vkn && DB.ayar.adres), 'ayarlar/firma/bilgi'],
  ['Banka hesabınızı ve IBAN’ını ekleyin', () => DB.hesaplar.some(h => h.tur === 'banka'), 'kasa'],
  ['Müşteri / tedarikçilerinizi ekleyin (Excel’den toplu aktarılabilir)', () => DB.cariler.length > 0, 'cariler'],
  ['Ürün ve hizmetlerinizi ekleyin', () => DB.urunler.length > 0, 'urunler'],
  ['İlk satış faturanızı kesin', () => DB.belgeler.some(b => b.tur === 'satis'), 'satislar'],
  ['e-Fatura kullanıyorsanız entegratörü bağlayın', () => !!(DB.ayar.edonusum && DB.ayar.edonusum.entegrator), 'ayarlar/edonusum/entegrator'],
  ['Yedeğin USB / OneDrive’a da alınmasını ayarlayın', null, 'ayarlar/veri/yedek'],
];
(() => {
  const asil = EKRANLAR.durum.ciz;
  EKRANLAR.durum.ciz = function (k, ...p) {
    asil.call(this, k, ...p);
    if (DB.ayar.baslangicGizle || izleyiciMi()) return;
    const adimlar = BASLANGIC_ADIM.map(([ad, tamam, yol]) => ({ ad, tamam: tamam ? tamam() : false, yol, bilinmez: !tamam }));
    const biten = adimlar.filter(a => a.tamam).length;
    if (biten >= adimlar.filter(a => !a.bilinmez).length) return;   // ölçülebilen adımların hepsi tamamsa gösterme
    const kutu = el('div', { class: 'bolum baslangic' }, el('div', { class: 'bolum-ust' }, el('h2', null, 'Başlangıç adımları (' + biten + ' / ' + adimlar.length + ')'),
      dugme('Gizle', async () => { try { await ayarYaz({ baslangicGizle: true }); } catch (e) { /* */ } kutu.remove(); })),
      el('div', { class: 'baslangic-ilerleme', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(adimlar.length), 'aria-valuenow': String(biten) }, el('i', { style: 'width:' + Math.round(biten / adimlar.length * 100) + '%' })),
      el('ol', { class: 'baslangic-liste' }, adimlar.map(a => el('li', { class: a.tamam ? 'tamam' : '' }, el('a', { href: '#' + a.yol }, (a.tamam ? '✓ ' : '') + a.ad)))),
      el('p', { class: 'aciklama' }, 'Ayrıntılı anlatım: ', el('a', { href: '#yardim' }, 'Yardım'), ' · Kısayol: Ctrl+K ile her şeyi arayın.'));
    const bas = k.querySelector('.ekran-baslik'); if (bas) bas.after(kutu); else k.prepend(kutu);
  };
})();
let KILAVUZ = null;
async function kilavuzOku() {
  if (KILAVUZ) return KILAVUZ;
  const r = await fetch('kilavuz.html', { cache: 'no-store' });
  if (!r.ok) throw new Error('Kılavuz dosyası bulunamadı');
  const d = new DOMParser().parseFromString(await r.text(), 'text/html');
  KILAVUZ = [...d.querySelectorAll('section.chapter')].map((x, i) => {
    const h = x.querySelector('h2'), no = h.querySelector('.n');
    if (no) no.remove();
    const baslik = h.textContent.trim();
    h.remove();
    for (const img of x.querySelectorAll('img')) img.setAttribute('src', img.getAttribute('src').replace('resimler/', 'kilavuz-'));
    return { no: i + 1, baslik, govde: x, metin: (baslik + ' ' + x.textContent).toLocaleLowerCase('tr-TR') };
  });
  return KILAVUZ;
}
function kilavuzCiz(kap, bolumler, secili) {
  const b = bolumler[secili - 1] || bolumler[0];
  const ara = el('input', { type: 'search', placeholder: 'Kılavuzda ara', 'aria-label': 'Kılavuzda ara', 'data-kirletmez': '1' });
  const liste = el('ol', { class: 'klv-liste' }, bolumler.map(x => el('li', null, el('a', { href: '#yardim/' + x.no, 'aria-current': x === b ? 'page' : null }, x.no + '. ' + x.baslik))));
  const sec = el('select', { class: 'klv-sec', 'aria-label': 'Bölüm' }, bolumler.map(x => el('option', { value: x.no }, x.no + '. ' + x.baslik)));
  sec.value = String(b.no);
  sec.addEventListener('change', () => git('yardim/' + sec.value));
  const yok = el('p', { class: 'aciklama', hidden: true }, 'Bu sözcük kılavuzda geçmiyor.');
  ara.addEventListener('input', () => {
    const q = ara.value.trim().toLocaleLowerCase('tr-TR');
    let n = 0;
    bolumler.forEach((x, i) => {
      const var_ = !q || x.metin.includes(q);
      liste.children[i].hidden = !var_; sec.options[i].hidden = !var_; n += var_;
    });
    yok.hidden = n > 0;
  });
  const govde = el('article', { class: 'bolum klv-metin' }, el('h2', null, b.no + '. ' + b.baslik), [...b.govde.childNodes].map(n => document.importNode(n, true)));
  govde.addEventListener('click', e => {
    const img = e.target.closest('img');
    if (img) pencere(img.closest('figure')?.querySelector('figcaption')?.textContent || b.baslik, el('img', { src: img.getAttribute('src'), alt: '', class: 'klv-buyuk-resim' }), [{ ad: 'Kapat' }], { sinif: 'klv-buyuk' });
  });
  const gez = (x, ok) => x ? el('a', { class: 'dugme', href: '#yardim/' + x.no }, ok < 0 ? '← ' + x.baslik : x.baslik + ' →') : el('span');
  kap.replaceChildren(el('nav', { class: 'bolum klv-yan', 'aria-label': 'Kılavuz bölümleri' }, ara, sec, liste, yok),
    el('div', { class: 'klv-orta' }, govde, el('div', { class: 'klv-gez' }, gez(bolumler[b.no - 2], -1), gez(bolumler[b.no], 1))));
}
EKRANLAR.yardim = {
  ciz(k, no) {
    const pdf = (ad, dosya) => el('a', { class: 'dugme', href: dosya, target: '_blank', rel: 'noopener' }, ad);
    const kap = el('div', { class: 'klv' }, el('p', { class: 'aciklama' }, 'Kılavuz yükleniyor…'));
    k.append(ekranBaslik('Yardım', pdf('Kılavuz (PDF)', 'kilavuz.pdf'), pdf('Hızlı başlangıç (PDF)', 'hizli-baslangic.pdf'),
      DB.ayar.baslangicGizle ? dugme('Başlangıç adımlarını göster', async () => { await ayarYaz({ baslangicGizle: false }); git('durum'); }) : null), kap);
    kilavuzOku().then(l => kilavuzCiz(kap, l, +no || 1)).catch(e => kap.replaceChildren(el('p', { class: 'hata-kutu' }, e.message)));
  }
};

function hareketMakbuzHtml(h) {
  const a = DB.ayar, c = bul('cariler', h.cariId) || {}, hs = bul('hesaplar', h.hesapId) || {}, b = h.belgeId ? bul('belgeler', h.belgeId) : null;
  const tahsil = h.tur === 'tahsilat', k = H.kurus(h.tutar);
  const e = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>${tahsil ? 'Tahsilat' : 'Ödeme'} Makbuzu</title>
<style>body{font:13px/1.5 "Segoe UI",Arial,sans-serif;margin:28px;color:#111}.ust{display:flex;justify-content:space-between;border-bottom:2px solid ${faturaRenk()};padding-bottom:10px}
h1{font-size:18px;margin:0 0 4px;color:${faturaRenk()}}table{border-collapse:collapse;margin-top:14px;width:100%}td{padding:6px 8px;border-bottom:1px solid #ddd}td:first-child{width:180px;color:#555}
.tutar{font-size:20px;font-weight:700}.imza{display:flex;justify-content:space-around;margin-top:56px}@media print{body{margin:12mm}}</style></head><body>
<div class="ust"><div>${guvenliLogo(a.logo) ? `<img src="${guvenliLogo(a.logo)}" alt="" style="max-height:60px;display:block;margin-bottom:4px">` : ''}<h1>${e(a.firmaAdi)}</h1>${e(a.adres)}${a.tel ? '<br>Tel ' + e(a.tel) : ''}</div>
<div style="text-align:right"><h1>${tahsil ? 'TAHSİLAT MAKBUZU' : 'ÖDEME MAKBUZU'}</h1>Tarih: <b>${tarihG(h.tarih)}</b><br>No: ${e((h._id || '').slice(-8).toUpperCase())}</div></div>
<table><tr><td>${tahsil ? 'Ödeyen' : 'Ödenen'}</td><td><b>${e(c.ad || '—')}</b>${c.vkn ? ' · ' + (c.vkn.length === 11 ? 'TCKN ' : 'VKN ') + e(c.vkn) : ''}</td></tr>
<tr><td>Tutar</td><td class="tutar">${paraK(k)} ₺</td></tr><tr><td>Yazıyla</td><td>${e(tutarYazi(k / 100))}</td></tr>
<tr><td>${tahsil ? 'Tahsil şekli' : 'Ödeme şekli'}</td><td>${e(HESAP_TUR_AD[hs.tur] || '')} — ${e(hs.ad || '')}</td></tr>
${b ? `<tr><td>İlgili belge</td><td>${e(b.no)} · ${tarihG(b.tarih)}</td></tr>` : ''}${h.aciklama ? `<tr><td>Açıklama</td><td>${e(h.aciklama)}</td></tr>` : ''}</table>
<div class="imza"><div>${tahsil ? 'Teslim eden' : 'Teslim alan'}<br><br>…………………</div><div>${e(a.firmaAdi)}<br><br>…………………</div></div>
<script>window.onload=()=>setTimeout(()=>print(),200)</script></body></html>`;
}

function cariEkstreHtml(c, bas, bit) {
  const a = DB.ayar, e = H.cariEkstre(DB, c._id, bas, bit), d = H.cariDurumlari(DB, bugun()).get(c._id) || { bakiye: 0, gecikmis: 0 };
  const x = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const bak = k => paraK(Math.abs(k)) + (k > 0 ? ' (B)' : k < 0 ? ' (A)' : '');
  const satir = e.satirlar.map(r => `<tr><td>${tarihG(r.tarih)}</td><td>${x(r.islem)}</td><td>${x(r.no)}</td><td>${x(r.aciklama)}</td><td>${tarihG(r.vade || '')}</td><td class="s">${r.borc ? paraK(r.borc) : ''}</td><td class="s">${r.alacak ? paraK(r.alacak) : ''}</td><td class="s">${bak(r.bakiye)}</td></tr>`).join('');
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Cari Hesap Ekstresi — ${x(c.ad)}</title>
<style>body{font:12px/1.45 "Segoe UI",Arial,sans-serif;margin:24px;color:#111}h1{font-size:17px;margin:0;color:${faturaRenk()}}.ust{display:flex;justify-content:space-between;border-bottom:2px solid ${faturaRenk()};padding-bottom:8px}
table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border-bottom:1px solid #ddd;padding:4px 6px;text-align:left}th{background:#f1f4f2;font-size:11px}.s{text-align:right;white-space:nowrap}
.ozet{margin-top:12px;font-size:14px}@media print{body{margin:10mm}}</style></head><body>
<div class="ust"><div><h1>${x(a.firmaAdi)}</h1>${x(a.adres)}${a.tel ? ' · Tel ' + x(a.tel) : ''}</div><div style="text-align:right"><h1>CARİ HESAP EKSTRESİ</h1>${tarihG(bugun())}</div></div>
<p><b>${x(c.ad)}</b>${c.vkn ? ' · ' + x(c.vkn) : ''}${bas || bit ? ' · Dönem: ' + (bas ? tarihG(bas) : '…') + ' – ' + (bit ? tarihG(bit) : '…') : ''}</p>
<table><thead><tr><th>Tarih</th><th>İşlem</th><th>Belge</th><th>Açıklama</th><th>Vade</th><th class="s">Borç</th><th class="s">Alacak</th><th class="s">Bakiye</th></tr></thead><tbody>
${bas ? `<tr><td colspan="7">Dönem başı devir</td><td class="s">${bak(e.devir)}</td></tr>` : ''}${satir}</tbody></table>
<p class="ozet">Güncel bakiye: <b>${bak(d.bakiye)}</b> ${d.bakiye > 0 ? '— tarafınızın borcu' : d.bakiye < 0 ? '— tarafınızın alacağı' : ''}${d.gecikmis > 0 ? ' · vadesi geçmiş ' + paraK(d.gecikmis) + ' ₺' : ''}</p>
<p style="color:#666;font-size:11px">(B) borç bakiyesi: tarafınız bize borçlu · (A) alacak bakiyesi: biz tarafınıza borçluyuz. Mutabık değilseniz lütfen bildiriniz.</p>
</body></html>`;
}
(() => {
  const asil = EKRANLAR.cari.ciz;
  EKRANLAR.cari.ciz = function (k, id, ...p) {
    asil.call(this, k, id, ...p);
    const c = bul('cariler', id); if (!c) return;

    const tarihler = () => { const t = [...k.querySelectorAll('.suzgec input[type=date]')]; return [t[0] ? t[0].value : '', t[1] ? t[1].value : '']; };
    const yaz = dugme('🖨 Ekstre', () => { const [b, s] = tarihler(); const w = window.open('', '_blank'); if (!w) { bildir('Açılır pencere engellendi', 'hata'); return; } w.document.write(cariEkstreHtml(c, b, s).replace('</body>', '<script>window.onload=()=>setTimeout(()=>print(),200)<\/script></body>')); w.document.close(); });
    const gonder = dugme('✉ Ekstre gönder', () => {
      const [b, s] = tarihler(), d = H.cariDurumlari(DB, bugun()).get(c._id) || { bakiye: 0 };
      epostaPencere({ kime: c.eposta || '', konu: (DB.ayar.firmaAdi || '') + ' — Cari hesap ekstresi (' + tarihG(bugun()) + ')',
        govde: 'Sayın ' + c.ad + ',\n\n' + tarihG(bugun()) + ' itibarıyla cari hesap ekstreniz ektedir. Güncel bakiye: ' + paraK(Math.abs(d.bakiye)) + ' ₺ ' + (d.bakiye > 0 ? '(tarafınızın borcu)' : d.bakiye < 0 ? '(tarafınızın alacağı)' : '') + '.\nMutabık değilseniz lütfen bildiriniz.\n\nSaygılarımızla,\n' + (DB.ayar.firmaAdi || ''),
        ekSecenek: [{ ad: 'Ekstre-' + c.ad + '.html', al: async () => ({ ad: ('Ekstre-' + c.ad).replace(/[^\wçğıöşüÇĞİÖŞÜ-]+/g, '-') + '.html', tur: 'text/html', icerik: eB64(cariEkstreHtml(c, b, s)) }) }] });
    });
    baslikIslem(k, yaz, izleyiciMi() ? null : gonder);
  };
})();

RAPORLAR.push({ ad: 'babs', baslik: 'Ba / Bs', aciklama: 'Aylık mal ve hizmet alım (Ba) / satım (Bs) bildirimi: kişi başına KDV hariç eşiği geçenler' });
RAPOR_CIZ.babs = k => {
  const ay = el('input', { type: 'month', value: H.ayEkle(bugun().slice(0, 7), -1) });
  const esik = binlikBagla(el('input', { type: 'text', inputmode: 'decimal', class: 'sayi kisa', value: para(DB.ayar.baBsEsik != null ? DB.ayar.baBsEsik : 5000) }));
  const kap = el('div');
  const kol = yon => [{ ad: 'Unvan', al: r => r.unvan, sinif: 'uzun' }, { ad: 'VKN / TCKN', al: r => r.vkn }, { ad: 'Ülke', al: () => 'Türkiye' },
    { ad: 'Belge sayısı', al: r => r.belge, sinif: 'sag' }, { ad: 'KDV hariç tutar', al: r => r.tutar, tur: 'paraK', toplam: true }];
  const yenile = () => {
    const e = H.sayiCoz(esik.value);
    const r = H.baBs(DB, ay.value, e);
    kap.replaceChildren(
      el('div', { class: 'bolum' }, el('div', { class: 'bolum-ust' }, el('h2', null, 'Form Ba — alışlar (' + r.ba.length + ')'), dugme('Excel', () => csvIndir('Ba-' + ay.value, kol('ba'), r.ba))),
        tablo({ kolonlar: kol('ba'), satirlar: r.ba, bos: 'Eşiği geçen alış yok', satirTik: x => git('cari/' + x.cariId) })),
      el('div', { class: 'bolum' }, el('div', { class: 'bolum-ust' }, el('h2', null, 'Form Bs — satışlar (' + r.bs.length + ')'), dugme('Excel', () => csvIndir('Bs-' + ay.value, kol('bs'), r.bs))),
        tablo({ kolonlar: kol('bs'), satirlar: r.bs, bos: 'Eşiği geçen satış yok', satirTik: x => git('cari/' + x.cariId) })),
      el('p', { class: 'aciklama' }, 'Ba: alış faturası ve faturalı giderler; Bs: satış faturası ve tedarikçiye iade faturası. Maaş, vergi / SGK, banka masrafı, müstahsil makbuzu ve ' +
        'vergi / TC numarası olmayan nihai tüketici girmez. Belgeleri vergi / TC numarası eksik carileri cari kartından tamamlayın. Bildirim süresi ve eşik muhasebecinizle teyit edilmelidir.'));
  };
  ay.addEventListener('change', yenile);
  esik.addEventListener('change', () => { ayarYaz({ baBsEsik: H.sayiCoz(esik.value) }).catch(() => {}); yenile(); });
  const eksikVkn = () => DB.cariler.filter(c => !c.arsiv && String(c.vkn || '').replace(/\D/g, '').length < 10 && DB.belgeler.some(b => b.cariId === c._id && (b.tarih || '').slice(0, 7) === ay.value && (b.tur === 'satis' || H.alisMi(b))));
  const uyari = el('div');
  const uyariYaz = () => { const l = eksikVkn(); uyari.replaceChildren(l.length ? el('p', { class: 'uyari-kutu' }, '⚠ Bu ay belgesi olup vergi / TC numarası eksik ' + l.length + ' cari: ' + l.slice(0, 5).map(c => c.ad).join(', ') + (l.length > 5 ? '…' : '') + ' — eşiği geçiyorlarsa listeye giremez.') : ''); };
  ay.addEventListener('change', uyariYaz);
  k.append(el('div', { class: 'suzgec' }, alan('Ay', ay), alan('Eşik (TL, KDV hariç)', esik)), uyari, kap);
  uyariYaz(); yenile();
};

RAPORLAR.push({ ad: 'defterbeyan', baslik: 'İşletme Defteri', aciklama: 'İşletme hesabı esası: dönemin gelir / gider kayıtları, kâr, KDV ve stopaj — Defter-Beyan’a aktarmak için Excel' });
RAPOR_CIZ.defterbeyan = k => {
  const gecen = H.ayEkle(bugun().slice(0, 7), -1);
  const bas = el('input', { type: 'date', value: gecen + '-01' }), bit = el('input', { type: 'date', value: H.gunEkle(bugun().slice(0, 7) + '-01', -1) });
  const kap = el('div');
  const ortak = [{ ad: 'Belge tarihi', al: r => r.tarih, tur: 'tarih' }, { ad: 'Belge no', al: r => r.no }, { ad: 'Belge türü', al: r => r.belgeTuru },
    { ad: 'VKN / TCKN', al: r => r.vkn }, { ad: 'Adı soyadı / unvanı', al: r => r.unvan, sinif: 'uzun' }];
  const tutarlar = [{ ad: 'KDV hariç tutar', al: r => r.iade ? -r.net : r.net, tur: 'paraK', toplam: true }, { ad: 'KDV %', al: r => r.kdvOran },
    { ad: 'KDV', al: r => r.iade ? -r.kdv : r.kdv, tur: 'paraK', toplam: true }, { ad: 'KDV tevkifatı', al: r => r.tevk || '', tur: 'paraK' },
    { ad: 'Stopaj', al: r => r.stopaj || '', tur: 'paraK', toplam: true }, { ad: 'Açıklama', al: r => r.aciklama }];
  const gelirKol = ortak.concat([{ ad: 'Satış türü', al: r => r.satisTuru }, { ad: 'Gelir kayıt türü', al: r => r.kayitTuru }], tutarlar);
  const giderKol = ortak.concat([{ ad: 'Alış türü', al: r => r.alisTuru }, { ad: 'Gider kayıt türü', al: r => r.kayitTuru }, { ad: 'Gider kayıt alt türü', al: r => r.altTur || r.kategori }], tutarlar);
  const yenile = () => {
    if (!bas.value || !bit.value || bas.value > bit.value) { kap.replaceChildren(el('p', { class: 'hata-kutu' }, 'Dönemi kontrol edin')); return; }
    const r = H.isletmeDefteri(DB, bas.value, bit.value), o = r.ozet, ek = bas.value + '_' + bit.value;
    kap.replaceChildren(
      el('div', { class: 'kartlar kucuk' },
        ozetKart('Gelir (KDV hariç)', paraK(o.gelir), r.gelir.length + ' kayıt', '', null, 'satis'), ozetKart('Gider (KDV hariç)', paraK(o.gider), r.gider.length + ' kayıt', '', null, 'sepet'),
        ozetKart('Dönem kârı', paraK(o.kar), 'Gelir − gider (stok farkı hariç)', o.kar < 0 ? 'uyari' : '', null, 'grafik'),
        ozetKart('KDV', paraK(o.hesaplananKdv - o.indirilecekKdv), 'Hesaplanan ' + paraK(o.hesaplananKdv) + ' − indirilecek ' + paraK(o.indirilecekKdv), '', null, 'banka'),
        o.stopaj ? ozetKart('Müşterilerin kestiği stopaj', paraK(o.stopaj), 'Yıllık beyanda vergiden düşülür', '', null, 'belge') : null),
      el('div', { class: 'bolum' }, el('div', { class: 'bolum-ust' }, el('h2', null, 'Gelir kayıtları (' + r.gelir.length + ')'), dugme('Excel', () => csvIndir('isletme-gelir-' + ek, gelirKol, r.gelir))),
        tablo({ kolonlar: gelirKol.slice(0, 9).concat(gelirKol.slice(10, 11)), satirlar: r.gelir, bos: 'Bu dönemde gelir kaydı yok' })),
      el('div', { class: 'bolum' }, el('div', { class: 'bolum-ust' }, el('h2', null, 'Gider kayıtları (' + r.gider.length + ')'), dugme('Excel', () => csvIndir('isletme-gider-' + ek, giderKol, r.gider))),
        tablo({ kolonlar: giderKol.slice(0, 10).concat(giderKol.slice(11, 12)), satirlar: r.gider, bos: 'Bu dönemde gider kaydı yok' })));
  };
  for (const x of [bas, bit]) x.addEventListener('change', yenile);
  k.append(el('div', { class: 'suzgec' }, alan('Başlangıç', bas), alan('Bitiş', bit)),
    el('p', { class: 'aciklama' }, 'İşletme hesabı esasında (Defter-Beyan Sistemi) defter tutanlar için. Excel dosyalarını Defter-Beyan → Muhasebe Bilgileri → "Toplu Gelir / Gider Belgesi Ekle" ' +
      'ekranından indirdiğiniz örnek şablona yapıştırın: alış türü, kayıt türü ve vergi dairesi KOD sütunlarını şablonun kod sayfalarından seçin (burada adları yazılıdır). ' +
      'Tedarikçiye iade gidere eksi olarak girer; maaş gideri net ücret + SGK / vergi tahakkukudur. Stok (dönem başı / sonu mal mevcudu) farkı kâra dahil değildir — muhasebecinizle teyit edin.'), kap);
  yenile();
};

async function topluDegistir(tablo, degistir) {
  for (let deneme = 0; deneme < 4; deneme++) {
    const liste = JSON.parse(JSON.stringify(DB[tablo])); let sayi = 0; const zaman = new Date().toISOString();
    kendiYazimEkle(zaman);
    for (const x of liste) if (degistir(x)) { x._d = zaman; sayi++; }
    if (!sayi) return 0;
    const c = await api(`/api/kaydet?firma=${FIRMA}&tablo=${tablo}&surum=${SURUM[tablo] || 0}`, liste);
    if (c.ok) { DB[tablo] = liste; SURUM[tablo] = c.surum; return sayi; }
    if (c.catisma) { DB[tablo] = Array.isArray(c.veri) ? c.veri : []; SURUM[tablo] = c.surum; continue; }
    throw new Error(c.hata || 'Kaydedilemedi');
  }
  throw new Error('Kayıt başka bir pencereyle çakıştı. Sayfayı yenileyip tekrar deneyin.');
}
async function topluFiyatForm() {
  if (izleyiciMi()) { bildir('Salt okunur kullanıcısınız', 'hata'); return; }
  const hangi = secim([{ d: 'satis', a: 'Satış fiyatı' }, { d: 'alis', a: 'Alış fiyatı' }, { d: 'ikisi', a: 'İkisi de' }], 'satis');
  const yuzde = el('input', { type: 'text', inputmode: 'decimal', class: 'sayi kisa', placeholder: 'Örn. 10 ya da -5' });
  const yuvarla = secim([{ d: '0', a: 'Yuvarlama yok (kuruş)' }, { d: '0.5', a: '0,50 TL\'ye' }, { d: '1', a: '1 TL\'ye' }, { d: '5', a: '5 TL\'ye' }, { d: '10', a: '10 TL\'ye' }], '0');
  const turSec = secim([{ d: '', a: 'Ürün ve hizmet' }, { d: 'urun', a: 'Yalnız ürünler' }, { d: 'hizmet', a: 'Yalnız hizmetler' }], '');
  const ara = el('input', { type: 'text', placeholder: 'İsteğe bağlı: ad / kod içinde geçen' });
  const onizle = el('div');
  const secilen = () => { const a = kucuk(ara.value.trim()); return DB.urunler.filter(u => !u.arsiv && (!turSec.value || u.tur === turSec.value) && (!a || kucuk([u.ad, u.kod].join(' ')).includes(a))); };
  const yeniFiyat = (eski, y, r) => { if (!(+eski > 0)) return +eski || 0; let v = eski * (1 + y / 100); v = r > 0 ? Math.round(v / r) * r : Math.round(v * 100) / 100; return Math.max(0, Math.round(v * 100) / 100); };
  const goster = () => {
    const y = H.sayiCoz(yuzde.value), r = +yuvarla.value, l = secilen();
    const alanlar = hangi.value === 'ikisi' ? ['satisFiyat', 'alisFiyat'] : [hangi.value === 'satis' ? 'satisFiyat' : 'alisFiyat'];
    onizle.replaceChildren(el('p', { class: 'aciklama' }, l.length + ' ürün / hizmet' + (y ? ' · %' + String(y).replace('.', ',') + (y > 0 ? ' artış' : ' indirim') : '')),
      el('div', { class: 'tablo-kap aktar-onizle' }, tablo({ kolonlar: [{ ad: 'Ad', al: u => u.ad, sinif: 'uzun' }].concat(alanlar.map(a => ({ ad: (a === 'satisFiyat' ? 'Satış' : 'Alış') + ': eski → yeni', al: u => +u[a] || 0,
        ciz: u => para(+u[a] || 0) + ' → ' + para(yeniFiyat(+u[a] || 0, y, r)), sinif: 'sag' }))), satirlar: l.slice(0, 100), bos: 'Seçime uyan ürün yok' })));
  };
  for (const e of [hangi, yuzde, yuvarla, turSec, ara]) { e.addEventListener('input', goster); e.addEventListener('change', goster); }
  goster();
  await pencere('Toplu Fiyat Güncelleme', el('div', { class: 'form' },
    el('div', { class: 'satir3' }, alan('Fiyat', hangi), alan('Değişim (%)', yuzde, 'Artış için 10, indirim için -10'), alan('Yuvarlama', yuvarla)),
    el('div', { class: 'satir2' }, alan('Hangileri', turSec), alan('Süz', ara)), onizle,
    el('p', { class: 'aciklama' }, 'Fiyatlar KDV hariçtir. Kayıtlı faturalar değişmez; yalnız ürün kartındaki fiyat (yeni faturada gelen) güncellenir.')),
  [{ ad: 'Vazgeç' }, { ad: 'Uygula', tur: 'ana', tik: async () => {
    const y = H.sayiCoz(yuzde.value), r = +yuvarla.value;
    if (!y) throw new Error('Değişim yüzdesini yazın');
    if (y <= -100) throw new Error('İndirim %100 ve üstü olamaz');
    const idler = new Set(secilen().map(u => u._id));
    if (!idler.size) throw new Error('Seçime uyan ürün yok');
    if (!(await onay(idler.size + ' ürünün fiyatı %' + String(y).replace('.', ',') + ' değişecek. Devam edilsin mi?', 'Uygula'))) return false;
    const alanlar = hangi.value === 'ikisi' ? ['satisFiyat', 'alisFiyat'] : [hangi.value === 'satis' ? 'satisFiyat' : 'alisFiyat'];
    const n = await topluDegistir('urunler', u => { if (!idler.has(u._id)) return false; let d = false; for (const a of alanlar) { const v = yeniFiyat(+u[a] || 0, y, r); if (v !== (+u[a] || 0)) { u[a] = v; d = true; } } return d; });
    bildir(n + ' ürünün fiyatı güncellendi', 'iyi'); ciz();
  } }], { genis: true });
}

async function topluHatirlatma() {
  if (izleyiciMi()) { bildir('Salt okunur kullanıcısınız', 'hata'); return; }
  const dur = H.cariDurumlari(DB, bugun());
  const adaylar = DB.cariler.filter(c => !c.arsiv && (dur.get(c._id) || {}).gecikmis > 0).sort((a, b) => dur.get(b._id).gecikmis - dur.get(a._id).gecikmis);
  if (!adaylar.length) { bildir('Vadesi geçmiş alacak yok', 'iyi'); return; }
  const sonGonderim = (DB.ayar.otoHatirlatmaKayit || {}).cariler || {}, yeni_ = c => sonGonderim[c._id] && H.gunFarki(sonGonderim[c._id], bugun()) < (+otoAyar().aralik || 7);   // yakında hatırlatıldı
  const kutular = adaylar.map(c => ({ c, k: el('input', { type: 'checkbox', checked: !!c.eposta && !yeni_(c), disabled: !c.eposta }) }));
  const sablon = el('textarea', { rows: 6, 'data-enter-yok': '1' }, 'Sayın {AD},\n{TARIH} itibarıyla hesabınızda {BAKIYE} TL borç bakiyesi, bunun {GECIKMIS} TL\'si vadesi geçmiş tutardır.\nÖdemeniz için şimdiden teşekkür ederiz.\n\n' + (DB.ayar.firmaAdi || '') + (DB.ayar.tel ? '\n' + DB.ayar.tel : ''));
  const durum = el('p', { class: 'aciklama' });
  const liste = el('div', { class: 'tablo-kap aktar-onizle' }, el('table', { class: 'liste' }, el('thead', null, el('tr', null, el('th', null, ''), el('th', null, 'Cari'), el('th', null, 'E-posta'), el('th', { class: 'sag' }, 'Bakiye'), el('th', { class: 'sag' }, 'Vadesi geçmiş'), el('th', null, 'Son hatırlatma'))),
    el('tbody', null, kutular.map(({ c, k }) => el('tr', null, el('td', null, k), el('td', null, c.ad), el('td', null, c.eposta || el('span', { class: 'eksi' }, 'yok')),
      el('td', { class: 'sag' }, paraK(dur.get(c._id).bakiye)), el('td', { class: 'sag' }, paraK(dur.get(c._id).gecikmis)), el('td', { class: yeni_(c) ? 'eksi' : '' }, sonGonderim[c._id] ? tarihG(sonGonderim[c._id]) : '—'))))));
  await pencere('Toplu Vade Hatırlatması', el('div', { class: 'form' },
    el('p', { class: 'aciklama' }, 'Vadesi geçmiş alacağı olan cariler. E-posta adresi olanlara aşağıdaki metin kişiye göre doldurularak gider ({AD}, {TARIH}, {BAKIYE}, {GECIKMIS}).' + (adaylar.some(yeni_) ? ' Son ' + (+otoAyar().aralik || 7) + ' gün içinde hatırlatılanlar işaretsiz gelir.' : '')),
    liste, alan('Mesaj', sablon), durum),
  [{ ad: 'Vazgeç' }, { ad: '✉ Seçilenlere gönder', tur: 'ana', tik: async () => {
    const secili = kutular.filter(x => x.k.checked).map(x => x.c);
    if (!secili.length) throw new Error('En az bir cari seçin');
    if (!(await onay(secili.length + ' cariye hatırlatma e-postası gönderilecek. Devam edilsin mi?', 'Gönder'))) return false;
    let n = 0; const hatalar = [], gonderilen = {};
    for (const c of secili) {
      const d = dur.get(c._id);
      const metin = sablon.value.replace(/\{AD\}/g, c.ad).replace(/\{TARIH\}/g, tarihG(bugun())).replace(/\{BAKIYE\}/g, paraK(d.bakiye)).replace(/\{GECIKMIS\}/g, paraK(d.gecikmis));
      durum.textContent = 'Gönderiliyor: ' + c.ad + ' (' + (n + hatalar.length + 1) + ' / ' + secili.length + ')';
      try { await api('/api/epostaGonder', { firma: FIRMA, kime: c.eposta, konu: (DB.ayar.firmaAdi || '') + ' — vadesi geçmiş bakiye hatırlatması', govde: metin }); n++; gonderilen[c._id] = bugun(); kutular.find(x => x.c === c).k.checked = false; }
      catch (e) { hatalar.push(c.ad + ': ' + e.message); if (/ayari yapilmamis/i.test(e.message)) break; }
    }
    let kayitHata = '';
    if (n) { try { const kyt = DB.ayar.otoHatirlatmaKayit || {}; await ayarYaz({ otoHatirlatmaKayit: Object.assign({}, kyt, { cariler: Object.assign({}, kyt.cariler || {}, gonderilen) }) }); }
      catch (e) { try { const kyt = DB.ayar.otoHatirlatmaKayit || {}; await ayarYaz({ otoHatirlatmaKayit: Object.assign({}, kyt, { cariler: Object.assign({}, kyt.cariler || {}, gonderilen) }) }); } catch (e2) { kayitHata = e2.message; } } }
    if (kayitHata) hatalar.push('E-postalar GİTTİ ama gönderim tarihi kaydedilemedi (' + kayitHata + ') — bu carilere bugün yeniden göndermeyin');
    durum.textContent = n + ' e-posta gönderildi' + (hatalar.length ? ' · ' + hatalar.length + ' gönderilemedi: ' + hatalar[0] : '');
    bildir(durum.textContent, hatalar.length ? 'hata' : 'iyi');
    return hatalar.length ? false : undefined;
  } }], { genis: true });
}
(() => {
  const ekle = (ekran, f) => { const asil = EKRANLAR[ekran].ciz; EKRANLAR[ekran].ciz = function (k, ...p) { asil.call(this, k, ...p); if (!izleyiciMi()) baslikIslem(k, f()); }; };
  ekle('urunler', () => dugme('% Toplu fiyat', topluFiyatForm));
  if (!window.CEP) ekle('cariler', () => dugme('✉ Toplu hatırlatma', topluHatirlatma));
})();

EKRANLAR.hizlisatis = {
  menu: 'satislar',
  ciz(k) {
    if (izleyiciMi()) { k.append(el('p', { class: 'uyari-kutu' }, 'Salt okunur kullanıcı satış yapamaz.')); return; }
    const sepet = [];   // { urun, miktar, fiyat (KDV hariç TL) }
    const giris = el('input', { type: 'text', class: 'hs-giris', placeholder: 'Barkod okutun ya da ürün adı / kodu yazıp Enter', autocomplete: 'off', list: 'hsUrunler' });
    const liste = el('datalist', { id: 'hsUrunler' }, DB.urunler.filter(u => !u.arsiv).map(u => el('option', { value: u.ad }, [u.kod, u.barkod].filter(Boolean).join(' · '))));
    const govde = el('tbody'), toplamEl = el('div', { class: 'hs-toplam' });
    const kasalar = DB.hesaplar.filter(h => !h.arsiv && h.tur === 'kasa'), bankalar = DB.hesaplar.filter(h => !h.arsiv && (h.tur === 'banka' || h.tur === 'kart'));
    const odeme = secim([{ d: 'nakit', a: '💵 Nakit' }, { d: 'kart', a: '💳 Kart / havale' }, { d: 'veresiye', a: '📒 Veresiye (cariye)' }], 'nakit');
    const hesap = el('select');
    const hesapDoldur = () => { const l = odeme.value === 'kart' ? bankalar : kasalar; hesap.replaceChildren(...l.map(h => el('option', { value: h._id }, h.ad))); hesap.hidden = odeme.value === 'veresiye' || !l.length; };
    const cari = cariKutu('', 'musteri');
    const fiyatAl = u => H.listeFiyat(DB.ayar, u, bul('cariler', cariKutuId(cari))).fiyat;
    cari.querySelector('input').addEventListener('change', () => { for (const x of sepet) x.fiyat = fiyatAl(x.urun); yaz(); });   // carinin fiyat listesi
    const odenen = binlikBagla(el('input', { type: 'text', inputmode: 'decimal', class: 'sayi', placeholder: 'Alınan para' }));
    const paraUstu = el('b');
    const fis = el('input', { type: 'checkbox', checked: DB.ayar.hsFis !== false });
    const bul_ = q => { const k = kucuk(q.trim()); if (!k) return null; return DB.urunler.find(u => !u.arsiv && (String(u.barkod || '') === q.trim() || kucuk(u.kod) === k)) || DB.urunler.find(u => !u.arsiv && kucuk(u.ad) === k) || null; };
    const toplam = () => H.belgeTutarK({ satirlar: sepet.map(x => ({ miktar: x.miktar, fiyat: x.fiyat, kdv: +x.urun.kdv || 0 })) });
    const yaz = () => {
      govde.replaceChildren(...sepet.map((x, i) => {
        const m = miktarKutu(x.miktar);
        m.addEventListener('change', () => { const v = H.sayiCoz(m.value); if (v > 0) x.miktar = v; else sepet.splice(i, 1); yaz(); });
        const st = H.satirTutar({ miktar: x.miktar, fiyat: x.fiyat, kdv: +x.urun.kdv || 0 });
        return el('tr', null, el('td', null, x.urun.ad), el('td', null, m), el('td', { class: 'sag' }, para(x.fiyat * (1 + (+x.urun.kdv || 0) / 100))), el('td', { class: 'sag' }, paraK(st.toplam)),
          el('td', null, el('button', { type: 'button', class: 'ikon-d sil', title: 'Satırı sil', onclick: () => { sepet.splice(i, 1); yaz(); giris.focus(); } }, '×')));
      }));
      const t = toplam();
      toplamEl.replaceChildren(el('small', null, sepet.length + ' kalem · KDV ' + paraK(t.kdv)), el('b', null, paraK(t.toplam) + ' ₺'));
      const o = H.sayiCoz(odenen.value); paraUstu.textContent = o > 0 ? 'Para üstü: ' + paraK(Math.max(0, H.kurus(o) - t.toplam)) + ' ₺' : '';
    };
    giris.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return; e.preventDefault();
      let q = giris.value.trim(), adet = 1;
      const m = /^(\d+(?:[.,]\d+)?)\s*[*x×]\s*(.+)$/i.exec(q); if (m) { adet = H.sayiCoz(m[1]); q = m[2]; }   // "3*barkod" = 3 adet
      const u = bul_(q);
      if (!u) { bildir('Ürün bulunamadı: ' + q, 'hata'); giris.select(); return; }
      const v = sepet.find(x => x.urun._id === u._id);
      if (v) v.miktar = H.mik(v.miktar + adet); else sepet.push({ urun: u, miktar: adet, fiyat: fiyatAl(u) });
      if (!(+u.satisFiyat > 0)) bildir(u.ad + ' için satış fiyatı yok — Ürün / Hizmet kartından girin', 'hata');
      giris.value = ''; yaz();
    });
    odenen.addEventListener('input', yaz);
    odeme.addEventListener('change', () => { hesapDoldur(); });
    hesapDoldur();
    let mesgul = false, iz = null;
    const imza = () => JSON.stringify([sepet.map(x => [x.urun._id, x.miktar, x.fiyat]), cariKutuId(cari), odeme.value, hesap.value]);
    const bekleyen = el('div', { class: 'uyari-kutu hs-bekleyen', hidden: true });
    const bitir = (b, t, odemeTur) => {
      if (DB.ayar.hsFis !== fis.checked) ayarYaz({ hsFis: fis.checked }).catch(() => {});
      if (fis.checked) { const w = window.open('', '_blank', 'width=380,height=640'); if (w) { w.document.write(hsFisHtml(b, odemeTur, H.sayiCoz(odenen.value))); w.document.close(); } }
      bildir('Satış kaydedildi: ' + b.no + ' · ' + paraK(t) + ' ₺', 'iyi');
      iz = null; bekleyen.hidden = true; sepet.splice(0); odenen.value = ''; yaz(); giris.focus();
    };
    const tamamla = async () => {
      if (mesgul) return;            // F9 iki kez / düğmeye çift tıklama: ikinci satış oluşmasın
      mesgul = true; giris.disabled = true;
      try {
        if (iz && iz.belge) {        // belge kayıtlı, tahsilatı eksik: yalnız o tamamlanır (o anki tutar ve hesapla)
          await kayitYaz('hareketler', iz.hareket);
          bitir(iz.belge, iz.toplam, iz.odemeTur); return;
        }
        if (!sepet.length) throw new Error('Sepet boş');
        if (!iz || iz.imza !== imza()) iz = { b: yeniId(), h: yeniId(), imza: imza() };
        const t = toplam();
        const cariId = cariKutuId(cari);
        if (odeme.value === 'veresiye' && !cariId) throw new Error('Veresiye satışta müşteri (cari) seçin');
        if (odeme.value !== 'veresiye' && !hesap.value) throw new Error(odeme.value === 'kart' ? 'Banka hesabı yok — Kasa & Banka’dan ekleyin' : 'Kasa hesabı yok — Kasa & Banka’dan ekleyin');
        const tarih = bugun();
        const b = { _id: iz.b, tur: 'satis', altTur: 'fatura', cariId: cariId || '', tarih, vade: tarih, kategori: (DB.ayar.gelirKategorileri || [])[0] || 'Ürün Satışı', aciklama: 'Hızlı satış',
          no: H.sonrakiNo(DB.belgeler.filter(x => x._id !== iz.b && belgeTip(x) === 'satis'), 'S', tarih.slice(0, 4)), depoId: H.varsayilanDepo(DB), kdvDahil: false,
          satirlar: sepet.map(x => ({ urunId: x.urun._id, aciklama: x.urun.ad, miktar: x.miktar, birim: x.urun.birim || 'Adet', fiyat: x.fiyat, kdv: +x.urun.kdv || 0 })), toplam: t.toplam / 100 };
        const odemeTur = odeme.value, hareket = odemeTur === 'veresiye' ? null : { _id: iz.h, tur: 'tahsilat', tarih, hesapId: hesap.value, cariId: b.cariId, belgeId: b._id, tutar: t.toplam / 100, aciklama: 'Hızlı satış ' + b.no };
        await kayitYaz('belgeler', b);
        if (hareket) {
          Object.assign(iz, { belge: b, hareket, toplam: t.toplam, odemeTur });
          await kayitYaz('hareketler', hareket);
        }
        bitir(b, t.toplam, odemeTur);
      } catch (e) {
        bildir(e.message, 'hata');
        if (iz && iz.belge) { bekleyen.hidden = false; bekleyen.replaceChildren(el('b', null, 'Satış ' + iz.belge.no + ' kaydedildi, tahsilatı (' + paraK(iz.toplam) + ' ₺) yazılamadı. '), 'Yeni satışa geçmeden önce “Satışı tamamla”ya yeniden basın.'); }
      } finally { mesgul = false; giris.disabled = false; }
    };
    const tus = e => { if (e.key === 'F9' && location.hash.startsWith('#hizlisatis') && !document.querySelector('.perde')) { e.preventDefault(); tamamla(); } };
    document.addEventListener('keydown', tus);
    const temizle = () => { if (!location.hash.startsWith('#hizlisatis')) { document.removeEventListener('keydown', tus); window.removeEventListener('hashchange', temizle); } };
    window.addEventListener('hashchange', temizle);
    k.append(ekranBaslik('Hızlı Satış', dugme('← Satışlar', () => git('satislar')), dugme('Sepeti boşalt', () => { if (iz && iz.belge) { bildir('Önce yarım kalan satışın tahsilatını tamamlayın (Satışı tamamla)', 'hata'); return; } sepet.splice(0); yaz(); giris.focus(); })),
      el('div', { class: 'hs-izgara' },
        el('div', { class: 'bolum' }, el('div', { class: 'barkod-satir' }, giris, barkodDugmesi(giris, () => giris.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })))), liste, el('p', { class: 'aciklama' }, '📷 telefon kamerasıyla okutur · Enter ekler · "3*barkod" 3 adet ekler · aynı ürün tekrar okutulunca miktar artar · F9 satışı tamamlar'),
          el('div', { class: 'tablo-kap' }, el('table', { class: 'liste' }, el('thead', null, el('tr', null, ['Ürün', 'Miktar', 'Birim fiyat (KDV dahil)', 'Tutar', ''].map(x => el('th', null, x)))), govde))),
        el('div', { class: 'bolum form hs-odeme' }, bekleyen, toplamEl, alan('Ödeme', odeme), hesap, alan('Müşteri (isteğe bağlı; veresiyede şart)', cari),
          alan('Alınan para', odenen), paraUstu, el('label', { class: 'onay-kutu' }, fis, ' Fiş yazdır (80 mm)'),
          dugme('✔ Satışı tamamla (F9)', tamamla, 'ana hs-tamam'))));
    yaz(); setTimeout(() => giris.focus(), 0);
  }
};
function hsFisHtml(b, odeme, odenen) {
  const a = DB.ayar, t = H.belgeTutarK(b), x = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const st = b.satirlar.map(s => { const tt = H.satirTutar(s); return `<tr><td colspan="2">${x(s.aciklama)}</td></tr><tr><td>${x(String(s.miktar).replace('.', ','))} x ${para((+s.fiyat || 0) * (1 + (+s.kdv || 0) / 100))}</td><td class="s">${paraK(tt.toplam)}</td></tr>`; }).join('');
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Fiş ${x(b.no)}</title><style>@page{size:80mm auto;margin:3mm}body{font:12px/1.35 "Segoe UI",Arial,sans-serif;width:72mm;margin:0 auto}
h1{font-size:14px;text-align:center;margin:4px 0}p{text-align:center;margin:2px 0}table{width:100%;border-collapse:collapse}td{padding:1px 0}.s{text-align:right}.top td{border-top:1px dashed #000;font-weight:700;font-size:14px;padding-top:4px}</style></head><body>
<h1>${x(a.firmaAdi)}</h1><p>${x(a.adres)}</p><p>${x(a.tel)}</p><p>${tarihG(b.tarih)} ${new Date().toTimeString().slice(0, 5)} · ${x(b.no)}</p><hr>
<table>${st}<tr class="top"><td>TOPLAM</td><td class="s">${paraK(t.toplam)}</td></tr><tr><td>KDV</td><td class="s">${paraK(t.kdv)}</td></tr>
<tr><td>${odeme === 'kart' ? 'Kart / havale' : odeme === 'veresiye' ? 'Veresiye' : 'Nakit'}</td><td class="s">${odenen > 0 ? paraK(H.kurus(odenen)) : ''}</td></tr>
${odenen > 0 ? `<tr><td>Para üstü</td><td class="s">${paraK(Math.max(0, H.kurus(odenen) - t.toplam))}</td></tr>` : ''}</table>
<p style="margin-top:8px">Bilgi fişidir — mali değeri yoktur. Teşekkür ederiz.</p><script>window.onload=()=>setTimeout(()=>{print();setTimeout(()=>close(),300)},150)</script></body></html>`;
}
(() => {
  const asil = EKRANLAR.satislar.ciz;
  EKRANLAR.satislar.ciz = function (k, ...p) { asil.call(this, k, ...p); if (!izleyiciMi()) baslikIslem(k, dugme('⚡ Hızlı satış', () => git('hizlisatis'))); };
})();

function hizliEkleKur() {
  document.getElementById('hizliEkle')?.remove();
  if (izleyiciMi()) return;
  const liste = [['arti', 'Yeni satış', 'satislar', () => belgeForm(yeniBelge('satis'))], ['sepet', 'Yeni alış', 'alislar', () => belgeForm(yeniBelge('alis'))],
    ['gelirgider', 'Yeni gider', 'giderler', () => belgeForm(yeniBelge('gider'))], ['alacak', 'Tahsilat', 'kasa', () => hareketForm({ tur: 'tahsilat' })],
    ['borc', 'Ödeme', 'kasa', () => hareketForm({ tur: 'odeme' })], ['simsek', 'Hızlı satış', 'satislar', () => git('hizlisatis')],
    ['belge', 'Fiş oku', 'giderler', () => fisOku('gider')]].filter(x => ekranIzinli(x[2]));
  if (!liste.length) return;
  document.body.append(el('button', { id: 'hizliEkle', type: 'button', class: 'hizli-ekle', 'aria-label': 'Hızlı işlem', onclick: async () => {
    const sec = await pencere('Hızlı işlem', el('div', { class: 'hizli-sayfa' }, liste.map(([ik, ad, , f]) =>
      el('button', { type: 'button', class: 'hizli-sayfa-oge', onclick: ev => { ev.currentTarget.closest('.perde').kapat(f); } }, el('span', { class: 'kart-ikon' }, ikon(ik, 22)), el('span', null, ad)))), [], { sormadan: true, sinif: 'alt-sayfa' });
    if (typeof sec === 'function') setTimeout(sec, 60);
  } }, ikon('arti', 26)));
}
