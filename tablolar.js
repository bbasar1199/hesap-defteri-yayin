'use strict';

IKON.sigdir = '<path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"/>';
IKON.aralik = '<path d="M4 6h16M4 12h16M4 18h16"/>';
IKON.huni = '<path d="M4 5h16l-6 7v6l-4 2v-8z"/>';
IKON.sutun = '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M15 4v16"/>';
IKON.yerimi = '<path d="M6 4h12v17l-6-4-6 4z"/>';
IKON.yazici = '<path d="M7 9V3h10v6M7 18H4v-7h16v7h-3M7 14h10v7H7z"/>';
IKON.cop = '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>';

const TB = {
  HARIC: ['durum', 'ayarlar', 'yardim', 'baglanti'],
  suz: {},       // tablo anahtarı → { sütun adı: ifade }  (bu oturum)
  sira: {},      // tablo anahtarı → { ad, ters }
  secili: {},    // sayfa → seçili kayıtlı görünüm adı
  acildi: {},    // sayfa → açılış görünümü uygulandı mı

  oku(a, v) { try { const x = localStorage.getItem(a); return x == null ? v : x; } catch (e) { return v; } },
  yaz(a, v) { try { localStorage.setItem(a, v); } catch (e) { /* özel pencere */ } },
  json(a) { try { return JSON.parse(localStorage.getItem(a) || '{}') || {}; } catch (e) { return {}; } },

  sayfa() {
    const p = (location.hash.slice(1) || 'durum').split('/');
    return ['raporlar', 'edonusum'].includes(p[0]) && p[1] ? p[0] + '/' + p[1] : p[0];
  },
  uygunMu: s => !TB.HARIC.includes(s.split('/')[0]),
  suzgecAcik: () => TB.oku('sutunSuzgec', '0') === '1',

  gizliler(sayfa) { return new Set(TB.json('tabloGizli')[sayfa] || []); },
  gizliYaz(sayfa, adlar) {
    const t = TB.json('tabloGizli');
    if (adlar.length) t[sayfa] = adlar; else delete t[sayfa];
    TB.yaz('tabloGizli', JSON.stringify(t));
  },

  gorunumler(sayfa) { const g = TB.json('tabloGorunum')[sayfa]; return g && g.liste ? g : { liste: {}, acilis: '' }; },
  gorunumlerYaz(sayfa, g) {
    const t = TB.json('tabloGorunum');
    if (Object.keys(g.liste).length) t[sayfa] = g; else delete t[sayfa];
    TB.yaz('tabloGorunum', JSON.stringify(t));
  },
  anlik(sayfa) {
    const al = o => Object.fromEntries(Object.entries(o).filter(([k]) => k.startsWith(sayfa + '|')).map(([k, v]) => [k, Object.assign({}, v)]));
    return { suz: al(TB.suz), sira: al(TB.sira), gizli: [...TB.gizliler(sayfa)] };
  },
  gorunumUygula(sayfa, ad) {
    for (const o of [TB.suz, TB.sira]) for (const k of Object.keys(o)) if (k.startsWith(sayfa + '|')) delete o[k];
    const v = ad ? TB.gorunumler(sayfa).liste[ad] : null;
    TB.secili[sayfa] = v ? ad : '';
    if (v) for (const [k, s] of Object.entries(v.suz || {})) TB.suz[k] = Object.assign({}, s);
    if (v) for (const [k, s] of Object.entries(v.sira || {})) TB.sira[k] = Object.assign({}, s);
    TB.gizliYaz(sayfa, v ? v.gizli || [] : []);
  },
  hazirla(sayfa) {
    if (TB.acildi[sayfa]) return;
    TB.acildi[sayfa] = true;
    const g = TB.gorunumler(sayfa);
    if (g.acilis && g.liste[g.acilis]) TB.gorunumUygula(sayfa, g.acilis);
  },

  tablolar: () => [...document.querySelectorAll('#icerik table.liste')].filter(t => t._tb && t._tb.icerikte()),
  yenile() {
    for (const t of TB.tablolar()) t._tb.ciz();
    TB.aracCiz();
    TB.sigdirSonra();
  },

  kur() {
    const icerik = $('#icerik');
    if (!icerik || !TB.uygunMu(TB.sayfa())) return;
    if (!icerik.querySelector('.tablo-arac')) {
      const arac = el('div', { class: 'tablo-arac', 'data-kirletmez': '1' });
      const suzgec = icerik.querySelector(':scope > .suzgec, :scope > :is(.stok-icerik, .ed-icerik) > .suzgec'), baslik = icerik.querySelector(':scope > .ekran-baslik');
      if (suzgec) suzgec.append(arac); else if (baslik) baslik.after(arac); else icerik.prepend(arac);
    }
    TB.aracCiz();
  },
  dugme(ik, ad, tik, acik) {
    return el('button', { type: 'button', class: 'ta-dugme ta-' + ik + (acik ? ' acik' : ''), title: ad, 'aria-label': ad, 'aria-pressed': acik === undefined ? null : String(!!acik), onclick: tik }, ikon(ik, 18));
  },
  bolumYazicilari() {
    const tablolar = TB.tablolar();
    if (tablolar.length < 2) return;
    for (const t of tablolar) {
      const bolum = t.closest('.bolum'), ust = bolum && bolum.querySelector('.bolum-ust');
      if (!ust || ust.querySelector('.bolum-yazici')) continue;
      const d = TB.dugme('yazici', 'Yalnız bu tabloyu yazdır', () => TB.bolumYazdir(bolum));
      d.classList.add('bolum-yazici');
      (ust.querySelector('.dugmeler') || ust).append(d);
    }
  },
  bolumYazdir(bolum) {
    document.body.classList.add('tek-yazdir'); bolum.classList.add('yazdirilacak');
    const yol = [];
    for (let e = bolum.parentElement; e && e.id !== 'icerik'; e = e.parentElement) { e.classList.add('yazdir-yol'); yol.push(e); }
    const temizle = () => {
      document.body.classList.remove('tek-yazdir'); bolum.classList.remove('yazdirilacak');
      for (const e of yol) e.classList.remove('yazdir-yol');
      window.removeEventListener('afterprint', temizle);
    };
    window.addEventListener('afterprint', temizle);
    print();
  },

  aracCiz() {
    TB.bolumYazicilari();
    const arac = document.querySelector('#icerik .tablo-arac');
    if (!arac) return;
    const sayfa = TB.sayfa(), g = TB.gorunumler(sayfa), adlar = Object.keys(g.liste).sort((a, b) => a.localeCompare(b, 'tr'));
    const sigdir = TB.oku('tabloSigdir', '0') === '1', yogunluk = TB.oku('tabloYogunluk', ''), suzgec = TB.suzgecAcik();
    const tablolar = TB.tablolar(), suzulu = tablolar.some(t => t._tb.suzulu());
    const secili = g.liste[TB.secili[sayfa]] ? TB.secili[sayfa] : '';
    const sec = adlar.length ? secim(adlar.map(a => ({ d: a, a })), secili, 'Varsayılan görünüm') : null;
    const odak = arac.contains(document.activeElement) ? document.activeElement.classList[1] : null;
    if (sec) { sec.className = 'ta-gorunum'; sec.title = 'Kayıtlı görünüm'; sec.setAttribute('aria-label', 'Kayıtlı görünüm'); sec.addEventListener('change', () => { TB.gorunumUygula(sayfa, sec.value); TB.yenile(); }); }
    const excelVar = [...document.querySelectorAll('#icerik button')].some(b => !arac.contains(b) && /^Excel\b/.test(b.textContent.trim()));
    arac.replaceChildren(...[
      TB.dugme('sigdir', sigdir ? 'Sığdırmayı kapat' : 'Tabloyu ekrana sığdır', () => { TB.yaz('tabloSigdir', sigdir ? '0' : '1'); TB.sinifUygula(); TB.yenile(); }, sigdir),
      TB.dugme('aralik', 'Satır aralığı: ' + (yogunluk === 'sik' ? 'Sıkı' : yogunluk === 'rahat' ? 'Rahat' : 'Normal'), () => {
        const yeni = yogunluk === '' ? 'sik' : yogunluk === 'sik' ? 'rahat' : '';
        TB.yaz('tabloYogunluk', yeni); TB.sinifUygula(); TB.yenile(); bildir('Satır aralığı: ' + (yeni === 'sik' ? 'Sıkı' : yeni === 'rahat' ? 'Rahat' : 'Normal'));
      }, yogunluk !== ''),
      tablolar.some(t => t._tb.suzulebilir()) ? TB.dugme('huni', suzgec || suzulu ? 'Sütun süzgecini kapat' : 'Sütun süzgeci — her sütunun altında ayrı süzme', () => {
        const acik = suzgec || suzulu;
        TB.yaz('sutunSuzgec', acik ? '0' : '1');
        if (acik) for (const k of Object.keys(TB.suz)) if (k.startsWith(sayfa + '|')) delete TB.suz[k];
        TB.yenile();
        if (!acik) { const k = document.querySelector('#icerik .ss-kutu'); if (k) k.focus(); }
      }, suzgec || suzulu) : null,
      TB.dugme('sutun', 'Sütunları göster / gizle', TB.sutunPenceresi, TB.gizliler(sayfa).size > 0),
      TB.dugme('yerimi', 'Görünümü kaydet (süzgeç, sıralama, sütunlar)', TB.kaydetPenceresi),
      sec,
      secili ? TB.dugme('cop', '"' + secili + '" görünümünü sil', async () => {
        if (!(await onay('"' + secili + '" görünümü silinsin mi?', 'Sil', true))) return;
        const y = TB.gorunumler(sayfa); delete y.liste[secili]; if (y.acilis === secili) y.acilis = '';
        TB.gorunumlerYaz(sayfa, y); TB.gorunumUygula(sayfa, ''); TB.yenile();
      }) : null,
      TB.dugme('yazici', 'Yazdır', () => print()),
      excelVar ? null : dugme('Excel', () => { const t = TB.tablolar()[0]; if (t) csvIndir(sayfa.replace('/', '-'), t._tb.kolonlar, t._tb.satirlar()); }, 'kucuk')
    ].filter(Boolean));
    if (odak?.startsWith('ta-')) arac.querySelector('.' + odak)?.focus({ preventScroll: true });
  },
  sutunPenceresi() {
    const sayfa = TB.sayfa(), gizli = TB.gizliler(sayfa);
    const adlar = [...new Set(TB.tablolar().flatMap(t => t._tb.kolonlar.map(k => k.ad)).filter(Boolean))];
    const kutular = adlar.map(a => el('input', { type: 'checkbox', checked: !gizli.has(a), 'data-kirletmez': '1', value: a }));
    const uygula = adList => { TB.gizliYaz(sayfa, adList); TB.yenile(); };
    pencere('Sütunlar', el('div', null,
      el('p', { class: 'aciklama' }, 'İşaretli sütunlar ekranda, yazdırmada ve Excel\'de görünür. Hesap ve kayıtlar değişmez.'),
      el('div', { class: 'ta-sutunlar' }, kutular.map(k => el('label', null, k, el('span', null, k.value))))), [
      { ad: 'Vazgeç' },
      { ad: 'Hepsini göster', tik: () => { uygula([]); return true; } },
      { ad: 'Uygula', tur: 'ana', tik: () => {
        if (!kutular.some(k => k.checked)) { bildir('En az bir sütun görünmeli', 'hata'); return false; }
        uygula(kutular.filter(k => !k.checked).map(k => k.value)); return true;
      } }]);
  },
  kaydetPenceresi() {
    const sayfa = TB.sayfa(), g = TB.gorunumler(sayfa);
    const ad = el('input', { type: 'text', maxlength: 40, value: TB.secili[sayfa] || '', placeholder: 'ör. Ödenmeyenler', 'data-kirletmez': '1' });
    const acilis = el('input', { type: 'checkbox', checked: !!g.acilis && g.acilis === TB.secili[sayfa], 'data-kirletmez': '1' });
    pencere('Görünümü kaydet', el('div', { class: 'form' },
      el('p', { class: 'aciklama' }, 'Sütun süzgeci, sıralama ve gizlenen sütunlar bu adla bu cihazda saklanır. Üstteki arama ve dönem kutuları görünüme girmez.'),
      alan('Görünüm adı', ad), el('label', { class: 'onay-satir' }, acilis, el('span', null, 'Bu sayfayı açınca bu görünümle başla'))), [
      { ad: 'Vazgeç' },
      { ad: 'Kaydet', tur: 'ana', tik: () => {
        const a = ad.value.trim();
        if (!a || a === '__proto__') { bildir('Görünüme bir ad verin', 'hata'); return false; }
        const y = TB.gorunumler(sayfa);
        y.liste[a] = TB.anlik(sayfa);
        if (acilis.checked) y.acilis = a; else if (y.acilis === a) y.acilis = '';
        TB.gorunumlerYaz(sayfa, y); TB.secili[sayfa] = a; TB.aracCiz(); bildir('Görünüm kaydedildi', 'iyi');
        return true;
      } }]);
  },

  excel(kolonlar, satirlar) {
    const liste = TB.tablolar();
    let t = liste.find(x => x._tb.kolonlar === kolonlar);
    if (!t) {
      const ortak = x => x._tb.kolonlar.filter(k => k.ad && kolonlar.some(c => c.ad === k.ad)).length;
      const en = liste.slice().sort((a, b) => ortak(b) - ortak(a))[0];
      if (en && ortak(en) >= Math.max(2, Math.ceil(kolonlar.length / 2))) t = en;
    }
    if (!t) return [kolonlar, satirlar];
    const gizli = TB.gizliler(TB.sayfa());
    const kalanKolon = kolonlar.filter(k => !gizli.has(k.ad));
    try { return [kalanKolon.length ? kalanKolon : kolonlar, t._tb.excelSatir(satirlar)]; }
    catch (e) { bildir('Sütun süzgeci bu Excel dosyasına uygulanamadı — bütün kayıtlar indirildi', 'hata'); return [kolonlar, satirlar]; }
  },

  sinifUygula() {
    const y = TB.oku('tabloYogunluk', '');
    document.body.classList.toggle('tablo-sik', y === 'sik');
    document.body.classList.toggle('tablo-rahat', y === 'rahat');
    document.body.classList.toggle('zebra', TB.oku('tabloZebra', '1') !== '0');
    document.body.classList.toggle('tablo-sigdir', TB.oku('tabloSigdir', '0') === '1');
  },
  sigdir() {
    const acik = TB.oku('tabloSigdir', '0') === '1' && window.innerWidth > 860 && TB.uygunMu(TB.sayfa());
    for (const t of document.querySelectorAll('#icerik table.liste')) {
      t.style.zoom = '';
      const kap = t.parentElement;
      if (!acik || !kap || !kap.clientWidth) continue;
      const w = kap.clientWidth, s = t.scrollWidth;
      if (s > w + 1) t.style.zoom = Math.max(0.4, Math.floor(w / s * 1000) / 1000);
    }
  },
  sigdirSonra() { clearTimeout(TB._sz); TB._sz = setTimeout(TB.sigdir, 0); }
};
window.addEventListener('resize', () => TB.sigdirSonra());
TB.sinifUygula();
