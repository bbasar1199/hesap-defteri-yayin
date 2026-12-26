const BILGE_ORNEK = {
  'Güncel Durum': ['genel durum nedir', 'firmanın genel durumu', 'bugün yapılacaklar', 'özet ekranı'],
  'Satışlar': ['kestiğimiz satış faturaları', 'bu ay ne sattık', 'satış listesi'],
  'Teklif & Sipariş': ['verdiğimiz teklifler', 'bekleyen siparişler'],
  'Alışlar': ['aldığımız faturalar listesi', 'tedarikçiden neler aldık', 'alış faturaları'],
  'Gelir & Gider': ['ne kadar masraf yaptık', 'bu ayki harcamalar', 'giderler listesi'],
  'Kasa & Banka': ['kasada ne kadar para var', 'banka hesabındaki bakiye', 'kasa defteri'],
  'Çek / Senet': ['vadesi gelen çekler', 'elimizdeki senetler', 'çek listesi'],
  'Krediler': ['kredi taksitleri ne zaman', 'bankaya kredi borcumuz', 'kredi ödemeleri'],
  'Cariler': ['müşteri listesi', 'cari kartlar', 'firmaların telefonları', 'cari bakiyeleri'],
  'Ürün / Hizmet': ['ürün fiyat listesi', 'sattığımız malzemeler'],
  'Sipariş önerisi (azalan ürünler)': ['hangi ürünleri sipariş etmeliyim', 'ne sipariş verelim', 'biten malları tedarikçiden iste'],
  'Fiyat listeleri (bayi, toptan)': ['bayi fiyatı tanımla', 'toptancıya ayrı fiyat', 'müşteriye özel fiyat'],
  'Toplu fiyat güncelleme': ['bütün fiyatlara zam yap', 'fiyatları yüzde artır'],
  'Stok & Depo': ['depoda ne kadar mal kaldı', 'stok durumu', 'azalan ürünler'],
  'Demirbaşlar': ['demirbaş listesi', 'makine ve araçların amortismanı'],
  'e-Dönüşüm': ['e-fatura işlemleri', 'e-dönüşüm ekranı'],
  'Raporlar': ['bütün raporlar', 'rapor listesi'],
  'Telefon & Web': ['telefondan nasıl bağlanırım', 'cepten programa girmek', 'web erişimi'],
  'Ayarlar': ['program ayarları', 'firma bilgilerini değiştir'],
  'Yeni satış faturası': ['fatura keseceğim', 'satış yaptım fatura yaz'],
  'Yeni alış faturası': ['mal aldım faturasını gireceğim', 'alış faturası gir', 'tedarikçi faturası kaydet'],
  'Yeni gider': ['masraf gireceğim', 'fiş kaydet'],
  'Tahsilat al': ['müşteriden para aldım', 'ödeme aldım kaydedeyim'],
  'Ödeme yap': ['tedarikçiye para ödedim', 'ödeme yaptım kaydet'],
  'Hızlı satış (kasa)': ['peşin satış yapacağım', 'kasadan hızlı satış', 'perakende satış'],
  'Yeni cari': ['yeni müşteri ekle', 'firma kartı aç'],
  'Yeni ürün / hizmet': ['yeni ürün tanımla', 'ürün kartı aç', 'yeni hizmet ekle'],
  'Yeni teklif': ['fiyat teklifi hazırla', 'müşteriye teklif ver', 'teklif yaz'],
  'Yeni müstahsil makbuzu': ['çiftçiden ürün aldım makbuz keseceğim'],
  'Yeni e-İrsaliye': ['irsaliye keseceğim', 'sevk irsaliyesi düzenle'],
  'e-Dönüşüm: gönderilmeyi bekleyenler': ['gönderilmemiş faturalar', 'bekleyen e-belgeler'],
  'e-Arşiv faturaları': ['e-arşiv faturalar', 'nihai tüketiciye kestiğim faturalar'],
  'e-Müstahsil makbuzları': ['e-müstahsil makbuzları listesi'],
  'Gelen e-İrsaliyeler': ['bize gelen irsaliyeler'],
  'Gönderilen e-belgeler': ['gönderdiğimiz e-faturalar', 'giden e-belgeler'],
  'e-İrsaliyeler': ['kestiğimiz irsaliyeler', 'irsaliye listesi'],
  'Bordro (maaş, SGK, vergi)': ['personel maaşları', 'sgk primi ne kadar'],
  'e-SMM (serbest meslek makbuzları)': ['serbest meslek makbuzu'],
  'Mükellef sorgula (e-Fatura mı?)': ['bu firma e-fatura mükellefi mi'],
  'Fişten oku (fotoğraf)': ['fişin fotoğrafını okut'],
  'Nakit akışı ve kasa tahmini': ['önümüzdeki ay kasada para yeter mi', 'nakit akışı', 'nakit durumu ne olacak'],
  'Gecikmiş alacakları toplu hatırlat': ['borcunu geciktirenlere mesaj gönder', 'ödemeyenlere hatırlatma yolla'],
  'Tahsilat panosu': ['tahsil edilecek alacaklar', 'bu hafta kimden para gelecek'],
  'Ödeme panosu': ['kime borcumuz var', 'ödenecek faturalar', 'bu hafta kime ödeme yapacağız', 'borçlarımız toplam ne kadar', 'satıcılara olan borcumuz'],
  'Son işlemi geri al': ['yanlış kaydettim geri al', 'son yaptığımı iptal et'],
  'Klavye kısayolları': ['kısayol tuşları neler'],
  'Gece / gündüz görünümü': ['ekranı koyu yap', 'gece modu'],
  'Satış · Alış · Gider': ['kârda mıyız zararda mıyız', 'gelir gider durumu', 'aylık kâr zarar', 'kar ettik mi', 'bu ay ne kazandık'],
  'KDV Özeti': ['kdv ne kadar çıktı', 'bu ay ödenecek kdv', 'hesaplanan indirilecek kdv'],
  'Alacak / Borç Yaşlandırma': ['kimden alacağımız var', 'bize borcu olanlar', 'vadesi geçmiş alacaklar', 'alacaklarımız toplam ne kadar', 'müşterilerin bize borcu'],
  'Satış & Alış Analizi': ['en çok sattığımız ürünler', 'en çok satış yaptığımız müşteri', 'satış analizi'],
  'Muhasebeci Aktarımı': ['muhasebeciye gönderilecek liste', 'ay sonu muhasebe aktarımı'],
  'Ba / Bs': ['ba bs formu', 'ba bs bildirimi'],
  'İşletme Defteri': ['işletme hesabı defteri', 'defter beyan'],
  'Bütçe & Hedef': ['bütçe hedefleri', 'hedefe ne kadar kaldı'],
  'Şube / Proje': ['şube bazında kâr', 'proje karlılığı'],
  'Yedekleme ayarları': ['yedek al', 'yedekleme nereye yapılıyor'],
  'Kullanıcılar ve şifre': ['kullanıcı ekle', 'şifre değiştir'],
};
const BILGE_ESIK = 0.65, BILGE_ARA = 0.02;   // ÇIRÇIR / Sigorta ölçümleriyle aynı
const BILGE_DURAK = new Set(['ve', 'ile', 'mi', 'mu', 'mü', 'mı', 'bana', 'lütfen', 'göster', 'listele', 'getir', 'aç']);
let BILGE_OGRENILEN = [], BILGE_SONUC = { q: '', ad: '' }, BILGE_ZAMAN = null;

