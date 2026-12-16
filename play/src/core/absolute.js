// Les raretés absolues sont fabriquées comme tous les autres pixels (cases, contour sombre, texture, palette, bords
// accidentés). Seule leur silhouette est choisie : paradoxes brisés, univers, néants, Ω, ω, et la forme de l'au-delà.
// Une silhouette renvoie pour chaque point (u, v de -1 à 1) : 0 vide · 1 texture · 2 texture, autre palette
// · 3 noir absolu · 4 lumière · 5 espace profond.
const { sin, cos, abs, hypot, atan2, floor, max, min, PI, log, pow } = Math;
const TAU = PI * 2;
const hash = (x, y) => { const v = sin(x * 127.1 + y * 311.7) * 43758.5453; return v - floor(v); };

// ---------- PARADOXES : coupés en morceaux qui ont glissé ----------
/** Tranche la forme en trois morceaux décalés ; le dernier morceau échange ses palettes. */
const casse = (f, tilt = 0.45, slip = 0.13, gap = 0.05, swap = 1) => (u, v) => {
  const q = v - u * tilt, k = q < -0.3 ? -1 : q > 0.34 ? 1 : 0;
  if (abs(q + 0.3) < gap || abs(q - 0.34) < gap) return 0;
  const z = f(u - k * slip, v - k * slip * tilt);
  return k > 0 && swap && (z === 1 || z === 2) ? 3 - z : z;
};
const yinYang = (u, v) => {
  if (hypot(u, v) > 0.88) return 0;
  const a = hypot(u, v + 0.42), b = hypot(u, v - 0.42);
  if (a < 0.16) return 2; if (b < 0.16) return 1;
  return a < 0.43 ? 1 : b < 0.43 ? 2 : u < 0 ? 1 : 2;
};
const visage = (u, v) => {
  if (hypot(u, v) > 0.9) return 0;
  if (hypot(abs(u) - 0.36, v + 0.2) < 0.16) return 3;
  if (abs(u) < 0.56 && abs(v - (u < 0 ? 0.55 - u * u : 0.25 + u * u)) < 0.085) return 3;
  return u < 0 ? 1 : 2;
};
const escalier = (u, v) => { // des marches qui tournent en rond
  const r = max(abs(u), abs(v)); if (r > 0.94 || r < 0.34) return 0;
  const n = floor(((atan2(v, u) + PI) / TAU) * 12), f = (((atan2(v, u) + PI) / TAU) * 12) % 1;
  if (r > 0.94 - f * 0.2) return 0;
  return f < 0.16 ? 3 : n % 2 ? 1 : 2;
};
const chat = (u, v) => {
  const au = abs(u), ear = v < -0.15 && v > -0.95 && abs(au - 0.56) < (v + 0.95) * 0.42;
  if (hypot(u / 0.88, (v - 0.14) / 0.74) > 1 && !ear) return 0;
  if (u < 0 && hypot(u + 0.36, v) < 0.17) return abs(u + 0.36) < 0.05 ? 3 : 4;                // vivant : l'œil ouvert
  if (u > 0 && abs(u - 0.36) < 0.2 && abs(abs(u - 0.36) - abs(v)) < 0.075) return 3;            // mort : une croix
  if (hypot(u, (v - 0.34) * 1.5) < 0.1) return 3;
  return u < 0 ? 1 : 2;
};
const spirale = (u, v) => { const r = hypot(u, v); return r > 0.92 ? 0 : sin(atan2(v, u) * 2 + log(r + 0.04) * 5.2) > 0 ? 1 : 2; };
const triangle = (u, v) => { // Penrose
  const y = v - 0.24, d = [0, 1, 2].map((k) => { const a = PI / 2 + (k * TAU) / 3; return u * cos(a) + y * sin(a); }), A = 0.58, w = 0.2, m = max(...d);
  if (m > A || m < A - 2 * w || min(...d) < -0.98) return 0;
  for (let k = 0; k < 3; k++) if (d[k] > A - w && d[(k + 1) % 3] <= A - w) return [1, 2, 4][k];
  const k = d.indexOf(m); return [1, 2, 4][(k + 2) % 3];
};
const miroir = (u, v) => { const e = hypot(u / 0.7, v / 0.95); return e > 1 ? 0 : e > 0.78 ? 4 : hypot(u, v + 0.26 * (u < 0 ? 1 : -1)) < 0.2 ? 3 : u < 0 ? 1 : 2; };
const sablier = (u, v) => { // hier en haut, demain en bas
  const av = abs(v), au = abs(u); if (av > 0.94) return 0;
  if (av > 0.78) return au < 0.74 ? 4 : 0;
  if (au > 0.1 + av * 0.72) return 0;
  return v < 0 ? (v > -0.42 ? 1 : 5) : v > 0.36 || au < 0.07 ? 2 : 5;
};

