import { RARITY_BY_ID } from '../data/rarities.js';
import { hsl, texAt, genesOf } from '../core/procgen.js';

// Rendu d'un pixel procédural : silhouette en cases, texture (calculée à chaque image si elle est animée),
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
      const g = ctx.createRadialGradient(0, 0, size * 0.2, 0, 0, size * 0.75);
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
  if (effect === 'glow' || tier >= 3) { ctx.shadowColor = effect === 'glow' ? px.color : rcol; ctx.shadowBlur = size * (0.1 + (effect === 'glow' ? 0.08 * (1 + Math.sin(t * 4)) : 0)); }

  const S = size * 0.66;
  const draw = (ox, oy, s, hueShift = 0) => tile(ctx, ox, oy, s, px, anomaly, anim ? t : 0, hueShift);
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
  ctx.shadowBlur = 0;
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

function tile(ctx, ox, oy, S, px, anomaly, t, hueShift) {
  const { G, mask, pal, layers, base, c } = px;
  const cell = S / G, P = pal.length;
  const live = px.animated && t;
  const hueAnim = px.tier === 7 ? t * 60 : px.tier === 14 || px.tier === 16 ? t * 120 : px.tier === 19 ? t * 240 : 0;
  const flip = px.tier === 15 && Math.floor(t * 0.8) % 3 === 2; // Paradoxe : s'inverse par moments
  const inv = anomaly === 'inverted' || flip;
  const corrupt = anomaly === 'corrupt' ? seeded(px.seed + Math.floor(t * 8)) : null;
  for (let y = 0; y < G; y++) {
    for (let x = 0; x < G; x++) {
      const m = mask[y * G + x];
      if (!m) continue;
      let h, s, l;
      if (m === 2) { const d = pal[0]; h = d[0]; s = d[1]; l = d[2] * 0.45; }
      else {
        const v = live ? texAt(layers, x, y, t, c) : base[y * G + x];
        const p = pal[Math.min(P - 1, Math.floor(v * P))];
        h = p[0]; s = p[1]; l = p[2];
        l += ((G - x - y) / G) * 10; // lumière en haut à gauche
        if (mask[y * G + x - 1] === 2 && x < c && y < c) l += 12; // reflet
      }
      h += hueShift + hueAnim;
      if (anomaly === 'chroma') { h += t * 140; s = Math.max(s, 80); }
      if (inv) { h += 180; l = 100 - l; }
      ctx.fillStyle = corrupt && m === 1 && corrupt() > 0.88 ? (corrupt() > 0.5 ? '#000' : '#ff00b4') : hsl(h, s, l);
      ctx.fillRect(ox + x * cell, oy + y * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }
}

/** Canvas autonome d'un pixel. animate=true : redessiné en continu par la boucle d'animation. */
const live = new Set();
export function pixelCanvas(item, size = 96, { animate = false, bare = false } = {}) {
  const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
  const c = document.createElement('canvas');
  c.width = c.height = Math.round(size * dpr);
  c.style.width = c.style.height = `${size}px`;
  c.className = 'px-canvas';
  const ctx = c.getContext('2d');
  c.paint = (t) => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, c.width, c.height); drawPixel(ctx, c.width / 2, c.height / 2, c.width, item, t, { still: !animate, bare }); };
  c.paint(animate ? performance.now() / 1000 : 0);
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
export function drawPickaxe(ctx, cx, cy, size, idx, t = 0) {
  const P = PICKAXES[Math.max(0, Math.min(PICKAXES.length - 1, idx))], m = pickaxeMask(), c = size / PG;
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  if (P.glow) { ctx.shadowColor = P.glow; ctx.shadowBlur = size * (0.12 + 0.05 * Math.sin(t * 4)); }
  const at = (x, y) => (x >= 0 && y >= 0 && x < PG && y < PG ? m[y * PG + x] : 0);
  // contour
  ctx.fillStyle = '#0b0714';
  for (let y = 0; y < PG; y++) for (let x = 0; x < PG; x++) {
    if (at(x, y)) continue;
    if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) ctx.fillRect(x * c, y * c, Math.ceil(c), Math.ceil(c));
  }
  ctx.shadowBlur = 0;
  for (let y = 0; y < PG; y++) for (let x = 0; x < PG; x++) {
    const v = m[y * PG + x];
    if (!v) continue;
    let col;
    if (v === 1) col = (x + y) % 3 === 0 ? '#5a3618' : '#8a5a2b';
    else if (P.rainbow) col = `hsl(${(t * 90 + (x + y) * 18) % 360},100%,${v === 3 ? 85 : v === 4 ? 50 : 68}%)`;
    else col = v === 3 ? P.col[1] : v === 4 ? P.col[2] : P.col[0];
    ctx.fillStyle = col;
    ctx.fillRect(x * c, y * c, Math.ceil(c), Math.ceil(c));
  }
  if (P.stars) {
    for (let i = 0; i < 4; i++) {
      const k = (t * 0.6 + i / 4) % 1;
      ctx.fillStyle = `rgba(255,255,255,${1 - k})`;
      ctx.fillRect((9 + i * 1.5 + Math.sin(i * 3) * 2) * c, (2 + k * 4 + i) * c, c * 0.8, c * 0.8);
    }
  }
  ctx.restore();
}
const livePicks = new Set();
export function pickaxeCanvas(idx, size = 64, { animate = false } = {}) {
  const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
  const c = document.createElement('canvas');
  c.width = c.height = Math.round(size * dpr);
  c.style.width = c.style.height = `${size}px`;
  c.className = 'pick-canvas';
  const ctx = c.getContext('2d');
  c.paint = (t) => { ctx.clearRect(0, 0, c.width, c.height); drawPickaxe(ctx, c.width / 2, c.height / 2, c.width, idx, t); };
  c.paint(0.5);
  if (animate && (PICKAXES[idx].glow || PICKAXES[idx].rainbow || PICKAXES[idx].stars)) { live.add(c); }
  return c;
}
