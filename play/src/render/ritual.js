// Les rituels : grandes mises en scène 3D des raretés au-dessus de Transcendant. Un cercle gravé se trace au sol, des
// piliers et des rubans de lumière montent, une tour d'anneaux se dresse, tout explose, puis une couronne de cristaux se pose.
// Chaque rareté a sa formule de mathématiques ou de physique, et la figure que cette formule dessine vraiment.
import { calabi } from '../core/absolute.js';
import { perf, setLite } from './perf.js';
const { sin, cos, abs, min, max, PI, pow, exp, floor, sqrt, random, hypot } = Math;
const TAU = PI * 2, clamp = (x) => max(0, min(1, x)), ease = (x) => 1 - pow(1 - clamp(x), 3), soft = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const board = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const rnd = (a, b) => a + random() * (b - a);

// ---------- figures : chacune renvoie des tracés [[x, hauteur, z], …] autour du centre (rayon 1 = cercle au sol) ----------
const line = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const OMEGA = 0.5671432904097838;
const FIG = {
  // courbe du papillon : deux ailes
  papillon: () => [line(420, (s) => { const a = s * TAU * 2, r = (exp(cos(a)) - 2 * cos(4 * a) - pow(sin(a / 12), 5)) * 0.3; return [sin(a) * r, 0.62 + cos(a) * r * 0.75, 0.1 * sin(a * 2)]; })],
  // ellipses de Kepler, le foyer au centre
  orbites: () => [0.45, 0.7, 1, 1.3].map((a, k) => line(90, (s) => { const e = 0.25 + k * 0.1, th = s * TAU, r = (a * (1 - e * e)) / (1 + e * cos(th)), w = k * 1.3; return [r * cos(th + w), 0.5 + r * sin(th) * 0.35 * (k % 2 ? 1 : -1), r * sin(th + w)]; })),
  // spirale logarithmique : les bras d'une galaxie
  galaxie: () => [0, 1, 2, 3].map((k) => line(80, (s) => { const r = 0.06 * exp(s * 3.1), a = s * 6.2 + (k * TAU) / 4; return [r * cos(a), 0.12 * (1 - s), r * sin(a)]; })),
  // hélice qui ne finit jamais de tourner autour du temps
  temps: () => [line(260, (s) => { const a = s * TAU * 7, r = 0.95 - s * 0.62; return [r * cos(a), s * 1.7, r * sin(a)]; }), line(60, (s) => [cos(s * TAU) * 0.8, 0, sin(s * TAU) * 0.8])],
  // éruption : gerbes paraboliques
  feu: () => Array.from({ length: 14 }, (_, k) => line(26, (s) => { const a = (k * TAU) / 14, r = s * (0.8 + (k % 3) * 0.22); return [r * cos(a), 3.4 * s * (1 - s) * (0.7 + (k % 4) * 0.16), r * sin(a)]; })),
  // lemniscate de Bernoulli
  infini: () => [0, 0.09, -0.09].map((o) => line(150, (s) => { const a = s * TAU, q = 1 + sin(a) ** 2, r = 1.15 + o; return [(r * cos(a)) / q, 0.62 + (r * sin(a) * cos(a) * 1.15) / q, 0.28 * sin(a) + o]; })),
  // 1/2 + 1/4 + 1/8 + … = 1 : des carrés deux fois plus petits à chaque fois, qui remplissent exactement le carré
  un: () => { const out = []; let x = -0.8, z = -0.8, w = 1.6, h = 1.6; for (let k = 0; k < 11; k++) { const cut = k % 2 === 0; const W = cut ? w / 2 : w, H = cut ? h : h / 2, y = k * 0.13; out.push([[x, y, z], [x + W, y, z], [x + W, y, z + H], [x, y, z + H], [x, y, z]]); if (cut) { x += W; w /= 2; } else { z += H; h /= 2; } } return out; },
  // ruban de Möbius : une seule face, un seul bord
  mobius: () => [-0.24, -0.12, 0, 0.12, 0.24].map((v) => line(130, (s) => { const u = s * TAU * 2, r = 0.95 + v * cos(u / 2); return [r * cos(u), 0.62 + v * sin(u / 2) * 1.5, r * sin(u)]; })),
  // plusieurs mondes : des cercles reliés entre eux
  mondes: () => { const C = [[0, 0], ...Array.from({ length: 6 }, (_, k) => [cos((k * TAU) / 6) * 1.05, sin((k * TAU) / 6) * 1.05])]; return C.flatMap(([a, b], k) => [line(40, (s) => [a + cos(s * TAU) * 0.34, k ? 0.35 + 0.3 * (k % 3) : 0.1, b + sin(s * TAU) * 0.34]), line(10, (s) => [a * s, (k ? 0.35 + 0.3 * (k % 3) : 0.1) * s + 0.5 * sin(s * PI), b * s])]); },
  // chute vers l'horizon : la lumière spirale et ne ressort pas
  chute: () => Array.from({ length: 9 }, (_, k) => line(90, (s) => { const r = 1.5 * pow(1 - s, 0.6) + 0.16, a = (k * TAU) / 9 + 1.5 / r; return [r * cos(a), 0.62 - 0.45 * (1 - s) * ((k % 3) - 1), r * sin(a)]; })),
  // Ω majuscule : on répète x → e^(−x) en partant de 0 ; l'escalier s'enroule et tombe toujours sur Ω = 0,567143…
  omega: () => {
    const Z = 1.75, at = (x, y, h) => [(x - OMEGA) * Z, h, (y - OMEGA) * Z], path = []; let x = 0.001;
    for (let n = 0; n < 15; n++) { const y = exp(-x), h = 0.02 + n * 0.1; path.push(at(x, x, h), at(x, y, h + 0.05), at(y, y, h + 0.1)); x = y; }
    return [path, line(50, (s) => { const u = -0.02 + s * 1.2; return at(u, exp(-u), 0.02); }), [at(-0.05, -0.05, 0.02), at(1.15, 1.15, 0.02)]];
  },
  // ω minuscule : le premier nombre après l'infini. Une barre par nombre, de plus en plus serrées, et ça recommence : ω, ω·2, ω·3…
  ordinaux: () => { const out = []; for (let k = 0; k < 7; k++) for (let n = 0; n < 15; n++) { const q = k + 1 - 1 / (n + 1), a = q * TAU - 1.2, r = 1.12 * pow(0.74, q), h = (0.85 * pow(0.8, k)) / pow(n + 1, 0.62); out.push([[r * cos(a), k * 0.1, r * sin(a)], [r * cos(a), k * 0.1 + h, r * sin(a)]]); } return out; },
  calabi: () => [],
  // versions légères
  eclair: () => Array.from({ length: 5 }, (_, k) => { const a = (k * TAU) / 5; let x = cos(a) * 0.95, z = sin(a) * 0.95; return line(9, (s) => [x * (1 - s) + (s && s < 1 ? rnd(-0.12, 0.12) : 0), s * 0.75 + (s && s < 1 ? rnd(-0.1, 0.1) : 0), z * (1 - s) + (s && s < 1 ? rnd(-0.12, 0.12) : 0)]); }),
  soleil: () => [line(160, (s) => { const a = s * TAU, r = 0.7 + 0.22 * cos(a * 12); return [r * cos(a), 0.04, r * sin(a)]; })],
  rose: () => [line(240, (s) => { const a = s * TAU, r = 1.05 * abs(cos(2.5 * a)); return [r * cos(a), 0.1 + r * 0.45, r * sin(a)]; }), line(160, (s) => { const a = s * TAU + 0.6, r = 0.6 * abs(cos(2.5 * a)); return [r * cos(a), 0.3 + r * 0.7, r * sin(a)]; })],
  aureole: () => [0.95, 0.75, 0.55].map((R, k) => line(60, (s) => [R * cos(s * TAU), 0.3 + k * 0.32, R * sin(s * TAU)])),
  prisme: () => Array.from({ length: 7 }, (_, k) => line(50, (s) => { const a = (k * TAU) / 7 + s * 4.4, r = 1.1 * (1 - s * 0.75); return [r * cos(a), s * 1.5, r * sin(a)]; })),
};
/** Par rareté : formule, explication courte, chiffres gravés sur le cercle, figure, nombre de branches du sceau. */
const THEMES = {
  // avant Céleste : mêmes ingrédients, mais moins, et de plus en plus. seals : étages du sceau, puis quantités de chaque élément
  3: { ring: '◆ ◇ ', fig: 'eclair', n: 5, lite: { seals: 1, beams: 0, ribs: 2, rocks: 0, floors: 0, cracks: 1, motes: 16, power: 0.45 } },
  4: { ring: '★ ✦ ', fig: 'soleil', n: 6, lite: { seals: 2, beams: 4, ribs: 2, rocks: 5, floors: 0, cracks: 0, motes: 22, power: 0.55 } },
  5: { ring: '❖ ✧ ', fig: 'rose', n: 5, lite: { seals: 2, beams: 3, ribs: 4, rocks: 7, floors: 0, cracks: 1, motes: 26, power: 0.62 } },
  6: { ring: '✚ ✦ ', fig: 'aureole', n: 8, lite: { seals: 2, beams: 7, ribs: 3, rocks: 0, floors: 0, cracks: 0, motes: 34, power: 0.72 } },
  7: { ring: '● ○ ◐ ◑ ', fig: 'prisme', n: 7, lite: { seals: 3, beams: 7, ribs: 6, rocks: 12, floors: 4, cracks: 0, motes: 34, power: 0.8 } },
  8: { f: 'r = e^{cos θ} − 2 cos 4θ', sub: 'la courbe du papillon', ring: 'r = e^cosθ − 2cos4θ + sin⁵(θ/12) ✦ ', fig: 'papillon', n: 6 },
  9: { f: 'T² = a³', sub: 'la loi des planètes, de Kepler', ring: 'T² = a³ ★ 0,24 ★ 0,62 ★ 1 ★ 1,88 ★ 11,86 ★ 29,46 ★ ', fig: 'orbites', n: 7 },
  10: { f: 'r = a·e^{bθ}', sub: 'la spirale des galaxies', ring: 'r = a·e^(bθ) ✹ φ = 1,6180339887 ✹ ', fig: 'galaxie', n: 8 },
  11: { f: 'e = lim (1 + 1/n)^{n}', sub: 'ce qui grandit sans jamais s\'arrêter', ring: 'I ✦ II ✦ III ✦ IV ✦ V ✦ VI ✦ VII ✦ VIII ✦ IX ✦ X ✦ XI ✦ XII ✦ ', fig: 'temps', n: 12 },
  12: { f: 'E = mc²', sub: 'la matière est un feu endormi', ring: 'E = mc² ▲ c = 299 792 458 m/s ▲ ', fig: 'feu', n: 3 },
  13: { f: '(x² + y²)² = a²(x² − y²)', sub: 'la lemniscate, le signe infini', ring: '∞ (x²+y²)² = a²(x²−y²) ∞ ℵ₀ < ℵ₁ < ℵ₂ ', fig: 'infini', n: 8 },
  14: { f: '½ + ¼ + ⅛ + … = 1', sub: 'une infinité de morceaux font un', ring: '1 = 0,999999999… ■ ½ + ¼ + ⅛ + 1⁄16 + 1⁄32 ■ ', fig: 'un', n: 4 },
  15: { f: 'R ∈ R  ⇔  R ∉ R', sub: 'le paradoxe de Russell', ring: 'R = { x | x ∉ x } ◆ VRAI ⇔ FAUX ◆ ', fig: 'mobius', n: 5 },
  16: { f: '|Ψ⟩ = Σ cₙ |n⟩', sub: 'tous les mondes à la fois', ring: '|Ψ⟩ = c₀|0⟩ + c₁|1⟩ + c₂|2⟩ + c₃|3⟩ + … ', fig: 'mondes', n: 6 },
  17: { f: 'rₛ = 2GM / c²', sub: 'la limite d\'où rien ne revient', ring: 'rₛ = 2GM/c² ● S = kA/4ℓ² ● ∅ ● ', fig: 'chute', n: 9 },
  19: { f: 'z₁^{5} + z₂^{5} = 1', sub: 'les dimensions cachées de Calabi-Yau', ring: 'z₁⁵ + z₂⁵ = 1 ✧ Rᵢⱼ = 0 ✧ 10 = 4 + 6 ✧ ', fig: 'calabi', n: 5 },
};
const GRAND = { f: 'Ω · e^{Ω} = 1', sub: 'la constante oméga : 0,567143290409…', ring: 'Ω = 0,567143290409783872999968662210355549753815787186512508135131 ', fig: 'omega', n: 7 };
const REBORN = { f: 'n → n + 1', sub: 'rien ne se perd, tout recommence', ring: 'MORT ✦ RENAISSANCE ✦ FIN ✦ COMMENCEMENT ✦ ', fig: 'temps', n: 8 };
const PETIT = { f: '1 + ω = ω  ≠  ω + 1', sub: 'le premier nombre après l\'infini', ring: '0 1 2 3 4 5 … ω ω+1 ω+2 … ω·2 … ω·3 … ω² … ω³ … ω^ω … ε₀ ', fig: 'ordinaux', n: 3 };

