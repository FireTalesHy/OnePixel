import { tierOf, RARITY_BY_ID } from '../data/rarities.js';

// Rendu d'un pixel : une tuile de G×G « méga-pixels » ombrée, avec motif (type), effet (animation),
// cadre de rareté, stade d'évolution et anomalies. Pur canvas 2D, appelé à chaque image pour les pixels animés.
const G = 12;

function hexToHsl(hex) {
  const n = parseInt(hex.slice(1), 16);
  let r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  let h = 0, s = 0; const l = (mx + mn) / 2;
  if (mx !== mn) {
    const d = mx - mn;
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  return [h, s * 100, l * 100];
}
const hsl = (h, s, l, a = 1) => `hsla(${((h % 360) + 360) % 360},${Math.max(0, Math.min(100, s))}%,${Math.max(0, Math.min(100, l))}%,${a})`;
const cache = new Map();
const H = (str) => cache.get(str) ?? (cache.set(str, hexToHsl(str)), cache.get(str));
const seeded = (seed) => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
/** La case (x, y) fait-elle partie de la silhouette ? */
function inShape(shape, x, y) {
  if (x < 0 || y < 0 || x >= G || y >= G) return false;
  const c = (G - 1) / 2, dx = x - c, dy = y - c, ax = Math.abs(dx), ay = Math.abs(dy);
  switch (shape) {
    case 'round': return Math.hypot(dx, dy) <= 5.9;
    case 'diamond': return ax + ay <= 6.6;
    case 'hex': return ay <= 5.5 && ax <= 5.6 - Math.max(0, ay - 2.5) * 0.9;
    case 'octo': return ax + ay <= 8.2;
    case 'cross': return ax < 2.6 || ay < 2.6;
    case 'shield': return y <= 5 ? true : ax <= 5.6 - (y - 5) * 0.95;
    case 'drop': return y < 6 ? ax <= (y + 0.5) * 0.62 : Math.hypot(dx, y - 6.5) <= 5.1;
    case 'heart': return Math.hypot(dx + 2.6, dy + 1.8) <= 3.05 || Math.hypot(dx - 2.6, dy + 1.8) <= 3.05 || (dy >= -1.8 && ax <= 5.6 * (1 - (dy + 1.8) / 7.4));
    case 'star': return ax + ay <= 4.6 || (ax < 1.6 && ay <= 6) || (ay < 1.6 && ax <= 6) || (Math.abs(ax - ay) < 1.1 && ax + ay <= 8.4);
    default: return !((x === 0 || x === G - 1) && (y === 0 || y === G - 1));
  }
}
const maskCache = new Map();
function maskOf(shape) {
  if (maskCache.has(shape)) return maskCache.get(shape);
  const m = [];
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
    const inside = inShape(shape, x, y);
    const edge = inside && !(inShape(shape, x - 1, y) && inShape(shape, x + 1, y) && inShape(shape, x, y - 1) && inShape(shape, x, y + 1));
    m.push(inside ? (edge ? 2 : 1) : 0);
  }
  maskCache.set(shape, m);
  return m;
}
const strHash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 11);