// ---------- MULTIVERS : une bulle d'espace avec sa galaxie ----------
const galaxie = (x, y, dir = 1, arms = 2) => {
  const r = hypot(x, y); if (r > 1) return 0;
  if (r < 0.2) return 4;
  if (r > 0.86) return 1;
  return cos(arms * (atan2(y, x) * dir - log(r + 0.05) * 2.3)) > 0.25 ? 2 : hash(floor(x * 13), floor(y * 13)) > 0.93 ? 4 : 5;
};
const milleMondes = (u, v) => {
  for (let k = 0; k < 6; k++) { const a = (k * TAU) / 6 + 0.5, d = hypot(u - cos(a) * 0.72, v - sin(a) * 0.72); if (d < 0.25) return k % 2 ? 1 : 2; if (d < 0.31) return 0; }
  return galaxie(u / 0.56, v / 0.56);
};
const mondeMiroir = (u, v) => (abs(v) < 0.06 ? 0 : hypot(u, v) > 0.94 ? 0 : galaxie(u / 0.95, (abs(v) - 0.36) / 0.62, v < 0 ? 1 : -1) || (v < 0 ? 1 : 2));
const parallele = (u, v) => { const a = galaxie((u + 0.36) / 0.6, (v + 0.2) / 0.6), b = galaxie((u - 0.36) / 0.6, (v - 0.2) / 0.6, -1); return a && b ? 4 : a || (b === 1 ? 2 : b === 2 ? 1 : b); };
const reflets = (u, v) => { const r = hypot(u, v), a = atan2(v, u), p = 0.68 + 0.26 * cos(a * 8); return r > p ? 0 : r < 0.16 ? 4 : r > p - 0.2 ? 1 : cos(a * 8 + r * 12) > 0 ? 2 : 5; };
const branche = (u, v) => galaxie((u + 0.2) / 0.72, (v - 0.2) / 0.72) || (hypot(u - 0.62, v + 0.62) < 0.3 ? (hypot(u - 0.62, v + 0.62) < 0.1 ? 4 : 2) : hypot(u - 0.76, v + 0.04) < 0.15 ? 1 : 0);

// ---------- NÉANT ABSOLU : du vide entouré d'un peu de matière ----------
const zero = (u, v) => { const e = hypot(u / 0.72, v / 0.95); return e > 1 ? 0 : e > 0.66 ? 1 : e > 0.56 ? 4 : 3; };
const trouNoir = (u, v) => {
  const r = hypot(u, v), d = hypot(u, (v - u * 0.16) * 5.2);
  if (d < 0.97 && d > 0.3 && v > u * 0.16 - 0.06) return d < 0.6 ? 4 : 1;       // disque de matière, devant
  if (r < 0.46) return 3;
  if (r < 0.56) return 4;                                                        // anneau de lumière
  return r < 0.76 ? 1 : d < 0.97 ? 1 : 0;
};
const silence = (u, v) => { const r = hypot(u, v); return r > 0.92 ? 0 : hypot(u + 0.2, v + 0.2) > 0.86 ? 1 : hypot(u - 0.22, v - 0.16) < 0.08 ? 4 : 3; };

