
async function topluEkle(tablo, kayitlar) {
  const zaman = new Date().toISOString();
  kendiYazimEkle(zaman);
  for (const k of kayitlar) { if (!k._id) k._id = yeniId(); k._d = zaman; }
  for (let deneme = 0; deneme < 4; deneme++) {
    const liste = DB[tablo].concat(kayitlar);
    const c = await api(`/api/kaydet?firma=${FIRMA}&tablo=${tablo}&surum=${SURUM[tablo] || 0}`, liste);
    if (c.ok) { DB[tablo] = liste; SURUM[tablo] = c.surum; return; }
    if (c.catisma) { DB[tablo] = Array.isArray(c.veri) ? c.veri : []; SURUM[tablo] = c.surum; continue; }
    throw new Error(c.hata || 'Kayıtlar yazılamadı');
  }
  throw new Error('Kayıt başka bir pencereyle çakıştı. Sayfayı yenileyip tekrar deneyin.');
}

const AKTAR_SABLON = {
  cari: 'Kod;Unvan;Tür;Vergi Dairesi;Vergi No;Telefon;E-posta;Adres;İl;İlçe;Posta Kodu;Bakiye\n' +
    'C0101;Örnek Ticaret Ltd. Şti.;Müşteri;Seyhan;1234567890;0532 000 00 00;ornek@ornek.com;Atatürk Cd. No:1;Adana;Seyhan;01000;1.250,00\n' +
    'C0102;Örnek Tedarik A.Ş.;Tedarikçi;;;;;;;;;-500,00\n',
  urun: 'Kod;Ad;Tür;Birim;Alış Fiyatı;Satış Fiyatı;KDV;Barkod;Stok;Kritik Stok\n' +
    'U0101;Örnek Ürün;Ürün;Adet;80,00;100,00;20;8690000000000;25;5\n' +
    'H0101;Örnek Hizmet;Hizmet;Saat;;500,00;20;;;\n',
};

