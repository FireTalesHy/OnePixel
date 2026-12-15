// Site de présentation de ONE PIXEL : réutilise le moteur et le rendu du jeu (dossier play/).
import { RARITIES, RARITY_BY_ID, tierOf, gradAt } from '../play/src/data/rarities.js';
import { WORLDS, WORLD_BY_ID } from '../play/src/data/worlds.js';
import { SPECIES, speciesOf } from '../play/src/data/species.js';
import { ANOMALIES } from '../play/src/data/extras.js';
import { Game, defaultSave, ALL, WORLD_SIZE } from '../play/src/core/game.js';
import { pixelCanvas, startPixelLoop, drawMosaic, drawPixel } from '../play/src/render/pixelArt.js';
import { FX, TIER_COLORS, TIER_PALETTES } from '../play/src/render/fx.js';
import * as online from '../play/src/online.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = (n) => Math.round(n).toLocaleString('fr-FR');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const it = (id, extra = {}) => ({ sp: ALL[id], effect: 'none', anomaly: '', stage: 1, ...extra });
const pill = (rid) => `<span data-r="${rid}"><span class="rar">${RARITY_BY_ID[rid].name}</span></span>`;
const pick = (a) => a[Math.floor(Math.random() * a.length)];

startPixelLoop(() => reduced);
const fx = new FX($('#fx'));

