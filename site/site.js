// Site de présentation de ONE PIXEL : réutilise le moteur et le rendu du jeu (dossier play/).
import { RARITIES, RARITY_BY_ID, bigNum } from '../play/src/data/rarities.js';
import { ANOMALIES } from '../play/src/data/extras.js';
import { PICKAXES, multLabel } from '../play/src/data/meta.js';
import { Game, defaultSave, LEGENDS, NUMBERS, legendId } from '../play/src/core/game.js';
import { genesOf, pixelId, randomSeed } from '../play/src/core/procgen.js';
import { pixelCanvas, startPixelLoop, drawPixel, pickaxeCanvas } from '../play/src/render/pixelArt.js';
import { FX, TIER_COLORS, TIER_PALETTES } from '../play/src/render/fx.js';
import * as online from '../play/src/online.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = (n) => bigNum(n);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const it = (id, extra = {}) => ({ id, effect: 'none', anomaly: '', ...extra });
const rnd = (tier) => pixelId(tier, randomSeed());
const exampleOf = (tier) => (tier === 20 ? legendId(NUMBERS[0]) : tier >= 8 ? legendId(LEGENDS.find((l) => l.tier === tier)) : pixelId(tier, 1234567 + tier * 99991));
const pill = (rid) => `<span data-r="${rid}"><span class="rar">${RARITY_BY_ID[rid].name}</span></span>`;
const pick = (a) => a[Math.floor(Math.random() * a.length)];

startPixelLoop(() => reduced);
const fx = new FX($('#fx'));

// ---------- fond : pixels qui dérivent ----------
(() => {
  const cv = $('#bg'), ctx = cv.getContext('2d');
  const cols = ['#ef2234', '#ff3346', '#a50d1f', '#ff8a95', '#ffb81c'];
  const parts = Array.from({ length: 60 }, () => ({ x: Math.random(), y: Math.random(), s: 2 + Math.random() * 5, v: 0.00004 + Math.random() * 0.00014, a: 0.06 + Math.random() * 0.25, ph: Math.random() * 6.28, c: pick(cols) }));
  let W = 0, H = 0, last = 0;
  const size = () => { W = cv.width = innerWidth; H = cv.height = innerHeight; };
  addEventListener('resize', size); size();
  const loop = (now) => {
    if (reduced) return;
    if (now - last >= 31) {
      const dt = Math.min(60, now - last), sc = scrollY * 0.00005; last = now;
      ctx.clearRect(0, 0, W, H);
      for (const p of parts) {
        p.y -= p.v * dt; if (p.y < -0.02) { p.y = 1.02; p.x = Math.random(); }
        ctx.globalAlpha = p.a * (0.6 + 0.4 * Math.sin(now / 900 + p.ph));
        ctx.fillStyle = p.c;
        ctx.fillRect(p.x * W + Math.sin(now / 2000 + p.ph) * 14, ((p.y - sc * p.s) % 1 + 1) % 1 * H, p.s, p.s);
      }
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
})();

// ---------- navigation ----------
const nav = $('#nav'), burger = $('#burger'), links = $('#links');
addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 20), { passive: true });
burger.onclick = () => { const o = links.classList.toggle('open'); burger.setAttribute('aria-expanded', o); };
links.onclick = (e) => { if (e.target.closest('a')) { links.classList.remove('open'); burger.setAttribute('aria-expanded', false); } };
const secObs = new IntersectionObserver((es) => es.forEach((e) => {
  if (e.isIntersecting) $$('.links a').forEach((a) => a.classList.toggle('on', a.getAttribute('href') === `#${e.target.id}`));
}), { rootMargin: '-45% 0px -50% 0px' });
$$('main section[id]').forEach((s) => secObs.observe(s));

