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
    const r = this.cv.getBoundingClientRect(), dpr = quality < 0.7 ? 1 : Math.min(2, devicePixelRatio || 1);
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
    n = Math.ceil(n * quality);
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
      e.t += dt; e.acc += e.rate * dt * (e.many ? quality : 1);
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
        const alpha = Math.min(1, k * 5) * Math.min(1, (1 - k) * 3);
        ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.age * it.spin);
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < it.n; i++) {
          ctx.rotate(TAU / it.n);
          const g = ctx.createLinearGradient(0, 0, 0, -it.len);
          const c = it.rainbow ? `hsl(${(i * 360) / it.n + it.age * 120},100%,65%)` : it.c;
          g.addColorStop(0, c); g.addColorStop(1, 'transparent');
          ctx.globalAlpha = alpha * 0.35; ctx.fillStyle = g;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(it.len * it.wd, -it.len); ctx.lineTo(-it.len * it.wd, -it.len); ctx.fill();
        }
        ctx.restore();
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
