'use strict';

const TEKLIF_DURUM = { acik: 'Açık', kabul: 'Kabul edildi', red: 'Reddedildi', siparis: 'Siparişe çevrildi', faturalandi: 'Faturaya çevrildi' };
const TEKLIF_RENK = { acik: 'sari', kabul: 'yesil', red: 'kirmizi', siparis: 'gri', faturalandi: 'gri' };

function teklifBagli(b, hedef) {
  if (!b._id) return;
  const tablo = hedef === 'siparis' ? 'teklifler' : 'belgeler';
  const id = hedef === 'siparis' ? b.siparisId : b.belgeId;
  return DB[tablo].find(x => !x.iptal && x.tur === hedef && x._id === id) ||
    DB[tablo].find(x => !x.iptal && x.tur === hedef && x.kaynakTeklif === b._id);
}

EKRANLAR.teklifler = {
  ciz(k, sekme) {
    const tip = sekme === 'siparis' ? 'siparis' : 'teklif', T = BELGE_TIP[tip], g = bugun();
    const durumAd = { ...TEKLIF_DURUM, gecikti: tip === 'teklif' ? 'Süresi doldu' : 'Teslimi gecikti' };
    if (tip === 'siparis') delete durumAd.siparis;
    const durumSec = secim([{ d: 'bekleyen', a: 'Bekleyen' }, { d: 'yaklasan', a: '7 gün içinde' }]
      .concat(Object.entries(durumAd).map(([d, a]) => ({ d, a }))), '', 'Tüm durumlar');
    const durumFiltre = hizliSecenekler(tip === 'teklif' ? 'Hızlı teklif filtresi' : 'Hızlı sipariş filtresi', [
      ['', 'Tümü'], ['bekleyen', 'Bekleyen'], ['yaklasan', '7 gün içinde'], ['gecikti', durumAd.gecikti],
    ], durumSec);
    const ara = el('input', { type: 'search', placeholder: 'Müşteri, belge no veya açıklama' });
    const ozet = el('div', { class: 'kartlar kucuk calisma-kartlar dort' }), sayi = el('span', { class: 'liste-sayi', role: 'status' });
    const yol = tip === 'siparis' ? 'teklifler/siparis' : 'teklifler';
    const sinir = H.gunEkle(g, 7);
    const belgeler = DB.teklifler.filter(b => b.tur === tip && !b.iptal).map(b => {
      const siparis = tip === 'teklif' ? teklifBagli(b, 'siparis') : null;
      const fatura = teklifBagli(b, 'satis') || (siparis && teklifBagli(siparis, 'satis'));
      let durum = fatura ? 'faturalandi' : siparis ? 'siparis' : b.durum || 'acik';
      if ((!fatura && b.belgeId && durum === 'faturalandi') || (!siparis && b.siparisId && durum === 'siparis')) durum = 'acik';
      if ((durum === 'acik' || (tip === 'siparis' && durum === 'kabul')) && b.vade && b.vade < g) durum = 'gecikti';
      const bekleyen = ['acik', 'kabul'].includes(durum) || (tip === 'siparis' && durum === 'gecikti');
      const yaklasan = (durum === 'acik' || (tip === 'siparis' && durum === 'kabul')) && b.vade >= g && b.vade <= sinir;
      const arama = kucuk([b.no, cariAd(b.cariId), b.aciklama, siparis?.no, fatura?.no].join(' '));
      return { b, siparis, fatura, durum, bekleyen, yaklasan, arama, toplam: H.belgeTutarK(b).toplam };
    }).sort((x, y) => (y.b.tarih || '').localeCompare(x.b.tarih || '') || (y.b.no || '').localeCompare(x.b.no || ''));
    const satirlar = () => {
      const a = kucuk(ara.value.trim()), secili = durumSec.value;
      return belgeler.filter(r => (!secili || (secili === 'bekleyen' ? r.bekleyen : secili === 'yaklasan' ? r.yaklasan : r.durum === secili)) &&
        (!a || r.arama.includes(a)));
    };
    const kolonlar = [
      { ad: 'Tarih', al: r => r.b.tarih, tur: 'tarih' }, { ad: 'No', al: r => r.b.no }, { ad: 'Müşteri', al: r => cariAd(r.b.cariId) || '—', sinif: 'uzun', mobil: 'mobil-kimlik' },
      { ad: tip === 'teklif' ? 'Geçerlilik' : 'Teslim', al: r => r.b.vade || '', tur: 'tarih' },
      { ad: 'Toplam', al: r => r.toplam, tur: 'paraK', toplam: true },
      { ad: 'Durum', al: r => durumAd[r.durum] || r.durum, ciz: r => el('span', { class: 'rozet ' + (r.durum === 'gecikti' ? 'kirmizi' : TEKLIF_RENK[r.durum] || 'gri') }, durumAd[r.durum] || r.durum) },
      { ad: 'Bağlı belgeler', mobil: 'mobil-islemler', al: r => [r.siparis?.no, r.fatura?.no].filter(Boolean).join(' · '), ciz: r => {
        const belgeler = [r.siparis, r.fatura].filter(Boolean);
        return belgeler.length ? el('span', { class: 'dugmeler' }, belgeler.map(b => b.tur === 'satis' && !ekranIzinli('satislar') ? b.no : dugme(b.no, () => belgeForm(b)))) : '';
      } },
    ];
    const suzgec = listeSuzgeci(yol, [['Ara', ara], ['Tüm durumlar', durumSec]],
      () => { durumFiltre.guncelle(); t.firstChild._yenile(satirlar()); });
    suzgec.prepend(durumFiltre.gorunum);
    durumFiltre.guncelle();
    const t = tablo({ kolonlar, satirlar: satirlar(), satirTik: r => belgeForm(r.b), satirSinif: r => r.durum === 'gecikti' ? 'gecikti' : '',
      bos: 'Bu filtrelere uyan ' + tip + ' yok.', gorunenDegisti: s => {
        const bekleyen = s.filter(r => r.bekleyen), yaklasan = s.filter(r => r.yaklasan).length;
        const geciken = s.filter(r => r.durum === 'gecikti').length;
        const etiket = s.length + ' ' + tip;
        if (sayi.textContent !== etiket) sayi.textContent = etiket;
        ozet.replaceChildren(ozetKart('Görünen toplam', paraK(s.reduce((t, r) => t + r.toplam, 0)) + ' ₺', 'KDV dahil · ' + etiket, '', null, 'belge'),
          ozetKart('Bekleyen', paraK(bekleyen.reduce((t, r) => t + r.toplam, 0)) + ' ₺', bekleyen.length + ' adet', '',
            bekleyen.length && durumSec.value !== 'bekleyen' ? () => durumFiltre.sec('bekleyen') : null, 'belge'),
          ozetKart('7 gün içinde', String(yaklasan), tip === 'teklif' ? 'Geçerlilik sonu' : 'Teslim tarihi', yaklasan ? 'uyari' : '',
            yaklasan && durumSec.value !== 'yaklasan' ? () => durumFiltre.sec('yaklasan') : null, 'takvim'),
          ozetKart(durumAd.gecikti, String(geciken), '', geciken ? 'uyari' : '', geciken && durumSec.value !== 'gecikti' ?
            () => durumFiltre.sec('gecikti') : null, 'saat'));
      } });
    t.classList.add('calisma-liste');
    k.append(calismaBaslik('Teklif & Sipariş', { simge: 'belge', alt: tip === 'teklif' ? 'Teklifler ve geçerlilik tarihleri' : 'Siparişler ve teslim tarihleri',
      ana: !izleyiciMi() ? dugme('+ Yeni ' + T.ad, () => belgeForm(yeniBelge(tip)), 'ana') : null }),
      calismaSekmeleri('Teklif ve sipariş', [['teklifler', 'Teklifler'], ['teklifler/siparis', 'Siparişler']], yol),
      ozet, suzgec, el('div', { class: 'liste-ust bolum-ust' }, el('h2', null, T.cogul), sayi,
        dugme('Excel', () => csvIndir(yol.replace('/', '-'), kolonlar, satirlar()))), t);
  }
};

