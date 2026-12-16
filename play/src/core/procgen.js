// Génération procédurale : un pixel = une graine (32 bits) + une rareté.
// De la graine sortent sa silhouette, sa texture, sa palette et son nom. Il y en a une infinité (4 milliards par rareté),
// et la même graine redonne toujours le même pixel : rien d'autre n'est stocké.
import { formOf, numberForm } from './absolute.js';
import { RARITIES, MAX_TIER } from '../data/rarities.js';
import { LEGENDS, NUMBERS } from '../data/legends.js';
const NUMBER_BY_KEY = new Map(NUMBERS.map((l) => [`${l.tier}|${l.seed}|${l.hue}`, l]));
const LEGEND_BY_KEY = new Map(LEGENDS.map((l) => [`${l.tier}|${l.seed}|${l.hue}`, l]));

export function rngOf(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const hashStr = (str) => { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
export const randomSeed = (rng = Math.random) => Math.floor(rng() * 4294967296) >>> 0;

/** Identifiant texte d'un pixel : « p<rareté>-<graine en base 36>[-h<teinte>] » (sûr pour le serveur). */
export const pixelId = (tier, seed, hue) => `p${tier}-${(seed >>> 0).toString(36)}${hue != null ? `-h${Math.round(hue)}` : ''}`;
export function parseId(id) {
  const m = /^p(\d{1,2})-([0-9a-z]{1,7})(?:-h(\d{1,3}))?$/.exec(String(id || ''));
  if (!m || +m[1] > MAX_TIER) return null;
  return { tier: +m[1], seed: parseInt(m[2], 36) >>> 0, hue: m[3] != null ? +m[3] % 360 : undefined };
}

/** Rareté d'un identifiant déjà validé, sans expression régulière (appelée des milliers de fois sur une grosse collection). */
export const tierOf = (id) => (id.charCodeAt(2) === 45 ? id.charCodeAt(1) - 48 : (id.charCodeAt(1) - 48) * 10 + id.charCodeAt(2) - 48);

// ---------- couleurs ----------
const COLOR_NAMES = [
  [15, 'Écarlate', 'rouge'], [40, 'Orangé', 'orange'], [62, 'Doré', 'jaune'], [92, 'Lime', 'vert'], [150, 'Émeraude', 'vert'],
  [185, 'Turquoise', 'bleu'], [215, 'Azur', 'bleu'], [250, 'Indigo', 'bleu'], [285, 'Violet', 'violet'], [320, 'Magenta', 'rose'], [345, 'Rose', 'rose'], [361, 'Écarlate', 'rouge'],
];
export function colorOf(hue) { const h = ((hue % 360) + 360) % 360; return COLOR_NAMES.find(([max]) => h < max); }
export const GROUPS = ['rouge', 'orange', 'jaune', 'vert', 'bleu', 'violet', 'rose'];
export const hsl = (h, s, l, a = 1) => `hsla(${((h % 360) + 360) % 360},${Math.max(0, Math.min(100, s))}%,${Math.max(0, Math.min(100, l))}%,${a})`;

// ---------- noms ----------
const SYL_A = ['zo', 'kri', 've', 'nyx', 'ae', 'lu', 'qua', 'pi', 'bo', 'ta', 'sy', 'o', 'ri', 'xa', 'mi', 'dra', 'el', 'fu', 'ka', 'no', 'sel', 'tho', 'ul', 'vy', 'ze', 'ga', 'io', 'ma', 'pra', 'shi'];
const SYL_B = ['', '', '', '', 'r', 'l', 'n', 's', 'th', 'v', 'x', 'm', 'k', 'z'];
const SYL_C = ['ak', 'el', 'ion', 'ys', 'ar', 'o', 'ix', 'um', 'a', 'ae', 'is', 'or', 'en', 'yx', 'al', 'ii'];
const TITLES = [[], [], [], [], ['Grand', 'Noble'], ['Ancestral', 'Royal', 'Sombre'], ['Prime', 'Éternel', 'Saint'], ['Ω', '∞', 'Origine'], ['Nuée', 'Aube', 'Zénith'], ['Astre', 'Orbite', 'Étoile'], ['Nébuleuse', 'Galaxie', 'Cosmos'], ['Éon', 'Toujours', 'Sablier'], ['Genèse', 'Magma', 'Avant'], ['Infini', 'Abîme', 'Boucle'], ['ONE', 'THE ONE', 'UN'], ['Paradoxe'], ['Multivers'], ['Néant'], ['Oméga'], ['Au-delà']];
function makeName(rng, tier, hue) {
  const n = rng() < 0.6 ? 2 : 3;
  let w = '';
  for (let i = 0; i < n; i++) w += SYL_A[Math.floor(rng() * SYL_A.length)] + (i < n - 1 ? SYL_B[Math.floor(rng() * SYL_B.length)] : SYL_C[Math.floor(rng() * SYL_C.length)]);
  w = w.slice(0, 11);
  w = w[0].toUpperCase() + w.slice(1);
  const t = TITLES[tier];
  const title = t.length ? t[Math.floor(rng() * t.length)] : '';
  const color = colorOf(hue)[1];
  return tier >= 6 ? `${title} ${w}` : tier >= 4 ? `${title} ${w} ${color}` : `${w} ${color}`;
}

// ---------- silhouette ----------
const GRID = [10, 10, 12, 12, 14, 14, 16, 16, 16, 18, 18, 20, 20, 22, 24, 24, 26, 26, 28, 30, 30];
function makeMask(rng, G, tierRaw) {
  const tier = Math.min(tierRaw, 8);
  const c = (G - 1) / 2, m = new Uint8Array(G * G);
  const R = c * (0.72 + rng() * 0.24);
  const p = [1.2, 2, 2, 3, 5][Math.floor(rng() * 5)]; // losange, rond, rond, carré arrondi, carré
  const H = 1 + Math.floor(rng() * (1.5 + tier * 0.6));
  const harm = Array.from({ length: H }, () => ({ k: 2 + Math.floor(rng() * (3 + tier)), a: rng() * (0.1 + tier * 0.035), ph: rng() * 6.283 }));
  const sy = 0.85 + rng() * 0.3; // étirement vertical
  const symY = rng() < 0.25;
  const jag = 0.08 + tier * 0.03, holes = tier >= 3 ? 0.025 + tier * 0.008 : 0;
  for (let y = 0; y < G; y++) {
    for (let x = 0; x <= Math.floor(c); x++) {
      const yy = symY && y > c ? G - 1 - y : y;
      const dx = Math.abs(x - c), dy = (yy - c) / sy;
      const d = Math.pow(Math.pow(dx, p) + Math.pow(Math.abs(dy), p), 1 / p);
      const ang = Math.atan2(dx, dy);
      let r = R;
      for (const hh of harm) r *= 1 + hh.a * Math.cos(hh.k * ang + hh.ph);
      let inside = d <= r;
      const near = Math.abs(d - r) < 1.2;
      if (near && rng() < jag) inside = !inside;
      if (inside && d < r - 1.5 && rng() < holes) inside = false;
      m[y * G + x] = inside ? 1 : 0;
      m[y * G + (G - 1 - x)] = inside ? 1 : 0;
    }
  }
  // garder la plus grande partie d'un seul tenant
  const seen = new Int16Array(G * G).fill(-1);
  let best = -1, bestN = 0, comp = 0;
  for (let i = 0; i < G * G; i++) {
    if (!m[i] || seen[i] >= 0) continue;
    let n = 0; const st = [i]; seen[i] = comp;
    while (st.length) {
      const j = st.pop(); n++;
      const x = j % G, y = (j - x) / G;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = x + a, Y = y + b, k = Y * G + X;
        if (X >= 0 && Y >= 0 && X < G && Y < G && m[k] && seen[k] < 0) { seen[k] = comp; st.push(k); }
      }
    }
    if (n > bestN) { bestN = n; best = comp; }
    comp++;
  }
  for (let i = 0; i < G * G; i++) m[i] = m[i] && seen[i] === best ? 1 : 0;
  if (bestN < G * G * 0.22) { // trop maigre : on repart d'un rond
    for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) m[y * G + x] = Math.hypot(x - c, y - c) <= c - 0.3 ? 1 : 0;
  }
  // 2 = bord (contour sombre)
  const out = new Uint8Array(G * G);
  const at = (x, y) => (x >= 0 && y >= 0 && x < G && y < G ? m[y * G + x] : 0);
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
    if (!m[y * G + x]) continue;
    out[y * G + x] = at(x - 1, y) && at(x + 1, y) && at(x, y - 1) && at(x, y + 1) ? 1 : 2;
  }
  return out;
}

