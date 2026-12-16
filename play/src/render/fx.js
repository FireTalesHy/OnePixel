import { perf } from './perf.js';
// Moteur d'effets visuels : particules, ondes de choc, rayons, éclairs, flashs, pluie, distorsion, glitch.
// Un FX dessine sur un canvas qui couvre sa zone ; il tourne tant qu'il a des effets en cours.
const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// Qualité adaptative, commune à tous les effets : si l'appareil peine, on lance moins de particules (jamais moins de 35 %).
let quality = 1, slow = 0;
function measure(dt) {
  slow = slow * 0.9 + dt * 0.1;
  if (slow > 1 / 40) quality = Math.max(0.35, quality - 0.02);
  else if (slow < 1 / 55) quality = Math.min(1, quality + 0.004);
}
// Étincelles lumineuses : dessinées une fois (avec leur flou), puis recollées. Un flou par particule et par image coûte très cher.
const sparks = new Map();
function spark(color, shape, s, dpr) {
  const r = Math.max(1, Math.round(s)), key = `${color}|${shape}|${r}|${dpr}`;
  let c = sparks.get(key);
  if (c) return c;
  const pad = r * 1.4 + 8;
  c = document.createElement('canvas');
  c.width = c.height = Math.ceil(pad * 2 * dpr); c.half = pad;
  const g = c.getContext('2d');
  g.scale(dpr, dpr); g.translate(pad, pad);
  g.fillStyle = g.shadowColor = color; g.shadowBlur = 8;
  if (shape === 'star') star(g, r); else g.fillRect(-r / 2, -r / 2, r, r);
  sparks.set(key, c);
  if (sparks.size > 400) sparks.delete(sparks.keys().next().value);
  return c;
}
// Couronne de rayons : dessinée une fois, puis seulement tournée et agrandie.
const suns = new Map();
function sun(color, n, wd) {
  const key = `${color}|${n}|${wd}`;
  let c = suns.get(key);
  if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  g.translate(256, 256); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.35;
  for (let i = 0; i < n; i++) {
    const f = g.createLinearGradient(0, 0, 0, -256);
    f.addColorStop(0, color === 'rainbow' ? `hsl(${(i * 360) / n},100%,65%)` : color); f.addColorStop(1, 'transparent');
    g.rotate(TAU / n); g.fillStyle = f;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(256 * wd, -256); g.lineTo(-256 * wd, -256); g.fill();
  }
  suns.set(key, c);
  if (suns.size > 24) suns.delete(suns.keys().next().value);
  return c;
}
function star(g, s) {
  g.beginPath();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? s * 0.45 : s * 1.3, a = (i * Math.PI) / 5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  g.fill();
}