// ---------- images préparées une seule fois ----------
function sparkle(color) { // étoile à quatre branches
  const c = board(64), g = c.getContext('2d'); g.translate(32, 32);
  for (const [k, col] of [[30, color], [20, '#fff']]) { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? k * 0.12 : k, a = (i * PI) / 4; g.lineTo(cos(a) * r, sin(a) * r); } g.fill(); }
  return c;
}
function pillar(color) {
  const c = board(32, 128), g = c.getContext('2d'), x = g.createLinearGradient(0, 0, 32, 0), y = g.createLinearGradient(0, 0, 0, 128);
  x.addColorStop(0, 'transparent'); x.addColorStop(0.38, color); x.addColorStop(0.5, '#fff'); x.addColorStop(0.62, color); x.addColorStop(1, 'transparent');
  g.fillStyle = x; g.fillRect(0, 0, 32, 128);
  y.addColorStop(0, 'transparent'); y.addColorStop(0.6, '#000'); y.addColorStop(1, '#000'); g.globalCompositeOperation = 'destination-in'; g.fillStyle = y; g.fillRect(0, 0, 32, 128);
  return c;
}
function glow(color) { const c = board(128), g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#fff'); r.addColorStop(0.25, color); r.addColorStop(1, 'transparent'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return c; }
/** Le sceau gravé au sol : trois étages qui tournent chacun dans leur sens. */
function seals(pal, th) {
  const S = 640, R = S / 2, [c1, c2] = pal;
  const mk = (f) => { const c = board(S), g = c.getContext('2d'); g.translate(R, R); g.lineCap = 'round'; f(g); return c; };
  const circle = (g, r, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); };
  const outer = mk((g) => {
    circle(g, R - 8, 9, '#fff'); circle(g, R - 22, 2, c1); circle(g, R - 62, 3, c1);
    g.font = '700 25px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
    let txt = [...th.ring], need = floor((TAU * (R - 42)) / 15.5); txt = Array.from({ length: need }, (_, i) => txt[i % txt.length]);
    txt.forEach((ch, i) => { const a = (i / need) * TAU; g.save(); g.rotate(a); g.fillText(ch, 0, -(R - 42)); g.restore(); });
  });
  const mid = mk((g) => {
    const r = R - 70, n = th.n; g.strokeStyle = c2; g.lineWidth = 4;
    for (const off of [0, PI / n]) { g.beginPath(); const jump = n > 4 ? 2 : 1; for (let k = 0; k < n; k++) { const a = off + (k * TAU) / n, b = a + (jump * TAU) / n; g.moveTo(cos(a) * r, sin(a) * r); g.lineTo(cos(b) * r, sin(b) * r); } g.stroke(); }
    g.fillStyle = c1; for (let k = 0; k < 36; k++) { const a = (k * TAU) / 36; g.beginPath(); g.moveTo(cos(a) * r, sin(a) * r); g.lineTo(cos(a + 0.055) * (r - 24), sin(a + 0.055) * (r - 24)); g.lineTo(cos(a - 0.055) * (r - 24), sin(a - 0.055) * (r - 24)); g.fill(); }
    circle(g, r, 3, '#fff'); circle(g, r - 28, 2, c1);
    for (let k = 0; k < n; k++) { const a = (k * TAU) / n; g.save(); g.translate(cos(a) * r * 0.84, sin(a) * r * 0.84); circle(g, 20, 3, '#fff'); circle(g, 11, 2, c2); g.restore(); }
  });
  const inner = mk((g) => {
    const n = th.n * 2; g.strokeStyle = c1; g.lineWidth = 3;
    for (let k = 0; k < n; k++) { const a = (k * TAU) / n; g.save(); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(46, -60, 34, -120, 0, -158); g.bezierCurveTo(-34, -120, -46, -60, 0, 0); g.stroke(); g.restore(); }
    circle(g, 164, 4, '#fff'); circle(g, 64, 3, c2); circle(g, 22, 5, '#fff');
  });
  return [outer, mid, inner];
}
/** Fond : poussière d'étoiles et une bande de nébuleuse. */
function heavens(pal, dark) {
  const c = board(512), g = c.getContext('2d'); g.fillStyle = dark ? '#010003' : '#05040c'; g.fillRect(0, 0, 512, 512);
  g.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 46; k++) { const u = rnd(-40, 552), x = u, y = 256 + (u - 256) * 0.5 + rnd(-46, 46), r = rnd(30, 95), f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, pal[k % pal.length]); f.addColorStop(1, 'transparent'); g.globalAlpha = dark ? 0.04 : 0.075; g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let k = 0; k < 520; k++) { const band = random() < 0.6, x = rnd(0, 512), y = band ? 256 + (x - 256) * 0.5 + rnd(-60, 60) : rnd(0, 512), z = random() < 0.06 ? 2 : 1; g.globalAlpha = rnd(0.2, 0.95); g.fillStyle = random() < 0.3 ? pal[k % pal.length] : '#fff'; g.fillRect(x, y, z, z); }
  return c;
}
/** Fissures de lumière qui courent au sol depuis le centre. */
function cracks() {
  const out = [];
  const grow = (x, z, a, len, d) => { const p = [[x, 0, z]]; for (let i = 0; i < len; i++) { a += rnd(-0.55, 0.55); x += cos(a) * 0.09; z += sin(a) * 0.09; p.push([x, 0, z]); if (d < 2 && random() < 0.28) grow(x, z, a + rnd(0.4, 0.9) * (random() < 0.5 ? 1 : -1), len - i - 1, d + 1); } out.push({ p, d }); };
  for (let k = 0; k < 8; k++) grow(0, 0, (k * TAU) / 8 + rnd(-0.2, 0.2), 11, 0);
  return out;
}

