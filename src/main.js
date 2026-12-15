import { RARITIES, RARITY_BY_ID, tierOf, oddsLabel, gradAt } from './data/rarities.js';
import { WORLDS, WORLD_BY_ID } from './data/worlds.js';
import { SPECIES, speciesOf } from './data/species.js';
import { EFFECTS, EFFECT_BY_ID, ANOMALIES, ANOMALY_BY_ID, DAILY_PIXELS, DAILY_CHANCE, RECIPES, STAGES } from './data/extras.js';
import { UPGRADES, upgradeCost, BADGES, HUNT_GROUPS, HUNT_GOAL, COMMUNITY_GOAL } from './data/meta.js';
import { Game, validateSave, ALL, WORLD_MILESTONES, WORLD_SIZE, isWeekend, weekKey, xpNeed, comboMult, LUCKY_EVERY, SUPER_EVERY, COMBO_WINDOW } from './core/game.js';
import { pixelCanvas, startPixelLoop, drawMosaic, drawPixel } from './render/pixelArt.js';
import { FX, TIER_COLORS, TIER_PALETTES } from './render/fx.js';
import { sfx, sound } from './audio.js';
import * as online from './online.js';

const KEY = 'onepixel-save-v1';
const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = (n) => Math.floor(n).toLocaleString('fr-FR');
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };

// ---------- sauvegarde ----------
let raw = null;
try { raw = JSON.parse(localStorage.getItem(KEY)); } catch { /* sauvegarde illisible : on repart de zéro */ }
const game = new Game(validateSave(raw));
const S = game.s;
online.ensureIdentity(S);
sound.on = S.settings.sound;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* stockage plein ou privé */ } };
setInterval(save, 5000);
addEventListener('visibilitychange', () => document.hidden && save());
addEventListener('pagehide', save);
setInterval(() => { if (!document.hidden) S.stats.playtime += 1; }, 1000);

const GROUP_NAMES = { rouge: 'rouge', bleu: 'bleu', vert: 'vert', jaune: 'jaune', violet: 'violet', rose: 'rose', blanc: 'blanc', orange: 'orange', noir: 'noir' };
const TAG_NAMES = { electrique: 'électrique', corrompu: 'corrompu', tech: 'tech', lumiere: 'de lumière', froid: 'froid', cristal: 'de cristal', chaud: 'brûlant', toxique: 'toxique', vide: 'du vide', cosmique: 'cosmique', ancien: 'ancien', mystere: 'mystérieux' };
const needText = (n) => n.group ? `un pixel ${GROUP_NAMES[n.group]}` : n.tag ? `un pixel ${TAG_NAMES[n.tag] || n.tag}` : n.species ? ALL[n.species].name
  : n.fusion ? ALL[n.fusion].name : n.anomaly ? `une anomalie ${ANOMALY_BY_ID[n.anomaly].name.toLowerCase()}` : n.rarity ? `un pixel ${RARITY_BY_ID[n.rarity].name} ou mieux` : '?';
const rarityTag = (id) => `<span class="rar" data-r="${id}">${RARITY_BY_ID[id].name}</span>`;
const item = (id, extra = {}) => ({ sp: ALL[id], effect: 'none', anomaly: '', stage: S.pixels[id]?.stage || 1, ...extra });
const bestEffect = (id) => { const e = S.pixels[id]?.effects || {}; return Object.keys(e).filter((k) => k !== 'none').sort((a, b) => EFFECTS.findIndex((x) => x.id === b) - EFFECTS.findIndex((x) => x.id === a))[0] || 'none'; };

// ---------- interface commune ----------
function toast(msg, cls = '') {
  const t = h(`<div class="toast ${cls}">${msg}</div>`);
  $('#toasts').append(t);
  setTimeout(() => t.remove(), 4200);
}
function header() {
  if (!holding) setCredits(S.credits);
  levelUI();
  $('#frags').textContent = fmt(S.frags[S.world]);
  $('#frag-chip').title = `Fragments de ${WORLD_BY_ID[S.world].name}`;
  $('#btn-sound').textContent = S.settings.sound ? '🔊' : '🔇';
  const w = WORLD_BY_ID[S.world];
  document.documentElement.style.setProperty('--accent', w.accent);
  const evolvable = Object.keys(S.pixels).some((id) => game.canEvolve(id));
  setDot('col', evolvable);
  const d = S.daily;
  setDot('events', !(d.hunt?.done) && d.hunt?.n > 0 || false);
  setDot('shop', UPGRADES.some((u) => game.lvl(u.id) < u.max && S.credits >= upgradeCost(u, game.lvl(u.id))));
}
function setDot(tab, on) {
  const b = $(`.tabs [data-tab=${tab}]`);
  const d = b.querySelector('.dot');
  if (on && !d) b.append(h('<i class="dot"></i>')); else if (!on && d) d.remove();
}
function modal(content) {
  const m = $('#modal');
  m.innerHTML = '';
  const d = h('<div class="dialog" role="dialog" aria-modal="true"><button class="btn small close" aria-label="Fermer">✕</button></div>');
  d.append(content);
  m.append(d); m.hidden = false;
  d.querySelector('.close').onclick = closeModal;
  m.onclick = (e) => { if (e.target === m) closeModal(); };
}
function closeModal() { $('#modal').hidden = true; $('#modal').innerHTML = ''; }
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (!$('#reveal').hidden) closeReveal(); else closeModal(); }
  if (e.code === 'Space' && tab === 'gen' && $('#modal').hidden && $('#reveal').hidden && e.target === document.body) { e.preventDefault(); doGenerate(); }
});