export class FX {
  constructor(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.items = [];
    this.emitters = [];
    this.raf = 0;
    this.last = 0;
    this.shakeAmt = 0;
    this.onShake = null;
    this.off = null; // fonction : true = aucun effet (mode « Réduire les animations »)
    this.dirty = true;
    this.size();
    if (typeof ResizeObserver !== 'undefined') { this.ro = new ResizeObserver(() => { this.dirty = true; }); this.ro.observe(canvas); }
    else addEventListener('resize', () => { this.dirty = true; });
  }
  size() {
    this.dirty = false;
    const r = this.cv.getBoundingClientRect(), area = Math.max(1, r.width * r.height);
    const dpr = Math.min(2, devicePixelRatio || 1, Math.sqrt((perf.lite || quality < 0.7 ? 260000 : 700000) / area)); // surface dessinée plafonnée : une tablette ne coûte pas plus qu'un téléphone
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; }
    this.dpr = dpr; this.W = r.width; this.H = r.height;
  }
  get cx() { return this.W / 2; }
  get cy() { return this.H / 2; }
  add(it) {
    if (this.off?.() || ((it.k === 'p' || it.k === 'streak') && this.items.length >= (this.W < 700 ? 600 : 1000))) return this;
    it.age = 0; this.items.push(it); this.start(); return this;
  }
  emitter(e) { if (!this.off?.()) { this.emitters.push(e); this.start(); } return this; }

  // ----- effets -----
  burst({ x = this.cx, y = this.cy, n = 60, colors = ['#fff'], speed = [2, 8], size = [2, 5], life = [0.6, 1.4], gravity = 0.12, drag = 0.985, shape = 'sq', glow = false } = {}) {
    if (this.off?.()) return this;
    n = Math.ceil(n * quality * (perf.lite ? 0.45 : 1));
    for (let i = 0; i < n; i++) {
      const a = rnd(0, TAU), v = rnd(...speed);
      this.add({ k: 'p', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: rnd(...size), life: rnd(...life), c: typeof colors === 'function' ? colors(i) : pick(colors), g: gravity, drag, shape, spin: rnd(-0.3, 0.3), rot: rnd(0, TAU), glow });
    }
    return this;
  }
  ring({ x = this.cx, y = this.cy, color = '#fff', r0 = 10, r1 = 300, width = 10, life = 0.7, delay = 0 } = {}) { return this.add({ k: 'ring', x, y, c: color, r0, r1, w: width, life, delay }); }
  rays({ x = this.cx, y = this.cy, color = '#fff', n = 14, len = 600, width = 0.09, life = 2.5, spin = 0.5, rainbow = false, delay = 0 } = {}) { return this.add({ k: 'rays', x, y, c: color, n, len, wd: width, life, spin, rainbow, delay }); }
  flash({ color = '#fff', alpha = 0.9, life = 0.45, delay = 0 } = {}) { return this.add({ k: 'flash', c: color, a: alpha, life, delay }); }
  bolt({ x1 = this.cx, y1 = 0, x2 = this.cx, y2 = this.cy, color = '#c9a6ff', life = 0.35, width = 3, delay = 0 } = {}) {
    const pts = [[x1, y1]], n = 9;
    for (let i = 1; i < n; i++) { const t = i / n; pts.push([x1 + (x2 - x1) * t + rnd(-25, 25), y1 + (y2 - y1) * t + rnd(-12, 12)]); }
    pts.push([x2, y2]);
    return this.add({ k: 'bolt', pts, c: color, life, w: width, delay });
  }
  /** Pluie continue pendant `dur` secondes (pièces dorées, plumes, confettis…). */
  rain({ dur = 2, rate = 60, colors = ['#ffd84a'], size = [3, 7], up = false, sway = 1, shape = 'sq' } = {}) {
    return this.emitter({ t: 0, dur, rate, acc: 0, many: true, fn: () => this.add({ k: 'p', x: rnd(0, this.W), y: up ? this.H + 10 : -10, vx: rnd(-0.5, 0.5) * sway, vy: up ? rnd(-3, -1.2) : rnd(1.5, 4), s: rnd(...size), life: 4, c: pick(colors), g: up ? -0.005 : 0.03, drag: 1, shape, spin: rnd(-0.1, 0.1), rot: rnd(0, TAU), sway }) });
  }
  /** Étoiles qui filent depuis le centre (saut hyperspatial). */
  warp({ dur = 2, rate = 140, colors = ['#bff8ff', '#ffffff', '#9a7bff'] } = {}) {
    return this.emitter({ t: 0, dur, rate, acc: 0, many: true, fn: () => { const a = rnd(0, TAU), v = rnd(1, 3); this.add({ k: 'streak', x: this.cx, y: this.cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, acc: 1.07, life: 1.6, c: pick(colors) }); } });
  }
  /** Implosion : des particules venues des bords sont aspirées vers le centre (trou noir). */
  implode({ x = this.cx, y = this.cy, n = 160, colors = ['#fff'], life = 1.2, delay = 0 } = {}) {
    n = Math.ceil(n * quality);
    for (let i = 0; i < n; i++) {
      const a = rnd(0, TAU), d = rnd(Math.max(this.W, this.H) * 0.45, Math.max(this.W, this.H) * 0.8), sx = x + Math.cos(a) * d, sy = y + Math.sin(a) * d;
      const t = life * rnd(0.6, 1), f = 1 / (t * 60);
      this.add({ k: 'p', x: sx, y: sy, vx: (x - sx) * f, vy: (y - sy) * f, s: rnd(2, 5), life: t, c: pick(colors), g: 0, drag: 1.012, shape: 'sq', spin: 0, rot: 0, glow: true, delay: delay + rnd(0, 0.3) });
    }
    return this;
  }
  glitch({ life = 0.8, delay = 0 } = {}) { return this.add({ k: 'glitch', life, delay }); }
  /** Feux d'artifice répétés pendant `dur` secondes. */
  fireworks({ dur = 3, every = 0.45, colors = ['#fff'] } = {}) {
    return this.emitter({ t: 0, dur, rate: 1 / every, acc: 0.99, fn: () => {
      const x = rnd(this.W * 0.15, this.W * 0.85), y = rnd(this.H * 0.12, this.H * 0.55), c = typeof colors === 'function' ? colors() : pick(colors);
      this.burst({ x, y, n: 70, colors: [c, '#fff'], speed: [1.5, 5.5], life: [0.8, 1.5], gravity: 0.05, size: [2, 4], glow: true });
      this.ring({ x, y, color: c, r1: 90, width: 3, life: 0.5 });
    } });
  }
  /** Les cases d'un pixel arrivent de partout et le construisent (ou, avec `to`, quittent un pixel vers un point). */
  assemble({ x = this.cx, y = this.cy, cells, size = 170, life = 0.55, from = null } = {}) {
    for (const c of cells) {
      const a = rnd(0, TAU), d = rnd(0.5, 0.9) * Math.max(this.W, this.H) * 0.6;
      const [x0, y0] = from ? [from.x + c.x * from.size, from.y + c.y * from.size] : [x + Math.cos(a) * d, y + Math.sin(a) * d];
      this.add({ k: 'cell', x0, y0, x1: x + c.x * size, y1: y + c.y * size, s: Math.max(2, c.s * (from ? from.size : size) * 1.05), c: c.c, life: life * rnd(0.7, 1), bend: rnd(-0.5, 0.5) });
    }
    return this;
  }
  /** Le pixel éclate : chaque case part avec sa vraie couleur. */
  shatter({ x = this.cx, y = this.cy, cells, size = 170, power = 7 } = {}) {
    const step = (perf.lite ? 2 : 1) / Math.max(0.4, quality);
    for (let i = 0; i < cells.length; i += step) {
      const c = cells[Math.floor(i)], d = Math.hypot(c.x, c.y) || 0.1, v = power * rnd(0.5, 1.4);
      this.add({ k: 'p', x: x + c.x * size, y: y + c.y * size, vx: (c.x / d) * v + rnd(-1, 1), vy: (c.y / d) * v + rnd(-1.5, 0.5), s: Math.max(2, c.s * size), life: rnd(0.8, 1.7), c: c.c, g: 0.14, drag: 0.982, shape: 'sq', spin: rnd(-0.2, 0.2), rot: 0, glow: false });
    }
    return this;
  }
  wave({ x = this.cx, y = this.cy, color = '#fff', r1 = 320, cell = 14, life = 0.8, delay = 0 } = {}) { return this.add({ k: 'wave', x, y, c: color, r1, cell, life, delay }); }
  vortex({ x = this.cx, y = this.cy, colors = ['#fff'], n = 150, arms = 3, r = 340, size = 6, life = 3, dir = 1, tilt = 1, delay = 0 } = {}) { return this.add({ k: 'vortex', x, y, colors, n: Math.ceil(n * quality), arms, r, size, life, dir, tilt, delay }); }
  comets({ dur = 2, rate = 5, colors = ['#fff'] } = {}) {
    return this.emitter({ t: 0, dur, rate, acc: 0.9, fn: () => { const v = rnd(9, 16), a = rnd(0.5, 0.9), l = Math.random() < 0.5 ? 1 : -1; this.add({ k: 'comet', x: l > 0 ? rnd(-0.2, 0.6) * this.W : rnd(0.4, 1.2) * this.W, y: -20, vx: Math.cos(a) * v * l, vy: Math.sin(a) * v, s: rnd(2, 4), c: pick(colors), life: rnd(0.8, 1.3) }); } });
  }
  beam({ x = this.cx, color = '#fff', width = 130, life = 1.6, delay = 0 } = {}) { return this.add({ k: 'beam', x, c: color, w: width, life, delay }); }
  nova({ x = this.cx, y = this.cy, color = '#fff', r = 420, life = 1, delay = 0 } = {}) { return this.add({ k: 'nova', x, y, c: color, r, life, delay }); }
  stars({ color = '#fff', n = 9, life = 4, delay = 0 } = {}) { return this.add({ k: 'stars', c: color, life, delay, pts: Array.from({ length: n }, (_, i) => [(i + 0.5) / n, i % 2 ? rnd(0.08, 0.3) : rnd(0.7, 0.93)]) }); }
  clock({ color = '#fff', r = Math.min(this.W, this.H) * 0.46, life = 4, dir = 1, delay = 0 } = {}) { return this.add({ k: 'clock', x: this.cx, y: this.cy, c: color, r, life, dir, delay }); }
  lemni({ colors = ['#fff'], r = Math.min(this.W * 0.47, 420), size = 9, life = 4, delay = 0 } = {}) { return this.add({ k: 'lemni', x: this.cx, y: this.cy, colors, r, size, life, delay }); }
  /** Éruption depuis le bas de l'écran. */
  geyser({ dur = 2, rate = 90, colors = ['#ff6a2b'], size = [3, 8] } = {}) {
    return this.emitter({ t: 0, dur, rate, acc: 0, many: true, fn: () => this.add({ k: 'p', x: this.cx + rnd(-40, 40), y: this.H + 5, vx: rnd(-4, 4), vy: -rnd(0.016, 0.024) * this.H, s: rnd(...size), life: rnd(1.2, 2), c: pick(colors), g: 0.22, drag: 0.995, shape: 'sq', spin: rnd(-0.2, 0.2), rot: 0, glow: true }) });
  }
  shake(amount = 10) { if (this.off?.()) return this; this.shakeAmt = Math.max(this.shakeAmt, amount); this.start(); return this; }
  clear() { this.items = []; this.emitters = []; this.ctx.clearRect(0, 0, this.cv.width, this.cv.height); }

  // ----- boucle -----
  start() {
    if (this.raf) return;
    this.last = performance.now(); this.dirty = true;
    const loop = (now) => {
      const raw = Math.max(0, (now - this.last) / 1000), dt = Math.min(0.05, raw); this.last = now;
      if (raw > 0 && raw < 0.5) measure(raw);
      this.step(dt);
      this.raf = this.items.length || this.emitters.length || this.shakeAmt > 0.3 ? requestAnimationFrame(loop) : 0;
      if (!this.raf) this.ctx.clearRect(0, 0, this.cv.width, this.cv.height);
    };
    this.raf = requestAnimationFrame(loop);
  }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; this.clear(); }

  step(dt) {
    if (this.dirty) this.size();
    const { ctx } = this, f = dt * 60;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.W, this.H);
    for (const e of this.emitters) {
      e.t += dt; e.acc += e.rate * dt * (e.many ? quality * (perf.lite ? 0.5 : 1) : 1);
      while (e.acc >= 1) { e.acc -= 1; e.fn(); }
    }
    this.emitters = this.emitters.filter((e) => e.t < e.dur);
    if (this.shakeAmt > 0.3) {
      if (this.onShake) this.onShake(rnd(-1, 1) * this.shakeAmt, rnd(-1, 1) * this.shakeAmt);
      this.shakeAmt *= Math.pow(0.88, f);
      if (this.shakeAmt <= 0.3 && this.onShake) this.onShake(0, 0);
    }
    const keep = [];
    for (const it of this.items) {
      if (it.delay > 0) { it.delay -= dt; keep.push(it); continue; }
      it.age += dt;
      const k = it.age / it.life;
      if (k >= 1) continue;
      keep.push(it);
      this.draw(it, k, f);
    }
    this.items = keep;
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; 
  }

  draw(it, k, f) {
    const { ctx } = this;
    switch (it.k) {
      case 'p': {
        it.vx *= Math.pow(it.drag, f); it.vy = it.vy * Math.pow(it.drag, f) + it.g * f;
        it.x += it.vx * f + (it.sway ? Math.sin(it.age * 3 + it.rot) * 0.6 * it.sway : 0); it.y += it.vy * f; it.rot += it.spin * f;
        ctx.globalAlpha = Math.min(1, (1 - k) * 1.6);
        const d = this.dpr, co = Math.cos(it.rot) * d, si = Math.sin(it.rot) * d;
        ctx.setTransform(co, si, -si, co, it.x * d, it.y * d);
        if ((it.glow || it.shape === 'star') && (it.shape === 'star' || it.shape === 'sq')) {
          if (it.glow) { const im = spark(it.c, it.shape, it.s, d); ctx.drawImage(im, -im.half, -im.half, im.half * 2, im.half * 2); }
          else { ctx.fillStyle = it.c; star(ctx, it.s); }
        } else if (it.shape === 'coin') { ctx.fillStyle = it.c; ctx.scale(Math.abs(Math.cos(it.age * 6)) + 0.15, 1); ctx.fillRect(-it.s, -it.s, it.s * 2, it.s * 2); ctx.fillStyle = '#fff8'; ctx.fillRect(-it.s * 0.4, -it.s, it.s * 0.5, it.s * 2); }
        else if (it.shape === 'feather') { ctx.fillStyle = it.c; ctx.fillRect(-it.s * 0.4, -it.s * 1.6, it.s * 0.8, it.s * 3.2); }
        else { ctx.fillStyle = it.c; ctx.fillRect(-it.s / 2, -it.s / 2, it.s, it.s); }
        ctx.setTransform(d, 0, 0, d, 0, 0);
        break;
      }
      case 'streak': {
        it.vx *= Math.pow(it.acc, f); it.vy *= Math.pow(it.acc, f);
        const x0 = it.x; const y0 = it.y;
        it.x += it.vx * f; it.y += it.vy * f;
        ctx.globalAlpha = Math.min(1, k * 4) * (1 - k);
        ctx.strokeStyle = it.c; ctx.lineWidth = 1.5 + k * 2;
        ctx.beginPath(); ctx.moveTo(x0 - it.vx * 3, y0 - it.vy * 3); ctx.lineTo(it.x, it.y); ctx.stroke();
        break;
      }
      case 'ring': {
        const e = 1 - Math.pow(1 - k, 3);
        ctx.strokeStyle = it.c;
        ctx.beginPath(); ctx.arc(it.x, it.y, Math.max(0, it.r0 + (it.r1 - it.r0) * e), 0, TAU);
        ctx.globalAlpha = (1 - k) * 0.22; ctx.lineWidth = it.w * (1 - k) + 11; ctx.stroke();
        ctx.globalAlpha = 1 - k; ctx.lineWidth = it.w * (1 - k) + 1; ctx.stroke();
        break;
      }
      case 'rays': {
        ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.age * it.spin);
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, k * 5) * Math.min(1, (1 - k) * 3);
        ctx.drawImage(sun(it.rainbow ? 'rainbow' : it.c, it.n, it.wd), -it.len, -it.len, it.len * 2, it.len * 2);
        ctx.restore();
        break;
      }
      case 'cell': { // une case qui rejoint sa place (ou le centre)
        const e = k * k * (3 - 2 * k), w = Math.sin(k * Math.PI) * it.bend, dx = it.x1 - it.x0, dy = it.y1 - it.y0;
        ctx.globalAlpha = Math.min(1, k * 5); ctx.fillStyle = it.c;
        const z = it.s * (1 + (1 - e) * 0.5);
        ctx.fillRect(it.x0 + dx * e - dy * w - z / 2, it.y0 + dy * e + dx * w - z / 2, z, z);
        break;
      }
      case 'wave': { // onde de choc en cases
        const R = it.r1 * (1 - Math.pow(1 - k, 2)), g = it.cell, n = Math.min(72, Math.ceil((TAU * R) / (g * 2.2)));
        ctx.fillStyle = it.c; ctx.globalAlpha = (1 - k) * 0.85;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU, q = R + ((i * 7) % 3) * g * 0.7;
          const x = Math.round((Math.cos(a) * q) / g) * g, y = Math.round((Math.sin(a) * q) / g) * g, z = g * (1 - k * 0.6) * (i % 2 ? 1 : 0.6);
          ctx.fillRect(it.x + x - z / 2, it.y + y - z / 2, z, z);
        }
        break;
      }
      case 'vortex': { // bras de galaxie qui se déploient
        ctx.globalAlpha = Math.min(1, k * 6) * Math.min(1, (1 - k) * 2.5);
        const open = 0.25 + 0.75 * (1 - Math.pow(1 - k, 2));
        for (let i = 0; i < it.n; i++) {
          const q = (i + 1) / it.n, a = (i % it.arms) * (TAU / it.arms) + q * 5 * it.dir + it.age * it.dir * (2.6 - q * 1.6), R = q * it.r * open, z = it.size * (1.3 - q * 0.6);
          ctx.fillStyle = it.colors[i % it.colors.length];
          ctx.fillRect(it.x + Math.cos(a) * R - z / 2, it.y + Math.sin(a) * R * it.tilt - z / 2, z, z);
        }
        break;
      }
      case 'comet': {
        it.x += it.vx * f; it.y += it.vy * f;
        ctx.lineCap = 'round'; ctx.strokeStyle = it.c;
        for (let q = 0; q < 3; q++) { // traînée en trois traits de plus en plus longs et pâles
          ctx.globalAlpha = (1 - k) * [0.9, 0.4, 0.18][q]; ctx.lineWidth = it.s * [1, 1.6, 2.4][q];
          const L = [5, 12, 22][q]; ctx.beginPath(); ctx.moveTo(it.x, it.y); ctx.lineTo(it.x - it.vx * L * 0.6, it.y - it.vy * L * 0.6); ctx.stroke();
        }
        ctx.globalAlpha = 1 - k; ctx.fillStyle = '#fff'; ctx.fillRect(it.x - it.s, it.y - it.s, it.s * 2, it.s * 2);
        break;
      }
      case 'beam': { // pilier de lumière
        const w = it.w * Math.min(1, k * 7) * (1 - k * k), al = Math.min(1, (1 - k) * 2);
        ctx.fillStyle = it.c;
        for (const [m, a] of [[2.6, 0.1], [1.6, 0.18], [1, 0.3]]) { ctx.globalAlpha = al * a; ctx.fillRect(it.x - (w * m) / 2, 0, w * m, this.H); }
        ctx.fillStyle = '#fff'; ctx.globalAlpha = al * 0.55; ctx.fillRect(it.x - w * 0.2, 0, w * 0.4, this.H);
        break;
      }
      case 'nova': { // boule de lumière (ou d'ombre) qui enfle
        const e = 1 - Math.pow(1 - k, 3); ctx.fillStyle = it.c;
        for (const m of [1, 0.75, 0.5]) { ctx.globalAlpha = (1 - k) * 0.28; ctx.beginPath(); ctx.arc(it.x, it.y, it.r * e * m, 0, TAU); ctx.fill(); }
        break;
      }
      case 'stars': { // constellation : les étoiles s'allument, puis se relient
        const a = Math.min(1, (1 - k) * 3), n = it.pts.length, on = Math.min(n, (it.age / it.life) * n * 2.2);
        ctx.strokeStyle = ctx.fillStyle = it.c; ctx.lineWidth = 1.5; ctx.globalAlpha = a * 0.55; ctx.beginPath();
        for (let i = 1; i < on; i++) { const [x0, y0] = it.pts[i - 1], [x, y] = it.pts[i], p = Math.min(1, on - i); ctx.moveTo(x0 * this.W, y0 * this.H); ctx.lineTo((x0 + (x - x0) * p) * this.W, (y0 + (y - y0) * p) * this.H); }
        ctx.stroke(); ctx.fillStyle = '#fff';
        for (let i = 0; i < on; i++) { const z = 4 + 3 * Math.sin(it.age * 5 + i * 2); ctx.globalAlpha = a; ctx.fillRect(it.pts[i][0] * this.W - z / 2, it.pts[i][1] * this.H - z / 2, z, z); ctx.globalAlpha = a * 0.4; ctx.fillRect(it.pts[i][0] * this.W - z * 2, it.pts[i][1] * this.H - 0.75, z * 4, 1.5); ctx.fillRect(it.pts[i][0] * this.W - 0.75, it.pts[i][1] * this.H - z * 2, 1.5, z * 4); }
        break;
      }
      case 'clock': { // cadran géant, aiguilles folles
        const a = Math.min(1, k * 5) * Math.min(1, (1 - k) * 3), R = it.r;
        ctx.save(); ctx.translate(it.x, it.y); ctx.strokeStyle = it.c; ctx.lineCap = 'round'; ctx.globalAlpha = a * 0.6;
        ctx.beginPath(); for (let i = 0; i < 60; i++) { const g = (i / 60) * TAU + it.age * 0.15, q = i % 5 ? 0.96 : 0.88; ctx.moveTo(Math.cos(g) * R * q, Math.sin(g) * R * q); ctx.lineTo(Math.cos(g) * R, Math.sin(g) * R); } ctx.lineWidth = 3; ctx.stroke();
        for (const [sp, len, w] of [[7, 0.84, 3], [-2.2, 0.62, 7]]) { const g = it.age * sp * it.dir; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(g) * R * len, Math.sin(g) * R * len); ctx.stroke(); }
        ctx.restore();
        break;
      }
      case 'lemni': { // ruban de l'infini
        const n = 84; ctx.globalAlpha = Math.min(1, k * 5) * Math.min(1, (1 - k) * 3);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU + it.age * 1.8, q = 1 + Math.sin(a) ** 2, z = it.size * (0.5 + 0.8 * ((i % 21) / 21));
          ctx.fillStyle = it.colors[Math.floor(i / 7) % it.colors.length];
          ctx.fillRect(it.x + (it.r * Math.cos(a)) / q - z / 2, it.y + (it.r * Math.sin(a) * Math.cos(a) * 1.25) / q - z / 2, z, z);
        }
        break;
      }
      case 'flash': ctx.globalAlpha = it.a * (1 - k) ** 2; ctx.fillStyle = it.c; ctx.fillRect(0, 0, this.W, this.H); break;
      case 'bolt': {
        const al = (1 - k) * (Math.random() > 0.2 ? 1 : 0.3);
        ctx.strokeStyle = it.c;
        ctx.beginPath(); it.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.globalAlpha = al * 0.22; ctx.lineWidth = it.w + 12; ctx.stroke();
        ctx.globalAlpha = al; ctx.lineWidth = it.w; ctx.stroke();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = it.w * 0.4; ctx.stroke();
        break;
      }
      case 'glitch': {
        ctx.globalAlpha = 0.85 * (1 - k);
        for (let i = 0; i < 9; i++) {
          if (Math.random() > 0.6) continue;
          const y = rnd(0, this.H), h = rnd(2, 18);
          ctx.fillStyle = pick(['#ff00b4', '#00ffd0', '#ffffff', '#3d7bff']);
          ctx.fillRect(rnd(-40, 40), y, this.W, h * 0.3);
          ctx.globalAlpha *= 0.9;
        }
        break;
      }
    }
  }
}

import { RARITIES } from '../data/rarities.js';
export const TIER_COLORS = RARITIES.map((r) => r.color);
export const TIER_PALETTES = RARITIES.map((r) => r.grad);
