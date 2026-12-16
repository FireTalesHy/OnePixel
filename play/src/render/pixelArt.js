import { RARITY_BY_ID } from '../data/rarities.js';
import { hsl, texAt, genesOf } from '../core/procgen.js';
import { auDela, outline } from '../core/absolute.js';

// Rendu d'un pixel procédural : silhouette en cases, texture (recalculée seulement si elle est animée),
// palette, halo et effets de rareté, anomalies. item = { px: genes, effect, anomaly } (ou { id, … }).
const seeded = (seed) => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; }
const pxOf = (item) => item.px || genesOf(item.id);

export function drawPixel(ctx, cx, cy, size, item, t = 0, opts = {}) {
  const px = pxOf(item);
  if (!px) return;
  const { effect = 'none', anomaly = '' } = item;
  const tier = px.tier, rcol = RARITY_BY_ID[px.rarity].color, main = px.pal[Math.floor(px.pal.length * 0.6)];
  const anim = !opts.still;
  ctx.save();
  ctx.translate(cx, cy);
  if (anomaly === 'ghost') ctx.globalAlpha = 0.35 + 0.55 * Math.abs(Math.sin(t * 2.2));
  if (effect === 'pulse' && anim) { const k = 1 + 0.06 * Math.sin(t * 5); ctx.scale(k, k); }
  if (!opts.bare) {
    if (tier >= 2) {
      const g = ctx.createRadialGradient(0, 0, size * 0.2, 0, 0, size * 0.5);
      g.addColorStop(0, hexA(rcol, 0.22 + 0.05 * tier)); g.addColorStop(1, hexA(rcol, 0));
      ctx.fillStyle = g; ctx.fillRect(-size, -size, size * 2, size * 2);
    }
    if (tier >= 4 || effect === 'aura') {
      ctx.save(); ctx.rotate(t * 0.4);
      const n = tier >= 6 ? 16 : 10;
      for (let i = 0; i < n; i++) {
        ctx.rotate((Math.PI * 2) / n);
        ctx.fillStyle = effect === 'aura' && tier < 4 ? hsl(main[0], main[1], main[2], 0.14) : hexA(rcol, 0.12 + (tier >= 6 ? 0.08 : 0));
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(size * 0.08, -size * 0.85); ctx.lineTo(-size * 0.08, -size * 0.85); ctx.fill();
      }
      ctx.restore();
    }
    if (tier >= 7) {
      const r = seeded(px.seed);
      for (let i = 0; i < 26 + (tier - 7) * 8; i++) {
        const a = r() * 6.28 + t * 0.15 * (r() > 0.5 ? 1 : -1), dd = size * (0.35 + r() * 0.45);
        ctx.fillStyle = `rgba(200,250,255,${0.4 + 0.6 * Math.abs(Math.sin(t * 3 + i))})`;
        ctx.fillRect(Math.cos(a) * dd, Math.sin(a) * dd, 2, 2);
      }
    }
  }
  const S = size * 0.66;
  const lit = effect === 'glow' ? px.color : tier >= 3 ? rcol : '', halo = lit ? glowOf(px, lit) : null;
  const breath = effect === 'glow' ? 1 + 0.07 * (1 + Math.sin(t * 4)) : 1; // l'effet « Lueur » respire
  const draw = (ox, oy, s, hueShift = 0) => {
    if (halo) { const w = (s / GLOW_TILE) * GLOW_SIZE * breath; ctx.drawImage(halo, ox + s / 2 - w / 2, oy + s / 2 - w / 2, w, w); }
    const img = tile(px, anomaly, anim ? t : 0, hueShift, lit), smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0, px.G, px.G, ox, oy, s, s);
    ctx.imageSmoothingEnabled = smooth;
  };
  if (tier >= 16 && anim && !opts.bare) for (let k = 0; k < (tier >= 19 ? 6 : 3); k++) { // Multivers et au-delà : copies en orbite
    const a = t * (0.8 + k * 0.1) + (k * Math.PI * 2) / (tier >= 19 ? 6 : 3), rr = size * 0.42;
    ctx.globalAlpha = 0.28; draw(Math.cos(a) * rr - S * 0.18, Math.sin(a) * rr - S * 0.18, S * 0.36, k * 60);
  }
  ctx.globalAlpha = anomaly === 'ghost' ? ctx.globalAlpha : 1;
  if (anomaly === 'echo') for (let k = 3; k >= 1; k--) { ctx.globalAlpha = 0.15 * (4 - k) / 3; draw(-S / 2 - k * size * 0.07 * Math.cos(t * 2), -S / 2 - k * size * 0.05, S); }
  if (anomaly !== 'ghost') ctx.globalAlpha = 1;
  if (anomaly === 'multi') {
    const s2 = S * 0.5;
    [[-1, -1, 0], [1, -1, 90], [-1, 1, 180], [1, 1, 270]].forEach(([a, b, hs]) => draw(a * s2 * 0.52 - s2 / 2, b * s2 * 0.52 - s2 / 2, s2, hs));
  } else {
    let ox = -S / 2;
    if (effect === 'glitch' && anim && Math.floor(t * 7) % 5 === 0) ox += (Math.random() - 0.5) * size * 0.08;
    draw(ox, -S / 2, S);
    if (anomaly === 'fractal') { draw(-S * 0.22, -S * 0.22, S * 0.44, 120); draw(-S * 0.09, -S * 0.09, S * 0.18, 240); }
  }
  if (tier >= 5 && !opts.bare) {
    ctx.lineWidth = Math.max(2, size * 0.022);
    ctx.strokeStyle = tier === 5 ? hsl(t * 120, 90, 65) : tier === 6 ? `rgba(255,236,150,${0.7 + 0.3 * Math.sin(t * 4)})` : tier === 7 || tier === 14 ? hsl(t * 90, 100, 72) : hexA(rcol, 0.75 + 0.25 * Math.sin(t * 4));
    ctx.setLineDash([size * 0.05, size * 0.035]); ctx.lineDashOffset = -t * size * 0.1;
    ctx.beginPath(); ctx.arc(0, 0, S * 0.66, 0, Math.PI * 2); ctx.stroke();
    if (tier >= 8) { ctx.lineDashOffset = t * size * 0.14; ctx.beginPath(); ctx.arc(0, 0, S * 0.74, 0, Math.PI * 2); ctx.stroke(); }
    if (tier >= 17) { // Néant et au-delà : un anneau noir qui aspire
      ctx.lineWidth = size * 0.012; ctx.strokeStyle = tier === 17 ? '#000' : hsl(t * 200, 100, 70);
      for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(0, 0, S * (0.95 - ((t * 0.4 + k / 3) % 1) * 0.35), 0, Math.PI * 2); ctx.stroke(); }
    }
    if (tier >= 11) { // couronne de points en orbite
      for (let i = 0; i < 8; i++) { const a = t * (tier >= 13 ? -1.2 : 0.8) + (i * Math.PI) / 4; ctx.fillStyle = tier === 14 ? hsl(t * 120 + i * 45, 100, 70) : rcol; ctx.fillRect(Math.cos(a) * S * 0.82 - size * 0.015, Math.sin(a) * S * 0.82 - size * 0.015, size * 0.03, size * 0.03); }
    }
    ctx.setLineDash([]);
  }
  if (effect === 'particles' && anim) {
    for (let i = 0; i < 10; i++) {
      const k = (t * 0.5 + i / 10) % 1, a = i * 2.4, r = S * 0.55 + k * size * 0.18;
      ctx.fillStyle = hsl(main[0], main[1], main[2] + 10, 1 - k);
      ctx.fillRect(Math.cos(a) * r, Math.sin(a) * r - k * size * 0.15, size * 0.025, size * 0.025);
    }
  }
  if (effect === 'orbit') {
    for (let i = 0; i < 3; i++) {
      const a = t * 2 + (i * Math.PI * 2) / 3, r = S * 0.8;
      ctx.fillStyle = px.color;
      ctx.fillRect(Math.cos(a) * r - size * 0.03, Math.sin(a) * r * 0.55 - size * 0.03, size * 0.06, size * 0.06);
    }
  }
  if (effect === 'scan' && anim) { const y = ((t * 0.6) % 1) * S - S / 2; ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-S / 2, y, S, size * 0.025); }
  if (anomaly === 'corrupt' || anomaly === 'unreadable') {
    const r = seeded(Math.floor(t * 12) + px.seed);
    for (let i = 0; i < 14; i++) { ctx.fillStyle = r() > 0.5 ? 'rgba(255,0,180,.7)' : 'rgba(0,255,200,.6)'; ctx.fillRect((r() - 0.5) * S * 1.2, (r() - 0.5) * S * 1.2, size * 0.04 * (1 + r() * 3), size * 0.02); }
  }
  ctx.restore();
}