function soruAnahtar(q) {
  const w = q.toLocaleLowerCase('tr').split(/[^0-9a-zçğıöşüâîû]+/).filter(x => x && !/\d/.test(x) && !BILGE_DURAK.has(x));
  const t = [...new Set(w)];
  return t.length < 2 ? '' : t.sort().join(' ');
}
async function bilgeOgrenilenAl() {
  try { BILGE_OGRENILEN = (await api('/api/ogrenilen')).liste || []; } catch (e) { BILGE_OGRENILEN = []; }
  return BILGE_OGRENILEN;
}
function bilgeAc(yenile) {   // arama penceresi açılınca: öğrenilenler okunur, servis (kuruluysa) ısınır
  BILGE_SONUC = { q: '', ad: '' };
  api('/api/bilge/durum').catch(() => {});
  bilgeOgrenilenAl().then(yenile);
}
function bilgeOgren(q, komut) {
  const anahtar = soruAnahtar(q);
  if (anahtar) api('/api/ogrenilen', { anahtar, soru: q.slice(0, 300), ad: komut.ad }).catch(() => {});   // salt okunur kullanıcıda 403: sessiz
}
function bilgeYakin(q, komutlar) {
  const kok = s => kucuk(s).split(/[^0-9a-zçğıöşüâîû]+/).filter(x => x.length >= 3 && !BILGE_DURAK.has(x)).map(x => x.slice(0, 4));
  const sor = new Set(kok(q));
  if (!sor.size) return [];
  return komutlar.map(k => {
    const metin = [k.ad, ...(BILGE_ORNEK[k.ad] || [])].join(' ');
    const ks = new Set(kok(metin));
    let n = 0; sor.forEach(x => { if (ks.has(x)) n++; });
    return [n, k];
  }).filter(([n]) => n > 0).sort((a, b) => b[0] - a[0]).slice(0, 3).map(([, k]) => k);
}
function bilgeOneri(q, komutlar, yenile) {
  clearTimeout(BILGE_ZAMAN);
  const anahtar = soruAnahtar(q), out = [];
  if (!anahtar) return out;
  const bilinen = BILGE_OGRENILEN.find(o => o.anahtar === anahtar);
  const ogrenilen = bilinen && komutlar.find(k => k.ad === bilinen.ad);
  if (ogrenilen) out.push([ogrenilen, 'Ö']);
  if (BILGE_SONUC.q === q) {
    const k = komutlar.find(x => x.ad === BILGE_SONUC.ad);
    if (k && k !== ogrenilen) out.push([k, 'B']);
    return out;
  }
  const sor = async deneme => {
    let c = null;
    try {
      c = await api('/api/bilge/niyet', { soru: q.slice(0, 300), adaylar: komutlar.filter(k => BILGE_ORNEK[k.ad]).map(k => ({ id: k.ad, ornekler: [k.ad, ...BILGE_ORNEK[k.ad]] })) });
    } catch (e) { return; }
    if (c.kurulu === false) return;
    if (c.hazirlaniyor) { if (deneme < 12 && document.querySelector('.komut-paleti')) BILGE_ZAMAN = setTimeout(() => sor(deneme + 1), 2500); return; }
    BILGE_SONUC = { q, ad: c.ok && c.skor >= BILGE_ESIK && c.skor - c.ikinci >= BILGE_ARA ? c.id : '' };
    if (BILGE_SONUC.ad && document.querySelector('.komut-paleti')) yenile();
  };
  BILGE_ZAMAN = setTimeout(() => sor(0), 450);
  return out;
}