export class Ritual {
  /** charge : durée de la montée en secondes. focus : hauteur du pixel à l'écran (0 à 1). */
  constructor(canvas, { tier, colors, petit = false, charge = 3, focus = 0.42, rebirth = false }) {
    const pal = colors.filter((c) => !/^#(0|1)/.test(c)); while (pal.length < 3) pal.push(pal[0] || '#fff');
    Object.assign(this, { cv: canvas, ctx: canvas.getContext('2d'), tier, pal, charge, focus, t: 0, boom: -1, raf: 0, scale: perf.lite ? 0.62 : 1, cost: 0, lod: perf.lite ? 0 : 1, gap: 0 });
    this.reborn = rebirth;
    this.th = rebirth ? REBORN : tier === 18 ? (petit ? PETIT : GRAND) : THEMES[tier];
    this.dark = tier === 17; const L = (this.lite = this.th.lite || null);
    this.seal = seals(pal, this.th); this.sky = heavens(pal, this.dark); this.sky.className = 'ritual-sky'; canvas.before(this.sky); // le ciel est une image à part : il ne se redessine jamais
     this.fig = FIG[this.th.fig]();
    this.beam = pal.slice(0, 3).map(pillar); this.star = pal.slice(0, 3).map(sparkle); this.halo = glow(pal[0]);
    this.crack = cracks(); this.b1 = board(1); this.b2 = board(1);
    const big = L ? 5 + (tier > 5 ? 2 : 0) : 7 + (tier - 8) * 0.5;
    this.crown = Array.from({ length: floor(big) }, (_, k) => ({ a: (k * TAU) / floor(big), s: k % 2 ? 0.72 : 1, c: pal[k % pal.length] }));
    this.rocks = Array.from({ length: L ? L.rocks : 26 }, (_, k) => ({ a: k * 2.4, r: rnd(0.75, 1.15), s: rnd(0.1, 0.3), d: rnd(0, 0.5), c: pal[k % pal.length] }));
    this.motes = Array.from({ length: L ? L.motes : 46 }, () => ({ a: rnd(0, TAU), r: rnd(0.15, 1.3), h: random(), v: rnd(0.12, 0.4), s: rnd(0.4, 1.2), k: floor(rnd(0, 3)) }));
    this.shards = [];
    this.ribs = Array.from({ length: L ? L.ribs : min(9, 4 + floor((tier - 8) / 2)) }, (_, k) => ({ ph: rnd(0, TAU), v: rnd(1.5, 2.8) * (k % 4 === 3 ? -1 : 1), r: rnd(0.45, 1.05), h: rnd(0.1, 1.5), w: rnd(0.5, 1), tl: rnd(-0.35, 0.35), c: pal[k % pal.length] }));
    this.seen = 0;
    const loop = (now) => {
      this.raf = canvas.isConnected ? requestAnimationFrame(loop) : 0;
      const raw = (now - this.last) / 1000; if (raw < this.gap) return;
      this.last = now; this.tune(raw); this.frame(min(0.06, raw));
    };
    this.last = performance.now(); this.raf = requestAnimationFrame(loop);
  }
  /** S'adapte en une fraction de seconde : moins de points dessinés, puis moins de détails, puis 30 images par seconde fixes. */
  tune(raw) {
    this.cost = this.cost ? this.cost * 0.85 + raw * 0.15 : raw; if (++this.seen < 8) return;
    if (this.cost > 1 / 13 && !perf.lite) setLite(true, 'auto'); // bien trop lent : la prochaine fois, ce sera la vidéo
    if (this.cost > 1 / 40 && (this.scale > 0.5 || this.lod || !this.gap)) {
      if (this.scale > 0.8) this.scale = 0.75; else if (!this.gap) this.gap = 1 / 34; else if (this.lod) this.lod = 0; else if (this.cost > 1 / 26) this.scale = 0.5; this.seen = 0; this.cost = 0;
    }
  }
  stop() { this.sky.remove(); cancelAnimationFrame(this.raf); this.raf = 0; }
  /** Le pixel arrive : explosion blanche, la tour se dresse, la couronne se pose. */
  burst() {
    if (this.boom >= 0) return;
    this.t = max(this.t, this.charge); this.boom = 0;
    for (let k = 0; k < (this.lite ? 10 + this.tier * 3 : 44); k++) { const a = rnd(0, TAU), v = rnd(0.8, 2.6); this.shards.push({ x: 0, y: 0.7, z: 0, vx: cos(a) * v, vy: rnd(-0.4, 2.2), vz: sin(a) * v, s: rnd(0.05, 0.17), c: this.pal[k % this.pal.length], r: rnd(0, TAU) }); }
  }
  size() {
    const w = this.cv.clientWidth || 1, h = this.cv.clientHeight || 1, q = this.scale * min(1.25, devicePixelRatio || 1, sqrt(380000 / (w * h))); // jamais plus de 380 000 points, quel que soit l'écran
    const W = max(1, floor(w * q)), H = max(1, floor(h * q));
    if (this.cv.width !== W || this.cv.height !== H || this.b1.width !== max(1, W >> 2)) { this.cv.width = W; this.cv.height = H; this.b1.width = W >> 2; this.b1.height = H >> 2; this.b2.width = W >> 4; this.b2.height = H >> 4; }
    this.W = W; this.H = H;
  }
  /** Point 3D → écran. La caméra tourne autour du centre et descend pendant la montée. */
  at(x, y, z) { const X = x * this.cy - z * this.sy, Z = x * this.sy + z * this.cy; this.dz = Z; return [this.ox + X * this.K, this.oy + Z * this.K * this.sp - y * this.K * this.cp]; }
  path(p, from = 0, to = 1) { // trace une partie d'un tracé 3D
    const { ctx } = this, n = p.length - 1, a = from * n, b = to * n; if (b <= a) return;
    for (let i = floor(a); i <= Math.ceil(b) && i <= n; i++) { let q = p[i]; if (i > b) { const k = b - (i - 1), o = p[i - 1]; q = [o[0] + (q[0] - o[0]) * k, o[1] + (q[1] - o[1]) * k, o[2] + (q[2] - o[2]) * k]; } const [X, Y] = this.at(...q); if (i === floor(a)) ctx.moveTo(X, Y); else ctx.lineTo(X, Y); }
  }
  /** Trait lumineux : large et coloré, puis fin et blanc. */
  neon(color, w, alpha, draw) {
    const { ctx } = this; ctx.beginPath(); draw(); ctx.strokeStyle = color; ctx.lineWidth = w * 3.2; ctx.globalAlpha = alpha * 0.4; ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = w; ctx.globalAlpha = alpha; ctx.stroke();
  }
  crystal(x, y, z, s, color, tilt = 0, alpha = 1) {
    const { ctx } = this, [X, Y] = this.at(x, y, z), h = s * this.K, w = h * 0.3;
    ctx.save(); ctx.translate(X, Y); ctx.rotate(tilt); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = alpha;
    const face = (pts, c, a) => { ctx.fillStyle = c; ctx.globalAlpha = alpha * a; ctx.beginPath(); pts.forEach(([a1, b1], i) => (i ? ctx.lineTo(a1, b1) : ctx.moveTo(a1, b1))); ctx.fill(); };
    const lo = [[-w, -h * 0.1], [0, h * 0.5], [w, -h * 0.1], [0, -h]];
    face(lo, '#0a0618', 1); face([[-w, -h * 0.1], [0, h * 0.5], [-w * 0.15, -h * 0.02], [0, -h]], color, 0.95); face([[w, -h * 0.1], [0, h * 0.5], [-w * 0.15, -h * 0.02], [0, -h]], color, 0.5); face([[-w, -h * 0.1], [-w * 0.15, -h * 0.02], [0, -h]], '#fff', 0.55);
    ctx.strokeStyle = '#fff'; ctx.globalAlpha = alpha * 0.9; ctx.lineWidth = max(1, this.K * 0.006); ctx.beginPath(); lo.forEach(([a1, b1], i) => (i ? ctx.lineTo(a1, b1) : ctx.moveTo(a1, b1))); ctx.closePath(); ctx.stroke();
    ctx.restore();
  }
  hoop(y, r, w, color, alpha) { const { ctx } = this, [X, Y] = this.at(0, y, 0); this.neon(color, w, alpha, () => ctx.ellipse(X, Y, r * this.K, r * this.K * this.sp, 0, 0, TAU)); }

  frame(dt) {
    this.size(); this.t += dt; if (this.boom >= 0) this.boom += dt;
    const { ctx, W, H, t, pal } = this, p = clamp(t / this.charge), b = this.boom, after = b >= 0 ? b : 0, on = b >= 0, hit = (on ? exp(-after * 3.2) : 0) * (this.lite?.power || 1), lite = this.lite, lod = this.lod;
    const pitch = 1.35 - 0.98 * soft(p * 1.15) + (on ? 0.05 * sin(after * 0.6) : 0), yaw = t * 0.42 + p * p * 1.4 + (on ? (1 - exp(-after * 1.5)) * 1.6 : 0);
    this.sp = sin(pitch); this.cp = cos(pitch); this.cy = cos(yaw); this.sy = sin(yaw);
    const shake = (p > 0.75 && !on ? (p - 0.75) * 0.03 : 0) + hit * 0.035;
    this.K = min(W * 0.43, H * 0.25) * (0.82 + 0.18 * soft(p) - (on ? 0 : 0.1 * pow(p, 6)) + hit * 0.22);
    this.ox = W / 2 + rnd(-1, 1) * shake * W; this.oy = H * (this.focus + 0.2 * soft(p)) + rnd(-1, 1) * shake * W;
    const K = this.K, u = K / 170; // épaisseur de trait de base
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = ctx.lineJoin = 'round';

    // 1. le sceau se trace au sol, étage par étage
    this.seal.forEach((im, i) => {
      if (lite && i >= lite.seals) return;
      const k = soft((p - [0, 0.14, 0.26][i]) / 0.34); if (!k) return;
      ctx.save(); ctx.translate(this.ox, this.oy); ctx.scale(1, this.sp); ctx.rotate(yaw * [1, -1.3, 1.9][i] * 0.6 + i);
      if (k < 1) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, K * 1.4, 0, k * TAU); ctx.closePath(); ctx.clip(); }
      const z = K * 1.12 * (1 + (1 - k) * 0.25); ctx.globalAlpha = 0.5 + 0.2 * sin(t * 3 + i) + hit * 0.4; ctx.drawImage(im, -z, -z, z * 2, z * 2); ctx.restore();
    });
    // 2. fissures
    const ck = on ? 1 : soft((p - 0.55) / 0.45);
    if (ck > 0 && (!lite || lite.cracks)) for (const d of [0, 1, 2]) this.neon(pal[d % pal.length], (2.6 - d * 0.8) * u, on ? 0.35 + 0.65 * hit : 0.8, () => { for (const c of this.crack) if (c.d === d) this.path(c.p, 0, ck); });
    // 3. piliers de lumière
    const beams = lite ? lite.beams : 9; for (let k = 0; k < beams; k++) {
      const g = soft((p - 0.3 - (k / beams) * 0.35) / 0.15) * (on ? 0.55 + 0.45 * hit : 1); if (!g) continue;
      const a = (k / beams) * TAU + t * 0.25, r = 1.18 - 0.5 * (on ? 1 : pow(p, 3)), [X, Y] = this.at(cos(a) * r, 0, sin(a) * r), w = (k % 3 ? 7 : 15) * u * (0.8 + 0.2 * sin(t * 9 + k)), h = K * (k % 3 ? 1.5 : 3.4) * ease(g);
      ctx.globalAlpha = g * 0.75; ctx.drawImage(this.beam[k % 3], X - w, Y - h, w * 2, h);
    }
    // 4. la figure de la formule
    const fk = on ? 1 : soft((p - 0.36) / 0.6);
    if (this.th.fig === 'calabi') this.manifold(fk, t, u);
    else if (fk > 0) {
      const many = this.fig.length; ctx.beginPath();
      const chunk = (c, w, al, pick) => this.neon(c, w * u, al, () => this.fig.forEach((f, i) => { if (pick(i)) this.path(f, 0, many > 20 ? (i / many < fk ? 1 : 0) : fk); }));
      const al = on ? 0.62 + 0.3 * hit : 0.9;
      chunk(pal[1], 3, al, (i) => i === 0 || (many > 20 && i % 2 === 0)); if (many > 1) chunk(pal[2 % pal.length], 1.5, al * 0.8, (i) => i > 0 && (many <= 20 || i % 2));
      if (many <= 20) for (let i = 0; i < min(5, many); i++) { const f = this.fig[i], s = (t * 0.35 + i * 0.27) % 1; if (s > fk) continue; const q = f[floor(s * (f.length - 1))], [X, Y] = this.at(...q), z = 22 * u; ctx.globalAlpha = 1; ctx.drawImage(this.star[i % 3], X - z, Y - z, z * 2, z * 2); } // une étincelle suit le tracé
    }
    // 5. rubans de lumière qui s'enroulent en montant
    const rk = soft((p - 0.4) / 0.25);
    if (rk > 0) for (const r of this.ribs) {
      const N = lod ? 18 : 10, len = 1.9, up = (t * 0.28 + r.ph) % 1, fade = sin(up * PI) * rk; let X0, Y0;
      for (let pass = 0; pass < 2; pass++) for (let i = 0; i <= N; i++) {
        const s = i / N, a = r.ph + t * r.v - s * len * Math.sign(r.v), R = r.r * (1.15 - 0.5 * up) * (this.dark ? 1.3 - up : 1), [X, Y] = this.at(cos(a) * R, 0.1 + up * 1.7 + r.tl * sin(a) - s * 0.16, sin(a) * R);
        if (i) { ctx.beginPath(); ctx.moveTo(X0, Y0); ctx.lineTo(X, Y); ctx.strokeStyle = pass ? '#fff' : r.c; ctx.lineWidth = (pass ? 7 : 17) * u * r.w * (1 - s); ctx.globalAlpha = fade * (pass ? 0.95 : 0.35) * (1 - s * 0.6) * (this.dz > 0 ? 1 : 0.5); ctx.stroke(); }
        X0 = X; Y0 = Y;
      }
    }
    // 6. la tour d'anneaux
    const floors = (lite ? lite.floors : 9) * (lod ? 1 : 0.6); for (let k = 0; k < floors; k++) {
      const g = on ? ease((after - k * 0.06) / 0.3) : soft((p - 0.7 - k * 0.02) / 0.2) * 0.35; if (!g) continue;
      this.hoop(0.12 + k * 0.17, (0.4 + 0.07 * sin(t * 2.4 + k * 1.1) + (k % 2) * 0.05) * g, 1.8 * u, pal[k % pal.length], (on ? 0.34 + 0.6 * hit : 0.5) * g);
    }
    // 7. cristaux du sol
    for (const c of lod ? this.rocks : this.rocks.slice(0, this.rocks.length >> 1)) { const g = ease((p - 0.5 - c.d * 0.5) / 0.2); if (g > 0) { const a = c.a + t * 0.12, bob = 0.05 * sin(t * 2 + c.a); this.crystal(cos(a) * c.r, c.s * 0.4 * g + bob + (on ? 0 : pow(p, 5) * c.r * 0.5), sin(a) * c.r, c.s * g, c.c, 0.18 * sin(t + c.a), 0.95); } }
    // 8. étincelles
    for (const m of lod ? this.motes : this.motes.slice(0, this.motes.length >> 1)) { m.h += m.v * dt * (this.dark ? -1 : 1) * (1 + p * 2); if (m.h > 1) m.h -= 1; if (m.h < 0) m.h += 1; const a = m.a + t * 0.5, [X, Y] = this.at(cos(a) * m.r, m.h * 2.2, sin(a) * m.r), z = 15 * u * m.s * sin(m.h * PI) * (0.6 + 0.4 * sin(t * 7 + m.a * 5)); if (z > 0.5) { ctx.globalAlpha = p; ctx.drawImage(this.star[m.k], X - z, Y - z, z * 2, z * 2); } }
    // 9. cœur de lumière : il gonfle, puis explose en colonne
    const [cx, cy] = this.at(0, 0.62, 0), core = on ? 0.6 + hit * 2.4 : pow(p, 2.4) * 1.15;
    ctx.globalAlpha = on ? 0.16 + 0.84 * hit : min(1, p * 1.1); const z = K * core; ctx.drawImage(this.halo, cx - z, cy - z * 1.15, z * 2, z * 2.3);
    if (on && after < 1.4) { const w = K * 0.95 * hit + 2, h = H * 1.2; ctx.globalAlpha = min(1, hit * 1.3); ctx.drawImage(this.beam[0], cx - w, this.oy - h, w * 2, h); for (let k = 0; k < 3; k++) this.hoop(0.05, 0.3 + ease(after * (1.1 - k * 0.22)) * (2.6 - k * 0.5), (9 - k * 2) * u * hit + 0.5, pal[k], hit); }
    // 10. le final, propre à chaque rareté
    if (on && after > 0.25) this.finale(ease((after - 0.25) / 0.6), t, u, after);
    // 11. éclats projetés
    for (const s of this.shards) { s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.vy -= 1.5 * dt; const al = clamp(1.6 - after * 0.9); if (al > 0 && s.y > -0.6) this.crystal(s.x, s.y, s.z, s.s, s.c, s.r + after * 5, al); }
    // 12. les chiffres tournent autour de la tour
    const nk = soft((p - 0.45) / 0.3); if (nk > 0 && !lite && lod) {
      const tx = [...this.th.ring], n = 34; ctx.font = `700 ${floor(15 * u)}px Georgia, serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
      for (let k = 0; k < n; k++) { const a = -(k / n) * TAU * 1.0 + t * 0.5, [X, Y] = this.at(cos(a) * 1.02, 0.35 + (k / n) * 0.85, sin(a) * 1.02); ctx.globalAlpha = nk * (this.dz > 0 ? 0.95 : 0.25) * (on ? 0.8 : 1); ctx.fillText(tx[k % tx.length], X, Y); }
    }
    if (this.dark) { // le néant : un trou dans la lumière
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.fillStyle = '#000'; const r = K * (0.12 + 0.34 * soft(p)) * (1 + hit * 0.8); ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; this.neon(pal[0], 3 * u, 1, () => ctx.arc(cx, cy, r, 0, TAU));
    }
    // halo général : l'image réduite puis ré-agrandie par-dessus elle-même (un flou presque gratuit)
    const g1 = this.b1.getContext('2d'), g2 = this.b2.getContext('2d');
    g1.globalCompositeOperation = g2.globalCompositeOperation = 'copy'; g1.drawImage(this.cv, 0, 0, this.b1.width, this.b1.height); g2.drawImage(this.b1, 0, 0, this.b2.width, this.b2.height);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.4; ctx.drawImage(this.b1, 0, 0, W, H); ctx.globalAlpha = 0.5; ctx.drawImage(this.b2, 0, 0, W, H);
    // la formule s'écrit
    const sk = soft((p - 0.5) / 0.4); if (sk > 0 && !lite) {
      const chars = [...this.th.f.replace(/\^\{([^}]*)\}/g, (_, e) => [...e].map((c) => `\u0001${c}`).join(''))], sign = []; // ^{…} : en exposant
      for (let i = 0; i < chars.length; i++) sign.push(chars[i] === '\u0001' ? [chars[++i], 1] : [chars[i], 0]);
      const fs = min(W * 0.078, H * 0.045) * (sign.length > 18 ? 0.78 : 1), font = (up) => `italic 700 ${up ? fs * 0.64 : fs}px Georgia, "Times New Roman", serif`;
      ctx.globalCompositeOperation = 'source-over'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.globalAlpha = sk; ctx.lineWidth = fs * 0.2; ctx.strokeStyle = '#000a';
      let full = 0; for (const c of sign) { ctx.font = font(c[1]); c[2] = full; full += ctx.measureText(c[0]).width; }
      const shown = sign.slice(0, Math.ceil(sign.length * sk));
      for (const pass of [0, 1]) for (const [c, up, x] of shown) { ctx.font = font(up); ctx.fillStyle = '#fff'; ctx[pass ? 'fillText' : 'strokeText'](c, W / 2 - full / 2 + x, H * 0.865 - (up ? fs * 0.42 : 0)); }
      ctx.textAlign = 'center';
      ctx.font = `500 ${fs * 0.5}px system-ui, sans-serif`; ctx.fillStyle = '#ffffffc8'; ctx.globalAlpha = on ? ease(after) : 0; ctx.fillText(this.th.sub, W / 2, H * 0.865 + fs * 0.95);
    }
    if (hit > 0.35) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#fff'; ctx.globalAlpha = (hit - 0.35) * 1.4; ctx.fillRect(0, 0, W, H); }
  }
  ring(list, t, y, R, size, g, flip = 1) { // cristaux en cercle, du fond vers l'avant
    const order = list.map((c) => ({ c, a: c.a + t })).sort((m, n) => (cos(m.a) * this.sy + sin(m.a) * this.cy) - (cos(n.a) * this.sy + sin(n.a) * this.cy));
    for (const { c, a } of order) this.crystal(cos(a) * R, y + 0.04 * sin(t * 6 + c.a * 3), sin(a) * R, size * c.s * g, c.c, flip < 0 ? PI : 0, g);
  }
  crownAt(y, R, g, t, u, size = 0.42) { // deux anneaux reliés par un treillis, et les cristaux posés dessus
    const { ctx, pal } = this;
    this.hoop(y - 0.12, R * g, 3.2 * u, pal[0], g); this.hoop(y - 0.3, R * 0.94 * g, 2 * u, pal[1], g * 0.8);
    this.neon(pal[2], 1.1 * u, g * 0.7, () => { for (let k = 0; k < 28; k++) { const a = (k * TAU) / 28 + t, c = ((k + 1) * TAU) / 28 + t; ctx.moveTo(...this.at(cos(a) * R, y - (k % 2 ? 0.12 : 0.3), sin(a) * R)); ctx.lineTo(...this.at(cos(c) * R, y - (k % 2 ? 0.3 : 0.12), sin(c) * R)); } });
    this.ring(this.crown, t, y + 0.1, R, size, g);
  }
  orb(x, y, z, r, color, al = 1) { // petite planète éclairée
    const { ctx } = this, [X, Y] = this.at(x, y, z), q = r * this.K;
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = al; ctx.fillStyle = '#0a0618'; ctx.beginPath(); ctx.arc(X, Y, q, 0, TAU); ctx.fill();
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(X - q * 0.16, Y - q * 0.16, q * 0.8, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.globalAlpha = al * 0.7; ctx.beginPath(); ctx.arc(X - q * 0.36, Y - q * 0.36, q * 0.3, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
  }
  finale(g, t, u, after) {
    const { ctx, pal, K } = this, n = pal.length;
    const flat = (x, y, dx, dy, s, c, a) => { const X = this.ox + x * K, Y = this.oy - y * K * this.cp; ctx.save(); ctx.translate(X - this.ox, Y - this.oy); this.crystal(0, 0, 0, s, c, Math.atan2(dx, dy), a); ctx.restore(); }; // cristal face à la caméra
    switch (this.reborn ? 8 : this.tier) { // renaissance : des ailes de phénix
      case 3: for (let k = 0; k < 5; k++) { // la foudre frappe le pixel, encore et encore
        if (sin(t * 9 + k * 2.1) < 0.35) continue; let X = this.ox + sin(k * 9 + floor(t * 7)) * K * 1.3, Y = 0; const X1 = this.ox, Y1 = this.oy - 0.6 * K; const pts = [[X, Y]]; for (let i = 1; i < 8; i++) pts.push([X + ((X1 - X) * i) / 8 + rnd(-0.1, 0.1) * K, (Y1 * i) / 8]); pts.push([X1, Y1]);
        this.neon(pal[k % n], 2.2 * u, g * 0.8, () => pts.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)))); } break;
      case 4: { const X = this.ox, Y = this.oy - 0.85 * K * this.cp; // un soleil d'or se lève derrière
        this.neon(pal[0], 2.4 * u, g, () => { for (let k = 0; k < 24; k++) { const a = (k * TAU) / 24 + t * 0.25, q = k % 2 ? 1.12 : 1.4; ctx.moveTo(X + cos(a) * K * 0.92 * g, Y + sin(a) * K * 0.92 * g); ctx.lineTo(X + cos(a) * K * q * g, Y + sin(a) * K * q * g); } }); this.neon(pal[1], 3 * u, g, () => ctx.arc(X, Y, K * 0.86 * g, 0, TAU)); this.ring(this.crown, t * 0.4, 1.75, 0.5, 0.24, g); break; }
      case 5: for (let k = 0; k < 15; k++) { const a = (k * TAU) / 5 + floor(k / 5) * 0.42 + t * 0.12, q = [1.15, 0.9, 0.62][floor(k / 5)] * g, beat = 1 + 0.06 * sin(t * 5); flat(sin(a) * q * 0.82 * beat, 0.85 + cos(a) * q * 0.82 * beat, sin(a), cos(a), 0.36 * g, pal[k % n], g * 0.9); } break; // une rose de cristal qui bat
      case 6: for (let k = 0; k < 3; k++) this.hoop(1.72 + k * 0.1 + 0.03 * sin(t * 2), (0.62 + k * 0.16) * g, (3.6 - k) * u, pal[k % n], g * (1 - k * 0.25)); // une triple auréole, et des plumes de lumière
        for (let k = 0; k < 10; k++) { const s = (t * 0.16 + k / 10) % 1, a = k * 2.4 + t * 0.4; this.crystal(cos(a) * 0.95, 2 - s * 2, sin(a) * 0.95, 0.15 * g, '#ffffff', 0.5 * sin(t * 2 + k), sin(s * PI) * g); } break;
      case 7: for (let k = 0; k < 7; k++) { const a = t * 0.5 + (k * PI) / 7, X = this.ox, Y = this.oy - 0.85 * K * this.cp; this.neon(`hsl(${k * 51},100%,62%)`, 2 * u, g * 0.75, () => ctx.ellipse(X, Y, 1.3 * K * g, 0.42 * K * g, a, 0, TAU)); } this.ring(this.crown, t * 0.5, 1.72, 0.7, 0.3, g); break; // sept orbites, sept couleurs
      case 8: { const beat = 0.12 * sin(t * 2.6); for (const side of [-1, 1]) for (let row = 0; row < 2; row++) for (let k = 0; k < 8; k++) { const a = 0.15 + k * 0.2 + beat * (1 + k * 0.1), L = (0.45 + 0.75 * sin(0.5 + k * 0.28)) * g * (row ? 0.65 : 1); flat(side * (0.3 + sin(a) * L * 0.75), 0.85 + cos(a) * L * 0.85, side * sin(a), cos(a), (row ? 0.3 : 0.46) * g, pal[(k + row) % n], g * 0.95); } break; } // deux ailes
      case 9: [[0.62, 0.09], [0.86, 0.13], [1.12, 0.17], [1.36, 0.12], [1.55, 0.2]].forEach(([R, q], k) => { // un système solaire penché
        const w = 0.9 / pow(R, 1.5), a = t * w * 2 + k * 1.9, tilt = 0.32 * (k % 2 ? 1 : -1), P = (b) => [cos(b) * R * g, 1.0 + sin(b) * R * tilt, sin(b) * R * g];
        this.neon(pal[k % n], 1.3 * u, 0.6 * g, () => this.path(line(48, (s) => P(s * TAU)))); this.orb(...P(a), q, pal[(k + 1) % n], g); if (k === 4) { const [X, Y] = this.at(...P(a)); this.neon('#fff', 1.4 * u, 0.9, () => ctx.ellipse(X, Y, q * K * 1.8, q * K * 0.5, 0.4, 0, TAU)); } }); break;
      case 10: for (let k = 0; k < 620; k++) { // la galaxie entière au-dessus du pixel
        const s = sqrt(k / 620), a = (k % 3) * (TAU / 3) + Math.log(s + 0.06) * 2.4 - t * (0.9 - s * 0.5) + sin(k * 7.3) * 0.28, R = s * 1.35 * g, [X, Y] = this.at(cos(a) * R, 1.75 + sin(k * 3.1) * 0.06 * (1.2 - s), sin(a) * R), z = (2.2 + (k % 5 === 0 ? 2.4 : 0)) * u; ctx.globalAlpha = g * (1.1 - s * 0.7); ctx.fillStyle = k % 4 ? pal[k % n] : '#fff'; ctx.fillRect(X, Y, z, z); }
        { const [X, Y] = this.at(0, 1.75, 0), z = K * 0.5 * g; ctx.globalAlpha = 0.9; ctx.drawImage(this.halo, X - z, Y - z * 0.6, z * 2, z * 1.2); } break;
      case 11: { const X = this.ox, Y = this.oy - 0.85 * K * this.cp, R = 1.12 * K * g; // un cadran géant dont les aiguilles remontent le temps
        this.neon(pal[0], 3 * u, g, () => ctx.arc(X, Y, R, 0, TAU)); this.neon(pal[2], 2 * u, g * 0.9, () => { for (let k = 0; k < 60; k++) { const a = (k * TAU) / 60 - t * 0.1, q = k % 5 ? 0.95 : 0.86; ctx.moveTo(X + cos(a) * R * q, Y + sin(a) * R * q); ctx.lineTo(X + cos(a) * R * 0.985, Y + sin(a) * R * 0.985); } });
        for (const [w, L, e] of [[-5, 0.9, 2], [-0.9, 0.68, 5]]) { const a = t * w; this.neon('#ffe08a', e * u, g, () => { ctx.moveTo(X + cos(a) * R * 0.45, Y + sin(a) * R * 0.45); ctx.lineTo(X + cos(a) * R * L, Y + sin(a) * R * L); }); } break; }
      case 12: for (let k = 0; k < 26; k++) { const a = k * 2.4, e = 0.35 + (k % 5) * 0.22, R = 0.35 + 0.65 * g; flat(cos(a) * R * (1.1 - e * 0.3), 0.15 + e * R * 1.35, cos(a), 0.4 + e, (0.28 + (k % 3) * 0.15) * g * (1 + 0.06 * sin(t * 8 + k)), pal[k % n], g); } break; // des pointes de lave jaillissent
      case 13: for (const o of [0, 1, 2]) this.neon(pal[(o + 1) % n], (3.4 - o) * u, g * (1 - o * 0.25), () => this.path(line(90, (s) => { const a = s * TAU, q = 1 + sin(a) ** 2, R = (1.25 + o * 0.12) * g; return [(R * cos(a)) / q, 1.72 + (R * sin(a) * cos(a) * 0.9) / q, 0.3 * sin(a + t) + o * 0.04]; })));
        for (let k = 0; k < 12; k++) { const a = (k * TAU) / 12 + t * 0.9, q = 1 + sin(a) ** 2; this.crystal((1.25 * g * cos(a)) / q, 1.78 + (1.1 * g * sin(a) * cos(a)) / q, 0.3 * sin(a + t), 0.17 * g, pal[k % n], 0, g); } break; // des cristaux font l'infini, sans fin
      case 14: this.hoop(1.55, 0.5 * g, 3 * u, '#fff', g); this.crystal(0, 1.85 + 0.05 * sin(t * 2), 0, 0.95 * g, '#fff', 0, g); // un seul cristal, et toutes les couleurs autour
        for (let k = 0; k < 14; k++) { const a = (k * TAU) / 14 + t * 0.8, [X, Y] = this.at(cos(a) * 1.1 * g, 1.75 + 0.2 * sin(a * 3 + t * 2), sin(a) * 1.1 * g), z = 24 * u; ctx.globalAlpha = g; ctx.fillStyle = `hsl(${k * 26},100%,62%)`; ctx.fillRect(X - 5 * u, Y - 5 * u, 10 * u, 10 * u); ctx.drawImage(this.star[k % 3], X - z, Y - z, z * 2, z * 2); } break;
      case 15: this.ring(this.crown, t * 0.5, 1.85, 0.8, 0.36, g); this.ring(this.crown, -t * 0.5, 1.45, 0.8, 0.36, g, -1); this.hoop(1.66, 0.8 * g, 3 * u, pal[0], g); this.hoop(1.6, 0.8 * g, 3 * u, pal[1], g); break; // deux couronnes qui se contredisent
      case 16: for (let k = 0; k < 6; k++) { // d'autres cercles s'ouvrent dans d'autres mondes
        const a = (k * TAU) / 6 + t * 0.35, e = ease((after - 0.3 - k * 0.14) / 0.5), y = 1.25 + 0.5 * sin(a * 2 + k), [X, Y] = this.at(cos(a) * 1.2, y, sin(a) * 1.2), z = K * 0.34 * e; if (!e) continue;
        ctx.globalAlpha = 0.95; for (const i of [1, 2]) { ctx.save(); ctx.translate(X, Y); ctx.scale(1, this.sp + 0.1); ctx.rotate(t * (i === 1 ? 1 : -1.4) + k); ctx.drawImage(this.seal[i], -z, -z, z * 2, z * 2); ctx.restore(); } this.orb(cos(a) * 1.2, y + 0.2 * e, sin(a) * 1.2, 0.12 * e, pal[k % n], e); } break;
      case 17: for (let k = 0; k < 30; k++) { const s = (k / 30 + t * 0.12) % 1, R = 1.5 * pow(1 - s, 0.7) + 0.2, a = k * 2.4 + t * 0.4 + 2 / R; this.crystal(cos(a) * R, 0.62 + (k % 5 - 2) * 0.22 * (1 - s), sin(a) * R, 0.2 * (1 - s) * g, pal[k % n], a, min(1, (1 - s) * 3) * g); } // tout tombe dedans
        for (let k = 0; k < 4; k++) { const [X, Y] = this.at(0, 0.62, 0), R = (0.6 + k * 0.13) * K * g; this.neon(pal[k % n], (4 - k) * u, g * (0.95 - k * 0.2), () => ctx.ellipse(X, Y, R, R * 0.26, -0.22, 0, TAU)); } break;
      case 19: this.crownAt(1.72, 0.86, g, t * 0.3, u); this.ring(this.crown, -t * 0.4, 1.0, 1.3, 0.3, g); { const X = this.ox, Y = this.oy - 1.0 * K * this.cp; for (let k = 0; k < 3; k++) this.neon(pal[k % n], 1.6 * u, 0.6 * g, () => ctx.ellipse(X, Y, 1.5 * K * g, 0.5 * K * g, t * 0.5 + (k * PI) / 3, 0, TAU)); } break;
      default: this.crownAt(1.72, 0.86, g, t * 0.3, u);
    }
    ctx.globalCompositeOperation = 'lighter';
  }
  /** AU-DELÀ : la variété de Calabi-Yau entière, en nuage de points, tournée dans la 4e dimension. */
  manifold(k, t, u) {
    if (k <= 0) return; const P = calabi(), { ctx } = this, a = t * 0.8, ca = cos(a), sa = sin(a), Z = 0.8 * k, w = 2.1 * u;
    for (let c = 0; c < 3; c++) { ctx.fillStyle = c === 2 ? '#fff' : this.pal[c]; ctx.globalAlpha = 0.7; for (let n = c * 5; n < P.length; n += 15) { const [X, Y] = this.at(P[n] * Z, 0.75 + P[n + 1] * Z * 0.85, (ca * P[n + 2] + sa * P[n + 3]) * Z); ctx.fillRect(X, Y, w, w); } }
  }
}
