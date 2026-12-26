'use strict';

const YP = {
  id: null, liste: null, sonTik: { zaman: 0, satir: null },
  kap: null,
  uygun: () => matchMedia('(min-width: 1180px)').matches && TB.oku('yanPanel', '1') !== '0',
  tik(r) {
    if (!YP.uygun()) { belgeForm(r.b); return; }
    const s = YP.sonTik, simdi = Date.now();
    if (simdi - s.zaman < 400 && s.satir) { YP.sonTik = { zaman: 0, satir: null }; belgeForm(s.satir.b); return; }
    YP.sonTik = { zaman: simdi, satir: r };
    if (YP.id === r.b._id) { belgeForm(r.b); return; }
    YP.ac(r);
  },
  ac(r) {
    YP.id = r.b._id;
    if (!YP.kap) {
      YP.kap = el('aside', { class: 'yan-panel', 'aria-label': 'Belge özeti' });
      document.body.append(YP.kap);
    }
    document.body.classList.add('panel-acik');
    YP.ciz(r); YP.isaretle(true);
  },
  kapat() {
    if (!YP.kap && !YP.id) return;
    YP.id = null;
    if (YP.kap) { YP.kap.remove(); YP.kap = null; }
    document.body.classList.remove('panel-acik');
    YP.isaretle(false);
  },
  isaretle(kaydir) {
    const L = YP.liste; if (!L) return;
    const tr = [...L.tablo().querySelectorAll('tbody tr')];
    L.gorunen.forEach((r, i) => { if (tr[i]) tr[i].classList.toggle('panelde', r.b._id === YP.id); });
    const s = L.tablo().querySelector('tr.panelde'); if (s && kaydir) s.scrollIntoView({ block: 'nearest' });
  },
  git(yon) {
    const L = YP.liste; if (!L || !L.gorunen.length) return;
    const i = L.gorunen.findIndex(r => r.b._id === YP.id);
    const h = L.gorunen[i < 0 ? 0 : Math.max(0, Math.min(L.gorunen.length - 1, i + yon))];
    if (h.b._id !== YP.id) YP.ac(h);
  },
  ekranDegisti() {
    if (!YP.id) return;
    const r = YP.liste && YP.uygun() && YP.liste.hepsi.find(x => x.b._id === YP.id);
    if (r) { YP.ciz(r); YP.isaretle(false); } else YP.kapat();
  },
  ciz(r) {
    const b = r.b, tip = belgeTip(b), T = BELGE_TIP[tip], satis = b.tur === 'satis', yaz = !izleyiciMi();
    const t = H.belgeTutarK(b), dv = t.doviz || t, pb = t.doviz ? ' ' + t.pb : ' ₺';
    const bilgi = (ad, deger) => deger ? el('div', null, el('dt', null, ad), el('dd', null, deger)) : null;
    const bagli = DB.hareketler.filter(h => h.belgeId === b._id && !h.iptal);
    const ekSayi = (DB.ekler || []).filter(e => e.kayitId === b._id).length;
    const ok = (ad, isaret, yon) => el('button', { type: 'button', class: 'ikon-d', title: ad, 'aria-label': ad, onclick: () => YP.git(yon) }, isaret);
    YP.kap.replaceChildren(
      el('header', null, el('div', null, el('h2', null, b.no || T.ad), el('small', null, T.ad)),
        ok('Önceki belge (↑)', '↑', -1), ok('Sonraki belge (↓)', '↓', 1),
        el('button', { type: 'button', class: 'ikon-d', title: 'Paneli kapat (Esc)', 'aria-label': 'Paneli kapat', onclick: () => YP.kapat() }, '×')),
      el('div', { class: 'yp-govde' },
        el('div', { class: 'yp-tutar' }, el('b', null, paraK(dv.toplam) + pb), durumRozet(r.toplam, r.kalan, r.vade), eBelgeRozet(b)),
        r.kalan > 0 && r.kalan < r.toplam ? el('p', { class: 'yp-kalan' }, 'Kalan ', el('b', null, paraK(r.kalan) + ' ₺')) : null,
        el('dl', null,
          bilgi(T.cari.replace(' (isteğe bağlı)', ''), b.cariId ? (ekranIzinli('cariler') ? el('a', { href: '#cari/' + encodeURIComponent(b.cariId) }, cariAd(b.cariId)) : cariAd(b.cariId)) : ''),
          bilgi('Tarih', tarihG(b.tarih)), bilgi('Vade', b.vade && b.vade !== b.tarih ? tarihG(b.vade) : ''),
          bilgi('Kategori', b.kategori), bilgi('Şube / proje', b.etiket), bilgi('Açıklama', b.aciklama),
          bilgi('Ek', ekSayi ? ekSayi + ' dosya' : '')),
        el('h3', null, 'Kalemler'),
        el('ul', { class: 'yp-kalem' }, (b.satirlar || []).map(s => el('li', null,
          el('span', null, s.aciklama || urunAd(s.urunId) || '—', el('small', null, mikYaz(s.miktar) + ' ' + (s.birim || '') + ' × ' + para(s.fiyat) + (s.isk ? ' · %' + String(s.isk).replace('.', ',') + ' isk.' : ''))),
          el('b', null, paraK(H.satirTutar(s).toplam))))),
        bagli.length ? el('h3', null, satis ? 'Tahsilatlar' : 'Ödemeler') : null,
        bagli.length ? el('ul', { class: 'yp-kalem' }, bagli.map(h => el('li', null, el('span', null, tarihG(h.tarih), el('small', null, hesapAd(h.hesapId))), el('b', null, para(h.tutar) + ' ₺')))) : null),
      el('footer', null,
        yaz && r.kalan > 0 && b.cariId ? dugme(satis ? 'Tahsilat al' : 'Ödeme yap', () => hareketForm({ tur: satis ? 'tahsilat' : 'odeme', cariId: b.cariId, belgeId: b._id, tutar: r.kalan / 100 })) : null,
        YP.liste && YP.liste.menu ? dugme('⋯', () => YP.liste.menu(r)) : null,
        dugme(yaz ? 'Aç / düzenle' : 'Aç', () => belgeForm(b), 'ana')));
  },
};
document.addEventListener('keydown', e => {
  if (!YP.id || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.perde')) return;
  if (e.target.closest && e.target.closest('input, textarea, select, details, #menu')) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); YP.git(e.key === 'ArrowDown' ? 1 : -1); }
  else if (e.key === 'Escape') { e.preventDefault(); YP.kapat(); }
  else if (e.key === 'Enter' && !e.target.closest('button, a, tr')) { const b = YP.liste && YP.liste.hepsi.find(x => x.b._id === YP.id); if (b) { e.preventDefault(); belgeForm(b.b); } }
});
matchMedia('(min-width: 1180px)').addEventListener('change', e => { if (!e.matches) YP.kapat(); });