// apparition au défilement + compteurs
const revObs = new IntersectionObserver((es) => es.forEach((e) => {
  if (!e.isIntersecting) return;
  e.target.classList.add('in');
  revObs.unobserve(e.target);
}), { threshold: 0.12 });
const watchReveal = () => $$('.reveal:not(.in)').forEach((el) => revObs.observe(el));
const cntObs = new IntersectionObserver((es) => es.forEach((e) => {
  if (!e.isIntersecting) return;
  cntObs.unobserve(e.target);
  const to = +e.target.dataset.count, t0 = performance.now();
  const step = (now) => { const k = Math.min(1, (now - t0) / 1400); e.target.textContent = fmt(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}));
$$('[data-count]').forEach((el) => cntObs.observe(el));

// cartes qui s'inclinent sous la souris
function tilt(root = document) {
  if (reduced || matchMedia('(hover: none)').matches) return;
  $$('.tilt', root).forEach((el) => {
    el.onmousemove = (e) => {
      const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      el.style.transform = `perspective(800px) rotateY(${x * 10}deg) rotateX(${-y * 10}deg) translateY(-4px)`;
    };
    el.onmouseleave = () => { el.style.transform = ''; };
  });
}

// =====================================================================
// DÉMO : un vrai générateur, en mémoire, avec chance ×5
// =====================================================================
const demo = new Game(defaultSave());
demo.s.pick = 4; // Pioche en or, chance ×5
(() => {
  const stage = $('#demo-stage'), strip = $('#demo-strip'), res = $('#demo-result'), btn = $('#demo-gen'), log = $('#demo-log');
  const ctx = strip.getContext('2d');
  const cache = new Map();
  const tile = (id, s) => {
    const k = id + s;
    if (!cache.has(k)) { const c = document.createElement('canvas'); c.width = c.height = s * 2; drawPixel(c.getContext('2d'), s, s, s * 2, it(id), 0.6, { still: true }); cache.set(k, c); }
    return cache.get(k);
  };
  const filler = () => { const w = [40, 26, 15, 9, 5, 3, 1.2, 0.8, 0.5, 0.3, 0.2, 0.1]; let r = Math.random() * 101, t = 0; while ((r -= w[t]) > 0 && t < 11) t++; return t >= 8 ? legendId(pick(LEGENDS.filter((l) => l.tier === t))) : rnd(t); };
  let busy = false;
  const go = () => {
    if (busy) return;
    busy = true; btn.disabled = true;
    btn.classList.remove('press'); void btn.offsetWidth; btn.classList.add('press');
    const r = demo.add(demo.rollOne());
    const T = 92, STEP = T + 12, LAND = 26;
    const list = Array.from({ length: LAND + 6 }, filler); list[LAND] = r.id;
    if (Math.random() < 0.5) list[LAND + 1] = rnd(Math.min(7, r.tier + 3));
    stage.classList.add('spinning');
    const dpr = Math.min(2, devicePixelRatio || 1), W = strip.clientWidth, H = 130;
    strip.width = W * dpr; strip.height = H * dpr;
    const dur = 1300 + (r.tier >= 3 ? 700 : 0), t0 = performance.now();
    let last = -1;
    const frame = (now) => {
      const k = Math.min(1, Math.max(0, (now - t0) / dur)), pos = LAND * STEP * (1 - Math.pow(1 - k, r.tier >= 3 ? 5 : 4));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      const idx = Math.max(0, Math.min(list.length - 1, Math.round(pos / STEP)));
      for (let j = Math.max(0, idx - 5); j < Math.min(list.length, idx + 6); j++) {
        const x = W / 2 - T / 2 - pos + j * STEP;
        ctx.globalAlpha = j === idx ? 1 : 0.5;
        ctx.drawImage(tile(list[j], T), x, 10, T, T);
        ctx.fillStyle = RARITY_BY_ID[genesOf(list[j]).rarity].color; ctx.fillRect(x + 8, T + 16, T - 16, 4);
      }
      if (idx !== last) { last = idx; tick(); }
      if (k < 1) return requestAnimationFrame(frame);
      stage.classList.remove('spinning');
      show(r);
      setTimeout(() => { busy = false; btn.disabled = false; }, 250);
    };
    requestAnimationFrame(frame);
  };
  const show = (r) => {
    const sp = genesOf(r.id);
    res.innerHTML = '';
    res.append(pixelCanvas(it(r.id, { effect: r.effect, anomaly: r.anomaly }), 150, { animate: true }));
    res.prepend(h(`<div class="rtitle" data-r="${sp.rarity}"><span class="rtxt">${RARITY_BY_ID[sp.rarity].name.toUpperCase()}</span></div>`));
    res.append(h(`<div class="nm">${esc(sp.name)}</div>`));
    if (r.anomaly) res.append(h('<div class="small" style="color:#ff8ae2">⚠ Anomalie</div>'));
    const c = pixelCanvas(it(r.id), 30); c.title = sp.name;
    log.prepend(c); while (log.children.length > 16) log.lastChild.remove();
    // effets selon la rareté
    const rc = res.querySelector('canvas').getBoundingClientRect(), x = rc.left + rc.width / 2, y = rc.top + rc.height / 2;
    const pal = TIER_PALETTES[r.tier];
    fx.burst({ x, y, n: 20 + r.tier * 30, colors: [...pal, '#fff'], speed: [1.5, 4 + r.tier * 1.5], shape: r.tier >= 2 ? 'star' : 'sq', glow: r.tier >= 2 });
    if (r.tier >= 1) fx.ring({ x, y, color: TIER_COLORS[r.tier], r1: 80 + r.tier * 50, width: 3 + r.tier * 2 });
    if (r.tier >= 3) { fx.flash({ color: TIER_COLORS[r.tier], alpha: 0.25 }).rays({ x, y, color: TIER_COLORS[r.tier], n: 12, len: 500, life: 2, rainbow: r.tier >= 5 }); fx.shake(6); }
    if (r.tier >= 4) fx.rain({ dur: 2, rate: 70, colors: pal, size: [4, 7], shape: r.tier === 4 ? 'coin' : 'sq' });
    const fl = h(`<div class="floater" style="left:${x}px;top:${rc.top - 10}px;color:${TIER_COLORS[r.tier]}">${RARITY_BY_ID[sp.rarity].name} !</div>`);
    document.body.append(fl); setTimeout(() => fl.remove(), 1500);
    sound(r.tier);
  };
  fx.onShake = (dx, dy) => { $('.hero__demo').style.transform = dx || dy ? `translate(${dx}px,${dy}px)` : ''; };
  btn.onclick = go;
})();

// petits sons, seulement après un clic (règle des navigateurs)
let ac = null;
function beep(f, d, at = 0, type = 'triangle', v = 0.05) {
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + 0.02);
  } catch { /* pas de son */ }
}
let lastTick = 0;
function tick() { const n = performance.now(); if (n - lastTick > 45) { lastTick = n; beep(1200, 0.025, 0, 'square', 0.015); } }
function sound(tier) { [0, 4, 7, 12].slice(0, 2 + Math.min(2, tier)).forEach((s, i) => beep(440 * 2 ** ((s + tier * 2) / 12), 0.2, i * 0.08)); }

