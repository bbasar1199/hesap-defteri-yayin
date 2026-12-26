'use strict';
(() => {
  const ANAHTAR = 'muhDurumDuzen';
  const oku = () => { try { const d = JSON.parse(localStorage.getItem(ANAHTAR) || '{}'); return { gizli: Array.isArray(d.gizli) ? d.gizli : [], sira: Array.isArray(d.sira) ? d.sira : [] }; } catch (e) { return { gizli: [], sira: [] }; } };
  const yaz = d => { try { localStorage.setItem(ANAHTAR, JSON.stringify(d)); } catch (e) { /* özel kip */ } };
  const bloklar = k => [...k.children].filter(c => c.matches('.durum-eylemler, .durum-ana-izgara, .iki-sutun, .durum-kartlar, section.bolum'))
    .map(c => { const h = c.querySelector('h2'); return { el: c, ad: c.classList.contains('durum-kartlar') ? 'Finansal özet kartları' : c.classList.contains('durum-ana-izgara') ? 'Gelir & gider grafiği ve yapılacaklar' : h ? [...c.querySelectorAll('h2')].map(x => (x.firstChild ? x.firstChild.textContent : x.textContent).trim()).filter(Boolean).slice(0, 2).join(' + ') : '' }; })
    .filter(b => b.ad);
  const uygula = k => {
    const d = oku(), l = bloklar(k);
    for (const b of l) b.el.hidden = d.gizli.includes(b.ad);
    if (d.sira.length) {   // kayıtlı sıraya göre; listede olmayanlar yerinde kalır
      const yer = l.map(b => b.el), sirali = l.slice().sort((a, b) => { const i = d.sira.indexOf(a.ad), j = d.sira.indexOf(b.ad); return (i < 0 ? 1e6 : i) - (j < 0 ? 1e6 : j); });
      const dur = k.querySelector('.durum-baslik'); let onceki = dur || null;
      for (const b of sirali) { if (onceki) onceki.after(b.el); else k.prepend(b.el); onceki = b.el; }
      void yer;
    }
  };
  async function ozellestirPenceresi(k) {
    const d = oku(); let l = bloklar(k).map(b => b.ad);
    if (d.sira.length) l.sort((a, b) => { const i = d.sira.indexOf(a), j = d.sira.indexOf(b); return (i < 0 ? 1e6 : i) - (j < 0 ? 1e6 : j); });
    const gizli = new Set(d.gizli), liste = el('ul', { class: 'ozel-liste' });
    const ciz = () => liste.replaceChildren(...l.map((ad, i) => el('li', null,
      el('label', { class: 'onay-kutu' }, el('input', { type: 'checkbox', checked: !gizli.has(ad), onchange: e => { if (e.target.checked) gizli.delete(ad); else gizli.add(ad); } }), ' ', ad),
      el('span', { class: 'ozel-ok' },
        el('button', { type: 'button', class: 'dugme kucuk hayalet', disabled: i === 0, 'aria-label': 'Yukarı', onclick: () => { [l[i - 1], l[i]] = [l[i], l[i - 1]]; ciz(); } }, '↑'),
        el('button', { type: 'button', class: 'dugme kucuk hayalet', disabled: i === l.length - 1, 'aria-label': 'Aşağı', onclick: () => { [l[i + 1], l[i]] = [l[i], l[i + 1]]; ciz(); } }, '↓')))));
    ciz();
    const s = await pencere('Güncel Durum’u düzenle', el('div', null, el('p', { class: 'aciklama' }, 'Göstermek istediğiniz bölümleri seçin, ↑ ↓ ile sıralayın. Bu ayar yalnız bu cihazda geçerlidir.'), liste), [
      { ad: 'Varsayılana dön', tik: () => 'varsayilan' }, { ad: 'Vazgeç' }, { ad: 'Kaydet', tur: 'ana', tik: () => 'kaydet' }], { sormadan: true });
    if (s === 'varsayilan') { try { localStorage.removeItem(ANAHTAR); } catch (e) { /* */ } git('durum'); location.reload(); }
    else if (s === 'kaydet') { yaz({ gizli: [...gizli], sira: l }); location.reload(); }
  }
  const asil = EKRANLAR.durum.ciz;
  EKRANLAR.durum.ciz = function (k, ...p) {
    asil.call(this, k, ...p);
    if (p.length) return;   // vade alt sayfaları
    uygula(k);
    const ust = k.querySelector('.durum-baslik time');
    if (ust) ust.after(el('button', { type: 'button', class: 'dugme kucuk hayalet ozel-dugme', title: 'Bölümleri göster / gizle / sırala', onclick: () => ozellestirPenceresi(k) }, ikon('ayar', 15), ' Düzenle'));
  };
})();
