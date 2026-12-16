import { Dragon } from './dragon.js';
import { Stage, stars, rng, sin, cos, exp, pow, min, max, PI, TAU, sm, cl, mix, pulse, out3, floor, hypot, hash } from './kit.js';
// 7 : les sept sphères, l'orage, le dragon.
export class Film {
  static T = Dragon.T;
  constructor(W, H) { this.s = new Stage(W, H); this.d = new Dragon(W, H); this.st = stars(260); this.sp = Array.from({ length: 160 }, (_, k) => ({ a: hash(k) * TAU, r: hash(k, 1), h: hash(k, 2), v: 0.4 + hash(k, 3) })); }
  orb(X, Y, R, n, k, t) { // sphère de verre irisée, n pixels de lumière dedans
    const { x } = this.s; this.s.dot(X, Y, R * (1.8 + 1.6 * k), '#8f7bff', 0.25 + 0.5 * k); x.globalCompositeOperation = 'source-over'; let g = x.createRadialGradient(X - R * 0.35, Y - R * 0.4, R * 0.05, X, Y, R); g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, `hsl(${200 + n * 24},90%,${50 + 25 * k}%)`); g.addColorStop(0.75, `hsl(${250 + n * 18},85%,${14 + 26 * k}%)`); g.addColorStop(1, `hsl(${300 + n * 12},90%,${30 + 40 * k}%)`); x.globalAlpha = 1; x.fillStyle = g; x.beginPath(); x.arc(X, Y, R, 0, TAU); x.fill(); x.globalCompositeOperation = 'lighter';
    const c = Math.ceil(Math.sqrt(n)), z = (R * 1.05) / (c + 0.6); for (let i = 0; i < n; i++) { const rw = floor(i / c), inRow = min(c, n - rw * c), px = X + ((i % c) - (inRow - 1) / 2) * z, py = Y + (rw - (Math.ceil(n / c) - 1) / 2) * z; x.globalAlpha = 0.25 + 0.75 * k; x.fillStyle = '#fff6c8'; x.fillRect(px - z * 0.32, py - z * 0.32, z * 0.64, z * 0.64); } this.s.star(X - R * 0.4, Y - R * 0.45, R * 0.35 * (0.6 + 0.4 * k), '#fff', 0.8);
  }
  frame(t) {
    const { s, d } = this, { x, W, H } = s, u = W / 540, B = Film.T.boom; d.frame(t); s.begin();
    const P = (p) => d.to2d(p), bolt = min(1.2, d.bolt);
    // ciel d'orage
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, `rgba(${20 + bolt * 60},${16 + bolt * 60},${52 + bolt * 90},1)`); g.addColorStop(1, `rgba(${30 + bolt * 30},${10 + bolt * 24},${38 + bolt * 40},1)`); x.globalAlpha = sm(0, 2, t); x.fillStyle = g; x.fillRect(0, 0, W, H);
    for (const q of this.st) { x.globalAlpha = (0.3 + 0.6 * sin(t * 2 + q.p) ** 2) * sm(0.2, 1.5, t); x.fillStyle = '#fff'; const z = (q.z > 0.9 ? 2 : 1) * u; x.fillRect(q.x * W, ((q.y + t * 0.012) % 1) * H, z, z); }
    // éclairs au loin
    [4.1, 5.6, 7.3, 8.1, 9.5, 11.6, 12.1, 14.2].forEach((b, i) => { const al = pulse(t, b, 6); if (al > 0.06) { const r = rng(i * 99 + floor((t - b) * 14)); const X = (0.1 + 0.8 * hash(i, 5)) * W; s.bolt(X, -10, X + (hash(i, 6) - 0.5) * W * 0.5, H * (0.5 + 0.3 * hash(i, 7)), '#8f9bff', 2 * u, al, r); } });
    // pilier d'où il jaillit (derrière lui)
    const pil = sm(2.9, 3.3, t) * (1 - sm(5.6, 7.4, t)), [bx, by] = P([0, 0, 0]), [tx, ty] = P([0, 16, 0]); if (pil > 0) for (const [w, a, c] of [[150, 0.16, '#6a5bff'], [80, 0.3, '#b9a6ff'], [30, 0.9, '#fff']]) { x.globalAlpha = a * pil; x.strokeStyle = c; x.lineWidth = w * u * (0.9 + 0.1 * sin(t * 40)); x.lineCap = 'butt'; x.beginPath(); x.moveTo(bx, by); x.lineTo(tx, ty); x.stroke(); x.lineCap = 'round'; }
    // sceau au sol : un heptagramme
    const se = sm(0.1, 1.6, t) * (1 - sm(6, 8, t)); if (se > 0) { const fl = (R, a) => P([cos(a) * R, 0, sin(a) * R]), circ = (R, k = 1) => (c) => { for (let i = 0; i <= 80 * k; i++) { const q = fl(R, (i / 80) * TAU + t * 0.1); if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); } }; s.neon('#8f7bff', 2.4 * u, se, circ(3.6, se)); s.neon('#ffd88a', 1.4 * u, se, circ(3.15, se)); s.neon('#8f7bff', 1.2 * u, se, circ(1.3, se)); for (const j of [2, 3]) s.neon(j === 2 ? '#ffd88a' : '#8f7bff', 1.3 * u, se * 0.9, (c) => { for (let i = 0; i <= 7 * se; i++) { const q = fl(3.15, ((i * j) / 7) * TAU - t * 0.15); if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); } }); }
    // le dragon et ses nuages
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.drawImage(d.cv, 0, 0); x.globalCompositeOperation = 'lighter';
    if (pil > 0) { s.dot(bx, by, 190 * u * pil, '#b9a6ff', pil); }
    // les sept sphères s'allument une par une, tournent de plus en plus vite, puis fusionnent
    if (t < 3.4) { const O = []; for (let i = 0; i < 7; i++) { const on = sm(0.25 + i * 0.28, 0.5 + i * 0.28, t), sp = 0.5 * t + 5 * pow(sm(2.1, 3.3, t), 2) * 2, a = (i / 7) * TAU + sp, R = 3.2 * (1 - pow(sm(2.5, 3.25, t), 2)), p = [cos(a) * R, 0.55 + 1.2 * sm(2, 3.2, t) + 0.1 * sin(t * 3 + i), sin(a) * R]; O.push([P(p), i + 1, on]); } O.sort((a, b) => b[0][2] - a[0][2]); for (const [[X, Y, w], n, on] of O) this.orb(X, Y, (205 / w) * 1.35 * u * (0.5 + 0.5 * on), n, on, t); O.forEach(([q, n, on], i) => { const al = pulse(t, 0.5 + (n - 1) * 0.28, 5); if (al > 0.03) s.neon('#ffd88a', 3 * u * al, al, (c) => c.arc(q[0], q[1], (1 - al) * 90 * u + 10, 0, TAU)); }); }
    // braises qui montent
    for (const q of this.sp) { const h = ((q.h + t * 0.12 * q.v) % 1) * 15, a = q.a + t * 0.5 * q.v, R = 1 + q.r * 5, [X, Y, w] = P([cos(a) * R, h, sin(a) * R]); if (w < 1) continue; s.dot(X, Y, (34 / w) * u * (1 + q.r), q.r > 0.5 ? '#ffd88a' : '#9fb4ff', 0.75 * sm(2.8, 4, t) * sin(PI * h / 15)); }
    // gueule et regard
    if (d.hv) { for (const e of d.eyes) { const [X, Y, w] = P(e); s.dot(X, Y, (240 / w) * u * (0.6 + d.roar), '#ff9a2b', 0.3 * sm(10.6, 11.6, t) + 0.45 * d.roar); } if (d.roar > 0) { const [X, Y] = P(d.mouth); s.dot(X, Y, 130 * u * d.roar, '#ff7a2b', 0.5 * d.roar); } }
    for (let k = 0; k < 4; k++) { const a = (t - B - k * 0.16) / 0.9; if (a > 0 && a < 1) { const [X, Y] = P(d.mouth); s.neon(k % 2 ? '#ffd88a' : '#9f8bff', 7 * u * (1 - a), 1 - a, (c) => c.ellipse(X, Y, 560 * u * out3(a), 520 * u * out3(a), 0, 0, TAU)); } }
    if (t > B) for (let k = 0; k < 60; k++) { const q = (t - B) * (0.5 + hash(k, 9)), a = hash(k, 8) * TAU, X = W / 2 + cos(a) * q * 260 * u, Y = H * 0.72 + sin(a) * q * 190 * u + q * q * 24 * u; s.star(X, Y, (5 + 9 * hash(k, 4)) * u, k % 2 ? '#ffd88a' : '#b9a6ff', cl(1.6 - q) * 0.9); }
    // socle de lumière du 7
    const so = sm(B, B + 0.5, t); if (so) { s.dot(W / 2, H * 0.74, 165 * u * so, '#7a66ff', 0.55 * so); s.neon('#ffd88a', 2 * u, so, (c) => c.ellipse(W / 2, H * 0.87, 150 * u * so, 30 * u * so, 0, 0, TAU)); s.neon('#8f7bff', 1.2 * u, so, (c) => c.ellipse(W / 2, H * 0.87, 185 * u * so, 40 * u * so, 0, 0, TAU)); }
    s.bloom(0.85); s.flash(pulse(t, 3.3, 4) * 0.95 + pulse(t, B, 4.5) * 0.85 + bolt * 0.06); s.edge(); return s.cv;
  }
}