// ---------- bande de pixels : générés à l'instant, donc jamais les mêmes ----------
(() => {
  const w = [30, 24, 18, 12, 8, 5, 3];
  const t = () => { let r = Math.random() * 100, i = 0; while ((r -= w[i]) > 0 && i < 6) i++; return i; };
  for (const id of ['mq1', 'mq2']) {
    const row = $(`#${id}`), chosen = Array.from({ length: 26 }, () => rnd(t()));
    for (const pid of [...chosen, ...chosen]) { const g = genesOf(pid); const c = pixelCanvas(it(pid), 70); c.title = `${g.name} · ${RARITY_BY_ID[g.rarity].name}`; row.append(c); }
  }
})();

// ---------- étapes ----------
(() => {
  const arts = {
    gen: [pixelCanvas(it(pixelId(4, 777), { effect: 'particles' }), 110, { animate: true })],
    col: [pickaxeCanvas(5, 70, { animate: true }), pickaxeCanvas(11, 70, { animate: true })],
    fuse: [pixelCanvas(it(pixelId(3, 4242), { effect: 'aura' }), 110, { animate: true })],
    evo: [pixelCanvas(it(legendId(LEGENDS[15])), 110, { animate: true })],
  };
  $$('[data-px]').forEach((el) => el.append(...arts[el.dataset.px]));
})();