// ---------- OMÉGA ----------
const boite = (u, v, x, y, w, h) => abs(u - x) < w && abs(v - y) < h;
const omegaGrand = (u, v) => { // Ω
  const y = v + 0.14, r = hypot(u, y), au = abs(u);
  return (abs(atan2(u, y)) > 0.5 && abs(r - 0.61) < 0.19) || boite(au, v, 0.58, 0.76, 0.32, 0.15) || boite(au, v, 0.37, 0.55, 0.11, 0.16) ? 1 : 0;
};
const omegaPetit = (u, v) => { // ω
  const au = abs(u), r = hypot(au - 0.43, v - 0.1), low = v > 0.1 && abs(r - 0.34) < 0.17;
  return low || boite(u, v, 0, 0.02, 0.14, 0.24) || (v <= 0.1 && v > -0.62 && abs(au - 0.77 + (0.1 - v) * 0.22) < 0.15) ? 1 : 0;
};

// ---------- AU-DELÀ : variété de Calabi-Yau (z₁⁵ + z₂⁵ = 1), la forme des dimensions cachées, tournée en 4D ----------
let points = null;
export function calabi() {
  if (points) return points;
  const out = [], N = 5, STEP = 14;
  const p25 = (re, im, k) => { const m = pow(hypot(re, im), 2 / N), a = (atan2(im, re) * 2 + TAU * k) / N; return [m * cos(a), m * sin(a)]; };
  for (let k1 = 0; k1 < N; k1++) for (let k2 = 0; k2 < N; k2++) for (let i = 0; i <= STEP; i++) for (let j = 0; j <= STEP; j++) {
    const x = -0.95 + (1.9 * i) / STEP, y = ((PI / 2) * j) / STEP, ch = Math.cosh(x), sh = Math.sinh(x);
    const [a, b] = p25(ch * cos(y), sh * sin(y), k1), [c, d] = p25(ch * sin(y), -sh * cos(y), k2);
    out.push(a, c, b, d, j === 0 ? 4 : [1, 2, 5][(k1 + k2) % 3]);
  }
  return (points = Float32Array.from(out));
}
/** Remplit zone et depth (relief de 0 à 1, G × G) pour l'instant t : la seule silhouette du jeu qui change sans arrêt. */
export function auDela(G, t, zone, depth) {
  const P = calabi(), z = new Float32Array(G * G).fill(-99), K = G * 0.3, c = G / 2;
  const a = 0.8 + t * 0.5, ca = cos(a), sa = sin(a), b = 0.35 + 0.55 * sin(t * 0.37), cb = cos(b), sb = sin(b), e = 0.3 + 0.5 * sin(t * 0.29), ce = cos(e), se = sin(e);
  zone.fill(0);
  for (let n = 0; n < P.length; n += 5) {
    const x = P[n], y = P[n + 1], w = ca * P[n + 2] + sa * P[n + 3]; // projection 4D → 3D
    const X = cb * x + sb * w, W = -sb * x + cb * w, Y = ce * y - se * W, Z = se * y + ce * W;
    const i = floor(c + X * K), j = floor(c + Y * K); if (i < 0 || j < 0 || i >= G || j >= G) continue;
    const q = j * G + i; if (Z > z[q]) { z[q] = Z; zone[q] = P[n + 4]; depth[q] = max(0, min(0.99, 0.5 + Z * 0.42)); }
  }
}