// Une case = un point d'une toute petite image (G × G), agrandie d'un seul coup à l'écran :
// bien plus léger qu'un rectangle et un flou par case.
const small = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function rgb(h, s, l, out, o) {
  h = ((h % 360) + 360) % 360; s = Math.max(0, Math.min(100, s)) / 100; l = Math.max(0, Math.min(100, l)) / 100;
  const a = s * Math.min(l, 1 - l);
  for (let i = 0; i < 3; i++) {
    const k = ((i === 0 ? 0 : i === 1 ? 8 : 4) + h / 30) % 12;
    out[o + i] = 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  }
  out[o + 3] = 255;
}
const work = new Map(); // une image de travail par taille de grille
// La lueur déteint sur l'intérieur du pixel : part de la couleur du halo dans chaque case
// (chaque case reçoit l'ombre floue de celles qui la suivent). Calculé une seule fois par pixel.
function veilOf(px) {
  if (px.veil) return px.veil;
  const { G, mask } = px, sg = 0.0758 * G, R = Math.ceil(sg * 2.6), v = new Float32Array(G * G);
  const erf = (x) => Math.tanh(1.1284 * x + 0.1 * x * x * x);
  const k = Array.from({ length: R + 1 }, (_, d) => (erf((d + 0.5) / (sg * Math.SQRT2)) - erf((d - 0.5) / (sg * Math.SQRT2))) / 2);
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
    if (!mask[y * G + x]) continue;
    let keep = 1;
    for (let dy = 0; dy <= R && y + dy < G; dy++) for (let dx = dy ? -R : 1; dx <= R; dx++) {
      const X = x + dx;
      if (X >= 0 && X < G && mask[(y + dy) * G + X]) keep *= 1 - k[dy] * k[Math.abs(dx)];
    }
    v[y * G + x] = 1 - keep;
  }
  return (px.veil = v);
}
const inks = new Map();
function inkOf(color) { // couleur CSS → [r, v, b]
  let k = inks.get(color);
  if (!k) { const g = small(1).getContext('2d'); g.fillStyle = color; g.fillRect(0, 0, 1, 1); k = [...g.getImageData(0, 0, 1, 1).data]; if (inks.size > 500) inks.clear(); inks.set(color, k); }
  return k;
}
function tile(px, anomaly, t, hueShift, lit = '') {
  const { G, pal2, layers, c, tier } = px;
  let { mask, zone, base } = px;
  const flip = tier === 15 && Math.floor(t * 0.8) % 3 === 2; // Paradoxe : s'inverse par moments
  const inv = anomaly === 'inverted' || flip;
  // rien ne bouge dans la texture : l'image est calculée une fois et gardée avec le pixel
  const fixed = anomaly !== 'corrupt' && !(t && (px.animated || anomaly === 'chroma' || tier === 7 || tier === 14 || tier === 16 || tier === 19));
  const key = `${hueShift}|${inv ? 1 : 0}|${anomaly === 'chroma' ? 1 : 0}|${lit}`;
  if (fixed) { const got = px.tiles?.get(key); if (got) return got; }
  let w = fixed ? null : work.get(G);
  if (!w) { const cv = small(G), cx = cv.getContext('2d'); w = { cv, cx, im: cx.createImageData(G, G) }; if (!fixed) work.set(G, w); }
  const d = w.im.data;
  if (tier === 19 && t) { // l'au-delà change de forme en continu
    const m = (px.morph ||= { zone: new Uint8Array(G * G), mask: new Uint8Array(G * G), base: new Float32Array(G * G), at: -1 }), k = Math.floor(t * 15);
    if (m.at !== k) { m.at = k; auDela(G, k / 15, m.zone, m.base); outline(G, m.zone, m.mask); }
    ({ zone, mask, base } = m);
  }
  const veil = lit ? veilOf(px) : null, ink = lit ? inkOf(lit) : null;
  const live = px.animated && t && tier !== 19;
  const hueAnim = tier === 7 ? t * 60 : tier === 14 ? (px.num ? 0 : t * 120) : tier === 16 ? t * 20 : tier === 19 ? t * 60 : 0;
  const corrupt = anomaly === 'corrupt' ? seeded(px.seed + Math.floor(t * 8)) : null;
  for (let y = 0, i = 0; y < G; y++) {
    for (let x = 0; x < G; x++, i++) {
      const m = mask[i], o = i * 4;
      if (!m) { d[o + 3] = 0; continue; }
      let h, s, l;
      const z = zone ? zone[i] : 1, pal = z === 2 ? pal2 : px.pal, P = pal.length;
      if (m === 2) { const q = pal[0]; h = q[0]; s = q[1]; l = q[2] * 0.45; }
      else {
        const v = live ? texAt(layers, x, y, t, c) : base[i];
        const p = pal[Math.min(P - 1, Math.floor(v * P))];
        h = p[0]; s = p[1]; l = p[2];
        l += ((G - x - y) / G) * 10; // lumière en haut à gauche
        if (mask[i - 1] === 2 && x < c && y < c) l += 12; // reflet
        if (z === 3) { s = 60; l = 1 + v * 5; }                  // noir absolu
        else if (z === 4) { s = Math.min(s, 85); l = 84 + v * 14; } // lumière
        else if (z === 5) { s = 75; l = 7 + v * 13; }            // espace profond
      }
      h += hueShift + hueAnim;
      if (anomaly === 'chroma') { h += t * 140; s = Math.max(s, 80); }
      if (inv) { h += 180; l = 100 - l; }
      if (corrupt && m === 1 && corrupt() > 0.88) { const k = corrupt() > 0.5; d[o] = k ? 0 : 255; d[o + 1] = 0; d[o + 2] = k ? 0 : 180; d[o + 3] = 255; }
      else rgb(h, s, l, d, o);
      if (veil) { const a = zone && zone[i] !== 1 ? veil[i] * 0.2 : veil[i]; for (let q = 0; q < 3; q++) d[o + q] += (ink[q] - d[o + q]) * a; }
    }
  }
  w.cx.putImageData(w.im, 0, 0);
  if (fixed) (px.tiles ||= new Map()).set(key, w.cv);
  return w.cv;
}
// Halo autour de la silhouette : flou calculé une seule fois par pixel et par couleur, puis simplement recollé.
const GLOW_SIZE = 96, GLOW_TILE = 63;
function glowOf(px, color) {
  const key = `halo|${color}`, got = px.tiles?.get(key);
  if (got) return got;
  const cv = small(GLOW_SIZE), g = cv.getContext('2d'), o = (GLOW_SIZE - GLOW_TILE) / 2;
  g.imageSmoothingEnabled = false;
  g.shadowColor = color; g.shadowBlur = GLOW_SIZE * 0.12;
  const img = tile(px, '', 0, 0);
  for (let k = 0; k < 2; k++) g.drawImage(img, o, o, GLOW_TILE, GLOW_TILE);
  (px.tiles ||= new Map()).set(key, cv);
  return cv;
}