async function excelAktar(tur) {
  const cari = tur === 'cari';
  const metin = el('textarea', { rows: 5, placeholder: 'Excel\'de başlık satırıyla birlikte tabloyu seçip kopyalayın (Ctrl+C), buraya yapıştırın (Ctrl+V).', 'data-enter-yok': '1' });
  const dosya = el('input', { type: 'file', accept: '.csv,.txt,text/csv,text/plain', hidden: true });
  const esKap = el('div', { class: 'aktar-esle' }), onKap = el('div'), ozet = el('p', { class: 'aciklama' });
  let veri = [], esleme = [], sonuc = [];
  const alanlar = H.AKTAR_ALANLAR[tur];
  const yenile = () => {
    sonuc = veri.length > 1 ? H.aktarOku(tur, veri, esleme, DB) : [];
    const yeni = sonuc.filter(x => x.durum === 'yeni').length;
    ozet.replaceChildren(veri.length < 2 ? 'Başlık satırı ve en az bir kayıt satırı gerekir.' :
      el('span', null, el('b', null, yeni + ' kayıt eklenecek'), sonuc.length - yeni ? ' · ' + (sonuc.length - yeni) + ' satır atlanacak (nedeni tabloda)' : '',
        !esleme.includes('ad') ? el('span', { class: 'eksi' }, ' — "' + (cari ? 'Ad / Unvan' : 'Ad') + '" sütununu seçin') : ''));
    const goster = sonuc.slice(0, 200);
    const kol = [{ ad: 'Satır', al: r => r.satir, sinif: 'sag' }, { ad: 'Durum', al: r => r.durum, ciz: r => r.durum === 'yeni' ? el('span', { class: 'rozet yesil' }, 'Eklenecek') : el('span', { class: 'rozet gri', title: r.neden }, 'Atla: ' + r.neden) },
      { ad: cari ? 'Ad / Unvan' : 'Ad', al: r => r.kayit ? r.kayit.ad : '' }];
    if (cari) kol.push({ ad: 'Tür', al: r => r.kayit ? CARI_TUR_AD[r.kayit.tur] : '' }, { ad: 'Vergi no', al: r => r.kayit ? r.kayit.vkn : '' },
      { ad: 'Açılış bakiyesi', al: r => r.kayit && r.kayit.acilis ? bakiyeMetin(H.kurus(r.kayit.acilis)) : '', sinif: 'sag' });
    else kol.push({ ad: 'Tür', al: r => r.kayit ? URUN_TUR_AD[r.kayit.tur] : '' }, { ad: 'Satış', al: r => r.kayit && r.kayit.satisFiyat ? r.kayit.satisFiyat : '', tur: 'para' },
      { ad: 'KDV', al: r => r.kayit ? '%' + r.kayit.kdv : '', sinif: 'sag' }, { ad: 'Açılış stoğu', al: r => r.stok ? mikYaz(r.stok) : '', sinif: 'sag' });
    onKap.replaceChildren(sonuc.length ? el('div', { class: 'tablo-kap aktar-onizle' }, tablo({ kolonlar: kol, satirlar: goster })) : '',
      sonuc.length > goster.length ? el('p', { class: 'aciklama' }, 'İlk ' + goster.length + ' satır gösteriliyor.') : '');
  };
  const coz = () => {
    veri = H.metinTablo(metin.value);
    esleme = veri.length ? H.aktarEsle(tur, veri[0]) : [];
    esKap.replaceChildren(...(veri.length ? [el('p', { class: 'aciklama' }, 'Sütunların karşılığı (başlıktan tahmin edildi, değiştirebilirsiniz):'),
      el('div', { class: 'aktar-sutunlar' }, veri[0].map((b, j) => {
        const s = secim(alanlar.map(([d, a]) => ({ d, a })), esleme[j], '— alma —');
        s.addEventListener('change', () => {
          if (s.value) esleme.forEach((x, i) => { if (i !== j && x === s.value) { esleme[i] = ''; esKap.querySelectorAll('select')[i].value = ''; } });   // bir alan tek sütuna
          esleme[j] = s.value; yenile();
        });
        return el('label', { class: 'alan' }, el('span', null, b || ('Sütun ' + (j + 1))), s);
      }))] : []));
    yenile();
  };
  metin.addEventListener('input', coz);
  dosya.addEventListener('change', () => {
    const f = dosya.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      let t = new TextDecoder('utf-8').decode(r.result);
      if (t.includes('�')) t = new TextDecoder('windows-1254').decode(r.result);   // Excel'in Türkçe CSV'si (ANSI)
      metin.value = t; coz();
    };
    r.readAsArrayBuffer(f);
  });
  const sablon = () => {
    const a = el('a', { href: URL.createObjectURL(new Blob(['﻿' + AKTAR_SABLON[tur]], { type: 'text/csv;charset=utf-8' })), download: (cari ? 'cari' : 'urun') + '-aktarma-sablonu.csv' });
    document.body.append(a); a.click(); a.remove();
  };
  await pencere(cari ? 'Excel\'den Cari Aktar' : 'Excel\'den Ürün / Hizmet Aktar', el('div', { class: 'form' },
    el('p', { class: 'aciklama' }, 'Eski programınızdan ya da Excel\'den listeyi toplu alın. İlk satır sütun adları olmalı (' +
      (cari ? 'Unvan, Vergi No, Telefon, Bakiye…' : 'Ad, Birim, Alış Fiyatı, Satış Fiyatı, KDV, Stok…') + '). ' +
      (cari ? 'Bakiye: artı = cari bize borçlu, eksi = biz borçluyuz (ya da ayrı Borç / Alacak sütunları).' : 'Fiyatlar KDV hariç; stok miktarı varsayılan depoya açılış stoğu olarak girer.')),
    alan('Yapıştırın', metin), el('div', { class: 'dugmeler' }, dugme('CSV dosyası seç…', () => dosya.click()), dugme('Örnek şablon indir', sablon), dosya),
    esKap, ozet, onKap),
  [{ ad: 'Vazgeç' }, { ad: 'Aktar', tur: 'ana', tik: async () => {
    const yeni = sonuc.filter(x => x.durum === 'yeni');
    if (!esleme.includes('ad')) throw new Error((cari ? 'Ad / Unvan' : 'Ad') + ' sütununu seçin');
    if (!yeni.length) throw new Error('Eklenecek kayıt yok');
    if (!(await onay(yeni.length + (cari ? ' cari' : ' ürün / hizmet') + ' eklensin mi?', 'Aktar'))) return false;
    if (cari) {
      let no = DB.cariler.reduce((m, c) => { const r = /^C(\d+)$/.exec(c.kod || ''); return r ? Math.max(m, +r[1]) : m; }, 0);
      const kayitlar = yeni.map(x => Object.assign(x.kayit, { kod: x.kayit.kod || 'C' + String(++no).padStart(4, '0'), acilisTarih: bugun() }));
      await topluEkle('cariler', kayitlar);
    } else {
      let no = DB.urunler.reduce((m, u) => { const r = /^U(\d+)$/.exec(u.kod || ''); return r ? Math.max(m, +r[1]) : m; }, 0);
      const kayitlar = yeni.map(x => Object.assign(x.kayit, { kod: x.kayit.kod || 'U' + String(++no).padStart(4, '0') }));
      await topluEkle('urunler', kayitlar);
      const stoklu = yeni.filter(x => x.stok > 0 && H.stokTakipli(x.kayit));
      if (stoklu.length) {
        await depoHazirla();
        const depo = H.varsayilanDepo(DB);
        await topluEkle('stokHareketleri', stoklu.map(x => ({ tur: 'giris', tarih: bugun(), urunId: x.kayit._id, depoId: depo, miktar: H.mik(x.stok), birimMaliyet: x.kayit.alisFiyat || null, aciklama: 'Açılış stoğu (Excel aktarma)' })));
      }
    }
    bildir(yeni.length + ' kayıt aktarıldı', 'iyi'); ciz();
  } }], { genis: true });
}
