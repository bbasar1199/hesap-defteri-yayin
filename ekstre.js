'use strict';

async function ekstreAktar(hesapId) {
  const hesaplar = DB.hesaplar.filter(a => !a.arsiv && H.nakitHesapMi(a));
  if (!hesaplar.length) { if (await hesapGerek()) return ekstreAktar(hesapId); return; }
  const hesap = secim(hesaplar.map(a => ({ d: a._id, a: a.ad })), hesapId || (hesaplar.find(a => a.tur === 'banka') || hesaplar[0])._id);
  const metin = el('textarea', { rows: 6, placeholder: 'İnternet bankacılığındaki hesap hareketlerini ya da ekstrenin Excel dosyasındaki satırları (başlık satırıyla birlikte) kopyalayıp buraya yapıştırın.' });
  const dosya = el('input', { type: 'file', accept: '.csv,.txt,.tsv' });
  dosya.addEventListener('change', async () => {
    const f = dosya.files[0]; if (!f) return;
    const b = new Uint8Array(await f.arrayBuffer());
    let t = new TextDecoder('utf-8').decode(b);
    if (t.includes('�')) t = new TextDecoder('windows-1254').decode(b);   // Türkçe Windows kodlamasıyla kaydedilmiş CSV
    metin.value = t; coz();
  });
  const sonuc = el('div');
  const durum = el('p', { class: 'aciklama', role: 'status' });
  let satirlar = [], cozulen = null;   // cozulen: önizlemenin ait olduğu metin + hesap (metin değiştiyse eski önizleme AKTARILMAZ)
  const katListe = 'ek' + yeniId();
  const coz = () => {
    satirlar = H.ekstreCoz(metin.value); cozulen = hesap.value + '|' + metin.value; sonuc._govde = null;
    if (!satirlar.length) { sonuc.replaceChildren(metin.value.trim() ? el('p', { class: 'hata-kutu kucuk' }, 'Satır okunamadı. Tarih ve tutar sütunları olan satırları başlıkla birlikte yapıştırın.') : ''); return; }
    const oneri = H.ekstreOner(DB, hesap.value, satirlar);
    const govde = el('tbody');
    const cariListe = el('datalist', { id: 'ekc' + yeniId() }, DB.cariler.filter(c => !c.arsiv).map(c => el('option', { value: c.ad })));
    satirlar.forEach((s0, i) => {
      const o = oneri[i];
      const s = o.kalanTutar ? Object.assign({}, s0, { tutar: o.kalanTutar }) : s0;   // yarım kalmış aktarmanın yalnız eksik kısmı
      const islem = secim([{ d: 'atla', a: 'Atla' }].concat(s.tutar > 0 ? [{ d: 'tahsilat', a: 'Tahsilat' }, { d: 'gelir', a: 'Diğer gelir' }] : [{ d: 'odeme', a: 'Ödeme' }, { d: 'gider', a: 'Gider' }]), o.islem);
      const cari = cariKutu(o.cariId, '', cariListe);
      const kategori = el('input', { type: 'text', list: katListe, value: o.kategori || '', placeholder: 'Kategori' });
      const bagla = o.belgeId ? el('label', { class: 'onay-kutu ekstre-bagla' }, el('input', { type: 'checkbox', checked: true }), ' ' + o.belgeNo + ' faturasına bağla') : null;
      let dagitim = o.dagit ? { parca: o.dagit, kesinti: 0 } : null;
      const dagitYazi = el('small', { class: 'ekstre-dagitim' });
      const dagitDugme = el('button', { type: 'button', class: 'dugme kucuk hayalet', onclick: async () => {
        const cid = cariKutuId(cari); if (!cid) { bildir('Önce cariyi seçin', 'hata'); return; }
        const r = await ekstreDagit(cid, s, dagitim); if (r === undefined) return;
        dagitim = r; if (r && bagla) bagla.querySelector('input').checked = false; goster();
      } }, 'Faturalara dağıt…');
      const dagitKutu = el('div', { class: 'ekstre-dagit' }, dagitYazi, dagitDugme);
      cari.querySelector('input').addEventListener('change', () => { if (dagitim) { dagitim = null; goster(); } });
      const goster = () => {
        const cariye = ['tahsilat', 'odeme'].includes(islem.value) && (islem.value === 'tahsilat') === (s.tutar > 0);
        dagitKutu.hidden = !cariye;
        dagitYazi.textContent = dagitim ? '✓ ' + dagitim.parca.length + ' faturaya: ' + dagitim.parca.map(x => x.no).join(', ') + (dagitim.kesinti ? ' · kesinti ' + paraK(dagitim.kesinti) + ' ₺ banka masrafına' : '') : '';
        if (bagla) bagla.hidden = !!dagitim || !['tahsilat', 'odeme'].includes(islem.value);
        cari.hidden = !['tahsilat', 'odeme'].includes(islem.value);
        kategori.hidden = !['gider', 'gelir'].includes(islem.value);
        tr.classList.toggle('soluk', islem.value === 'atla' && !o.supheli);   // kontrol edilecek satır soluklaştırılmaz
      };
      const tr = el('tr', { class: o.supheli ? 'ekstre-supheli' : '' }, el('td', null, tarihG(s.tarih)), el('td', { class: 'uzun' }, s.aciklama, el('br'), o.supheli ? el('span', { class: 'rozet sari' }, 'Kontrol et') : null, el('small', { class: 'aciklama' }, ' ' + o.neden)),
        el('td', { class: 'sag ' + (s.tutar < 0 ? 'eksi' : '') }, paraK(s.tutar)), el('td', null, islem), el('td', null, cari, kategori, bagla, dagitKutu));
      tr._oku = () => ({ s, o, tr, dagitim, belgeId: bagla && bagla.querySelector('input').checked ? o.belgeId : '', islem: islem.value, cariId: cariKutuId(cari), cariMetin: cariKutuMetin(cari), kategori: kategori.value.trim() });
      islem.addEventListener('change', goster); goster();
      govde.append(tr);
    });
    const giris = satirlar.filter(s => s.tutar > 0).reduce((t, s) => t + s.tutar, 0), cikis = satirlar.filter(s => s.tutar < 0).reduce((t, s) => t - s.tutar, 0);
    sonuc.replaceChildren(cariListe, el('p', null, el('b', null, satirlar.length + ' satır'), ' · giriş ' + paraK(giris) + ' · çıkış ' + paraK(cikis) + ' · ',
      el('b', null, oneri.filter(o => o.islem === 'atla').length + ' tanesi zaten kayıtlı'),
      oneri.some(o => o.belgeId) ? ' · ' : '', oneri.some(o => o.belgeId) ? el('b', { class: 'eslesen' }, oneri.filter(o => o.belgeId).length + ' tanesi açık faturayla eşleşti') : '',
      oneri.some(o => o.dagit) ? el('b', { class: 'eslesen' }, ' · ' + oneri.filter(o => o.dagit).length + ' tanesi birkaç faturanın toplamı') : ''),
    oneri.some(o => o.supheli) ? el('p', { class: 'uyari-kutu kucuk' }, '⚠ ' + oneri.filter(o => o.supheli).length + ' satır, programdaki aynı tutarlı bir kayda benzediği için atlanacak. İşaretli satırlara bakın; ayrı bir işlemse “İşlem” kutusundan değiştirin.') : '',
    satirlar.okunamayan ? el('p', { class: 'uyari-kutu kucuk' }, '⚠ ' + satirlar.okunamayan.length + ' satır okunamadı ve aktarılmayacak (satır ' + satirlar.okunamayan.slice(0, 12).join(', ') + (satirlar.okunamayan.length > 12 ? '…' : '') + ').') : '',
    el('datalist', { id: katListe }, (DB.ayar.giderKategorileri || []).concat(DB.ayar.gelirKategorileri || []).map(x => el('option', { value: x }))),
    el('div', { class: 'tablo-kap' }, el('table', { class: 'liste ekstre' }, el('thead', null, el('tr', null, ['Tarih', 'Açıklama', 'Tutar', 'İşlem', 'Cari / kategori'].map(x => el('th', null, x)))), govde)));
    sonuc._govde = govde;
  };
  metin.addEventListener('input', () => { clearTimeout(metin._z); metin._z = setTimeout(coz, 300); });
  hesap.addEventListener('change', coz);
  await pencere('Banka Ekstresi Aktar', el('div', { class: 'form' },
    el('div', { class: 'satir2' }, alan('Hesap', hesap), alan('ya da CSV dosyası', dosya)), alan('Ekstre satırları', metin), sonuc, durum),
  [{ ad: 'Vazgeç' }, { ad: 'Aktar', tur: 'ana', tik: async () => {
    if (cozulen !== hesap.value + '|' + metin.value) { coz(); throw new Error('Metin değişti — yenilenen önizlemeyi kontrol edip tekrar Aktar’a basın'); }
    if (!sonuc._govde) throw new Error(metin.value.trim() ? 'Aktarılacak satır okunamadı' : 'Önce ekstreyi yapıştırın');
    const isler = [...sonuc._govde.children].map(tr => tr._oku()).filter(x => x.islem !== 'atla');
    for (const x of isler) if (['tahsilat', 'odeme'].includes(x.islem) && x.cariMetin && !x.cariId) throw new Error('"' + x.cariMetin + '" kayıtlı cari değil — listeden seçin ya da boş bırakın');
    let n = 0;
    for (const x of isler) {
      const iz = x.tr._iz = x.tr._iz || { b: yeniId(), h: yeniId(), g: x.o.grup || yeniId(), p: {} };
      if (iz.bitti) continue;
      durum.textContent = 'Aktarılıyor: ' + (n + 1) + ' / ' + isler.length + ' satır…';
      const t = Math.abs(x.s.tutar) / 100, ortak = { tarih: x.s.tarih, hesapId: hesap.value, tutar: t, aciklama: x.s.aciklama, ekstreAnahtar: x.o.anahtar };
      if (x.o.grup) ortak.ekstreGrup = x.o.grup;   // yarım kalmış grubun eksiği aynı gruba yazılır (grup o zaman tamamlanmış sayılır)
      if ((x.islem === 'tahsilat' || x.islem === 'odeme') && x.dagitim) await ekstreDagitYaz(x, hesap.value, iz);
      else if (x.islem === 'tahsilat' || x.islem === 'odeme') await kayitYaz('hareketler', Object.assign({ _id: iz.h, tur: x.islem, cariId: x.cariId }, x.belgeId && bul('belgeler', x.belgeId)?.cariId === x.cariId ? { belgeId: x.belgeId } : {}, ortak));
      else {
        const gider = x.islem === 'gider';
        const tip = gider ? 'gider' : 'gelir';
        const b = await kayitYaz('belgeler', { _id: iz.b, tur: gider ? 'gider' : 'satis', altTur: gider ? (x.kategori === 'Banka Masrafı' ? 'banka' : 'fis') : 'gelir',
          no: H.sonrakiNo(DB.belgeler.filter(y => y._id !== iz.b && belgeTip(y) === tip), BELGE_TIP[tip].onek, x.s.tarih.slice(0, 4)), tarih: x.s.tarih, vade: x.s.tarih,
          kategori: x.kategori || (gider ? 'Diğer Gider' : 'Diğer Gelir'), aciklama: x.s.aciklama, satirlar: [{ aciklama: x.s.aciklama, miktar: 1, birim: 'Adet', fiyat: t, kdv: 0 }] });
        await kayitYaz('hareketler', Object.assign({ _id: iz.h, tur: gider ? 'odeme' : 'tahsilat', belgeId: b._id }, ortak));
      }
      iz.bitti = true; x.tr.classList.add('ekstre-bitti'); for (const y of x.tr.querySelectorAll('input, select, button')) y.disabled = true;
      n++;
    }
    bildir(n + ' satır aktarıldı', 'iyi'); ciz();
  } }], { genis: true });
}