// ---------- texture ----------
const LAYERS = ['fbm', 'stripes', 'rings', 'checker', 'spiral', 'cells', 'dots', 'gradient', 'waves', 'diamond'];
function valueNoise(seed) {
  const r = (x, y) => { const v = Math.sin(seed * 0.0001 + x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = r(xi, yi), b = r(xi + 1, yi), c = r(xi, yi + 1), d = r(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
function makeLayers(rng, tierRaw) {
  const tier = Math.min(tierRaw, 9);
  const n = 1 + Math.min(3, Math.floor(rng() * (1.5 + tier * 0.45)));
  return Array.from({ length: n }, (_, i) => {
    const kind = i === 0 && tier < 2 ? ['fbm', 'gradient', 'stripes', 'dots'][Math.floor(rng() * 4)] : LAYERS[Math.floor(rng() * LAYERS.length)];
    return {
      kind, w: i === 0 ? 1 : 0.3 + rng() * 0.5,
      f: 0.25 + rng() * (0.5 + tier * 0.06), a: rng() * Math.PI, ox: rng() * 50, oy: rng() * 50,
      sp: tier >= 3 && rng() < 0.4 + tier * 0.07 ? (rng() < 0.5 ? -1 : 1) * (0.4 + rng() * 1.2) : 0,
      noise: valueNoise(Math.floor(rng() * 1e6)), cells: Array.from({ length: 5 }, () => [rng() * 16, rng() * 16]),
    };
  });
}
function layerValue(L, x, y, t, c) {
  const ca = Math.cos(L.a), sa = Math.sin(L.a), dx = x - c, dy = y - c;
  const u = dx * ca - dy * sa, v = dx * sa + dy * ca, tt = t * L.sp;
  switch (L.kind) {
    case 'fbm': return (L.noise(x * L.f + L.ox + tt, y * L.f + L.oy) + 0.5 * L.noise(x * L.f * 2 + L.oy, y * L.f * 2 + L.ox + tt)) / 1.5;
    case 'stripes': return 0.5 + 0.5 * Math.sin(u * L.f * 2.2 + tt * 2);
    case 'rings': return 0.5 + 0.5 * Math.sin(Math.hypot(dx, dy) * L.f * 2.4 - tt * 2);
    case 'checker': return ((Math.floor((u + 50 + tt) * L.f) + Math.floor((v + 50) * L.f)) & 1) ? 0.85 : 0.2;
    case 'spiral': return 0.5 + 0.5 * Math.sin(Math.atan2(dy, dx) * 2 + Math.hypot(dx, dy) * L.f * 1.6 - tt * 2);
    case 'cells': { let m = 99; for (const [px, py] of L.cells) m = Math.min(m, Math.hypot(x - px * (c / 8) - Math.sin(tt + px) , y - py * (c / 8))); return Math.min(1, m / (c * 0.6)); }
    case 'dots': return L.noise(Math.floor(x * 0.9) + L.ox, Math.floor(y * 0.9) + L.oy + Math.floor(tt)) > 0.72 ? 1 : 0.35;
    case 'gradient': return 0.5 + v / (c * 2.4) + 0.08 * Math.sin(tt);
    case 'waves': return 0.5 + 0.5 * Math.sin(u * L.f * 2 + Math.sin(v * L.f * 2 + tt) * 1.5);
    case 'diamond': return ((Math.abs(u) + Math.abs(v)) * L.f + tt) % 2 < 1 ? 0.8 : 0.25;
    default: return 0.5;
  }
}

// ---------- palette ----------
function makePalette(rng, tier, hue) {
  const scheme = rng();
  const hues = scheme < 0.35 ? [hue, hue, hue] : scheme < 0.65 ? [hue - 28, hue, hue + 28] : scheme < 0.85 ? [hue, hue + 180, hue] : [hue, hue + 120, hue + 240];
  const n = 3 + Math.min(3, Math.floor(tier / 2) + Math.floor(rng() * 2));
  const sat = 55 + rng() * 40;
  const pal = [];
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1);
    pal.push([hues[i % hues.length] + (rng() - 0.5) * 16, sat - k * 10 + rng() * 10, 26 + k * 50 + (rng() - 0.5) * 6]);
  }
  if (tier === 4) pal.push([45, 100, 62]);           // éclat doré
  if (tier === 5) pal.push([340, 100, 62]);          // éclat rubis
  if (tier === 6) { for (const p of pal) { p[1] *= 0.55; p[2] = 55 + p[2] * 0.45; } pal.push([48, 100, 85]); } // pâle et lumineux
  // au-delà de Transcendant : palettes signatures, la teinte du pixel ne fait que les nuancer
  const SIG = { 8: [[195, 90, 70], [190, 100, 85], [200, 60, 95]], 9: [[232, 80, 25], [235, 100, 60], [230, 100, 82]], 10: [[285, 90, 30], [300, 100, 62], [320, 100, 80]],
    11: [[220, 12, 55], [0, 0, 92], [45, 100, 72]], 12: [[0, 100, 12], [5, 90, 35], [20, 100, 55], [40, 100, 75]], 13: [[175, 60, 6], [170, 100, 30], [168, 100, 58], [165, 100, 90]], 14: [[0, 0, 4], [0, 0, 98], [hue, 100, 60]],
    15: [[340, 100, 45], [160, 100, 45], [0, 0, 96], [160, 100, 75]], 16: [[230, 100, 55], [310, 100, 65], [25, 100, 60], [55, 100, 70], [195, 100, 65]],
    17: [[0, 0, 2], [270, 80, 12], [265, 100, 60], [270, 100, 85]], 18: [[40, 100, 50], [45, 100, 70], [50, 100, 88], [0, 0, 100]], 19: [[0, 100, 55], [120, 100, 55], [240, 100, 60], [0, 0, 100]] };
  if (SIG[tier]) { const sh = (hue % 40) - 20; return SIG[tier].map(([a, b, c]) => [a + sh * (tier >= 14 ? 0 : 0.4), b, c]).concat(pal.slice(-1)).sort((a, b) => a[2] - b[2]); }
  pal.sort((a, b) => a[2] - b[2]);
  return pal;
}

const cache = new Map();
/** Le pixel complet (silhouette, texture, palette, nom), mis en cache. hue : teinte forcée (héritée d'une fusion). */
export function genes(tier, seed, hue) {
  const key = `${tier}|${seed}|${hue ?? ''}`;
  let g = cache.get(key);
  if (g) return g;
  const rng = rngOf(Math.imul(seed ^ 0x9e3779b9, 2654435761) ^ (tier * 7919));
  const baseHue = hue != null ? hue : rng() * 360;
  if (hue != null) rng();
  let G = GRID[tier], mask = makeMask(rng, G, tier);
  const layers = makeLayers(rng, tier);
  let pal = makePalette(rng, tier, baseHue);
  const legend = LEGEND_BY_KEY.get(key) || null;
  const num = NUMBER_BY_KEY.get(key) || (tier === MAX_TIER ? NUMBERS[seed % NUMBERS.length] : null), form = num ? numberForm(num.key) : formOf(tier, seed, legend); // raretés absolues : silhouette choisie, même fabrication
  if (form) { G = form.G; mask = form.mask; if (form.pal) pal = form.pal; }
  const name = num ? num.name : legend ? legend.name : makeName(rng, tier, baseHue);
  const animated = layers.some((L) => L.sp) || tier >= 7;
  if (tier >= 8 && !layers.some((L) => L.sp)) layers[0].sp = 0.8;
  const c = (G - 1) / 2;
  // valeurs fixes de la texture, calculées une fois
  const base = new Float32Array(G * G);
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) base[y * G + x] = form?.depth ? form.depth[y * G + x] : texAt(layers, x, y, 0, c);
  const main = pal[Math.floor(pal.length * 0.6)];
  const [, colorName, group] = colorOf(baseHue);
  g = { tier, seed, hue: baseHue, rarity: RARITIES[tier].id, G, mask, layers, pal, name, animated, base, c, colorName, group,
    color: hsl(main[0], main[1], main[2]), id: pixelId(tier, seed, hue), legend, num, zone: form?.zone, pal2: form?.pal2 || pal };
  cache.set(key, g);
  if (cache.size > 3000) cache.delete(cache.keys().next().value);
  return g;
}
export function texAt(layers, x, y, t, c) {
  let v = 0, w = 0;
  for (const L of layers) { v += layerValue(L, x, y, t, c) * L.w; w += L.w; }
  return Math.max(0, Math.min(0.999, v / w));
}
export const genesOf = (id) => { const p = parseId(id); return p ? genes(p.tier, p.seed, p.hue) : null; };

export const legendId = (l) => pixelId(l.tier, l.seed, l.hue);
