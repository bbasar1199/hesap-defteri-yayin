'use strict';

const bordroParametre = yil => H.bordroYilParam(DB.ayar, yil);   // yil: bordro ayının / çıkış tarihinin yılı
const bordroIslenmis = (cariId, ay) => DB.belgeler.find(b => !b.iptal && b.bordro && b.cariId === cariId && b.bordro.ay === ay);
const ayDonemSonu = ay => H.gunEkle(H.ayEkle(ay, 1) + '-01', -1);

EKRANLAR.bordro = {
  menu: 'giderler',
  ciz(k, ayP) {
    const ay = el('input', { type: 'month', value: /^\d{4}-\d{2}$/.test(ayP || '') ? ayP : bugun().slice(0, 7) });
    const p = bordroParametre(ay.value.slice(0, 4)), eksik = p.eksik.length ? p.yil + ' için ' + p.eksik.join(', ') + ' henüz programda yok' : '';
    ay.addEventListener('change', () => git('bordro/' + ay.value));
    const personel = DB.cariler.filter(c => c.tur === 'personel' && !c.arsiv).sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
    const yazabilir = !izleyiciMi();
    const satirlar = personel.map(c => {
      const isl = bordroIslenmis(c._id, ay.value);
      const brut = sayiKutu(isl ? isl.bordro.brut / 100 : (c.brutMaas || ''), { 'aria-label': c.ad + ' brüt ücret', disabled: !!isl || !yazabilir });
      const gun = el('input', { type: 'number', min: 0, max: 30, class: 'sayi cok-kisa', value: isl ? (isl.bordro.gun == null ? 30 : isl.bordro.gun) : 30, 'aria-label': c.ad + ' prim günü', disabled: !!isl || !yazabilir });
      const neden = secim(Object.entries(H.SGK_EKSIK_NEDEN).map(([d, a]) => ({ d, a: d + ' — ' + a })), isl ? isl.bordro.eksikNeden || '' : '', 'Eksik gün nedeni');
      neden.disabled = !!isl || !yazabilir; neden.classList.add('kisa');
      return { c, isl, brut, gun, neden };
    });
    const hesapla = r => {
      if (r.isl) return r.isl.bordro;
      const b = H.sayiCoz(r.brut.value);
      return b > 0 ? H.bordro(b, +ay.value.slice(5, 7), H.oncekiMatrah(DB, r.c._id, ay.value), p, r.gun.value) : null;
    };
    const SUTUN = [['Brüt', 'brut'], ['SGK işçi', 'sgkIsci'], ['İşsizlik işçi', 'issizIsci'], ['Gelir vergisi', 'gv'], ['Damga v.', 'dv'], ['NET', 'net'],
      ['SGK işveren', 'sgkIsveren'], ['İşsizlik işveren', 'issizIsveren'], ['Maliyet', 'maliyet']];
    const govde = el('tbody'), alt = el('tfoot'), ozet = el('div', { class: 'kartlar kucuk' });
    const islenecek = () => satirlar.filter(r => !r.isl && hesapla(r));
    const isleDugme = yazabilir ? dugme('Bordroyu işle', () => isle(), 'ana') : null;
    const yenile = () => {
      const toplam = {}; let adet = 0;
      govde.replaceChildren(...(satirlar.length ? satirlar.map(r => {
        const h = hesapla(r); if (h) { adet++; for (const [, a] of SUTUN) toplam[a] = (toplam[a] || 0) + (a === 'brut' ? h.brut : h[a]); }
        return el('tr', null,
          el('td', { 'data-ad': 'Personel' }, el('a', { href: '#cari/' + r.c._id }, r.c.ad)),
          el('td', { class: 'sag', 'data-ad': 'Brüt' }, r.brut),
          el('td', { 'data-ad': 'Gün' }, r.gun, (h && h.eksikGun) || (r.isl && r.isl.bordro.eksikGun) ? r.neden : null),
          SUTUN.slice(1).map(([ad, a]) => el('td', { class: 'sag' + (a === 'net' ? ' kalin' : ''), 'data-ad': ad }, h ? paraK(h[a]) : '')),
          el('td', { 'data-ad': 'Durum' }, r.isl ? el('button', { type: 'button', class: 'rozet yesil', onclick: () => belgeForm(r.isl), title: 'Maaş belgesini aç' }, 'İşlendi · ' + r.isl.no)
            : h ? el('span', { class: 'rozet sari' }, 'İşlenmedi') : el('span', { class: 'rozet gri' }, 'Brüt girin')));
      }) : [el('tr', { class: 'bos' }, el('td', { colspan: SUTUN.length + 3 }, 'Personel yok. ', izleyiciMi() ? null : dugme('+ Personel ekle', personelEkle, 'ana')))]));
      alt.replaceChildren(adet ? el('tr', { class: 'bordro-toplam' }, el('td', { 'data-ad': 'Personel' }, 'Toplam (' + adet + ')'), el('td', { class: 'sag', 'data-ad': 'Brüt' }, paraK(toplam.brut || 0)), el('td', { 'data-ad': 'Gün' }), SUTUN.slice(1).map(([ad, a]) => el('td', { class: 'sag', 'data-ad': ad }, paraK(toplam[a] || 0))), el('td', { 'data-ad': 'Durum' })) : '');
      ozet.replaceChildren(
        ozetKart('Net ödenecek', paraK(toplam.net || 0), 'Personele (' + adet + ' kişi)', '', null, 'kisiler'),
        ozetKart('SGK + vergi', paraK((toplam.sgkIsci || 0) + (toplam.issizIsci || 0) + (toplam.sgkIsveren || 0) + (toplam.issizIsveren || 0) + (toplam.gv || 0) + (toplam.dv || 0)),
          'Ertesi ayın 26’sına kadar', '', null, 'banka'),
        ozetKart('İşverene maliyet', paraK(toplam.maliyet || 0), 'Brüt + işveren payları', '', null, 'grafik'));
      if (isleDugme) { const n = islenecek().length; isleDugme.disabled = !n || !!eksik; isleDugme.textContent = eksik ? 'Resmî rakamlar bekleniyor' : n ? 'Bordroyu işle (' + n + ')' : 'İşlenecek yok'; }
    };
    for (const r of satirlar) { r.brut.addEventListener('input', yenile); r.gun.addEventListener('input', yenile); }

    const isle = async () => {
      const l = islenecek(); if (!l.length || eksik) return;
      const nedensiz = l.filter(r => hesapla(r).eksikGun && !r.neden.value);
      if (nedensiz.length) { bildir('Eksik günü olan personelde eksik gün nedenini seçin: ' + nedensiz.map(r => r.c.ad).join(', '), 'hata'); return; }
      if (!(await onay(ayAdi(ay.value) + ' bordrosu ' + l.length + ' personel için işlensin mi? Her personele net maaş gideri ve ayın SGK / vergi tahakkuku yazılır.', 'İşle'))) return;
      const tarih = ayDonemSonu(ay.value), T = BELGE_TIP.gider, top = { sgk: 0, gv: 0, dv: 0 }, ids = [];
      try {
        for (const r of l) {
          const h = hesapla(r);
          const b = Object.assign(yeniBelge('gider'), { altTur: 'maas', cariId: r.c._id, kategori: 'Personel Maaş', tarih, vade: tarih,
            aciklama: ayAdi(ay.value) + ' bordrosu', satirlar: [{ aciklama: 'Net ücret — ' + ayAdi(ay.value), miktar: 1, birim: 'Adet', fiyat: h.net / 100, kdv: 0 }],
            bordro: Object.assign({ ay: ay.value, eksikNeden: h.eksikGun ? r.neden.value : '' }, h) });
          b.no = H.sonrakiNo(DB.belgeler.filter(x => belgeTip(x) === 'gider'), T.onek, tarih.slice(0, 4));
          await kayitYaz('belgeler', b); ids.push(r.c._id);
          top.sgk += h.sgkIsci + h.issizIsci + h.sgkIsveren + h.issizIsveren; top.gv += h.gv; top.dv += h.dv;
          if (H.kurus(r.c.brutMaas) !== h.brut) { const c = Object.assign({}, r.c, { brutMaas: h.brut / 100 }); await kayitYaz('cariler', c); }
        }
        const v = Object.assign(yeniBelge('gider'), { altTur: 'vergi', kategori: 'Vergi / SGK', tarih, vade: H.ayEkle(ay.value, 1) + '-26',
          aciklama: ayAdi(ay.value) + ' bordro tahakkuku (' + ids.length + ' kişi)', bordroTahakkuk: { ay: ay.value, personel: ids },
          satirlar: [['SGK primi + işsizlik (işçi + işveren)', top.sgk], ['Gelir vergisi (muhtasar)', top.gv], ['Damga vergisi', top.dv]]
            .filter(x => x[1] > 0).map(([a, t]) => ({ aciklama: a + ' — ' + ayAdi(ay.value), miktar: 1, birim: 'Adet', fiyat: t / 100, kdv: 0 })) });
        if (v.satirlar.length) { v.no = H.sonrakiNo(DB.belgeler.filter(x => belgeTip(x) === 'gider'), T.onek, tarih.slice(0, 4)); await kayitYaz('belgeler', v); }
        bildir(ayAdi(ay.value) + ' bordrosu işlendi: ' + ids.length + ' personel', 'iyi');
      } catch (e) { bildir(e.message, 'hata'); }
      ciz();
    };
    const csvKol = [{ ad: 'Personel', al: r => r.c.ad }, { ad: 'TCKN', al: r => r.c.vkn || '' }, { ad: 'Prim günü', al: r => (hesapla(r) || {}).gun }].concat(SUTUN.map(([ad, a]) => ({ ad, al: r => { const h = hesapla(r); return h ? (a === 'brut' ? h.brut : h[a]) : ''; }, tur: 'paraK' })),
      [{ ad: 'GV istisnası', al: r => (hesapla(r) || {}).gvIstisna || '', tur: 'paraK' }, { ad: 'DV istisnası', al: r => (hesapla(r) || {}).dvIstisna || '', tur: 'paraK' },
        { ad: 'Kümülatif GV matrahı', al: r => (hesapla(r) || {}).kumulatifMatrah || '', tur: 'paraK' }, { ad: 'Durum', al: r => r.isl ? 'İşlendi ' + r.isl.no : '' }]);
    k.append(ekranBaslik('Bordro',
      dugme('← Gelir & Gider', () => git('giderler')), dugme('Excel', () => csvIndir('bordro-' + ay.value, csvKol, satirlar.filter(hesapla))),
      dugme('📋 SGK listesi', () => sgkListePencere(ay.value)), dugme('🧮 Kıdem / İhbar', () => kidemPencere()),
      dugme('🖨 Yazdır', () => { const w = window.open('', '_blank'); if (!w) return bildir('Açılır pencere engellendi', 'hata'); w.document.write(bordroHtml(ay.value, satirlar.map(r => [r.c, hesapla(r)]).filter(x => x[1]), SUTUN, eksik)); w.document.close(); }),
      isleDugme),
      el('p', { class: 'aciklama' }, 'Brüt ücretten SGK, işsizlik, gelir vergisi (yıl içi kümülatif matrahla, asgari ücret istisnalı) ve damga vergisi hesaplanır. ' +
        p.yil + ' parametreleri — değiştirmek için ', el('a', { href: '#ayarlar/belge/bordro' }, 'Ayarlar → Belge & Fatura → Bordro'), '. Oranları her yıl başında muhasebecinizle teyit edin.'),
      el('div', { class: 'suzgec' }, alan('Dönem', ay), yazabilir ? dugme('+ Personel', () => cariForm({ tur: 'personel' })) : null),
      eksik ? el('p', { class: 'uyari-kutu' }, eksik + '. Aşağıdaki tutarlar GEÇİCİDİR, bordro işlenemez. Resmî rakamlar açıklanınca programı güncelleyin ya da ', el('a', { href: '#ayarlar/belge/bordro' }, 'Ayarlar → Belge & Fatura → Bordro'), ' bölümünde ' + p.yil + ' yılını seçip kendiniz girin.') : null, ozet,
      el('div', { class: 'tablo-kap' }, el('table', { class: 'liste bordro-tablo' },
        el('thead', null, el('tr', null, el('th', null, 'Personel'), el('th', { class: 'sag' }, 'Brüt'), el('th', null, 'Gün'), SUTUN.slice(1).map(([ad]) => el('th', { class: 'sag' }, ad)), el('th', null, 'Durum'))), govde, alt)),
      el('p', { class: 'aciklama' }, 'İşlenen bordro: her personele net ücret gideri (personel carisine borç; ödemeyle kapanır) + ayın SGK / vergi tahakkuku (vade ertesi ayın 26’sı). ' +
        'İşlenmiş satırı düzeltmek için "İşlendi" rozetinden maaş belgesini açıp silin, sonra yeniden işleyin. ' +
        'GÜN: ay içinde çalışılan (prim ödenen) gün; eksik günde brüt ücreti o aya düşen tutar olarak yazın — SGK tavanı ve asgari ücret istisnası gün oranında küçülür.'));
    yenile();
  }
};

