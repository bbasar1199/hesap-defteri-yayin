'use strict';
async function acilisSihirbazi() {
  const adimlar = () => [
    { ik: 'ev', ad: 'Firma bilgileriniz', alt: 'Unvan, vergi numarası ve il — faturada ve çıktılarda görünür.', tamam: !!(DB.ayar.firmaAdi && DB.ayar.vkn) },
    { ik: 'kisiler', ad: 'İlk müşteriniz', alt: 'Faturayı keseceğiniz kişi ya da firma (sonra Excel’den toplu da alabilirsiniz).', tamam: DB.cariler.length > 0 },
    { ik: 'kutu', ad: 'İlk ürün / hizmetiniz', alt: 'Satış fiyatı ve KDV oranıyla; faturaya tek dokunuşla eklenir.', tamam: DB.urunler.length > 0 },
    { ik: 'arti', ad: 'İlk satış faturanız', alt: 'Hazır olduğunuzda yeni satış faturasını açar.', tamam: DB.belgeler.some(b => b.tur === 'satis') },
  ];
  const bitti = async () => { try { await ayarYaz({ sihirbazGoruldu: true }); } catch (e) { /* sonra yine sorulur */ } };
  let adim = 0, pen = { kapat: v => document.querySelector('.perde:has(.sihirbaz)')?.kapat(v) };
  const kok = el('div', { class: 'sihirbaz' });
  const firmaAd = el('input', { type: 'text', value: DB.ayar.firmaAdi || '', placeholder: 'Örn. Örnek Ticaret Ltd. Şti.' });
  const vkn = el('input', { type: 'text', inputmode: 'numeric', maxlength: 11, value: DB.ayar.vkn || '', placeholder: '10 haneli vergi no ya da 11 haneli TC kimlik no' });
  const il = el('input', { type: 'text', value: DB.ayar.il || '', placeholder: 'Örn. Ankara' });
  const ciz = () => {
    const a = adimlar();
    const ust = el('div', { class: 'sihirbaz-ust' }, el('h2', null, 'Hoş geldiniz 👋'), el('p', { class: 'aciklama' }, 'Dört kısa adımda ilk faturanıza hazırlanın. İstediğiniz an kapatıp sonra devam edebilirsiniz.'),
      el('ol', { class: 'sihirbaz-nokta' }, a.map((x, i) => el('li', { class: (i === adim ? 'etkin ' : '') + (x.tamam ? 'tamam' : '') }, x.tamam ? '✓' : String(i + 1)))));
    let icerik;
    if (adim === 0) {
      icerik = el('div', { class: 'form' }, alan('Firma adı / unvan', firmaAd), el('div', { class: 'satir2' }, alan('Vergi / TC kimlik no', vkn), alan('İl', il)),
        el('div', { class: 'sihirbaz-alt' }, dugme('Atla', async () => { await bitti(); pen.kapat(null); }),
          dugme('Kaydet ve devam et', async () => {
            const ad = firmaAd.value.trim(), v = vkn.value.replace(/\D/g, '');
            if (!ad) return bildir('Firma adı boş olamaz', 'hata');
            if (v && v.length !== 10 && v.length !== 11) return bildir('Vergi no 10, TC kimlik no 11 hane olmalı', 'hata');
            await ayarYaz({ firmaAdi: ad, vkn: v, il: il.value.trim() }); adim = 1; ciz();
          }, 'ana')));
    } else {
      const x = a[adim];
      const git2 = f => async () => { await bitti(); pen.kapat(null); f(); };
      const ac = [null, () => cariForm({ tur: 'musteri' }), () => urunForm({}), () => belgeForm(yeniBelge('satis'))][adim];
      icerik = el('div', { class: 'sihirbaz-adim' }, el('span', { class: 'sihirbaz-ikon' }, ikon(x.ik, 30)), el('h3', null, x.ad), el('p', { class: 'aciklama' }, x.alt),
        el('div', { class: 'sihirbaz-alt' }, dugme(adim === 3 ? 'Bitir' : 'Şimdilik atla', async () => { if (adim === 3) { await bitti(); pen.kapat(null); } else { adim++; ciz(); } }),
          dugme(x.tamam ? 'Yeni ekle' : adim === 1 ? 'Müşteri ekle' : adim === 2 ? 'Ürün / hizmet ekle' : 'Satış faturası aç', git2(ac), 'ana')));
    }
    kok.replaceChildren(ust, icerik);
  };
  ciz();
  const sonuc = pencere('Başlangıç', kok, [], { sormadan: true, sinif: 'sihirbaz-pencere' });
  await sonuc;
}
(() => {
  const asil = EKRANLAR.durum.ciz;
  EKRANLAR.durum.ciz = function (k, ...p) {
    asil.call(this, k, ...p);
    if (p.length || DB.ayar.sihirbazGoruldu || DB.ayar.demo || izleyiciMi() || !ekranIzinli('ayarlar')) return;
    if (DB.cariler.length || DB.belgeler.length || DB.urunler.length) return;
    if (document.querySelector('.perde')) return;
    setTimeout(() => { if (location.hash.replace('#', '') in { '': 1, durum: 1 } && !document.querySelector('.perde')) acilisSihirbazi(); }, 500);
  };
})();
