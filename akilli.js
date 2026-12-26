'use strict';
(function (kok) {
  const H = kok.H || (typeof require === 'function' ? require('./hesap.js') : null);
  const A = {};

  A.norm = s => String(s == null ? '' : s).replace(/[’'`]/g, '').toLocaleLowerCase('tr-TR').normalize('NFD').replace(/\p{M}/gu, '').replace(/ı/g, 'i')
    .replace(/[^a-z0-9\s.,\-/]/g, ' ').replace(/(?<!\d)[.,]|[.,](?!\d)/g, ' ').replace(/\s+/g, ' ').trim();
  const AYLAR = ['ocak', 'subat', 'mart', 'nisan', 'mayis', 'haziran', 'temmuz', 'agustos', 'eylul', 'ekim', 'kasim', 'aralik'];
  const AY_AD = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  const AY_RE = '(' + AYLAR.join('|') + ')[a-z]*';
  const ayBas = ay => ay + '-01', aySon = ay => H.gunEkle(H.ayEkle(ay, 1) + '-01', -1);
  const iki = n => String(n).padStart(2, '0');
  A.tarihYaz = t => t ? +t.slice(8, 10) + ' ' + AY_AD[+t.slice(5, 7) - 1] + ' ' + t.slice(0, 4) : '';

  A.donemBul = (metin, bugun) => {
    const q = ' ' + A.norm(metin) + ' ', y = +bugun.slice(0, 4), m = +bugun.slice(5, 7);
    const ayYili = (i, yil) => yil ? +yil : (i + 1 > m ? y - 1 : y);   // yılsız ay: ileride kalıyorsa geçen yılın ayı
    const donem = (bas, bit, ad) => ({ bas, bit, ad });
    let r;
    if ((r = q.match(new RegExp('\\s(\\d{1,2})\\s*-\\s*(\\d{1,2})\\s+' + AY_RE + '(?:\\s+(20\\d\\d))?')))) {
      const i = AYLAR.indexOf(r[3]), yil = ayYili(i, r[4]), ay = yil + '-' + iki(i + 1), son = +aySon(ay).slice(8);
      const g1 = Math.min(+r[1], son), g2 = Math.min(+r[2], son);
      return donem(ay + '-' + iki(Math.min(g1, g2)), ay + '-' + iki(Math.max(g1, g2)), Math.min(g1, g2) + '-' + Math.max(g1, g2) + ' ' + AY_AD[i] + ' ' + yil);
    }
    if ((r = q.match(new RegExp('\\s' + AY_RE + '\\s*-\\s*' + AY_RE + '(?:\\s+(20\\d\\d))?')))) {
      const i = AYLAR.indexOf(r[1]), j = AYLAR.indexOf(r[2]), yil = r[3] ? +r[3] : (j + 1 > m ? y - 1 : y);
      const bas = (i <= j ? yil : yil - 1) + '-' + iki(i + 1), bit = yil + '-' + iki(j + 1);
      return donem(ayBas(bas), aySon(bit), AY_AD[i] + '–' + AY_AD[j] + ' ' + yil);
    }
    if ((r = q.match(new RegExp('\\s' + AY_RE + '(?:\\s+(20\\d\\d))?\\s')))) {
      const i = AYLAR.indexOf(r[1]), yil = ayYili(i, r[2]), ay = yil + '-' + iki(i + 1);
      return donem(ayBas(ay), aySon(ay), AY_AD[i] + ' ' + yil);
    }
    if (/\sbugun/.test(q)) return donem(bugun, bugun, 'Bugün');
    if (/\sdun(ku)?\s/.test(q)) { const d = H.gunEkle(bugun, -1); return donem(d, d, 'Dün'); }
    const haftaBas = H.gunEkle(bugun, -((new Date(bugun + 'T00:00:00Z').getUTCDay() + 6) % 7));
    if (/\sgecen hafta/.test(q)) return donem(H.gunEkle(haftaBas, -7), H.gunEkle(haftaBas, -1), 'Geçen hafta');
    if (/\sbu hafta/.test(q)) return donem(haftaBas, H.gunEkle(haftaBas, 6), 'Bu hafta');
    if ((r = q.match(/\sson (\d{1,3}) gun/))) return donem(H.gunEkle(bugun, -(+r[1] - 1)), bugun, 'Son ' + r[1] + ' gün');
    if ((r = q.match(/\sson (\d{1,2}) ay/))) return donem(ayBas(H.ayEkle(bugun.slice(0, 7), -(+r[1] - 1))), aySon(bugun.slice(0, 7)), 'Son ' + r[1] + ' ay');
    if (/\sgecen ay/.test(q)) { const a = H.ayEkle(bugun.slice(0, 7), -1); return donem(ayBas(a), aySon(a), 'Geçen ay (' + AY_AD[+a.slice(5) - 1] + ')'); }
    if (/\sbu ay/.test(q)) { const a = bugun.slice(0, 7); return donem(ayBas(a), aySon(a), 'Bu ay (' + AY_AD[m - 1] + ')'); }
    if (/\s(gecen|gectigimiz) (yil|sene)/.test(q)) return donem((y - 1) + '-01-01', (y - 1) + '-12-31', String(y - 1));
    if (/\s(bu (yil|sene)|yilbasindan)/.test(q)) return donem(y + '-01-01', y + '-12-31', String(y));
    if ((r = q.match(/\s(20\d\d)\s/))) return donem(r[1] + '-01-01', r[1] + '-12-31', r[1]);
    return null;
  };

  const EKLER = new Set(['', 'a', 'e', 'ya', 'ye', 'i', 'u', 'yi', 'yu', 'in', 'un', 'nin', 'nun', 'da', 'de', 'ta', 'te', 'dan', 'den', 'tan', 'ten',
    'la', 'le', 'yla', 'yle', 'na', 'ne', 'nda', 'nde', 'ndan', 'nden', 'dir', 'dur', 'ler', 'lar', 'nin', 'ya', 'cilik', 'ciler']);
  const GENEL = new Set(['ltd', 'sti', 'as', 'a.s.', 'san', 'tic', 'ticaret', 'sanayi', 've', 'insaat', 'gida', 'limited', 'sirketi', 'anonim', 'market',
    'ornek', 'demo', 'bey', 'hanim', 'firma', 'otel', 'isletmeleri', 'lokantasi', 'magaza', 'magazasi', 'kardesler', 'kasa', 'banka', 'nakit', 'stok', 'satis', 'alis']);
  const HUKUKI = new Set(['ltd', 'sti', 'as', 'a', 's', 'san', 'tic', 've', 'limited', 'sirketi', 'anonim', 'koll', 'kom', 'ltdsti']);
  const sozcukGecer = (qs, t) => qs.some(w => w.startsWith(t) && EKLER.has(w.slice(t.length)));
  const adEsle = (soru, liste, adAl) => {
    const q = A.norm(soru), qs = q.split(' ');
    let en = null, enP = 0;
    const ilk = new Map();
    for (const x of liste) { const t = A.norm(adAl(x)).split(' ').find(w => w.length >= 4 && !GENEL.has(w)); if (t) ilk.set(t, ilk.has(t) ? null : x); }
    for (const x of liste) {
      const ad = A.norm(adAl(x)); if (!ad) continue;
      const sz = ad.split(' ').filter(w => !HUKUKI.has(w)); if (!sz.length || sz.join('').length < 3) continue;
      for (let i = 0; i + sz.length <= qs.length; i++) {
        if (sz.every((w, j) => j < sz.length - 1 ? qs[i + j] === w : qs[i + j].startsWith(w) && EKLER.has(qs[i + j].slice(w.length)))) {
          const p = 100 + ad.length; if (p > enP) { en = x; enP = p; }
        }
      }
    }
    if (en) return en;
    for (const [t, x] of ilk) if (x && sozcukGecer(qs, t) && t.length > enP) { en = x; enP = t.length; }
    return en;
  };
  A.cariBul = (db, soru) => adEsle(soru, (db.cariler || []).filter(c => !c.arsiv), c => c.ad);
  A.urunBul = (db, soru) => adEsle(soru, db.urunler || [], u => u.ad);

  const var_ = (q, re) => re.test(q);
  const topla = l => l.reduce((t, x) => t + x, 0);
  const aylarArasi = (bas, bit) => { const r = []; for (let a = bas.slice(0, 7); a <= bit.slice(0, 7); a = H.ayEkle(a, 1)) r.push(a); return r; };
  const ggToplam = (db, bas, bit) => {   // H.gelirGider'in aylık toplamları dönem aylarına göre (yalnız tam ay dönemleri için doğru)
    const yillar = new Map(), t = { satis: 0, digerGelir: 0, alis: 0, giderler: 0 };
    for (const ay of aylarArasi(bas, bit)) {
      const yil = ay.slice(0, 4); if (!yillar.has(yil)) yillar.set(yil, H.gelirGider(db, yil));
      const g = yillar.get(yil), i = +ay.slice(5) - 1;
      for (const k of Object.keys(t)) t[k] += g.toplam[k][i];
    }
    return t;
  };
  const tamAylarMi = d => d.bas.slice(8) === '01' && d.bit === aySon(d.bit.slice(0, 7));
  const cariAdi = (db, id) => ((db.cariler || []).find(c => c._id === id) || {}).ad || '(carisiz)';

  const KALIPLAR = [
    { ad: 'cariDonem', sina: (q, c) => c.cari && c.donem && var_(q, /\b(sat|fatura|ciro|ald|alis|alim|mal)/),
      kart: (db, c, q) => {
        const yon = var_(q, /\b(ald|alis|alim)/) && !var_(q, /\bsat/) ? 'alis' : 'satis';
        const x = H.analiz(db, yon, c.donem.bas, c.donem.bit).cari.get(c.cari._id) || { net: 0, belge: 0, toplam: 0 };
        return { baslik: c.cari.ad + ' — ' + (yon === 'satis' ? 'satışlar' : 'alışlar'), alt: c.donem.ad,
          satirlar: [{ ad: (yon === 'satis' ? 'Satış' : 'Alış') + ' (KDV hariç)', k: x.net }, { ad: 'KDV dahil', k: x.toplam }, { ad: 'Fatura sayısı', m: String(x.belge) }],
          not: 'Satış & Alış Analizi raporundaki rakam.', hedef: 'cari/' + c.cari._id, hedefAd: 'Cariyi aç' };
      } },
    { ad: 'cari', sina: (q, c) => !!c.cari,
      kart: (db, c) => {
        const d = H.cariDurumlari(db, c.bugun).get(c.cari._id) || { bakiye: 0, gecikmis: 0 }, oo = H.ortalamaOdeme(db, c.cari._id);
        const s = [{ ad: d.bakiye > 0 ? 'Bize borçlu (alacağımız)' : d.bakiye < 0 ? 'Biz borçluyuz' : 'Bakiye', k: Math.abs(d.bakiye), vurgu: d.bakiye > 0 ? 'iyi' : d.bakiye < 0 ? 'kotu' : '' }];
        if (d.gecikmisToplam) s.push({ ad: 'Vadesi geçmiş', k: d.gecikmisToplam, vurgu: 'kotu' });
        if (oo) s.push({ ad: 'Ortalama ödeme süresi', m: oo.gun + ' gün (' + oo.adet + ' ödeme)' });
        if (+c.cari.riskLimit) s.push({ ad: 'Risk limiti', k: H.kurus(c.cari.riskLimit) });
        const r = A.cariRiskleri(db, c.bugun).find(x => x.cari._id === c.cari._id);
        return { baslik: c.cari.ad, alt: 'Cari durumu', satirlar: s, rozetler: r ? r.rozetler : [], not: r && r.puan ? 'Risk: ' + r.sinif + ' (' + r.gerekce.map(g => g.ad).join(' · ') + ')' : 'Cari ekstresindeki bakiye.',
          hedef: 'cari/' + c.cari._id, hedefAd: 'Ekstreyi aç' };
      } },
    { ad: 'nakitTahmin', sina: q => var_(q, /(nakit akis|tahmin|onumuzdeki|gelecek ay|sikis|yetecek|yeter mi|ay sonu|ileride)/),
      kart: (db, c) => {
        const r = H.nakitAkisi(db, c.bugun, 0, 3), u = H.nakitUyari(db, c.bugun, 3);
        return { baslik: 'Nakit tahmini (ay sonu kasa + banka)', alt: 'Bugün ve 3 ay', satirlar: r.map(s => ({ ad: AY_AD[+s.ay.slice(5) - 1] + ' ' + s.ay.slice(0, 4) + ' sonu', k: s.bakiye, vurgu: s.bakiye < 0 ? 'kotu' : '' })),
          not: u ? 'Dikkat: ' + AY_AD[+u.ay.slice(5) - 1] + ' sonunda nakit eksiye düşüyor.' : 'Önümüzdeki 3 ayda nakit eksiye düşmüyor (vadesinde tahsil edilirse).',
          hedef: 'raporlar/nakittakvim', hedefAd: 'Nakit takvimini aç' };
      } },
    { ad: 'nakit', sina: q => var_(q, /\b(kasa|banka|nakit|param|paramiz|ne kadar para|hesaplarda)/),
      kart: (db, c) => {
        const o = H.ozet(db, c.bugun);
        return { baslik: 'Kasa ve banka', alt: 'Bugün', satirlar: [{ ad: 'Nakit toplamı (kasa + banka + kart)', k: o.nakit, vurgu: o.nakit < 0 ? 'kotu' : 'iyi' }]
          .concat(o.hesaplar.filter(x => H.nakitHesapMi(x.hesap)).map(x => ({ ad: x.hesap.ad, k: x.bakiye, vurgu: x.bakiye < 0 ? 'kotu' : '' }))),
          not: o.cekPortfoy ? 'Ayrıca portföyde ' + (o.cekPortfoy / 100).toLocaleString('tr-TR') + ' ₺ çek var (nakde dahil değil).' : '', hedef: 'kasa', hedefAd: 'Kasa & Banka' };
      } },
    { ad: 'gecikmis', sina: q => var_(q, /(gecik|vadesi gec|odenmemis|odemeyen|batik)/),
      kart: (db, c) => {
        const o = H.ozet(db, c.bugun), d = H.cariDurumlari(db, c.bugun);
        const l = [...d].filter(([, x]) => x.gecikmis > 0).sort((a, b) => b[1].gecikmis - a[1].gecikmis).slice(0, 5).map(([id, x]) => ({ ad: cariAdi(db, id), k: x.gecikmis }));
        return { baslik: 'Vadesi geçmiş tutarlar', alt: 'Bugün', satirlar: [{ ad: 'Gecikmiş alacak', k: o.alacakGecikmis, vurgu: o.alacakGecikmis ? 'kotu' : '' }, { ad: 'Gecikmiş borcumuz', k: o.borcGecikmis, vurgu: o.borcGecikmis ? 'kotu' : '' }],
          liste: l, listeBaslik: 'En çok geciktirenler', hedef: 'pano', hedefAd: 'Tahsilat panosu' };
      } },
    { ad: 'alacak', sina: q => var_(q, /(alacak|kimden|tahsil edilecek|bize borclu|toplayacag|tahsilat)/),
      kart: (db, c) => {
        const o = H.ozet(db, c.bugun), d = H.cariDurumlari(db, c.bugun);
        const l = [...d].filter(([, x]) => x.bakiye > 0).sort((a, b) => b[1].bakiye - a[1].bakiye).slice(0, 5).map(([id, x]) => ({ ad: cariAdi(db, id), k: x.bakiye, alt: x.gecikmisToplam ? 'gecikmiş var' : '' }));
        return { baslik: 'Alacaklarımız', alt: 'Bugün', satirlar: [{ ad: 'Açık alacak', k: o.alacak, vurgu: 'iyi' }, { ad: 'Bunun vadesi geçmiş', k: o.alacakGecikmis, vurgu: o.alacakGecikmis ? 'kotu' : '' }],
          liste: l, listeBaslik: 'En büyük 5 alacak', hedef: 'raporlar/yaslandirma', hedefAd: 'Yaşlandırma' };
      } },
    { ad: 'borc', sina: q => var_(q, /(borc|odenecek|kime|odemeler|odeyecek)/),
      kart: (db, c) => {
        const o = H.ozet(db, c.bugun), d = H.cariDurumlari(db, c.bugun);
        const l = [...d].filter(([, x]) => x.bakiye < 0).sort((a, b) => a[1].bakiye - b[1].bakiye).slice(0, 5).map(([id, x]) => ({ ad: cariAdi(db, id), k: -x.bakiye }));
        return { baslik: 'Borçlarımız', alt: 'Bugün', satirlar: [{ ad: 'Açık borç (cariler)', k: o.borc, vurgu: 'kotu' }, { ad: 'Bunun vadesi geçmiş', k: o.borcGecikmis, vurgu: o.borcGecikmis ? 'kotu' : '' },
          { ad: 'Verilen çekler', k: o.cekBorc }, { ad: 'Kredi (kalan anapara)', k: o.krediBorc }],
          liste: l, listeBaslik: 'En büyük 5 borç', hedef: 'pano/odeme', hedefAd: 'Ödeme panosu' };
      } },
    { ad: 'kdv', sina: q => var_(q, /\bkdv/),
      kart: (db, c) => {
        const d = c.donem || { bas: ayBas(c.bugun.slice(0, 7)), bit: aySon(c.bugun.slice(0, 7)), ad: 'Bu ay (' + AY_AD[+c.bugun.slice(5, 7) - 1] + ')' };
        const t = { hesaplanan: 0, indirilecek: 0, tevkifatSatis: 0, fark: 0 }, yillar = new Map();
        for (const ay of aylarArasi(d.bas, d.bit)) { const y = ay.slice(0, 4); if (!yillar.has(y)) yillar.set(y, H.kdvOzet(db, y)); const a = yillar.get(y)[+ay.slice(5) - 1]; for (const k of Object.keys(t)) t[k] += a[k]; }
        return { baslik: 'KDV', alt: d.ad, satirlar: [{ ad: 'Hesaplanan (satış)', k: t.hesaplanan }, { ad: 'İndirilecek (alış / gider)', k: t.indirilecek },
          { ad: t.fark >= 0 ? 'Ödenecek' : 'Devreden', k: Math.abs(t.fark), vurgu: t.fark > 0 ? 'kotu' : 'iyi' }],
          not: 'KDV Özeti raporundaki rakam' + (tamAylarMi(d) ? '' : ' (ay bütünü)') + '.', hedef: 'raporlar/kdv', hedefAd: 'KDV Özeti' };
      } },
    { ad: 'kar', sina: q => var_(q, /\b(kar|karda|karimiz|zarar|kazanc|kazandik|net durum)/),
      kart: (db, c) => {
        const d = c.donem || { bas: ayBas(c.bugun.slice(0, 7)), bit: aySon(c.bugun.slice(0, 7)), ad: 'Bu ay (' + AY_AD[+c.bugun.slice(5, 7) - 1] + ')' };
        const t = ggToplam(db, d.bas, d.bit), net = t.satis + t.digerGelir - t.alis - t.giderler;
        return { baslik: net >= 0 ? 'Kârdasınız' : 'Zarardasınız', alt: d.ad + ' · KDV hariç, tahakkuk', satirlar: [{ ad: 'Satış', k: t.satis }, { ad: 'Diğer gelir', k: t.digerGelir }, { ad: 'Alış', k: t.alis }, { ad: 'Gider', k: t.giderler },
          { ad: 'Net', k: net, vurgu: net >= 0 ? 'iyi' : 'kotu' }], not: 'Satış · Alış · Gider raporundaki rakam' + (tamAylarMi(d) ? '' : ' (ay bütünü)') + '. Stok değişimi dahil değil.',
          hedef: 'raporlar/gelirgider', hedefAd: 'Gelir-gider raporu' };
      } },
    { ad: 'enIyi', sina: q => var_(q, /(en (cok|iyi|buyuk|fazla)).*(musteri|alici|kim|cari|satt)/),
      kart: (db, c) => {
        const d = c.donem || { bas: c.bugun.slice(0, 4) + '-01-01', bit: c.bugun, ad: c.bugun.slice(0, 4) + ' başından bugüne' };
        return { baslik: 'En çok satış yapılan müşteriler', alt: d.ad, liste: H.enIyiMusteriler(db, d.bas, d.bit, 5).map(x => ({ ad: cariAdi(db, x.cariId), k: x.net, alt: x.belge + ' fatura' })),
          satirlar: [], not: 'Satış faturası neti (KDV hariç, iade hariç).', hedef: 'raporlar/analiz', hedefAd: 'Satış analizi' };
      } },
    { ad: 'gider', sina: q => var_(q, /\b(gider|masraf|harcama|harcadik)/),
      kart: (db, c) => {
        const d = c.donem || { bas: ayBas(c.bugun.slice(0, 7)), bit: c.bugun, ad: 'Bu ay (' + AY_AD[+c.bugun.slice(5, 7) - 1] + ')' };
        const l = H.giderDagilimi(db, d.bas, d.bit, 6);
        return { baslik: 'Giderler (mal alışı hariç)', alt: d.ad + ' · KDV hariç', satirlar: [{ ad: 'Toplam gider', k: topla(l.map(x => x.tutar)) }],
          liste: l.map(x => ({ ad: x.kategori, k: x.tutar })), listeBaslik: 'Kategoriye göre', hedef: 'giderler', hedefAd: 'Giderler' };
      } },
    { ad: 'alis', sina: q => var_(q, /\b(alis|aldik|alim|satin al|mal al)/),
      kart: (db, c) => {
        const d = c.donem || { bas: ayBas(c.bugun.slice(0, 7)), bit: c.bugun, ad: 'Bu ay (' + AY_AD[+c.bugun.slice(5, 7) - 1] + ')' };
        const r = H.analiz(db, 'alis', d.bas, d.bit);
        return { baslik: 'Alışlar', alt: d.ad + ' · KDV hariç', satirlar: [{ ad: 'Alış (iadeler düşülmüş)', k: r.toplam.net }, { ad: 'Fatura sayısı', m: String(r.toplam.belge) }],
          liste: [...r.cari.values()].sort((a, b) => b.net - a.net).slice(0, 5).map(x => ({ ad: cariAdi(db, x.cariId), k: x.net })), listeBaslik: 'Tedarikçiye göre',
          hedef: 'raporlar/analiz', hedefAd: 'Alış analizi' };
      } },
    { ad: 'satis', sina: q => var_(q, /\b(satis|sattik|ciro|hasilat|satmisiz|ne sattik)/),
      kart: (db, c) => {
        const d = c.donem || { bas: ayBas(c.bugun.slice(0, 7)), bit: c.bugun, ad: 'Bu ay (' + AY_AD[+c.bugun.slice(5, 7) - 1] + ')' };
        const r = H.analiz(db, 'satis', d.bas, d.bit);
        return { baslik: 'Satışlar', alt: d.ad + ' · KDV hariç', satirlar: [{ ad: 'Satış', k: r.toplam.net, vurgu: 'iyi' }, { ad: 'KDV dahil', k: r.toplam.toplam }, { ad: 'Fatura sayısı', m: String(r.toplam.belge) }],
          liste: [...r.cari.values()].sort((a, b) => b.net - a.net).slice(0, 5).map(x => ({ ad: cariAdi(db, x.cariId), k: x.net })), listeBaslik: 'Müşteriye göre',
          hedef: 'raporlar/analiz', hedefAd: 'Satış analizi' };
      } },
    { ad: 'cek', sina: q => var_(q, /\b(cek|senet|portfoy)/),
      kart: (db, c) => {
        const o = H.ozet(db, c.bugun);
        return { baslik: 'Çek / senet', alt: 'Bugün', satirlar: [{ ad: 'Portföydeki alınan çekler', k: o.cekPortfoy, vurgu: 'iyi' }, { ad: 'Ödenecek verilen çekler', k: o.cekBorc, vurgu: o.cekBorc ? 'kotu' : '' }],
          liste: o.cekYaklasan.map(x => ({ ad: (x.yon === 'alinan' ? 'Alınan · ' : 'Verilen · ') + cariAdi(db, x.hareket.cariId), k: x.kalan, alt: A.tarihYaz(x.vade) + (x.gecikti ? ' · vadesi geçti' : '') })),
          listeBaslik: '30 gün içinde vadesi gelenler', hedef: 'cekler', hedefAd: 'Çekler' };
      } },
    { ad: 'kredi', sina: q => var_(q, /\b(kredi|taksit)/),
      kart: (db, c) => {
        const o = H.ozet(db, c.bugun);
        return { baslik: 'Krediler', alt: 'Bugün', satirlar: [{ ad: 'Kalan anapara', k: o.krediBorc, vurgu: o.krediBorc ? 'kotu' : '' }],
          liste: o.krediYaklasan.map(x => ({ ad: x.kredi.ad || 'Kredi', k: H.kurus(x.taksit.toplam), alt: A.tarihYaz(x.taksit.vade) + (x.gecikti ? ' · gecikti' : '') })),
          listeBaslik: '30 gün içindeki taksitler', hedef: 'krediler', hedefAd: 'Krediler' };
      } },
    { ad: 'stok', sina: q => var_(q, /\b(stok|depoda|elimizde|envanter)/),
      kart: (db, c) => {
        const sd = H.stokDurumu(db, c.bugun), u = c.urun;
        if (u && sd.has(u._id)) { const x = sd.get(u._id);
          return { baslik: u.ad, alt: 'Stok · bugün', satirlar: [{ ad: 'Miktar', m: x.toplam.toLocaleString('tr-TR') + ' ' + (u.birim || '') , vurgu: x.toplam < 0 ? 'kotu' : '' }, { ad: 'Değer (ortalama maliyet)', k: x.deger }],
            hedef: 'stok', hedefAd: 'Stok' }; }
        const l = [...sd].map(([id, x]) => ({ u: (db.urunler || []).find(y => y._id === id), x }));
        const eksi = l.filter(y => y.x.toplam < 0).length;
        return { baslik: 'Stok', alt: 'Bugün', satirlar: [{ ad: 'Stok değeri (ortalama maliyet)', k: topla(l.map(y => y.x.deger)) }, { ad: 'Stok takipli ürün', m: String(l.length) },
          { ad: 'Eksiye düşen ürün', m: String(eksi), vurgu: eksi ? 'kotu' : '' }],
          liste: l.sort((a, b) => b.x.deger - a.x.deger).slice(0, 5).map(y => ({ ad: (y.u || {}).ad || '', k: y.x.deger, alt: y.x.toplam.toLocaleString('tr-TR') + ' ' + ((y.u || {}).birim || '') })),
          listeBaslik: 'En değerli 5 ürün', hedef: 'stok', hedefAd: 'Stok' };
      } },
    { ad: 'ozet', sina: q => var_(q, /(genel durum|ozet|nasil gidiyor|ne durumda|durumumuz)/),
      kart: (db, c) => {
        const o = H.ozet(db, c.bugun);
        return { baslik: 'Güncel durum', alt: 'Bugün', satirlar: [{ ad: 'Nakit (kasa + banka)', k: o.nakit }, { ad: 'Alacak', k: o.alacak, vurgu: 'iyi' }, { ad: 'Borç', k: o.borc, vurgu: 'kotu' },
          { ad: 'Bu ay satış (KDV hariç)', k: o.aySatis }, { ad: 'Bu ay gider + alış', k: o.ayGider + o.ayAlis }], hedef: 'durum', hedefAd: 'Güncel Durum' };
      } },
  ];
  A.KALIPLAR = KALIPLAR.map(k => k.ad);
  A.soruCevap = (db, soru, bugun) => {
    const q = ' ' + A.norm(soru) + ' ';
    if (q.trim().length < 3) return null;
    const c = { bugun, donem: A.donemBul(soru, bugun), cari: A.cariBul(db, soru), urun: A.urunBul(db, soru) };
    const k = KALIPLAR.find(x => x.sina(q, c));
    if (!k) return null;
    const kart = k.kart(db, c, q);
    return Object.assign({ kalip: k.ad, kaynak: 'K', satirlar: [], liste: [] }, kart);
  };

  A.kalipKart = (db, ad, soru, bugun) => {
    const k = KALIPLAR.find(x => x.ad === ad); if (!k) return null;
    const c = { bugun, donem: A.donemBul(soru, bugun), cari: A.cariBul(db, soru), urun: A.urunBul(db, soru) };
    if ((ad === 'cari' || ad === 'cariDonem') && !c.cari) return null;
    if (ad === 'cariDonem' && !c.donem) return null;
    return Object.assign({ kalip: ad, kaynak: 'K', satirlar: [], liste: [] }, k.kart(db, c, ' ' + A.norm(soru) + ' '));
  };

  const medyan = l => { const s = l.slice().sort((a, b) => a - b), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0; };
  A.medyan = medyan;
  A.sapma = (x, l) => {
    const m = medyan(l); let mad = medyan(l.map(v => Math.abs(v - m)));
    if (!mad) { mad = l.reduce((t, v) => t + Math.abs(v - m), 0) / (l.length || 1) * 1.2533 / 0.6745; if (!mad) return { m, z: x === m ? 0 : x > m ? Infinity : -Infinity }; }
    return { m, z: 0.6745 * (x - m) / mad };
  };
  A.ESIK = { z: 3.5, fiyatOran: 0.25, belgeUst: 3, belgeAlt: 0.2, kendi: 8, grup: 12, genel: 20, mukerrerGun: 3, ileriGun: 7 };
  const KDV_ORAN = new Set([0, 1, 8, 10, 18, 20]);
  const yonAd = b => b.tur === 'satis' ? (H.iadeMi(b) ? 'iade' : 'satis') : (H.alisMi(b) ? 'alis' : 'gider');
  const belgeAd = b => (b.no || 'belge') + ' · ' + A.tarihYaz(b.tarih);
  const yuzde = (x, m) => m ? Math.round((x - m) * 100 / Math.abs(m)) : 0;

  const fiyatOrnek = (db, haric) => {
    const m = new Map();   // anahtar yon|urunId → [{ cariId, fiyat }]
    for (const b of H.etkinBelgeler(db)) {
      if (b._id === haric || H.dovizli(b)) continue;
      const y = yonAd(b); if (y === 'iade' || y === 'gider') continue;
      for (const s of b.satirlar || []) {
        if (!s.urunId || !(+s.fiyat > 0) || !(+s.miktar > 0)) continue;
        const f = s.dahil ? +s.fiyat * 100 / (100 + (+s.kdv || 0)) : +s.fiyat, k = y + '|' + s.urunId;
        (m.get(k) || m.set(k, []).get(k)).push({ cariId: b.cariId, f: f * (1 - Math.min(+s.isk || 0, 100) / 100) });
      }
    }
    return m;
  };
  const tutarOrnek = (db, haric) => {
    const m = new Map();
    for (const b of H.etkinBelgeler(db)) {
      if (b._id === haric || b.devir) continue;
      const y = yonAd(b); if (y === 'iade') continue;
      const net = H.belgeTutarK(b).net; if (!(net > 0)) continue;
      (m.get(y) || m.set(y, []).get(y)).push({ cariId: b.cariId, kategori: b.kategori || '', net });
    }
    return m;
  };
  const grupSec = (adaylar) => { for (const [ad, l, n] of adaylar) if (l.length >= n) return { ad, l }; return null; };

  const fiyatBul = (b, s, ornek, cariAd) => {
    const y = yonAd(b); if (y === 'iade' || y === 'gider' || !s.urunId || H.dovizli(b)) return null;
    const f = (s.dahil ? +s.fiyat * 100 / (100 + (+s.kdv || 0)) : +s.fiyat) * (1 - Math.min(+s.isk || 0, 100) / 100);
    if (!(f > 0)) return null;
    const tum = ornek.get(y + '|' + s.urunId) || [];
    const g = grupSec([[cariAd + ' ile önceki ' + (y === 'satis' ? 'satışlar' : 'alışlar'), tum.filter(x => x.cariId && x.cariId === b.cariId).map(x => x.f), A.ESIK.kendi],
      ['bu ürünün tüm ' + (y === 'satis' ? 'satışları' : 'alışları'), tum.map(x => x.f), A.ESIK.grup]]);
    if (!g) return null;
    const { m, z } = A.sapma(f, g.l);
    if (Math.abs(z) < A.ESIK.z || Math.abs(f - m) / m < A.ESIK.fiyatOran) return null;
    return { kural: 'fiyat', baslik: (s.aciklama || 'Ürün') + ': birim fiyat ' + (f > m ? 'olağandan yüksek' : 'olağandan düşük'),
      gerekce: ['Birim fiyat (KDV hariç, iskonto düşülmüş): ' + f.toLocaleString('tr-TR', { maximumFractionDigits: 2 }) + ' ₺',
        'Karşılaştırma: ' + g.ad + ' (' + g.l.length + ' satır), medyan ' + m.toLocaleString('tr-TR', { maximumFractionDigits: 2 }) + ' ₺',
        'Fark %' + yuzde(f, m) + ' (kapı %' + Math.round(A.ESIK.fiyatOran * 100) + '), ' + (isFinite(z) ? 'değiştirilmiş z ' + z.toFixed(1) + ' (eşik ' + A.ESIK.z + ')' : 'önceki fiyatların hepsi aynı'),
        'Yanlış birim (koli ↔ adet), eksik / fazla sıfır ya da yanlış ürün olabilir.'] };
  };
  const tutarBul = (b, ornek, cariAd) => {
    const y = yonAd(b); if (y === 'iade' || b.devir) return null;
    const net = H.belgeTutarK(b).net; if (!(net > 0)) return null;
    const tum = ornek.get(y) || [];
    const tAd = { satis: 'satış faturaları', alis: 'alış faturaları', gider: 'gider belgeleri' }[y];
    const g = grupSec([[cariAd + ' ile önceki ' + tAd, b.cariId ? tum.filter(x => x.cariId === b.cariId).map(x => x.net) : [], A.ESIK.kendi],
      ['"' + (b.kategori || '') + '" kategorisindeki ' + tAd, b.kategori ? tum.filter(x => x.kategori === b.kategori).map(x => x.net) : [], A.ESIK.grup],
      ['tüm ' + tAd, tum.map(x => x.net), A.ESIK.genel]]);
    if (!g) return null;
    const { m, z } = A.sapma(net, g.l);
    const oran = m ? net / m : 0;
    if (Math.abs(z) < A.ESIK.z || (oran < A.ESIK.belgeUst && oran > A.ESIK.belgeAlt)) return null;
    return { kural: 'tutar', baslik: 'Belge tutarı ' + (oran >= 1 ? 'olağandan çok yüksek' : 'olağandan çok düşük'),
      gerekce: ['Tutar (KDV hariç): ' + (net / 100).toLocaleString('tr-TR') + ' ₺', 'Karşılaştırma: ' + g.ad + ' (' + g.l.length + ' belge), medyan ' + (m / 100).toLocaleString('tr-TR') + ' ₺',
        'Oran ' + oran.toFixed(oran >= 10 ? 0 : 1) + ' kat (kapı: ' + A.ESIK.belgeUst + ' kat üstü ya da ' + A.ESIK.belgeAlt + ' altı), değiştirilmiş z ' + z.toFixed(1),
        'Eksik / fazla sıfır, yanlış miktar ya da yanlış cari olabilir.'] };
  };
  const mukerrerBul = (b, db) => {
    if (b.devir) return null;
    const t = H.belgeTutarK(b).toplam, y = yonAd(b);
    const es = H.etkinBelgeler(db).find(x => x._id !== b._id && !x.devir && yonAd(x) === y && (x.cariId || '') === (b.cariId || '') && (b.cariId || (x.kategori || '') === (b.kategori || ''))
      && H.belgeTutarK(x).toplam === t && t > 0 && Math.abs(H.gunFarki(x.tarih, b.tarih)) <= A.ESIK.mukerrerGun);
    const ayniNo = b.no && H.etkinBelgeler(db).find(x => x._id !== b._id && x.tur === b.tur && x.no === b.no && (x.cariId || '') === (b.cariId || ''));
    const e = es || ayniNo; if (!e) return null;
    return { kural: 'mukerrer', baslik: 'Olası mükerrer kayıt', ikinciId: e._id,
      gerekce: [es ? 'Aynı cari, aynı tutar (' + (t / 100).toLocaleString('tr-TR') + ' ₺), ' + Math.abs(H.gunFarki(e.tarih, b.tarih)) + ' gün arayla: ' + belgeAd(e)
        : 'Aynı belge numarası başka kayıtta da var: ' + belgeAd(e), 'Aynı fatura iki kez girildiyse biri silinmeli; ayrı işlemse sorun yok.'] };
  };
  const vadeBul = b => b.vade && b.tarih && b.vade < b.tarih
    ? { kural: 'vade', baslik: 'Vade, belge tarihinden önce', gerekce: ['Tarih ' + A.tarihYaz(b.tarih) + ', vade ' + A.tarihYaz(b.vade) + '.', 'Vade tarihi yanlış girilmiş olabilir; vade raporları ve nakit takvimi bu tarihe göre hesaplar.'] } : null;
  const kdvBul = (b, kdvOlagan) => {
    const l = [];
    for (const s of b.satirlar || []) {
      const k = +s.kdv || 0;
      if (!KDV_ORAN.has(k)) l.push('"' + (s.aciklama || 'satır') + '" KDV %' + k + ' — yürürlükteki oranlar %0, 1, 10, 20 (eski %8, 18)');
      else if (s.urunId && kdvOlagan.has(s.urunId) && kdvOlagan.get(s.urunId) !== k) l.push('"' + (s.aciklama || 'satır') + '" KDV %' + k + ' — bu ürün önceki belgelerde hep %' + kdvOlagan.get(s.urunId));
    }
    return l.length ? { kural: 'kdv', baslik: 'Beklenmeyen KDV oranı', gerekce: l.concat(['Yanlış oran KDV beyannamesini bozar.']) } : null;
  };
  const kdvOlaganKur = (db, haric) => {
    const say = new Map();
    for (const b of H.etkinBelgeler(db)) { if (b._id === haric) continue; for (const s of b.satirlar || []) if (s.urunId) { const m = say.get(s.urunId) || new Map(); m.set(+s.kdv || 0, (m.get(+s.kdv || 0) || 0) + 1); say.set(s.urunId, m); } }
    const r = new Map();
    for (const [u, m] of say) { const top = [...m.values()].reduce((a, x) => a + x, 0); if (m.size === 1 && top >= 5) r.set(u, [...m.keys()][0]); }
    return r;
  };
  const ileriBul = (b, bugun) => bugun && b.tarih && H.gunFarki(bugun, b.tarih) > A.ESIK.ileriGun
    ? { kural: 'ileri', seviye: 'bilgi', baslik: 'İleri tarihli belge', gerekce: ['Belge tarihi ' + A.tarihYaz(b.tarih) + ' — bugünden ' + H.gunFarki(bugun, b.tarih) + ' gün sonra.', 'Yıl ya da ay yanlış yazılmış olabilir (ör. 2062 yerine 2026).'] } : null;

  const kasaBul = db => {
    const r = [];
    for (const a of (db.hesaplar || []).filter(x => x.tur === 'kasa' && !x.arsiv)) {
      const gun = new Map();
      for (const h of db.hareketler || []) {
        if (h.iptal || !h.tarih) continue;
        const t = H.kurus(h.tutar), e = (h.tur === 'tahsilat' && h.hesapId === a._id ? t : 0) - (h.tur === 'odeme' && h.hesapId === a._id ? t : 0)
          + (h.tur === 'virman' && h.hedefHesapId === a._id && h.hesapId !== a._id ? t : 0) - (h.tur === 'virman' && h.hesapId === a._id && h.hedefHesapId !== a._id ? t : 0);
        if (e) gun.set(h.tarih, (gun.get(h.tarih) || 0) + e);
      }
      let bak = H.kurus(a.acilis);
      for (const t of [...gun.keys()].sort()) {
        bak += gun.get(t);
        if (bak < 0) { r.push({ kural: 'kasa', tablo: 'hesaplar', id: a._id, tarih: t, tutar: bak, baslik: a.ad + ' eksiye düştü',
          gerekce: [A.tarihYaz(t) + ' günü sonunda bakiye ' + (bak / 100).toLocaleString('tr-TR') + ' ₺.', 'Kasada eksi para olamaz: bir tahsilat girilmemiş ya da ödeme yanlış hesaptan yazılmış olabilir.'], hedef: 'hesap/' + a._id }); break; }
      }
    }
    return r;
  };

  A.denetim = (db, bugun, secenek) => {
    const sec = secenek || {}, cariAd = new Map((db.cariler || []).map(c => [c._id, c.ad]));
    const fo = fiyatOrnek(db), to = tutarOrnek(db), ko = kdvOlaganKur(db), r = [];
    for (const b of H.etkinBelgeler(db)) {
      if (sec.bas && b.tarih < sec.bas) continue;
      if (sec.bit && b.tarih > sec.bit) continue;
      const ca = cariAd.get(b.cariId) || 'bu cari';
      const l = [tutarBul(b, to, ca), mukerrerBul(b, db), vadeBul(b), kdvBul(b, ko), ileriBul(b, bugun)];
      const goruldu = new Set();
      for (const s of b.satirlar || []) { const f = fiyatBul(b, s, fo, ca); if (f && !goruldu.has(s.urunId)) { goruldu.add(s.urunId); l.push(f); } }
      for (const x of l) if (x) r.push(Object.assign({ seviye: 'supheli', tablo: 'belgeler', id: b._id, tarih: b.tarih, tutar: H.belgeTutarK(b).toplam, belge: b.no || '', cari: cariAd.get(b.cariId) || '' }, x));
    }
    const cift = new Set();
    const tek = r.filter(x => { if (x.kural !== 'mukerrer') return true; const k = [x.id, x.ikinciId].sort().join('|'); if (cift.has(k)) return false; cift.add(k); return true; });
    return tek.concat(kasaBul(db).filter(x => (!sec.bas || x.tarih >= sec.bas) && (!sec.bit || x.tarih <= sec.bit)))
      .sort((a, b) => (a.seviye === b.seviye ? 0 : a.seviye === 'supheli' ? -1 : 1) || (b.tarih || '').localeCompare(a.tarih || ''));
  };
  A.KURAL_AD = { fiyat: 'Birim fiyat sapması', tutar: 'Tutar sapması', mukerrer: 'Olası mükerrer', vade: 'Vade < tarih', kdv: 'KDV oranı', kasa: 'Eksi kasa', ileri: 'İleri tarih' };

  A.kayitDenetim = (db, b, bugun) => {
    if (!b || b.iptal) return [];
    const d2 = Object.assign({}, db, { belgeler: (db.belgeler || []).filter(x => x._id !== b._id) });
    const ca = ((db.cariler || []).find(c => c._id === b.cariId) || {}).ad || 'bu cari';
    const fo = fiyatOrnek(d2), l = [tutarBul(b, tutarOrnek(d2), ca), mukerrerBul(b, d2), vadeBul(b), kdvBul(b, kdvOlaganKur(d2)), ileriBul(b, bugun)];
    const goruldu = new Set();
    for (const s of b.satirlar || []) { const f = fiyatBul(b, s, fo, ca); if (f && !goruldu.has(s.urunId)) { goruldu.add(s.urunId); l.push(f); } }
    return l.filter(Boolean);
  };

  A.KOVALAR = [['gecikmis', 'Vadesi geçmiş'], ['hafta', 'Bu hafta (7 gün)'], ['ay', '8–30 gün'], ['iki', '31–60 gün'], ['uc', '61–90 gün'], ['sonra', '90 gün sonrası']];
  const kovaOf = (vade, bugun) => { const g = H.gunFarki(bugun, vade || bugun); return g < 0 ? 0 : g <= 7 ? 1 : g <= 30 ? 2 : g <= 60 ? 3 : g <= 90 ? 4 : 5; };
  A.nakitTakvimi = (db, bugun) => {
    const kovalar = A.KOVALAR.map(([ad, baslik]) => ({ ad, baslik, giris: 0, cikis: 0, kalemler: [] }));
    const ekle = (vade, yon, tutar, kalem) => { const k = kovalar[kovaOf(vade, bugun)]; k[yon] += tutar; k.kalemler.push(Object.assign({ vade, yon, tutar }, kalem)); };
    const d = H.dagitim(db), cariAd = id => cariAdi(db, id);
    for (const b of H.etkinBelgeler(db).concat(d.sanal)) {
      const kb = d.kalan.get(b._id) || 0; if (kb <= 0) continue;
      for (const p of H.vadeParcalari(b, kb)) ekle(p.vade, b.tur === 'satis' ? 'giris' : 'cikis', p.kalan, { tur: 'belge', ad: (b.no || (b.devir ? 'Devir' : 'Belge')), cari: cariAd(b.cariId), cariId: b.cariId, belgeId: b.devir ? null : b._id });
    }
    for (const c of H.cekDurumlari(db, bugun)) if (c.acik) ekle(c.vade, c.yon === 'alinan' ? 'giris' : 'cikis', c.kalan, { tur: 'cek', ad: 'Çek ' + ((c.hareket.cek || {}).no || ''), cari: cariAd(c.hareket.cariId), cariId: c.hareket.cariId });
    for (const kd of H.krediDurumlari(db, bugun)) for (const t of kd.taksitler) if (!t.odendi) ekle(t.vade, 'cikis', H.kurus(t.toplam), { tur: 'kredi', ad: (kd.kredi.ad || 'Kredi') + ' taksiti', cari: '' });
    const nakit = H.ozet(db, bugun).nakit;
    let bak = nakit;
    for (const k of kovalar) { k.kalemler.sort((a, b) => (a.vade || '').localeCompare(b.vade || '')); bak += k.giris - k.cikis; k.bakiye = bak; }
    return { nakit, kovalar };
  };
  const ceyrek = (l, p) => { const s = l.slice().sort((a, b) => a - b); if (!s.length) return 0; const i = (s.length - 1) * p, a = Math.floor(i); return Math.round(s[a] + (s[Math.min(a + 1, s.length - 1)] - s[a]) * (i - a)); };
  A.ongoru = (db, bugun, ileri) => {
    ileri = ileri || 3;
    const buAy = bugun.slice(0, 7), gecmis = [];
    for (let i = 12; i >= 1; i--) gecmis.push(H.ayEkle(buAy, -i));
    const yillar = new Map(), gg = ay => { const y = ay.slice(0, 4); if (!yillar.has(y)) yillar.set(y, H.gelirGider(db, y)); const g = yillar.get(y), i = +ay.slice(5) - 1;
      return { satis: g.toplam.satis[i] + g.toplam.digerGelir[i], gider: g.toplam.alis[i] + g.toplam.giderler[i] }; };
    const na = H.nakitAkisi(db, bugun, 13, 0), nm = new Map(na.map(s => [s.ay, s]));
    const seri = gecmis.map(ay => Object.assign({ ay, giris: (nm.get(ay) || {}).giris || 0, cikis: (nm.get(ay) || {}).cikis || 0 }, gg(ay)));
    while (seri.length && !seri[0].satis && !seri[0].gider && !seri[0].giris && !seri[0].cikis) seri.shift();
    if (seri.length < 3) return { yeterli: false, ay: seri.length, aylar: [] };
    const aylar = [];
    for (let i = 1; i <= ileri; i++) {
      const ay = H.ayEkle(buAy, i - 1), gyAy = H.ayEkle(ay, -12), gy = seri.find(x => x.ay === gyAy);
      const ar = k => { const l = seri.map(x => x[k]); let alt = ceyrek(l, 0.25), ust = ceyrek(l, 0.75); if (gy) { alt = Math.min(alt, gy[k]); ust = Math.max(ust, gy[k]); } return { alt, ust, orta: ceyrek(l, 0.5) }; };
      aylar.push({ ay, satis: ar('satis'), gider: ar('gider'), giris: ar('giris'), cikis: ar('cikis'), gecenYil: !!gy });
    }
    return { yeterli: true, ay: seri.length, aylar };
  };

  A.cariRiskleri = (db, bugun) => {
    const d = H.dagitim(db), dur = H.cariDurumlari(db, bugun), cekler = H.cekDurumlari(db, bugun), r = [];
    const enEskiGecikme = new Map(), ilkBelge = new Map(), belgeSay = new Map(), sonTahsil = new Map();
    for (const b of H.etkinBelgeler(db).concat(d.sanal)) {
      if (b.tur !== 'satis' || !b.cariId) continue;
      if (!b.devir) { belgeSay.set(b.cariId, (belgeSay.get(b.cariId) || 0) + 1); if (!ilkBelge.has(b.cariId) || b.tarih < ilkBelge.get(b.cariId)) ilkBelge.set(b.cariId, b.tarih); }
      const k = d.kalan.get(b._id) || 0; if (k <= 0) continue;
      for (const p of H.vadeParcalari(b, k)) if (p.vade < bugun) { const g = H.gunFarki(p.vade, bugun); if (g > (enEskiGecikme.get(b.cariId) || 0)) enEskiGecikme.set(b.cariId, g); }
    }
    for (const h of db.hareketler || []) if (!h.iptal && h.tur === 'tahsilat' && h.cariId && h.tarih > (sonTahsil.get(h.cariId) || '')) sonTahsil.set(h.cariId, h.tarih);
    for (const c of (db.cariler || []).filter(x => !x.arsiv && x.tur !== 'tedarikci' && x.tur !== 'personel')) {
      const x = dur.get(c._id) || { bakiye: 0, gecikmisToplam: 0 }, n = belgeSay.get(c._id) || 0;
      if (!n && x.bakiye <= 0) continue;
      const g = [], rozet = [];
      let puan = 0;
      const ekle = (p, ad, acik) => { puan += p; g.push({ puan: p, ad, acik }); };
      const gun = enEskiGecikme.get(c._id) || 0;
      if (x.gecikmisToplam > 0) {
        ekle(gun > 90 ? 3 : gun > 30 ? 2 : 1, 'Gecikme ' + gun + ' gün', 'Vadesi geçmiş ' + (x.gecikmisToplam / 100).toLocaleString('tr-TR') + ' ₺; en eski ' + gun + ' gün gecikti (1-30 gün +1, 31-90 +2, 90+ +3).');
        if (x.bakiye > 0 && x.gecikmisToplam / x.bakiye >= 0.5) ekle(1, 'Borcunun yarısı gecikmiş', '%' + Math.round(x.gecikmisToplam * 100 / x.bakiye) + ' gecikmiş.');
      }
      const oo = H.ortalamaOdeme(db, c._id);
      if (oo && oo.adet >= 3 && oo.gun > 45) { ekle(1, 'Ortalama ' + oo.gun + ' günde öder', oo.adet + ' ödemenin ortalaması 45 günü geçiyor.'); rozet.push('Geç öder'); }
      const kars = cekler.filter(k => k.hareket.cariId === c._id && (k.durum === 'karsiliksiz' || (k.kapanislar || []).some(y => y.cekDurum === 'karsiliksiz'))).length;
      if (kars) { ekle(3 * Math.min(kars, 2), kars + ' karşılıksız çek', 'Karşılıksız / iade çek geçmişi.'); rozet.push('Karşılıksız çek'); }
      const lim = H.kurus(c.riskLimit || 0);
      if (lim > 0 && x.bakiye > lim) { ekle(2, 'Risk limiti aşıldı', 'Borç ' + (x.bakiye / 100).toLocaleString('tr-TR') + ' ₺ > limit ' + (lim / 100).toLocaleString('tr-TR') + ' ₺.'); rozet.push('Limit aşımı'); }
      else if (lim > 0 && x.bakiye > lim * 0.8) ekle(1, 'Limitin %80\'i doldu', 'Borç limitin %' + Math.round(x.bakiye * 100 / lim) + '\'i.');
      const st = sonTahsil.get(c._id);
      if (x.bakiye > 0 && (!st || H.gunFarki(st, bugun) > 90)) ekle(1, st ? 'Son tahsilat ' + H.gunFarki(st, bugun) + ' gün önce' : 'Hiç tahsilat yok', 'Açık borcu varken 90 günü aşkın süredir ödeme gelmedi.');
      const ilk = ilkBelge.get(c._id);
      if (ilk && H.gunFarki(ilk, bugun) >= 365 && n >= 6 && gun <= 30 && !kars) rozet.push('Sadık (1 yıl+)');
      if (ilk && H.gunFarki(ilk, bugun) < 60) rozet.push('Yeni');
      if (!x.gecikmisToplam && oo && oo.adet >= 3 && oo.gun <= 15) rozet.push('Hızlı öder');
      r.push({ cari: c, bakiye: x.bakiye, gecikmis: x.gecikmisToplam || 0, puan, sinif: puan >= 4 ? 'yüksek' : puan >= 2 ? 'orta' : 'düşük', gerekce: g, rozetler: rozet });
    }
    return r.sort((a, b) => b.puan - a.puan || b.gecikmis - a.gecikmis || b.bakiye - a.bakiye);
  };

  A.tahsilatEslestir = (db, bugun, gun) => {
    gun = gun || 30;
    const t = A.nakitTakvimi(db, bugun), sinir = H.gunEkle(bugun, gun);
    let giris = 0, cikis = 0;
    const aday = new Map(), risk = new Map(A.cariRiskleri(db, bugun).map(x => [x.cari._id, x]));
    for (const k of t.kovalar) for (const x of k.kalemler) {
      if (x.yon === 'cikis') { if (x.vade <= sinir) cikis += x.tutar; continue; }
      if (x.vade >= bugun && x.vade <= sinir) giris += x.tutar;
      if (x.vade <= sinir && x.cariId) {
        const a = aday.get(x.cariId) || { cariId: x.cariId, cari: x.cari, gecikmis: 0, yakin: 0, tutar: 0 };
        if (x.vade < bugun) a.gecikmis += x.tutar; else a.yakin += x.tutar; a.tutar += x.tutar; aday.set(x.cariId, a);
      }
    }
    const acik = t.nakit + giris - cikis;
    const l = [...aday.values()].map(a => Object.assign(a, { risk: (risk.get(a.cariId) || {}).sinif || 'düşük', puan: (risk.get(a.cariId) || {}).puan || 0 }))
      .sort((a, b) => (b.gecikmis > 0) - (a.gecikmis > 0) || a.puan - b.puan || b.tutar - a.tutar);
    let kalan = acik < 0 ? -acik : 0, kum = 0;
    for (const a of l) { kum += a.gecikmis; a.kumulatif = kum; a.yeter = acik < 0 && kum >= kalan; }
    return { gun, nakit: t.nakit, giris, cikis, acik, oneriler: l, kapaniyor: acik >= 0 || kum >= kalan };
  };

  A.kapanisListesi = (db, ay, bugun, dis) => {
    dis = dis || {};
    const bas = ayBas(ay), bit = aySon(ay), m = [];
    const madde = (ad, durum, ne, hedef, sayi) => m.push({ ad, durum, ne, hedef, sayi });
    const den = A.denetim(db, bugun, { bas, bit });
    madde('Veri denetimi', den.length ? 'bak' : 'tamam', den.length ? den.length + ' şüpheli kayıt — tek tek açıp doğrulayın ya da düzeltin (kayıtlar kendiliğinden değişmez).' : 'Bu ayın kayıtlarında şüpheli bulgu yok.', 'raporlar/denetim', den.length);
    const o = H.ozet(db, bugun);
    madde('Vadesi geçmiş alacaklar', o.alacakGecikmis ? 'bak' : 'tamam', o.alacakGecikmis ? (o.alacakGecikmis / 100).toLocaleString('tr-TR') + ' ₺ gecikmiş — toplu hatırlatma gönderin, Tahsilat Eşleştirme sırasına göre arayın.' : 'Gecikmiş alacak yok.', 'pano');
    madde('Vadesi geçmiş borçlar', o.borcGecikmis ? 'bak' : 'tamam', o.borcGecikmis ? (o.borcGecikmis / 100).toLocaleString('tr-TR') + ' ₺ gecikmiş borç — ödeyin ya da tedarikçiyle yeni vade konuşun.' : 'Gecikmiş borç yok.', 'pano/odeme');
    const tekrar = H.tekrarZamaniGelen ? H.tekrarZamaniGelen(db.tekrarlar || [], bugun) : [];
    madde('Tekrarlayan kayıtlar (kira, abonelik…)', tekrar.length ? 'bak' : 'tamam', tekrar.length ? tekrar.length + ' tekrarlayan kaydın zamanı geldi — Güncel Durum → Yapılacaklar\'dan oluşturun.' : 'Zamanı gelen tekrarlayan kayıt yok.', 'durum', tekrar.length);
    const katsiz = H.etkinBelgeler(db).filter(b => b.tur === 'gider' && !H.alisMi(b) && !b.kategori && b.tarih >= bas && b.tarih <= bit).length;
    madde('Kategorisiz giderler', katsiz ? 'bak' : 'tamam', katsiz ? katsiz + ' giderde kategori yok — gider dağılımı ve bütçe için kategori seçin.' : 'Bütün giderlerde kategori var.', 'giderler', katsiz);
    const eksiKasa = kasaBul(db).filter(x => x.tarih <= bit);
    madde('Kasa eksiye düşmüş mü', eksiKasa.length ? 'bak' : 'tamam', eksiKasa.length ? eksiKasa.map(x => x.baslik + ' (' + A.tarihYaz(x.tarih) + ')').join(' · ') + ' — eksik girilen tahsilatı bulun.' : 'Kasa hiçbir gün eksiye düşmemiş.', 'kasa', eksiKasa.length);
    const cekGec = H.cekDurumlari(db, bugun).filter(c => c.acik && c.yon === 'alinan' && c.vade < bugun).length;
    madde('Vadesi geçmiş portföy çekleri', cekGec ? 'bak' : 'tamam', cekGec ? cekGec + ' çekin vadesi geçti ama portföyde — tahsile verin ya da karşılıksız işaretleyin.' : 'Vadesi geçmiş portföy çeki yok.', 'cekler', cekGec);
    if (dis.eBekleyen != null) madde('Gönderilmemiş e-Fatura / e-Arşiv', dis.eBekleyen ? 'bak' : 'tamam', dis.eBekleyen ? dis.eBekleyen + ' satış faturası gönderilmeyi bekliyor — e-Arşiv 7 gün içinde gönderilmeli.' : 'Bekleyen e-belge yok.', 'edonusum/bekleyen', dis.eBekleyen);
    const kdv = H.kdvOzet(db, ay.slice(0, 4))[+ay.slice(5) - 1];
    madde('KDV', 'bilgi', (kdv.fark >= 0 ? 'Ödenecek KDV ' : 'Devreden KDV ') + (Math.abs(kdv.fark) / 100).toLocaleString('tr-TR') + ' ₺ — beyanname sonraki ayın 28\'ine kadar.', 'raporlar/kdv');
    madde('Kasa sayımı', 'el', 'Kasadaki parayı sayın; programdaki kasa bakiyesiyle aynı olmalı. Fark varsa eksik kaydı arayın.', 'kasa');
    madde('Banka ekstresi', 'el', 'Ay sonu banka ekstresini yükleyip eşleştirin (Kasa & Banka → Ekstre); masraf ve faizleri işleyin.', 'kasa');
    if ((db.demirbaslar || []).some(x => !x.iptal) && ay.slice(5) === '12') madde('Amortisman', 'el', 'Yıl sonu: demirbaş amortismanını kaydedin (Demirbaş → amortisman).', 'demirbas');
    const kilit = (db.ayar && db.ayar.kilitTarih) || '';
    madde('Dönem kilidi', kilit >= bit ? 'tamam' : 'bak', kilit >= bit ? 'Ay kilitli (' + A.tarihYaz(kilit) + ').' : 'Kontroller bitince ayı kilitleyin (Ayarlar → Belge & Fatura → dönem kilidi) — sonradan değişiklik olmasın.', 'ayarlar');
    if (dis.sonYedek != null) madde('Yedek', dis.sonYedek && H.gunFarki(dis.sonYedek, bugun) <= 7 ? 'tamam' : 'bak', dis.sonYedek ? 'Son yedek ' + A.tarihYaz(dis.sonYedek) + (H.gunFarki(dis.sonYedek, bugun) > 7 ? ' — bir haftadan eski, yedek alın.' : '.') : 'Yedek bilgisi yok — yedek alın.', 'ayarlar/veri/yedek');
    return m;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = A;
  else kok.AKILLI = A;
})(typeof window !== 'undefined' ? window : globalThis);