/** Décalage de luminosité (−1..1) d'une case selon le motif du type. */
function patternAt(p, x, y, t, rnd) {
  const c = (G - 1) / 2, dx = x - c, dy = y - c, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
  switch (p) {
    case 'glow': return 0.5 - d / 7;
    case 'glitch': return ((y + Math.floor(t * 6)) % 4 === 0 ? 0.35 : 0) - (rnd(x, y) > 0.85 ? 0.4 : 0);
    case 'grid': return x % 4 === 0 || y % 4 === 0 ? -0.35 : 0.1;
    case 'circuit': return rnd(x >> 1, y) > 0.62 && (x % 3 === 1 || y % 3 === 1) ? 0.45 : -0.08;
    case 'iris': return 0.15 * Math.sin((x + y) * 0.7 + t * 2);
    case 'waves': return 0.35 * Math.sin(x * 0.9 + t * 3 + y * 0.2) - 0.05;
    case 'facets': return (x + y) % 6 < 3 ? 0.22 : -0.15;
    case 'diamond': return Math.abs(dx) + Math.abs(dy) < 4 ? 0.4 : Math.abs(dx) + Math.abs(dy) < 6 ? 0.1 : -0.2;
    case 'dots': return rnd(x, y) > 0.8 ? 0.5 : 0;
    case 'frost': return (x === y || x + y === G - 1 || x === 6 || y === 6) && d < 6 ? 0.45 : -0.05;
    case 'bands': return 0.3 * Math.sin(y * 1.1 + t * 1.5);
    case 'swirl': return 0.35 * Math.sin(a * 3 + d * 0.8 - t * 3);
    case 'flame': return (y / G) * 0.6 - 0.35 + (rnd(x, Math.floor(t * 8 + y)) > 0.7 ? 0.25 : 0);
    case 'cracks': return rnd(x, y) > 0.72 && (rnd(x + 1, y) > 0.5 || rnd(x, y + 1) > 0.5) ? 0.55 : -0.25;
    case 'rays': return Math.cos(a * 6 + t) > 0.6 ? 0.35 : -0.1;
    case 'star': return (Math.abs(dx) < 1 || Math.abs(dy) < 1 || Math.abs(Math.abs(dx) - Math.abs(dy)) < 0.6) && d < 5.5 ? 0.5 : -0.1;
    case 'void': return d < 3 ? -0.6 : d < 4.5 ? 0.4 : -0.1;
    case 'rings': return Math.round(d - t) % 2 === 0 ? 0.3 : -0.15;
    case 'rune': return (x === 3 || x === 8 || y === 3 || (y === 8 && x > 3 && x < 8)) && x > 1 && x < 10 && y > 1 && y < 10 ? 0.45 : -0.05;
    case 'eye': return Math.abs(dy) < 3.2 - Math.abs(dx) * 0.4 ? (d < 1.8 ? -0.7 : 0.4) : -0.15;
    case 'scan': return Math.abs(y - ((t * 8) % G)) < 1 ? 0.5 : (y % 2 ? -0.1 : 0.05);
    case 'checker': return ((x >> 1) + (y >> 1)) % 2 ? 0.25 : -0.15;
    case 'zigzag': return Math.abs(((x + Math.floor(t * 4)) % 6) - 3) === y % 4 ? 0.5 : -0.08;
    case 'noise': return (rnd(x + Math.floor(t * 3), y) - 0.5) * 0.7;
    case 'cross': return (Math.abs(dx) < 1.1 || Math.abs(dy) < 1.1) ? 0.45 : ((x + y) % 2 ? -0.05 : -0.15);
    case 'spiral': return 0.4 * Math.sin(a * 2 + d * 1.3 - t * 4);
    case 'bubble': { const k = rnd(x >> 1, y >> 1); return k > 0.75 ? 0.5 * Math.sin(t * 3 + k * 9) + 0.15 : -0.05; }
    case 'shard': return ((x * 2 + y) % 7 < 2 ? 0.45 : (x - y + 20) % 9 < 2 ? -0.35 : 0.05);
    case 'moon': return Math.hypot(dx - 1.8, dy - 1.2) < 3.4 ? -0.45 : (rnd(x, y) > 0.86 ? -0.25 : 0.12);
    default: return 0;
  }
}

/**
 * Dessine un pixel dans un carré de côté `size` centré en (cx, cy).
 * item = { sp, effect, anomaly, stage }, t = temps en secondes (0 pour une image fixe).
 */
