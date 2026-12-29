/* Hesap Defteri Cep — servis çalışanı. Programın bütün dosyaları kurulurken TEK SEFERDE önbelleğe alınır (biri inmezse sürüm hiç geçerli olmaz), sonra
   hep önbellekten açılır: internetsiz çalışır, iki sürümün dosyaları karışmaz. Yeni sürüm kullanıcı "Güncelle" deyince geçer. */
const SURUM = '26.12.291131', DOSYALAR = ["./","akilli-ekran.js","akilli.js","aktar.js","araclar.js","barkod.js","bildirim.js","bilge.js","bordro.js","butce.js","cek.js","cekirdek.js","cep-bas.js","cep-son.js","cep.css","cevrimdisi.js","demirbas.js","ebelge.js","edonusum.js","ek.js","ekranlar.js","ekstre.js","emm.js","esitle.js","fatura.js","gelen.js","grafik.js","hesap.js","inter-latin-ext.woff2","inter-latin.woff2","irsaliye.js","karekod.js","kilavuz.html","kredi.js","logo-koyu.svg","logo.svg","manifest.json","ocr.js","ozellestir.js","pano.js","paylas.js","pratik.js","raporlar.js","sihirbaz.js","simge-180.png","simge-512.png","simge.png","smm.js","stok.js","style.css","surum.txt","tablolar.js","teklif.js","ticaret.js","xlsx.js"], AD = 'hd-cep-' + SURUM;
self.addEventListener('install', e => e.waitUntil(caches.open(AD).then(c => c.addAll(DOSYALAR.map(d => new Request(d, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('hd-cep-') && k !== AD) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('message', e => { if (e.data === 'gec') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname === '/api/ek') { e.respondWith(ek(e, u)); return; }
  e.respondWith((async () => {
    const c = await caches.open(AD);
    const y = await c.match(e.request.mode === 'navigate' ? './' : u.origin + u.pathname);
    return y || fetch(e.request);
  })());
});
// şifreli ek: anahtar yalnız açık pencerededir, çözülmüş hâli oradan istenir
async function ek(e, u) {
  const p = await self.clients.get(e.clientId) || (await self.clients.matchAll({ type: 'window' }))[0];
  if (!p) return new Response('', { status: 404 });
  const r = await new Promise(c => { const k = new MessageChannel(); k.port1.onmessage = m => c(m.data); setTimeout(() => c({ ok: false }), 10000); p.postMessage({ is: 'ek', yol: u.pathname + u.search }, [k.port2]); });
  return r.ok ? new Response(r.v, { headers: { 'Content-Type': r.tur, 'Cache-Control': 'no-store' } }) : new Response('', { status: 404 });
}