// dans l'ordre des légendes de chaque rareté (data/legends.js)
const FORMS = {
  15: [casse(yinYang), casse(visage, 0.3), casse(escalier, -0.4, 0.06, 0.03, 0), casse(chat, 0.25, 0.1, 0.045, 0), casse(spirale, 0.6), casse(triangle, -0.2, 0.07, 0.035, 0), casse(miroir, 0.5, 0.11), casse(sablier, 0.3, 0.1)],
  16: [milleMondes, mondeMiroir, parallele, reflets, branche],
  17: [zero, trouNoir, silence],
  18: [omegaGrand, omegaPetit],
};
const GRID = { 15: 28, 16: 30, 17: 28, 18: 26, 19: 32 };
// deux familles de couleurs par rareté, du sombre au clair
const DUO = {
  15: [[[165, 90, 18], [162, 100, 34], [158, 95, 52], [150, 100, 78]], [[335, 90, 22], [342, 95, 42], [348, 100, 60], [10, 100, 80]]],
  16: [[[235, 90, 30], [215, 100, 52], [195, 100, 66], [185, 100, 84]], [[290, 85, 34], [315, 100, 56], [20, 100, 62], [48, 100, 76]]],
  17: [[[265, 80, 16], [268, 90, 34], [272, 100, 56], [285, 100, 80]], [[0, 0, 4], [270, 60, 12], [265, 90, 30], [270, 100, 60]]],
  19: [[[0, 100, 40], [45, 100, 56], [120, 90, 50], [190, 100, 64]], [[230, 100, 45], [275, 100, 58], [315, 100, 62], [55, 100, 78]]],
};
/** Silhouette de ce pixel : { G, mask, zone, pal, pal2 } ou null s'il se fabrique au hasard. */
export function formOf(tier, seed, legend) {
  const G = GRID[tier]; if (!G) return null;
  const zone = new Uint8Array(G * G), list = FORMS[tier], depth = list ? null : new Float32Array(G * G);
  if (!list) auDela(G, 0, zone, depth);
  else {
    const f = list[legend ? (legend.n - 1) % list.length : seed % list.length];
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) zone[j * G + i] = f(((i + 0.5) / G) * 2 - 1, ((j + 0.5) / G) * 2 - 1);
    // bords accidentés, comme les autres pixels
    const was = zone.slice(), at = (i, j) => (i >= 0 && j >= 0 && i < G && j < G ? was[j * G + i] : 0), odds = tier === 18 ? 0.05 : 0.1;
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
      const near = [at(i - 1, j), at(i + 1, j), at(i, j - 1), at(i, j + 1)], full = near.filter(Boolean).length;
      if (hash(min(i, G - 1 - i) + seed % 97, j) > odds) continue;
      if (was[j * G + i] ? full === 3 : full === 2 || full === 1) zone[j * G + i] = was[j * G + i] ? 0 : max(...near) === 3 ? 1 : near.find(Boolean);
    }
  }
  return { G, zone, depth, mask: outline(G, zone), pal: DUO[tier]?.[0], pal2: DUO[tier]?.[1] };
}
/** 0 vide · 1 intérieur · 2 contour sombre */
export function outline(G, zone, out = new Uint8Array(G * G)) {
  for (let j = 0, q = 0; j < G; j++) for (let i = 0; i < G; i++, q++) out[q] = !zone[q] ? 0 : i && j && i < G - 1 && j < G - 1 && zone[q - 1] && zone[q + 1] && zone[q - G] && zone[q + G] ? 1 : 2;
  return out;
}