async function ekstreDagit(cariId, s, eski) {
  const yon = s.tutar > 0 ? 'satis' : 'gider', gelen = Math.abs(s.tutar), acik = H.acikFaturalar(DB, cariId, yon);
  if (!acik.length) { bildir(cariAd(cariId) + ' için açık fatura yok', 'hata'); return undefined; }
  const onceki = new Map(((eski || {}).parca || []).map(p => [p.belgeId, p.tutar]));
  let kalan = gelen;
  const satir = acik.map(({ b, k }) => {
    const t = eski ? onceki.get(b._id) || 0 : Math.min(k, kalan); kalan -= eski ? 0 : t;
    return { b, k, sec: el('input', { type: 'checkbox', checked: t > 0, 'aria-label': b.no }), tutar: sayiKutu(t ? t / 100 : '') };
  });
  const ozet = el('div', { class: 'ekstre-dagit-ozet', role: 'status' });
  const oku = () => satir.filter(x => x.sec.checked).map(x => ({ belgeId: x.b._id, no: x.b.no, tutar: H.kurus(H.sayiCoz(x.tutar.value)), k: x.k }));
  const yaz = () => {
    const t = oku().reduce((a, p) => a + p.tutar, 0), f = gelen - t;
    ozet.replaceChildren(el('span', null, 'Bankadan ', el('b', null, paraK(gelen) + ' ₺')), el('span', null, 'Faturalara ', el('b', null, paraK(t) + ' ₺')),
      f === 0 ? el('span', { class: 'arti' }, '✓ Tam dağıtıldı') : f > 0 ? el('span', null, 'Artan ', el('b', null, paraK(f) + ' ₺'), ' bağsız yazılır (en eski vadeli fatura ya da avans)')
        : yon === 'satis' ? el('span', null, 'Fark ', el('b', null, paraK(-f) + ' ₺'), ' banka kesintisi / komisyon gideri yazılır') : el('span', { class: 'eksi' }, 'Ödenenden ', el('b', null, paraK(-f) + ' ₺'), ' fazla dağıtıldı'));
  };
  for (const x of satir) {
    x.sec.addEventListener('change', () => { if (x.sec.checked) { if (!H.sayiCoz(x.tutar.value)) x.tutar.value = paraK(x.k); } else x.tutar.value = ''; yaz(); });
    x.tutar.addEventListener('input', () => { x.sec.checked = H.sayiCoz(x.tutar.value) > 0; yaz(); });
  }
  yaz();
  const r = await pencere('Faturalara dağıt — ' + cariAd(cariId), el('div', { class: 'form' },
    el('p', { class: 'aciklama' }, tarihG(s.tarih) + ' · ' + s.aciklama), ozet,
    el('div', { class: 'tablo-kap' }, el('table', { class: 'liste' }, el('thead', null, el('tr', null, ['', 'Fatura', 'Vade', 'Kalan', 'Bu havaleden'].map((x, i) => el('th', { class: i === 3 ? 'sag' : '' }, x)))),
      el('tbody', null, satir.map(x => el('tr', null, el('td', null, x.sec), el('td', null, x.b.no), el('td', null, tarihG(x.b.vade || x.b.tarih)), el('td', { class: 'sag' }, paraK(x.k)), el('td', null, x.tutar))))))),
  [{ ad: 'Vazgeç' }, eski ? { ad: 'Dağıtımı kaldır', tik: () => 'kaldir' } : null, { ad: 'Dağıt', tur: 'ana', tik: () => {
    const p = oku(); if (!p.length) throw new Error('En az bir fatura seçin');
    for (const y of p) if (!(y.tutar > 0) || y.tutar > y.k) throw new Error(y.no + ': tutar 0 ile kalan (' + paraK(y.k) + ' ₺) arasında olmalı');
    const t = p.reduce((a, y) => a + y.tutar, 0);
    if (t > gelen && yon !== 'satis') throw new Error('Dağıtılan tutar bankadan çıkan paradan fazla olamaz');
    if (t - gelen > gelen * 0.2) throw new Error('Fark gelen paranın beşte birinden büyük — kesinti olamaz, faturaları kontrol edin');
    return { parca: p.map(({ belgeId, no, tutar }) => ({ belgeId, no, tutar })), kesinti: Math.max(0, t - gelen) };
  } }].filter(Boolean), { genis: true });
  return r === 'kaldir' ? null : r && r.parca ? r : undefined;
}
async function ekstreDagitYaz(x, hesapId, iz) {
  const id = k => iz.p[k] = iz.p[k] || yeniId();
  const ortak = { tarih: x.s.tarih, hesapId, aciklama: x.s.aciklama, ekstreAnahtar: x.o.anahtar, ekstreGrup: iz.g }, d = x.dagitim;
  for (const p of d.parca) await kayitYaz('hareketler', Object.assign({ _id: id(p.belgeId), tur: x.islem, cariId: x.cariId, belgeId: p.belgeId, tutar: p.tutar / 100 }, ortak));
  const artan = Math.abs(x.s.tutar) - d.parca.reduce((a, p) => a + p.tutar, 0);
  if (artan > 0) await kayitYaz('hareketler', Object.assign({ _id: id('artan'), tur: x.islem, cariId: x.cariId, belgeId: '', tutar: artan / 100 }, ortak));
  if (d.kesinti > 0) {
    const aciklama = 'Banka kesintisi · ' + x.s.aciklama, t = d.kesinti / 100, bid = id('kesinti');
    await kayitYaz('belgeler', { _id: bid, tur: 'gider', altTur: 'banka', no: H.sonrakiNo(DB.belgeler.filter(y => y._id !== bid && belgeTip(y) === 'gider'), BELGE_TIP.gider.onek, x.s.tarih.slice(0, 4)),
      tarih: x.s.tarih, vade: x.s.tarih, kategori: 'Banka Masrafı', aciklama, satirlar: [{ aciklama, miktar: 1, birim: 'Adet', fiyat: t, kdv: 0 }] });
    await kayitYaz('hareketler', Object.assign({}, ortak, { _id: id('kesintiOdeme'), tur: 'odeme', belgeId: bid, tutar: t, aciklama }));
  }
}