async function sgkListePencere(ay) {
  const l = H.sgkListesi(DB, ay);
  const kol = [{ ad: 'TCKN', al: r => r.tckn }, { ad: 'Ad', al: r => r.ad }, { ad: 'Soyad', al: r => r.soyad }, { ad: 'Prim günü', al: r => r.gun },
    { ad: 'PEK (SGK matrahı)', al: r => r.pek, tur: 'paraK', toplam: true }, { ad: 'Eksik gün', al: r => r.eksikGun || '' },
    { ad: 'Eksik gün nedeni', al: r => r.eksikNeden ? r.eksikNeden + ' — ' + (H.SGK_EKSIK_NEDEN[r.eksikNeden] || '') : '' },
    { ad: 'İşe giriş', al: r => r.giris && r.giris.slice(0, 7) === ay ? tarihG(r.giris) : '' }, { ad: 'İşten çıkış', al: r => r.cikis && r.cikis.slice(0, 7) === ay ? tarihG(r.cikis) : '' }];
  const tcksiz = l.filter(r => r.tckn.length !== 11);
  await pencere('SGK prim ve hizmet listesi — ' + ayAdi(ay), el('div', { class: 'form' },
    el('p', { class: 'aciklama' }, 'İşlenmiş bordrodan, e-Bildirge (aylık prim ve hizmet belgesi / MUHSGK) için gereken bilgiler. Bildirimi muhasebeciniz ya da siz SGK e-Bildirge / GİB MUHSGK ekranından yaparsınız; bu liste girişi kolaylaştırır.'),
    tcksiz.length ? el('p', { class: 'uyari-kutu' }, 'TC kimlik numarası eksik / hatalı: ' + tcksiz.map(r => (r.ad + ' ' + r.soyad).trim()).join(', ') + ' — cari kartında "Vergi no / TC" alanına yazın.') : null,
    tablo({ kolonlar: kol, satirlar: l, bos: 'Bu ay işlenmiş bordro yok — önce "Bordroyu işle".' })),
    [{ ad: 'Excel', tik: () => { csvIndir('sgk-listesi-' + ay, kol, l); return false; } }, { ad: 'Kapat', tur: 'ana' }], { genis: true });
}