// ---------- raretés : les plus rares en premier, et en plus grand ----------
(() => {
  const box = $('#rarities');
  const texts = ['La base de ta collection.', 'Déjà un petit frisson.', 'Halo bleu et étoiles.', 'Éclairs et écran qui tremble.', 'Pluie de pièces d\'or.', 'Rayons arc-en-ciel.', 'Lumière blanche et plumes.', 'Saut hyperspatial.',
    '233 légendes des nuages.', '144 légendes des étoiles.', '89 légendes nées des galaxies.', '55 légendes hors du temps.', '34 légendes des origines.', '21 légendes sans fin.', '13 pixels, dont LE pixel ONE.',
    '8 paradoxes : la réalité se retourne.', '5 mondes qui se dédoublent.', '3 pixels où tout s\'effondre.', '2 pixels : la fin de tout, Ω.', 'Un seul pixel. 1 sur 1 milliard de milliards.'];
  [...RARITIES].map((r, i) => [r, i]).reverse().forEach(([r, i], k) => {
    const id = exampleOf(i), g = genesOf(id), size = i >= 15 ? 170 : i >= 12 ? 150 : i >= 8 ? 120 : i >= 4 ? 100 : 84;
    const c = h(`<article class="rcard reveal tilt ${i >= 4 ? 'anim' : ''} ${i >= 15 ? 'xl abs' : i >= 12 ? 'xl' : i >= 8 ? 'lg' : ''}" data-r="${r.id}" style="transition-delay:${k * 40}ms">
      <div class="px"></div><div class="rtitle"><span class="rtxt">${r.name.toUpperCase()}</span></div><div class="odds">${i === 0 ? '1 sur 2' : `1 sur ${fmt(r.odds)}`}</div>
      <div class="sub2">${texts[i]}</div><div class="eg">ex. ${esc(g.name)}</div></article>`);
    c.querySelector('.px').append(pixelCanvas(it(id, { effect: i >= 3 ? 'glow' : 'none' }), size, { animate: true }));
    box.append(c);
  });
})();

// ---------- pioches ----------
(() => {
  const box = $('#picks');
  [0, 4, 7, 10, 13, 15, 18].forEach((i) => {
    const P = PICKAXES[i];
    const c = h(`<div class="pk glass tilt" style="--pc:${P.col[0]}"><div class="pk-art"></div><b>${esc(P.name)}</b><span class="pk-mult">chance ${multLabel(P.mult)}</span><span class="small muted">${i ? `${fmt(P.cost)} ◆` : 'de départ'}</span></div>`);
    c.querySelector('.pk-art').append(pickaxeCanvas(i, 84, { animate: true }));
    box.append(c);
  });
})();

// ---------- les légendes : une pyramide ----------
(() => {
  const box = $('#legends');
  for (let t = 19; t >= 8; t--) {
    const all = LEGENDS.filter((l) => l.tier === t), rid = RARITIES[t].id;
    const row = h(`<div class="lg-row" data-r="${rid}"><div class="lg-row__head"><span class="rtxt">${RARITY_BY_ID[rid].name}</span><small>${all.length} pixel${all.length > 1 ? 's' : ''}</small></div><div class="lg-row__cards"></div></div>`);
    const cards = row.querySelector('.lg-row__cards');
    const show = all.slice(0, t >= 14 ? all.length : 6);
    show.forEach((l, i) => {
      const shown = t >= 15 ? i === 0 : i < 2;
      const c = h(`<div class="lg-card ${shown ? '' : 'hidden'}" data-r="${rid}"><div class="lg-px"></div><span class="lg-n">${shown ? esc(l.name) : '???'}</span></div>`);
      c.querySelector('.lg-px').append(pixelCanvas(it(legendId(l)), t >= 15 ? 84 : t >= 12 ? 68 : 54, { animate: shown }));
      cards.append(c);
    });
    if (show.length < all.length) cards.append(h(`<div class="lg-card more" data-r="${rid}"><b>+${all.length - show.length}</b><span class="lg-n">à découvrir</span></div>`));
    box.append(row);
  }
})();