function yapayZekaBolumu() {
  const kap = el('div');
  const ciz = async () => {
    let a;
    try { a = await api('/api/bilge/ayar'); } catch (e) { kap.replaceChildren(el('div', { class: 'bolum' }, el('p', { class: 'aciklama' }, e.message))); return; }
    const liste = await bilgeOgrenilenAl();
    const acik = el('input', { type: 'checkbox' }); acik.checked = !!a.acik;
    const py = el('input', { type: 'text', value: a.python, placeholder: 'C:\\BILGE\\python\\python.exe' });
    const model = el('input', { type: 'text', value: a.model, placeholder: 'C:\\BILGE\\Bilge-embedding-1B' });
    const durum = !a.acik ? 'Kapalı' : a.calisiyor ? 'Açık · çalışıyor' : !a.pythonVar ? 'Açık · Python bulunamadı' : !a.modelVar ? 'Açık · model bulunamadı' : 'Açık · ilk aramada başlayacak';
    const kaydet = dugme('Kaydet', async () => {
      try {
        await api('/api/bilge/ayar', { acik: acik.checked, python: py.value, model: model.value });
        bildir(acik.checked ? 'Bilge açıldı' : 'Bilge kapatıldı');
        if (acik.checked) api('/api/bilge/durum').catch(() => {});
        setTimeout(ciz, 1200);
      } catch (e) { bildir(e.message, 'hata'); }
    }, 'ana');
    kap.replaceChildren(
      el('div', { class: 'bolum form' }, el('h2', null, 'Yapay Zekâ (Bilge)'),
        el('p', { class: 'aciklama' }, 'Ctrl+K aramasına yazdığınız cümleyi (“kimden alacağımız var”) doğru ekrana ya da komuta yönlendirir. Bu bilgisayarda çalışır, internete bağlanmaz. Kurulum: BILGE-KURULUM\\KUR.bat (C:\\BILGE). Durum: ' + durum),
        OTURUM.yerel ? el('div', null, el('label', { class: 'kutu-etiket' }, acik, ' Bilge’yi kullan'), alan('Python (python.exe)', py), alan('Model klasörü', model), kaydet)
          : el('p', { class: 'aciklama' }, 'Açıp kapatma yalnız ana bilgisayardan yapılır.')),
      OTURUM.yerel ? bilgeKurBolumu(!a.pythonVar || !a.modelVar, ciz) : el('span'),
      akilliAyarBolumu(),
      el('div', { class: 'bolum' }, el('h2', null, 'Öğrenilen sorular'),
        el('p', { class: 'aciklama' }, 'Aramaya cümle yazıp bir öneri ya da komut seçtiğinizde program o cümleyi öğrenir; Bilge kapalıyken de tanır.'),
        liste.length ? el('table', { class: 'tablo' }, el('tbody', null, liste.map(o => el('tr', null, el('td', null, o.soru), el('td', null, o.ad),
          el('td', null, dugme('Unut', async () => { try { await api('/api/ogrenilen/unut', { anahtar: o.anahtar }); ciz(); } catch (e) { bildir(e.message, 'hata'); } })))))) : el('p', { class: 'aciklama' }, 'Henüz öğrenilen soru yok.')),
      a.acik ? bilgeLisans(a.model) : el('span'));
  };
  ciz();
  return kap;
}
let BILGE_KUR_IZLE = null;
function bilgeKurBolumu(eksik, bitince) {
  const radyo = (deger, yazi, secili) => { const r = el('input', { type: 'radio', name: 'bk_yol', value: deger }); r.checked = secili; return el('label', { class: 'kutu-etiket' }, r, ' ' + yazi); };
  const rKlasor = radyo('klasor', 'USB / klasörden (BILGE-KURULUM paketi — internet gerekmez)', true);
  const rNet = radyo('internet', 'İnternetten indir (işlemci için ~3 GB, ekran kartı için ~6 GB)', false);
  const klasor = el('input', { type: 'text', placeholder: 'E:\\BILGE-KURULUM' });
  const anahtar = el('input', { type: 'password', autocomplete: 'off', placeholder: 'hf_…' });
  const cihaz = el('select', null, el('option', { value: 'auto' }, 'kendiliğinden (ekran kartı varsa onu kullan)'),
    el('option', { value: 'cpu' }, 'yalnız işlemci (daha az indirme)'), el('option', { value: 'gpu' }, 'ekran kartı (NVIDIA)'));
  const klasorAlan = alan('BILGE-KURULUM klasörü', klasor);
  const netAlan = el('div', null,
    el('p', { class: 'aciklama' }, 'Model Hugging Face’te kapılıdır: ', el('a', { href: 'https://huggingface.co/BILGEM-AI/Bilge-embedding-1B', target: '_blank', rel: 'noopener' }, 'model sayfasında'),
      ' giriş yapıp koşulları kabul edin, sonra ', el('a', { href: 'https://huggingface.co/settings/tokens/new?tokenType=read', target: '_blank', rel: 'noopener' }, '‘Read’ anahtarı'),
      ' oluşturup aşağıya yapıştırın. Anahtar kaydedilmez.'),
    alan('Hugging Face anahtarı', anahtar), alan('Cihaz', cihaz));
  netAlan.style.display = 'none';
  const yolDegisti = () => { const net = rNet.querySelector('input').checked; netAlan.style.display = net ? '' : 'none'; klasorAlan.style.display = net ? 'none' : ''; };
  rKlasor.querySelector('input').onchange = yolDegisti; rNet.querySelector('input').onchange = yolDegisti;
  const durum = el('span', { class: 'aciklama' }, '');
  const cubukIc = el('div'); cubukIc.style.cssText = 'height:100%;width:0;background:#6d4bb3';
  const cubuk = el('div', null, cubukIc); cubuk.style.cssText = 'height:6px;background:#ddd;border-radius:3px;overflow:hidden;margin-top:8px';
  const goster = (j) => {
    const s = (j && j.son) || {};
    cubukIc.style.width = (s.durum === 'bitti' ? 100 : Math.max(0, Number(s.yuzde) || 0)) + '%';
    durum.textContent = !s.durum || s.durum === 'yok' ? '' : (s.durum === 'hata' ? '⚠ ' : '') + (s.mesaj || '');
    durum.style.color = s.durum === 'hata' ? '#b42318' : '';
    const surer = !!j && (j.calisiyor || s.durum === 'calisiyor');
    yukle.disabled = surer;
    return { surer, bitti: s.durum === 'bitti' };
  };
  const yokla = async () => {
    let j = null; try { j = await api('/api/bilge/kurDurum'); } catch (e) { }
    const g = goster(j);
    if (!g.surer && BILGE_KUR_IZLE) { clearInterval(BILGE_KUR_IZLE); BILGE_KUR_IZLE = null; if (g.bitti) { bildir('Bilge kuruldu ve açıldı'); bitince && bitince(); } }
    return g;
  };
  const yukle = dugme('Yükle', async () => {
    const net = rNet.querySelector('input').checked;
    const govde = net ? { hfToken: anahtar.value.trim(), cihaz: cihaz.value } : { kaynak: klasor.value.trim() };
    if (!net && !govde.kaynak) { bildir('BILGE-KURULUM klasörünün yolunu yazın (ör. E:\\BILGE-KURULUM)', 'hata'); return; }
    if (net && !/^hf_[A-Za-z0-9]{20,}$/.test(govde.hfToken)) { bildir('Hugging Face anahtarı hf_ ile başlamalı (Read anahtarı)', 'hata'); return; }
    try { await api('/api/bilge/kur', govde); } catch (e) { anahtar.value = ''; bildir('Kurulum başlatılamadı: ' + e.message, 'hata'); return; }
    anahtar.value = '';
    durum.textContent = 'başladı…';
    if (!BILGE_KUR_IZLE) BILGE_KUR_IZLE = setInterval(yokla, 2000);
  }, 'ana');
  const kutu = el('details', { class: 'bolum form' },
    el('summary', null, el('b', null, 'Bilge’yi yükle / onar'), ' — Python + Bilge-1B modeli (C:\\BILGE)'),
    rKlasor, klasorAlan, rNet, netAlan, el('div', null, yukle, ' ', durum), cubuk);
  kutu.open = !!eksik;
  yokla().then(g => { if (g.surer) { kutu.open = true; if (!BILGE_KUR_IZLE) BILGE_KUR_IZLE = setInterval(yokla, 2000); } });
  return kutu;
}
function bilgeLisans(model) {
  const p = (...x) => el('p', { class: 'aciklama' }, ...x);
  const taraf = [['Python 3.12', 'PSF License'], ['PyTorch', 'Apache-2.0 (LLVM istisnasıyla)'], ['Transformers · Tokenizers · Safetensors · Hugging Face Hub', 'Apache-2.0'],
    ['Sentence Transformers', 'Apache-2.0'], ['modeling_llama_bidirect.py (© EleutherAI ve HuggingFace)', 'Apache-2.0'], ['NumPy · SciPy · scikit-learn · lxml · pypdf', 'BSD-3-Clause'], ['python-docx', 'MIT'], ['tqdm', 'MPL-2.0 ve MIT']];
  return el('div', { class: 'bolum' }, el('h2', null, 'Yapay Zekâ Bileşeni — Bilge-embedding-1B'),
    p('Aramada TÜBİTAK BİLGEM tarafından geliştirilen Bilge-embedding-1B metin vektörleme modeli kullanılmaktadır. Model değiştirilmeden, yalnız bu bilgisayarda çalışır; sorular dışarı gönderilmez. Model ve Bilge adı TÜBİTAK BİLGEM’e aittir — bilge.gov.tr · bilge@tubitak.gov.tr. Bu program TÜBİTAK BİLGEM tarafından geliştirilmemiş ve onaylanmamıştır.'),
    p(el('b', null, 'Sorumluluk reddi (model kartından): '), 'TÜBİTAK BİLGEM; modelin, ürettiği vektörlerin ve bunlara dayanan sonuçların doğruluğu, eksiksizliği, güvenilirliği ya da belirli bir amaca uygunluğu konusunda hiçbir garanti vermez; bu sonuçlara dayanılarak verilen kararlardan ve modelin kullanımından doğan doğrudan, dolaylı, ticari ya da sonuç olarak ortaya çıkan zararlardan sorumlu tutulamaz.'),
    p(el('b', null, 'Kullanıcının sorumlulukları: '), 'sonuçları kendi işi için doğrulamak; yasalara, lisans koşullarına ve kurum kurallarına uymak; kişisel ya da gizli verileri yalnız gerekli yetkiyle işlemek (KVKK); önemli kararlarda insan denetimi uygulamak. Model yasa dışı ya da kişi ve kurumlara zarar veren, ayrımcı amaçlarla kullanılamaz.'),
    p('Bilge’yi açarak model kartındaki şartları okuduğunuzu, anladığınızı ve kabul ettiğinizi beyan edersiniz. Tam metin: ' + String(model || '').replace(/[\\/]+$/, '') + '\\README.md · Lisans: ', el('a', { href: 'https://bilge.gov.tr/license', target: '_blank', rel: 'noopener' }, 'bilge.gov.tr/license')),
    p(el('b', null, 'Atıf: '), 'TÜBİTAK BİLGEM Bilge Team, “Bilge: A Family of Turkish-First Large Language Models”, TÜBİTAK BİLGEM, 2026.'),
    p(el('b', null, 'Birlikte kullanılan açık kaynak yazılımlar:')),
    el('table', { class: 'tablo' }, el('tbody', null, taraf.map(([y, l]) => el('tr', null, el('td', null, y), el('td', null, l))))),
    p(el('b', null, 'Built with Bilge'), ' · Model: BAŞAR-BİLGE (TÜBİTAK BİLGEM Bilge-embedding-1B tabanlı)'));
}
