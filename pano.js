'use strict';
EKRANLAR.pano = {
  menu: 'satislar',
  ciz(k, tip) {
    const g = bugun(), satis = tip !== 'odeme', tur = satis ? 'satis' : 'gider';
    const yazabilir = !izleyiciMi() && ekranIzinli('kasa');
    const liste = H.ozet(DB, g).yaklasan.filter(y => y.belge.tur === tur);
    const gun = v => Math.round((new Date(v + 'T00:00:00') - new Date(g + 'T00:00:00')) / 86400000);
    const sutunlar = [
      { ad: 'Vadesi geçmiş', sinif: 'kirmizi', uygun: y => y.gecikti },
      { ad: 'Bu hafta', sinif: 'sari', uygun: y => !y.gecikti && gun(y.vade) <= 7 },
      { ad: 'Bu ay', sinif: 'mavi', uygun: y => !y.gecikti && gun(y.vade) > 7 && gun(y.vade) <= 30 },
      { ad: 'Daha sonra', sinif: 'gri', uygun: y => !y.gecikti && gun(y.vade) > 30 },
    ];
    const kart = y => {
      const b = y.belge, cari = cariAd(b.cariId) || b.aciklama || '—', fark = gun(y.vade);
      const not = y.gecikti ? -fark + ' gün gecikti' : fark === 0 ? 'bugün' : fark + ' gün sonra';
      return el('article', { class: 'pano-kart' + (y.gecikti ? ' gecikti' : ''), tabindex: '0', role: 'button', 'aria-label': cari + ' ' + paraK(y.kalan) + ' ₺',
        onclick: () => b.devir ? git('cari/' + b.cariId) : belgeForm(b),
        onkeydown: e => { if (e.key === 'Enter' && e.target === e.currentTarget) e.currentTarget.click(); } },
        el('div', { class: 'pano-kart-ust' }, el('b', null, cari), el('span', { class: 'pano-tutar' }, paraK(y.kalan) + ' ₺')),
        el('div', { class: 'pano-kart-alt' }, el('span', null, (b.no || (b.devir ? 'Devir' : '—')) + ' · ' + tarihG(y.vade)), el('em', null, not)),
        yazabilir ? el('div', { class: 'pano-islem' }, el('button', { type: 'button', class: 'dugme kucuk', onclick: ev => { ev.stopPropagation(); hareketForm({ tur: satis ? 'tahsilat' : 'odeme', cariId: b.cariId, belgeId: b.devir ? undefined : b._id, tutar: y.kalan / 100 }); } }, satis ? '+ Tahsilat' : '+ Ödeme')) : null);
    };
    const toplam = liste.reduce((t, y) => t + y.kalan, 0);
    k.append(ekranBaslik(satis ? 'Tahsilat Panosu' : 'Ödeme Panosu', el('a', { class: 'dugme', href: '#durum' }, '← Güncel Durum')),
      el('nav', { class: 'sekmeler', 'aria-label': 'Pano türü' },
        [['', 'Tahsilat (alacaklar)'], ['odeme', 'Ödeme (borçlar)']].map(([id, ad]) => el('a', { href: '#pano' + (id ? '/' + id : ''), class: (satis ? '' : 'odeme') === id ? 'etkin' : '' }, ad))),
      el('p', { class: 'aciklama' }, liste.length + ' açık vade · toplam ' + paraK(toplam) + ' ₺. Karta tıklayınca belge açılır; ' + (satis ? '“+ Tahsilat”' : '“+ Ödeme”') + ' ile kapanış girilir.'),
      el('div', { class: 'pano' }, sutunlar.map(s => {
        const l = liste.filter(s.uygun).sort((a, b) => a.vade.localeCompare(b.vade));
        return el('section', { class: 'pano-sutun ' + s.sinif }, el('header', null, el('h2', null, s.ad), el('span', { class: 'pano-say' }, l.length)),
          el('div', { class: 'pano-toplam' }, paraK(l.reduce((t, y) => t + y.kalan, 0)) + ' ₺'),
          el('div', { class: 'pano-liste' }, l.length ? l.map(kart) : bosDurum('Kayıt yok', null, 'saat')));
      })));
  }
};