async function kidemPencere(c0) {
  const personel = DB.cariler.filter(c => c.tur === 'personel').sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
  if (!personel.length) { if (!izleyiciMi()) personelEkle(); else bildir('Kayıtlı personel yok', 'hata'); return; }
  const param = () => bordroParametre((cikis.value || bugun()).slice(0, 4));
  const kisi = secim(personel.map(c => ({ d: c._id, a: c.ad })), (c0 || personel[0])._id);
  const giris = el('input', { type: 'date' }), cikis = el('input', { type: 'date', value: bugun() });
  const brut = sayiKutu(''), ihbar = el('input', { type: 'checkbox' }), kidemHak = el('input', { type: 'checkbox', checked: true });
  const sonuc = el('div'), tavanP = el('p', { class: 'aciklama' });
  const kisiYukle = () => { const c = bul('cariler', kisi.value) || {}; giris.value = c.iseGiris || ''; brut.value = c.brutMaas ? para(c.brutMaas) : ''; if (c.istenCikis) cikis.value = c.istenCikis; hesapla(); };
  let h = null;
  let engel = '';
  const hesapla = () => {
    h = null; const p = param(), t = cikis.value || bugun();
    engel = [H.kidemTavanEksik(t, p.kidemTavan) && kidemHak.checked ? 'bu döneme ait kıdem tavanı' : '', ihbar.checked && p.eksik.length ? p.yil + ' ' + p.eksik.join(', ') : ''].filter(Boolean).join(' ve ');
    tavanP.textContent = 'Kıdem tavanı (' + (cikis.value ? tarihG(cikis.value) : '—') + '): ' + paraK(H.kurus(H.kidemTavan(cikis.value || bugun(), p.kidemTavan))) + ' ₺ — Ocak ve Temmuz’da değişir; Ayarlar → Belge & Fatura → Bordro’dan güncellenir.';
    if (!giris.value || !cikis.value || giris.value > cikis.value || !(H.sayiCoz(brut.value) > 0)) { sonuc.replaceChildren(el('p', { class: 'aciklama' }, 'İşe giriş, çıkış tarihi ve giydirilmiş brüt ücreti girin.')); return; }
    const ayS = cikis.value.slice(0, 7), isl = bordroIslenmis(kisi.value, ayS);
    h = H.kidemIhbar({ giris: giris.value, cikis: cikis.value, giydirilmisBrut: H.sayiCoz(brut.value), ihbar: ihbar.checked, kidemHak: kidemHak.checked,
      oncekiMatrahK: H.oncekiMatrah(DB, kisi.value, ayS) + (isl ? isl.bordro.gvMatrah || 0 : 0) }, p);
    const satir = (a, v, s) => el('tr', s ? { class: s } : null, el('td', null, a), el('td', { class: 'sag' }, v));
    sonuc.replaceChildren(
      engel ? el('p', { class: 'uyari-kutu' }, 'Programda ' + engel + ' henüz yok; tutarlar GEÇİCİDİR ve işlenemez. Resmî rakamı Ayarlar → Belge & Fatura → Bordro’da girin ya da programı güncelleyin.') : null,
      el('p', null, 'Çalışma süresi: ', el('b', null, h.sure.yil + ' yıl ' + h.sure.ay + ' ay ' + h.sure.gun + ' gün'), ' (' + h.gun + ' gün)'),
      h.tavanAsildi ? el('p', { class: 'uyari-kutu' }, 'Giydirilmiş ücret kıdem tavanını aşıyor: kıdem ' + paraK(h.tavan) + ' ₺ tavanla hesaplandı.') : null,
      !h.kidemHak ? el('p', { class: 'aciklama' }, kidemHak.checked ? 'Bir yıldan az çalıştığı için kıdem tazminatı yok.' : 'Kıdem tazminatı hakkı yok olarak işaretlendi (istifa, haklı nedenle fesih…).') : null,
      el('table', { class: 'liste kidem-tablo' }, el('tbody', null,
        h.kidemHak ? [satir('Kıdem tazminatı (brüt)', paraK(h.kidemBrut)), satir('— damga vergisi', '−' + paraK(h.kidemDv)), satir('Kıdem tazminatı (net)', paraK(h.kidemNet), 'kalin')] : [],
        ihbar.checked ? [satir('İhbar tazminatı (' + h.ihbarGun / 7 + ' hafta, brüt)', paraK(h.ihbarBrut)), satir('— gelir vergisi', '−' + paraK(h.ihbarGv)), satir('— damga vergisi', '−' + paraK(h.ihbarDv)), satir('İhbar tazminatı (net)', paraK(h.ihbarNet), 'kalin')] : [],
        satir('Personele ödenecek (net)', paraK(h.toplamNet) + ' ₺', 'genel'), satir('Vergi dairesine (GV + DV)', paraK(h.devlet)))));
  };
  for (const x of [giris, cikis, brut, ihbar, kidemHak]) { x.addEventListener('input', hesapla); x.addEventListener('change', hesapla); }
  kisi.addEventListener('change', kisiYukle);
  kisiYukle();
  const isle = async () => {
    if (!h || !h.toplamBrut) throw new Error('Ödenecek tazminat yok');
    if (engel) throw new Error('Programda ' + engel + ' henüz yok — önce Ayarlar → Belge & Fatura → Bordro’da girin');
    const c = Object.assign({}, bul('cariler', kisi.value)), T = BELGE_TIP.gider, tarih = cikis.value;
    if (!(await onay(c.ad + ' için ' + paraK(h.toplamNet) + ' ₺ net tazminat gideri ve ' + paraK(h.devlet) + ' ₺ vergi tahakkuku yazılsın mı?', 'İşle'))) return false;
    const satirlar = [h.kidemBrut ? ['Kıdem tazminatı (net)', h.kidemNet] : null, h.ihbarBrut ? ['İhbar tazminatı (net)', h.ihbarNet] : null].filter(Boolean)
      .map(([a, t]) => ({ aciklama: a, miktar: 1, birim: 'Adet', fiyat: t / 100, kdv: 0 }));
    const b = Object.assign(yeniBelge('gider'), { altTur: 'maas', cariId: c._id, kategori: 'Kıdem / İhbar Tazminatı', tarih, vade: tarih, aciklama: 'İşten çıkış ' + tarihG(tarih), satirlar, tazminat: h });
    b.no = H.sonrakiNo(DB.belgeler.filter(x => belgeTip(x) === 'gider'), T.onek, tarih.slice(0, 4));
    await kayitYaz('belgeler', b);
    if (h.devlet) {
      const v = Object.assign(yeniBelge('gider'), { altTur: 'vergi', kategori: 'Vergi / SGK', tarih, vade: H.ayEkle(tarih.slice(0, 7), 1) + '-26', aciklama: c.ad + ' tazminat vergileri',
        satirlar: [['Gelir vergisi (ihbar tazminatı)', h.ihbarGv], ['Damga vergisi (tazminat)', h.kidemDv + h.ihbarDv]].filter(x => x[1] > 0)
          .map(([a, t]) => ({ aciklama: a, miktar: 1, birim: 'Adet', fiyat: t / 100, kdv: 0 })) });
      v.no = H.sonrakiNo(DB.belgeler.filter(x => belgeTip(x) === 'gider'), T.onek, tarih.slice(0, 4));
      await kayitYaz('belgeler', v);
    }
    await kayitYaz('cariler', Object.assign(c, { iseGiris: giris.value, istenCikis: tarih }));
    bildir('Tazminat işlendi: ' + b.no, 'iyi'); ciz();
  };
  const yazdir = () => {
    if (!h) return bildir('Önce bilgileri girin', 'hata');
    const w = window.open('', '_blank'); if (!w) return bildir('Açılır pencere engellendi', 'hata');
    const c = bul('cariler', kisi.value) || {}, k = s => xmlK(String(s == null ? '' : s)), sat = (a, v) => '<tr><td>' + a + '</td><td class="s">' + v + '</td></tr>';
    w.document.write('<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Tazminat hesabı</title><style>body{font:12px/1.5 "Segoe UI",Arial,sans-serif;margin:28px}h1{font-size:17px;color:' + faturaRenk() + '}table{border-collapse:collapse;width:440px}td{border-bottom:1px solid #ddd;padding:5px}.s{text-align:right}</style></head><body>' +
      '<h1>' + k(DB.ayar.firmaAdi || '') + ' — Kıdem / İhbar Tazminatı Hesabı</h1><p><b>' + k(c.ad) + '</b> · TCKN ' + k(c.vkn || '') + '<br>İşe giriş ' + tarihG(giris.value) + ' · çıkış ' + tarihG(cikis.value) +
      ' · ' + h.sure.yil + ' yıl ' + h.sure.ay + ' ay ' + h.sure.gun + ' gün<br>Giydirilmiş brüt ücret ' + paraK(H.kurus(H.sayiCoz(brut.value))) + ' ₺' + (h.tavanAsildi ? ' (kıdemde tavan ' + paraK(h.tavan) + ' ₺)' : '') + '</p><table>' +
      (h.kidemHak ? sat('Kıdem tazminatı brüt', paraK(h.kidemBrut)) + sat('Damga vergisi', '−' + paraK(h.kidemDv)) + sat('<b>Kıdem net</b>', '<b>' + paraK(h.kidemNet) + '</b>') : '') +
      (h.ihbarBrut ? sat('İhbar tazminatı brüt (' + h.ihbarGun / 7 + ' hafta)', paraK(h.ihbarBrut)) + sat('Gelir vergisi', '−' + paraK(h.ihbarGv)) + sat('Damga vergisi', '−' + paraK(h.ihbarDv)) + sat('<b>İhbar net</b>', '<b>' + paraK(h.ihbarNet) + '</b>') : '') +
      sat('<b>Ödenecek toplam</b>', '<b>' + paraK(h.toplamNet) + ' ₺</b>') + '</table>' + (engel ? '<p><b>GEÇİCİ HESAP:</b> ' + k(engel) + ' henüz girilmedi.</p>' : '') + '<p><small>Kıdem tazminatı gelir vergisinden istisnadır (GVK 25/7); yalnız damga vergisi kesilir. İhbar tazminatı ücret sayılır, gelir ve damga vergisine tabidir. ' +
      'Program hesabıdır; ibraname ve resmî bildirimler için muhasebecinize danışın.</small></p><script>window.onload=()=>setTimeout(()=>print(),200)</script></body></html>');
    w.document.close();
  };
  await pencere('Kıdem / İhbar Tazminatı', el('div', { class: 'form' },
    el('div', { class: 'satir3' }, alan('Personel', kisi), alan('İşe giriş', giris), alan('İşten çıkış', cikis)),
    el('div', { class: 'satir2' }, alan('Giydirilmiş brüt aylık ücret (₺)', brut, 'Brüt + düzenli yemek / yol / prim'), el('div', null,
      el('label', { class: 'onay-kutu' }, kidemHak, ' Kıdem hakkı var (işveren feshi, emeklilik, askerlik, evlilik…)'),
      el('label', { class: 'onay-kutu' }, ihbar, ' İhbar süresi verilmedi — ihbar tazminatı ödenecek'))),
    tavanP,
    sonuc), [{ ad: '🖨 Yazdır', tik: () => { yazdir(); return false; } }, { ad: 'Kapat' }].concat(izleyiciMi() ? [] : [{ ad: 'Gider olarak işle', tur: 'ana', tik: isle }]), { genis: true });
}

