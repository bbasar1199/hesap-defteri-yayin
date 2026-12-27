'use strict';
(() => {
  const asilAc = window.open.bind(window);
  guncellemeYokla = async () => { await surumYaz(); };          // sürüm bu sayfayla gelir, yayın deposu sorulmaz
  havaGuncelle = async () => { const e = document.getElementById('havaSatir'); if (e) e.hidden = true; };
  kayitGosterge = (asil => d => { asil(d); const g = document.getElementById('kayitDurum'); if (g) { g.title = 'Kayıtlar bu telefonda şifreli saklanır'; if (d === 'canli') g.lastChild.textContent = 'Telefonda'; } })(kayitGosterge);
  eBelgeDugmeleri = eIrsaliyeDugmeleri = eMmDugmeleri = eSmmDugmeleri = () => [];

  const B = id => AYAR_BOLUMLER.find(b => b.id === id), at = id => { const i = AYAR_BOLUMLER.findIndex(b => b.id === id); if (i >= 0) AYAR_BOLUMLER.splice(i, 1); };
  for (const id of ['edonusum', 'erisim', 'yz', 'veri']) at(id);
  const belge = B('belge'), belgeAlt = belge.alt;
  belge.alt = () => belgeAlt().filter(g => g.id !== 'eposta'); belge.acik = 'Vade, KDV, fatura çıktısı, dönem kilidi, kategoriler, bordro';
  AYAR_BOLUMLER.splice(2, 0, { id: 'yedek', ad: 'Yedek & Taşıma', ikon: '🛡', acik: 'Yedek alma, geri yükleme, bilgisayarla eşitleme, PIN', alt: () => [
    { id: 'yedek', ad: 'Yedek', arama: 'yedek geri yükle', kutular: () => [yedekKutusu()] },
    { id: 'tasi', ad: 'Bilgisayarla Eşitleme', arama: 'bilgisayar aktar zip taşı transfer birleştir', kutular: () => [esitKutusu(), tasimaKutusu()] },
    { id: 'pin', ad: 'PIN & Kurtarma Kodu', arama: 'şifre pin', kutular: () => [pinKutusu()] }] });
  const prog = B('program'); prog.acik = 'Lisans, sürüm';
  prog.alt = () => [{ id: 'lisans', ad: 'Lisans', kutular: () => [lisansBolumu()] }, { id: 'surum', ad: 'Program', arama: 'sürüm', kutular: () => [programKutusu()] }];
  const adim = BASLANGIC_ADIM.findIndex(a => /entegratör/.test(a[0]));
  if (adim >= 0) BASLANGIC_ADIM.splice(adim, 2, ['İlk yedeğinizi alın', () => !!CEP.sonYedek, 'ayarlar/yedek/yedek']);

  function programKutusu() {
    return el('div', { class: 'bolum' }, el('h2', null, 'Hesap Defteri Cep'), el('p', null, 'Sürüm: ', el('b', null, CEP.surum || 'geliştirme'), ' · Firma: ', el('b', null, DB.ayar.firmaAdi || FIRMA)),
      el('p', { class: 'aciklama' }, 'Program ve kayıtlar bu telefondadır, internetsiz çalışır. Yeni sürüm, internet varken kendiliğinden iner; hazır olunca üstte haber verilir.'),
      el('p', { class: 'uyari-kutu' }, 'Tarayıcı verilerini temizlemek ya da uygulamayı kaldırmak kayıtları SİLER. Önce yedek alın.'));
  }

  const paylasabilir = f => { try { return !!(navigator.canShare && navigator.canShare({ files: [f] })); } catch (e) { return false; } };
  async function dosyaPenceresi(baslik, f, acik, alindi) {
    const dugmeler = [{ ad: 'Kapat' }, { ad: '⬇ Telefona kaydet', tur: paylasabilir(f) ? '' : 'ana', tik: async () => { blobIndir(f, f.name); if (alindi) await alindi(); bildir('Dosya “İndirilenler” klasörüne kaydedildi', 'iyi'); return 'ok'; } }];
    if (paylasabilir(f)) dugmeler.push({ ad: '📤 Paylaş', tur: 'ana', tik: async () => {
      try { await navigator.share({ files: [f] }); } catch (e) { if (e && e.name === 'AbortError') return false; throw new Error('Paylaşım açılamadı: ' + (e && e.message || e)); }
      if (alindi) await alindi(); return 'ok';
    } });
    const r = await pencere(baslik, el('div', { class: 'form' }, el('p', null, '✓ ', el('b', null, f.name), ' hazır (' + boyutYaz(f.size) + ')'), el('p', { class: 'aciklama' }, acik)), dugmeler, { sormadan: true });
    if (r === 'ok') ciz();
  }
  CEP.yedekPencere = async () => {
    bildir('Yedek hazırlanıyor…', 'bilgi');
    try { await dosyaPenceresi('Yedek', await CEP.yedekYap(), 'Dosya şifrelidir, yalnız kurtarma kodunuzla açılır. Google Drive’a, e-postanıza ya da WhatsApp’ta kendinize gönderin; yalnız telefonda durursa telefon kaybolunca yedek de gider.', CEP.yedekAlindi); }
    catch (e) { bildir('Yedek alınamadı: ' + e.message, 'hata'); }
  };
  const dosyaSec = f => { const d = el('input', { type: 'file', hidden: true, 'data-kirletmez': '1' }); d.addEventListener('change', async () => { const x = d.files[0]; d.remove(); if (x) { try { await f(x); } catch (e) { bildir(e.message, 'hata'); } } }); document.body.append(d); d.click(); };
  const DEGISIR = 'Telefondaki BÜTÜN firmaların kayıtları bu dosyadakilerle DEĞİŞTİRİLİR. Telefonda saklamak istediğiniz kayıt varsa önce yedek alın. Devam edilsin mi?';
  function yedekKutusu() {
    return el('div', { class: 'bolum form' }, el('div', { class: 'bolum-ust' }, el('h2', null, 'Yedek'), dugme('Şimdi yedekle', CEP.yedekPencere, 'ana')),
      el('p', null, 'Son yedek: ', el('b', null, CEP.sonYedek ? tarihG(CEP.sonYedek.slice(0, 10)) + ' ' + CEP.sonYedek.slice(11, 16) : 'henüz yok'), CEP.yedekSonrasi ? ' · sonrasında ' + CEP.yedekSonrasi + ' değişiklik' : ''),
      el('p', { class: 'aciklama' }, 'Kayıtlarınızın tek kopyası bu telefondadır. En az haftada bir yedek alıp telefonun dışına gönderin.'),
      el('div', { class: 'dugmeler' }, dugme('Yedekten geri yükle…', () => dosyaSec(async f => {
        const kod = el('input', { type: 'text', autocapitalize: 'characters', autocomplete: 'off', placeholder: 'Boş bırakın: bu telefonun kodu' });
        await pencere('Yedekten geri yükle', el('div', { class: 'form' }, el('p', { class: 'uyari-kutu' }, DEGISIR), alan('Kurtarma kodu', kod, 'Yedek başka bir telefonda alındıysa o telefonun kodunu yazın')),
          [{ ad: 'Vazgeç' }, { ad: 'Geri yükle', tur: 'ana', tik: async () => { await CEP.yedekYukle(f, kod.value.trim()); location.reload(); return true; } }]);
      }))));
  }
  const parolaSor = async () => { const p = el('input', { type: 'password', autocomplete: 'off' }); return pencere('Yedek şifreli', el('div', { class: 'form' }, alan('Bilgisayardaki veri parolası', p)), [{ ad: 'Vazgeç' }, { ad: 'Devam', tur: 'ana', tik: () => p.value || false }]); };
  const TABLO_AD = { cariler: 'Cari', hesaplar: 'Hesap', belgeler: 'Belge', hareketler: 'Tahsilat / ödeme', urunler: 'Ürün', depolar: 'Depo', stokHareketleri: 'Stok hareketi', teklifler: 'Teklif / sipariş', tekrarlar: 'Tekrarlayan', ekler: 'Ek', demirbaslar: 'Demirbaş', krediler: 'Kredi', butceler: 'Bütçe' };
  const tanit = (tablo, x) => (TABLO_AD[tablo] || tablo) + ' · ' + [x.no || x.kod, x.ad || x.aciklama, x.tarih && tarihG(x.tarih), typeof (x.toplam || x.tutar) === 'number' && para(x.toplam || x.tutar)].filter(Boolean).join(' · ');
  function noVer(tablo, x, liste) {
    if (tablo === 'cariler') return 'C' + String(liste.reduce((m, c) => { const r = /^C(\d+)$/.exec(c.kod || ''); return r ? Math.max(m, +r[1]) : m; }, 0) + 1).padStart(4, '0');
    const tip = belgeTip(x); return H.sonrakiNo(liste.filter(b => belgeTip(b) === tip), BELGE_TIP[tip].onek, String(x.tarih || bugun()).slice(0, 4));
  }
  const tip = (tablo, x) => tablo === 'cariler' ? '' : belgeTip(x) === 'alis' ? 'alis' + x._id : belgeTip(x);
  async function esitGoster(is) {
    const s = { tip, noVer, secim: {}, silme: 'sil' }, r = is.hesap(s);
    const deger = v => v == null || v === '' ? '(boş)' : typeof v === 'object' ? '(ayrıntı)' : String(v).slice(0, 40);
    const secimler = r.celiski.map(c => {
      const k = el('select', { 'aria-label': 'Hangisi kalsın' }, el('option', { value: 'T' }, 'Telefondaki kalsın'), el('option', { value: 'P' }, 'Bilgisayardaki kalsın')); k.value = c.secili;
      const fark = [...new Set([...Object.keys(c.t), ...Object.keys(c.p)])].filter(a => !/^_/.test(a) && JSON.stringify(c.t[a]) !== JSON.stringify(c.p[a])).slice(0, 4);
      return { c, k, e: el('div', { class: 'cep-celiski' }, el('b', null, tanit(c.tablo, c.p)), fark.map(a => el('small', null, a + ': telefonda ' + deger(c.t[a]) + ' · bilgisayarda ' + deger(c.p[a]))), k) };
    });
    const hepsi = v => dugme(v === 'T' ? 'Hepsinde telefon' : 'Hepsinde bilgisayar', () => secimler.forEach(x => { x.k.value = v; }), 'kucuk');
    const silme = el('select', null, el('option', { value: 'sil' }, 'Öteki taraftan da sil'), el('option', { value: 'koru' }, 'Silme, iki tarafta da kalsın'));
    const satir = (sart, ...c) => sart ? el('li', null, ...c) : null, ilk = l => l.slice(0, 8).join(', ') + (l.length > 8 ? ' …' : '');
    const degisen = r.say.telefondan + r.say.bilgisayardan + r.silinen.length + r.yeniFirma.length + r.gelenFirma.length;
    const govde = el('div', { class: 'form' },
      is.geride ? el('p', { class: 'uyari-kutu' }, 'Bilgisayardaki kayıtlar son eşitlemeden eski görünüyor (yedekten dönülmüş olabilir). Hiçbir kayıt silinmeyecek, iki tarafın kayıtları toplanacak; önceden sildiğiniz kayıtlar geri gelebilir.') : null,
      is.ilk ? el('p', { class: 'aciklama' }, 'İlk eşitleme: iki tarafın kayıtları toplanır, hiçbir kayıt silinmez. Aynı faturayı iki tarafa da ayrı ayrı girdiyseniz iki kez görünür; sonra birini silin.') : null,
      el('ul', null, satir(!degisen, 'İki taraf aynı, değişecek kayıt yok.'), satir(r.say.telefondan, 'Telefondan bilgisayara: ', el('b', null, r.say.telefondan + ' kayıt')), satir(r.say.bilgisayardan, 'Bilgisayardan telefona: ', el('b', null, r.say.bilgisayardan + ' kayıt')),
        satir(r.yeniFirma.length, 'Bilgisayara YENİ firma eklenecek: ', el('b', null, r.yeniFirma.join(', '))), satir(r.gelenFirma.length, 'Telefona firma eklenecek: ', el('b', null, r.gelenFirma.join(', '))),
        satir(r.kartSayi, r.kartSayi + ' aynı adlı kart (cari, kasa, ürün, depo) tek karta bağlanacak'),
        satir(r.numara.length, 'Numarası iki tarafta da kullanılmış, telefondaki değişecek: ' + ilk(r.numara.map(x => x.eski + ' → ' + x.yeni))), satir(r.ayar.length, 'İki tarafta da değişen ' + r.ayar.length + ' ayarda bilgisayardaki kalacak')),
      r.silinen.length ? el('div', { class: 'uyari-kutu' }, el('b', null, r.silinen.length + ' kayıt bir tarafta silinmiş'), el('p', null, ilk(r.silinen.map(x => tanit(x.tablo, x.kayit)))), silme) : null,
      secimler.length ? el('div', null, el('h3', null, 'İki tarafta da değişen ' + secimler.length + ' kayıt'), el('p', { class: 'aciklama' }, 'Son değiştirilen seçili geldi; farklı istiyorsanız değiştirin.'), secimler.length > 3 ? el('div', { class: 'dugmeler' }, hepsi('T'), hepsi('P')) : null, secimler.map(x => x.e)) : null);
    const tamam = await pencere('Eşitleme', govde, [{ ad: 'Vazgeç' }, { ad: 'Eşitle', tur: 'ana', tik: async () => {
      for (const x of secimler) s.secim[x.c.anahtar] = x.k.value; s.silme = silme.value;
      return { ...(await is.tamamla(is.hesap(s))), oldu: true };
    } }], { sormadan: true });
    if (tamam && tamam.eksik && tamam.eksik.length) await pencere('Eksik ek', el('p', null, tamam.eksik.length + ' belge ekinin dosyası karşı tarafta bulunamadı: ' + ilk(tamam.eksik)), [{ ad: 'Tamam', tur: 'ana', tik: () => true }]);
    return !!(tamam && tamam.oldu);
  }
  async function bilgisayaraDosya() {
    if (!(await onay('Hazırlanacak dosya ŞİFRESİZDİR: eline geçen herkes okuyabilir. Devam edilsin mi?', 'Hazırla'))) return;
    try { await dosyaPenceresi('Bilgisayara aktar', await CEP.bilgisayaraZip(), 'Dosyayı kabloyla ya da kendi Drive’ınızla bilgisayara taşıyın; orada Ayarlar → Veri Güvenliği → Yedekleme → “Başka yerden yedek yükle” ile açın. Yükleyene kadar bilgisayarda kayıt girmeyin.'); } catch (e) { bildir(e.message, 'hata'); }
  }
  function esitKutusu() {
    const kap = el('div', { class: 'bolum form' }, el('h2', null, 'Bilgisayarla eşitle')), dolu = async () => {
      const b = await CEP.esitBilgi(), adres = el('input', { type: 'text', inputmode: 'url', autocapitalize: 'none', autocomplete: 'off', placeholder: 'bilgisayar.xxxx.ts.net:10006' }), ad = el('input', { type: 'text', autocapitalize: 'none', autocomplete: 'off' }), sifre = el('input', { type: 'password', autocomplete: 'off' });
      const bitir = async () => { bildir('Eşitlendi', 'iyi'); setTimeout(() => location.reload(), 600); };
      kap.replaceChildren(el('h2', null, 'Bilgisayarla eşitle'), el('p', null, 'İki tarafta girilen kayıtları BİRLEŞTİRİR. Yazmadan önce ne değişeceğini gösterir; aynı kayıt iki yerde değiştiyse size sorar.'),
        el('p', { class: 'aciklama' }, 'Son eşitleme: ', el('b', null, b.son ? tarihG(b.son.slice(0, 10)) + ' ' + b.son.slice(11, 16) : 'henüz yok')),
        el('h3', null, 'Tek tuşla (Tailscale)'),
        b.pc ? el('div', null, el('p', null, 'Bağlı: ', el('b', null, b.pc.adres.replace('https://', '')), ' · ' + b.pc.ad), el('div', { class: 'dugmeler' }, dugme('Şimdi eşitle', async () => {
          try { bildir('Bilgisayardaki kayıtlar okunuyor…', 'bilgi'); if (await esitGoster(await CEP.esitPc())) await bitir(); } catch (e) { bildir(e.message, 'hata'); }
        }, 'ana'), dugme('Bağlantıyı kaldır', async () => { await CEP.pcKaldir(); await dolu(); })))
          : el('details', null, el('summary', null, 'Bilgisayara bağlan (bir kez)'), el('p', { class: 'aciklama' }, 'Bilgisayarda Telefon & Web → Bağlantı → “Güvenilir telefon adresi” açık, iki cihazda da Tailscale bağlı olmalı. Bilgisayardaki kullanıcı adı ve şifrenizle girin.'),
            alan('Adres', adres), alan('Kullanıcı adı', ad), alan('Şifre', sifre), el('div', { class: 'dugmeler' }, dugme('Bağlan', async () => { try { await CEP.pcBagla(adres.value, ad.value, sifre.value); bildir('Bağlandı', 'iyi'); await dolu(); } catch (e) { bildir(e.message, 'hata'); } }, 'ana'))),
        el('h3', null, 'Dosyayla'),
        el('ol', null, el('li', null, 'Bilgisayarda Ayarlar → Veri Güvenliği → Yedekleme → Şimdi yedekle; YEDEK klasöründeki en yeni “tam-yedek…zip” dosyasını telefona gönderin.'), el('li', null, 'Aşağıdan seçin; kayıtlar telefonda birleşir.'), el('li', null, 'Hazırlanan dosyayı bilgisayara yükleyin; iki taraf aynı olur. O ana kadar bilgisayarda kayıt girmeyin.')),
        el('div', { class: 'dugmeler' }, dugme('Bilgisayar yedeğiyle birleştir…', () => dosyaSec(async f => {
          bildir('Dosya okunuyor…', 'bilgi'); const is = await CEP.esitDosya(f, parolaSor); if (is && await esitGoster(is)) { await bilgisayaraDosya(); await bitir(); }
        }), 'ana')),
        b.geri ? el('div', { class: 'dugmeler' }, dugme('Son eşitlemeyi telefonda geri al', async () => { if (!(await onay('Telefon, son eşitlemeden ÖNCEKİ kayıtlarına döner; sonrasında girdikleriniz de gider. Bilgisayar değişmez. Devam edilsin mi?', 'Geri al', true))) return; await CEP.esitGeriAl(); location.reload(); }, 'hayalet')) : null);
    };
    dolu().catch(e => bildir(e.message, 'hata')); return kap;
  }
  function tasimaKutusu() {
    return el('details', { class: 'bolum form' }, el('summary', null, 'Birleştirmeden taşı (bir tarafı ötekiyle değiştir)'), el('h2', null, 'Bilgisayardan telefona'),
      el('ol', null, el('li', null, 'Bilgisayarda Ayarlar → Veri Güvenliği → Yedekleme → Şimdi yedekle.'), el('li', null, 'YEDEK klasöründeki en yeni “tam-yedek…zip” dosyasını telefona gönderin (kablo, Drive ya da e-posta).'), el('li', null, 'Aşağıdaki düğmeyle dosyayı seçin.')),
      el('div', { class: 'dugmeler' }, dugme('Bilgisayar yedeğini al…', () => dosyaSec(async f => {
        if (!(await onay(DEGISIR, 'Al', true))) return;
        bildir('Dosya okunuyor…', 'bilgi');
        const n = await CEP.bilgisayardanAl(f, parolaSor);
        if (n) location.reload();
      }), 'ana')),
      el('h2', null, 'Telefondan bilgisayara'),
      el('p', null, 'Hazırlanan ZIP’i bilgisayara gönderin; orada Ayarlar → Veri Güvenliği → Yedekleme → “Başka yerden yedek yükle” ile açın.'),
      el('p', { class: 'uyari-kutu' }, 'Bu işlem bilgisayardaki bütün firmaların kayıtlarını telefondakilerle değiştirir; önce yukarıdan birleştirmediyseniz bilgisayarda girilenler gider. Bilgisayardaki program güncel olmalıdır; eski sürüm kullanıcıları ve e-Dönüşüm parolalarını da siler. ZIP dosyası şifresizdir, işiniz bitince silin.'),
      el('div', { class: 'dugmeler' }, dugme('Bilgisayar için dosya hazırla', bilgisayaraDosya)));
  }
  function pinKutusu() {
    const k = yer => el('input', { type: 'password', inputmode: 'numeric', maxlength: 12, autocomplete: 'off', 'aria-label': yer });
    const eski = k('Şimdiki PIN'), p1 = k('Yeni PIN'), p2 = k('Yeni PIN tekrar'), kp = k('PIN'), yaz = el('div', { class: 'cep-kod', hidden: true });
    return el('div', { class: 'bolum form' }, el('h2', null, 'PIN değiştir'), alan('Şimdiki PIN', eski), alan('Yeni PIN (6-12 rakam)', p1), alan('Yeni PIN tekrar', p2),
      el('div', { class: 'dugmeler' }, dugme('PIN’i değiştir', async () => { try { if (p1.value !== p2.value) throw new Error('İki PIN aynı değil'); await CEP.pinDegistir(eski.value, p1.value); eski.value = p1.value = p2.value = ''; bildir('PIN değişti', 'iyi'); } catch (e) { bildir(e.message, 'hata'); } }, 'ana')),
      el('h2', null, 'Kurtarma kodu'), el('p', { class: 'aciklama' }, 'PIN’i unutursanız ve yedekten açarken gerekir. Kâğıda yazıp saklayın.'), alan('PIN', kp), yaz,
      el('div', { class: 'dugmeler' }, dugme('Kodu göster', async () => { try { yaz.textContent = await CEP.kurtarmaKodu(kp.value); yaz.hidden = false; kp.value = ''; setTimeout(() => { yaz.hidden = true; yaz.textContent = ''; }, 60000); } catch (e) { bildir(e.message, 'hata'); } })));
  }
  DURUM_ISLER.unshift(() => {
    const gecen = CEP.sonYedek ? Math.floor((Date.now() - Date.parse(CEP.sonYedek.replace(' ', 'T'))) / 86400000) : null;
    if (!CEP.yedekSonrasi || (gecen === null ? CEP.yedekSonrasi < 10 : gecen < 7)) return [];
    return [{ ik: 'kutu', onem: 'dikkat', metin: el('span', null, el('b', null, gecen === null ? 'Henüz yedek almadınız' : 'Son yedek ' + gecen + ' gün önce'), ' — kayıtların tek kopyası bu telefonda'), dugmeler: [dugme('Yedekle', CEP.yedekPencere)] }];
  });

  fisOku = async tip => {
    if (izleyiciMi()) return;
    dosyaSec(async f => {
      if (!/^image\//.test(f.type)) throw new Error('Yalnız fotoğraf seçin');
      const b = yeniBelge(tip === 'alis' ? 'alis' : 'gider'); b._id = yeniId(); b._onDolu = true;
      await ekYukle('belgeler', b._id, f); bildir('Fotoğraf eklendi — tutarı ve tarihi yazın', 'iyi'); await belgeForm(b);
    });
  };

  const betiksiz = h => String(h).replace(/<script[\s\S]*?<\/script>/gi, '');
  function goruntuleyici(html) {
    const ad = (/<title>([\s\S]*?)<\/title>/i.exec(html) || [])[1] || 'Belge', dosyaAdi = new DOMParser().parseFromString(ad, 'text/html').body.textContent.replace(/[^0-9A-Za-zÇĞİÖŞÜçğıöşü._-]+/g, '-').slice(0, 80) + '.pdf';
    const cerceve = el('iframe', { title: 'Belge önizleme', sandbox: 'allow-same-origin allow-modals', srcdoc: betiksiz(html) });
    cerceve.addEventListener('load', () => { try { const d = cerceve.contentDocument.documentElement, en = Math.max(794, d.scrollWidth); cerceve.style.width = en + 'px'; cerceve.style.height = d.scrollHeight + 'px'; cerceve.style.transform = 'scale(' + Math.min(1, kap.clientWidth / en) + ')'; } catch (e) { /* */ } });
    const kap = el('div', { class: 'cep-kagit' }, cerceve);
    let dosya = null, hata_ = null;
    const paylas = dugme('📤 PDF hazırlanıyor…', async () => {
      if (hata_) return bildir('PDF yapılamadı: ' + hata_ + ' — “Yazdır”dan PDF olarak kaydedin', 'hata');
      if (paylasabilir(dosya)) { try { await navigator.share({ files: [dosya] }); } catch (e) { if (e.name !== 'AbortError') bildir('Paylaşım açılamadı: ' + e.message, 'hata'); } } else blobIndir(dosya, dosya.name);
    }, 'ana');
    paylas.disabled = true;
    const dis = el('div', { class: 'cep-goster', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Belge' },
      el('div', { class: 'cep-goster-ust' }, dugme('← Kapat', () => dis.remove()), dugme('🖨 Yazdır', () => { cerceve.contentWindow.focus(); cerceve.contentWindow.print(); }), paylas), kap);
    document.body.append(dis);
    htmlPdf(html).then(b => { dosya = new File([b64Blob(b, 'application/pdf')], dosyaAdi, { type: 'application/pdf' }); }, e => { hata_ = e.message; }).finally(() => { paylas.disabled = false; paylas.textContent = hata_ ? 'PDF yok' : paylasabilir(dosya) ? '📤 PDF paylaş' : '⬇ PDF indir'; });
  }
  window.open = (adres, hedef, ozellik) => {
    if (adres && /^(https?:|mailto:|tel:)/i.test(adres)) return asilAc(adres, hedef, ozellik);
    if (adres && /\/api\/ek\?/.test(adres)) { ekGoster(adres); return {}; }
    let h = '';
    return { document: { open() { h = ''; }, write(x) { h += x; }, close() { goruntuleyici(h); }, title: '' }, close() { }, focus() { }, print() { }, closed: false };
  };
  async function ekGoster(adres) {
    const r = await fetch(adres); if (!r.ok) { bildir('Ek bulunamadı', 'hata'); return; }
    const b = await r.blob(), u = URL.createObjectURL(b), pdf = b.type === 'application/pdf', f = new File([b], 'ek.' + (pdf ? 'pdf' : b.type.split('/')[1].replace('jpeg', 'jpg')), { type: b.type });
    const dis = el('div', { class: 'cep-goster', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Ek' }, el('div', { class: 'cep-goster-ust' }, dugme('← Kapat', () => { dis.remove(); URL.revokeObjectURL(u); }),
      dugme(paylasabilir(f) ? '📤 Paylaş' : '⬇ İndir', async () => { if (paylasabilir(f)) { try { await navigator.share({ files: [f] }); } catch (e) { /* vazgeçildi */ } } else blobIndir(b, f.name); }, 'ana')),
      el('div', { class: 'cep-kagit cep-ek' }, pdf ? el('p', { class: 'aciklama' }, 'PDF dosyasını açmak için yukarıdaki düğmeyi kullanın.') : el('img', { src: u, alt: 'Ek' })));
    document.body.append(dis);
  }
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href*="/api/ek?"]'); if (a) { e.preventDefault(); ekGoster(a.href); } }, true);

  htmlPdf = async html => {
    const EN = 794, KENAR = 38, IC = EN - KENAR * 2, SAYFA = Math.floor(IC * 297 / 210 * EN / IC) - KENAR * 2, OLCEK = 2;
    const c = el('iframe', { sandbox: 'allow-same-origin', 'aria-hidden': 'true', style: 'position:fixed;left:-5000px;top:0;border:0;width:' + IC + 'px;height:900px' });
    const hazir = new Promise((r, h) => { c.onload = r; setTimeout(() => h(new Error('belge açılamadı')), 15000); });
    c.srcdoc = betiksiz(html).replace('</head>', '<style>body{margin:0!important;background:#fff}</style></head>'); document.body.append(c);
    try {
      await hazir;
      const d = c.contentDocument; await Promise.all([...d.images].map(i => i.decode().catch(() => { })));
      const en = Math.max(IC, d.documentElement.scrollWidth), boy = Math.ceil(d.documentElement.scrollHeight), adim = Math.floor(SAYFA * en / IC);
      const kutular = [...d.querySelectorAll('tr, p, h1, h2, h3, .kutu, .alici, .imza, img')].map(x => x.getBoundingClientRect()).filter(r => r.height && r.height < adim * .7), kes = [0];
      const zorla = [...d.querySelectorAll('[style*="page-break-after:always"]')].map(x => Math.round(x.getBoundingClientRect().bottom));
      while (kes[kes.length - 1] < boy - 2 && kes.length < 200) {
        const bas = kes[kes.length - 1]; let y = Math.min(boy, bas + adim); const z = zorla.find(v => v > bas + 5 && v <= y); if (z) y = z; else if (y < boy) for (let i = 0; i < 6; i++) { const k = kutular.filter(r => r.top < y - 1 && r.bottom > y + 1 && r.top > bas + 40); if (!k.length) break; y = Math.floor(Math.min(...k.map(r => r.top))); }
        kes.push(y);
      }
      const kok = d.documentElement.cloneNode(true); kok.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml'); for (const m of kok.querySelectorAll('meta, title')) m.remove();
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + en + '" height="' + boy + '"><foreignObject width="100%" height="100%">' + new XMLSerializer().serializeToString(kok) + '</foreignObject></svg>';
      const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); await im.decode();
      const sayfalar = [];
      for (let i = 1; i < kes.length; i++) {
        const h = kes[i] - kes[i - 1]; if (h < 3) continue;
        const t = document.createElement('canvas'); t.width = en * OLCEK; t.height = h * OLCEK; const g = t.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, t.width, t.height);
        g.setTransform(OLCEK, 0, 0, OLCEK, 0, -kes[i - 1] * OLCEK); g.drawImage(im, 0, 0, en, boy);
        const b = await new Promise((r, x) => { try { t.toBlob(r, 'image/jpeg', .9); } catch (e) { x(new Error('bu telefon desteklemiyor')); } }); if (!b) throw new Error('bu telefon desteklemiyor');
        sayfalar.push({ v: new Uint8Array(await b.arrayBuffer()), w: t.width, h: t.height, oran: h / en }); t.width = 0;
      }
      return dosyaBase64(pdfYap(sayfalar, KENAR * 595.28 / EN));
    } finally { c.remove(); }
  };
  function pdfYap(sayfalar, kenar) {
    const e = new TextEncoder(), parca = [], yer = [0]; let boy = 0; const yaz = x => { const u = typeof x === 'string' ? e.encode(x) : x; parca.push(u); boy += u.length; }, nesne = (n, f) => { yer[n] = boy; yaz(n + ' 0 obj\n'); f(); yaz('\nendobj\n'); };
    yaz('%PDF-1.4\n'); nesne(1, () => yaz('<</Type/Catalog/Pages 2 0 R>>')); nesne(2, () => yaz('<</Type/Pages/Count ' + sayfalar.length + '/Kids[' + sayfalar.map((_, i) => (3 + i * 3) + ' 0 R').join(' ') + ']>>'));
    sayfalar.forEach((s, i) => { const n = 3 + i * 3, w = 595.28 - 2 * kenar, h = w * s.oran, ic = 'q ' + w.toFixed(2) + ' 0 0 ' + h.toFixed(2) + ' ' + kenar.toFixed(2) + ' ' + (841.89 - kenar - h).toFixed(2) + ' cm /R Do Q';
      nesne(n, () => yaz('<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 841.89]/Resources<</XObject<</R ' + (n + 2) + ' 0 R>>>>/Contents ' + (n + 1) + ' 0 R>>'));
      nesne(n + 1, () => yaz('<</Length ' + ic.length + '>>stream\n' + ic + '\nendstream'));
      nesne(n + 2, () => { yaz('<</Type/XObject/Subtype/Image/Width ' + s.w + '/Height ' + s.h + '/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ' + s.v.length + '>>stream\n'); yaz(s.v); yaz('\nendstream'); }); });
    const x = boy; yaz('xref\n0 ' + yer.length + '\n0000000000 65535 f \n' + yer.slice(1).map(v => String(v).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer<</Size ' + yer.length + '/Root 1 0 R>>\nstartxref\n' + x + '\n%%EOF');
    return new Blob(parca, { type: 'application/pdf' });
  }

  epostaPencere = async o => {
    const govde = el('textarea', { rows: 7, 'data-enter-yok': '1' }, o.govde || ''), durum = el('p', { class: 'aciklama' }, 'Ekler hazırlanıyor…'); let dosyalar = null;
    (async () => { const l = []; for (const e of (o.ekSecenek || []).filter(x => x.secili !== false)) { let d = await e.al(); if (d.tur === 'text/html') d = { ad: d.ad.replace(/\.html$/, '.pdf'), tur: 'application/pdf', icerik: await htmlPdf(new TextDecoder().decode(new Uint8Array(await b64Blob(d.icerik, '').arrayBuffer()))) }; l.push(new File([b64Blob(d.icerik, d.tur)], d.ad, { type: d.tur })); }
      dosyalar = l; durum.textContent = l.length ? '✓ Ek: ' + l.map(f => f.name).join(', ') : ''; })().catch(e => { dosyalar = []; durum.textContent = 'Ek hazırlanamadı: ' + e.message; });
    await pencere('Paylaş / E-posta', el('div', { class: 'form' }, o.kime ? el('p', null, 'Alıcı: ', el('b', null, o.kime), ' ', dugme('Kopyala', () => navigator.clipboard.writeText(o.kime).then(() => bildir('Adres kopyalandı', 'iyi'), () => { }))) : null, alan('Mesaj', govde), durum,
      el('p', { class: 'aciklama' }, 'Paylaş menüsünden Gmail’i, WhatsApp’ı ya da başka bir uygulamayı seçin.')), [{ ad: 'Kapat' }, { ad: '📤 Paylaş', tur: 'ana', tik: async () => {
      if (!dosyalar) throw new Error('Ek hâlâ hazırlanıyor, birkaç saniye sonra yeniden basın');
      if (!navigator.share) { for (const f of dosyalar) blobIndir(f, f.name); location.href = 'mailto:' + encodeURIComponent(o.kime || '') + '?subject=' + encodeURIComponent(o.konu || '') + '&body=' + encodeURIComponent(govde.value); return false; }
      try { await navigator.share({ title: o.konu || '', text: govde.value, ...(dosyalar.length ? { files: dosyalar } : {}) }); } catch (e) { if (e && e.name === 'AbortError') return false; throw new Error('Paylaşım açılamadı: ' + e.message); }
      return true;
    } }], { sormadan: true });
  };

  fetch('surum.txt').then(r => r.ok ? r.text() : '').then(t => { CEP.surum = t.trim(); }).catch(() => { });
  if (navigator.serviceWorker) {
    const haber = w => { if (document.getElementById('cepYeni')) return; document.body.append(el('div', { id: 'cepYeni', class: 'cep-yeni', role: 'status' }, 'Yeni sürüm hazır ', dugme('Güncelle', () => w.postMessage('gec'), 'ana'))); };
    let ilk = !navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (ilk) { ilk = false; return; } location.reload(); });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(k => {
      const bak = w => w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) haber(w); });
      if (k.waiting && navigator.serviceWorker.controller) haber(k.waiting);
      bak(k.installing); k.addEventListener('updatefound', () => bak(k.installing));
      setInterval(() => { if (navigator.onLine && !document.hidden) k.update().catch(() => { }); }, 6 * 3600000);
    }).catch(e => console.warn('servis çalışanı', e));
  }
})();