// ---------- LES NOMBRES (niveau ONE) : le symbole, dans la même matière que les autres pixels ----------
const NG = 30, GLYPHS = {'sept': '0.0.1ffffc0.1ffffc0.1ffffc0.1ffffc0.1ffffc0.1c00380.1c00780.1c00700.1800f00.e00.1e00.1e00.3c00.3c00.7800.7800.f000.f000.1e000.1e000.3c000.3c000.38000.78000.70000.f0000.0.0', 'pi': '0.0.0.0.0.ffffffc.ffffffc.1fc0fe0.1fc0fe0.1fc0fe0.1fc0fe0.1fc0fe0.1fc0fe0.1fc0fe0.1fc0fe0.1fc0fe0.1fc0fe0.1fc0fe0.1fc0fe0.1fc0fe0.1fc0fe0.1fc0fe0.1fc0fe0.fff3ffc.fff3ffc.0.0.0.0.0', 'phi': '0.0.0.303f00.f0ffc0.1e1f3e0.3e1f1f0.7e3f1f8.fc3f0f8.fc3f0fc.fc3f0fc.fc3f0fc.fc3f0fc.fc3f0fc.fc3f0fc.7e3f1f8.3e3f1f0.3f3f3f0.1ffffc0.7fff80.3f000.3f000.3f000.3f000.3f000.3f000.3f000.0.0.0', 'expo': '0.0.ffc00.3fff00.7fff80.1fe1fc0.1fc0fe0.3fc0ff0.7f807f0.7f807f8.7f807f8.ff807f8.ff807fc.ffffffc.ffffffc.ffffffc.ff80000.ff80000.ff80000.ff80000.7fc0078.7fc0078.3fc00f0.3fe00f0.1ff01e0.ffffc0.3fff80.ffc00.0.0', 'imag': '0.0.3c000.3e000.7e000.7e000.7e000.3c000.0.0.1fe000.1ff000.7f000.3f000.3f000.3f000.3f000.3f000.3f000.3f000.3f000.3f000.3f000.3f000.3f000.3f000.1ffc00.1ffc00.0.0', 'treize': '0.0.0.0.1e01fe0.3e03ff0.7e030f8.de03078.9e03078.1e00078.1e00078.1e00078.1e000f0.1e003e0.1e007e0.1e000f8.1e00078.1e0007c.1e0003c.1e0003c.1e0203c.1e0207c.1e0307c.1e030f8.ffc3ff0.7fc1fe0.0.0.0.0', 'erreur': '0.0.0.0.0.0.e1e038.1e1f078.1e3f078.1e33078.3e738f8.3e738f8.6e739b8.6e739b8.4e739b8.ce73b38.ce73b38.ff73bfc.ff73bfc.ff333fc.e3f038.e1f038.c1e038.0.0.0.0.0.0.0'};
const NUM_DUO = {
  sept: [[[255, 80, 30], [245, 90, 52], [225, 95, 70], [200, 100, 88]], [[35, 100, 38], [42, 100, 54], [48, 100, 68], [52, 100, 84]]],
  pi: [[[222, 95, 26], [216, 100, 46], [206, 100, 62], [195, 100, 82]], [[38, 100, 42], [44, 100, 56], [48, 100, 70], [52, 100, 86]]],
  phi: [[[24, 100, 26], [34, 100, 44], [44, 100, 58], [50, 100, 80]], [[12, 95, 30], [20, 100, 46], [30, 100, 60], [44, 100, 78]]],
  expo: [[[172, 90, 18], [164, 95, 36], [156, 90, 52], [140, 95, 76]], [[60, 90, 34], [48, 100, 50], [44, 100, 62], [52, 100, 82]]],
  imag: [[[312, 90, 30], [314, 100, 52], [308, 100, 68], [300, 100, 86]], [[205, 95, 30], [196, 100, 48], [188, 100, 62], [180, 100, 84]]],
  treize: [[[350, 90, 18], [352, 95, 36], [356, 95, 50], [8, 100, 68]], [[275, 40, 8], [280, 45, 16], [320, 60, 26], [345, 80, 42]]],
  erreur: [[[256, 90, 28], [258, 100, 52], [262, 100, 68], [270, 100, 86]], [[345, 100, 34], [345, 100, 52], [172, 100, 44], [172, 100, 66]]],
};
/** Où la deuxième palette apparaît, selon le nombre. */
const NUM_ZONE = {
  sept: (u, v) => v < -0.55 || hash(floor(u * 5), floor(v * 5)) > 0.88, pi: (u, v) => v < -0.35, phi: (u, v) => sin(atan2(v, u) * 5 + hypot(u, v) * 7) > 0.2,
  expo: (u, v) => v < 0.05, imag: (u, v) => v > 0.1, treize: (u) => u > -0.2, erreur: (u, v) => floor((v + 1) * 7) % 3 === 1,
};
export function numberForm(key) {
  const G = NG, zone = new Uint8Array(G * G), mask = new Uint8Array(G * G), f = NUM_ZONE[key];
  GLYPHS[key].split('.').forEach((row, j) => { const bits = parseInt(row, 16), slip = key === 'erreur' && floor(j / 4) % 3 === 1 ? 1 : 0; for (let i = 0; i < G; i++) if ((bits >> (G - 1 - i)) & 1) { const q = j * G + min(G - 2, i + slip); zone[q] = f(((i + 0.5) / G) * 2 - 1, ((j + 0.5) / G) * 2 - 1) ? 2 : 1; mask[q] = 1; } });
  const fill = mask.slice(); for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const q = j * G + i; if (fill[q]) continue; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const X = i + a, Y = j + b; if (X >= 0 && Y >= 0 && X < G && Y < G && fill[Y * G + X]) { mask[q] = 2; zone[q] = 1; break; } } }
  return { G, zone, mask, pal: NUM_DUO[key][0], pal2: NUM_DUO[key][1] };
}