// =====================================================================
// SENSATIONS : niveaux, rolls bonus, combo, pièces, chiffres flottants, bannières, fond animé
// =====================================================================
let holding = false;            // pendant le tirage : on retient les crédits et les célébrations (pas de spoiler)
const held = [];
let shownCredits = S.credits, creditTween = 0;
function setCredits(target, ms = 650) {
  cancelAnimationFrame(creditTween);
  const from = shownCredits, t0 = performance.now(), el = $('#credits');
  if (!el) return;
  if (Math.abs(target - from) < 1 || S.settings.reduced) { shownCredits = target; el.textContent = fmt(target); return; }
  const step = (now) => {
    const k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3);
    shownCredits = from + (target - from) * e;
    el.textContent = fmt(shownCredits);
    if (k < 1) creditTween = requestAnimationFrame(step);
  };
  creditTween = requestAnimationFrame(step);
}
function bump(el) { if (!el) return; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
function levelUI() {
  const need = xpNeed(S.level);
  const n = $('#lvl-n'), bar = $('#xp-bar');
  if (n) n.textContent = S.level;
  if (bar) bar.style.width = `${Math.min(100, (S.xp / need) * 100)}%`;
  const c = $('#lvl'); if (c) c.title = `Niveau ${S.level} · ${S.xp} / ${need} XP`;
}

// couche d'effets plein écran (au-dessus de tout, ne bloque pas les clics)
const gfx = new FX($('#fxlayer'));

/** Texte qui s'envole depuis un point de l'écran. */
function floater(x, y, html, cls = '', delay = 0) {
  const el = h(`<div class="floater ${cls}" style="left:${x}px;top:${y}px;animation-delay:${delay}s">${html}</div>`);
  document.body.append(el);
  setTimeout(() => el.remove(), 1600 + delay * 1000);
}
/** Pièces qui volent du résultat jusqu'au compteur de crédits. */
function coins(fromEl, n, done) {
  const to = $('#credits')?.closest('.chip');
  if (!fromEl || !to || S.settings.reduced) { done?.(); return; }
  const a = fromEl.getBoundingClientRect(), b = to.getBoundingClientRect();
  let left = n;
  for (let i = 0; i < n; i++) {
    const c = h('<i class="coin">◆</i>');
    const sx = a.left + a.width / 2 + (Math.random() - 0.5) * 50, sy = a.top + a.height / 2 + (Math.random() - 0.5) * 30;
    c.style.left = `${sx}px`; c.style.top = `${sy}px`;
    document.body.append(c);
    const dx = b.left + 18 - sx, dy = b.top + b.height / 2 - sy, mid = (Math.random() - 0.5) * 160;
    const anim = c.animate([
      { transform: 'translate(0,0) scale(.4)', opacity: 0 },
      { transform: `translate(${dx * 0.3 + mid}px, ${dy * 0.3 - 60}px) scale(1.25)`, opacity: 1, offset: 0.35 },
      { transform: `translate(${dx}px, ${dy}px) scale(.7)`, opacity: 1 },
    ], { duration: 650 + Math.random() * 250, delay: i * 45, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'backwards' });
    anim.onfinish = () => { c.remove(); sfx.coin(i); bump(to); if (--left === 0) done?.(); };
  }
}
/** Bannière plein écran (niveau, monde débloqué, roll bonus…). Elles passent l'une après l'autre. */
const bannerQ = [];
let bannerOn = false;
function banner(o) { bannerQ.push(o); if (!bannerOn) nextBanner(); }
function nextBanner() {
  const o = bannerQ.shift();
  if (!o) { bannerOn = false; return; }
  bannerOn = true;
  const el = h(`<div class="banner ${o.cls || ''}" ${o.rid ? `data-r="${o.rid}"` : ''}><div class="b-ico">${o.icon || ''}</div><div class="b-title">${o.title}</div>${o.sub ? `<div class="b-sub">${o.sub}</div>` : ''}</div>`);
  document.body.append(el);
  o.fx?.();
  const dur = o.dur || 1900;
  setTimeout(() => el.classList.add('out'), dur);
  setTimeout(() => { el.remove(); nextBanner(); }, dur + 400);
}
function confetti(n = 1) {
  gfx.rain({ dur: 1.6 * n, rate: 110, colors: ['#ff3df2', '#21e6ff', '#ffd23f', '#5cff9d', '#ff4d6d', '#8a6bff'], size: [4, 8], sway: 2 });
}
function celebrate(type, d) {
  if (type === 'level') {
    sfx.levelup();
    banner({ icon: '⬆️', title: `NIVEAU ${d.level} !`, sub: `+${fmt(d.reward)} ◆`, cls: 'lvlup', fx: () => { confetti(); gfx.burst({ x: innerWidth / 2, y: innerHeight * 0.32, n: 140, colors: ['#ffd23f', '#fff', '#ff3df2', '#21e6ff'], speed: [3, 12], shape: 'star', glow: true }); gfx.ring({ x: innerWidth / 2, y: innerHeight * 0.32, color: '#ffd23f', r1: 420, width: 12 }); } });
    bump($('#lvl'));
  }
  if (type === 'world') { const w = WORLD_BY_ID[d.id]; sfx.badge(); banner({ icon: w.icon, title: 'NOUVEAU MONDE !', sub: w.name, cls: 'world', dur: 2400, fx: () => { confetti(1.5); gfx.flash({ color: w.accent, alpha: 0.35 }); } }); }
  if (type === 'milestone') banner({ icon: '🧱', title: `${WORLD_BY_ID[d.world].name} : ${d.pct}\u00a0%`, sub: `+${fmt(d.credits)} ◆ · chance +${Math.round(d.luck * 100)} % pour toujours`, cls: 'mile', fx: () => confetti() });
  if (type === 'badge') { const b = BADGES.find((x) => x.id === d.id); toast(`<span class="t-ico">${b.icon}</span> Badge débloqué : <b>${b.name}</b><br><span class="small muted">${b.desc}</span>`, 'gold badge-t'); sfx.badge(); }
  if (type === 'hunt') { toast(`🎯 Chasse aux couleurs réussie ! +400 ◆ et +40 ✦`, 'gold'); confetti(0.6); }
  if (type === 'fusionChallenge') { toast('⚗️ Défi de fusion du jour réussi ! +800 ◆', 'gold'); confetti(0.6); }
}
game.on((type, d) => { if (holding) held.push([type, d]); else celebrate(type, d); });
function release() { holding = false; while (held.length) celebrate(...held.shift()); }

/** Annonce d'un roll bonus avant le tirage. */
function rollAnnounce(kind) {
  if (!kind) return;
  if (kind === 'super') {
    sfx.superroll();
    banner({ icon: '🌈', title: 'SUPER ROLL', sub: 'Chance ×10 sur ce tirage !', cls: 'super', dur: 1300, fx: () => { gfx.flash({ color: '#fff', alpha: 0.6 }); gfx.rays({ x: innerWidth / 2, y: innerHeight * 0.32, rainbow: true, n: 18, len: 900, life: 1.8 }); confetti(0.7); } });
  } else {
    sfx.lucky();
    banner({ icon: '🍀', title: 'ROLL CHANCEUX', sub: 'Chance ×2 sur ce tirage', cls: 'lucky', dur: 900, fx: () => gfx.burst({ x: innerWidth / 2, y: innerHeight * 0.3, n: 60, colors: ['#5cff9d', '#b6ff6e', '#fff'], shape: 'star', glow: true }) });
  }
}
/** Compteurs du bouton : pastilles jusqu'au prochain roll chanceux, barre du super roll, combo. */
function rollMeter() {
  const box = $('#meter');
  if (!box) return;
  const n = S.rolls % LUCKY_EVERY, kind = game.nextRollKind(), toSuper = SUPER_EVERY - (S.rolls % SUPER_EVERY);
  box.innerHTML = `<div class="pips10">${Array.from({ length: LUCKY_EVERY }, (_, i) => `<i class="${i < n ? 'on' : ''} ${i === LUCKY_EVERY - 1 ? 'gold' : ''}"></i>`).join('')}</div>
    <div class="meter-txt">${kind === 'super' ? '<b class="rb">SUPER ROLL PRÊT · ×10</b>' : kind === 'lucky' ? '<b class="gl">ROLL CHANCEUX PRÊT · ×2</b>' : `Roll chanceux dans ${LUCKY_EVERY - n}`} · Super roll dans ${toSuper}</div>`;
  const b = $('#btn-gen');
  if (b) { b.classList.toggle('lucky', kind === 'lucky'); b.classList.toggle('super', kind === 'super'); }
}
let comboTimer = 0;
function comboUI() {
  const el = $('#combo');
  if (!el) return;
  const c = S.combo, m = comboMult(c);
  el.classList.toggle('on', c > 0);
  el.classList.toggle('hot', c >= 20);
  el.classList.toggle('max', c >= 50);
  el.innerHTML = c > 0 ? `<span class="fire">🔥</span><b>COMBO ${c}</b><span>crédits ×${m.toFixed(2).replace('.', ',')}</span><i class="drain"></i>` : '';
  const d = el.querySelector('.drain');
  if (d) { d.style.animationDuration = `${COMBO_WINDOW}ms`; }
  bump(el);
  clearTimeout(comboTimer);
  comboTimer = setTimeout(() => { if (performance.now() && Date.now() - S.lastRoll >= COMBO_WINDOW && !busy) { S.combo = 0; comboUI(); } }, COMBO_WINDOW + 50);
}
/** Récompenses visibles après le tirage : chiffres flottants, pièces, halo de bord d'écran. */
function rewardFx(res) {
  const cards = [...document.querySelectorAll('#result .res-card')];
  let pending = 0;
  res.forEach((r, i) => {
    const c = cards[i]; if (!c) return;
    const rc = c.getBoundingClientRect(), x = rc.left + rc.width / 2, y = rc.top + 20;
    floater(x, y, `+${fmt(r.value)} ◆`, 'f-cred', i * 0.06);
    floater(x + 30, y + 26, `+${r.xp} XP`, 'f-xp', 0.15 + i * 0.06);
    if (r.isNew) c.append(h('<div class="stamp">NOUVEAU !</div>'));
    pending++;
    coins(c, Math.min(14, 2 + r.tier * 3), () => { if (--pending === 0) { setCredits(S.credits); levelUI(); } });
  });
  if (!pending) { setCredits(S.credits); levelUI(); }
  const top = Math.max(...res.map((r) => r.tier));
  if (top >= 2) {
    const v = $('#vignette');
    v.style.setProperty('--rc', TIER_COLORS[top]);
    v.classList.remove('pulse'); void v.offsetWidth; v.classList.add('pulse');
  }
}
/** Bouton qui s'écrase, onde et étincelles au clic. */
function pressFx() {
  const b = $('#btn-gen'); if (!b) return;
  b.classList.remove('press'); void b.offsetWidth; b.classList.add('press');
  const r = b.getBoundingClientRect();
  gfx.burst({ x: r.left + r.width / 2, y: r.top + r.height / 2, n: 18, colors: ['#fff', getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#ff3df2'], speed: [2, 6], size: [2, 4], life: [0.3, 0.6], gravity: 0.05 });
  gfx.ring({ x: r.left + r.width / 2, y: r.top + r.height / 2, color: '#fff', r0: 30, r1: 140, width: 4, life: 0.4 });
}

// fond : pixels qui dérivent lentement, aux couleurs du monde
(function background() {
  const cv = $('#bg'), ctx = cv.getContext('2d');
  const parts = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), s: 2 + Math.random() * 5, v: 0.00004 + Math.random() * 0.00012, a: 0.06 + Math.random() * 0.22, ph: Math.random() * 6.28, k: Math.random() }));
  const loop = (now) => {
    if (!document.hidden && !S.settings.reduced) {
      const W = (cv.width = innerWidth), H = (cv.height = innerHeight);
      const w = WORLD_BY_ID[S.world];
      const cols = [w.accent, ...w.colors.slice(0, 5).map((c) => c.hex)];
      for (const p of parts) {
        p.y -= p.v * 16; if (p.y < -0.02) { p.y = 1.02; p.x = Math.random(); }
        ctx.globalAlpha = p.a * (0.6 + 0.4 * Math.sin(now / 900 + p.ph));
        ctx.fillStyle = cols[Math.floor(p.k * cols.length)];
        ctx.fillRect(p.x * W + Math.sin(now / 2000 + p.ph) * 12, p.y * H, p.s, p.s);
      }
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
})();

// ---------- onglets ----------
let tab = 'gen';
const VIEWS = { gen: viewGen, col: viewCol, fuse: viewFuse, worlds: viewWorlds, events: viewEvents, shop: viewShop, profile: viewProfile, lb: viewLb };
$('#tabs').onclick = (e) => { const b = e.target.closest('button[data-tab]'); if (b) go(b.dataset.tab); };
$('#btn-sound').onclick = () => { S.settings.sound = sound.on = !S.settings.sound; header(); };
function go(t) {
  tab = t;
  for (const b of document.querySelectorAll('.tabs button')) b.classList.toggle('on', b.dataset.tab === t);
  render();
  scrollTo({ top: 0 });
}
function render() {
  const v = $('#view');
  v.innerHTML = '';
  v.append(VIEWS[tab]());
  header();
}

// =====================================================================
// GÉNÉRATEUR
// =====================================================================
let busy = false, autoTimer = 0, lastResults = [];
function viewGen() {
  const w = WORLD_BY_ID[S.world];
  const el = h(`<div class="gen">
    <section class="panel stage">
      <canvas class="stage-fx"></canvas>
      <div class="world-line"><span class="tag">${w.icon} ${w.name}</span><span class="muted small" id="luck-line"></span></div>
      <div class="result" id="result"></div>
      <div class="gen-controls">
        <button class="btn primary gen-btn" id="btn-gen"><span class="gb-label">GÉNÉRER</span><i class="cool"></i></button>
      </div>
      <div class="combo" id="combo"></div>
      <div class="meter" id="meter"></div>
      <div class="gen-controls">
        ${game.lvl('auto') ? `<label class="switch"><input type="checkbox" id="auto" ${S.auto ? 'checked' : ''}> Auto-générateur</label>` : ''}
        <label class="switch" title="Les pixels défilent avant de s'arrêter sur ton résultat"><input type="checkbox" id="spin" ${S.settings.spin ? 'checked' : ''}> Tirage animé</label>
        <span class="muted small">Espace pour générer · ${game.perRoll()} pixel${game.perRoll() > 1 ? 's' : ''} par génération</span>
      </div>
    </section>
    <aside class="panel">
      <h3 style="margin-top:0">Chances actuelles</h3>
      <div class="odds" id="odds"></div>
      <h3>Défis du jour</h3>
      <div id="mini-goals"></div>
      <h3>Derniers pixels</h3>
      <div class="history" id="history"></div>
    </aside>
  </div>`);
  const odds = el.querySelector('#odds');
  for (const r of RARITIES) {
    const o = game.oddsOf(r.id);
    odds.append(h(`<div data-r="${r.id}"><b class="rtxt">${r.name}</b><span>${r.id === 'common' ? '1 / 2' : oddsLabel(Math.max(1, Math.round(o)))}</span></div>`));
  }
  const L = game.luck();
  el.querySelector('#luck-line').textContent = `Chance ×${L.toFixed(2).replace('.', ',')}${isWeekend() ? ' · Lucky Weekend ×2' : ''}`;
  el.querySelector('#mini-goals').append(...miniGoals());
  const hist = el.querySelector('#history');
  for (const x of S.history.slice(0, 24)) { const c = pixelCanvas(item(x.id, { effect: x.e, anomaly: x.a }), 36); c.title = ALL[x.id].name; hist.append(c); }
  el.querySelector('#btn-gen').onclick = doGenerate;
  const auto = el.querySelector('#auto');
  if (auto) auto.onchange = () => { S.auto = auto.checked; scheduleAuto(); };
  el.querySelector('#spin').onchange = (e) => { S.settings.spin = e.target.checked; };
  queueMicrotask(() => { rollMeter(); comboUI(); });
  queueMicrotask(() => showResults(lastResults, false));
  return el;
}

function miniGoals() {
  const d = S.daily, g = HUNT_GROUPS.find((x) => x.id === d.hunt.group);
  return [
    h(`<div class="goal-mini"><span>🎯</span><span>Pixels ${g.name}</span><div class="bar"><i style="width:${Math.min(100, (d.hunt.n / HUNT_GOAL) * 100)}%;background:${g.hex}"></i></div><b>${d.hunt.done ? '✔' : `${d.hunt.n}/${HUNT_GOAL}`}</b></div>`),
    h(`<div class="goal-mini"><span>⚗️</span><span class="grow">Fusion : ${d.fusion.done || S.recipes.includes(d.fusion.recipe) ? ALL[d.fusion.recipe].name : '???'}</span><b>${d.fusion.done ? '✔' : '…'}</b></div>`),
    h(`<div class="goal-mini"><span>📅</span><span class="grow">${ALL[d.dailyId].name}</span><b>${S.dailyFound.includes(d.dailyId) ? '✔' : '1/300'}</b></div>`),
  ];
}

function showResults(res, fresh = true) {
  const box = $('#result');
  if (!box) return;
  box.innerHTML = '';
  if (!res.length) { box.append(h('<div class="muted">Un seul pixel peut tout changer.</div>')); return; }
  const multi = res.length > 1;
  for (const r of res) {
    const c = h(`<div class="res-card ${multi ? 'multi' : ''}" data-r="${r.rarity}"></div>`);
    c.append(pixelCanvas(item(r.id, { effect: r.effect, anomaly: r.anomaly }), multi ? 110 : 170, { animate: true }));
    const nm = r.anomaly === 'unreadable' ? scramble(ALL[r.id].name) : ALL[r.id].name;
    c.append(h(`<div class="nm">${esc(nm)}</div>`), h(`<div>${rarityTag(r.rarity)}${r.effect !== 'none' ? ` · <span class="small">${EFFECT_BY_ID[r.effect].name}</span>` : ''}</div>`));
    if (r.anomaly) c.append(h(`<div class="tag" style="color:#ff6bd5">⚠ Anomalie ${ANOMALY_BY_ID[r.anomaly].name}</div>`));
    if (fresh && r.isNew) c.append(h('<div class="new">NOUVEAU</div>'));
    c.style.cursor = 'pointer';
    c.onclick = () => openPixel(r.id);
    box.append(c);
  }
}
const scramble = (s) => [...s].map((ch) => (ch === ' ' ? ' ' : '▓▒░#%&@?'[Math.floor(Math.random() * 8)])).join('');

// ---------- tirage animé (roulette) ----------
const tileCache = new Map();
function tileImg(id, size, anomaly = '') {
  const k = `${id}|${size}|${anomaly}`;
  let c = tileCache.get(k);
  if (!c) {
    c = document.createElement('canvas');
    const dpr = Math.min(2, devicePixelRatio || 1);
    c.width = c.height = Math.round(size * dpr);
    drawPixel(c.getContext('2d'), c.width / 2, c.height / 2, c.width, { sp: ALL[id], effect: 'none', anomaly, stage: 1 }, 0.6, { still: true });
    tileCache.set(k, c);
    if (tileCache.size > 600) tileCache.delete(tileCache.keys().next().value);
  }
  return c;
}
const FILLER_W = [40, 26, 15, 9, 5, 3, 1.2, 0.8];
function filler(world) {
  let r = Math.random() * FILLER_W.reduce((a, b) => a + b, 0), t = 0;
  while ((r -= FILLER_W[t]) > 0 && t < 7) t++;
  const pool = speciesOf(WORLD_BY_ID[world] ? world : 'city', RARITIES[t].id);
  return pool[Math.floor(Math.random() * pool.length)].id;
}
const easeOut = (t, p) => 1 - Math.pow(1 - t, p);

/** Bandes de pixels qui défilent puis ralentissent sur le résultat : on voit le hasard à l'œuvre. */
function spin(res, done) {
  const box = $('#result');
  if (!box || !S.settings.spin || S.settings.reduced) return done();
  box.innerHTML = '';
  const multi = res.length > 1;
  const top = Math.max(...res.map((r) => r.tier));
  const T = multi ? 58 : 92, GAP = 10, STEP = T + GAP, LAND = 30;
  const width = Math.min(box.clientWidth || 600, multi ? 320 : 620);
  const base = Math.min(1100, Math.max(320, game.rollTime() * 850));
  const extra = (top >= 2 ? 450 : 0) + (top >= 4 ? 700 : 0);
  let skip = false, left = res.length, lastTick = 0;
  box.onclick = () => { skip = true; };
  res.forEach((r, i) => {
    const strip = Array.from({ length: LAND + 6 }, () => filler(S.world));
    strip[LAND] = r.id;
    if (Math.random() < 0.45) strip[LAND + 1] = speciesOf(WORLD_BY_ID[S.world] ? S.world : 'city', RARITIES[Math.min(7, r.tier + 2 + Math.floor(Math.random() * 3))].id)[0]?.id || strip[LAND + 1]; // « presque ! »
    if (Math.random() < 0.35) strip[LAND - 1] = speciesOf(S.world, RARITIES[Math.min(7, r.tier + 3)].id)[0]?.id || strip[LAND - 1];
    const wrap = h(`<div class="spinner" style="width:${width}px"><canvas></canvas><i class="mark"></i></div>`);
    box.append(wrap);
    const cv = wrap.querySelector('canvas'), ctx = cv.getContext('2d');
    const dpr = Math.min(2, devicePixelRatio || 1), H = T + 26;
    cv.width = width * dpr; cv.height = H * dpr; cv.style.height = `${H}px`;
    const dur = base + extra + i * 160, t0 = performance.now();
    const final = LAND * STEP;
    let lastIdx = -1;
    const frame = (now) => {
      const k = skip ? 1 : Math.min(1, Math.max(0, (now - t0) / dur));
      const pos = final * easeOut(k, top >= 2 ? 5 : 4) + (k < 1 && top >= 4 ? Math.sin(k * 40) * (1 - k) * 4 : 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, H);
      const off = width / 2 - T / 2 - pos;
      const idx = Math.max(0, Math.min(strip.length - 1, Math.round(pos / STEP)));
      for (let j = Math.max(0, idx - 6); j < Math.min(strip.length, idx + 7); j++) {
        const x = off + j * STEP, sp = ALL[strip[j]];
        const center = j === idx;
        ctx.globalAlpha = center ? 1 : 0.55;
        ctx.drawImage(tileImg(strip[j], T), x, 6, T, T);
        ctx.fillStyle = RARITY_BY_ID[sp.rarity].color;
        ctx.fillRect(x + 6, T + 12, T - 12, 4);
      }
      ctx.globalAlpha = 1;
      if (idx !== lastIdx) { lastIdx = idx; if (now - lastTick > 40 && !skip) { lastTick = now; sfx.tick(ALL[strip[Math.min(idx, strip.length - 1)]].rarity); } }
      if (k < 1) requestAnimationFrame(frame);
      else {
        wrap.classList.add('landed');
        wrap.style.setProperty('--rc', RARITY_BY_ID[r.rarity].color);
        if (--left === 0) { box.onclick = null; setTimeout(done, skip ? 0 : 140); }
      }
    };
    requestAnimationFrame(frame);
  });
}

// ---------- effets dans la zone du générateur ----------
let stageFX = null;
function ensureStageFX() {
  const cv = $('.stage-fx');
  if (!cv) return null;
  if (!stageFX || stageFX.cv !== cv) {
    stageFX?.stop();
    stageFX = new FX(cv);
    stageFX.onShake = (x, y) => { const st = $('.stage'); if (st) st.style.transform = x || y ? `translate(${x}px,${y}px)` : ''; };
  }
  return stageFX;
}
function stageEffects(res) {
  const fx = ensureStageFX();
  if (!fx || S.settings.reduced) return;
  fx.size();
  const base = fx.cv.getBoundingClientRect();
  const cards = [...document.querySelectorAll('#result .res-card')];
  res.forEach((r, i) => {
    const c = cards[i]?.querySelector('canvas')?.getBoundingClientRect();
    const x = c ? c.left - base.left + c.width / 2 : fx.cx, y = c ? c.top - base.top + c.height / 2 : fx.cy;
    const col = TIER_COLORS[r.tier], pal = TIER_PALETTES[r.tier], pc = ALL[r.id].color;
    if (r.tier === 0) fx.burst({ x, y, n: 14, colors: [pc, '#fff'], speed: [1, 3.5], life: [0.4, 0.8], size: [2, 3] });
    if (r.tier === 1) { fx.burst({ x, y, n: 30, colors: [...pal, pc, '#fff'], speed: [1.5, 5], size: [2, 4] }); fx.ring({ x, y, color: col, r1: 90, width: 4, life: 0.5 }); }
    if (r.tier === 2) {
      fx.flash({ color: col, alpha: 0.18 }).ring({ x, y, color: col, r1: 170, width: 8 }).ring({ x, y, color: '#fff', r1: 110, width: 3, delay: 0.08 });
      fx.burst({ x, y, n: 70, colors: [...pal, pc, '#fff'], speed: [2, 7], shape: 'star', size: [2, 5], glow: true });
    }
    if (r.tier >= 3) {
      fx.flash({ color: col, alpha: 0.35 }).shake(9);
      for (let k = 0; k < 3; k++) fx.ring({ x, y, color: k % 2 ? '#fff' : col, r1: 140 + k * 70, width: 9, delay: k * 0.1 });
      for (let k = 0; k < 4; k++) fx.bolt({ x1: x + (Math.random() - 0.5) * 300, y1: 0, x2: x, y2: y, color: col, delay: k * 0.07 });
      fx.burst({ x, y, n: 140, colors: [...pal, '#fff', pc], speed: [2, 10], shape: 'star', size: [2, 6], glow: true });
      fx.rays({ x, y, color: col, n: 10, len: 260, life: 1.4 });
    }
    if (r.isNew) fx.burst({ x, y: y - 20, n: 16, colors: ['#ffe14a', '#fff'], speed: [1, 3], gravity: -0.02, shape: 'star', size: [3, 6], life: [0.8, 1.3], glow: true });
    if (r.anomaly) { fx.glitch({ life: 0.9 }).burst({ x, y, n: 50, colors: ['#ff00b4', '#00ffd0', '#fff'], speed: [2, 7] }); }
  });
}

function doGenerate() {
  if (busy || !$('#reveal').hidden) return;
  busy = true;
  holding = true;
  pressFx();
  const res = game.generate();
  lastResults = res;
  const top = res.reduce((a, b) => (b.tier > a.tier || (b.anomaly && !a.anomaly) ? b : a), res[0]);
  header();
  rollAnnounce(res.kind);
  comboUI();
  const btn = $('#btn-gen');
  if (btn) btn.disabled = true;
  const t0 = performance.now(), cool = game.rollTime() * 1000;
  setTimeout(() => spin(res, () => {
    sfx.gen(top.tier);
    showResults(res);
    requestAnimationFrame(() => { stageEffects(res); rewardFx(res); });
    rollMeter();
    release();
    const big = top.tier >= 4 || top.newAnomaly || (top.tier >= 2 && top.isNew && top.tier === 3);
    if (big) setTimeout(() => reveal(top), top.tier >= 4 ? 250 : 120);
    setTimeout(() => {
      busy = false;
      const b = $('#btn-gen'); if (b) b.disabled = false;
      if (tab === 'gen') refreshAside();
      if (!big) scheduleAuto();
    }, Math.max(0, cool - (performance.now() - t0)));
  }), res.kind === 'super' ? 900 : res.kind === 'lucky' ? 350 : 0);
}
function refreshAside() {
  const hist = $('#history');
  if (!hist) return;
  hist.innerHTML = '';
  for (const x of S.history.slice(0, 24)) { const c = pixelCanvas(item(x.id, { effect: x.e, anomaly: x.a }), 36); c.title = ALL[x.id].name; hist.append(c); }
  $('#mini-goals').replaceChildren(...miniGoals());
}
function scheduleAuto() {
  clearTimeout(autoTimer);
  if (!S.auto || !game.lvl('auto')) return;
  autoTimer = setTimeout(() => {
    if (!busy && tab === 'gen' && $('#reveal').hidden && $('#modal').hidden && !document.hidden) doGenerate();
    else scheduleAuto();
  }, 120);
}

// ---------- grande révélation ----------
let overlayFX = null, revealState = null, onRevealClose = null;
function openOverlay(rc) {
  const el = $('#reveal');
  el.style.setProperty('--rc', rc);
  el.innerHTML = '<canvas class="burst"></canvas><div class="box"></div>';
  el.hidden = false;
  overlayFX?.stop();
  overlayFX = new FX(el.querySelector('canvas'));
  overlayFX.onShake = (x, y) => { const b = el.querySelector('.box'); if (b) b.style.transform = x || y ? `translate(${x}px,${y}px)` : ''; };
  return el.querySelector('.box');
}
const letters = (txt, rid, d0 = 0) => {
  const n = txt.length;
  return [...txt].map((ch, i) => `<span style="color:${rid ? gradAt(rid, n > 1 ? i / (n - 1) : 0.5) : '#ff6bd5'};animation-delay:${d0 + i * 0.05}s, ${0.8 + i * 0.07}s">${ch === ' ' ? '&nbsp;' : esc(ch)}</span>`).join('');
};

/** Révélation d'un pixel rare : montée de rareté palier par palier, puis explosion d'effets selon la rareté. */
function reveal(r) {
  clearTimeout(autoTimer);
  const R = RARITY_BY_ID[r.rarity];
  const isAnom = r.anomaly && r.tier < 4;
  const box = openOverlay(isAnom ? '#ff6bd5' : R.color);
  const fx = overlayFX;
  box.innerHTML = `<div class="rname ladder"></div><div class="orb-holder"><canvas class="orb" width="240" height="240"></canvas></div><div class="pname"></div><div class="odds-l"></div><div class="muted small hint">Touchez pour passer</div>`;
  const orb = box.querySelector('.orb'), octx = orb.getContext('2d'), label = box.querySelector('.rname');
  const st = revealState = { phase: 'ladder', timers: [], raf: 0, color: TIER_COLORS[0], pulse: 0 };
  // orbe mystère : silhouette qui pulse et change de couleur
  const drawOrb = (now) => {
    if (st.phase !== 'ladder') return;
    const t = now / 1000, s = 240;
    octx.clearRect(0, 0, s, s);
    const k = 1 + st.pulse * 0.18 + Math.sin(t * 10) * 0.02;
    st.pulse *= 0.9;
    const g = octx.createRadialGradient(s / 2, s / 2, 10, s / 2, s / 2, s / 2);
    g.addColorStop(0, st.color); g.addColorStop(0.45, st.color + '66'); g.addColorStop(1, 'transparent');
    octx.fillStyle = g; octx.fillRect(0, 0, s, s);
    octx.save(); octx.translate(s / 2, s / 2); octx.scale(k, k); octx.rotate(Math.sin(t * 3) * 0.06);
    octx.fillStyle = '#05040c'; octx.fillRect(-48, -48, 96, 96);
    octx.strokeStyle = st.color; octx.lineWidth = 4; octx.strokeRect(-48, -48, 96, 96);
    octx.fillStyle = st.color; octx.font = 'bold 54px ui-monospace, monospace'; octx.textAlign = 'center'; octx.textBaseline = 'middle';
    octx.fillText('?', 0, 4);
    octx.restore();
    st.raf = requestAnimationFrame(drawOrb);
  };
  st.raf = requestAnimationFrame(drawOrb);
  // paliers de rareté
  const from = Math.min(1, r.tier), steps = [];
  for (let t = from; t <= r.tier; t++) steps.push(t);
  let at = 250;
  steps.forEach((t, i) => {
    const last = i === steps.length - 1;
    if (t >= 5 && !last) at += 120;
    if (last && r.tier >= 4) at += 550; // suspense avant le dernier palier
    st.timers.push(setTimeout(() => {
      st.color = TIER_COLORS[t]; st.pulse = 1;
      label.dataset.r = RARITIES[t].id;
      label.innerHTML = `<span class="rtxt">${RARITIES[t].name.toUpperCase()}${last ? '' : '…'}</span>`;
      label.classList.remove('bump'); void label.offsetWidth; label.classList.add('bump');
      fx.ring({ color: TIER_COLORS[t], r1: 120 + t * 25, width: 5, life: 0.5 }).burst({ n: 14 + t * 6, colors: [...TIER_PALETTES[t], '#fff'], speed: [1, 3 + t], size: [2, 4] });
      if (t >= 3) fx.shake(2 + t);
      sfx.step(t);
    }, at));
    at += Math.max(240, 420 - steps.length * 25);
  });
  if (isAnom) st.timers.push(setTimeout(() => { fx.glitch({ life: 0.6 }); label.textContent = 'ERR0R…'; }, at - 100));
  st.timers.push(setTimeout(() => burstReveal(r, box), at + 120));
  $('#reveal').onclick = () => {
    if (st.phase === 'ladder') { st.timers.forEach(clearTimeout); burstReveal(r, box); }
    else if (st.phase === 'shown' && performance.now() - st.shownAt > 400) closeReveal();
  };
}

function burstReveal(r, box) {
  const st = revealState;
  if (!st || st.phase !== 'ladder') return;
  st.phase = 'shown'; st.shownAt = performance.now();
  cancelAnimationFrame(st.raf);
  const fx = overlayFX, sp = ALL[r.id], R = RARITY_BY_ID[r.rarity], tier = r.tier;
  const isAnom = r.anomaly && tier < 4;
  const col = isAnom ? '#ff6bd5' : TIER_COLORS[tier];
  const name = r.anomaly === 'unreadable' ? scramble(sp.name) : sp.name;
  box.innerHTML = `<div class="rname" data-r="${isAnom ? '' : r.rarity}">${letters(isAnom ? 'ANOMALIE' : R.name.toUpperCase(), isAnom ? '' : r.rarity)}</div><div class="px-holder"></div>
    <div class="pname">${esc(name)}${r.anomaly ? ` <span class="tag">⚠ ${ANOMALY_BY_ID[r.anomaly].name}</span>` : ''}${r.effect && r.effect !== 'none' ? ` <span class="tag">${EFFECT_BY_ID[r.effect].name}</span>` : ''}</div>
    <div class="odds-l">${sp.fusion ? 'Fusion' : tier >= 1 ? `1 chance sur ${fmt(R.odds)}` : ''}${r.isNew ? ' · <b class="newtag">NOUVEAU</b>' : ''}</div>
    <div class="muted small hint">Touchez pour continuer</div>`;
  box.querySelector('.px-holder').append(pixelCanvas(item(r.id, { effect: r.effect || 'none', anomaly: r.anomaly || '' }), 240, { animate: true }));
  sfx.boom(tier); setTimeout(() => sfx.reveal(Math.max(tier, 3)), 120);
  // socle commun
  fx.flash({ color: '#fff', alpha: 0.85, life: 0.5 });
  for (let k = 0; k < 3 + Math.max(0, tier - 3); k++) fx.ring({ color: k % 2 ? '#fff' : col, r1: 260 + k * 120, width: 14, life: 0.9, delay: k * 0.09 });
  fx.burst({ n: 120 + tier * 40, colors: [...(isAnom ? [col] : TIER_PALETTES[tier]), '#fff', sp.color], speed: [3, 11 + tier], size: [2, 6], shape: 'star', glow: true, life: [0.8, 1.8] });
  fx.burst({ n: 60, colors: [sp.color, col], speed: [1, 4], size: [4, 8], gravity: 0.05, life: [1, 2] });
  fx.rays({ color: col, n: 12 + tier * 2, len: 900, life: 3.5 + tier * 0.4, spin: 0.35, rainbow: tier === 5 || tier === 7 });
  fx.shake(6 + tier * 2.5);
  if (isAnom || r.anomaly) { fx.glitch({ life: 1.2 }); fx.glitch({ life: 0.8, delay: 0.7 }); fx.glitch({ life: 0.6, delay: 1.6 }); }
  if (tier === 3) { for (let k = 0; k < 6; k++) fx.bolt({ x1: Math.random() * fx.W, y1: 0, color: col, delay: k * 0.08 }); }
  if (tier === 4) {
    fx.rain({ dur: 3, rate: 70, colors: ['#ffd84a', '#ffb020', '#fff3b0'], size: [4, 7], shape: 'coin' });
    fx.fireworks({ dur: 2.5, every: 0.5, colors: ['#ffd84a', '#ff9a3d', '#fff3b0'] });
  }
  if (tier === 5) {
    fx.flash({ color: '#ff4a8d', alpha: 0.5, life: 0.6, delay: 0.25 });
    fx.fireworks({ dur: 4, every: 0.35, colors: () => `hsl(${Math.random() * 360},100%,65%)` });
    fx.rain({ dur: 3.5, rate: 90, colors: ['#ff4a8d', '#ffc94a', '#4aa8ff', '#5ee08a', '#b45cff'], size: [3, 6] });
    for (let k = 0; k < 8; k++) fx.bolt({ x1: Math.random() * fx.W, y1: 0, color: `hsl(${k * 45},100%,70%)`, delay: 0.1 + k * 0.12 });
  }
  if (tier === 6) {
    fx.flash({ color: '#fff8dc', alpha: 1, life: 1.2 });
    for (let k = 0; k < 6; k++) fx.ring({ color: '#fff3b0', r1: 180 + k * 40, width: 5, life: 1.4, delay: 0.4 + k * 0.25 });
    fx.rain({ dur: 5, rate: 40, colors: ['#ffffff', '#fff3b0', '#ffe28a'], size: [3, 5], up: true, shape: 'feather', sway: 2 });
    fx.fireworks({ dur: 4, every: 0.5, colors: ['#fff3b0', '#ffffff', '#ffd84a'] });
    fx.rays({ color: '#fff3b0', n: 24, len: 1200, life: 6, spin: 0.12, width: 0.05 });
  }
  if (tier === 7) {
    fx.warp({ dur: 4.5, rate: 160 });
    fx.glitch({ life: 1 }); fx.glitch({ life: 0.6, delay: 1.2 });
    fx.flash({ color: '#7cf7ff', alpha: 0.8, life: 0.8, delay: 0.3 }); fx.flash({ color: '#b45cff', alpha: 0.5, life: 0.8, delay: 0.9 });
    fx.fireworks({ dur: 6, every: 0.3, colors: ['#7cf7ff', '#b45cff', '#ffffff', '#ff4a8d'] });
    for (let k = 0; k < 10; k++) fx.ring({ color: k % 2 ? '#7cf7ff' : '#b45cff', r1: 600, width: 6, life: 1.2, delay: 0.2 + k * 0.3 });
    fx.shake(30);
  }
  if (r.isNew && tier >= 2) fx.burst({ y: fx.cy + 140, n: 40, colors: ['#ffe14a', '#fff'], speed: [1, 4], gravity: -0.03, shape: 'star', size: [3, 7], glow: true, delay: 0.4 });
}
function closeReveal() {
  const st = revealState;
  if (st) { st.timers.forEach(clearTimeout); cancelAnimationFrame(st.raf); }
  revealState = null;
  overlayFX?.stop();
  $('#reveal').hidden = true; $('#reveal').innerHTML = ''; $('#reveal').onclick = null;
  const f = onRevealClose; onRevealClose = null;
  f?.();
  scheduleAuto();
}

// =====================================================================
// COLLECTION
// =====================================================================
const colState = { world: 'city', rarity: 'all', only: false };
function viewCol() {
  const el = h(`<section>
    <div class="row"><div class="grow"><h2>Collection</h2><p class="muted">${game.counts().unique} / ${SPECIES.length} pixels découverts · ${S.recipes.length} / ${RECIPES.length} fusions · ${game.counts().anomalyTypes} / ${ANOMALIES.length} anomalies</p></div>
      <button class="btn" id="recycle">♻ Recycler les doublons</button></div>
    <div class="filters" id="wf"></div>
    <div class="filters" id="rf"></div>
    <div id="body"></div>
  </section>`);
  const wf = el.querySelector('#wf');
  const wtabs = [...WORLDS.map((w) => [w.id, `${w.icon} ${w.name}`]), ['fusion', '⚗ Fusions'], ['daily', '📅 Quotidiens'], ['anomalies', '⚠ Anomalies']];
  for (const [id, name] of wtabs) {
    const b = h(`<button class="${colState.world === id ? 'on' : ''}">${name}</button>`);
    b.onclick = () => { colState.world = id; render(); };
    wf.append(b);
  }
  const rf = el.querySelector('#rf');
  if (colState.world !== 'anomalies') {
    for (const r of [{ id: 'all', name: 'Toutes' }, ...RARITIES]) {
      const b = h(`<button class="${colState.rarity === r.id ? 'on' : ''}" ${r.id !== 'all' ? `data-r="${r.id}"` : ''}>${r.id !== 'all' ? `<span class="rtxt">${r.name}</span>` : r.name}</button>`);
      b.onclick = () => { colState.rarity = r.id; render(); };
      rf.append(b);
    }
    const only = h(`<label class="switch"><input type="checkbox" ${colState.only ? 'checked' : ''}> Découverts seulement</label>`);
    only.querySelector('input').onchange = (e) => { colState.only = e.target.checked; render(); };
    rf.append(only);
  }
  el.querySelector('#recycle').onclick = () => {
    const r = game.recycleAll(1, 2);
    if (!r.count) { toast('Aucun doublon commun, peu commun ou rare à recycler.'); return; }
    sfx.buy();
    toast(`♻ ${fmt(r.count)} doublons recyclés (communs à rares, 1 gardé de chaque) : +${fmt(r.credits)} ◆, +${fmt(r.frags)} ✦`);
    render();
  };
  const body = el.querySelector('#body');
  if (colState.world === 'anomalies') { body.append(anomalyList()); return el; }
  if (WORLD_BY_ID[colState.world]) {
    const pct = game.worldPct(colState.world);
    body.append(h(`<div class="row" style="margin-bottom:12px"><span class="muted small">${WORLD_BY_ID[colState.world].name} : ${game.uniqueIn(colState.world)} / ${WORLD_SIZE[colState.world]}</span><div class="bar grow"><i style="width:${pct}%"></i></div><span class="small">✦ ${fmt(S.frags[colState.world])}</span></div>`));
  }
  const list = colState.world === 'fusion' ? RECIPES : colState.world === 'daily' ? DAILY_PIXELS : SPECIES.filter((s) => s.world === colState.world);
  const grid = h('<div class="grid"></div>');
  const has = (sp) => (S.pixels[sp.id]?.total ? 1 : 0);
  const sorted = [...list].sort((a, b) => has(b) - has(a) || tierOf(a.rarity) - tierOf(b.rarity));
  let shown = 0;
  for (const sp of sorted) {
    if (colState.rarity !== 'all' && sp.rarity !== colState.rarity) continue;
    const p = S.pixels[sp.id], got = p?.total > 0;
    if (colState.only && !got) continue;
    shown++;
    grid.append(card(sp, p, got));
  }
  if (!shown) grid.append(h('<div class="empty">Rien ici pour l\'instant. Continue de générer !</div>'));
  body.append(grid);
  return el;
}
function card(sp, p, got) {
  const c = h(`<button class="card ${got ? '' : 'locked'} ${got && game.canEvolve(sp.id) ? 'can-evolve' : ''}" data-r="${sp.rarity}"></button>`);
  if (got) {
    c.append(pixelCanvas(item(sp.id, { effect: bestEffect(sp.id) }), 64));
    c.append(h(`<span class="cnt">×${fmt(p.n)}</span>`));
    if (p.stage > 1) c.append(h(`<span class="stg">${'★'.repeat(p.stage - 1)}</span>`));
    c.append(h(`<span class="nm">${esc(sp.name)}</span>`));
  } else {
    c.append(h('<span class="ph">?</span>'), h(`<span class="nm">${sp.fusion ? 'Recette inconnue' : '???'}</span>`));
  }
  c.append(h(`<span class="rar">${RARITY_BY_ID[sp.rarity].name}</span>`));
  c.onclick = () => (got ? openPixel(sp.id) : toast(sp.fusion ? `Indice : ${esc(sp.hint)}` : sp.daily ? 'Pixel quotidien : il n\'apparaît que son jour de la semaine (1 chance sur 300).' : `${RARITY_BY_ID[sp.rarity].name} · 1 chance sur ${fmt(RARITY_BY_ID[sp.rarity].odds)} dans ${WORLD_BY_ID[sp.world].name}.`));
  return c;
}
function anomalyList() {
  const box = h('<div><p class="muted">Les anomalies sont des pixels qui ont « bugué » pendant leur création (environ 1 chance sur 1 500, plus avec le Détecteur). Elles valent 5 fois plus et servent à des fusions secrètes.</p><div class="cards3" style="margin-top:12px"></div></div>');
  const g = box.querySelector('.cards3');
  for (const a of ANOMALIES) {
    const got = S.anomalies[a.id];
    const c = h(`<div class="panel row ${got ? '' : 'locked'}" style="${got ? '' : 'opacity:.55'}"><div class="ph"></div><div class="grow"><b>${got ? a.name : '???'}</b><p class="small muted">${got ? a.desc : 'Anomalie pas encore rencontrée.'}</p>${got ? `<span class="tag">×${got.n} en stock · ${got.total} trouvée${got.total > 1 ? 's' : ''}</span>` : ''}</div></div>`);
    c.querySelector('.ph').replaceWith(got ? pixelCanvas(item(got.last, { anomaly: a.id }), 72, { animate: true }) : h('<div class="slot">?</div>'));
    g.append(c);
  }
  return box;
}

// ---------- fiche d'un pixel ----------
function openPixel(id) {
  const sp = ALL[id], p = S.pixels[id], R = RARITY_BY_ID[sp.rarity];
  if (!p) return;
  let shownEffect = bestEffect(id);
  const el = h(`<div data-r="${sp.rarity}">
    <div class="detail"><div class="big"></div>
      <div class="grow"><h2>${esc(sp.name)}</h2>${rarityTag(sp.rarity)} ${p.stage > 1 ? `<span class="tag" style="color:var(--warn)">${'★'.repeat(p.stage - 1)} ${STAGES[p.stage - 1].name}</span>` : ''}
        <dl class="kv">
          <dt>Monde</dt><dd>${WORLD_BY_ID[sp.world] ? `${WORLD_BY_ID[sp.world].icon} ${WORLD_BY_ID[sp.world].name}` : sp.fusion ? '⚗ Fusion' : '📅 Quotidien'}</dd>
          <dt>Type</dt><dd>${esc(sp.typeName)}${sp.colorName ? ` · ${esc(sp.colorName)}` : ''}</dd>
          <dt>Chance</dt><dd>${sp.fusion ? 'Obtenu par fusion' : sp.daily ? '1 sur 300, un jour par semaine' : `1 sur ${fmt(R.odds)}`}</dd>
          <dt>Exemplaires</dt><dd>${fmt(p.n)} en stock · ${fmt(p.total)} trouvés</dd>
        </dl>
      </div></div>
    <h3>Effets trouvés</h3><div class="effects"></div>
    <div id="evo"></div>
    <div class="row" style="margin-top:14px">
      <button class="btn" id="sc">⭐ Mettre en vitrine</button>
      <button class="btn" id="rc1" ${p.n > 1 ? '' : 'disabled'}>♻ Recycler les doublons (garder 1)</button>
    </div>
  </div>`);
  const big = el.querySelector('.big');
  const draw = () => { big.innerHTML = ''; big.append(pixelCanvas(item(id, { effect: shownEffect }), 180, { animate: true })); };
  draw();
  const eff = el.querySelector('.effects');
  for (const e of EFFECTS) {
    const n = p.effects[e.id] || 0;
    const b = h(`<button class="btn small ${shownEffect === e.id ? 'on' : ''}" ${n ? '' : 'disabled'}>${e.name}${n ? ` ×${fmt(n)}` : ''}</button>`);
    b.onclick = () => { shownEffect = e.id; eff.querySelectorAll('button').forEach((x) => x.classList.remove('on')); b.classList.add('on'); draw(); };
    eff.append(b);
  }
  const evo = el.querySelector('#evo');
  const c = game.evolveCost(id);
  if (c) {
    const fx = Object.keys(p.effects).filter((e) => e !== 'none').length;
    const okCopies = p.n > c.copies, okFrags = S.frags[sp.world] >= c.frags, okFx = !c.effects || fx >= c.effects;
    evo.append(h(`<div><h3>Évolution → ${c.name} ${'★'.repeat(c.stage - 1)}</h3>
      <p class="small">${okCopies ? '✔' : '✖'} ${c.copies} exemplaires (en plus de celui que tu gardes) — tu en as ${p.n}<br>
      ${okFrags ? '✔' : '✖'} ${c.frags} fragments ✦ de ${WORLD_BY_ID[sp.world].name} — tu en as ${fmt(S.frags[sp.world])}
      ${c.effects ? `<br>${okFx ? '✔' : '✖'} ${c.effects} effets différents trouvés — tu en as ${fx}` : ''}</p>
      <button class="btn gold" id="evolve" ${game.canEvolve(id) ? '' : 'disabled'}>▲ Faire évoluer</button></div>`));
    evo.querySelector('#evolve').onclick = () => { if (game.evolve(id)) { sfx.reveal(5); toast(`▲ ${esc(sp.name)} est maintenant ${c.name} !`, 'gold'); openPixel(id); if (tab === 'col') render(); } };
  } else if (!sp.fusion && !sp.daily) evo.append(h('<p class="tip">Stade maximal atteint : ce pixel est Absolu.</p>'));
  el.querySelector('#sc').onclick = () => {
    if (S.showcase.some((x) => x?.s === id)) { toast('Ce pixel est déjà dans ta vitrine.'); return; }
    let i = S.showcase.findIndex((x) => !x);
    if (i < 0) i = S.showcase.reduce((m, x, k) => (tierOf(ALL[x.s].rarity) < tierOf(ALL[S.showcase[m].s].rarity) ? k : m), 0);
    S.showcase[i] = { s: id, e: shownEffect, a: '' };
    game.afterChange();
    toast(`⭐ ${esc(sp.name)} ajouté à ta vitrine (case ${i + 1}).`);
    sfx.buy();
  };
  el.querySelector('#rc1').onclick = () => {
    const r = game.recycle(id, 1);
    game.afterChange();
    toast(`♻ ${r.count} recyclé${r.count > 1 ? 's' : ''} : +${fmt(r.credits)} ◆, +${fmt(r.frags)} ✦`);
    sfx.buy(); openPixel(id); if (tab === 'col') render(); header();
  };
  modal(el);
}

// =====================================================================
// FUSION
// =====================================================================
let fuseSel = [];
function viewFuse() {
  const el = h(`<section class="lab">
    <div class="panel">
      <h2>Laboratoire de fusion</h2>
      <p class="muted small">Choisis 2 ou 3 ingrédients. Si la combinaison correspond à une recette, ils fusionnent en un pixel spécial. Sinon, rien n'est perdu.</p>
      <div class="slots" id="slots"></div>
      <div class="row" style="justify-content:center"><button class="btn primary" id="go">⚗ FUSIONNER</button><button class="btn" id="clear">Vider</button></div>
      <p id="preview" class="muted small" style="text-align:center;min-height:1.4em"></p>
      <h3>Tes ingrédients</h3>
      <div class="filters"><select id="fw"><option value="all">Tous les mondes</option>${WORLDS.filter((w) => S.worlds.includes(w.id)).map((w) => `<option value="${w.id}">${w.icon} ${w.name}</option>`).join('')}<option value="fusion">⚗ Fusions</option><option value="anomalies">⚠ Anomalies</option></select></div>
      <div class="grid" id="inv"></div>
    </div>
    <aside class="panel"><h2>Livre de recettes</h2><p class="muted small">${S.recipes.length} / ${RECIPES.length} découvertes</p><div id="book" style="margin-top:10px"></div></aside>
  </section>`);
  const slots = el.querySelector('#slots');
  const drawSlots = () => {
    slots.innerHTML = '';
    for (let i = 0; i < 3; i++) {
      if (i) slots.append(h('<span class="plus">+</span>'));
      const x = fuseSel[i];
      const s = h(`<button class="slot ${x ? 'full' : ''}" title="${x ? 'Retirer' : 'Vide'}">${x ? '' : '?'}</button>`);
      if (x) { s.append(pixelCanvas(x.kind === 'anomaly' ? item(S.anomalies[x.id].last, { anomaly: x.id }) : item(x.id), 70, { animate: x.kind === 'anomaly' })); s.onclick = () => { fuseSel.splice(i, 1); drawSlots(); drawInv(); }; }
      slots.append(s);
    }
    const m = fuseSel.length >= 2 && game.hasIngredients(fuseSel) ? Game.match(fuseSel) : null;
    const poss = fuseSel.length ? Game.possible(fuseSel).length : 0;
    el.querySelector('#preview').textContent = !fuseSel.length ? 'Les ingrédients grisés ne mènent à aucune recette avec ta sélection.'
      : m && S.recipes.includes(m.id) ? `→ ${m.name}` : m ? 'Quelque chose réagit… ✨ Tente ta chance !'
      : fuseSel.length < 2 ? `Ajoute un autre ingrédient (${poss} recette${poss > 1 ? 's' : ''} encore possible${poss > 1 ? 's' : ''}).`
      : poss ? `Il manque sans doute un ingrédient (${poss} recette${poss > 1 ? 's' : ''} possible${poss > 1 ? 's' : ''}).` : 'Résultat inconnu… tente ta chance !';
    el.querySelector('#go').disabled = fuseSel.length < 2;
  };
  const inv = el.querySelector('#inv');
  const fw = el.querySelector('#fw');
  const drawInv = () => {
    inv.innerHTML = '';
    const used = (kind, id) => fuseSel.filter((x) => x.kind === kind && x.id === id).length;
    const full = fuseSel.length >= 3;
    const ok = (x) => !full && Game.compatible([...fuseSel, x]);
    const entries = [];
    if (fw.value === 'anomalies') {
      for (const a of ANOMALIES) {
        const got = S.anomalies[a.id];
        if (!got || got.n - used('anomaly', a.id) <= 0) continue;
        const x = { kind: 'anomaly', id: a.id };
        entries.push({ x, ok: ok(x), tier: 9, left: got.n - used('anomaly', a.id), name: a.name, it: item(got.last, { anomaly: a.id }), r: '' });
      }
    } else {
      for (const id of Object.keys(S.pixels)) {
        const left = S.pixels[id].n - used('pixel', id);
        if (left <= 0 || (fw.value !== 'all' && ALL[id].world !== fw.value)) continue;
        const x = { kind: 'pixel', id };
        entries.push({ x, ok: ok(x), tier: tierOf(ALL[id].rarity), left, name: ALL[id].name, it: item(id), r: ALL[id].rarity });
      }
    }
    entries.sort((p, q) => q.ok - p.ok || q.tier - p.tier);
    const nOk = entries.filter((e) => e.ok).length;
    inv.append(h(`<p class="small muted inv-count">${full ? 'Sélection complète.' : `${nOk} ingrédient${nOk > 1 ? 's' : ''} compatible${nOk > 1 ? 's' : ''}`}${entries.length - nOk ? ` · ${entries.length - nOk} grisé${entries.length - nOk > 1 ? 's' : ''} : ils ne peuvent mener à aucune recette avec ta sélection` : ''}</p>`));
    for (const e of entries.slice(0, 300)) {
      const c = h(`<button class="card ${e.ok ? '' : 'off'}" ${e.r ? `data-r="${e.r}"` : ''} ${e.ok ? '' : 'aria-disabled="true" title="Impossible avec ta sélection actuelle"'}><span class="cnt">×${e.left}</span><span class="nm">${esc(e.name)}</span></button>`);
      c.prepend(pixelCanvas(e.it, 56));
      c.onclick = () => (e.ok ? add(e.x) : (sfx.fail(), toast(full ? 'Retire un ingrédient d\'abord.' : 'Cet ingrédient ne se combine avec rien de ta sélection.')));
      inv.append(c);
    }
    if (!entries.length) inv.append(h('<div class="empty">Aucun ingrédient disponible ici.</div>'));
  };
  const add = (x) => { if (fuseSel.length >= 3) { toast('3 ingrédients maximum.'); return; } fuseSel.push(x); sfx.click(); drawSlots(); drawInv(); };
  fw.onchange = drawInv;
  el.querySelector('#clear').onclick = () => { fuseSel = []; drawSlots(); drawInv(); };
  el.querySelector('#go').onclick = () => {
    const ings = [...fuseSel];
    if (!game.hasIngredients(ings)) { sfx.fail(); toast('Il te manque des exemplaires.'); return; }
    const r = game.fuse(ings);
    fuseSel = [];
    fuseAnim(ings, r, () => render());
  };
  // livre
  const book = el.querySelector('#book');
  for (const r of [...RECIPES].sort((a, b) => tierOf(a.rarity) - tierOf(b.rarity))) {
    const known = S.recipes.includes(r.id), today = S.daily.fusion.recipe === r.id;
    const row = h(`<div class="recipe ${known ? '' : 'unknown'} ${today ? 'today' : ''}" data-r="${r.rarity}"><div class="grow"><b>${known ? esc(r.name) : '???'} ${today ? '<span class="tag" style="color:var(--warn)">Défi du jour</span>' : ''}</b>
      <span class="small muted">${known ? r.needs.map(needText).join(' + ') : `Indice : ${esc(r.hint)}`}</span><br>${rarityTag(r.rarity)}</div></div>`);
    row.prepend(pixelCanvas(item(r.id), 44));
    book.append(row);
  }
  drawSlots(); drawInv();
  return el;
}

/** Animation de fusion : les ingrédients tourbillonnent, une roulette de recettes tourne, puis le résultat tombe. */
function fuseAnim(ings, r, done) {
  clearTimeout(autoTimer);
  onRevealClose = done;
  const box = openOverlay(r.ok ? RARITY_BY_ID[r.recipe.rarity].color : '#8a84a8');
  const fx = overlayFX;
  box.innerHTML = '<canvas class="mix" width="420" height="420"></canvas><div class="pname fz-label">Fusion en cours…</div><div class="muted small hint">Touchez pour passer</div>';
  const cv = box.querySelector('.mix'), ctx = cv.getContext('2d');
  const imgs = ings.map((x) => (x.kind === 'anomaly' ? tileImg(S.anomalies[x.id]?.last || SPECIES[0].id, 80, x.id) : tileImg(x.id, 80)));
  const pool = RECIPES.map((x) => ({ x, img: tileImg(x.id, 120), known: S.recipes.includes(x.id) }));
  const resImg = r.ok ? tileImg(r.recipe.id, 120) : null;
  const t0 = performance.now(), SPIRAL = 1500, ROUL = r.ok ? 1500 : 0;
  let phase = 'mix', raf = 0, finished = false, lastSwap = 0, cur = 0;
  sfx.whoosh();
  const end = () => {
    if (finished) return;
    finished = true; cancelAnimationFrame(raf);
    if (r.ok && (r.isNewRecipe || tierOf(r.recipe.rarity) >= 4)) {
      // le grand spectacle de révélation prend le relais
      revealState = null;
      const res = { ...r.result, isNew: r.isNewRecipe };
      box.innerHTML = '';
      reveal(res);
      const st = revealState; if (st) { st.timers.forEach(clearTimeout); burstReveal(res, $('#reveal .box')); }
      onRevealClose = done;
      return;
    }
    ctx.clearRect(0, 0, 420, 420);
    const label = box.querySelector('.fz-label');
    if (r.ok) {
      ctx.drawImage(resImg, 150, 150, 120, 120);
      label.innerHTML = `⚗ ${esc(r.recipe.name)} ${rarityTag(r.recipe.rarity)}`;
      fx.flash({ color: '#fff', alpha: 0.6 }).ring({ color: TIER_COLORS[tierOf(r.recipe.rarity)], r1: 300, width: 10 }).burst({ n: 120, colors: [r.recipe.color, '#fff'], shape: 'star', glow: true, speed: [2, 9] });
      sfx.fuse();
      if (S.daily.fusion.done && S.daily.fusion.recipe === r.recipe.id) fx.rain({ dur: 2, rate: 50, colors: ['#ffd84a', '#fff'], shape: 'coin' });
    } else {
      const close = RECIPES.filter((x) => !S.recipes.includes(x.id) && x.needs.length === ings.length);
      label.innerHTML = `💨 Rien ne se passe… les ingrédients te sont rendus.${close.length ? `<br><span class="small muted">Indice : ${esc(close[Math.floor(Math.random() * close.length)].hint)}</span>` : ''}`;
      fx.burst({ n: 60, colors: ['#6b6585', '#9a93c0', '#3b3655'], speed: [0.5, 2.5], gravity: -0.03, size: [6, 12], life: [1, 1.8] });
      sfx.fail();
      imgs.forEach((im, i) => { const a = (i / imgs.length) * Math.PI * 2; ctx.globalAlpha = 0.8; ctx.drawImage(im, 210 + Math.cos(a) * 140 - 40, 210 + Math.sin(a) * 140 - 40, 80, 80); });
      ctx.globalAlpha = 1;
    }
    box.querySelector('.hint').textContent = 'Touchez pour continuer';
    onRevealClose = done;
    $('#reveal').onclick = () => closeReveal();
  };
  $('#reveal').onclick = () => end();
  const frame = (now) => {
    const t = now - t0;
    ctx.clearRect(0, 0, 420, 420);
    if (t < SPIRAL) {
      const k = t / SPIRAL, e = k * k;
      // tourbillon d'ingrédients vers le centre, avec traînées
      for (let trail = 4; trail >= 0; trail--) {
        const kk = Math.max(0, k - trail * 0.025), ee = kk * kk;
        imgs.forEach((im, i) => {
          const a = (i / imgs.length) * Math.PI * 2 + ee * 9, rad = 160 * (1 - ee) + 4;
          const sz = 80 * (1 - ee * 0.5);
          ctx.globalAlpha = trail ? 0.12 : 1;
          ctx.drawImage(im, 210 + Math.cos(a) * rad - sz / 2, 210 + Math.sin(a) * rad - sz / 2, sz, sz);
        });
      }
      ctx.globalAlpha = 1;
      const g = ctx.createRadialGradient(210, 210, 0, 210, 210, 60 + e * 120);
      g.addColorStop(0, `rgba(255,255,255,${e * 0.9})`); g.addColorStop(1, 'transparent');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 420, 420);
      if (Math.random() < 0.5) fx.burst({ n: 2, colors: ['#fff', '#7cf7ff', '#ff3df2'], speed: [0.5, 2], size: [2, 3], life: [0.3, 0.6] });
      if (t > SPIRAL - 30 && phase === 'mix') { phase = 'boom'; fx.flash({ color: '#fff', alpha: 0.7 }).ring({ color: '#fff', r1: 260, width: 8 }).shake(8); sfx.step(4); }
    } else if (r.ok && t < SPIRAL + ROUL) {
      // roulette de recettes : le hasard décide… (en apparence)
      const k = (t - SPIRAL) / ROUL;
      const interval = 40 + k * k * 260;
      if (now - lastSwap > interval) { lastSwap = now; cur = (cur + 1 + Math.floor(Math.random() * (pool.length - 1))) % pool.length; sfx.tick(pool[cur].x.rarity); }
      const p = k > 0.93 ? { img: resImg, known: true } : pool[cur];
      ctx.save();
      ctx.translate(210, 210); ctx.scale(1 + Math.sin(now / 60) * 0.03, 1);
      if (!p.known && k <= 0.93) ctx.filter = 'brightness(0) drop-shadow(0 0 6px #fff8)';
      ctx.drawImage(p.img, -60, -60, 120, 120);
      ctx.restore();
      ctx.strokeStyle = `hsl(${now / 3 % 360},100%,70%)`; ctx.lineWidth = 3; ctx.strokeRect(140, 140, 140, 140);
    } else { end(); return; }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
}

// =====================================================================
// MONDES
// =====================================================================
let mosaicRaf = 0;
function viewWorlds() {
  const el = h('<section><h2>Mondes numériques</h2><p class="muted">Chaque pixel découvert reconstruit une case de la mosaïque de son monde. À 25, 50, 75 et 100 % : crédits et chance permanente.</p><div class="worlds" style="margin-top:14px"></div></section>');
  const box = el.querySelector('.worlds');
  const live = [];
  for (const w of WORLDS) {
    const open = S.worlds.includes(w.id), pct = game.worldPct(w.id);
    const c = h(`<div class="panel world ${open ? '' : 'locked'}" style="--accent:${w.accent}">
      <div class="row"><span style="font-size:26px">${w.icon}</span><div class="grow"><b>${w.name}</b><p class="small muted">${w.desc}</p></div></div>
      <canvas class="mosaic" width="280" height="200"></canvas>
      <div class="row"><div class="bar grow"><i style="width:${pct}%"></i></div><b class="small">${game.uniqueIn(w.id)} / ${WORLD_SIZE[w.id]}</b></div>
      <div class="milestones">${WORLD_MILESTONES.map((m) => `<span class="${(S.milestones[w.id] || []).includes(m.pct) ? 'ok' : ''}">${m.pct} %</span>`).join('')}</div>
      <div class="row" style="margin-top:10px"><span class="small muted grow">✦ ${fmt(S.frags[w.id])} fragments</span>${open ? `<button class="btn ${S.world === w.id ? 'primary' : ''}" data-w="${w.id}">${S.world === w.id ? '✔ Monde actif' : 'Explorer'}</button>` : ''}</div>
    </div>`);
    if (!open) {
      const u = w.unlock;
      c.append(h(`<div class="lock"><div><div style="font-size:32px">🔒</div><b>${w.name}</b><p class="small">Découvre ${u.count} pixels de ${WORLD_BY_ID[u.world].name} (${game.uniqueIn(u.world)} / ${u.count})${u.recipes ? ` et ${u.recipes} recettes de fusion (${S.recipes.length} / ${u.recipes})` : ''}.</p></div></div>`));
    }
    const btn = c.querySelector('[data-w]');
    if (btn) btn.onclick = () => { game.setWorld(w.id); sfx.click(); toast(`${w.icon} Tu explores maintenant ${w.name}.`); render(); };
    const cv = c.querySelector('canvas');
    live.push([cv.getContext('2d'), w]);
    box.append(c);
  }
  cancelAnimationFrame(mosaicRaf);
  const loop = (t) => {
    if (!el.isConnected) return;
    for (const [ctx, w] of live) drawMosaic(ctx, 280, 200, w, SPECIES.filter((s) => s.world === w.id), (id) => S.pixels[id]?.total, S.settings.reduced ? 0 : t / 1000);
    mosaicRaf = requestAnimationFrame(loop);
  };
  mosaicRaf = requestAnimationFrame(loop);
  return el;
}

// =====================================================================
// DÉFIS
// =====================================================================
let community = null;
async function refreshCommunity() {
  try {
    if (S.community.pending > 0) { const n = Math.min(2000, S.community.pending); await online.sendGens(n); S.community.pending -= n; }
    community = await online.community();
    if (community.total >= community.goal) S.community.reached = community.week;
  } catch { community = community || null; }
}
function untilMidnight() {
  const n = new Date(), m = new Date(n); m.setHours(24, 0, 0, 0);
  const s = Math.floor((m - n) / 1000);
  return `${Math.floor(s / 3600)} h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}`;
}
function viewEvents() {
  const d = S.daily, g = HUNT_GROUPS.find((x) => x.id === d.hunt.group), fr = ALL[d.fusion.recipe], dp = ALL[d.dailyId];
  const we = isWeekend();
  const el = h(`<section><div class="row"><h2 class="grow">Défis et événements</h2><span class="tag">Nouveaux défis dans ${untilMidnight()}</span></div>
    <div class="cards3" style="margin-top:14px">
      <div class="panel event ${S.dailyFound.includes(dp.id) ? 'done' : ''}"><div class="row"><div class="dp"></div><div class="grow"><b>Pixel du jour</b><p class="small muted">${esc(dp.name)} n'existe qu'aujourd'hui (1 chance sur ${fmt(1 / DAILY_CHANCE)} à chaque pixel généré, multipliée par ta chance).</p></div></div>
        <span class="tag">${S.dailyFound.includes(dp.id) ? '✔ Déjà obtenu' : `${S.dailyFound.length} / 7 pixels quotidiens`}</span></div>
      <div class="panel event ${d.hunt.done ? 'done' : ''}"><div class="ico">🎯</div><b>Chasse aux couleurs</b><p class="small muted">Trouve ${HUNT_GOAL} pixels ${g.name}. Récompense : 400 ◆ et 40 ✦.</p>
        <div class="bar"><i style="width:${Math.min(100, (d.hunt.n / HUNT_GOAL) * 100)}%;background:${g.hex}"></i></div><span class="small">${d.hunt.done ? '✔ Réussie' : `${d.hunt.n} / ${HUNT_GOAL}`}</span></div>
      <div class="panel event ${d.fusion.done ? 'done' : ''}"><div class="ico">⚗️</div><b>Défi de fusion</b><p class="small muted">Réalise la fusion <b>${S.recipes.includes(fr.id) ? esc(fr.name) : '???'}</b> aujourd'hui. Indice : ${esc(fr.hint)}. Récompense : 800 ◆.</p><span class="small">${d.fusion.done ? '✔ Réussi' : 'En cours'}</span></div>
      <div class="panel event"><div class="ico">🍀</div><b>Lucky Weekend</b><p class="small muted">Chaque samedi et dimanche, toutes les chances de rareté sont doublées.</p><span class="tag" style="color:${we ? 'var(--good)' : 'var(--muted)'}">${we ? 'Actif maintenant : chance ×2' : 'Revient samedi'}</span></div>
      <div class="panel event" id="comm"><div class="ico">🌍</div><b>Événement communautaire</b><p class="small muted">Objectif de la semaine : ${fmt(COMMUNITY_GOAL)} générations par tous les joueurs. Si l'objectif est atteint, tout le monde gagne +25 % de chance jusqu'à la fin de la semaine.</p><div class="bar"><i id="comm-bar" style="width:0%"></i></div><span class="small" id="comm-txt">Connexion…</span></div>
    </div></section>`);
  el.querySelector('.dp').replaceWith(pixelCanvas(item(dp.id), 64, { animate: true }));
  const show = () => {
    const bar = el.querySelector('#comm-bar'), txt = el.querySelector('#comm-txt');
    if (!community) { txt.textContent = 'Hors ligne : tes générations seront comptées à la prochaine connexion.'; return; }
    bar.style.width = `${Math.min(100, (community.total / community.goal) * 100)}%`;
    txt.textContent = `${fmt(community.total)} / ${fmt(community.goal)}${S.community.reached === weekKey() ? ' · ✔ Atteint : chance +25 % !' : ''}`;
  };
  refreshCommunity().then(show);
  return el;
}

// =====================================================================
// ATELIER
// =====================================================================
function viewShop() {
  const el = h('<section><h2>Atelier</h2><p class="muted">Améliore ton générateur avec tes crédits ◆. Recycle tes doublons pour en gagner plus.</p><div class="cards3" style="margin-top:14px"></div></section>');
  const box = el.querySelector('.cards3');
  for (const u of UPGRADES) {
    const l = game.lvl(u.id), max = l >= u.max, cost = max ? 0 : upgradeCost(u, l);
    const c = h(`<div class="panel upg"><div class="ico">${u.icon}</div><div class="grow"><b>${u.name}</b> <span class="muted small">niv. ${l} / ${u.max}</span>
      <div class="pips">${Array.from({ length: u.max }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div>
      <p class="small">${u.desc(l)}${max ? '' : `<br><span class="muted">Prochain : ${u.desc(l + 1)}</span>`}</p></div>
      <button class="btn ${max ? '' : 'primary'}" ${max || S.credits < cost ? 'disabled' : ''}>${max ? 'MAX' : `◆ ${fmt(cost)}`}</button></div>`);
    c.querySelector('button').onclick = () => { if (game.buy(u.id)) { sfx.buy(); toast(`${u.icon} ${u.name} niveau ${game.lvl(u.id)} !`); if (u.id === 'auto') { S.auto = true; } render(); } };
    box.append(c);
  }
  return el;
}

// =====================================================================
// PROFIL
// =====================================================================
function viewProfile() {
  const sm = game.summary(), c = game.counts();
  const best = S.stats.bestId ? ALL[S.stats.bestId] : null;
  const el = h(`<section>
    <div class="panel"><div class="profile-head"><div class="best"></div><div class="grow">
      <input id="name" maxlength="20" value="${esc(S.name)}" aria-label="Ton pseudo">
      <p class="muted small">Pixel le plus rare : ${best ? `<b>${esc(best.name)}</b> ${rarityTag(best.rarity)}` : 'aucun pour l\'instant'}</p></div></div>
      <div class="stats">
        <div class="stat"><b>${fmt(sm.gens)}</b><span>générations</span></div>
        <div class="stat"><b>${S.level}</b><span>niveau d'explorateur</span></div>
        <div class="stat"><b>${S.stats.bestCombo || 0}</b><span>meilleur combo</span></div>
        <div class="stat"><b>${c.unique} / ${SPECIES.length}</b><span>pixels découverts</span></div>
        <div class="stat"><b>${c.recipes} / ${RECIPES.length}</b><span>fusions</span></div>
        <div class="stat"><b>${c.evolved}</b><span>évolutions</span></div>
        <div class="stat"><b>${c.anomalyTypes} / ${ANOMALIES.length}</b><span>anomalies</span></div>
        <div class="stat"><b>${S.worlds.length} / 5</b><span>mondes</span></div>
        <div class="stat"><b>${S.badges.length} / ${BADGES.length}</b><span>badges</span></div>
        <div class="stat"><b>${Math.floor(sm.playtime / 3600)} h ${String(Math.floor((sm.playtime % 3600) / 60)).padStart(2, '0')}</b><span>temps de jeu</span></div>
      </div></div>
    <h3>Vitrine (10 meilleurs pixels)</h3><p class="muted small">Ajoute un pixel depuis sa fiche dans la Collection. Touche une case pour la vider. Ta vitrine est visible dans le classement.</p>
    <div class="showcase" style="margin-top:8px"></div>
    <h3>Badges</h3><div class="badges"></div>
  </section>`);
  if (best) el.querySelector('.best').append(pixelCanvas(item(best.id, { effect: bestEffect(best.id) }), 96, { animate: true }));
  const nm = el.querySelector('#name');
  nm.onchange = () => { S.name = nm.value.trim().slice(0, 20) || 'Explorateur'; nm.value = S.name; save(); toast('Pseudo enregistré.'); };
  const sc = el.querySelector('.showcase');
  S.showcase.forEach((x, i) => {
    const s = h(`<button class="sc-slot ${x ? 'full' : ''}" ${x ? `data-r="${ALL[x.s].rarity}" title="${esc(ALL[x.s].name)}" style="border-color:var(--rc)"` : ''}>${x ? '' : i + 1}</button>`);
    if (x) { s.append(pixelCanvas(item(x.s, { effect: x.e }), 80, { animate: true })); s.onclick = () => { S.showcase[i] = null; render(); }; }
    else s.onclick = () => go('col');
    sc.append(s);
  });
  const bd = el.querySelector('.badges');
  for (const b of BADGES) bd.append(h(`<div class="badge ${S.badges.includes(b.id) ? '' : 'off'}"><span class="ico">${b.icon}</span><div><b>${b.name}</b>${b.desc}</div></div>`));
  return el;
}

// =====================================================================
// CLASSEMENT
// =====================================================================
let lbBoard = 'rarest', lastSubmit = 0;
async function syncProfile(force = false) {
  if (!force && Date.now() - lastSubmit < 60000) return;
  lastSubmit = Date.now();
  const sm = game.summary();
  await online.submit(S, { ...sm, bestName: S.stats.bestId ? ALL[S.stats.bestId].name : '' });
}
function viewLb() {
  const el = h(`<section><h2>Classement mondial</h2><p class="muted small">Ton profil public (pseudo, statistiques et vitrine) est envoyé quand tu ouvres cet onglet. Touche un joueur pour voir son profil.</p>
    <div class="filters" id="bf"></div><div class="panel" id="board"><div class="empty">Chargement…</div></div></section>`);
  const bf = el.querySelector('#bf');
  for (const b of online.BOARDS) {
    const btn = h(`<button class="${lbBoard === b.id ? 'on' : ''}">${b.name}</button>`);
    btn.onclick = () => { lbBoard = b.id; render(); };
    bf.append(btn);
  }
  const box = el.querySelector('#board');
  (async () => {
    try {
      await syncProfile().catch(() => {});
      const data = await online.board(lbBoard, S.id);
      const def = online.BOARDS.find((b) => b.id === lbBoard);
      if (!data.top?.length) { box.innerHTML = '<div class="empty">Personne pour l\'instant. Sois le premier !</div>'; return; }
      const t = h('<table class="lb"><tbody></tbody></table>');
      data.top.forEach((e, i) => {
        const label = lbBoard === 'rarest' ? (e.bestId && ALL[e.bestId] ? `${esc(ALL[e.bestId].name)} ${rarityTag(ALL[e.bestId].rarity)}` : '—') : esc(def.unit(e));
        const tr = h(`<tr class="click ${e.id === S.id ? 'me' : ''}"><td class="rk">#${i + 1}</td><td><b>${esc(e.name)}</b></td><td>${label}</td></tr>`);
        tr.onclick = () => openProfile(e.id);
        t.tBodies[0].append(tr);
      });
      box.innerHTML = '';
      box.append(t);
      if (data.me && data.me.rank > data.top.length) box.append(h(`<p class="small muted" style="margin-top:10px">Ton rang : #${data.me.rank}</p>`));
    } catch {
      box.innerHTML = '<div class="empty">Classement indisponible (hors ligne ?). Ta progression est gardée sur cet appareil et sera envoyée plus tard.</div>';
    }
  })();
  return el;
}
async function openProfile(id) {
  try {
    const p = await online.profile(id);
    const el = h(`<div><h2>${esc(p.name)}</h2><div class="stats">
      <div class="stat"><b>${fmt(p.gens || 0)}</b><span>générations</span></div>
      <div class="stat"><b>${p.unique || 0} / ${SPECIES.length}</b><span>pixels</span></div>
      <div class="stat"><b>${p.recipes || 0}</b><span>fusions</span></div>
      <div class="stat"><b>${p.evolved || 0}</b><span>évolutions</span></div>
      <div class="stat"><b>${p.worlds || 1} / 5</b><span>mondes</span></div>
      <div class="stat"><b>${p.badges || 0}</b><span>badges</span></div></div>
      <h3>Pixel le plus rare</h3><div class="best"></div><h3>Vitrine</h3><div class="showcase"></div></div>`);
    if (p.bestId && ALL[p.bestId]) { el.querySelector('.best').append(pixelCanvas({ sp: ALL[p.bestId], effect: 'none', anomaly: '', stage: 1 }, 90, { animate: true }), h(`<p><b>${esc(ALL[p.bestId].name)}</b> ${rarityTag(ALL[p.bestId].rarity)}</p>`)); }
    const sc = el.querySelector('.showcase');
    for (const x of p.showcase || []) {
      const s = h(`<div class="sc-slot ${x ? 'full' : ''}"></div>`);
      if (x && ALL[x.s]) { s.title = ALL[x.s].name; s.append(pixelCanvas({ sp: ALL[x.s], effect: EFFECT_BY_ID[x.e] ? x.e : 'none', anomaly: ANOMALY_BY_ID[x.a] ? x.a : '', stage: x.st || 1 }, 80, { animate: true })); }
      sc.append(s);
    }
    modal(el);
  } catch { toast('Profil indisponible.'); }
}

// ---------- démarrage ----------
startPixelLoop(() => S.settings.reduced);
game.afterChange();
render();
scheduleAuto();
setInterval(() => { refreshCommunity(); syncProfile().catch(() => {}); }, 120000);
setTimeout(() => refreshCommunity(), 3000);
if (!S.stats.gens) toast('Bienvenue ! Appuie sur <b>GÉNÉRER</b> : chaque pixel est unique… et certains n\'apparaissent qu\'une fois sur des millions.');
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
window.__onepixel = { game, render, go, reveal, doGenerate, celebrate, banner };