function bordroHtml(ay, liste, SUTUN, eksik) {
  const a = DB.ayar, k = s => xmlK(String(s == null ? '' : s));
  const top = {}; for (const [, h] of liste) for (const [, x] of SUTUN) top[x] = (top[x] || 0) + (x === 'brut' ? h.brut : h[x]);
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Bordro ${k(ay)}</title><style>body{font:11px/1.4 "Segoe UI",Arial,sans-serif;margin:20px;color:#111}
h1{font-size:17px;margin:0;color:${faturaRenk()}}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border:1px solid #ccc;padding:4px 6px}th{background:#eef4f1;text-align:left}
.s{text-align:right;white-space:nowrap}tfoot td{font-weight:700;background:#f6f6f6}.imza{display:flex;justify-content:space-around;margin-top:40px}@page{size:landscape}</style></head><body>
<h1>${k(a.firmaAdi || '')} — ÜCRET BORDROSU</h1><div>Dönem: <b>${k(ayAdi(ay))}</b> · VKN ${k(a.vkn || '')}</div>${eksik ? '<p><b>GEÇİCİ:</b> ' + k(eksik) + '.</p>' : ''}
<table><thead><tr><th>Personel</th><th>TCKN</th>${SUTUN.map(([ad]) => `<th class="s">${k(ad)}</th>`).join('')}</tr></thead><tbody>
${liste.map(([c, h]) => `<tr><td>${k(c.ad)}</td><td>${k(c.vkn || '')}</td>${SUTUN.map(([, x]) => `<td class="s">${paraK(x === 'brut' ? h.brut : h[x])}</td>`).join('')}</tr>`).join('')}
</tbody><tfoot><tr><td colspan="2">Toplam (${liste.length})</td>${SUTUN.map(([, x]) => `<td class="s">${paraK(top[x] || 0)}</td>`).join('')}</tr></tfoot></table>
<p>Gelir ve damga vergisinde asgari ücret istisnası uygulanmıştır. Program hesabıdır; resmî bildirim (MUHSGK) muhasebeci tarafından yapılır.</p>
<div class="imza"><div>Düzenleyen<br><br>…………………</div><div>Onaylayan<br><br>…………………</div></div><script>window.onload=()=>setTimeout(()=>print(),200)</script></body></html>`;
}

let bordroAyarYil = 0;
function bordroAyarBolumu() {
  const buYil = +bugun().slice(0, 4), yillar = [...new Set([...Object.keys(H.BORDRO_YILLAR).map(Number), buYil])].sort();
  const yil = yillar.includes(bordroAyarYil) ? bordroAyarYil : buYil, p = bordroParametre(yil), bekleyen = p.eksik.length > 0;
  const yilSec = secim(yillar.map(y => ({ d: String(y), a: String(y) })), String(yil)); let kap;
  yilSec.addEventListener('change', () => { bordroAyarYil = +yilSec.value; kap.replaceWith(bordroAyarBolumu()); });
  const kutu = (v, ozel) => el('input', Object.assign({ type: 'text', inputmode: 'decimal', class: 'sayi', value: typeof v === 'number' ? String(v).replace('.', ',') : String(v) }, ozel || {}));
  const tl = v => binlikBagla(kutu(v === '' || v == null ? '' : para(v)));   // TL tutarı: binlik ayraçlı (yüzde / yıl / gün kutuları düz kalır)
  const A = { asgariBrut: tl(p.asgariBrut), sgkIsci: kutu(p.sgkIsci), issizIsci: kutu(p.issizIsci), sgkIsveren: kutu(p.sgkIsveren),
    tesvikPuan: kutu(p.tesvikPuan), issizIsveren: kutu(p.issizIsveren), tavan: tl(p.tavan), damgaBinde: kutu(p.damgaBinde) };
  const kt = ['-01-01', '-07-01'].map(g => { const b = yil + g, k = p.kidemTavan.filter(x => x[0] === b).pop(); return [b, k ? k[1] : '']; });
  const kTarih = kt.map(x => el('input', { type: 'date', value: x[0] })), kTutar = kt.map(x => tl(x[1]));
  const dilimUst = p.dilim.slice(0, 4).map(d => tl(bekleyen ? '' : d[0])), dilimOran = p.dilim.map(d => kutu(d[1]));
  const kaydet = async deger => {
    try {
      const Y = Object.assign({}, DB.ayar.bordroYillar), eskiBu = DB.ayar.bordro && (+DB.ayar.bordro.yil || 2026) === yil ? { bordro: undefined } : {};
      if (deger === null) { delete Y[yil]; await ayarYaz(Object.assign({ bordroYillar: Y }, eskiBu)); bildir(yil + ' varsayılanlarına dönüldü', 'iyi'); ciz(); return; }
      const yeni = deger || Object.assign(Object.fromEntries(Object.entries(A).map(([a, e]) => [a, H.sayiCoz(e.value)])),
        { yil, dilim: dilimOran.map((e, i) => [i < 4 ? H.sayiCoz(dilimUst[i].value) : 0, H.sayiCoz(e.value)]),
          kidemTavan: [0, 1].filter(i => kTarih[i].value && H.sayiCoz(kTutar[i].value) > 0).map(i => [kTarih[i].value, H.sayiCoz(kTutar[i].value)]) });
      if (!deger && (yeni.asgariBrut <= 0 || yeni.tavan < yeni.asgariBrut)) throw new Error('Asgari ücret ve SGK tavanını kontrol edin');
      if (!deger) for (let i = 1; i < 4; i++) if (!(yeni.dilim[i - 1][0] > 0) || yeni.dilim[i][0] <= yeni.dilim[i - 1][0]) throw new Error(yil + ' gelir vergisi dilim sınırlarını girin (dördü de dolu ve artan olmalı)');
      Y[yil] = yeni; await ayarYaz(Object.assign({ bordroYillar: Y }, eskiBu)); bildir(yil + ' bordro parametreleri kaydedildi', 'iyi'); ciz();
    } catch (e) { bildir(e.message, 'hata'); }
  };
  return kap = el('div', { class: 'bolum form' }, el('div', { class: 'bolum-ust' }, el('h2', null, 'Bordro parametreleri'),
    el('div', { class: 'dugmeler' }, yoneticiMi() ? dugme(yil + ' varsayılanları', () => kaydet(null)) : null, yoneticiMi() ? dugme('Kaydet', () => kaydet(), 'ana') : null)),
    el('p', { class: 'aciklama' }, 'Her yılın bordrosu o yılın rakamlarıyla hesaplanır. Yıl başında asgari ücret, SGK tavanı ve gelir vergisi dilimleri değişir — muhasebecinizle teyit edin. ' +
      'Teşvik puanı: işveren SGK payından düşülen indirim (ör. 5 puan; sektörünüze uygulanan oranı muhasebecinize sorun).'),
    bekleyen ? el('p', { class: 'uyari-kutu' }, yil + ' için ' + p.eksik.join(', ') + ' programa henüz girilmedi. Resmî Gazete’de yayımlanınca buraya yazıp kaydedin ya da programı güncelleyin; o zamana kadar ' + yil + ' bordrosu işlenmez.') : null,
    el('div', { class: 'satir3' }, alan('Yıl', yilSec), alan('Brüt asgari ücret (₺)', A.asgariBrut), alan('SGK tavanı (₺)', A.tavan)),
    el('div', { class: 'satir3' }, alan('SGK işçi %', A.sgkIsci), alan('İşsizlik işçi %', A.issizIsci), alan('Damga vergisi (binde)', A.damgaBinde)),
    el('div', { class: 'satir3' }, alan('SGK işveren %', A.sgkIsveren), alan('Teşvik (puan)', A.tesvikPuan), alan('İşsizlik işveren %', A.issizIsveren)),
    el('fieldset', null, el('legend', null, 'Kıdem tazminatı tavanı (Ocak ve Temmuz’da değişir)'), [0, 1].map(i => el('div', { class: 'satir2' }, alan('Geçerlilik başlangıcı', kTarih[i]), alan('Tavan (₺)', kTutar[i])))),
    el('fieldset', null, el('legend', null, 'Ücret gelir vergisi tarifesi (yıllık kümülatif)'),
      el('div', { class: 'bordro-dilim' }, dilimOran.map((o, i) => el('div', { class: 'satir2' },
        i < 4 ? alan((i ? dilimUst[i - 1].value + ' ₺ üstü — ' : '') + 'üst sınır (₺)', dilimUst[i]) : alan('Son dilim (sınırsız)', el('span', { class: 'aciklama' }, dilimUst[3].value + ' ₺ üstü')),
        alan('Oran %', o))))));
}

const personelEkle = () => cariForm({ tur: 'personel', _donus: () => ciz() });
