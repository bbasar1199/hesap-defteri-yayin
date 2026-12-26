'use strict';

const SVGNS = 'http://www.w3.org/2000/svg';
const GRAFIK_RENK = ['#2f7be8', '#f0a314', '#12a37a', '#e0564a', '#8b5cf6', '#0ea5b7', '#94a3b8'];
function svgEl(etiket, oz, ...c) {
  const e = document.createElementNS(SVGNS, etiket);
  for (const [k, v] of Object.entries(oz || {})) if (v != null && v !== false) e.setAttribute(k, v);
  for (const x of c.flat(3)) if (x != null && x !== false) e.append(x instanceof Node ? x : String(x));
  return e;
}

function halkaGrafik(dilimler, ortaBaslik) {
  const toplam = dilimler.reduce((t, d) => t + d.deger, 0);
  if (!(toplam > 0)) return bosDurum('Bu dönemde kayıt yok', null, 'grafik');
  const r = 42, C = 2 * Math.PI * r; let bas = 0;
  const g = svgEl('svg', { viewBox: '0 0 120 120', class: 'halka', role: 'img', 'aria-label': (ortaBaslik || 'Dağılım') + ': ' + dilimler.map(d => d.ad + ' %' + Math.round(d.deger * 100 / toplam)).join(', ') },
    svgEl('circle', { cx: 60, cy: 60, r, fill: 'none', stroke: 'var(--cizgi2)', 'stroke-width': 16 }),
    dilimler.map((d, i) => {
      const uz = d.deger / toplam * C, c = svgEl('circle', { cx: 60, cy: 60, r, fill: 'none', stroke: GRAFIK_RENK[i % GRAFIK_RENK.length], 'stroke-width': 16,
        'stroke-dasharray': Math.max(0, uz - 1.2) + ' ' + (C - Math.max(0, uz - 1.2)), 'stroke-dashoffset': -bas, transform: 'rotate(-90 60 60)' }, svgEl('title', null, d.ad + ': ' + paraK(d.deger) + ' ₺'));
      bas += uz; return c;
    }),
    svgEl('text', { x: 60, y: 57, 'text-anchor': 'middle', class: 'halka-ust' }, ortaBaslik || 'Toplam'),
    svgEl('text', { x: 60, y: 72, 'text-anchor': 'middle', class: 'halka-orta' }, kisaPara(toplam)));
  return el('div', { class: 'halka-kap' }, g, el('ul', { class: 'halka-liste' }, dilimler.map((d, i) => el('li', null,
    el('i', { style: 'background:' + GRAFIK_RENK[i % GRAFIK_RENK.length] }), el('span', { title: d.ad }, d.ad), el('em', null, '%' + Math.round(d.deger * 100 / toplam)), el('b', null, paraK(d.deger))))));
}