const TASLAK = {
  sifreli: null,
  anahtar: () => 'muhTaslak_' + FIRMA + '_' + ((OTURUM && OTURUM.kullanici) || ''),
  oku() { try { const l = JSON.parse(localStorage.getItem(TASLAK.anahtar())); return Array.isArray(l) ? l.filter(x => x && x.belge && Date.now() - x.zaman < 14 * 864e5) : []; } catch (e) { return []; } },
  yaz(l) { try { if (l.length) localStorage.setItem(TASLAK.anahtar(), JSON.stringify(l.slice(0, 10))); else localStorage.removeItem(TASLAK.anahtar()); } catch (e) { /* dolu / kapalı depolama */ } },
  sil(id) { TASLAK.yaz(TASLAK.oku().filter(x => x.id !== id)); },
  async saklanabilir() {
    if (TASLAK.sifreli !== true) { try { TASLAK.sifreli = !!(await api('/api/sifreleme')).acik; } catch (e) { return false; } }
    return !TASLAK.sifreli;
  },
  async acikIdler() {
    try { return new Set((await navigator.locks.query()).held.map(k => k.name)); } catch (e) { return new Set(); }
  },
  izle(id, form, al) {
    const firma = FIRMA; let z = null, bitti = false, birak = null;
    if (navigator.locks) navigator.locks.request('muhTaslak:' + id, { ifAvailable: true }, () => bitti ? null : new Promise(r => { birak = r; })).catch(() => {});
    const yaz = async () => {
      clearTimeout(z); z = null;
      if (bitti || firma !== FIRMA || !(await TASLAK.saklanabilir()) || bitti) return;
      const b = al(); if (!b) return;
      TASLAK.yaz([{ id, zaman: Date.now(), belge: b }].concat(TASLAK.oku().filter(x => x.id !== id)));
    };
    const girdi = () => { clearTimeout(z); z = setTimeout(yaz, 500); };
    for (const t of ['input', 'change', 'click']) form.addEventListener(t, girdi);
    const cikis = () => { if (z) yaz(); };
    window.addEventListener('pagehide', cikis);
    return () => { bitti = true; clearTimeout(z); window.removeEventListener('pagehide', cikis); if (birak) birak(); TASLAK.sil(id); };
  },
  ad(x) {
    const b = x.belge, T = BELGE_TIP[belgeTip(b)];
    const n = (b.satirlar || []).length;
    return [T.ad, cariAd(b.cariId) || b._cariMetin || 'cari seçilmemiş', n + ' kalem', paraK(H.belgeTutarK(b).toplam) + ' ₺'].join(' · ');
  },
  async ac(x) {
    if ((await TASLAK.acikIdler()).has('muhTaslak:' + x.id)) { bildir('Bu belge başka bir pencerede hâlâ açık', 'hata'); return; }
    if (bul(BELGE_TIP[belgeTip(x.belge)].tablo || 'belgeler', x.id)) { TASLAK.sil(x.id); bildir('Bu belge zaten kaydedilmiş', 'iyi'); ciz(); return; }
    belgeForm(Object.assign({}, x.belge, { _id: x.id, _onDolu: true, _taslaktan: true }));
  },
  async at(x) {
    TASLAK.sil(x.id);
    if (!bul('belgeler', x.id)) await kayitEkleriniSil(x.id);
  },
  async sor() {
    if (izleyiciMi() || !TASLAK.oku().length || document.querySelector('.perde')) return;
    const acik = await TASLAK.acikIdler();
    const l = TASLAK.oku().filter(x => !acik.has('muhTaslak:' + x.id));
    if (!l.length || document.querySelector('.perde')) return;
    let kapat = null;
    const liste = el('ul', { class: 'taslak-liste' });
    const yaz = () => liste.replaceChildren(...l.map(x => el('li', null, el('span', null, el('b', null, TASLAK.ad(x)), el('small', null, zamanOnce(new Date(x.zaman).toISOString()))),
      dugme('Sil', async () => { if (!(await onay('Bu taslak silinsin mi?', 'Sil', true))) return; await TASLAK.at(x); l.splice(l.indexOf(x), 1); if (l.length) yaz(); else { kapat(null); ciz(); } }),
      dugme('Devam et', () => { kapat(null); setTimeout(() => TASLAK.ac(x), 40); }, 'ana'))));
    yaz();
    pencere('Yarım kalan ' + (l.length > 1 ? 'belgeleriniz' : 'belgeniz') + ' var', el('div', null, el('p', null, 'Program kapanmadan önce yazdıklarınız saklandı. Kaldığınız yerden devam edebilirsiniz.'), liste),
      [{ ad: 'Sonra' }], { sormadan: true, acildi: k => { kapat = k; } });
  },
};
DURUM_ISLER.push(() => izleyiciMi() ? [] : TASLAK.oku().map(x => ({ ik: 'belge', metin: 'Yarım kalan belge: ' + TASLAK.ad(x), onem: 'dikkat',
  dugmeler: [dugme('Sil', async () => { if (await onay('Bu taslak silinsin mi?', 'Sil', true)) { await TASLAK.at(x); ciz(); } }), dugme('Devam et', () => TASLAK.ac(x), 'ana')] })));