export function drawPixel(ctx, cx, cy, size, item, t = 0, opts = {}) {
  const { sp, effect = 'none', anomaly = '', stage = 1 } = item;
  const tier = tierOf(sp.rarity);
  const rcol = RARITY_BY_ID[sp.rarity].color;
  const anim = !opts.still;
  ctx.save();
  ctx.translate(cx, cy);

  if (anomaly === 'ghost') ctx.globalAlpha = 0.35 + 0.55 * Math.abs(Math.sin(t * 2.2));
  if (effect === 'pulse' && anim) { const k = 1 + 0.06 * Math.sin(t * 5); ctx.scale(k, k); }

  // halo de rareté
  if (tier >= 2) {
    const g = ctx.createRadialGradient(0, 0, size * 0.2, 0, 0, size * 0.75);
    g.addColorStop(0, hexA(rcol, 0.25 + 0.05 * tier)); g.addColorStop(1, hexA(rcol, 0));
    ctx.fillStyle = g; ctx.fillRect(-size, -size, size * 2, size * 2);
  }
  if (tier >= 4 || effect === 'aura') { // rayons
    ctx.save(); ctx.rotate(t * 0.4);
    const n = tier >= 6 ? 16 : 10;
    for (let i = 0; i < n; i++) {
      ctx.rotate((Math.PI * 2) / n);
      ctx.fillStyle = hexA(effect === 'aura' && tier < 4 ? sp.color : rcol, 0.12 + (tier >= 6 ? 0.08 : 0));
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(size * 0.08, -size * 0.85); ctx.lineTo(-size * 0.08, -size * 0.85); ctx.fill();
    }
    ctx.restore();
  }
  if (tier >= 7) { // transcendant : ciel étoilé
    const r = seeded(strHash(sp.id));
    for (let i = 0; i < 26; i++) {
      const a = r() * 6.28 + t * 0.15 * (r() > 0.5 ? 1 : -1), dd = size * (0.35 + r() * 0.45);
      ctx.fillStyle = `rgba(200,250,255,${0.4 + 0.6 * Math.abs(Math.sin(t * 3 + i))})`;
      ctx.fillRect(Math.cos(a) * dd, Math.sin(a) * dd, 2, 2);
    }
  }
  if (effect === 'glow' || tier >= 3) { ctx.shadowColor = effect === 'glow' ? sp.color : rcol; ctx.shadowBlur = size * (0.12 + (effect === 'glow' ? 0.08 * (1 + Math.sin(t * 4)) : 0)); }

  const draw = (ox, oy, s, hueShift = 0) => tile(ctx, ox, oy, s, sp, anomaly, stage, t, hueShift);
  const S = size * 0.62;
  if (anomaly === 'echo') for (let k = 3; k >= 1; k--) { ctx.globalAlpha = 0.15 * (4 - k) / 3; draw(-S / 2 - k * size * 0.07 * Math.cos(t * 2), -S / 2 - k * size * 0.05, S); }
  ctx.globalAlpha = anomaly === 'ghost' ? ctx.globalAlpha : 1;
  if (anomaly === 'multi') {
    const s2 = S * 0.48;
    [[-1, -1, 0], [1, -1, 90], [-1, 1, 180], [1, 1, 270]].forEach(([a, b, hs]) => draw(a * s2 * 0.53 - s2 / 2, b * s2 * 0.53 - s2 / 2, s2, hs));
  } else {
    let ox = -S / 2;
    if (effect === 'glitch' && anim && Math.floor(t * 7) % 5 === 0) ox += (Math.random() - 0.5) * size * 0.08;
    draw(ox, -S / 2, S);
    if (anomaly === 'fractal') { draw(-S * 0.22, -S * 0.22, S * 0.44, 120); draw(-S * 0.09, -S * 0.09, S * 0.18, 240); }
  }
  ctx.shadowBlur = 0;

  // cadre animé : mythique et plus
  if (tier >= 5) {
    ctx.lineWidth = Math.max(2, size * 0.025);
    ctx.strokeStyle = tier === 5 ? hsl(t * 120, 90, 65) : tier === 6 ? `rgba(255,236,150,${0.7 + 0.3 * Math.sin(t * 4)})` : hsl(180 + 40 * Math.sin(t * 2), 100, 75);
    const R = S / 2 + size * 0.06;
    ctx.strokeRect(-R, -R, R * 2, R * 2);
  }

  // effets autour
  if (effect === 'particles' && anim) {
    for (let i = 0; i < 10; i++) {
      const k = (t * 0.5 + i / 10) % 1, a = i * 2.4;
      ctx.fillStyle = hexA(sp.color, 1 - k);
      const r = S * 0.55 + k * size * 0.18;
      ctx.fillRect(Math.cos(a) * r, Math.sin(a) * r - k * size * 0.15, size * 0.025, size * 0.025);
    }
  }
  if (effect === 'orbit' || stage >= 4) {
    for (let i = 0; i < 3; i++) {
      const a = t * 2 + (i * Math.PI * 2) / 3, r = S * 0.78;
      ctx.fillStyle = stage >= 4 && effect !== 'orbit' ? '#ffd84a' : sp.color;
      ctx.fillRect(Math.cos(a) * r - size * 0.03, Math.sin(a) * r * 0.55 - size * 0.03, size * 0.06, size * 0.06);
    }
  }
  if (effect === 'scan' && anim) {
    const y = ((t * 0.6) % 1) * S - S / 2;
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-S / 2, y, S, size * 0.025);
  }
  if (stage >= 3) { // couronne aux coins
    ctx.fillStyle = '#ffd84a';
    const R = S / 2 + size * 0.02, q = size * 0.05;
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) ctx.fillRect(a * R - q / 2, b * R - q / 2, q, q);
  }
  if (anomaly === 'corrupt' || anomaly === 'unreadable') { // parasites
    const r = seeded(Math.floor(t * 12) + strHash(sp.id));
    for (let i = 0; i < 14; i++) { ctx.fillStyle = r() > 0.5 ? 'rgba(255,0,180,.7)' : 'rgba(0,255,200,.6)'; ctx.fillRect((r() - 0.5) * S * 1.2, (r() - 0.5) * S * 1.2, size * 0.04 * (1 + r() * 3), size * 0.02); }
  }
  ctx.restore();
}