function cizgiGrafik(noktalar) {
  if (noktalar.length < 2) return bosDurum('Grafik için yeterli kayıt yok', null, 'grafik');
  const G = 600, Y = 170, ust = 12, alt = 8;
  const d = noktalar.map(n => n.bakiye), mx = Math.max(...d, 0), mn = Math.min(...d, 0), ar = (mx - mn) || 1;
  const x = i => i * G / (noktalar.length - 1), y = v => ust + (mx - v) / ar * (Y - ust - alt);
  const yol = noktalar.map((n, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(n.bakiye).toFixed(1)).join(' ');
  const isaret = svgEl('line', { x1: 0, x2: 0, y1: 0, y2: Y, class: 'cizgi-isaret', visibility: 'hidden' });
  const nokta = svgEl('circle', { r: 4, class: 'cizgi-nokta', visibility: 'hidden' });
  const s = svgEl('svg', { viewBox: '0 0 ' + G + ' ' + Y, preserveAspectRatio: 'none', class: 'cizgi', role: 'img', 'aria-label': 'Kasa ve banka toplamının günlük seyri' },
    mn < 0 ? svgEl('line', { x1: 0, x2: G, y1: y(0), y2: y(0), class: 'cizgi-sifir' }) : null,
    svgEl('path', { d: yol + ' L' + G + ' ' + y(Math.max(mn, 0)).toFixed(1) + ' L0 ' + y(Math.max(mn, 0)).toFixed(1) + ' Z', class: 'cizgi-alan' }),
    svgEl('path', { d: yol, class: 'cizgi-yol', 'vector-effect': 'non-scaling-stroke' }), isaret, nokta);
  const son = noktalar[noktalar.length - 1], ilk = noktalar[0];
  const varsayilan = () => [el('span', null, tarihG(ilk.tarih) + ' → ' + tarihG(son.tarih)), el('span', null, 'en düşük ', el('b', null, paraK(Math.min(...d))), ' · en yüksek ', el('b', null, paraK(Math.max(...d))))];
  const bilgi = el('div', { class: 'cizgi-bilgi' }, varsayilan());
  const goster = e => {
    const k = s.getBoundingClientRect(), px = (e.touches ? e.touches[0].clientX : e.clientX) - k.left;
    const i = Math.max(0, Math.min(noktalar.length - 1, Math.round(px / k.width * (noktalar.length - 1)))), n = noktalar[i];
    isaret.setAttribute('x1', x(i)); isaret.setAttribute('x2', x(i)); isaret.setAttribute('visibility', 'visible');
    nokta.setAttribute('cx', x(i)); nokta.setAttribute('cy', y(n.bakiye)); nokta.setAttribute('visibility', 'visible');
    bilgi.replaceChildren(el('span', null, tarihG(n.tarih)), el('b', { class: n.bakiye < 0 ? 'eksi' : '' }, paraK(n.bakiye) + ' ₺'));
  };
  const gizle = () => { isaret.setAttribute('visibility', 'hidden'); nokta.setAttribute('visibility', 'hidden'); bilgi.replaceChildren(...varsayilan()); };
  s.addEventListener('mousemove', goster); s.addEventListener('touchmove', goster, { passive: true }); s.addEventListener('mouseleave', gizle); s.addEventListener('touchend', gizle);
  return el('div', { class: 'cizgi-kap' }, s, bilgi);
}

function yatayCubuk(liste, bos) {
  if (!liste.length) return bosDurum(bos || 'Bu dönemde kayıt yok', null, 'grafik');
  const enb = Math.max(...liste.map(x => x.deger), 1);
  return el('ul', { class: 'ybar' }, liste.map((x, i) => el('li', null,
    el(x.tik ? 'button' : 'div', { class: 'ybar-satir', type: x.tik ? 'button' : null, onclick: x.tik || null },
      el('span', { class: 'ybar-ad' }, el('b', null, x.ad), x.alt ? el('small', null, x.alt) : null),
      el('span', { class: 'ybar-tutar' }, paraK(x.deger)),
      el('span', { class: 'ybar-iz' }, el('i', { style: 'width:' + Math.max(2, x.deger / enb * 100).toFixed(1) + '%;background:' + GRAFIK_RENK[i % GRAFIK_RENK.length] }))))));
}

function miniCizgi(d, renk) {
  if (!d || d.length < 2) return null;
  const G = 100, Y = 30, mx = Math.max(...d), mn = Math.min(...d), ar = (mx - mn) || 1;
  const nk = d.map((v, i) => [i * G / (d.length - 1), 3 + (mx - v) / ar * (Y - 6)]);
  const yol = nk.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  return svgEl('svg', { viewBox: '0 0 ' + G + ' ' + Y, preserveAspectRatio: 'none', class: 'mini-cizgi', style: '--mc:' + (renk || 'var(--ana)'), 'aria-hidden': 'true' },
    svgEl('path', { d: yol + ' L' + G + ' ' + Y + ' L0 ' + Y + ' Z', class: 'mini-alan' }),
    svgEl('path', { d: yol, class: 'mini-yol', 'vector-effect': 'non-scaling-stroke' }));
}
function payCubugu(oran, renk) {
  const y = Math.max(0, Math.min(1, oran || 0)) * 100;
  return el('span', { class: 'pay-cubuk', 'aria-hidden': 'true', style: '--pc:' + (renk || 'var(--ana)') }, el('i', { style: 'width:' + y.toFixed(1) + '%' }));
}