const FAV = {
  anahtar: () => 'muhFavori_' + FIRMA,
  oku() { try { const l = JSON.parse(localStorage.getItem(FAV.anahtar())); return Array.isArray(l) ? l.filter(x => x && typeof x.yol === 'string' && x.ad) : []; } catch (e) { return []; } },
  yol: () => location.hash.slice(1),
  ekran(yol) { const ad = yol.split('/')[0], e = EKRANLAR[ad]; return e ? MENU.find(m => m.ad === ad) || MENU.find(m => m.ad === e.menu) : null; },
  degistir(ad) {
    const yol = FAV.yol(), l = FAV.oku(), var_ = l.some(x => x.yol === yol);
    if (!var_ && l.length >= 8) { bildir('En çok 8 ekran sabitlenebilir; önce birini çıkarın', 'hata'); return; }
    try { localStorage.setItem(FAV.anahtar(), JSON.stringify(var_ ? l.filter(x => x.yol !== yol) : l.concat([{ yol, ad }]))); } catch (e) { /* */ }
    bildir(var_ ? ad + ' sık kullanılanlardan çıkarıldı' : ad + ' menünün en üstüne eklendi', 'iyi');
    FAV.menu();
  },
  baslik(k) {
    const h = k.querySelector('h1'), yol = FAV.yol();
    if (!h || !yol || yol === 'durum' || !FAV.ekran(yol) || h.querySelector('.fav-yildiz')) return;
    const sekme = yol.includes('/') && k.querySelector('.calisma-sekmeler a[aria-current="page"]');
    const ad = (sekme || h).textContent.trim(), b = el('button', { type: 'button', class: 'fav-yildiz', onclick: () => { FAV.degistir(ad); yaz(); } }, ikon('yildiz', 18));
    const yaz = () => { const s = FAV.oku().some(x => x.yol === FAV.yol()); b.setAttribute('aria-pressed', String(s)); b.title = s ? 'Sık kullanılanlardan çıkar' : 'Sık kullanılanlara ekle'; b.setAttribute('aria-label', b.title); };
    yaz(); h.append(b);
  },
  menu() {
    const kap = document.getElementById('menuFavori'); if (!kap) return;
    const l = FAV.oku().map(x => [x, FAV.ekran(x.yol)]).filter(([x, m]) => m && ekranIzinli(m.ad) && (!x.yol.startsWith('cari/') || bul('cariler', x.yol.split('/')[1])));
    kap.replaceChildren(...(l.length ? [el('div', { class: 'menu-grup' }, 'Sık kullanılanlar'), ...l.map(([x, m]) => {
      const s = x.yol === FAV.yol();
      return el('a', { href: '#' + x.yol, title: x.ad, class: s ? 'etkin' : '', 'aria-current': s ? 'page' : null }, ikon(m.ikon), el('span', { class: 'menu-ad' }, x.ad));
    })] : []));
  },
};