// ---------- fusion : 4 → 1 ----------
(() => {
  const box = $('#recipes');
  const rows = [
    { ings: [2, 2, 2, 2].map((t, k) => pixelId(t, 9000 + k, 200)), res: pixelId(3, 31337, 200), note: '4 Rares → 1 Épique' },
    { ings: [6, 6, 6, 6].map((t, k) => pixelId(t, 5000 + k, 40)), res: pixelId(7, 4242, 40), note: '4 Divins → 1 Transcendant' },
    { ings: [0, 1, 4, 0].map((t, k) => pixelId(t, 700 + k)), res: pixelId(4, 2024), note: 'Un mélange → la meilleure rareté des 4' },
  ];
  rows.forEach((r, i) => {
    const row = h(`<div class="recipe glass reveal" style="transition-delay:${i * 90}ms"></div>`);
    r.ings.forEach((id, k) => {
      if (k) row.append(h('<span class="op">+</span>'));
      const g = genesOf(id), d = h(`<div class="ing" data-r="${g.rarity}"><span class="rar">${RARITY_BY_ID[g.rarity].name}</span></div>`);
      d.prepend(pixelCanvas(it(id), 64));
      row.append(d);
    });
    row.append(h('<span class="op">=</span>'));
    const g = genesOf(r.res);
    const res = h(`<div class="res" data-r="${g.rarity}"><span>${esc(r.note)}</span><span class="rar">${RARITY_BY_ID[g.rarity].name}</span></div>`);
    res.prepend(pixelCanvas(it(r.res, { effect: 'aura' }), 100, { animate: true }));
    row.append(res);
    box.append(row);
  });
})();

// ---------- anomalies ----------
(() => {
  const box = $('#anoms');
  const base = Array.from({ length: 8 }, (_, i) => pixelId(2, 4000 + i * 17));
  ANOMALIES.forEach((a, i) => {
    const c = h(`<article class="anom glass reveal tilt" style="transition-delay:${i * 50}ms"><div class="px"></div><h3>${esc(a.name)}</h3><p>${esc(a.desc)}</p></article>`);
    c.querySelector('.px').append(pixelCanvas(it(base[i], { anomaly: a.id }), 96, { animate: true }));
    box.append(c);
  });
})();

// ---------- extrait animé : chargé seulement quand on y arrive ----------
(() => {
  const img = $('#gif');
  new IntersectionObserver((es, o) => es.forEach((e) => { if (e.isIntersecting && !reduced) { img.src = img.dataset.gif; o.disconnect(); } })).observe(img);
})();

// ---------- classement en direct ----------
(() => {
  const tabs = $('#board-tabs'), list = $('#board-list');
  const load = async (b) => {
    $$('button', tabs).forEach((x) => x.classList.toggle('on', x.dataset.b === b.id));
    list.innerHTML = '<li class="muted">Chargement…</li>';
    try {
      const data = await online.board(b.id);
      if (!data.top?.length) { list.innerHTML = '<li class="empty muted">Personne encore… le premier nom ici peut être le tien !</li>'; return; }
      list.innerHTML = '';
      data.top.slice(0, 10).forEach((e, i) => {
        const sp = e.bestId && genesOf(e.bestId);
        const val = b.id === 'rarest' ? (sp ? `${esc(sp.name)} ${pill(sp.rarity)}` : '—') : esc(b.unit(e));
        const li = h(`<li style="animation-delay:${i * 50}ms"><b>${esc(e.name)}</b><span class="val">${val}</span></li>`);
        if (sp) li.querySelector('b').before(pixelCanvas(it(e.bestId), 34));
        list.append(li);
      });
    } catch {
      list.innerHTML = '<li class="empty muted">Classement indisponible pour le moment. Il revient dès que le serveur répond.</li>';
    }
  };
  online.BOARDS.forEach((b, i) => {
    const btn = h(`<button role="tab" data-b="${b.id}">${esc(b.name)}</button>`);
    btn.onclick = () => load(b);
    tabs.append(btn);
    if (!i) load(b);
  });
})();

// ---------- appel final ----------
$('#final-px').append(pixelCanvas(it(legendId(LEGENDS[0]), { effect: 'orbit' }), 170, { animate: true }));

watchReveal();
tilt();

// ---------- thème clair / sombre (bouton soleil / lune, gardé dans le navigateur) ----------
(() => {
  const btn = document.getElementById('btn-theme');
  if (!btn) return;
  const sync = () => { const d = document.documentElement.classList.contains('dark'); btn.setAttribute('aria-label', d ? 'Passer au thème clair' : 'Passer au thème sombre'); btn.setAttribute('aria-pressed', d); };
  btn.onclick = () => {
    const d = document.documentElement.classList.toggle('dark');
    try { localStorage.setItem('onepixel-theme', d ? 'dark' : 'light'); } catch { /* navigation privée */ }
    btn.classList.remove('spin'); void btn.offsetWidth; btn.classList.add('spin');
    sync();
  };
  sync();
})();