function tile(ctx, ox, oy, S, sp, anomaly, stage, t, hueShift) {
  let [h, s, l] = H(sp.color);
  h += hueShift;
  if (anomaly === 'chroma') { h += t * 140; s = Math.max(s, 80); }
  const inv = anomaly === 'inverted';
  const c = S / G;
  const seed = strHash(sp.id);
  const rnd = (x, y) => { const v = Math.sin(seed + x * 12.9898 + y * 78.233) * 43758.5453; return v - Math.floor(v); };
  const corrupt = anomaly === 'corrupt' ? seeded(seed + Math.floor(t * 8)) : null;
  const mask = maskOf(sp.shape || 'square');
  for (let y = 0; y < G; y++) {
    for (let x = 0; x < G; x++) {
      const m = mask[y * G + x];
      if (!m) continue; // hors de la silhouette
      const edge = m === 2;
      let L;
      if (edge) L = l * 0.35;
      else {
        const shade = ((G - x - y) / G) * 18; // lumière en haut à gauche
        L = l + shade + patternAt(sp.pattern, x, y, t, rnd) * 30;
        if (mask[y * G + x - 1] === 2 && y > 1 && y < 6 && x < 5) L += 18; // reflet
        if (mask[(y - 1) * G + x] === 2 && x > 1 && x < 6 && y < 5) L += 18;
      }
      let hh = h, ss = s, ll = L;
      if (sp.pattern === 'iris' && !edge) hh += (x + y) * 12 + t * 40;
      if (inv) { hh += 180; ll = 100 - ll; }
      if (corrupt && !edge && corrupt() > 0.88) { ctx.fillStyle = corrupt() > 0.5 ? '#000' : '#ff00b4'; }
      else ctx.fillStyle = hsl(hh, ss, ll);
      ctx.fillRect(ox + x * c, oy + y * c, Math.ceil(c), Math.ceil(c));
    }
  }
  if (stage >= 2) { // gemme centrale
    const m = ox + S / 2, n = oy + S / 2, q = c * 1.6;
    ctx.fillStyle = `rgba(255,255,255,${0.55 + 0.35 * Math.sin(t * 4)})`;
    ctx.fillRect(m - q / 2, n - q / 2, q, q);
  }
}

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** Canvas autonome d'un pixel. animate=true : redessiné en continu par la boucle d'animation. */
const live = new Set();
export function pixelCanvas(item, size = 96, { animate = false } = {}) {
  const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
  const c = document.createElement('canvas');
  c.width = c.height = Math.round(size * dpr);
  c.style.width = c.style.height = `${size}px`;
  c.className = 'px-canvas';
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  c.paint = (t) => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, c.width, c.height); drawPixel(ctx, c.width / 2, c.height / 2, c.width, item, t, { still: !animate }); };
  c.paint(animate ? performance.now() / 1000 : 0.6);
  if (animate) live.add(c);
  return c;
}
let raf = 0;
export function startPixelLoop(reduced = () => false) {
  cancelAnimationFrame(raf);
  const loop = (now) => {
    const t = now / 1000;
    for (const c of live) { if (!c.isConnected) { live.delete(c); continue; } if (!reduced()) c.paint(t); }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
}

/** Mosaïque d'un monde : une case par pixel (14 × 10), allumée quand il est découvert. */
export function drawMosaic(ctx, w, h, world, species, found, t = 0) {
  const cols = 14, rows = Math.ceil(species.length / 14), cw = w / cols, ch = h / rows;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, world.bg[0]); g.addColorStop(1, world.bg[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  species.forEach((sp, i) => {
    const x = (i % cols) * cw, y = Math.floor(i / cols) * ch;
    if (found(sp.id)) {
      const [hh, ss, ll] = H(sp.color);
      ctx.fillStyle = hsl(hh, ss, ll + 6 * Math.sin(t * 2 + i));
      ctx.fillRect(x + 1, y + 1, cw - 2, ch - 2);
      ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(x + 1, y + 1, cw - 2, Math.max(1, ch * 0.15));
    } else {
      ctx.fillStyle = 'rgba(255,255,255,.04)'; ctx.fillRect(x + 1, y + 1, cw - 2, ch - 2);
    }
  });
}