/** Les cases d'un pixel (position de -0,5 à 0,5 et couleur), pour le faire exploser ou se construire case par case. */
export function cellsOf(id, most = 170) {
  const px = genesOf(id), { G } = px, d = tile(px, '', 0, 0).getContext('2d').getImageData(0, 0, G, G).data, all = [];
  for (let i = 0; i < G * G; i++) if (d[i * 4 + 3]) all.push({ x: ((i % G) + 0.5) / G - 0.5, y: (Math.floor(i / G) + 0.5) / G - 0.5, s: 1 / G, c: `rgb(${d[i * 4]},${d[i * 4 + 1]},${d[i * 4 + 2]})` });
  const k = all.length / most;
  return k <= 1 ? all : Array.from({ length: most }, (_, i) => ({ ...all[Math.floor(i * k)], s: Math.sqrt(k) / G }));
}

// ---------- canvas vivants : seuls ceux qui sont à l'écran sont redessinés ----------
const shown = new Set();
let raf = 0, isStill = () => false;
const eye = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((es) => {
  for (const e of es) {
    const c = e.target;
    if (e.isIntersecting) { c.wake?.(); if (c.alive) shown.add(c); }
    else { shown.delete(c); c.sleep?.(); if (c.seen && !c.isConnected) eye.unobserve(c); }
    c.seen ||= e.isIntersecting;
  }
  if (shown.size && !raf) raf = requestAnimationFrame(loop);
}, { rootMargin: '250px' });
function watch(c) { if (eye) eye.observe(c); else if (c.alive) shown.add(c); }
function loop(now) {
  const t = now / 1000;
  for (const c of shown) {
    if (!c.isConnected) { shown.delete(c); continue; }
    if (now - (c.last || 0) < c.gap || isStill(c)) continue;
    c.last = now; c.paint(t);
  }
  raf = shown.size ? requestAnimationFrame(loop) : 0;
}
/** still(canvas) : renvoie true pour les canvas qui ne doivent pas bouger (mode « Réduire les animations »). */
export function startPixelLoop(still = () => false) {
  isStill = still;
  if (!raf) raf = requestAnimationFrame(loop);
}
const gapOf = (size) => (size <= 130 || size > 250 ? 31 : 0); // petites vignettes et grandes révélations : 30 images par seconde suffisent

