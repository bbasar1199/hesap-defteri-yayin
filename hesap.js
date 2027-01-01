'use strict';
(function (kok) {
  const H = {};

  H.kurus = n => { n = +n || 0; return Math.round(n * 100 + (n > 0 ? 1e-7 : n < 0 ? -1e-7 : 0)); };
  H.yuv = n => H.kurus(n) / 100;

  H.satirTutar = s => {
    const m = +s.miktar || 0, f = +s.fiyat || 0, k = +s.kdv || 0, i = Math.min(Math.max(+s.isk || 0, 0), 100);
    const ham = H.kurus(m * f), isk = Math.round(ham * i / 100);
    if (s.dahil) {
      const brut = ham - isk;
      const net = Math.round(brut * 100 / (100 + k));
      return { net, kdv: brut - net, toplam: brut, ham, isk };
    }
    const net = ham - isk;
    const kdv = Math.round(net * k / 100);
    return { net, kdv, toplam: net + kdv, ham, isk };
  };
  H.satirTevkifat = (s, oran) => oran ? Math.round(H.satirTutar(s).kdv * oran / 100) : 0;
  H.dovizli = b => !!(b && b.paraBirimi && b.paraBirimi !== 'TRY' && +b.kur > 0);
  H.belgeTutarK = b => {
    let net = 0, kdv = 0, tevk = 0;
    const oran = b && b.tevkifatKod ? (+b.tevkifatOran || 0) : 0;
    for (const s of (b && b.satirlar) || []) { const t = H.satirTutar(s); net += t.net; kdv += t.kdv; tevk += oran ? Math.round(t.kdv * oran / 100) : 0; }
    const r = { net, kdv, tevk, brut: net + kdv, toplam: net + kdv - tevk };
    if (b && b.altTur === 'smm') {
      const o = +((b.kesinti || {}).stopaj) || 0, st = Math.round(net * o / 100);
      r.kesintiler = { stopaj: st }; r.kesinti = st; r.toplam = net + kdv - tevk - st;
      return r;
    }
    if (b && b.altTur === 'mustahsil') {   // MÜSTAHSİL MAKBUZU: KDV yok; stopaj / Bağ-Kur / borsa brütten kesilir, müstahsile kalan = toplam
      r.kesintiler = {}; r.kesinti = 0;
      for (const [k] of H.MM_KESINTI) { const o = +((b.kesinti || {})[k]) || 0, t = Math.round(net * o / 100); r.kesintiler[k] = t; r.kesinti += t; }
      r.toplam = net + kdv - r.kesinti;
      return r;
    }
    if (!H.dovizli(b)) return r;
    const k = +b.kur, tl = x => Math.round(x * k);
    const n = tl(net), v = tl(kdv), t = tl(tevk);
    return { net: n, kdv: v, tevk: t, brut: n + v, toplam: n + v - t, doviz: r, pb: b.paraBirimi, kur: k };
  };
  H.MM_KESINTI = [['stopaj', 'GV STOPAJI', '0003', 2], ['bagkur', 'BAĞKUR PRİM KESİNTİSİ', '9040', 0], ['borsa', 'BORSA TESCİL', '9077', 0]];
  H.alisMi = b => !!b && b.tur === 'gider' && (b.altTur === 'alis' || b.altTur === 'mustahsil');
  H.smmMi = b => !!b && b.tur === 'satis' && b.altTur === 'smm';
  H.SMM_STOPAJ = 20;   // GVK 94/2-b serbest meslek kazancı stopajı (alıcı tevkifat yükümlüsüyse)
  H.belgeTutar = b => { const t = H.belgeTutarK(b); return { net: t.net / 100, kdv: t.kdv / 100, toplam: t.toplam / 100 }; };
  H.belgeKdvKirilimTL = b => { const r = H.belgeKdvKirilim(b), k = H.dovizli(b) ? +b.kur : 1; for (const o in r) { r[o].net = Math.round(r[o].net * k); r[o].kdv = Math.round(r[o].kdv * k); } return r; };
  H.belgeKdvKirilim = b => {
    const r = {};
    for (const s of (b && b.satirlar) || []) {
      const t = H.satirTutar(s), k = String(+s.kdv || 0);
      if (!r[k]) r[k] = { net: 0, kdv: 0 };
      r[k].net += t.net; r[k].kdv += t.kdv;
    }
    return r;
  };

  H.etkinBelgeler = db => (db.belgeler || []).filter(b => !b.iptal);
  H.iadeMi = b => b.tur === 'satis' && b.faturaTipi === 'IADE';
  H.sonFiyat = (db, { urunId, cariId, yon, pb, haric }) => {
    if (!urunId || !cariId) return null;
    let en = null;
    for (const b of H.etkinBelgeler(db)) {
      if (b.tur !== yon || b.cariId !== cariId || b._id === haric || H.iadeMi(b) || (b.paraBirimi || '') !== (pb || '')) continue;
      if (en && (b.tarih || '').localeCompare(en.b.tarih || '') < 0) continue;
      const s = (b.satirlar || []).filter(x => x.urunId === urunId && +x.fiyat > 0).pop();
      if (s) en = { b, s };
    }
    if (!en) return null;
    const k = +en.s.kdv || 0, f = +en.s.fiyat;
    return { fiyat: en.s.dahil ? f * 100 / (100 + k) : f, isk: +en.s.isk || 0, birim: en.s.birim || '', tarih: en.b.tarih, no: en.b.no || '' };
  };
  H.listeFiyat = (ayar, u, cari) => {
    const taban = +(u || {}).satisFiyat || 0, l = cari && cari.fiyatListe ? ((ayar || {}).fiyatListeleri || []).find(x => x.id === cari.fiyatListe) : null;
    if (!l) return { fiyat: taban, liste: null };
    const ozel = +((u.fiyatlar || {})[l.id]) || 0;
    return { fiyat: ozel > 0 ? ozel : H.yuv(taban * (1 + (+l.oran || 0) / 100)), liste: l };
  };
  const sipAnahtar = s => s.urunId || String(s.aciklama || '').trim().toLocaleLowerCase('tr-TR');
  H.siparisDurumu = (db, sip) => {
    const faturalar = sip && sip._id ? (db.belgeler || []).filter(b => !b.iptal && b.alisSiparisId === sip._id && b.altTur === 'alis' && !H.iadeMi(b)) : [];
    const gelen = new Map();
    for (const f of faturalar) for (const s of f.satirlar || []) gelen.set(sipAnahtar(s), (gelen.get(sipAnahtar(s)) || 0) + (+s.miktar || 0));
    const satirlar = (sip.satirlar || []).map(s => {
      const istenen = +s.miktar || 0, k = sipAnahtar(s), al = H.mik(Math.min(istenen, Math.max(gelen.get(k) || 0, 0)));
      gelen.set(k, (gelen.get(k) || 0) - al);
      return { satir: s, gelen: al, kalan: H.mik(istenen - al) };
    });
    const durum = sip.durum === 'red' ? 'kapali' : !faturalar.length ? 'acik' : satirlar.some(x => x.kalan > 0) ? 'kismi' : 'geldi';
    return { satirlar, faturalar, durum };
  };
  H.yoldaStok = db => {
    const m = new Map();
    for (const t of db.teklifler || []) {
      if (t.iptal || t.tur !== 'alissiparis') continue;
      const d = H.siparisDurumu(db, t);
      if (d.durum !== 'acik' && d.durum !== 'kismi') continue;
      for (const x of d.satirlar) if (x.satir.urunId && x.kalan > 0) m.set(x.satir.urunId, H.mik((m.get(x.satir.urunId) || 0) + x.kalan));
    }
    return m;
  };
  H.siparisOneri = (db, bugun, { donem = 60, hedef = 30 } = {}) => {
    const dur = H.stokDurumu(db, bugun), bas = H.gunEkle(bugun, -(donem - 1)), satis = new Map(), ilk = new Map(), son = new Map();
    for (const h of H.stokHareketleri(db)) {
      if (!h.tarih || h.tarih > bugun) continue;
      if (!ilk.has(h.urunId)) ilk.set(h.urunId, h.tarih);
      if (h.tur === 'satis' && h.tarih >= bas) satis.set(h.urunId, (satis.get(h.urunId) || 0) - h.miktar);
      if (h.tur === 'alis' && h.miktar > 0) son.set(h.urunId, h);
    }
    const l = [], yolda = H.yoldaStok(db);
    for (const u of (db.urunler || []).filter(H.stokTakipli)) {
      const mevcut = (dur.get(u._id) || { toplam: 0 }).toplam, kritik = +u.kritikStok || 0;
      const gun = Math.max(7, Math.min(donem, ilk.has(u._id) ? H.gunFarki(ilk.get(u._id), bugun) + 1 : donem));
      const gunluk = (satis.get(u._id) || 0) / gun, miktar = Math.ceil(gunluk * hedef + kritik - mevcut - (yolda.get(u._id) || 0) - 1e-9);
      if (!(miktar > 0)) continue;
      const yeter = gunluk > 0 ? Math.max(mevcut, 0) / gunluk : null, a = son.get(u._id);
      l.push({ urun: u, mevcut, gunluk, yeter, miktar, yolda: yolda.get(u._id) || 0, cariId: a ? a.cariId || '' : '', fiyat: H.yuv(a && a.birimMaliyet != null ? a.birimMaliyet : +u.alisFiyat || 0),
        acil: mevcut <= 0 || (yeter != null && yeter < 7) || (kritik > 0 && mevcut <= kritik) });
    }
    return l.sort((x, y) => y.acil - x.acil || (x.yeter == null) - (y.yeter == null) || (x.yeter || 0) - (y.yeter || 0) || x.urun.ad.localeCompare(y.urun.ad, 'tr'));
  };
  H.YON = { satis: 1, gider: -1 };
  H.hareketCariEtki = h => h.tur === 'tahsilat' ? -1 : h.tur === 'odeme' ? 1 : 0;
  H.hareketHesapEtki = (h, hesapId) => {
    const t = H.kurus(h.tutar);
    if (h.tur === 'tahsilat') return h.hesapId === hesapId ? t : 0;
    if (h.tur === 'odeme') return h.hesapId === hesapId ? -t : 0;
    if (h.tur === 'virman') return (h.hedefHesapId === hesapId ? t : 0) - (h.hesapId === hesapId ? t : 0);
    return 0;
  };
  const tarihSirala = (a, b) => (a.tarih || '').localeCompare(b.tarih || '') || (a._d || '').localeCompare(b._d || '');
  const vadeOf = b => b.vade || b.tarih || '';
  H.vadeParcalari = (b, kalanK) => {
    if (!b.taksitler || !b.taksitler.length) return kalanK > 0 ? [{ vade: vadeOf(b), kalan: kalanK }] : [];
    const parca = b.taksitler.map(t => ({ vade: t.vade || vadeOf(b), tutar: H.kurus(t.tutar) })).sort((x, y) => x.vade.localeCompare(y.vade));
    const toplam = parca.reduce((s, p) => s + p.tutar, 0);
    let odenen = toplam - kalanK;
    return parca.map(p => { const k = Math.min(p.tutar, Math.max(odenen, 0)); odenen -= k; return { vade: p.vade, kalan: p.tutar - k }; }).filter(p => p.kalan > 0);
  };
  H.acikVade = (b, kalanK) => { const p = H.vadeParcalari(b, kalanK); return p.length ? p[0].vade : vadeOf(b); };
  H.gecikmisK = (b, kalanK, bugun) => H.vadeParcalari(b, kalanK).filter(p => p.vade < bugun).reduce((s, p) => s + p.kalan, 0);
  H.taksitPlani = (toplamK, n, ilkVade, aralikAy) => {
    const p = Math.floor(toplamK / n), r = [];
    for (let i = 0; i < n; i++) {
      const ay = H.ayEkle(ilkVade.slice(0, 7), i * (aralikAy || 1)), gun = +ilkVade.slice(8, 10);
      const ayGun = new Date(Date.UTC(+ay.slice(0, 4), +ay.slice(5, 7), 0)).getUTCDate();
      r.push({ vade: ay + '-' + String(Math.min(gun, ayGun)).padStart(2, '0'), tutar: (i === n - 1 ? toplamK - p * (n - 1) : p) / 100 });
    }
    return r;
  };

  H.dagitim = db => {
    const belgeler = H.etkinBelgeler(db);
    const byId = new Map(belgeler.map(b => [b._id, b]));
    const kalan = new Map();
    for (const b of belgeler) kalan.set(b._id, H.belgeTutarK(b).toplam);
    const sanal = [];
    for (const c of db.cariler || []) {
      const a = H.kurus(c.acilis);
      if (!a) continue;
      const s = { _id: 'devir:' + c._id, tur: a > 0 ? 'satis' : 'gider', cariId: c._id, no: 'Devir', aciklama: 'Açılış bakiyesi',
        tarih: c.acilisTarih || '2000-01-01', vade: c.acilisTarih || '2000-01-01', devir: true, toplamK: Math.abs(a) };
      sanal.push(s); byId.set(s._id, s); kalan.set(s._id, Math.abs(a));
    }
    const serbest = [];
    const hareketler = (db.hareketler || []).filter(h => !h.iptal && (h.tur === 'tahsilat' || h.tur === 'odeme')).sort(tarihSirala);
    for (const h of hareketler) {
      let t = H.kurus(h.tutar);
      const b = h.belgeId ? byId.get(h.belgeId) : null;
      if (b && ((h.tur === 'tahsilat' && b.tur === 'satis') || (h.tur === 'odeme' && b.tur === 'gider'))) {
        const d = Math.min(Math.max(kalan.get(b._id), 0), t);
        kalan.set(b._id, kalan.get(b._id) - d); t -= d;
      }
      if (t > 0 && h.cariId) serbest.push({ cariId: h.cariId, tur: h.tur, t });
    }
    const acikListe = {};   // cariId|tur → vadeye göre sıralı belgeler
    for (const b of belgeler.concat(sanal)) {
      if (!b.cariId) continue;
      const k = b.cariId + '|' + b.tur;
      (acikListe[k] = acikListe[k] || []).push(b);
    }
    for (const k in acikListe) acikListe[k].sort((a, b) => vadeOf(a).localeCompare(vadeOf(b)) || (a.tarih || '').localeCompare(b.tarih || ''));
    const avans = new Map(), sira = {};   // sira: listenin başındaki kapanmış belgeler bir daha taranmaz (kalan yalnız azalır → sonuç aynı)
    for (const s of serbest) {
      const lk = s.cariId + '|' + (s.tur === 'tahsilat' ? 'satis' : 'gider'), liste = acikListe[lk] || [];
      for (let i = sira[lk] || 0; i < liste.length && s.t > 0; i++) {
        const b = liste[i], k = kalan.get(b._id);
        if (k <= 0) { if (i === (sira[lk] || 0)) sira[lk] = i + 1; continue; }
        const d = Math.min(k, s.t);
        kalan.set(b._id, k - d); s.t -= d;
      }
      if (s.t > 0) {
        const a = avans.get(s.cariId) || { tahsilat: 0, odeme: 0 };
        a[s.tur] += s.t; avans.set(s.cariId, a);
      }
    }
    return { kalan, sanal, avans };
  };

  H.belgeDurum = (toplamK, kalanK, vade, bugun) => {
    const durum = kalanK <= 0 ? 'odendi' : kalanK < toplamK ? 'kismi' : 'acik';
    return { durum, gecikti: kalanK > 0 && !!vade && vade < bugun };
  };

  H.cariBakiyeleri = db => {
    const m = new Map();
    const ekle = (id, t) => { if (id) m.set(id, (m.get(id) || 0) + t); };
    for (const c of db.cariler || []) ekle(c._id, H.kurus(c.acilis));
    for (const b of H.etkinBelgeler(db)) ekle(b.cariId, H.YON[b.tur] * H.belgeTutarK(b).toplam);
    for (const h of db.hareketler || []) if (!h.iptal) ekle(h.cariId, H.hareketCariEtki(h) * H.kurus(h.tutar));
    return m;
  };
  H.hesapBakiyeleri = db => {
    const m = new Map();
    for (const a of db.hesaplar || []) m.set(a._id, H.kurus(a.acilis));
    const ekle = (id, x) => { if (id && m.has(id)) m.set(id, m.get(id) + x); };
    for (const h of db.hareketler || []) {
      if (h.iptal) continue;
      const t = H.kurus(h.tutar);
      if (h.tur === 'tahsilat') ekle(h.hesapId, t);
      else if (h.tur === 'odeme') ekle(h.hesapId, -t);
      else if (h.tur === 'virman' && h.hesapId !== h.hedefHesapId) { ekle(h.hesapId, -t); ekle(h.hedefHesapId, t); }
    }
    return m;
  };

  H.CEK_HESAP = ['cekAlinan', 'cekVerilen'];
  H.nakitHesapMi = a => !!a && !H.CEK_HESAP.includes(a.tur) && a.tur !== 'kredi';
  H.cekDurumlari = (db, bugun) => {
    const hesap = new Map((db.hesaplar || []).map(a => [a._id, a]));
    const kapanislar = new Map();
    for (const h of db.hareketler || []) if (!h.iptal && h.cekId) { if (!kapanislar.has(h.cekId)) kapanislar.set(h.cekId, []); kapanislar.get(h.cekId).push(h); }
    const r = [];
    for (const h of db.hareketler || []) {
      if (h.iptal || !h.cek) continue;
      const a = hesap.get(h.hesapId);
      const yon = a && a.tur === 'cekVerilen' ? 'verilen' : 'alinan';
      const ks = (kapanislar.get(h._id) || []).slice().sort((x, y) => (x.tarih || '').localeCompare(y.tarih || ''));
      const tutar = H.kurus(h.tutar), kapatilan = ks.reduce((t, k) => t + H.kurus(k.tutar), 0), kalan = Math.max(0, tutar - kapatilan);
      const durumOf = k => k.cekDurum || (k.tur === 'virman' ? (yon === 'alinan' ? 'tahsil' : 'odendi') : 'ciro');
      let durum = yon === 'alinan' ? 'portfoy' : 'odenecek';
      if (ks.length) durum = kalan > 0 ? 'kismi' : (new Set(ks.map(durumOf)).size > 1 ? 'karma' : durumOf(ks[ks.length - 1]));
      const acik = kalan > 0;
      r.push({ hareket: h, kapanis: ks.length ? ks[ks.length - 1] : null, kapanislar: ks, yon, durum, acik, vade: h.cek.vade || h.tarih, tutar, kapatilan, kalan,
        gecikti: acik && !!bugun && (h.cek.vade || h.tarih) < bugun });
    }
    return r.sort((x, y) => (x.vade || '').localeCompare(y.vade || ''));
  };

  H.ozet = (db, bugun, vadeGun = 30) => {
    const d = H.dagitim(db);
    const hb = H.hesapBakiyeleri(db);
    const hesaplar = (db.hesaplar || []).filter(a => !a.arsiv).map(a => ({ hesap: a, bakiye: hb.get(a._id) || 0 }));
    const cekler = H.cekDurumlari(db, bugun).filter(c => c.acik);
    const r = { hesaplar, nakit: hesaplar.filter(x => H.nakitHesapMi(x.hesap)).reduce((t, x) => t + x.bakiye, 0), alacak: 0, alacakGecikmis: 0, borc: 0, borcGecikmis: 0,
      ayGelir: 0, ayGider: 0, aySatis: 0, ayDigerGelir: 0, ayAlis: 0, yaklasan: [],
      cekPortfoy: cekler.filter(c => c.yon === 'alinan').reduce((t, c) => t + c.kalan, 0),
      cekBorc: cekler.filter(c => c.yon === 'verilen').reduce((t, c) => t + c.kalan, 0),
      cekYaklasan: cekler.filter(c => c.vade <= H.gunEkle(bugun, 30)) };
    const ay = bugun.slice(0, 7);
    const sinir = vadeGun == null ? null : H.gunEkle(bugun, vadeGun);
    for (const b of H.etkinBelgeler(db).concat(d.sanal)) {
      const k = d.kalan.get(b._id) || 0;
      if (!b.devir && (b.tarih || '').slice(0, 7) === ay) {
        const net = H.belgeTutarK(b).net;
        if (H.iadeMi(b)) r.ayAlis -= net;
        else if (b.tur === 'satis') { r.ayGelir += net; if (b.altTur === 'gelir') r.ayDigerGelir += net; else r.aySatis += net; }
        else if (H.alisMi(b)) r.ayAlis += net; else r.ayGider += net;
      }
      if (k <= 0) continue;
      const gecK = H.gecikmisK(b, k, bugun);
      if (b.tur === 'satis') { r.alacak += k; r.alacakGecikmis += gecK; } else { r.borc += k; r.borcGecikmis += gecK; }
      for (const p of H.vadeParcalari(b, k)) if (!sinir || p.vade <= sinir) r.yaklasan.push({ belge: b, kalan: p.kalan, vade: p.vade, gecikti: p.vade < bugun });
    }
    r.yaklasan.sort((a, b) => a.vade.localeCompare(b.vade));
    r.krediBorc = 0; r.krediYaklasan = [];
    for (const kd of H.krediDurumlari(db, bugun)) { r.krediBorc += kd.kalanAnapara; for (const t of kd.taksitler) if (!t.odendi && t.vade <= sinir) r.krediYaklasan.push({ kredi: kd.kredi, taksit: t, gecikti: t.vade < bugun }); }
    r.krediYaklasan.sort((a, b) => a.taksit.vade.localeCompare(b.taksit.vade));
    return r;
  };

  H.gunEkle = (t, g) => {
    const d = new Date(t + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + g);
    return d.toISOString().slice(0, 10);
  };
  H.ayEkle = (ay, n) => {   // 'YYYY-MM'
    let y = +ay.slice(0, 4), m = +ay.slice(5, 7) - 1 + n;
    y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
    return y + '-' + String(m + 1).padStart(2, '0');
  };

  H.cariEkstre = (db, cariId, bas, bit) => {
    const c = (db.cariler || []).find(x => x._id === cariId);
    const olaylar = [];
    if (c && H.kurus(c.acilis)) {
      const a = H.kurus(c.acilis);
      olaylar.push({ tarih: c.acilisTarih || '2000-01-01', islem: 'Açılış', no: '', aciklama: 'Açılış bakiyesi', borc: a > 0 ? a : 0, alacak: a < 0 ? -a : 0, sira: 0 });
    }
    for (const b of H.etkinBelgeler(db)) {
      if (b.cariId !== cariId) continue;
      const t = H.belgeTutarK(b).toplam;
      olaylar.push({ tarih: b.tarih, islem: b.tur === 'satis' ? 'Satış' : 'Gider / Alış', no: b.no || '', aciklama: b.aciklama || b.kategori || '',
        vade: b.vade || '', borc: b.tur === 'satis' ? t : 0, alacak: b.tur === 'gider' ? t : 0, kaynak: { tablo: 'belgeler', id: b._id }, sira: 1, _d: b._d });
    }
    for (const h of db.hareketler || []) {
      if (h.iptal || h.cariId !== cariId || (h.tur !== 'tahsilat' && h.tur !== 'odeme')) continue;
      const t = H.kurus(h.tutar);
      olaylar.push({ tarih: h.tarih, islem: h.tur === 'tahsilat' ? 'Tahsilat' : 'Ödeme', no: h.no || '', aciklama: h.aciklama || '',
        borc: h.tur === 'odeme' ? t : 0, alacak: h.tur === 'tahsilat' ? t : 0, kaynak: { tablo: 'hareketler', id: h._id }, sira: 2, _d: h._d });
    }
    olaylar.sort((a, b) => (a.tarih || '').localeCompare(b.tarih || '') || a.sira - b.sira || (a._d || '').localeCompare(b._d || ''));
    let bakiye = 0, devir = 0;
    const satirlar = [];
    for (const o of olaylar) {
      bakiye += o.borc - o.alacak;
      if (bas && o.tarih < bas) { devir = bakiye; continue; }
      if (bit && o.tarih > bit) continue;
      o.bakiye = bakiye; satirlar.push(o);
    }
    const borc = satirlar.reduce((t, o) => t + o.borc, 0), alacak = satirlar.reduce((t, o) => t + o.alacak, 0);
    return { devir, satirlar, borc, alacak, son: devir + borc - alacak };
  };

  H.hesapEkstre = (db, hesapId, bas, bit) => {
    const a = (db.hesaplar || []).find(x => x._id === hesapId);
    let bakiye = a ? H.kurus(a.acilis) : 0, devir = bakiye;
    const satirlar = [];
    const liste = (db.hareketler || []).filter(h => !h.iptal && (h.hesapId === hesapId || h.hedefHesapId === hesapId)).sort(tarihSirala);
    for (const h of liste) {
      const e = H.hareketHesapEtki(h, hesapId);
      bakiye += e;
      if (bas && h.tarih < bas) { devir = bakiye; continue; }
      if (bit && h.tarih > bit) continue;
      satirlar.push({ hareket: h, tarih: h.tarih, giris: e > 0 ? e : 0, cikis: e < 0 ? -e : 0, bakiye });
    }
    const giris = satirlar.reduce((t, s) => t + s.giris, 0), cikis = satirlar.reduce((t, s) => t + s.cikis, 0);
    return { devir, satirlar, giris, cikis, son: devir + giris - cikis };
  };

  H.gelirGider = (db, yil) => {
    const r = { gelir: {}, gider: {}, toplamGelir: Array(12).fill(0), toplamGider: Array(12).fill(0),
      satis: {}, digerGelir: {}, alis: {}, giderler: {},
      toplam: { satis: Array(12).fill(0), digerGelir: Array(12).fill(0), alis: Array(12).fill(0), giderler: Array(12).fill(0) } };
    for (const b of H.etkinBelgeler(db)) {
      if ((b.tarih || '').slice(0, 4) !== String(yil)) continue;
      const ay = +b.tarih.slice(5, 7) - 1, net = H.belgeTutarK(b).net;
      const gelir = b.tur === 'satis' && !H.iadeMi(b), isaret = H.iadeMi(b) ? -1 : 1;
      const grup = gelir ? r.gelir : r.gider;
      const kat = H.iadeMi(b) ? 'İadeler (giderden düşülen)' : (b.kategori || (b.tur === 'satis' ? (b.altTur === 'gelir' ? 'Diğer Gelir' : 'Satış (kategorisiz)') : (H.alisMi(b) ? 'Alış (kategorisiz)' : 'Diğer Gider')));
      (grup[kat] = grup[kat] || Array(12).fill(0))[ay] += isaret * net;
      (gelir ? r.toplamGelir : r.toplamGider)[ay] += isaret * net;
      const bolum = b.tur === 'satis' ? (H.iadeMi(b) ? 'alis' : b.altTur === 'gelir' ? 'digerGelir' : 'satis') : (H.alisMi(b) ? 'alis' : 'giderler');
      const bkat = H.iadeMi(b) ? 'İadeler (alıştan düşülen)' : kat;
      (r[bolum][bkat] = r[bolum][bkat] || Array(12).fill(0))[ay] += isaret * net;
      r.toplam[bolum][ay] += isaret * net;
    }
    return r;
  };

  H.nakitAkisi = (db, bugun, geri, ileri, senaryo) => {
    const sn = senaryo || {}, kaydir = (vade, giris) => { const g = +(giris ? sn.tahsilatGecikme : sn.odemeErteleme) || 0; return g && vade ? H.gunEkle(vade, g) : vade; };
    const buAy = bugun.slice(0, 7), aylar = [];
    for (let i = -geri; i <= ileri; i++) aylar.push(H.ayEkle(buAy, i));
    const idx = new Map(aylar.map((a, i) => [a, i]));
    const satir = aylar.map(ay => ({ ay, giris: 0, cikis: 0, planGiris: 0, planCikis: 0, net: 0, bakiye: 0 }));
    const hesap = new Map((db.hesaplar || []).map(a => [a._id, a]));
    const nakit = id => H.nakitHesapMi(hesap.get(id));
    let oncesi = (db.hesaplar || []).filter(H.nakitHesapMi).reduce((t, a) => t + H.kurus(a.acilis), 0);
    for (const h of db.hareketler || []) {
      if (h.iptal) continue;
      const tt = H.kurus(h.tutar);
      const t = h.tur === 'tahsilat' ? (nakit(h.hesapId) ? tt : 0) : h.tur === 'odeme' ? (nakit(h.hesapId) ? -tt : 0)
        : h.tur === 'virman' ? (nakit(h.hedefHesapId) ? tt : 0) - (nakit(h.hesapId) ? tt : 0) : 0;
      if (!t) continue;
      const ay = (h.tarih || '').slice(0, 7);
      if (ay < aylar[0]) { oncesi += t; continue; }
      const i = idx.get(ay);
      if (i === undefined) continue;   // ileri tarihli gerçek hareket pencerenin dışında
      if (t > 0) satir[i].giris += t; else satir[i].cikis -= t;
    }
    const d = H.dagitim(db);
    for (const b of H.etkinBelgeler(db).concat(d.sanal)) {
      const kb = d.kalan.get(b._id) || 0;
      if (kb <= 0) continue;
      for (const p of H.vadeParcalari(b, kb)) {   // taksitli belgede her taksit kendi ayına
        const k = p.kalan;
        let ay = kaydir(p.vade, b.tur === 'satis').slice(0, 7);
        if (ay < buAy) ay = buAy;
        const i = idx.get(ay);
        if (i === undefined) continue;
        if (b.tur === 'satis') satir[i].planGiris += k; else satir[i].planCikis += k;
      }
    }
    for (const c of H.cekDurumlari(db)) {
      if (!c.acik) continue;
      let ay = (kaydir(c.vade, c.yon === 'alinan') || '').slice(0, 7);
      if (ay < buAy) ay = buAy;
      const i = idx.get(ay);
      if (i === undefined) continue;
      if (c.yon === 'alinan') satir[i].planGiris += c.kalan; else satir[i].planCikis += c.kalan;
    }
    for (const kd of H.krediDurumlari(db)) for (const t of kd.taksitler) {
      if (t.odendi) continue;
      let ay = (kaydir(t.vade, false) || '').slice(0, 7); if (ay < buAy) ay = buAy;
      const i = idx.get(ay); if (i !== undefined) satir[i].planCikis += H.kurus(t.toplam);
    }
    for (const t of H.tekrarBeklenen(db, bugun, aylar[aylar.length - 1] + '-31')) {
      let ay = (kaydir(t.vade, t.giris) || '').slice(0, 7); if (ay < buAy) ay = buAy;
      const i = idx.get(ay); if (i !== undefined) { if (t.giris) satir[i].planGiris += t.tutar; else satir[i].planCikis += t.tutar; }
    }
    let bakiye = oncesi;
    for (const s of satir) {
      s.net = s.giris - s.cikis + s.planGiris - s.planCikis;
      bakiye += s.net; s.bakiye = bakiye;
    }
    return satir;
  };

  H.kdvOzet = (db, yil) => {
    const aylar = Array.from({ length: 12 }, (_, i) => ({ ay: i + 1, satisMatrah: 0, hesaplanan: 0, giderMatrah: 0, indirilecek: 0, tevkifatSatis: 0, tevkifat2: 0, fark: 0 }));
    for (const b of H.etkinBelgeler(db)) {
      if ((b.tarih || '').slice(0, 4) !== String(yil)) continue;
      const a = aylar[+b.tarih.slice(5, 7) - 1], t = H.belgeTutarK(b);
      if (H.iadeMi(b)) { a.giderMatrah -= t.net; a.indirilecek -= t.kdv; }
      else if (b.tur === 'satis') { a.satisMatrah += t.net; a.hesaplanan += t.kdv; a.tevkifatSatis += t.tevk; } else { a.giderMatrah += t.net; a.indirilecek += t.kdv; a.tevkifat2 += t.tevk; }
    }
    for (const a of aylar) a.fark = a.hesaplanan - a.tevkifatSatis - a.indirilecek;
    return aylar;
  };

  H.cariDurumlari = (db, bugun) => {
    const bak = H.cariBakiyeleri(db), d = H.dagitim(db), gec = new Map();
    for (const b of H.etkinBelgeler(db).concat(d.sanal)) {
      const k = d.kalan.get(b._id) || 0;
      const gk = k > 0 && b.cariId ? H.gecikmisK(b, k, bugun) : 0;
      if (!gk) continue;
      if (!gec.has(b.cariId)) gec.set(b.cariId, { gecikmis: 0, gecikmisToplam: 0 });
      const vade = gec.get(b.cariId);
      vade.gecikmis += H.YON[b.tur] * gk;
      vade.gecikmisToplam += gk;
    }
    return new Map((db.cariler || []).map(c => [c._id, { bakiye: bak.get(c._id) || 0, gecikmis: 0, gecikmisToplam: 0, ...gec.get(c._id) }]));
  };

  H.tekrarBeklenen = (db, bugun, bit) => {
    const r = [], cari = new Map((db.cariler || []).map(c => [c._id, c])), ay = db.ayar || {};
    const olusan = new Set(); for (const b of db.belgeler || []) if (b.tekrarId && !b.iptal) olusan.add(b.tekrarId + '|' + b.tarih);
    for (const t of db.tekrarlar || []) {
      if (t.pasif || !t.sonraki || !t.sablon) continue;
      const tutar = H.belgeTutarK(t.sablon).toplam; if (!(tutar > 0)) continue;
      const c = cari.get(t.sablon.cariId), gun = c && c.vadeGun != null && c.vadeGun !== '' ? +c.vadeGun || 0 : t.tip === 'satis' ? +ay.satisVadeGun || 0 : t.tip === 'alis' ? +ay.alisVadeGun || 0 : 0;
      for (let d = t.sonraki, n = 0; d <= bit && (!t.bitis || d <= t.bitis) && n < 400; d = H.tekrarIleri(d, t.periyot, t.gun), n++)
        if (!olusan.has(t._id + '|' + d)) r.push({ ad: t.ad || 'Tekrarlayan işlem', tarih: d, vade: gun ? H.gunEkle(d, gun) : d, giris: t.sablon.tur === 'satis', tutar, cariId: t.sablon.cariId || '' });
    }
    return r;
  };
  H.nakitGunluk = (db, bugun, gun, senaryo) => {
    const n = gun || 30, bit = H.gunEkle(bugun, n), sn = senaryo || {}, gunler = [], idx = new Map();
    for (let i = 0; i <= n; i++) { const t = H.gunEkle(bugun, i); idx.set(t, i); gunler.push({ tarih: t, giris: 0, cikis: 0, bakiye: 0, kalemler: [] }); }
    const r = { bas: 0, gunler, acik: null, gecikmisAlacak: 0, gecikmisBorc: 0 };
    const ad = new Map((db.cariler || []).map(c => [c._id, c.ad])), hesap = new Map((db.hesaplar || []).map(a => [a._id, a])), nakit = id => H.nakitHesapMi(hesap.get(id));
    const ekle = (vade, giris, tutar, kalem) => {
      const kay = +(giris ? sn.tahsilatGecikme : sn.odemeErteleme) || 0, v = kay && vade ? H.gunEkle(vade, kay) : vade;
      if (!v || v < bugun) { if (giris) r.gecikmisAlacak += tutar; else r.gecikmisBorc += tutar; return; }
      const g = gunler[idx.get(v)]; if (!g) return;
      if (giris) g.giris += tutar; else g.cikis += tutar;
      g.kalemler.push(Object.assign({ giris, tutar }, kalem));
    };
    for (const a of db.hesaplar || []) if (H.nakitHesapMi(a)) r.bas += H.kurus(a.acilis);
    for (const h of db.hareketler || []) {
      if (h.iptal) continue;
      const tt = H.kurus(h.tutar), t = h.tur === 'tahsilat' ? (nakit(h.hesapId) ? tt : 0) : h.tur === 'odeme' ? (nakit(h.hesapId) ? -tt : 0)
        : h.tur === 'virman' ? (nakit(h.hedefHesapId) ? tt : 0) - (nakit(h.hesapId) ? tt : 0) : 0;
      if (!t) continue;
      if ((h.tarih || '') <= bugun) { r.bas += t; continue; }
      const g = gunler[idx.get(h.tarih)]; if (!g) continue;   // ileri tarihli girilmiş gerçek hareket (senaryo kaydırmaz)
      if (t > 0) g.giris += t; else g.cikis -= t;
      g.kalemler.push({ giris: t > 0, tutar: Math.abs(t), ad: h.aciklama || 'İleri tarihli hareket', cari: ad.get(h.cariId) || '' });
    }
    const d = H.dagitim(db);
    for (const b of H.etkinBelgeler(db).concat(d.sanal)) {
      const k = d.kalan.get(b._id) || 0; if (k <= 0) continue;
      for (const p of H.vadeParcalari(b, k)) ekle(p.vade, b.tur === 'satis', p.kalan, { ad: b.no || b.kategori || 'Belge', cari: ad.get(b.cariId) || '', belgeId: b.devir ? '' : b._id });
    }
    for (const c of H.cekDurumlari(db)) if (c.acik) ekle(c.vade, c.yon === 'alinan', c.kalan, { ad: 'Çek / senet ' + ((c.hareket && c.hareket.cek || {}).no || ''), cari: ad.get((c.hareket || {}).cariId) || '' });
    for (const kd of H.krediDurumlari(db)) for (const t of kd.taksitler) if (!t.odendi) ekle(t.vade, false, H.kurus(t.toplam), { ad: (kd.kredi.ad || 'Kredi') + ' taksiti', cari: '' });
    for (const t of H.tekrarBeklenen(db, bugun, bit)) ekle(t.vade < bugun ? bugun : t.vade, t.giris, t.tutar, { ad: t.ad + ' (tekrarlayan)', cari: ad.get(t.cariId) || '', tekrar: true });   // zamanı geçmiş tekrar bugüne yazılır
    let bak = r.bas;
    for (const g of gunler) { bak += g.giris - g.cikis; g.bakiye = bak; if (bak < 0 && !r.acik) r.acik = g; }
    return r;
  };
  H.nakitUyari = (db, bugun, ileri) => { const r = H.nakitAkisi(db, bugun, 0, ileri || 3); const x = r.find(s => s.bakiye < 0); return x ? { ay: x.ay, bakiye: x.bakiye } : null; };
  H.cariRisk = (db, cariId, haricBelgeId) => {
    const c = (db.cariler || []).find(x => x._id === cariId); if (!c) return { limit: 0, bakiye: 0 };
    const d2 = Object.assign({}, db, { belgeler: (db.belgeler || []).filter(x => x._id !== haricBelgeId) });
    return { limit: H.kurus(c.riskLimit || 0), bakiye: H.cariBakiyeleri(d2).get(cariId) || 0 };
  };
  H.ortalamaOdeme = (db, cariId) => {
    const byId = new Map((db.belgeler || []).filter(b => b.cariId === cariId).map(b => [b._id, b]));
    let n = 0, t = 0;
    for (const h of db.hareketler || []) {
      if (h.iptal || !h.belgeId || !byId.has(h.belgeId) || (h.tur !== 'tahsilat' && h.tur !== 'odeme')) continue;
      const gun = Math.round((Date.parse(h.tarih) - Date.parse(byId.get(h.belgeId).tarih)) / 86400000);
      if (isFinite(gun) && gun >= 0) { n++; t += gun; }
    }
    return n ? { gun: Math.round(t / n), adet: n } : null;
  };

  H.sonrakiNo = (liste, onek, yil) => {
    const bas = onek + yil + '-';
    let enb = 0;
    for (const k of liste || []) {
      const no = String(k.no || '');
      if (no.startsWith(bas)) { const n = parseInt(no.slice(bas.length), 10); if (n > enb) enb = n; }
    }
    return bas + String(enb + 1).padStart(4, '0');
  };

  H.mik = n => Math.round((+n || 0) * 10000) / 10000;
  H.stokTakipli = u => !!u && u.tur !== 'hizmet' && u.stokTakip !== false && !u.arsiv;
  H.varsayilanDepo = db => { const d = (db.depolar || []).filter(x => !x.arsiv); return (d.find(x => x.varsayilan) || d[0] || {})._id || ''; };
  H.stokHareketleri = db => {
    const takip = new Set((db.urunler || []).filter(H.stokTakipli).map(u => u._id));
    const vd = H.varsayilanDepo(db), l = [];
    const faturali = new Set(); for (const b of H.etkinBelgeler(db)) for (const e of b.irsaliyeEttn || []) faturali.add(e);
    for (const b of H.etkinBelgeler(db)) {
      const yon = b.tur === 'satis' ? -1 : H.alisMi(b) ? 1 : 0;
      if (!yon) continue;
      for (const s of b.satirlar || []) {
        if (!s.urunId || !takip.has(s.urunId)) continue;
        const m = H.mik(s.miktar);
        if (!m) continue;
        const net = Math.round(H.satirTutar(s).net * (H.dovizli(b) ? +b.kur : 1));
        l.push({ tarih: b.tarih, urunId: s.urunId, depoId: b.depoId || vd, miktar: yon * m, birimMaliyet: yon > 0 ? net / 100 / m : null,
          satisNet: b.tur === 'satis' && !H.iadeMi(b) ? net : 0, tur: b.tur === 'satis' ? (H.iadeMi(b) ? 'iade' : 'satis') : 'alis',
          no: b.no, cariId: b.cariId, kaynak: { tablo: 'belgeler', id: b._id }, _d: b._d, parti: String(s.parti || '').trim() });
      }
    }
    for (const h of db.stokHareketleri || []) {
      if (h.iptal || !takip.has(h.urunId)) continue;
      if (h.irsaliyeEttn && faturali.has(h.irsaliyeEttn)) continue;
      const m = H.mik(h.miktar), ort = { tarih: h.tarih, urunId: h.urunId, no: h.no || '', tur: h.tur, kaynak: { tablo: 'stokHareketleri', id: h._id }, _d: h._d, aciklama: h.aciklama, parti: String(h.parti || '').trim() };
      if (h.tur === 'giris') l.push(Object.assign({}, ort, { depoId: h.depoId || vd, miktar: m, birimMaliyet: h.birimMaliyet != null && h.birimMaliyet !== '' ? +h.birimMaliyet : null }));
      else if (h.tur === 'cikis') l.push(Object.assign({}, ort, { depoId: h.depoId || vd, miktar: -m, birimMaliyet: null }));
      else if (h.tur === 'sayim') l.push(Object.assign({}, ort, { depoId: h.depoId || vd, miktar: H.mik(h.fark), birimMaliyet: null }));
      else if (h.tur === 'transfer' && h.hedefDepoId && h.hedefDepoId !== h.depoId) {
        l.push(Object.assign({}, ort, { depoId: h.depoId || vd, miktar: -m, birimMaliyet: null, transfer: true }));
        l.push(Object.assign({}, ort, { depoId: h.hedefDepoId, miktar: m, birimMaliyet: null, transfer: true }));
      }
    }
    return l.sort((x, y) => (x.tarih || '').localeCompare(y.tarih || '') || (x._d || '').localeCompare(y._d || ''));
  };
  H.partiStok = (db, bit) => {
    const partili = new Set((db.urunler || []).filter(u => u.partiTakip && H.stokTakipli(u)).map(u => u._id));
    const r = new Map();
    for (const h of H.stokHareketleri(db)) {
      if (!partili.has(h.urunId) || (bit && h.tarih > bit)) continue;
      const u = r.get(h.urunId) || new Map(); r.set(h.urunId, u);
      const p = u.get(h.parti) || { miktar: 0, giris: 0, ilk: h.tarih, son: h.tarih, depolar: {} }; u.set(h.parti, p);
      p.miktar = H.mik(p.miktar + h.miktar); if (h.miktar > 0 && !h.transfer) p.giris = H.mik(p.giris + h.miktar);
      p.depolar[h.depoId] = H.mik((p.depolar[h.depoId] || 0) + h.miktar);
      if (h.tarih < p.ilk) p.ilk = h.tarih; if (h.tarih > p.son) p.son = h.tarih;
    }
    return r;
  };
  H.stokDurumu = (db, bit) => {
    const r = new Map();
    for (const u of (db.urunler || []).filter(H.stokTakipli)) r.set(u._id, { toplam: 0, depolar: {}, giris: 0, cikis: 0, _m: 0, _t: 0, alisFiyat: +u.alisFiyat || 0 });
    for (const h of H.stokHareketleri(db)) {
      if (bit && h.tarih > bit) continue;
      const x = r.get(h.urunId); if (!x) continue;
      x.toplam = H.mik(x.toplam + h.miktar);
      x.depolar[h.depoId] = H.mik((x.depolar[h.depoId] || 0) + h.miktar);
      if (!h.transfer) { if (h.miktar > 0) x.giris = H.mik(x.giris + h.miktar); else x.cikis = H.mik(x.cikis - h.miktar); }
      if (h.miktar > 0 && h.birimMaliyet != null) { x._m += h.miktar; x._t += h.miktar * h.birimMaliyet; }
    }
    for (const x of r.values()) {
      x.ortMaliyet = x._m ? Math.round(x._t / x._m * 10000) / 10000 : x.alisFiyat;
      x.deger = H.kurus(Math.max(x.toplam, 0) * x.ortMaliyet);
      delete x._m; delete x._t;
    }
    return r;
  };
  H.urunKarlilik = (db, bas, bit) => {
    const dur = H.stokDurumu(db), r = new Map();
    for (const h of H.stokHareketleri(db)) {
      if (h.tur !== 'satis' || (bas && h.tarih < bas) || (bit && h.tarih > bit)) continue;
      const x = r.get(h.urunId) || { miktar: 0, satis: 0, maliyet: 0, kar: 0 };
      const m = -h.miktar, mal = H.kurus(m * ((dur.get(h.urunId) || {}).ortMaliyet || 0));
      x.miktar = H.mik(x.miktar + m); x.satis += h.satisNet; x.maliyet += mal; x.kar = x.satis - x.maliyet;
      r.set(h.urunId, x);
    }
    return r;
  };

  H.tarihCoz = s => {
    s = String(s || '').trim();
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
    if (m) return m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0');
    m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/.exec(s);
    if (!m) return '';
    const y = m[3].length === 2 ? '20' + m[3] : m[3];
    if (+m[2] > 12 || +m[1] > 31) return '';
    return y + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
  };
  const sayiMi = s => /^[-+]?\s*[\d.,]+\s*(TL|TRY|₺)?$/i.test(String(s || '').trim()) && /\d/.test(s);
  H.ekstreCoz = metin => {
    const satirlar = String(metin || '').replace(/\r/g, '').split('\n').filter(x => x.trim());
    if (!satirlar.length) return [];
    const ayrac = ['\t', ';', ','].map(a => [a, satirlar.slice(0, 10).filter(x => x.includes(a)).length]).sort((a, b) => b[1] - a[1])[0];
    const ay = ayrac[1] ? ayrac[0] : '\t';
    const bol = x => {   // tırnaklı CSV alanları
      if (ay === '\t') return x.split('\t').map(c => c.trim());
      const r = []; let c = '', t = false;
      for (const ch of x) { if (ch === '"') t = !t; else if (ch === ay && !t) { r.push(c.trim()); c = ''; } else c += ch; }
      r.push(c.trim()); return r;
    };
    const tablo = satirlar.map(bol);
    const kucukTr = s => String(s || '').toLocaleLowerCase('tr-TR');
    let bas = -1, sut = {};
    for (let i = 0; i < Math.min(5, tablo.length); i++) {
      const h = tablo[i].map(kucukTr);
      if (h.some(x => /tarih/.test(x))) {
        bas = i;
        h.forEach((x, j) => {
          if (sut.tarih === undefined && /tarih/.test(x) && !/valör|valor/.test(x)) sut.tarih = j;
          else if (/açıklama|aciklama|işlem|islem|detay|description/.test(x) && sut.aciklama === undefined) sut.aciklama = j;
          else if (/^borç|^borc|çıkan|cikan|giden/.test(x)) sut.borc = j;
          else if (/^alacak|giren|gelen/.test(x)) sut.alacak = j;
          else if (/bakiye/.test(x)) sut.bakiye = j;
          else if (/tutar|miktar|amount/.test(x) && sut.tutar === undefined) sut.tutar = j;
        });
        break;
      }
    }
    const veri = tablo.slice(bas + 1);
    if (bas < 0) {   // başlıksız: sütunları içerikten tahmin et
      const ornek = veri.slice(0, 20), n = Math.max(...ornek.map(r => r.length));
      for (let j = 0; j < n; j++) {
        const d = ornek.map(r => r[j] || '');
        if (sut.tarih === undefined && d.filter(x => H.tarihCoz(x)).length >= ornek.length * 0.6) sut.tarih = j;
      }
      const sayisal = [];
      for (let j = 0; j < n; j++) if (j !== sut.tarih && ornek.filter(r => sayiMi(r[j])).length >= ornek.length * 0.6) sayisal.push(j);
      const metinSut = [...Array(n).keys()].filter(j => j !== sut.tarih && !sayisal.includes(j))
        .sort((a, b) => ornek.reduce((t, r) => t + (r[b] || '').length, 0) - ornek.reduce((t, r) => t + (r[a] || '').length, 0));
      sut.aciklama = metinSut[0]; sut.tutar = sayisal[0];
      if (sayisal.length >= 2) sut.bakiye = sayisal[sayisal.length - 1];
      if (sayisal.length >= 3) { sut.borc = sayisal[0]; sut.alacak = sayisal[1]; delete sut.tutar; }
    }
    const r = [];
    const okunamayan = [];   // tutarı ya da tarihi çıkmayan dolu satırlar (sıra no yapıştırılan metindeki dolu satır sırasıdır)
    for (let i = 0; i < veri.length; i++) {
      const s = veri[i], tarih = H.tarihCoz(s[sut.tarih]);
      if (!tarih) { if (s.some(x => sayiMi(x))) okunamayan.push(bas + 2 + i); continue; }
      let t = 0;
      if (sut.tutar !== undefined) t = H.kurus(H.sayiCoz(s[sut.tutar]));
      else t = H.kurus(H.sayiCoz(s[sut.alacak]) ) - H.kurus(Math.abs(H.sayiCoz(s[sut.borc])));
      if (!t) { okunamayan.push(bas + 2 + i); continue; }
      r.push({ tarih, aciklama: String(s[sut.aciklama] || '').replace(/\s+/g, ' ').trim(), tutar: t, bakiye: sut.bakiye !== undefined ? H.kurus(H.sayiCoz(s[sut.bakiye])) : null });
    }
    if (okunamayan.length) Object.defineProperty(r, 'okunamayan', { value: okunamayan, enumerable: false });
    return r;
  };
  const tarihYaz = t => String(t || '').split('-').reverse().join('.');
  H.MASRAF_KELIME = /masraf|komisyon|ücret|ucret|bsmv|kart aidat|hesap işletim|işlem bedeli|eft ücr|havale ücr|faiz/i;
  H.ekstreKalip = a => String(a || '').toLocaleLowerCase('tr-TR').split(/[^\p{L}\d]+/u).filter(w => w.length > 1 && !/\d/.test(w)).join(' ');
  H.EKSTRE_GENEL = new Set(('gelen giden eft fast havale virman pos odeme ödeme odemesi ödemesi para transfer transferi hesap hesaba hesabından hesabindan banka bankası bankasi ucret ücret ücreti ucreti masraf masrafı masrafi ' +
    'no ref dekont tl try internet mobil sube şube şubesi subesi atm kart kartı karti gonderen gönderen alici alıcı aciklama açıklama islem işlem işlemi islemi swift iban tr bedeli tahsilat tahsilatı').split(' '));
  H.ekstreOgren = db => {
    const m = new Map(), belge = new Map((db.belgeler || []).map(b => [b._id, b])), cariVar = new Set((db.cariler || []).filter(c => !c.arsiv).map(c => c._id));
    for (const h of db.hareketler || []) {
      if (h.iptal || !h.ekstreAnahtar || (h.tur !== 'tahsilat' && h.tur !== 'odeme')) continue;
      const kalip = H.ekstreKalip(h.aciklama); if (kalip.length < 6 || !kalip.split(' ').some(w => !H.EKSTRE_GENEL.has(w))) continue;   // "gelen eft" kimseyi göstermez
      const b = belge.get(h.belgeId), giris = h.tur === 'tahsilat';
      const v = h.cariId ? (cariVar.has(h.cariId) ? { islem: h.tur, cariId: h.cariId, kategori: '' } : null)
        : b && !b.cariId && b.kategori ? { islem: giris ? 'gelir' : 'gider', cariId: '', kategori: b.kategori } : null;
      if (!v) continue;
      const k = (giris ? '+' : '-') + '|' + kalip, e = m.get(k);
      if (e === undefined) m.set(k, v); else if (e && (e.islem !== v.islem || e.cariId !== v.cariId || e.kategori !== v.kategori)) m.set(k, null);
    }
    return m;
  };
  H.faturaGrubu = (acik, tutar) => {
    let t = 0, on = null;
    for (let i = 0; i < acik.length && t < tutar; i++) { t += acik[i].k; if (t === tutar && i > 0) on = acik.slice(0, i + 1); }
    const l = acik.filter(x => x.k < tutar).slice(0, 16), bulunan = [];
    const ara = (i, kalan, sec) => {
      if (bulunan.length > 2) return;
      if (!kalan) { if (sec.length > 1) bulunan.push(sec); return; }
      if (sec.length === 4) return;
      for (let j = i; j < l.length; j++) if (l[j].k <= kalan) ara(j + 1, kalan - l[j].k, sec.concat([l[j]]));
    };
    ara(0, tutar, []);
    if (on) return bulunan.some(s => s.length !== on.length || s.some(x => !on.includes(x))) ? null : on;   // aynı toplamı veren BAŞKA grup varsa kullanıcı seçer
    return bulunan.length === 1 ? bulunan[0] : null;
  };
  H.acikFaturalar = (db, cariId, yon) => { const d = H.dagitim(db); return H.etkinBelgeler(db).filter(b => b.tur === yon && b.cariId === cariId && !H.iadeMi(b)).map(b => ({ b, k: d.kalan.get(b._id) || 0 }))
    .filter(x => x.k > 0).sort((p, q) => String(p.b.vade || p.b.tarih).localeCompare(String(q.b.vade || q.b.tarih)) || String(p.b.no || '').localeCompare(String(q.b.no || ''))); };
  H.ekstreOner = (db, hesapId, satirlar) => {
    const gunFark = (a, b) => Math.abs((new Date(a + 'T12:00:00Z') - new Date(b + 'T12:00:00Z')) / 864e5);
    const kullanilan = new Set();
    const mevcut = (db.hareketler || []).filter(h => !h.iptal && (h.hesapId === hesapId || h.hedefHesapId === hesapId));
    const anahtar = s => s.tarih + '|' + s.tutar + '|' + s.aciklama;
    const aktarilmis = new Map(), gruplar = new Map(), yarim = new Map();
    const say = an => aktarilmis.set(an, (aktarilmis.get(an) || 0) + 1);
    for (const h of mevcut) {
      if (!h.ekstreAnahtar) continue;
      if (!h.ekstreGrup) { say(h.ekstreAnahtar); continue; }
      const g = gruplar.get(h.ekstreGrup) || gruplar.set(h.ekstreGrup, { anahtar: h.ekstreAnahtar, net: 0 }).get(h.ekstreGrup);
      g.net += H.hareketHesapEtki(h, hesapId);
    }
    for (const [grup, g] of gruplar) {
      const tutar = parseInt(g.anahtar.split('|')[1], 10);
      if (!(tutar === tutar) || g.net === tutar) say(g.anahtar); else (yarim.get(g.anahtar) || yarim.set(g.anahtar, []).get(g.anahtar)).push({ grup, eksik: tutar - g.net, yazilan: g.net });
    }
    const ogrenilen = H.ekstreOgren(db), bagli = new Set();   // bagli: bu ekstrede bir satıra verilmiş fatura ikinci satıra önerilmez
    const cariler = (db.cariler || []).filter(c => !c.arsiv);
    const cariP = cariler.map(x => ({ x, vkn: x.vkn ? String(x.vkn) : '', p: String(x.ad || '').toLocaleLowerCase('tr-TR').split(/\s+/).filter(w => w.length >= 3 && !/^(ltd|şti|sti|a\.ş\.|aş|san|tic|ve)\.?$/.test(w)) }))
      .sort((a, b) => String(b.x.ad || '').length - String(a.x.ad || '').length);
    let acikListe = null;
    const acik = () => {
      if (acikListe) return acikListe;
      try { const d = H.dagitim(db); acikListe = H.etkinBelgeler(db).filter(b => !b.devir && !H.iadeMi(b)).map(b => ({ b, k: d.kalan.get(b._id) || 0 })).filter(x => x.k > 0); } catch (e) { acikListe = []; }
      return acikListe;
    };
    const belgeBul = (s, cariId) => {
      const yon = s.tutar > 0 ? 'satis' : 'gider', a = String(s.aciklama || '').toLocaleLowerCase('tr-TR'), mut = Math.abs(s.tutar);
      const aday = acik().filter(x => x.b.tur === yon && !bagli.has(x.b._id) && (!cariId || x.b.cariId === cariId));
      const noyla = aday.find(x => x.b.no && a.includes(String(x.b.no).toLocaleLowerCase('tr-TR')));
      if (noyla) return { x: noyla, neden: noyla.b.no + ' numarası açıklamada geçiyor' };
      const tam = aday.filter(x => x.k === mut).sort((p, q) => String(p.b.vade || p.b.tarih).localeCompare(String(q.b.vade || q.b.tarih)));
      if (tam.length && (cariId || tam.length === 1)) return { x: tam[0], neden: tam[0].b.no + ' faturasının kalanıyla birebir' + (tam.length > 1 ? ' (aynı tutarda ' + tam.length + ' fatura var, en eskisi)' : '') };
      return null;
    };
    const cariAdi = id => ((db.cariler || []).find(c => c._id === id) || {}).ad || '';
    const cariye = (o, s, cariId, neden) => {
      const e = belgeBul(s, cariId); Object.assign(o, { islem: s.tutar > 0 ? 'tahsilat' : 'odeme', cariId, neden: neden + (e ? ' · ' + e.neden : ''), belgeId: e ? e.x.b._id : '', belgeNo: e ? e.x.b.no : '' });
      if (e) { bagli.add(e.x.b._id); return o; }
      const yon = s.tutar > 0 ? 'satis' : 'gider', g = H.faturaGrubu(acik().filter(x => x.b.tur === yon && x.b.cariId === cariId && !bagli.has(x.b._id))
        .sort((p, q) => String(p.b.vade || p.b.tarih).localeCompare(String(q.b.vade || q.b.tarih))), Math.abs(s.tutar));
      if (g) { o.dagit = g.map(x => ({ belgeId: x.b._id, no: x.b.no, tutar: x.k })); o.neden += ' · ' + g.length + ' faturanın toplamıyla birebir'; for (const x of g) bagli.add(x.b._id); }
      return o;
    };
    const oner = s => {
      const o = { anahtar: anahtar(s), islem: '', cariId: '', kategori: '', neden: '' };
      if (aktarilmis.get(o.anahtar) > 0) { aktarilmis.set(o.anahtar, aktarilmis.get(o.anahtar) - 1); return Object.assign(o, { islem: 'atla', neden: 'Daha önce aktarıldı' }); }
      const y = yarim.get(o.anahtar);
      if (y && y.length) {   // önceki aktarma yarıda kalmış: yalnız EKSİK kısım önerilir, aynı gruba yazılır
        const e = y.shift(), para_ = k => (Math.abs(k) / 100).toFixed(2).replace('.', ',');
        Object.assign(o, { grup: e.grup, kalanTutar: e.eksik, supheli: true, onNot: 'YARIM KALMIŞ AKTARMA: ' + para_(s.tutar) + ' ₺ satırın ' + para_(e.yazilan) + ' ₺ kısmı kayıtlı, ' + para_(e.eksik) + ' ₺ eksik' });
        if ((e.eksik > 0) !== (s.tutar > 0)) return Object.assign(o, { islem: e.eksik < 0 ? 'gider' : 'gelir', kategori: e.eksik < 0 ? 'Banka Masrafı' : 'Diğer Gelir', neden: 'banka kesintisi yazılmamış görünüyor' });
        s = Object.assign({}, s, { tutar: e.eksik });
      }
      const a = String(s.aciklama || '').toLocaleLowerCase('tr-TR');
      const c = (cariP.find(k => k.vkn && a.includes(k.vkn)) || cariP.find(k => k.p.length && k.p.filter(w => a.includes(w)).length >= Math.min(2, k.p.length)) || {}).x;
      const es = mevcut.filter(h => !h.ekstreAnahtar && !kullanilan.has(h._id) && H.hareketHesapEtki(h, hesapId) === s.tutar && gunFark(h.tarih, s.tarih) <= 3 && !(c && h.cariId && h.cariId !== c._id))
        .sort((x, y) => (c ? (y.cariId === c._id) - (x.cariId === c._id) : 0) || gunFark(x.tarih, s.tarih) - gunFark(y.tarih, s.tarih))[0];
      if (es) {
        kullanilan.add(es._id); const kesin = (c && es.cariId === c._id) || (es.tarih === s.tarih && !es.cariId);
        return Object.assign(o, { islem: 'atla', supheli: !kesin, neden: (kesin ? 'Programda zaten var (' : 'Aynı tutarda kayıt var, aynı işlem mi kontrol edin (') + [tarihYaz(es.tarih), cariAdi(es.cariId), es.aciklama].filter(Boolean).join(' · ') + ')' });
      }
      const og = c ? null : ogrenilen.get((s.tutar > 0 ? '+' : '-') + '|' + H.ekstreKalip(s.aciklama));
      if (og) return og.cariId ? cariye(o, s, og.cariId, 'Önceki aktarmada bu açıklamaya ' + cariAdi(og.cariId) + ' seçilmişti') : Object.assign(o, { islem: og.islem, kategori: og.kategori, neden: 'Önceki aktarmada böyle seçilmişti' });
      if (s.tutar < 0 && H.MASRAF_KELIME.test(a)) return Object.assign(o, { islem: 'gider', kategori: 'Banka Masrafı', neden: 'Banka masrafı' });
      if (c) return cariye(o, s, c._id, 'Cari adı geçiyor');
      { const e = belgeBul(s, '');   // cari adı geçmiyor: tutar tek bir açık faturanın kalanıyla birebir tutuyorsa onu öner
        if (e && e.x.b.cariId) bagli.add(e.x.b._id);
        if (e && e.x.b.cariId) return Object.assign(o, { islem: s.tutar > 0 ? 'tahsilat' : 'odeme', cariId: e.x.b.cariId, neden: e.neden + ' — cari buradan bulundu, kontrol edin', belgeId: e.x.b._id, belgeNo: e.x.b.no }); }
      return Object.assign(o, { islem: s.tutar > 0 ? 'tahsilat' : 'gider', kategori: s.tutar > 0 ? '' : 'Diğer Gider', neden: 'Eşleşme yok — kontrol edin' });
    };
    return satirlar.map(s => { const o = oner(s); if (o.onNot) o.neden = o.onNot + (o.neden ? ' · ' + o.neden : ''); return o; });
  };

  H.fisCoz = metin => {
    const satirlar = String(metin || '').replace(/\r/g, '').split('\n').map(x => x.trim()).filter(Boolean);
    const ascii = s => s.replace(/İ/g, 'I').replace(/ı/g, 'i').replace(/Ş/g, 'S').replace(/ş/g, 's').replace(/Ğ/g, 'G').replace(/ğ/g, 'g').replace(/Ü/g, 'U').replace(/ü/g, 'u')
      .replace(/Ö/g, 'O').replace(/ö/g, 'o').replace(/Ç/g, 'C').replace(/ç/g, 'c').toUpperCase();
    const A = satirlar.map(ascii);
    const tutarlar = s => (s.match(/(?:\d{1,3}(?:[.\s]\d{3})+|\d+)[,.]\d{2}(?!\d)/g) || []).map(t => parseInt(t.replace(/\D/g, ''), 10));
    const r = { firma: '', vkn: '', tarih: '', no: '', toplam: 0, kdv: 0, oran: null, okunan: 0 };
    const tutarsiz = i => !tutarlar(satirlar[i]).length;
    const tek = i => tutarlar(satirlar[i]).length === 1 && /^[^p{L}]*$/u.test(satirlar[i].replace(/[₺]|TL/gi, ''));
    const deger = i => {
      const t = tutarlar(satirlar[i]); if (t.length) return t[t.length - 1];
      let p = i + 1; while (p < satirlar.length && tutarsiz(p) && !tek(p)) p++;
      if (p >= satirlar.length || !tek(p)) return null;
      let n = 0; while (p - 1 - n >= 0 && tutarsiz(p - 1 - n)) n++;
      const sira = i - (p - n); if (sira < 0) return null;
      let m = 0; while (p + m < satirlar.length && tek(p + m)) m++;   // tutar sütunu: sondaki n tutar, sondaki n etikete denk gelir
      const q = p + Math.max(0, m - n) + sira;
      return q < p + m ? tutarlar(satirlar[q])[0] : null;
    };
    const toplamAdaylari = [];
    A.forEach((a, i) => {
      if (/KDV|ARA\s*TOPLAM|ISKONTO|INDIRIM|MATRAH|NAKIT|PARA\s*USTU/.test(a)) return;
      if (!/GENEL\s*TOP|ODENECEK|TOPLAM\s*TUTAR|TUTAR\s*TOPLAM|TOPLAM|TOPLM|\bTOP\b/.test(a)) return;
      const v = deger(i);
      if (v) toplamAdaylari.push({ v, onc: /GENEL|ODENECEK/.test(a) ? 2 : 1 });
    });
    if (toplamAdaylari.length) { const enOnc = Math.max(...toplamAdaylari.map(x => x.onc)); r.toplam = Math.max(...toplamAdaylari.filter(x => x.onc === enOnc).map(x => x.v)); }
    else { const hepsi = satirlar.flatMap(tutarlar); if (hepsi.length) r.toplam = Math.max(...hepsi); }
    const kdvSat = A.map((a, i) => ({ a, i })).filter(x => /KDV/.test(x.a));
    const kdvToplamSatiri = kdvSat.find(x => /TOP\w*\s*KDV|KDV\s*TOP|KDV\s*TUTAR|HESAPLANAN/.test(x.a));
    if (kdvToplamSatiri && deger(kdvToplamSatiri.i)) r.kdv = deger(kdvToplamSatiri.i);
    else r.kdv = kdvSat.reduce((t, x) => t + (deger(x.i) || 0), 0);
    if (r.toplam && r.kdv >= r.toplam) r.kdv = 0;
    if (r.toplam && r.kdv) { const p = r.kdv / (r.toplam - r.kdv) * 100, yakin = [1, 8, 10, 18, 20].map(o => [o, Math.abs(o - p)]).sort((x, y) => x[1] - y[1])[0]; if (yakin[1] <= 1.5) r.oran = yakin[0]; }
    if (r.oran === null) { const m = kdvSat.map(x => /%\s*(\d{1,2})/.exec(x.a)).find(Boolean); if (m && [1, 8, 10, 18, 20].includes(+m[1])) r.oran = +m[1]; }
    for (const s of satirlar) {
      const m = /(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})(?!\d)/.exec(s); if (!m) continue;
      const g = +m[1], ay = +m[2]; let y = +m[3]; if (m[3].length === 2) y += 2000;
      if (g >= 1 && g <= 31 && ay >= 1 && ay <= 12 && y >= 2000 && y <= 2100) { r.tarih = y + '-' + String(ay).padStart(2, '0') + '-' + String(g).padStart(2, '0'); break; }
    }
    const noBul = s => /(?<!\d)(\d{10}|\d{11})(?!\d)/.exec(s);
    for (let i = 0; i < A.length && !r.vkn; i++) {
      if (!/VKN|V\.?\s?K\.?\s?N|VERGI|TCKN|TC\s*KIMLIK|\bV\.?\s?D\.?\b/.test(A[i])) continue;
      const m = noBul(A[i].replace(/(?<=\d)\s(?=\d)/g, '')) || (A[i + 1] && noBul(A[i + 1]));
      if (m) r.vkn = m[1];
    }
    if (!r.vkn) { for (const s of satirlar) { const m = /(?<![\d,.])([1-9]\d{9})(?![\d,.])/.exec(s); if (m) { r.vkn = m[1]; break; } } }
    for (const a of A) { const m = /(FIS|BELGE|FATURA|EKU)\s*(NO|NUMARASI)\W{0,3}([A-Z0-9][A-Z0-9\-\/]{2,})/.exec(a); if (m && /\d/.test(m[3])) { r.no = m[3]; break; } }
    if (!r.no) { for (const a of A) { const m = /(?<![A-Z])NO\W{0,3}(\d{3,})/.exec(a); if (m) { r.no = m[1]; break; } } }   // etiket bozuk okunduysa yalnız "No. 004217"
    for (const s of satirlar.slice(0, 5)) { const harf = (s.match(/\p{L}/gu) || []).length; if (harf >= 4 && harf > s.length * 0.5 && !/FIS|TARIH|VKN|FATURA/.test(ascii(s))) { r.firma = s.slice(0, 80); break; } }
    r.kalemler = [];
    if (r.toplam) {
      const disla = /TOP|KDV|NAKIT|KART|PARA\s*UST|ARA\s*TOP|ISKONTO|INDIRIM|TARIH|SAAT|VKN|V\.?D|VERGI|FIS|FATURA|EKU|Z\s*NO|TEL|ADRES|MATRAH|ODENECEK|TUTAR/;
      for (let i = 0; i < satirlar.length; i++) {
        const a = A[i]; if (disla.test(a)) continue;
        const harf = (satirlar[i].match(/\p{L}/gu) || []).length; if (harf < 2) continue;
        const ad = satirlar[i].replace(/[*#]/g, ' ').replace(/\s(\d+([.,]\d+)?)\s*[xX*]\s*.*$/, '').replace(/%\s*\d{1,2}.*$/, '').replace(/\s\d[\d.,\s]*$/, '').trim();
        if (!ad || ad.length < 2) continue;
        const t = tutarlar(satirlar[i]);
        const mx = /(\d+(?:[.,]\d+)?)\s*[xX*]\s*((?:\d{1,3}(?:[.\s]\d{3})+|\d+)[,.]\d{2})/.exec(satirlar[i]);
        const miktar = mx ? parseFloat(mx[1].replace(',', '.')) : 1;
        let tutar = t.length ? t[t.length - 1] : 0;
        if (mx && t.length === 1) tutar = Math.round(miktar * parseInt(mx[2].replace(/\D/g, ''), 10));   // yalnız birim fiyat okunduysa
        if (!tutar) continue;
        const o = /%\s*(\d{1,2})/.exec(satirlar[i]);
        r.kalemler.push({ ad: ad.slice(0, 80), miktar, tutar, oran: o && [1, 8, 10, 18, 20].includes(+o[1]) ? +o[1] : null });
      }
      const top = r.kalemler.reduce((s, k) => s + k.tutar, 0);
      if (!r.kalemler.length || Math.abs(top - r.toplam) > 2 * r.kalemler.length) r.kalemler = [];
    }
    r.okunan = [r.firma, r.vkn, r.tarih, r.no, r.toplam, r.kdv].filter(Boolean).length;
    return r;
  };

  H.fisSatirlari = (f, varsKdv) => (f.kalemler || []).map(k => {
    const s = { aciklama: k.ad, miktar: k.miktar, birim: 'Adet', fiyat: Math.round(k.tutar / (k.miktar || 1)) / 100, kdv: k.oran != null ? k.oran : varsKdv };
    return H.kurus(s.miktar * s.fiyat) === k.tutar ? s : Object.assign(s, { aciklama: k.ad + ' (' + String(k.miktar).replace('.', ',') + ' adet)', miktar: 1, fiyat: k.tutar / 100 });
  });

  H.KALEM_BIRIM = /^(adet|ad|kg|kilo|gr|gram|ton|lt|litre|m|metre|m2|m²|m3|m³|paket|koli|kutu|çuval|cuval|saat|gün|gun|ay|takım|takim|set|çift|top|rulo|şişe|teneke|palet|kasa|düzine)\.?$/i;
  H.kalemCoz = (metin, urunler) => {
    const t = H.metinTablo(metin); if (!t.length) return [];
    const kucuk = x => String(x || '').trim().toLocaleLowerCase('tr-TR'), sayiMi = x => /^[-+]?\s*(\d{1,3}(\.\d{3})+|\d+)([.,]\d+)?\s*(₺|tl|%)?$/i.test(String(x || '').trim());   // "12,3,4" sayı DEĞİL
    const DESEN = [['fiyat', /fiyat/], ['tutar', /tutar|toplam/], ['kdv', /kdv/], ['isk', /isk|indirim/], ['birim', /^birim|ölçü/], ['miktar', /miktar|adet|mikt/], ['urun', /barkod|kod|ürün|urun|stok|malzeme|hizmet|açıklama|aciklama|cinsi|^ad/]];
    const sut = {}, bas = t[0].map(kucuk); let basVar = false;
    if (!bas.some(sayiMi)) { bas.forEach((x, i) => { const d = DESEN.find(([a, r]) => r.test(x) && (a === 'urun' || sut[a] === undefined)); if (!d) return; if (d[0] === 'urun') (sut.urun = sut.urun || []).push(i); else sut[d[0]] = i; }); basVar = !!sut.urun && sut.miktar !== undefined; }
    const fiyatDahil = basVar && sut.fiyat !== undefined ? (/dahil/.test(bas[sut.fiyat]) ? true : /hariç|haric/.test(bas[sut.fiyat]) ? false : undefined) : undefined;
    const aktif = (urunler || []).filter(u => !u.arsiv), kod = new Map(), adlar = new Map();
    for (const u of aktif) { for (const k of [u.barkod, u.kod]) if (kucuk(k) && !kod.has(kucuk(k))) kod.set(kucuk(k), u); if (!adlar.has(kucuk(u.ad))) adlar.set(kucuk(u.ad), u); }
    const bulUrun = x => kod.get(kucuk(x)) || adlar.get(kucuk(x)) || null;
    return t.slice(basVar ? 1 : 0).map((r, i) => {
      const o = { satir: i + 1 + (basVar ? 1 : 0), ara: '', urun: null, miktar: 1, birim: '', fiyat: null, kdv: null, isk: 0, hata: '' };
      let aday;
      if (basVar) {
        aday = sut.urun.map(j => r[j]).filter(x => String(x || '').trim());
        const al = a => sut[a] !== undefined && String(r[sut[a]] || '').trim() ? String(r[sut[a]]) : null;
        const s = a => { let v = al(a); if (v == null) return null; v = v.replace('%', '').trim(); if (!sayiMi(v)) { o.hata = a + ' okunamadı'; return null; } return H.sayiCoz(v); };
        const m = s('miktar'); if (m != null) o.miktar = m; else if (!o.hata) o.hata = 'miktar boş';
        o.fiyat = s('fiyat'); o.kdv = s('kdv'); o.isk = s('isk') || 0; o.birim = al('birim') || '';
        if (o.kdv != null && o.kdv > 0 && o.kdv < 1) o.kdv = Math.round(o.kdv * 100);   // Excel yüzde hücresi 0,20 olarak kopyalanır
        if (fiyatDahil !== undefined) o.fiyatDahil = fiyatDahil;
      } else {
        const ilk = r.findIndex(x => String(x || '').trim()); aday = [r[ilk]]; const sayilar = [];
        r.slice(ilk + 1).forEach(x => { if (!String(x || '').trim()) return; if (sayiMi(x)) sayilar.push(H.sayiCoz(String(x).replace('%', ''))); else if (H.KALEM_BIRIM.test(String(x).trim())) o.birim = String(x).trim(); else if (!sayilar.length) aday.push(x); });
        if (sayilar.length) o.miktar = sayilar[0]; if (sayilar.length > 1) o.fiyat = sayilar[1];
      }
      for (const x of aday) if ((o.urun = bulUrun(x))) break;
      o.ara = String((aday.find(x => !sayiMi(x)) || aday[0] || '')).trim();
      if (!o.hata && !o.ara) o.hata = 'ürün yazılmamış'; if (!o.hata && !(o.miktar > 0)) o.hata = 'miktar okunamadı';
      return o;
    }).filter(o => o.ara || o.fiyat);
  };

  H.metinTablo = metin => {
    const satirlar = String(metin || '').replace(/^﻿/, '').replace(/\r/g, '').split('\n').filter(x => x.trim());
    if (!satirlar.length) return [];
    const ayrac = ['\t', ';', ','].map(a => [a, satirlar.slice(0, 10).filter(x => x.includes(a)).length]).sort((a, b) => b[1] - a[1])[0];
    const ay = ayrac[1] ? ayrac[0] : '\t';
    return satirlar.map(x => {
      if (ay === '\t') return x.split('\t').map(c => c.trim().replace(/^"(.*)"$/, '$1'));
      const r = []; let c = '', t = false;
      for (let i = 0; i < x.length; i++) {
        const ch = x[i];
        if (ch === '"') { if (t && x[i + 1] === '"') { c += '"'; i++; } else t = !t; }
        else if (ch === ay && !t) { r.push(c.trim()); c = ''; } else c += ch;
      }
      r.push(c.trim()); return r;
    });
  };
  H.AKTAR_ALANLAR = {
    cari: [['postaKodu', 'Posta kodu', /posta\s*kod/], ['eposta', 'E-posta', /e-?\s*posta|mail/], ['vergiDairesi', 'Vergi dairesi', /vergi\s*daire|^v\.?\s*d\.?$/],
      ['vkn', 'Vergi no / TC', /vergi\s*(no|num)|vkn|tckn|tc\s*(kimlik|no)|kimlik\s*no|^v\.?\s*no/], ['adres', 'Adres', /adres/],
      ['ilce', 'İlçe', /ilçe|ilce/], ['il', 'İl', /^il$|^il\s|şehir|sehir/], ['tel', 'Telefon', /tel|gsm|cep|phone/],
      ['kod', 'Kod', /kod/], ['tur', 'Tür', /tür|^tip|grup|tipi/], ['ad', 'Ad / Unvan', /unvan|ünvan|^ad$|adı|ad\s*soyad|isim|firma|müşteri|cari|tedarikçi/],
      ['bakiye', 'Bakiye (+ bize borçlu)', /bakiye/], ['borc', 'Borç (bize borçlu)', /^borç|^borc/], ['alacak', 'Alacak (biz borçluyuz)', /^alacak/], ['not', 'Not', /^not|açıklama|aciklama/]],
    urun: [['barkod', 'Barkod', /barkod|ean|gtin/], ['kod', 'Kod', /kod|stok\s*no/], ['alisFiyat', 'Alış fiyatı', /alış|alis|maliyet/],
      ['satisFiyat', 'Satış fiyatı', /satış|satis|fiyat/], ['kdv', 'KDV %', /kdv/], ['birim', 'Birim', /birim/], ['tur', 'Tür', /tür|tip/],
      ['kritikStok', 'Kritik stok', /kritik|asgari|min/], ['stok', 'Açılış stoğu', /stok|miktar|adet/], ['ad', 'Ad', /^ad|ürün|urun|hizmet|tanım|tanim|açıklama|aciklama|isim/]],
  };
  H.aktarEsle = (tur, baslik) => {
    const alinan = new Set();
    return baslik.map(b => {
      const k = String(b || '').toLocaleLowerCase('tr-TR').trim();
      const a = k && H.AKTAR_ALANLAR[tur].find(([alan, , d]) => !alinan.has(alan) && d.test(k));
      if (!a) return '';
      alinan.add(a[0]); return a[0];
    });
  };
  const cariTurCoz = s => {
    const k = String(s || '').toLocaleLowerCase('tr-TR');
    if (/personel|çalışan|calisan|işçi/.test(k)) return 'personel';
    if (/(müşteri|musteri|alıcı).*(tedarik|satıcı)|ikisi|her\s*iki/.test(k)) return 'ikisi';
    if (/tedarik|satıcı|satici|toptancı/.test(k)) return 'tedarikci';
    return 'musteri';
  };
  H.aktarOku = (tur, tablo, esleme, db) => {
    const kucukTr = s => String(s || '').toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ').trim();
    const mevcut = (tur === 'cari' ? db.cariler : db.urunler) || [];
    const adlar = new Set(mevcut.map(x => kucukTr(x.ad))), vknler = new Set(mevcut.map(x => x.vkn).filter(Boolean));
    const kodlar = new Set(mevcut.map(x => kucukTr(x.kod)).filter(Boolean));
    const sonuc = [];
    tablo.slice(1).forEach((s, i) => {
      const v = {}; esleme.forEach((a, j) => { if (a && s[j] != null && String(s[j]).trim() !== '') v[a] = String(s[j]).trim(); });
      if (!Object.keys(v).length) return;
      const o = { satir: i + 2, durum: 'yeni', neden: '', kayit: null, stok: 0 };
      sonuc.push(o);
      if (!v.ad) { o.durum = 'atla'; o.neden = 'Ad boş'; return; }
      const ad = v.ad.replace(/\s+/g, ' ');
      if (tur === 'cari') {
        const vkn = String(v.vkn || '').replace(/\D/g, '');
        let acilis = 0;
        if (v.bakiye != null) acilis = H.sayiCoz(v.bakiye);
        else acilis = Math.abs(H.sayiCoz(v.borc)) - Math.abs(H.sayiCoz(v.alacak));
        o.kayit = { ad, kod: v.kod || '', tur: cariTurCoz(v.tur), vkn, vergiDairesi: v.vergiDairesi || '', tel: v.tel || '', eposta: v.eposta || '',
          adres: v.adres || '', il: v.il || '', ilce: v.ilce || '', postaKodu: String(v.postaKodu || '').replace(/\D/g, '').slice(0, 5), acilis: H.yuv(acilis), not: v.not || '' };
        if (vkn && vkn.length !== 10 && vkn.length !== 11) { o.durum = 'atla'; o.neden = 'Vergi no 10 / TC 11 hane olmalı (' + vkn + ')'; return; }
        if (adlar.has(kucukTr(ad))) { o.durum = 'atla'; o.neden = 'Bu adla cari zaten var'; return; }
        if (vkn && vknler.has(vkn)) { o.durum = 'atla'; o.neden = 'Bu vergi no ile cari zaten var'; return; }
        if (vkn) vknler.add(vkn);
      } else {
        let kdv = v.kdv != null ? Math.abs(H.sayiCoz(String(v.kdv).replace('%', ''))) : 20;
        if (kdv > 0 && kdv < 1) kdv = Math.round(kdv * 100);   // 0,20 → 20
        const hizmet = /hizmet/.test(kucukTr(v.tur)) || (!v.tur && /hizmet|işçilik|iscilik|danışman|kira/.test(kucukTr(ad)) && v.stok == null);
        o.kayit = { ad, kod: v.kod || '', tur: hizmet ? 'hizmet' : 'urun', birim: v.birim || (hizmet ? 'Hizmet' : 'Adet'), alisFiyat: H.yuv(Math.abs(H.sayiCoz(v.alisFiyat))),
          satisFiyat: H.yuv(Math.abs(H.sayiCoz(v.satisFiyat))), kdv: Math.round(kdv), barkod: v.barkod || '', stokTakip: !hizmet,
          kritikStok: v.kritikStok != null ? H.sayiCoz(v.kritikStok) : '' };
        o.stok = hizmet ? 0 : H.sayiCoz(v.stok);
        if (kdv > 100) { o.durum = 'atla'; o.neden = 'KDV oranı geçersiz'; return; }
        if (adlar.has(kucukTr(ad))) { o.durum = 'atla'; o.neden = 'Bu adla ürün / hizmet zaten var'; return; }
        if (v.kod && kodlar.has(kucukTr(v.kod))) { o.durum = 'atla'; o.neden = 'Bu kodla ürün zaten var'; return; }
        if (v.kod) kodlar.add(kucukTr(v.kod));
      }
      adlar.add(kucukTr(ad));
    });
    return sonuc;
  };

  H.analiz = (db, yon, bas, bit) => {
    const r = { cari: new Map(), urun: new Map(), ay: new Map(), toplam: { net: 0, kdv: 0, toplam: 0, belge: 0 } };
    const urunler = new Map((db.urunler || []).map(u => [u._id, u]));
    const adDizin = new Map();
    for (const x of urunler.values()) { const k = String(x.ad || '').trim().toLocaleLowerCase('tr-TR'); (adDizin.get(k) || adDizin.set(k, []).get(k)).push(x); }
    const adlaUrun = (adK, birim) => (adDizin.get(adK) || []).find(x => !birim || !x.birim || x.birim === birim);
    for (const b of H.etkinBelgeler(db)) {
      if (bas && b.tarih < bas) continue;
      if (bit && b.tarih > bit) continue;
      let isaret = 0;
      if (yon === 'satis' && b.tur === 'satis' && b.altTur !== 'gelir' && !H.iadeMi(b)) isaret = 1;
      if (yon === 'alis' && H.alisMi(b)) isaret = 1;
      if (yon === 'alis' && H.iadeMi(b)) isaret = -1;
      if (!isaret) continue;
      const t = H.belgeTutarK(b), kur = H.dovizli(b) ? +b.kur : 1;
      r.toplam.net += isaret * t.net; r.toplam.kdv += isaret * t.kdv; r.toplam.toplam += isaret * t.toplam; r.toplam.belge++;
      const ck = b.cariId || '';
      const c = r.cari.get(ck) || { cariId: ck, net: 0, kdv: 0, toplam: 0, belge: 0, son: '' };
      c.net += isaret * t.net; c.kdv += isaret * t.kdv; c.toplam += isaret * t.toplam; c.belge++; if (b.tarih > c.son) c.son = b.tarih;
      r.cari.set(ck, c);
      const ay = (b.tarih || '').slice(0, 7);
      r.ay.set(ay, (r.ay.get(ay) || 0) + isaret * t.net);
      const sl = b.satirlar || [], tlNet = sl.map(x => Math.round(H.satirTutar(x).net * kur));
      if (sl.length) tlNet[sl.length - 1] += t.net - tlNet.reduce((a, x) => a + x, 0);
      sl.forEach((s, si) => {
        const ad = String(s.aciklama || '(açıklamasız)').trim(), adK = ad.toLocaleLowerCase('tr-TR');
        const u = (s.urunId && urunler.get(s.urunId)) || adlaUrun(adK, s.birim);
        const ayni = adDizin.has(adK);
        const key = u ? u._id : 'a:' + adK + '|' + (s.birim || '');
        const o = r.urun.get(key) || { urunId: u ? u._id : '', ad: u ? u.ad : ad + (ayni ? ' (serbest satır)' : ''), birim: s.birim || (u && u.birim) || '', miktar: 0, net: 0 };
        o.miktar += isaret * (+s.miktar || 0); o.net += isaret * tlNet[si];
        r.urun.set(key, o);
      });
    }
    return r;
  };

  H.TEKRAR_PERIYOT = { hafta: 'Haftalık', ay: 'Aylık', ucay: '3 aylık', yil: 'Yıllık' };
  H.tekrarIleri = (tarih, periyot, gun) => {
    if (periyot === 'hafta') return H.gunEkle(tarih, 7);
    const n = periyot === 'yil' ? 12 : periyot === 'ucay' ? 3 : 1;
    const ay = H.ayEkle(tarih.slice(0, 7), n), g = +gun || +tarih.slice(8, 10);
    const ayGun = new Date(Date.UTC(+ay.slice(0, 4), +ay.slice(5, 7), 0)).getUTCDate();
    return ay + '-' + String(Math.min(g, ayGun)).padStart(2, '0');
  };
  H.tekrarZamaniGelen = (liste, bugun) => {
    const r = [];
    for (const t of liste || []) {
      if (t.pasif || !t.sonraki) continue;
      const tarihler = []; let d = t.sonraki;
      while (d <= bugun && (!t.bitis || d <= t.bitis) && tarihler.length < 24) { tarihler.push(d); d = H.tekrarIleri(d, t.periyot, t.gun); }
      if (tarihler.length) r.push({ t, tarihler, sonraki: d });
    }
    return r;
  };

  H.KILITLI_TABLOLAR = ['belgeler', 'hareketler', 'stokHareketleri'];
  H.kilitIhlali = (kilit, tablo, eski, yeni) => {
    if (!kilit || !H.KILITLI_TABLOLAR.includes(tablo)) return false;
    const icinde = k => k && k.tarih && k.tarih <= kilit;
    if (!icinde(eski) && !icinde(yeni)) return false;
    if (eski && yeni) {
      const kanon = v => Array.isArray(v) ? '[' + v.map(kanon).join(',') + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).sort().map(x => JSON.stringify(x) + ':' + kanon(v[x])).join(',') + '}' : JSON.stringify(v);
      const sade = k => { const o = Object.assign({}, k); for (const x of ['eBelge', 'eIrsaliye', 'epostaGonderim', 'sms', '_d', '_s']) delete o[x]; return kanon(o); };
      if (sade(eski) === sade(yeni)) return false;
    }
    return true;
  };

  H.dovizAcik = (db, cariId) => {
    const d = H.dagitim(db), r = {};
    for (const b of H.etkinBelgeler(db)) {
      if (b.cariId !== cariId || !H.dovizli(b)) continue;
      const k = d.kalan.get(b._id) || 0;
      if (k <= 0) continue;
      const pb = b.paraBirimi, o = r[pb] = r[pb] || { satis: 0, gider: 0, tl: 0 };
      o[b.tur === 'satis' ? 'satis' : 'gider'] += Math.round(k / +b.kur); o.tl += H.YON[b.tur] * k;
    }
    return r;
  };

  H.baBs = (db, ay, esikTL) => {
    const esik = H.kurus(esikTL == null ? 5000 : esikTL), cari = new Map((db.cariler || []).map(c => [c._id, c]));
    const top = { ba: new Map(), bs: new Map() };
    for (const b of H.etkinBelgeler(db)) {
      if ((b.tarih || '').slice(0, 7) !== ay || !b.cariId) continue;
      let yon = '';
      if (b.tur === 'satis' && (b.altTur !== 'gelir' || H.iadeMi(b))) yon = 'bs';
      else if (b.tur === 'gider' && (b.altTur === 'alis' || b.altTur === 'fis' || !b.altTur)) yon = 'ba';
      if (!yon) continue;
      const c = cari.get(b.cariId) || {}, vkn = String(c.vkn || '').replace(/\D/g, '');
      if (vkn.length !== 10 && vkn.length !== 11) continue;
      const o = top[yon].get(b.cariId) || { cariId: b.cariId, unvan: c.ad || '', vkn, belge: 0, tutar: 0 };
      o.belge++; o.tutar += H.belgeTutarK(b).net; top[yon].set(b.cariId, o);
    }
    const liste = m => [...m.values()].filter(x => x.tutar >= esik).sort((a, b) => b.tutar - a.tutar);
    return { ba: liste(top.ba), bs: liste(top.bs), esik };
  };

  H.MUH_KOD = { alicilar: '120', saticilar: '320', personel: '335', satis: '600', digerGelir: '602', hesaplananKdv: '391', indirilecekKdv: '191',
    ticariMal: '153', gider: '770', sorumluKdv: '360', stopaj: '360', pesinVergi: '193', bagkur: '361', borsa: '336', smm: '621', kasa: '100', banka: '102', alinanCek: '101', verilenCek: '103', kart: '309', sermaye: '500',
    kredi: '300', finansman: '780', demirbas: '255', birikmisAmortisman: '257', amortismanGider: '770' };
  H.acilisStokMu = h => !!h && h.tur === 'giris' && (h.acilis === true || /^açılış/i.test(String(h.aciklama || '')));
  H.faturaListesi = (db, yon, bas, bit) => {
    const cari = new Map((db.cariler || []).map(c => [c._id, c]));
    const r = [];
    for (const b of H.etkinBelgeler(db)) {
      if ((bas && b.tarih < bas) || (bit && b.tarih > bit)) continue;
      const tip = b.tur === 'satis' ? (H.iadeMi(b) ? 'iade' : b.altTur === 'gelir' ? 'gelir' : 'satis') : (H.alisMi(b) ? 'alis' : 'gider');
      if (yon === 'satis' ? !['satis', 'gelir'].includes(tip) : yon === 'alis' ? !['alis', 'iade'].includes(tip) : tip !== 'gider') continue;
      const t = H.belgeTutarK(b), k = H.belgeKdvKirilimTL(b), c = cari.get(b.cariId) || {};
      const o = { tarih: b.tarih, no: b.no, eBelgeNo: (b.eBelge && b.eBelge.no) || '', belgeTuru: b.eBelge && (b.eBelge.ettn || b.eBelge.elle) ? (b.eBelge.tur === 'eArsiv' ? 'e-Arşiv' : b.eBelge.tur === 'eSmm' ? 'e-SMM' : b.eBelge.tur === 'eMustahsil' ? 'e-Müstahsil' : 'e-Fatura') : (b.altTur === 'mustahsil' ? 'Müstahsil makbuzu' : H.smmMi(b) ? 'Serbest meslek makbuzu' : tip === 'iade' ? 'İade faturası' : tip === 'gider' ? 'Fiş / fatura' : 'Kâğıt'),
        unvan: c.ad || '', vkn: c.vkn || '', vergiDairesi: c.vergiDairesi || '', kategori: b.kategori || '', iade: tip === 'iade',
        net: t.net, kdv: t.kdv, tevk: t.tevk, toplam: t.toplam, stopaj: (t.kesintiler || {}).stopaj || 0, bagkur: (t.kesintiler || {}).bagkur || 0, borsa: (t.kesintiler || {}).borsa || 0, doviz: H.dovizli(b) ? b.paraBirimi + ' ' + (t.doviz.toplam / 100).toFixed(2) + ' (kur ' + b.kur + ')' : '' };
      for (const oran of ['0', '1', '10', '20']) { o['m' + oran] = (k[oran] || {}).net || 0; o['k' + oran] = (k[oran] || {}).kdv || 0; }
      o.mDiger = Object.keys(k).filter(x => !['0', '1', '10', '20'].includes(x)).reduce((s, x) => s + k[x].net, 0);
      r.push(o);
    }
    return r.sort((a, b) => (a.tarih + a.no).localeCompare(b.tarih + b.no));
  };
  H.yevmiye = (db, bas, bit, kodlar, secenek) => {
    const K = Object.assign({}, H.MUH_KOD, kodlar || {});
    const cari = new Map((db.cariler || []).map(c => [c._id, c])), hesap = new Map((db.hesaplar || []).map(a => [a._id, a]));
    const alt = id => { const c = cari.get(id); return c ? (c.kod || c.ad) : 'Çeşitli'; };
    const altAd = id => { const c = cari.get(id); return c ? c.ad : 'Çeşitli'; };
    const hesapKod = id => { const a = hesap.get(id) || {}; return { kasa: K.kasa, banka: K.banka, cekAlinan: K.alinanCek, cekVerilen: K.verilenCek, kart: K.kart, kredi: K.kredi }[a.tur] || K.kasa; };
    const borcluKod = id => { const c = cari.get(id); return c && c.tur === 'personel' ? K.personel : c && c.tur === 'musteri' ? K.alicilar : K.saticilar; };
    const cariKod = (id, yon) => { const c = cari.get(id); if (!c || c.tur === 'ikisi' || !c.tur) return yon === 'tahsilat' ? K.alicilar : K.saticilar;
      return c.tur === 'personel' ? K.personel : c.tur === 'musteri' ? K.alicilar : K.saticilar; };
    const satirlar = []; let fis = 0;
    const cariTam = new Map(); for (const c of db.cariler || []) if (c.muhKod) cariTam.set(c.kod || c.ad, String(c.muhKod).trim());
    const yaz = (tarih, belge, aciklama, kalemler) => {
      fis++;
      for (const [hesapK, altH, altA, borc, alacak] of kalemler) if (borc || alacak) satirlar.push({ fis, tarih, belge, aciklama, hesap: hesapK, alt: altH, altAd: altA, borc, alacak, tam: (altH && cariTam.get(altH)) || hesapK });
    };
    const demirbasBelge = new Map(); for (const d of db.demirbaslar || []) if (d.belgeId && !d.iptal) demirbasBelge.set(d.belgeId, d.hesapKod || K.demirbas);
    if (secenek && secenek.acilis) {
      const k = [];
      for (const a of db.hesaplar || []) { const t = H.kurus(a.acilis); if (t) k.push([hesapKod(a._id), a.ad || '', a.ad || '', t > 0 ? t : 0, t < 0 ? -t : 0]); }
      for (const c of db.cariler || []) { const t = H.kurus(c.acilis); if (t) k.push([cariKod(c._id, t > 0 ? 'tahsilat' : 'odeme'), alt(c._id), altAd(c._id), t > 0 ? t : 0, t < 0 ? -t : 0]); }
      const urun = new Map((db.urunler || []).map(u => [u._id, u]));
      const stok = (db.stokHareketleri || []).filter(H.acilisStokMu).reduce((t, h) => t + Math.round((+h.miktar || 0) * (+h.birimMaliyet || +(urun.get(h.urunId) || {}).alisFiyat || 0) * 100), 0);
      if (stok) k.push([K.ticariMal, '', '', stok, 0]);
      const fark = k.reduce((t, x) => t + x[3] - x[4], 0);
      if (fark) k.push([K.sermaye, '', '', fark < 0 ? -fark : 0, fark > 0 ? fark : 0]);
      if (k.length) yaz(bas || (db.cariler || []).map(c => c.acilisTarih).filter(Boolean).sort()[0] || '2000-01-01', 'AÇILIŞ', 'Açılış fişi', k);
    }
    for (const b of H.etkinBelgeler(db)) {
      if ((bas && b.tarih < bas) || (bit && b.tarih > bit)) continue;
      const t = H.belgeTutarK(b), ac = [b.kategori, altAd(b.cariId)].filter(Boolean).join(' · ');
      if (H.iadeMi(b)) yaz(b.tarih, b.no, 'İade faturası · ' + ac, [[K.saticilar, alt(b.cariId), altAd(b.cariId), t.toplam, 0], [K.ticariMal, '', '', 0, t.net], [K.indirilecekKdv, '', '', 0, t.kdv - t.tevk], [K.sorumluKdv, '', '', 0, 0]]);
      else if (H.smmMi(b)) yaz(b.tarih, b.no, 'Serbest meslek makbuzu · ' + ac, [[K.alicilar, alt(b.cariId), altAd(b.cariId), t.toplam, 0],
        [K.pesinVergi, '', '', (t.kesintiler || {}).stopaj || 0, 0], [K.satis, '', '', 0, t.net], [K.hesaplananKdv, '', '', 0, t.kdv - t.tevk]]);
      else if (b.tur === 'satis') yaz(b.tarih, b.no, (b.altTur === 'gelir' ? 'Diğer gelir · ' : 'Satış faturası · ') + ac,
        [[K.alicilar, alt(b.cariId), altAd(b.cariId), t.toplam, 0], [b.altTur === 'gelir' ? K.digerGelir : K.satis, '', '', 0, t.net], [K.hesaplananKdv, '', '', 0, t.kdv - t.tevk]]);
      else if (b.altTur === 'mustahsil') {
        const ks = t.kesintiler || {};
        yaz(b.tarih, b.no, 'Müstahsil makbuzu · ' + ac, [[K.ticariMal, '', '', t.net, 0], [K.stopaj, '', '', 0, ks.stopaj || 0], [K.bagkur, '', '', 0, ks.bagkur || 0],
          [K.borsa, '', '', 0, ks.borsa || 0], [borcluKod(b.cariId), alt(b.cariId), altAd(b.cariId), 0, t.toplam]]);
      }
      else {
        const alis = b.altTur === 'alis', dmb = demirbasBelge.get(b._id);
        yaz(b.tarih, b.no, (dmb ? 'Demirbaş alışı · ' : alis ? 'Alış faturası · ' : b.krediId ? 'Kredi faizi · ' : 'Gider · ') + ac, [[dmb || (alis ? K.ticariMal : b.krediId ? K.finansman : K.gider), '', '', t.net, 0], [K.indirilecekKdv, '', '', t.kdv, 0],
          [K.sorumluKdv, '', '', 0, t.tevk], [borcluKod(b.cariId), alt(b.cariId), altAd(b.cariId), 0, t.toplam]]);
      }
    }
    if (secenek && secenek.smm) {
      const takip = new Set((db.urunler || []).filter(H.stokTakipli).map(u => u._id)), sdOnbellek = new Map();
      const sdTarih = t => { if (!sdOnbellek.has(t)) sdOnbellek.set(t, H.stokDurumu(db, t)); return sdOnbellek.get(t); };
      for (const b of H.etkinBelgeler(db)) {
        if (b.tur !== 'satis' || b.altTur === 'gelir' || H.iadeMi(b) || (bas && b.tarih < bas) || (bit && b.tarih > bit)) continue;
        const m = (b.satirlar || []).filter(x => x.urunId && takip.has(x.urunId)).reduce((t, x) => t + Math.round((+x.miktar || 0) * ((sdTarih(b.tarih).get(x.urunId) || {}).ortMaliyet || 0) * 100), 0);
        if (m > 0) yaz(b.tarih, b.no, 'Satılan malın maliyeti · ' + altAd(b.cariId), [[K.smm, '', '', m, 0], [K.ticariMal, '', '', 0, m]]);
      }
    }
    if (secenek && secenek.amortisman) for (const d of (db.demirbaslar || []).filter(x => !x.iptal)) for (const p of H.amortismanPlani(d)) {
      const t = p.yil + '-12-31'; if ((bas && t < bas) || (bit && t > bit)) continue;
      yaz(t, d.kod || '', 'Amortisman ' + p.yil + ' · ' + (d.ad || ''), [[d.giderKod || K.amortismanGider, '', '', p.tutar, 0], [K.birikmisAmortisman, '', '', 0, p.tutar]]);
    }
    for (const h of db.hareketler || []) {
      if (h.iptal || (bas && h.tarih < bas) || (bit && h.tarih > bit)) continue;
      const tt = H.kurus(h.tutar), ac = [h.aciklama, altAd(h.cariId)].filter(Boolean).join(' · ');
      if (h.tur === 'tahsilat') yaz(h.tarih, h.belgeNo || '', 'Tahsilat · ' + ac, [[hesapKod(h.hesapId), '', '', tt, 0], [cariKod(h.cariId, 'tahsilat'), alt(h.cariId), altAd(h.cariId), 0, tt]]);
      else if (h.tur === 'odeme') yaz(h.tarih, h.belgeNo || '', 'Ödeme · ' + ac, [[cariKod(h.cariId, 'odeme'), alt(h.cariId), altAd(h.cariId), tt, 0], [hesapKod(h.hesapId), '', '', 0, tt]]);
      else if (h.tur === 'virman') yaz(h.tarih, '', 'Virman · ' + (h.aciklama || ''), [[hesapKod(h.hedefHesapId), '', '', tt, 0], [hesapKod(h.hesapId), '', '', 0, tt]]);
    }
    return satirlar.sort((a, b) => a.tarih.localeCompare(b.tarih) || a.fis - b.fis);
  };

  H.BORDRO_VARSAYILAN = { yil: 2026, asgariBrut: 33030, sgkIsci: 14, issizIsci: 1, sgkIsveren: 21.75, tesvikPuan: 0, issizIsveren: 2, tavan: 297270, damgaBinde: 7.59,
    kidemTavan: [['2026-01-01', 64948.77], ['2026-07-01', 73729.87]],
    dilim: [[190000, 15], [400000, 20], [1500000, 27], [5300000, 35], [0, 40]] };
  H.BORDRO_YILLAR = { 2026: H.BORDRO_VARSAYILAN, 2027: Object.assign({}, H.BORDRO_VARSAYILAN, { yil: 2027, asgariBrut: 42966, tavan: 386694,
    dilim: [[240000, 15], [500000, 20], [1900000, 27], [6700000, 35], [0, 40]] }) };
  H.bordroParam = p => Object.assign({}, H.BORDRO_VARSAYILAN, p || {});
  H.bordroYilParam = (ayar, yil) => {
    yil = +yil; const a = ayar || {}, eski = a.bordro, Y = a.bordroYillar || {};
    let kayitli = Y[yil] || (eski && (+eski.yil || 2026) === yil ? eski : null);
    if (kayitli && kayitli.asgariBrut < 1000) { kayitli = Object.assign({}, kayitli); for (const a of ['asgariBrut', 'tavan', 'dilim', 'kidemTavan']) delete kayitli[a]; }
    const son = Math.max(...Object.keys(H.BORDRO_YILLAR).map(Number).filter(y => y <= yil), 2026);
    const taban = H.BORDRO_YILLAR[yil] || Object.assign({}, H.BORDRO_YILLAR[son], { eksik: ['asgari ücret', 'SGK tavanı', 'gelir vergisi dilimleri'] });
    const onceki = Object.keys(Y).map(Number).filter(y => y < yil).sort((x, y) => y - x).map(y => Y[y])[0] || (eski && (+eski.yil || 2026) < yil ? eski : null);
    const p = Object.assign({}, taban, onceki ? { tesvikPuan: onceki.tesvikPuan || 0 } : {}, kayitli || {}, { yil });
    p.eksik = kayitli && kayitli.dilim ? [] : taban.eksik || [];
    p.kidemTavan = H.KIDEM_TAVAN.concat((kayitli && kayitli.kidemTavan) || []);   // aynı tarihte yöneticinin yazdığı sonda → o geçer
    return p;
  };
  H.kidemTavanEksik = (tarih, liste) => { const bas = tarih.slice(0, 4) + (tarih.slice(5, 7) < '07' ? '-01-01' : '-07-01'); return !(liste || H.KIDEM_TAVAN).some(([b, v]) => v > 0 && b >= bas && b <= tarih); };
  H.gvTarife = (matrahK, dilim) => {
    let kalan = Math.max(0, matrahK), alt = 0, vergi = 0;
    for (const [ust, oran] of dilim) {
      const ustK = ust ? Math.round(ust * 100) : Infinity;
      const pay = Math.min(kalan, ustK - alt); if (pay <= 0) break;
      vergi += pay * oran / 100; kalan -= pay; alt = ustK;
    }
    return Math.round(vergi);
  };
  H.bordro = (brutTL, ay, oncekiMatrahK, param, gun) => {
    const p = H.bordroParam(param), brut = H.kurus(brutTL), onceki = oncekiMatrahK || 0;
    const g = Math.min(30, Math.max(0, gun == null || gun === '' ? 30 : Math.round(+gun) || 0)), oranG = g / 30;
    const sgkMatrah = Math.min(brut, Math.round(p.tavan * 100 * oranG));
    const sgkIsci = Math.round(sgkMatrah * p.sgkIsci / 100), issizIsci = Math.round(sgkMatrah * p.issizIsci / 100);
    const gvMatrah = brut - sgkIsci - issizIsci;
    const gvHesaplanan = H.gvTarife(onceki + gvMatrah, p.dilim) - H.gvTarife(onceki, p.dilim);
    const aBrut = Math.round(p.asgariBrut * 100), aMatrah = aBrut - Math.round(aBrut * p.sgkIsci / 100) - Math.round(aBrut * p.issizIsci / 100);
    const aOnceki = aMatrah * Math.max(0, (ay || 1) - 1);
    const aMatrahG = Math.round(aMatrah * oranG);   // çalışılan güne isabet eden asgari ücret matrahı
    const gvIstisna = Math.min(gvHesaplanan, H.gvTarife(aOnceki + aMatrahG, p.dilim) - H.gvTarife(aOnceki, p.dilim));
    const dvHesaplanan = Math.round(brut * p.damgaBinde / 1000), dvIstisna = Math.min(dvHesaplanan, Math.round(aBrut * oranG * p.damgaBinde / 1000));
    const gv = gvHesaplanan - gvIstisna, dv = dvHesaplanan - dvIstisna;
    const sgkIsveren = Math.round(sgkMatrah * Math.max(0, p.sgkIsveren - (p.tesvikPuan || 0)) / 100), issizIsveren = Math.round(sgkMatrah * p.issizIsveren / 100);
    return { gun: g, eksikGun: 30 - g, brut, sgkMatrah, sgkIsci, issizIsci, gvMatrah, gvHesaplanan, gvIstisna, gv, dvHesaplanan, dvIstisna, dv,
      net: brut - sgkIsci - issizIsci - gv - dv, sgkIsveren, issizIsveren, maliyet: brut + sgkIsveren + issizIsveren,
      kesintiDevlet: sgkIsci + issizIsci + gv + dv + sgkIsveren + issizIsveren, kumulatifMatrah: onceki + gvMatrah };
  };
  H.oncekiMatrah = (db, cariId, ayStr) => {
    const c = (db.cariler || []).find(x => x._id === cariId), d = c && c.gvDevir;
    const devir = d && String(d.yil) === ayStr.slice(0, 4) && (!d.ay || ayStr.slice(5, 7) > String(d.ay).padStart(2, '0')) ? H.kurus(d.tutar) : 0;
    return devir + (db.belgeler || []).filter(b => !b.iptal && b.bordro && b.cariId === cariId &&
      b.bordro.ay.slice(0, 4) === ayStr.slice(0, 4) && b.bordro.ay < ayStr).reduce((t, b) => t + (b.bordro.gvMatrah || 0), 0);
  };

  H.KIDEM_TAVAN = [['2026-01-01', 64948.77], ['2026-07-01', 73729.87]];
  H.kidemTavan = (tarih, liste) => { let t = 0; for (const [b, v] of (liste || H.KIDEM_TAVAN).slice().sort((x, y) => x[0].localeCompare(y[0]))) if (b <= tarih) t = v; return t; };
  H.gunFarki = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
  H.kidemIhbar = (o, param) => {
    const p = H.bordroParam(param), gun = Math.max(0, H.gunFarki(o.giris, o.cikis) + 1);
    const giydirilmis = H.kurus(o.giydirilmisBrut), tavanTL = H.kidemTavan(o.cikis, p.kidemTavan), tavan = H.kurus(tavanTL);
    const kidemUcret = tavan ? Math.min(giydirilmis, tavan) : giydirilmis;
    const kidemHak = o.kidemHak !== false && gun >= 365;
    const kidemBrut = kidemHak ? Math.round(kidemUcret * gun / 365) : 0;
    const kidemDv = Math.round(kidemBrut * p.damgaBinde / 1000);
    const ihbarGun = gun < 183 ? 14 : gun < 548 ? 28 : gun < 1096 ? 42 : 56;
    const ihbarBrut = o.ihbar ? Math.round(giydirilmis / 30 * ihbarGun) : 0;
    const onceki = o.oncekiMatrahK || 0;
    const ihbarGv = ihbarBrut ? H.gvTarife(onceki + ihbarBrut, p.dilim) - H.gvTarife(onceki, p.dilim) : 0;
    const ihbarDv = Math.round(ihbarBrut * p.damgaBinde / 1000);
    const yil = Math.floor(gun / 365), ay = Math.floor((gun % 365) / 30.4167), gunK = gun - yil * 365 - Math.round(ay * 30.4167);
    return { gun, sure: { yil, ay, gun: Math.max(0, gunK) }, tavan, tavanAsildi: !!tavan && giydirilmis > tavan, kidemHak, kidemUcret, kidemBrut, kidemDv,
      kidemNet: kidemBrut - kidemDv, ihbarGun, ihbarBrut, ihbarGv, ihbarDv, ihbarNet: ihbarBrut - ihbarGv - ihbarDv,
      toplamBrut: kidemBrut + ihbarBrut, toplamNet: kidemBrut - kidemDv + ihbarBrut - ihbarGv - ihbarDv, devlet: kidemDv + ihbarGv + ihbarDv };
  };

  H.SGK_EKSIK_NEDEN = { '01': 'İstirahat', '03': 'Disiplin cezası', '04': 'Gözaltına alınma', '05': 'Tutukluluk', '06': 'Kısmi istihdam', '07': 'Puantaj kayıtları',
    '08': 'Grev', '09': 'Lokavt', '10': 'Genel hayatı etkileyen olaylar', '11': 'Doğal afet', '12': 'Birden fazla', '13': 'Diğer', '15': 'Devamsızlık',
    '16': 'Fesih tarihinde çalışmamış', '17': 'Ev hizmetlerinde 30 günden az', '18': 'Kısa çalışma ödeneği', '19': 'Ücretsiz doğum izni', '20': 'Ücretsiz yol izni',
    '21': 'Diğer ücretsiz izin', '22': '5434 SK ek 76, GSSK geçici 20' };
  H.sgkListesi = (db, ay) => {
    const cari = new Map((db.cariler || []).map(c => [c._id, c]));
    return (db.belgeler || []).filter(b => !b.iptal && b.bordro && b.bordro.ay === ay).map(b => {
      const c = cari.get(b.cariId) || {}, d = b.bordro, ad = String(c.ad || '').trim().split(/\s+/), soyad = ad.length > 1 ? ad.pop() : '';
      return { cariId: b.cariId, tckn: String(c.vkn || '').replace(/\D/g, ''), ad: ad.join(' '), soyad, gun: d.gun == null ? 30 : d.gun,
        pek: d.sgkMatrah, eksikGun: d.eksikGun || 0, eksikNeden: d.eksikNeden || '', giris: c.iseGiris || '', cikis: c.istenCikis || '' };
    }).sort((a, b) => (a.soyad + a.ad).localeCompare(b.soyad + b.ad, 'tr'));
  };

  H.isletmeDefteri = (db, bas, bit) => {
    const cari = new Map((db.cariler || []).map(c => [c._id, c])), gelir = [], gider = [];
    const belgeTuru = b => b.eBelge && (b.eBelge.ettn || b.eBelge.elle) ? ({ eArsiv: 'e-Arşiv Fatura', eSmm: 'e-Serbest Meslek Makbuzu', eMustahsil: 'e-Müstahsil Makbuzu' }[b.eBelge.tur] || 'e-Fatura')
      : b.altTur === 'mustahsil' ? 'Müstahsil Makbuzu' : H.smmMi(b) ? 'Serbest Meslek Makbuzu' : b.altTur === 'gelir' ? 'Diğer' : b.altTur === 'maas' || b.altTur === 'vergi' || b.altTur === 'banka' ? 'Diğer' : 'Fatura';
    const demirbasBelge = new Set((db.demirbaslar || []).filter(d => d.belgeId && !d.iptal).map(d => d.belgeId));
    for (const b of H.etkinBelgeler(db)) {
      if ((bas && b.tarih < bas) || (bit && b.tarih > bit)) continue;
      const t = H.belgeTutarK(b), c = cari.get(b.cariId) || {}, vkn = String(c.vkn || '').replace(/\D/g, '');
      const o = { tarih: b.tarih, no: (b.eBelge && b.eBelge.no) || b.no || '', belgeTuru: belgeTuru(b), vkn, unvan: c.ad || '', aciklama: b.aciklama || b.kategori || '',
        kategori: b.kategori || '', net: t.net, kdv: t.kdv, tevk: t.tevk, stopaj: (t.kesintiler || {}).stopaj || 0, toplam: t.toplam,
        kdvOran: [...new Set((b.satirlar || []).map(s => +s.kdv || 0))].join(' / ') };
      if (H.iadeMi(b)) gider.push(Object.assign(o, { alisTuru: 'Satıştan İade', kayitTuru: 'İndirilecek Giderler', iade: true }));
      else if (b.tur === 'satis') gelir.push(Object.assign(o, { satisTuru: H.smmMi(b) ? 'Serbest Meslek Kazancı' : b.altTur === 'gelir' ? 'Diğer Gelir' : 'Normal Satış',
        kayitTuru: H.smmMi(b) ? 'Serbest Meslek Geliri' : b.altTur === 'gelir' ? 'Diğer Gelirler' : 'Satışlar' }));
      else if (demirbasBelge.has(b._id)) gider.push(Object.assign(o, { alisTuru: 'Normal Alım', kayitTuru: 'Amortismana Tabi İktisadi Kıymet', altTur: 'Demirbaş', demirbas: true }));
      else gider.push(Object.assign(o, { alisTuru: 'Normal Alım', kayitTuru: H.alisMi(b) ? 'Mal Alışı' : 'İndirilecek Giderler',
        altTur: H.alisMi(b) ? '' : ({ maas: 'Personel Giderleri', vergi: 'Vergi, Resim ve Harçlar / SGK', banka: 'Finansman Giderleri' }[b.altTur] || b.kategori || 'Diğer Giderler') }));
    }
    for (const d of (db.demirbaslar || []).filter(x => !x.iptal)) for (const p of H.amortismanPlani(d)) {
      const t = p.yil + '-12-31'; if ((bas && t < bas) || (bit && t > bit)) continue;
      gider.push({ tarih: t, no: d.kod || '', belgeTuru: 'Diğer', vkn: '', unvan: '', aciklama: 'Amortisman ' + p.yil + ' · ' + (d.ad || ''), kategori: 'Amortisman', net: p.tutar, kdv: 0, tevk: 0, stopaj: 0, toplam: p.tutar,
        kdvOran: '', alisTuru: 'Normal Alım', kayitTuru: 'İndirilecek Giderler', altTur: 'Amortisman Giderleri', amortisman: true });
    }
    const s = (l, k) => l.reduce((x, r) => x + (k === 'net' && r.demirbas ? 0 : r.iade ? -r[k] : r[k]), 0);
    const sirala = l => l.sort((a, b) => (a.tarih + a.no).localeCompare(b.tarih + b.no));
    return { gelir: sirala(gelir), gider: sirala(gider), ozet: { gelir: s(gelir, 'net'), gider: s(gider, 'net'), kar: s(gelir, 'net') - s(gider, 'net'),
      hesaplananKdv: s(gelir, 'kdv'), indirilecekKdv: s(gider, 'kdv'), stopaj: s(gelir, 'stopaj') } };
  };

  H.amortismanPlani = d => {
    const maliyet = H.kurus(d.tutar), omur = Math.max(1, Math.round(+d.omur || 1)), y0 = +String(d.alisTarih || '').slice(0, 4), ay = +String(d.alisTarih || '').slice(5, 7) || 1;
    if (!maliyet || !y0) return [];
    const cikisYil = d.cikis && d.cikis.tarih ? +d.cikis.tarih.slice(0, 4) : 0;
    const r = []; let birikmis = 0;
    const ekle = (yil, oran, t) => { if (cikisYil && yil >= cikisYil) return false; birikmis += t; r.push({ yil, oran, tutar: t, birikmis, net: maliyet - birikmis }); return true; };
    if (d.yontem === 'azalan') {
      const oran = Math.min(2 / omur, 0.5);
      for (let i = 0; i < omur && birikmis < maliyet; i++) { const net = maliyet - birikmis; if (!ekle(y0 + i, Math.round(oran * 10000) / 100, i === omur - 1 ? net : Math.round(net * oran))) break; }
    } else {
      const yillik = Math.round(maliyet / omur), kist = !!d.kist && ay > 1, oran = Math.round(10000 / omur) / 100;
      const n = kist ? omur + 1 : omur;
      for (let i = 0; i < n && birikmis < maliyet; i++) {
        let t = kist && i === 0 ? Math.round(yillik * (13 - ay) / 12) : yillik;
        if (i === n - 1 || birikmis + t > maliyet) t = maliyet - birikmis;
        if (!ekle(y0 + i, oran, t)) break;
      }
    }
    return r;
  };
  H.amortismanYili = (db, yil) => (db.demirbaslar || []).filter(d => !d.iptal).map(d => ({ demirbas: d, tutar: (H.amortismanPlani(d).find(p => p.yil === +yil) || {}).tutar || 0 })).filter(x => x.tutar);

  H.ayGunuEkle = (tarih, n) => {
    const ay = H.ayEkle(tarih.slice(0, 7), n), son = +H.gunEkle(H.ayEkle(ay, 1) + '-01', -1).slice(8);
    return ay + '-' + String(Math.min(+tarih.slice(8, 10), son)).padStart(2, '0');
  };
  H.krediPlani = o => {
    const P = H.kurus(o.anapara), n = Math.max(1, Math.round(+o.taksitSay || 1)), f = (+o.faizOran || 0) / 100, v = (+o.vergiOran || 0) / 100, r = f * (1 + v);
    if (!P || !o.ilkVade) return [];
    const taksit = r ? Math.round(P * r / (1 - Math.pow(1 + r, -n))) : Math.round(P / n);
    const l = []; let kalan = P;
    for (let i = 0; i < n; i++) {
      const faiz = Math.round(kalan * f), vergi = Math.round(faiz * v);
      let anapara = i === n - 1 ? kalan : Math.min(kalan, Math.max(0, taksit - faiz - vergi));
      kalan -= anapara;
      l.push({ no: i + 1, vade: H.ayGunuEkle(o.ilkVade, i * Math.max(1, +o.periyotAy || 1)), anapara: anapara / 100, faiz: faiz / 100, vergi: vergi / 100, toplam: (anapara + faiz + vergi) / 100 });
    }
    return l;
  };
  H.KREDI_HESAP = 'kredi';
  H.krediDurumlari = (db, bugun) => (db.krediler || []).filter(k => !k.iptal).map(k => {
    const t = (k.taksitler || []).map(x => Object.assign({}, x, { odendi: !!x.odeme, gecikti: !x.odeme && !!bugun && x.vade < bugun }));
    const acik = t.filter(x => !x.odendi).sort((a, b) => (a.vade || '').localeCompare(b.vade || '') || a.no - b.no);
    return { kredi: k, taksitler: t, kalanAnapara: acik.reduce((s, x) => s + H.kurus(x.anapara), 0), kalanToplam: acik.reduce((s, x) => s + H.kurus(x.toplam), 0),
      odenenSay: t.length - acik.length, sonraki: acik[0] || null, gecikmis: acik.filter(x => x.gecikti), kapandi: !acik.length };
  });

  H.butceKarsilastir = (db, yil, butce) => {
    const g = H.gelirGider(db, yil), K = (butce && butce.kalemler) || {}, bos = () => Array(12).fill(0);
    const hedef = a => (K[a] || []).slice(0, 12).concat(bos()).slice(0, 12).map(x => H.kurus(x));
    const r = [{ anahtar: 'satis', ad: 'Satışlar', grup: 'gelir', gercek: g.toplam.satis }, { anahtar: 'digerGelir', ad: 'Diğer gelirler', grup: 'gelir', gercek: g.toplam.digerGelir },
      { anahtar: 'alis', ad: 'Mal alışları', grup: 'gider', gercek: g.toplam.alis }];
    const katlar = new Set(Object.keys(g.giderler).concat(Object.keys(K).filter(a => a.startsWith('gider:')).map(a => a.slice(6))));
    for (const kat of [...katlar].sort((a, b) => a.localeCompare(b, 'tr'))) r.push({ anahtar: 'gider:' + kat, ad: kat, grup: 'gider', gercek: g.giderler[kat] || bos() });
    for (const x of r) { x.hedef = hedef(x.anahtar); x.gercek = x.gercek.slice(); }
    return r;
  };

  H.etiketKar = (db, bas, bit) => {
    const m = new Map();
    for (const b of H.etkinBelgeler(db)) {
      if ((bas && b.tarih < bas) || (bit && b.tarih > bit)) continue;
      const e = String(b.etiket || '').trim(), net = H.belgeTutarK(b).net;
      if (!m.has(e)) m.set(e, { etiket: e, satis: 0, digerGelir: 0, alis: 0, gider: 0, belge: 0 });
      const x = m.get(e); x.belge++;
      if (H.iadeMi(b)) x.alis -= net; else if (b.tur === 'satis') { if (b.altTur === 'gelir') x.digerGelir += net; else x.satis += net; }
      else if (H.alisMi(b)) x.alis += net; else x.gider += net;
    }
    return [...m.values()].map(x => Object.assign(x, { kar: x.satis + x.digerGelir - x.alis - x.gider }))
      .sort((a, b) => (a.etiket ? 0 : 1) - (b.etiket ? 0 : 1) || a.etiket.localeCompare(b.etiket, 'tr'));
  };

  const EAN_L = ['3211', '2221', '2122', '1411', '1132', '1231', '1114', '1312', '1213', '3112'].map(s => s.split('').map(Number));
  const EAN_G = EAN_L.map(p => p.slice().reverse());
  const EAN_ILK = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
  H.eanDenetim = s => { const d = s.split('').map(Number), c = d.pop(); let t = 0; d.reverse().forEach((x, i) => { t += x * (i % 2 ? 1 : 3); }); return (10 - t % 10) % 10 === c; };
  H.barkodCoz = satir => {
    const dene = px => {
      const n = px.length; if (n < 60) return null;
      let mn = 255, mx = 0; for (const v of px) { if (v < mn) mn = v; if (v > mx) mx = v; }
      if (mx - mn < 40) return null;
      const esik = (mn + mx) / 2, kosu = [], renk = [];   // renk: 1 koyu (çubuk), 0 açık
      let r = px[0] < esik ? 1 : 0, b = 0;
      for (let i = 1; i <= n; i++) { const c = i < n ? (px[i] < esik ? 1 : 0) : 1 - r; if (c !== r) { kosu.push(i - b); renk.push(r); r = c; b = i; } }
      const eslestir = (w, kaliplar) => {   // 4 koşu → en yakın kalıp
        const t = w[0] + w[1] + w[2] + w[3]; let en = -1, hata = 9;
        kaliplar.forEach((p, d) => { const h = Math.abs(w[0] * 7 / t - p[0]) + Math.abs(w[1] * 7 / t - p[1]) + Math.abs(w[2] * 7 / t - p[2]) + Math.abs(w[3] * 7 / t - p[3]); if (h < hata) { hata = h; en = d; } });
        return hata < 1.6 ? en : -1;
      };
      const korumaTamam = (i, say, modul) => { for (let j = 0; j < say; j++) if (Math.abs(kosu[i + j] / modul - 1) > 0.7) return false; return true; };
      for (const [toplamKosu, modulSay, yari] of [[59, 95, 6], [43, 67, 4]]) {
        for (let s = 0; s + toplamKosu <= kosu.length; s++) {
          if (!renk[s]) continue;
          const sessiz = s > 0 ? kosu[s - 1] : 0;
          let gen = 0; for (let j = 0; j < toplamKosu; j++) gen += kosu[s + j];
          const modul = gen / modulSay;
          if (s > 0 && sessiz < modul * 3) continue;   // önünde boşluk (sessiz bölge) olmalı
          if (!korumaTamam(s, 3, modul) || !korumaTamam(s + 3 + yari * 4, 5, modul) || !korumaTamam(s + toplamKosu - 3, 3, modul)) continue;
          let sol = '', parite = '', ok = true;
          for (let d = 0; d < yari && ok; d++) {
            const w = kosu.slice(s + 3 + d * 4, s + 7 + d * 4);
            const l = eslestir(w, EAN_L), g = yari === 6 ? eslestir(w, EAN_G) : -1;
            if (l < 0 && g < 0) { ok = false; break; }
            if (g >= 0 && (l < 0 || hataOf(w, EAN_G[g]) < hataOf(w, EAN_L[l]))) { sol += g; parite += 'G'; } else { sol += l; parite += 'L'; }
          }
          if (!ok) continue;
          let sag = '';
          for (let d = 0; d < yari && ok; d++) { const x = eslestir(kosu.slice(s + 8 + yari * 4 + d * 4, s + 12 + yari * 4 + d * 4), EAN_L); if (x < 0) ok = false; else sag += x; }
          if (!ok) continue;
          let kod;
          if (yari === 6) { const ilk = EAN_ILK.indexOf(parite); if (ilk < 0) continue; kod = ilk + sol + sag; } else { if (parite !== 'LLLL') continue; kod = sol + sag; }
          if (H.eanDenetim(kod)) return kod;
        }
      }
      return null;
    };
    const hataOf = (w, p) => { const t = w[0] + w[1] + w[2] + w[3]; return w.reduce((h, x, i) => h + Math.abs(x * 7 / t - p[i]), 0); };
    const a = Array.from(satir);
    return dene(a) || dene(a.slice().reverse());
  };

  H.giderDagilimi = (db, bas, bit, n) => {
    const m = new Map();
    for (const b of H.etkinBelgeler(db)) {
      if (b.tur !== 'gider' || H.alisMi(b) || (bas && b.tarih < bas) || (bit && b.tarih > bit)) continue;
      const k = b.kategori || 'Diğer Gider'; m.set(k, (m.get(k) || 0) + H.belgeTutarK(b).net);
    }
    const l = [...m].map(([kategori, tutar]) => ({ kategori, tutar })).filter(x => x.tutar > 0).sort((a, b) => b.tutar - a.tutar);
    n = n || 6;
    if (l.length <= n) return l;
    return l.slice(0, n - 1).concat([{ kategori: 'Diğer', tutar: l.slice(n - 1).reduce((t, x) => t + x.tutar, 0), diger: true }]);
  };
  H.nakitSeyri = (db, bas, bit) => {
    const nakit = new Set((db.hesaplar || []).filter(H.nakitHesapMi).map(a => a._id));
    let bakiye = (db.hesaplar || []).filter(H.nakitHesapMi).reduce((t, a) => t + H.kurus(a.acilis), 0);
    const gun = new Map();
    for (const h of db.hareketler || []) {
      if (h.iptal || !h.tarih) continue;
      const tt = H.kurus(h.tutar);
      const e = h.tur === 'tahsilat' ? (nakit.has(h.hesapId) ? tt : 0) : h.tur === 'odeme' ? (nakit.has(h.hesapId) ? -tt : 0)
        : h.tur === 'virman' ? (nakit.has(h.hedefHesapId) ? tt : 0) - (nakit.has(h.hesapId) ? tt : 0) : 0;
      if (!e) continue;
      if (h.tarih < bas) bakiye += e; else if (h.tarih <= bit) gun.set(h.tarih, (gun.get(h.tarih) || 0) + e);
    }
    const r = [];
    for (let t = bas; t <= bit; t = H.gunEkle(t, 1)) { bakiye += gun.get(t) || 0; r.push({ tarih: t, bakiye }); }
    return r;
  };
  H.enIyiMusteriler = (db, bas, bit, n) => {
    const m = new Map();
    for (const b of H.etkinBelgeler(db)) {
      if (b.tur !== 'satis' || b.altTur === 'gelir' || H.iadeMi(b) || !b.cariId || (bas && b.tarih < bas) || (bit && b.tarih > bit)) continue;
      const x = m.get(b.cariId) || { cariId: b.cariId, net: 0, belge: 0 }; x.net += H.belgeTutarK(b).net; x.belge++; m.set(b.cariId, x);
    }
    return [...m.values()].sort((a, b) => b.net - a.net).slice(0, n || 5);
  };
  H.aylikOzet = (db, ay, bugun) => {
    const bas = ay + '-01', bit = H.gunEkle(H.ayEkle(ay, 1) + '-01', -1), i = +ay.slice(5) - 1;
    const g = H.gelirGider(db, ay.slice(0, 4)).toplam, o = H.ozet(db, bugun), s = H.nakitSeyri(db, bas, bit);
    const nakit = new Set((db.hesaplar || []).filter(H.nakitHesapMi).map(a => a._id));
    let tahsilat = 0, odeme = 0;
    for (const h of db.hareketler || []) { if (h.iptal || h.tarih < bas || h.tarih > bit || !nakit.has(h.hesapId)) continue; if (h.tur === 'tahsilat') tahsilat += H.kurus(h.tutar); else if (h.tur === 'odeme') odeme += H.kurus(h.tutar); }
    const cari = new Map((db.cariler || []).map(c => [c._id, c.ad]));
    return { ay, satis: g.satis[i], digerGelir: g.digerGelir[i], alis: g.alis[i], gider: g.giderler[i], net: g.satis[i] + g.digerGelir[i] - g.alis[i] - g.giderler[i],
      tahsilat, odeme, nakitSon: s.length ? s[s.length - 1].bakiye : 0, alacak: o.alacak, alacakGecikmis: o.alacakGecikmis, borc: o.borc, borcGecikmis: o.borcGecikmis,
      kdvFark: H.kdvOzet(db, ay.slice(0, 4))[i].fark, belge: H.etkinBelgeler(db).filter(b => b.tarih >= bas && b.tarih <= bit).length,
      musteriler: H.enIyiMusteriler(db, bas, bit, 3).map(x => ({ ad: cari.get(x.cariId) || '', net: x.net })) };
  };

  H.sayiCoz = s => {
    if (typeof s === 'number') return s;
    s = String(s == null ? '' : s).replace(/\s|₺|TL/gi, '');
    if (!s) return 0;
    const eksi = /^-/.test(s); s = s.replace(/^[-+]/, '');
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    const n = parseFloat(s);
    return isNaN(n) ? 0 : (eksi ? -n : n);
  };

  H.suzKosul = ifade => {
    const q = String(ifade == null ? '' : ifade).trim();
    if (!q) return null;
    const kucukTr = s => String(s).toLocaleLowerCase('tr');
    const tarih = s => {   // → [ilk gün, son gün] (ay yazılmışsa ayın tamamı)
      const m = /^(?:(\d{1,2})\.)?(\d{1,2})\.(\d{4})$/.exec(s);
      if (!m || +m[2] < 1 || +m[2] > 12) return null;
      const ay = m[3] + '-' + m[2].padStart(2, '0');
      return m[1] ? [ay + '-' + m[1].padStart(2, '0'), ay + '-' + m[1].padStart(2, '0')] : [ay + '-00', ay + '-99'];
    };
    const sayi = s => /^-?\d+([.,]\d+)*$/.test(s) ? H.sayiCoz(s) : null;
    const hucreTarih = m => { const x = /(\d{2})\.(\d{2})\.(\d{4})/.exec(m); return x ? x[3] + '-' + x[2] + '-' + x[1] : null; };
    const hucreSayi = m => { const x = /-?\d[\d.]*(,\d+)?/.exec(String(m).replace(/\s/g, '')); return x ? parseFloat(x[0].replace(/\./g, '').replace(',', '.')) : null; };
    const aralik = (alt, ust, altDahil = true, ustDahil = true) => {   // alt/ust: {t: tarih} ya da {n: sayı}
      const tarihli = !!((alt && alt.t) || (ust && ust.t));
      return m => {
        const v = tarihli ? hucreTarih(m) : hucreSayi(m);
        if (v == null) return false;
        if (alt) { const a = tarihli ? alt.t : alt.n; if (altDahil ? v < a : v <= a) return false; }
        if (ust) { const u = tarihli ? ust.t : ust.n; if (ustDahil ? v > u : v >= u) return false; }
        return true;
      };
    };
    const tek = p => {
      if (p[0] === '!') { const f = p.length > 1 ? tek(p.slice(1).trim()) : null; return f ? m => !f(m) : null; }
      if (p[0] === '=') { const a = kucukTr(p.slice(1).trim()); return m => kucukTr(m).trim() === a; }
      let x = /^(>=|<=|>|<)\s*(.*)$/.exec(p);
      if (x) {
        const op = x[1], t = tarih(x[2]), n = t ? null : sayi(x[2]);
        if (!t && n == null) return null;   // henüz yazılıyor
        const u = i => t ? { t: t[i] } : { n };
        if (op === '>') return aralik(u(1), null, false);
        if (op === '>=') return aralik(u(0), null);
        if (op === '<') return aralik(null, u(0), true, false);
        return aralik(null, u(1));
      }
      x = /^(.+?)\.\.(.*)$/.exec(p);
      if (x) {
        const a = x[1].trim(), b = x[2].trim(), ta = tarih(a), tb = tarih(b);
        if (ta && (tb || !b)) return aralik({ t: ta[0] }, tb ? { t: tb[1] } : null);
        const na = sayi(a), nb = sayi(b);
        if (!ta && na != null && (nb != null || !b)) return aralik({ n: na }, nb != null ? { n: nb } : null);
      }
      const a = kucukTr(p), rakam = !tarih(p) && /^\d[\d.,]*$/.test(p);
      const sade = s => s.replace(/\./g, '');
      const ondalik = /^\d+\.\d{1,2}$/.test(p) ? p.replace('.', ',') : null;
      return m => { const h = kucukTr(m); return h.includes(a) || (rakam && sade(h).includes(sade(p))) || (!!ondalik && h.includes(ondalik)); };
    };
    const secenekler = q.split('|').map(s => s.trim()).filter(Boolean).map(tek).filter(Boolean);
    return secenekler.length ? m => secenekler.some(f => f(m)) : null;
  };

  kok.H = H;
  if (typeof module !== 'undefined') module.exports = H;
})(typeof window !== 'undefined' ? window : globalThis);
