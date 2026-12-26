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
  let satirlar = [];
  const katListe = 'ek' + yeniId();
  const coz = () => {
    satirlar = H.ekstreCoz(metin.value);
    if (!satirlar.length) { sonuc.replaceChildren(metin.value.trim() ? el('p', { class: 'hata-kutu kucuk' }, 'Satır okunamadı. Tarih ve tutar sütunları olan satırları başlıkla birlikte yapıştırın.') : ''); return; }
    const oneri = H.ekstreOner(DB, hesap.value, satirlar);
    const govde = el('tbody');
    satirlar.forEach((s, i) => {
      const o = oneri[i];
      const islem = secim([{ d: 'atla', a: 'Atla' }, { d: 'tahsilat', a: 'Tahsilat' }, { d: 'odeme', a: 'Ödeme' }, { d: 'gider', a: 'Gider' }, { d: 'gelir', a: 'Diğer gelir' }], o.islem);
      const cari = cariKutu(o.cariId);
      const kategori = el('input', { type: 'text', list: katListe, value: o.kategori || '', placeholder: 'Kategori' });
      const bagla = o.belgeId ? el('label', { class: 'onay-kutu ekstre-bagla' }, el('input', { type: 'checkbox', checked: true }), ' ' + o.belgeNo + ' faturasına bağla') : null;
      const goster = () => {
        if (bagla) bagla.hidden = !['tahsilat', 'odeme'].includes(islem.value);
        cari.hidden = !['tahsilat', 'odeme'].includes(islem.value);
        kategori.hidden = !['gider', 'gelir'].includes(islem.value);
        tr.classList.toggle('soluk', islem.value === 'atla');
      };
      const tr = el('tr', null, el('td', null, tarihG(s.tarih)), el('td', { class: 'uzun' }, s.aciklama, el('br'), el('small', { class: 'aciklama' }, o.neden)),
        el('td', { class: 'sag ' + (s.tutar < 0 ? 'eksi' : '') }, paraK(s.tutar)), el('td', null, islem), el('td', null, cari, kategori, bagla));
      tr._oku = () => ({ s, o, belgeId: bagla && bagla.querySelector('input').checked ? o.belgeId : '', islem: islem.value, cariId: cariKutuId(cari), cariMetin: cariKutuMetin(cari), kategori: kategori.value.trim() });
      islem.addEventListener('change', goster); goster();
      govde.append(tr);
    });
    const giris = satirlar.filter(s => s.tutar > 0).reduce((t, s) => t + s.tutar, 0), cikis = satirlar.filter(s => s.tutar < 0).reduce((t, s) => t - s.tutar, 0);
    sonuc.replaceChildren(el('p', null, el('b', null, satirlar.length + ' satır'), ' · giriş ' + paraK(giris) + ' · çıkış ' + paraK(cikis) + ' · ',
      el('b', null, oneri.filter(o => o.islem === 'atla').length + ' tanesi zaten kayıtlı'),
      oneri.some(o => o.belgeId) ? ' · ' : '', oneri.some(o => o.belgeId) ? el('b', { class: 'eslesen' }, oneri.filter(o => o.belgeId).length + ' tanesi açık faturayla eşleşti') : ''),
    el('datalist', { id: katListe }, (DB.ayar.giderKategorileri || []).concat(DB.ayar.gelirKategorileri || []).map(x => el('option', { value: x }))),
    el('div', { class: 'tablo-kap' }, el('table', { class: 'liste ekstre' }, el('thead', null, el('tr', null, ['Tarih', 'Açıklama', 'Tutar', 'İşlem', 'Cari / kategori'].map(x => el('th', null, x)))), govde)));
    sonuc._govde = govde;
  };
  metin.addEventListener('input', () => { clearTimeout(metin._z); metin._z = setTimeout(coz, 300); });
  hesap.addEventListener('change', coz);
  await pencere('Banka Ekstresi Aktar', el('div', { class: 'form' },
    el('div', { class: 'satir2' }, alan('Hesap', hesap), alan('ya da CSV dosyası', dosya)), alan('Ekstre satırları', metin), sonuc),
  [{ ad: 'Vazgeç' }, { ad: 'Aktar', tur: 'ana', tik: async () => {
    if (!sonuc._govde) throw new Error('Önce ekstreyi yapıştırın');
    const isler = [...sonuc._govde.children].map(tr => tr._oku()).filter(x => x.islem !== 'atla');
    for (const x of isler) if (['tahsilat', 'odeme'].includes(x.islem) && x.cariMetin && !x.cariId) throw new Error('"' + x.cariMetin + '" kayıtlı cari değil — listeden seçin ya da boş bırakın');
    let n = 0;
    for (const x of isler) {
      const t = Math.abs(x.s.tutar) / 100, ortak = { tarih: x.s.tarih, hesapId: hesap.value, tutar: t, aciklama: x.s.aciklama, ekstreAnahtar: x.o.anahtar };
      if (x.islem === 'tahsilat' || x.islem === 'odeme') await kayitYaz('hareketler', Object.assign({ tur: x.islem, cariId: x.cariId }, x.belgeId && bul('belgeler', x.belgeId)?.cariId === x.cariId ? { belgeId: x.belgeId } : {}, ortak));
      else {
        const gider = x.islem === 'gider';
        const tip = gider ? 'gider' : 'gelir';
        const b = await kayitYaz('belgeler', { tur: gider ? 'gider' : 'satis', altTur: gider ? (x.kategori === 'Banka Masrafı' ? 'banka' : 'fis') : 'gelir',
          no: H.sonrakiNo(DB.belgeler.filter(y => belgeTip(y) === tip), BELGE_TIP[tip].onek, x.s.tarih.slice(0, 4)), tarih: x.s.tarih, vade: x.s.tarih,
          kategori: x.kategori || (gider ? 'Diğer Gider' : 'Diğer Gelir'), aciklama: x.s.aciklama, satirlar: [{ aciklama: x.s.aciklama, miktar: 1, birim: 'Adet', fiyat: t, kdv: 0 }] });
        await kayitYaz('hareketler', Object.assign({ tur: gider ? 'odeme' : 'tahsilat', belgeId: b._id }, ortak));
      }
      n++;
    }
    bildir(n + ' satır aktarıldı', 'iyi'); ciz();
  } }], { genis: true });
}