/**
 * Canvas autonome d'un pixel. animate : redessiné en continu tant qu'il est à l'écran.
 * lazy : dessiné seulement à l'approche de l'écran, et sa mémoire est rendue quand il s'en éloigne (grandes grilles).
 */
export function pixelCanvas(item, size = 96, { animate = false, bare = false, lazy = false } = {}) {
  const dpr = Math.min(2, globalThis.devicePixelRatio || 1), n = Math.round(size * dpr);
  const c = small(0);
  c.style.width = c.style.height = `${size}px`;
  c.className = 'px-canvas';
  const ctx = c.getContext('2d');
  c.alive = animate; c.gap = gapOf(size);
  c.paint = (t) => { if (c.width !== n) c.width = c.height = n; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, n, n); drawPixel(ctx, n / 2, n / 2, n, item, t, { still: !animate, bare }); };
  const first = () => c.paint(animate ? performance.now() / 1000 : 0);
  if (lazy && eye) {
    const card = () => c.closest('.card, .pcard');
    c.wake = () => { if (!c.width) first(); card()?.classList.remove('asleep'); };
    c.sleep = () => { c.width = c.height = 0; card()?.classList.add('asleep'); };
  } else first();
  if (animate || (lazy && eye)) watch(c);
  return c;
}

// ---------- pioches : sprite 16 × 16 dessiné en code, couleurs selon le matériau ----------
import { PICKAXES } from '../data/meta.js';
const PG = 16;
let pickMask = null;
function pickaxeMask() {
  if (pickMask) return pickMask;
  // 1 = manche, 2 = tête (3 = reflet, 4 = ombre), 0 = vide ; le contour est calculé ensuite
  const m = new Uint8Array(PG * PG);
  const hx0 = 2.5, hy0 = 13.5, hx1 = 10.5, hy1 = 5.5;
  for (let y = 0; y < PG; y++) for (let x = 0; x < PG; x++) {
    const px = x + 0.5, py = y + 0.5;
    // manche : segment épais
    const vx = hx1 - hx0, vy = hy1 - hy0, k = Math.max(0, Math.min(1, ((px - hx0) * vx + (py - hy0) * vy) / (vx * vx + vy * vy)));
    const d = Math.hypot(px - (hx0 + vx * k), py - (hy0 + vy * k));
    if (d < 0.95) m[y * PG + x] = 1;
    // tête : arc autour du bas du manche
    const r = Math.hypot(px - 1.5, py - 14.5), a = Math.atan2(-(py - 14.5), px - 1.5);
    if (r > 11.2 && r < 13.6 && a > 0.12 && a < 1.45) m[y * PG + x] = r > 12.9 ? 3 : r < 11.9 ? 4 : 2;
  }
  return (pickMask = m);
}
// Contour puis pioche, en 16 × 16, gardés une fois pour toutes (seules les pioches arc-en-ciel sont recoloriées).
const pickArt = new Map();
function pickImages(idx) {
  if (pickArt.has(idx)) return pickArt.get(idx);
  const P = PICKAXES[idx], m = pickaxeMask(), edge = small(PG), body = small(PG), e = edge.getContext('2d');
  const at = (x, y) => (x >= 0 && y >= 0 && x < PG && y < PG ? m[y * PG + x] : 0);
  e.fillStyle = '#0b0714';
  for (let y = 0; y < PG; y++) for (let x = 0; x < PG; x++) if (!at(x, y) && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) e.fillRect(x, y, 1, 1);
  let halo = null;
  if (P.glow) {
    halo = small(96); const g = halo.getContext('2d');
    g.imageSmoothingEnabled = false; g.shadowColor = P.glow; g.shadowBlur = 64 * 0.15;
    for (let k = 0; k < 3; k++) g.drawImage(edge, 16, 16, 64, 64);
  }
  const a = { P, m, edge, body, halo, done: false };
  pickArt.set(idx, a);
  return a;
}
function pickBody(a, t) {
  if (a.done) return a.body;
  const { P, m } = a, b = a.body.getContext('2d');
  for (let y = 0; y < PG; y++) for (let x = 0; x < PG; x++) {
    const v = m[y * PG + x];
    if (!v) continue;
    if (v === 1) b.fillStyle = (x + y) % 3 === 0 ? '#5a3618' : '#8a5a2b';
    else if (P.rainbow) b.fillStyle = `hsl(${(t * 90 + (x + y) * 18) % 360},100%,${v === 3 ? 85 : v === 4 ? 50 : 68}%)`;
    else b.fillStyle = v === 3 ? P.col[1] : v === 4 ? P.col[2] : P.col[0];
    b.fillRect(x, y, 1, 1);
  }
  a.done = !P.rainbow;
  return a.body;
}
export function drawPickaxe(ctx, cx, cy, size, idx, t = 0) {
  const a = pickImages(Math.max(0, Math.min(PICKAXES.length - 1, idx))), P = a.P, c = size / PG;
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  if (a.halo) { ctx.globalAlpha = 0.8 + 0.2 * Math.sin(t * 4); ctx.drawImage(a.halo, -size * 0.25, -size * 0.25, size * 1.5, size * 1.5); ctx.globalAlpha = 1; }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(a.edge, 0, 0, size, size);
  ctx.drawImage(pickBody(a, t), 0, 0, size, size);
  if (P.stars) {
    for (let i = 0; i < 4; i++) {
      const k = (t * 0.6 + i / 4) % 1;
      ctx.fillStyle = `rgba(255,255,255,${1 - k})`;
      ctx.fillRect((9 + i * 1.5 + Math.sin(i * 3) * 2) * c, (2 + k * 4 + i) * c, c * 0.8, c * 0.8);
    }
  }
  ctx.restore();
}
export function pickaxeCanvas(idx, size = 64, { animate = false } = {}) {
  const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
  const c = small(Math.round(size * dpr));
  c.style.width = c.style.height = `${size}px`;
  c.className = 'pick-canvas';
  const ctx = c.getContext('2d');
  c.paint = (t) => { ctx.clearRect(0, 0, c.width, c.height); drawPickaxe(ctx, c.width / 2, c.height / 2, c.width, idx, t); };
  c.paint(0.5);
  c.gap = 31;
  c.alive = animate && !!(PICKAXES[idx].glow || PICKAXES[idx].rainbow || PICKAXES[idx].stars);
  if (c.alive) watch(c);
  return c;
}