// ---------- fond : pixels qui dérivent ----------
(() => {
  const cv = $('#bg'), ctx = cv.getContext('2d');
  const cols = ['#ff3df2', '#21e6ff', '#8a3dff', '#ffd23f', '#5cff9d', '#ff4d6d'];
  const parts = Array.from({ length: 60 }, () => ({ x: Math.random(), y: Math.random(), s: 2 + Math.random() * 5, v: 0.00004 + Math.random() * 0.00014, a: 0.06 + Math.random() * 0.25, ph: Math.random() * 6.28, c: pick(cols) }));
  const loop = (now) => {
    if (!document.hidden && !reduced) {
      const W = (cv.width = innerWidth), H = (cv.height = innerHeight), sc = scrollY * 0.00005;
      for (const p of parts) {
        p.y -= p.v * 16; if (p.y < -0.02) { p.y = 1.02; p.x = Math.random(); }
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
demo.bonus = 5;
(() => {
  const stage = $('#demo-stage'), strip = $('#demo-strip'), res = $('#demo-result'), btn = $('#demo-gen'), log = $('#demo-log');
  const ctx = strip.getContext('2d');
  const cache = new Map();
  const tile = (id, s) => {
    const k = id + s;
    if (!cache.has(k)) { const c = document.createElement('canvas'); c.width = c.height = s * 2; drawPixel(c.getContext('2d'), s, s, s * 2, it(id), 0.6, { still: true }); cache.set(k, c); }
    return cache.get(k);
  };
  const filler = () => { const w = [40, 26, 15, 9, 5, 3, 1.2, 0.8]; let r = Math.random() * 100, t = 0; while ((r -= w[t]) > 0 && t < 7) t++; return pick(speciesOf('city', RARITIES[t].id)).id; };
  let busy = false;
  const go = () => {
    if (busy) return;
    busy = true; btn.disabled = true;
    btn.classList.remove('press'); void btn.offsetWidth; btn.classList.add('press');
    const r = demo.add(demo.rollOne());
    const T = 92, STEP = T + 12, LAND = 26;
    const list = Array.from({ length: LAND + 6 }, filler); list[LAND] = r.id;
    if (Math.random() < 0.5) list[LAND + 1] = pick(speciesOf('city', RARITIES[Math.min(7, r.tier + 3)].id)).id;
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
        ctx.fillStyle = RARITY_BY_ID[ALL[list[j]].rarity].color; ctx.fillRect(x + 8, T + 16, T - 16, 4);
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
    const sp = ALL[r.id];
    res.innerHTML = '';
    res.append(pixelCanvas(it(r.id, { effect: r.effect, anomaly: r.anomaly }), 150, { animate: true }));
    res.append(h(`<div class="nm">${esc(sp.name)}</div>`), h(pill(sp.rarity)));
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

// ---------- bande de pixels ----------
(() => {
  const pool = SPECIES.filter((_, i) => i % 3 === 0);
  for (const [id, n] of [['mq1', 26], ['mq2', 26]]) {
    const row = $(`#${id}`), chosen = Array.from({ length: n }, () => pick(pool));
    for (const sp of [...chosen, ...chosen]) { const c = pixelCanvas(it(sp.id), 70); c.title = `${sp.name} · ${RARITY_BY_ID[sp.rarity].name}`; row.append(c); }
  }
})();

// ---------- étapes ----------
(() => {
  const rare = (r, extra = true) => SPECIES.find((s) => s.rarity === r && s.extra === extra);
  const arts = {
    gen: [pixelCanvas(it(rare('legendary').id, { effect: 'particles' }), 110, { animate: true })],
    col: [rare('rare'), rare('epic', false), rare('uncommon')].map((s) => pixelCanvas(it(s.id), 64, { animate: true })),
    fuse: [pixelCanvas(it('fusion-magma', { effect: 'aura' }), 110, { animate: true })],
    evo: [pixelCanvas(it(rare('mythic').id, { stage: 4 }), 110, { animate: true })],
  };
  $$('[data-px]').forEach((el) => el.append(...arts[el.dataset.px]));
})();

// ---------- raretés ----------
(() => {
  const box = $('#rarities');
  const texts = ['La base de ta collection.', 'Déjà un petit frisson.', 'Halo bleu et étoiles.', 'Éclairs et écran qui tremble.', 'Pluie de pièces d\'or.', 'Rayons arc-en-ciel.', 'Lumière blanche et plumes.', 'Saut hyperspatial.'];
  RARITIES.forEach((r, i) => {
    const sp = SPECIES.filter((s) => s.rarity === r.id)[i % 3] || SPECIES.find((s) => s.rarity === r.id);
    const c = h(`<article class="rcard reveal tilt ${i >= 4 ? 'anim' : ''}" data-r="${r.id}" style="transition-delay:${i * 60}ms">
      <div class="px"></div>${pill(r.id).replace('<span data-r', '<span data-x')}<div class="odds">${i === 0 ? '1 sur 2' : `1 sur ${fmt(r.odds)}`}</div>
      <div class="sub2">${texts[i]}</div><div class="eg">ex. ${esc(sp.name)}</div></article>`);
    c.querySelector('.px').append(pixelCanvas(it(sp.id, { effect: i >= 3 ? 'glow' : 'none' }), 110, { animate: true }));
    box.append(c);
  });
})();

// ---------- mondes ----------
(() => {
  const tabs = $('#world-tabs'), body = $('#world-body');
  let raf = 0;
  const show = (w) => {
    $$('button', tabs).forEach((b) => b.classList.toggle('on', b.dataset.w === w.id));
    const list = SPECIES.filter((s) => s.world === w.id);
    const best = ['transcendent', 'divine', 'mythic', 'legendary', 'epic', 'rare'].map((r) => list.find((s) => s.rarity === r)).filter(Boolean);
    const u = w.unlock;
    body.style.setProperty('--wa', w.accent);
    body.innerHTML = `<canvas class="wmosaic" width="420" height="300"></canvas>
      <div class="winfo"><h3>${w.icon} ${esc(w.name)}</h3><p class="wdesc">${esc(w.desc)} ${WORLD_SIZE[w.id]} pixels à découvrir.</p>
      <div class="wtypes">${[...w.types, ...w.extraTypes].map((t) => `<span>${esc(t.name)}</span>`).join('')}</div>
      <div class="wsamples"></div>
      <p class="wunlock">${u ? `🔒 S'ouvre avec 20 pixels de ${esc(WORLD_BY_ID[u.world].name)}${u.recipes ? ` et ${u.recipes} recettes de fusion` : ''}.` : '🔓 Ouvert dès le départ.'}</p></div>`;
    body.parentElement.style.setProperty('--wa', w.accent);
    best.forEach((s) => { const c = pixelCanvas(it(s.id), 62, { animate: true }); c.title = `${s.name} · ${RARITY_BY_ID[s.rarity].name}`; body.querySelector('.wsamples').append(c); });
    const ctx = body.querySelector('canvas').getContext('2d');
    const order = list.map((s) => s.id).sort(() => Math.random() - 0.5), t0 = performance.now();
    cancelAnimationFrame(raf);
    const loop = (now) => {
      const k = ((now - t0) / 6000) % 1.25, found = new Set(order.slice(0, Math.floor(Math.min(1, k) * order.length)));
      drawMosaic(ctx, 420, 300, w, list, (id) => found.has(id), reduced ? 0 : now / 1000);
      if (body.isConnected) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  };
  WORLDS.forEach((w, i) => {
    const b = h(`<button role="tab" data-w="${w.id}" style="--wa:${w.accent}">${w.icon} ${esc(w.name)}</button>`);
    b.onclick = () => show(w);
    tabs.append(b);
    if (!i) show(w);
  });
})();

// ---------- fusion ----------
(() => {
  const box = $('#recipes');
  const red = SPECIES.filter((s) => s.group === 'rouge').slice(0, 3);
  const elec = SPECIES.filter((s) => s.tag === 'electrique').slice(0, 2);
  const rows = [
    { ings: red.map((s) => [it(s.id), s.name]), res: 'fusion-magma' },
    { ings: [[it('fusion-magma'), 'Pixel de Magma'], [it('fusion-glace'), 'Pixel de Glace']], res: 'fusion-vapeur' },
    { ings: [[it(elec[0].id), elec[0].name], [it(elec[1].id), elec[1].name], [it(elec[0].id, { anomaly: 'chroma' }), 'Anomalie chromatique']], res: 'fusion-tesla' },
  ];
  rows.forEach((r, i) => {
    const row = h(`<div class="recipe glass reveal" style="transition-delay:${i * 90}ms"></div>`);
    r.ings.forEach(([item, name], k) => {
      if (k) row.append(h('<span class="op">+</span>'));
      const d = h(`<div class="ing"><span>${esc(name)}</span></div>`);
      d.prepend(pixelCanvas(item, 72, { animate: !!item.anomaly }));
      row.append(d);
    });
    row.append(h('<span class="op">=</span>'));
    const sp = ALL[r.res];
    const res = h(`<div class="res" data-r="${sp.rarity}"><span>${esc(sp.name)}</span>${pill(sp.rarity)}</div>`);
    res.prepend(pixelCanvas(it(r.res, { effect: 'aura' }), 100, { animate: true }));
    row.append(res);
    box.append(row);
  });
})();

// ---------- anomalies ----------
(() => {
  const box = $('#anoms');
  const base = SPECIES.filter((s) => s.extra && s.rarity === 'rare');
  ANOMALIES.forEach((a, i) => {
    const c = h(`<article class="anom glass reveal tilt" style="transition-delay:${i * 50}ms"><div class="px"></div><h3>${esc(a.name)}</h3><p>${esc(a.desc)}</p></article>`);
    c.querySelector('.px').append(pixelCanvas(it(base[i * 3 % base.length].id, { anomaly: a.id }), 96, { animate: true }));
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
        const sp = e.bestId && ALL[e.bestId];
        const val = b.id === 'rarest' ? (sp ? `${esc(sp.name)} ${pill(sp.rarity)}` : '—') : esc(b.unit(e));
        const li = h(`<li style="animation-delay:${i * 50}ms"><b>${esc(e.name)}</b><span class="val">${val}</span></li>`);
        if (sp) li.querySelector('b').before(pixelCanvas(it(sp.id), 34));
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
  online.community().then((c) => {
    $('#comm-bar').style.width = `${Math.min(100, (c.total / c.goal) * 100)}%`;
    $('#comm-txt').textContent = `Cette semaine : ${fmt(c.total)} / ${fmt(c.goal)} générations${c.total >= c.goal ? ' · objectif atteint !' : ''}`;
  }).catch(() => { $('#comm-txt').textContent = 'Le compteur de la semaine s\'affiche dans le jeu.'; });
})();

// ---------- appel final ----------
$('#final-px').append(pixelCanvas(it(SPECIES.find((s) => s.rarity === 'transcendent' && s.extra).id, { effect: 'orbit', stage: 4 }), 160, { animate: true }));

watchReveal();
tilt();