function teklifCevir(b, hedef) {
  const bagli = teklifBagli(b, 'satis') || (b.tur === 'teklif' && teklifBagli(b, 'siparis'));
  if (bagli) { belgeForm(bagli); return; }
  const y = Object.assign(yeniBelge(hedef), { cariId: b.cariId, kategori: b.kategori, aciklama: b.aciklama, kdvDahil: b.kdvDahil,
    paraBirimi: b.paraBirimi, kur: b.kur, tevkifatKod: b.tevkifatKod, tevkifatOran: b.tevkifatOran, etiket: b.etiket, depoId: b.depoId,
    satirlar: JSON.parse(JSON.stringify(b.satirlar || [])).map(s => { delete s.dahil; return s; }), kaynakTeklif: b._id });
  if (hedef === 'siparis') y.vade = '';
  if (hedef === 'satis') {
    if (b.eIrsaliye && b.eIrsaliye.no) y.irsaliyeRef = [{ no: b.eIrsaliye.no, tarih: b.eIrsaliye.tarih || (b.eIrsaliye.gonderim || '').slice(0, 10) }];
    if (b.tur === 'irsaliye') { y.vade = ''; y.aciklama = b.aciklama || ''; }
  }
  belgeForm(y);
}
async function teklifBagla(kaynakId, yeni) {
  const t = bul('teklifler', kaynakId);
  if (!t) return;
  const siparis = yeni.tur === 'siparis', alan = siparis ? 'siparisId' : 'belgeId', durum = siparis ? 'siparis' : 'faturalandi';
  if (t[alan] === yeni._id && t.durum === durum) return;
  await kayitYaz('teklifler', { ...t, durum, [alan]: yeni._id });
}
function teklifPaylas(b) {
  const c = bul('cariler', b.cariId) || {}, t = H.belgeTutarK(b), firma = DB.ayar.firmaAdi || '';
  const satir = (b.satirlar || []).map(s => '• ' + s.aciklama + ' — ' + mikYaz(s.miktar) + ' ' + (s.birim || '') + ' × ' + para(s.fiyat) + ' TL').join('\n');
  const metin = (b.tur === 'teklif' ? 'Fiyat teklifimiz' : 'Siparişiniz') + ' (' + b.no + ')\n' + satir + '\nToplam (KDV dahil): ' + paraK(t.toplam) + ' TL'
    + (b.vade ? '\n' + (b.tur === 'teklif' ? 'Geçerlilik: ' : 'Teslim: ') + tarihG(b.vade) : '') + (firma ? '\n' + firma + (DB.ayar.tel ? ' · ' + DB.ayar.tel : '') : '');
  const wa = telefonWa(c.tel);
  if (wa) window.open('https://wa.me/' + wa + '?text=' + encodeURIComponent(metin), '_blank', 'noopener');
  else { navigator.clipboard.writeText(metin).then(() => bildir('Müşterinin telefonu yok — metin kopyalandı', 'iyi'), () => bildir('Müşterinin telefonu yok', 'hata')); }
}
