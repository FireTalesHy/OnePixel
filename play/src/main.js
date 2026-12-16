import { RARITIES, RARITY_BY_ID, oddsLabel, gradAt, bigNum, MAX_TIER, REBIRTH_TIER } from './data/rarities.js';
import { EFFECTS, EFFECT_BY_ID, ANOMALIES, ANOMALY_BY_ID, DAILY_CHANCE } from './data/extras.js';
import { UPGRADES, upgradeCost, BADGES, HUNT_GROUPS, HUNT_GOAL, FUSE_COUNT, fuseNeed, PICKAXES, multLabel, EVENT_CHECK_SECS, HOLD_MS, REBIRTH_PERKS } from './data/meta.js';
import { Game, validateSave, xpNeed, comboMult, COMBO_WINDOW, LEGENDS, NUMBERS, legendId } from './core/game.js';
import { LEGEND_MIN_TIER, NUMBER_RATE } from './data/legends.js';
import { genes, genesOf, parseId, tierOf, pixelId, randomSeed } from './core/procgen.js';
import { cellsOf, pixelCanvas, startPixelLoop, drawPixel, pickaxeCanvas } from './render/pixelArt.js';
import { perf, note, setLite } from './render/perf.js';
import { plan, NUM_PLAN } from './render/plan.js';
import { play as playFilm, preload as preloadFilms } from './render/film.js';
import { Ritual } from './render/ritual.js';
import { FX, TIER_COLORS, TIER_PALETTES } from './render/fx.js';
import { sfx, sound } from './audio.js';
import * as online from './online.js';
import * as account from './account.js';

const KEY = 'onepixel-save-v1';
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = (n) => bigNum(Math.floor(n));
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };

// ---------- sauvegarde ----------
let raw = null;
try { raw = JSON.parse(localStorage.getItem(KEY)); } catch { /* sauvegarde illisible : on repart de zéro */ }
const migrated = raw && raw.v === 1;
const game = new Game(validateSave(raw));
const S = game.s;
online.ensureIdentity(S);
sound.on = S.settings.sound;
let reloading = false, lastSaved = '';
const save = () => {
  if (reloading) return; // on remplace la sauvegarde par celle du compte : ne pas l'écraser
  const j = JSON.stringify(S), f = fingerprint(j);
  try { localStorage.setItem(KEY, j); } catch { /* stockage plein ou privé */ }
  if (f !== lastSaved) { if (lastSaved) cloudDirty(); lastSaved = f; }
};
// ce qui compte comme une vraie progression (le temps de jeu qui défile seul ne déclenche pas d'envoi)
const fingerprint = (j = JSON.stringify(S)) => j.replace(/"playtime":[\d.]+/, '"playtime":0');

// ---------- mode « Réduire les animations » : rien ne bouge, sauf les ouvertures que le joueur a choisies ----------
const sysCalm = matchMedia('(prefers-reduced-motion: reduce)');
const calm = () => S.settings.calm ?? (S.settings.reduced || sysCalm.matches);
const calmClass = () => document.documentElement.classList.toggle('calm', calm());
calmClass();
const smooth = () => (calm() ? 'auto' : 'smooth');
setInterval(save, 5000);
addEventListener('visibilitychange', () => document.hidden && save());
addEventListener('pagehide', () => { save(); cloudFlush(true); });
addEventListener('visibilitychange', () => { if (document.hidden) cloudFlush(true); });
setInterval(() => { if (!document.hidden) S.stats.playtime += 1; }, 1000);

const rarityTag = (rid) => `<span class="rar" data-r="${rid}">${RARITY_BY_ID[rid].name}</span>`;
const it = (id, extra = {}) => ({ id, effect: 'none', anomaly: '', ...extra });
const scramble = (s) => [...s].map((ch) => (ch === ' ' ? ' ' : '▓▒░#%&@?'[Math.floor(Math.random() * 8)])).join('');
/** Texte de rareté façon Roblox : lettres épaisses, contour noir, couleurs du dégradé, entrée qui claque, vague continue. */
function rbx(text, rid, cls = '') {
  const L = [...text], n = L.length;
  return `<div class="rbx ${cls}" data-r="${rid}">${L.map((c, i) => `<span class="rl" style="--i:${i};color:${gradAt(rid, n > 1 ? i / (n - 1) : 0.5)}" data-c="${c === ' ' ? '\u00a0' : esc(c)}">${c === ' ' ? '&nbsp;' : esc(c)}</span>`).join('')}</div>`;
}
const titleSize = (tier) => Math.round(Math.min(78, 30 + tier * 3.2));
const oddsOfPx = (px) => RARITY_BY_ID[px.rarity].odds;
const nameOf = (id, anomaly) => (anomaly === 'unreadable' ? scramble(genesOf(id).name) : genesOf(id).name);

// ---------- interface commune ----------
function toast(msg, cls = '') {
  const t = h(`<div class="toast ${cls}">${msg}</div>`);
  $('#toasts').append(t);
  setTimeout(() => t.remove(), 4200);
}
function header() {
  if (!holding) setCredits(S.credits);
  levelUI();
  $('#btn-sound').textContent = S.settings.sound ? '🔊' : '🔇';
  setDot('fuse', game.hasSuggestion());
  setDot('pick', !!game.nextPickaxe() && S.credits >= game.pickCost(game.nextPickaxe()));
  setDot('shop', UPGRADES.some((u) => game.lvl(u.id) < u.max && S.credits >= upgradeCost(u, game.lvl(u.id))));
  setDot('col', S.inv.length >= game.capacity() * 0.9);
}
function setDot(t, on) {
  const b = $(`.tabs [data-tab=${t}]`);
  if (!b) return;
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
let holding = false;
const held = [];
let shownCredits = S.credits, creditTween = 0;
function setCredits(target, ms = 650) {
  cancelAnimationFrame(creditTween);
  const from = shownCredits, t0 = performance.now(), el = $('#credits');
  if (!el) return;
  if (Math.abs(target - from) < 1 || calm()) { shownCredits = target; el.textContent = fmt(target); return; }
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
const gfx = new FX($('#fxlayer'));
const light = () => calm() || perf.lite; // pas de particules : mode calme ou mode fluide
gfx.off = light;
function floater(x, y, html, cls = '', delay = 0) {
  if (light()) return;
  const el = h(`<div class="floater ${cls}" style="left:${x}px;top:${y}px;animation-delay:${delay}s">${html}</div>`);
  document.body.append(el);
  setTimeout(() => el.remove(), 1600 + delay * 1000);
}
function coins(fromEl, n, done) {
  const to = $('#credits')?.closest('.chip');
  if (!fromEl || !to || light() || !n) { done?.(); return; }
  const a = fromEl.getBoundingClientRect(), b = to.getBoundingClientRect();
  let left = n;
  for (let i = 0; i < n; i++) {
    const c = h('<i class="coin">◆</i>');
    const sx = a.left + a.width / 2 + (Math.random() - 0.5) * 60, sy = a.top + a.height / 2 + (Math.random() - 0.5) * 40;
    c.style.left = `${sx}px`; c.style.top = `${sy}px`;
    document.body.append(c);
    const dx = b.left + 18 - sx, dy = b.top + b.height / 2 - sy, mid = (Math.random() - 0.5) * 180;
    const anim = c.animate([
      { transform: 'translate(0,0) scale(.4)', opacity: 0 },
      { transform: `translate(${dx * 0.3 + mid}px, ${dy * 0.3 - 70}px) scale(1.25)`, opacity: 1, offset: 0.35 },
      { transform: `translate(${dx}px, ${dy}px) scale(.7)`, opacity: 1 },
    ], { duration: 650 + Math.random() * 250, delay: i * 45, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'backwards' });
    anim.onfinish = () => { c.remove(); sfx.coin(i); bump(to); if (--left === 0) done?.(); };
  }
}
const bannerQ = [];
let bannerOn = false;
function banner(o) {
  if (light()) { toast(`${o.icon ? `<span class="t-ico">${o.icon}</span> ` : ''}<b>${o.title}</b>${o.sub ? `<br><span class="small muted">${o.sub}</span>` : ''}`, 'gold'); return; }
  bannerQ.push(o); if (!bannerOn) nextBanner(); }
function nextBanner() {
  const o = bannerQ.shift();
  if (!o) { bannerOn = false; return; }
  bannerOn = true;
  const el = h(`<div class="banner ${o.cls || ''}"><div class="b-ico">${o.icon || ''}</div><div class="b-title">${o.title}</div>${o.sub ? `<div class="b-sub">${o.sub}</div>` : ''}</div>`);
  document.body.append(el);
  o.fx?.();
  const dur = o.dur || 1900;
  setTimeout(() => el.classList.add('out'), dur);
  setTimeout(() => { el.remove(); nextBanner(); }, dur + 400);
}
function confetti(n = 1) { gfx.rain({ dur: 1.6 * n, rate: 110, colors: ['#ff3df2', '#21e6ff', '#ffd23f', '#5cff9d', '#ff4d6d', '#8a6bff'], size: [4, 8], sway: 2 }); }
function celebrate(type, d) {
  if (type === 'level') {
    sfx.levelup();
    banner({ icon: '⬆️', title: `NIVEAU ${d.level} !`, sub: `+${fmt(d.reward)} ◆`, cls: 'lvlup', fx: () => { confetti(); gfx.burst({ x: innerWidth / 2, y: innerHeight * 0.32, n: 140, colors: ['#ffd23f', '#fff', '#ff3df2', '#21e6ff'], speed: [3, 12], shape: 'star', glow: true }); gfx.ring({ x: innerWidth / 2, y: innerHeight * 0.32, color: '#ffd23f', r1: 420, width: 12 }); } });
    bump($('#lvl'));
  }
  if (type === 'badge') { const b = BADGES.find((x) => x.id === d.id); toast(`<span class="t-ico">${b.icon}</span> Badge débloqué : <b>${b.name}</b><br><span class="small muted">${b.desc}</span>`, 'gold badge-t'); sfx.badge(); }
  if (type === 'hunt') { toast('🎯 Chasse aux couleurs réussie ! +400 ◆', 'gold'); confetti(0.6); }
  if (type === 'fusionChallenge') toast('⚗️ Défi de fusion du jour réussi ! +800 ◆', 'gold');
  if (type === 'event') {
    sfx.superroll();
    banner({ icon: d.icon, title: d.name.toUpperCase(), sub: `Chance ${multLabel(d.mult)} pendant ${d.secs} s !`, cls: 'event', dur: 2200, fx: () => { gfx.flash({ color: d.color, alpha: 0.3 }); gfx.rain({ dur: 2, rate: 80, colors: [d.color, '#fff', '#ffd23f'], size: [3, 7], shape: 'star' }); } });
    eventUI(); if (tab === 'gen' && !busy) { const o = $('#odds'); if (o) render(); }
  }
  if (type === 'pick') {
    sfx.superroll();
    banner({ icon: '⛏️', title: 'NOUVELLE PIOCHE !', sub: `${esc(d.name)} · chance ${multLabel(d.mult)}`, cls: 'super', dur: 2400, fx: () => { confetti(1.4); gfx.flash({ color: d.col[0], alpha: 0.35 }); gfx.rays({ x: innerWidth / 2, y: innerHeight * 0.32, color: d.col[0], rainbow: !!d.rainbow, n: 18, len: 900, life: 2 }); } });
  }
}
game.on((type, d) => { if (holding) held.push([type, d]); else celebrate(type, d); });
function release() { holding = false; while (held.length) celebrate(...held.shift()); }
/** Sous le bouton : ta pioche, sa chance, et la progression vers la suivante. */
function pickMeter() {
  const box = $('#meter');
  if (!box) return;
  const P = game.pickaxe(), nx = game.nextPickaxe();
  box.innerHTML = `<div class="pickrow"><span class="pk"></span><div class="pk-txt"><b>${esc(P.name)}</b><span class="pk-mult">chance ${multLabel(P.mult)}</span></div>
    ${nx ? `<div class="pk-next"><span class="small muted">Suivante : ${esc(nx.name)} (${multLabel(nx.mult)})</span><div class="bar"><i style="width:${Math.min(100, (S.credits / game.pickCost(nx)) * 100)}%"></i></div><span class="small">${fmt(Math.min(S.credits, game.pickCost(nx)))} / ${fmt(game.pickCost(nx))} ◆</span></div>
      <button class="btn small ${S.credits >= game.pickCost(nx) ? 'gold' : ''}" id="buy-pick" ${S.credits >= game.pickCost(nx) ? '' : 'disabled'}>⛏ Acheter</button>` : '<span class="small muted">Tu as la meilleure pioche du jeu.</span>'}</div>`;
  box.querySelector('.pk').replaceWith(pickaxeCanvas(S.pick, 44, { animate: true }));
  const b = box.querySelector('#buy-pick');
  if (b) b.onclick = () => { if (game.buyPick()) { pickMeter(); header(); const ph = $('#big .pickaxe'); if (ph) ph.replaceWith(bigPick()); } };
}
/** La pioche posée à côté du pixel ; elle frappe à chaque tirage et affiche son multiplicateur. */
function bigPick() {
  const w = h('<div class="pickaxe"></div>');
  w.append(pickaxeCanvas(S.pick, Math.round(BIG() * 0.42), { animate: true }));
  return w;
}
/** La pioche frappe : on voit le calcul de la chance de CE tirage (pioche × frappe × événement). */
function strike(res) {
  const big = $('#big'), P = game.pickaxe();
  if (!big) return;
  let pk = big.querySelector('.pickaxe');
  if (!pk) { pk = bigPick(); big.append(pk); }
  pk.classList.remove('strike'); void pk.offsetWidth; pk.classList.add('strike');
  const st = res?.strike || { mult: 1, name: 'Frappe' }, ev = res?.event, total = res?.luck || game.luck();
  const lb = $('#luckbadge'), eq = $('#luck-eq');
  setTimeout(() => {
    sfx.coin(5);
    if (lb) { lb.innerHTML = `⛏ CHANCE <b>${multLabel(total)}</b>`; lb.style.setProperty('--pc', st.mult >= 10 ? '#ff2e63' : P.col[0]); lb.classList.remove('hit'); void lb.offsetWidth; lb.classList.add('hit'); }
    if (eq) {
      eq.innerHTML = `<span class="eq-part">⛏ ${multLabel(P.mult)}</span><span class="eq-op">×</span><span class="eq-part strike s${Math.min(6, Math.round(Math.log2(st.mult) * 1.4))}">${esc(st.name)} ${multLabel(st.mult)}</span>${ev ? `<span class="eq-op">×</span><span class="eq-part ev" style="--ec:${ev.color}">${ev.icon} ${multLabel(ev.mult)}</span>` : ''}<span class="eq-op">=</span><span class="eq-total">${multLabel(total)}</span>`;
      eq.classList.remove('show'); void eq.offsetWidth; eq.classList.add('show');
    }
    const r = big.getBoundingClientRect();
    gfx.burst({ x: r.left + r.width * 0.62, y: r.top + r.height * 0.32, n: 22 + Math.min(40, S.pick * 2) + st.mult * 4, colors: [...P.col, '#fff'], speed: [2, 7 + Math.min(8, st.mult)], size: [2, 4], shape: 'star', glow: S.pick >= 10 || st.mult >= 5, life: [0.3, 0.8] });
    if (st.mult >= 5) {
      gfx.ring({ x: r.left + r.width * 0.62, y: r.top + r.height * 0.32, color: st.mult >= 10 ? '#ff2e63' : '#ffb81c', r1: 260, width: 8 }).shake(st.mult >= 10 ? 14 : 6);
      floater(r.left + r.width * 0.62, r.top + r.height * 0.15, `${esc(st.name)} ${multLabel(st.mult)} !`, st.mult >= 10 ? 'f-crit' : 'f-strike');
      if (st.mult >= 10) { sfx.superroll(); gfx.flash({ color: '#ff2e63', alpha: 0.25 }); }
    }
  }, 170);
}
let comboTimer = 0;
function comboUI() {
  const el = $('#combo');
  if (!el) return;
  const c = S.combo, m = comboMult(c);
  el.classList.toggle('on', c > 0); el.classList.toggle('hot', c >= 20); el.classList.toggle('max', c >= 50);
  el.innerHTML = c > 0 ? `<span class="fire">🔥</span><b>COMBO ${c}</b><span>crédits ×${m.toFixed(2).replace('.', ',')}</span><i class="drain" style="animation-duration:${COMBO_WINDOW}ms"></i>` : '';
  bump(el);
  clearTimeout(comboTimer);
  comboTimer = setTimeout(() => { if (Date.now() - S.lastRoll >= COMBO_WINDOW && !busy) { S.combo = 0; comboUI(); } }, COMBO_WINDOW + 50);
}
function pressFx() {
  const b = $('#btn-gen'); if (!b) return;
  b.classList.remove('press'); void b.offsetWidth; b.classList.add('press');
  const r = b.getBoundingClientRect();
  gfx.burst({ x: r.left + r.width / 2, y: r.top + r.height / 2, n: 18, colors: ['#fff', '#ff3df2', '#21e6ff'], speed: [2, 6], size: [2, 4], life: [0.3, 0.6], gravity: 0.05 });
  gfx.ring({ x: r.left + r.width / 2, y: r.top + r.height / 2, color: '#fff', r0: 30, r1: 140, width: 4, life: 0.4 });
}
let startBg = () => {};
(function background() {
  const cv = $('#bg'), ctx = cv.getContext('2d');
  const cols = ['#ef2234', '#ff3346', '#a50d1f', '#ff8a95', '#ffb81c'];
  const parts = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), s: 2 + Math.random() * 5, v: 0.00004 + Math.random() * 0.00012, a: 0.06 + Math.random() * 0.22, ph: Math.random() * 6.28, c: cols[Math.floor(Math.random() * cols.length)] }));
  let W = 0, H = 0, last = 0, on = false, prev = 0;
  const size = () => { W = cv.width = innerWidth; H = cv.height = innerHeight; };
  addEventListener('resize', size); size();
  const loop = (now) => {
    note((now - prev) / 1000); prev = now;
    if (calm() || perf.lite) { on = false; ctx.clearRect(0, 0, W, H); return; }
    requestAnimationFrame(loop);
    if (now - last < 31 || !$('#reveal').hidden) return; // 30 images par seconde, et rien derrière une révélation
    const dt = Math.min(60, now - last); last = now;
    ctx.clearRect(0, 0, W, H);
    for (const p of parts) {
      p.y -= p.v * dt; if (p.y < -0.02) { p.y = 1.02; p.x = Math.random(); }
      ctx.globalAlpha = p.a * (0.6 + 0.4 * Math.sin(now / 900 + p.ph));
      ctx.fillStyle = p.c;
      ctx.fillRect(p.x * W + Math.sin(now / 2000 + p.ph) * 12, p.y * H, p.s, p.s);
    }
  };
  startBg = () => { if (!on && !calm() && !perf.lite) { on = true; requestAnimationFrame(loop); } };
  startBg();
})();

// ---------- événements aléatoires ----------
let evTimer = 0;
function eventUI() {
  const bar = $('#eventbar'), ev = game.event();
  document.body.classList.toggle('has-event', !!ev);
  if (ev) document.body.style.setProperty('--ec', ev.color);
  if (!bar) return;
  if (!ev) { bar.innerHTML = ''; bar.classList.remove('on'); return; }
  const left = Math.max(0, Math.ceil((ev.until - Date.now()) / 1000));
  bar.classList.add('on');
  bar.style.setProperty('--ec', ev.color);
  bar.innerHTML = `<span class="ev-ico">${ev.icon}</span><b>${esc(ev.name)}</b><span class="ev-mult">${multLabel(ev.mult)}</span><span class="ev-left">${left} s</span><i style="width:${(left / ev.secs) * 100}%"></i>`;
}
let evWas = null, evAcc = 0;
setInterval(() => {
  if (document.hidden) return;
  const ev = game.event();
  if (evWas && !ev) { toast('L\'événement est terminé.'); if (tab === 'gen' && !busy) render(); }
  evWas = ev;
  if (++evAcc >= EVENT_CHECK_SECS) { evAcc = 0; game.tickEvent(); }
  eventUI();
}, 1000);

// ---------- onglets ----------
let tab = 'gen';
const VIEWS = { gen: viewGen, col: viewCol, fuse: viewFuse, pick: viewPick, shop: viewShop, profile: viewProfile, lb: viewLb };
$('#tabs').onclick = (e) => { const b = e.target.closest('button[data-tab]'); if (b) go(b.dataset.tab); };
$('#btn-sound').onclick = () => { S.settings.sound = sound.on = !S.settings.sound; header(); };
function go(t) {
  if (tab !== t) colState.n = fuseShown = 0;
  tab = t;
  for (const b of $$('.tabs button')) b.classList.toggle('on', b.dataset.tab === t);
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
// GÉNÉRATEUR : le pixel au centre, le bouton dessous ; en dessous, les chances et les défis
// =====================================================================
let busy = false, autoTimer = 0, lastResults = [], holdScale = 1;
// le pixel, le titre et le bouton tiennent dans l'écran, au-dessus de la barre d'onglets
const BIG = () => Math.round(Math.max(150, Math.min(380, innerWidth * 0.68, innerHeight - 470)));
function viewGen() {
  const el = h(`<div class="gen2">
    <section class="stage hero-gen">
      <canvas class="stage-fx"></canvas>
      <div class="world-line"><span class="tag">♾️ Pixels infinis${game.perRoll() > 1 ? ` · ⛏️ ×${game.perRoll()}` : ''}</span><span class="luckbadge" id="luckbadge"></span></div>
      <div class="eventbar" id="eventbar"></div>
      <div class="big" id="big" style="--big:${BIG()}px"></div>
      <div class="luck-eq" id="luck-eq"></div>
      <div class="big-info" id="big-info"></div>
      <div class="extras" id="extras"></div>
      <div class="gen-controls"><button class="btn primary gen-btn" id="btn-gen"><span class="gb-label">GÉNÉRER</span><i class="cool"></i></button></div>
      <div class="combo" id="combo"></div>
      <div class="meter" id="meter"></div>
      ${goalStrip()}
      <a class="scroll-hint" href="#below">▼ Chances, défis et derniers pixels</a>
    </section>
    <div class="below" id="below">
      <section class="panel"><h3>Chances actuelles</h3><div class="odds" id="odds"></div><p class="small muted" id="luck-detail" style="margin-top:8px"></p></section>
      <section class="panel"><h3>Défis du jour</h3><div id="daily"></div></section>
      <section class="panel"><h3>Derniers pixels</h3><div class="history" id="history"></div></section>
      <section class="panel"><h3>Réglages</h3><div class="col-gap">
        ${game.lvl('auto') ? `<label class="switch"><input type="checkbox" id="auto" ${S.auto ? 'checked' : ''}> Auto-générateur</label>` : '<span class="muted small">🤖 L\'Auto-générateur se débloque à l\'Atelier.</span>'}
        <label class="switch"><input type="checkbox" id="calm" ${calm() ? 'checked' : ''}> Réduire les animations</label>
        <label class="switch"><input type="checkbox" id="lite" ${perf.lite ? 'checked' : ''}> Mode fluide <small class="muted">(pour tablettes et appareils lents)</small></label>
        <label class="switch"><input type="checkbox" id="spin" ${S.settings.spin && !calm() ? 'checked' : ''} ${calm() ? 'disabled' : ''}> Tirage animé</label>
        <label class="switch"><input type="checkbox" id="fuse-anim" ${fuseShow() ? 'checked' : ''} ${light() ? 'disabled' : ''}> Animation de fusion</label>
        <div class="anim-filter"><b>Animations d'ouverture</b><p class="muted small">${calm() ? 'Plus rien ne bouge dans le jeu. Touche une rareté pour garder quand même son animation d\'ouverture.' : 'Une fois une animation vue, tu peux la couper : le pixel s\'affiche alors directement, sans grand écran ni pause, même s\'il est nouveau. Ça vaut aussi pour les fusions.'}</p><div class="anim-list" id="anim-list"></div></div>
        <span class="muted small">Espace pour générer · ${game.perRoll()} pixel${game.perRoll() > 1 ? 's' : ''} par génération · collection ${S.inv.length} / ${game.capacity()}</span>
      </div></section>
    </div>
  </div>`);
  // chances : les plus rares en premier et en plus grand
  const odds = el.querySelector('#odds'), L = game.luck();
  [...RARITIES].reverse().forEach((r) => {
    const i = RARITIES.indexOf(r), o = game.oddsOf(r.id), p = Math.min(1, i === 0 ? 0.5 : 1 / o);
    odds.append(h(`<div data-r="${r.id}" style="--sz:${(12 + i * 0.55).toFixed(1)}px"><b class="rtxt">${r.name}</b><span class="obar"><i style="width:${Math.max(1.5, (Math.log10(1 + p * 1e13) / 13) * 100)}%"></i></span><span>${i === 0 ? '1 / 2' : o <= 1 ? 'garanti' : oddsLabel(Math.max(1, Math.round(o)))}</span></div>`));
  });
  el.querySelector('#luck-detail').innerHTML = `Chance = <b>pioche</b> (${esc(game.pickaxe().name)} ${multLabel(game.pickaxe().mult)}) × <b>frappe</b> (tirée à chaque tirage, de ×1 à ×25) × <b>événement</b> en cours. Les chances ci-dessus comptent la pioche et l'événement.`;
  queueMicrotask(eventUI);
  el.querySelector('#luckbadge').innerHTML = `⛏ CHANCE <b>${multLabel(L)}</b>`;
  el.querySelector('#daily').append(...dailyCards());
  fillHistory(el.querySelector('#history'));
  el.querySelector('#btn-gen').onclick = doGenerate;
  el.querySelector('.rb-goal').onclick = () => (game.canRebirth() ? askRebirth() : go('profile'));
  const auto = el.querySelector('#auto');
  if (auto) auto.onchange = () => { S.auto = auto.checked; scheduleAuto(); };
  el.querySelector('#calm').onchange = (e) => { S.settings.calm = e.target.checked; applyCalm(); };
  el.querySelector('#lite').onchange = (e) => setLite(e.target.checked);
  el.querySelector('#spin').onchange = (e) => { S.settings.spin = e.target.checked; };
  el.querySelector('#fuse-anim').onchange = (e) => { S.settings.fuseAnim = e.target.checked; save(); };
  fillAnimFilter(el.querySelector('#anim-list'));
  el.querySelector('.scroll-hint').onclick = (e) => { e.preventDefault(); $('#below')?.scrollIntoView({ behavior: smooth() }); };
  queueMicrotask(() => { showResults(lastResults, false); pickMeter(); comboUI(); });
  return el;
}
function applyCalm() {
  calmClass(); gfx.stop(); stageFX?.stop(); startBg(); save();
  const y = scrollY; render(); scrollTo(0, y);
}
/** Mode fluide : les vidéos des raretés à portée se téléchargent en avance, des plus courantes aux plus rares. */
const warmFilms = () => {
  if (calm() && !S.settings.animOn?.length) return;
  const top = Math.min(MAX_TIER, Math.max(S.runBest, 3) + 2), from = perf.lite ? 3 : 15, L = [];
  for (let t = Math.min(REBIRTH_TIER, top); t >= from; t--) L.push(String(t), ...(t === 18 ? ['18b'] : []));
  if (top >= 18) L.push(...NUMBERS.map((n) => n.key));
  if (top >= REBIRTH_TIER && perf.lite) L.push('rebirth');
  preloadFilms(L);
};
setTimeout(warmFilms, 1500);
perf.onChange = () => { warmFilms(); startBg(); gfx.dirty = true; const c = $('#lite'); if (c) c.checked = perf.lite; };
sysCalm.addEventListener?.('change', () => { if (S.settings.calm == null) applyCalm(); });
function fillHistory(box) {
  // un tirage n'ajoute qu'une vignette : on garde les autres
  const ids = S.history.map((x) => `${x.id}${x.e}${x.a}`), old = box.ids;
  box.ids = ids;
  if (old?.length && ids.length > 1 && ids.slice(1).every((k, i) => k === old[i])) {
    const x = S.history[0], c = pixelCanvas(it(x.id, { effect: x.e, anomaly: x.a }), 40);
    c.title = genesOf(x.id).name; box.prepend(c);
    while (box.children.length > 30) box.lastChild.remove();
    return;
  }
  box.innerHTML = '';
  for (const x of S.history.slice(0, 30)) { const c = pixelCanvas(it(x.id, { effect: x.e, anomaly: x.a }), 40); c.title = genesOf(x.id).name; box.append(c); }
  if (!S.history.length) box.append(h('<span class="muted small">Rien pour l\'instant.</span>'));
}
function dailyCards() {
  const d = S.daily, g = HUNT_GROUPS.find((x) => x.id === d.hunt.group), dp = genesOf(d.dailyId), got = S.dailyFound.includes(d.day);
  const a = h(`<div class="goal"><div class="dp"></div><div class="grow"><b>Pixel du jour : ${esc(dp.name)}</b><p class="small muted">N'existe qu'aujourd'hui · 1 chance sur ${fmt(1 / DAILY_CHANCE)} par pixel généré.</p></div><b>${got ? '✔' : '…'}</b></div>`);
  a.querySelector('.dp').replaceWith(pixelCanvas(it(d.dailyId), 56, { animate: true }));
  return [
    a,
    h(`<div class="goal"><span class="g-ico">🎯</span><div class="grow"><b>Chasse aux couleurs</b><p class="small muted">Génère ${HUNT_GOAL} pixels ${g.name} · +400 ◆</p><div class="bar"><i style="width:${Math.min(100, (d.hunt.n / HUNT_GOAL) * 100)}%;background:${g.hex}"></i></div></div><b>${d.hunt.done ? '✔' : `${d.hunt.n}/${HUNT_GOAL}`}</b></div>`),
    h(`<div class="goal"><span class="g-ico">⚗️</span><div class="grow"><b>Défi de fusion</b><p class="small muted">Réussis une fusion aujourd'hui · +800 ◆</p></div><b>${d.fusion.done ? '✔' : '…'}</b></div>`),
  ];
}

/** Affiche le résultat : le meilleur pixel en grand, les autres en petit dessous. */
function showResults(res, fresh = true) {
  const big = $('#big'), info = $('#big-info'), extras = $('#extras');
  if (!big) return;
  big.innerHTML = ''; extras.innerHTML = ''; info.innerHTML = '';
  if (!res.length) {
    big.append(h('<div class="big-ph"><span>?</span></div>'), bigPick());
    info.innerHTML = '<div class="nm">Un seul pixel peut tout changer.</div><div class="muted small">Il existe une infinité de pixels. Lequel sera le tien ?</div>';
    return;
  }
  const top = res.reduce((a, b) => (b.tier > a.tier ? b : a), res[0]);
  const c = pixelCanvas(it(top.id, { effect: top.effect, anomaly: top.anomaly }), BIG(), { animate: true });
  c.classList.add(fresh ? 'land' : 'still');
  c.style.cursor = 'pointer';
  c.onclick = () => { const x = S.inv.find((y) => y.u === top.u); if (x) openPixel(x); };
  const R = RARITY_BY_ID[top.rarity], px = genesOf(top.id);
  big.dataset.r = top.rarity;
  big.style.setProperty('--tier', top.tier);
  if (top.tier >= 1) big.append(h(`<div class="sun ${fresh ? 'go' : ''}" data-r="${top.rarity}"></div>`));
  big.append(c, bigPick());
  info.dataset.r = top.rarity;
  info.innerHTML = `<div class="rar-title ${fresh ? 'slam' : ''}" style="--fs:${titleSize(top.tier)}px">${rbx(px.num ? `NOMBRE ${px.num.num}` : R.name.toUpperCase(), top.rarity, top.tier >= 5 ? 'hot' : '')}</div>
    <div class="nm-small">${px.legend ? `<span class="legend-tag">📜 Légende ${LEGENDS.indexOf(px.legend) + 1} / ${LEGENDS.length}</span> ` : ''}${esc(nameOf(top.id, top.anomaly))}</div>
    <div class="tags"><span class="odds-chip">${top.tier ? `1 chance sur ${fmt(oddsOfPx(px))}` : '1 chance sur 2'}</span>${top.effect !== 'none' ? `<span class="tag">${EFFECT_BY_ID[top.effect].name}</span>` : ''}${top.anomaly ? `<span class="tag anom">⚠ ${ANOMALY_BY_ID[top.anomaly].name}</span>` : ''}${top.daily ? '<span class="tag gold">📅 Pixel du jour</span>' : ''}</div>`;
  if (fresh && top.isNew) {
    const sig = h(`<div class="newsig"><div style="--fs:${Math.round(BIG() * 0.17)}px">${rbx('NOUVEAU !', 'legendary', 'hot')}</div><span class="newsig-sub">${top.newNumber ? `Nombre découvert · ${S.numbers.length} / ${NUMBERS.length}` : top.newLegend ? `Légende découverte · ${S.legends.length} / ${LEGENDS.length}` : `Premier pixel ${R.name}`}</span></div>`);
    big.append(sig);
  }
  for (const r of res) {
    if (r === top) continue;
    const e = h(`<div class="mini-res" data-r="${r.rarity}" title="${esc(genesOf(r.id).name)}"></div>`);
    e.append(pixelCanvas(it(r.id, { effect: r.effect, anomaly: r.anomaly }), 64), h(`<span class="rar">${R.id === r.rarity ? R.name : RARITY_BY_ID[r.rarity].name}</span>`));
    extras.append(e);
  }
}

// ---------- tirage animé : des pixels au hasard défilent au centre puis ralentissent ----------
const FILLER_W = [40, 26, 15, 9, 5, 3, 1.2, 0.8, 0.5, 0.35, 0.25, 0.15, 0.1, 0.06, 0.04, 0.03, 0.02, 0.015, 0.01, 0.008];
function fillerId() {
  let r = Math.random() * FILLER_W.reduce((a, b) => a + b, 0), t = 0;
  while ((r -= FILLER_W[t]) > 0 && t < MAX_TIER) t++;
  return pixelId(t, randomSeed());
}
function shuffle(res, done) {
  const big = $('#big');
  if (!big || !S.settings.spin || calm()) return done();
  const top = Math.max(...res.map((r) => r.tier));
  const size = BIG(), dpr = Math.min(perf.lite ? 1 : 1.5, devicePixelRatio || 1);
  big.innerHTML = ''; $('#big-info').innerHTML = '<div class="nm shuffling">…</div>'; $('#extras').innerHTML = '';
  const cv = document.createElement('canvas');
  cv.width = cv.height = size * dpr; cv.style.width = cv.style.height = `${size}px`;
  cv.className = 'px-canvas shuffle';
  big.append(cv, bigPick());
  strike(res);
  const ctx = cv.getContext('2d');
  // plus de suspense quand c'est rare : le défilement ralentit plus longtemps
  const best = res.find((r) => r.tier === top) || res[0];
  const extra = ((top >= 2 ? 400 : 0) + (top >= 3 ? 400 : 0) + (top >= 4 ? 300 * Math.min(8, top - 3) : 0)) * animSpeed(best, res.luck);
  const dur = Math.max(1000, game.rollTime() * 1300) + (perf.lite ? extra * 0.5 : extra);
  const t0 = performance.now();
  let last = 0, cur = fillerId(), drawn = '', skip = false, lit = false;
  const nm = $('#big-info .nm');
  big.onclick = () => { skip = true; };
  const frame = (now) => {
    const k = skip ? 1 : Math.min(1, Math.max(0, (now - t0) / dur));
    const interval = (perf.lite ? 120 : 45) + k * k * 380;
    if (!perf.lite) cv.style.transform = `rotate(${Math.sin(now / 35) * k * (top >= 3 ? 4 : 1.5)}deg) scale(${1 + k * 0.04})`;
    if (top >= 2 && k > 0.55 && !lit) { lit = true; big.style.setProperty('--sus', TIER_COLORS[top]); big.classList.add('suspense'); }
    if (now - last > interval && k < 1) {
      last = now; cur = fillerId();
      const g = genesOf(cur);
      if (nm) nm.innerHTML = `<div class="rar-title" style="--fs:${Math.round(titleSize(g.tier) * 0.8)}px">${rbx(RARITIES[g.tier].name.toUpperCase(), g.rarity, 'still')}</div>`;
      cv.classList.remove('tickpop'); void cv.offsetWidth; cv.classList.add('tickpop');
      sfx.tick(g.rarity);
    }
    if (drawn !== cur) {
      drawn = cur;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
      drawPixel(ctx, cv.width / 2, cv.height / 2, cv.width, it(cur), now / 1000, { still: true });
    }
    if (k < 1) requestAnimationFrame(frame);
    else { big.onclick = null; cv.style.transform = ''; big.classList.remove('suspense'); done(); }
  };
  requestAnimationFrame(frame);
}

// ---------- effets dans la zone du générateur ----------
let stageFX = null;
function ensureStageFX() {
  const cv = $('.stage-fx');
  if (!cv) return null;
  if (!stageFX || stageFX.cv !== cv) {
    stageFX?.stop();
    stageFX = new FX(cv); stageFX.off = light;
    stageFX.onShake = (x, y) => { const st = $('.hero-gen'); if (st) st.style.transform = x || y ? `translate(${x}px,${y}px)` : ''; };
  }
  return stageFX;
}
function stageEffects(res) {
  const fx = ensureStageFX();
  if (!fx || light()) return;
  fx.size();
  const base = fx.cv.getBoundingClientRect(), cvs = [$('#big canvas'), ...$$('#extras canvas')];
  const top = res.reduce((a, b) => (b.tier > a.tier ? b : a), res[0]);
  const ordered = [top, ...res.filter((r) => r !== top)];
  ordered.forEach((r, i) => {
    if (animOff(r.tier)) return;
    const c = cvs[i]?.getBoundingClientRect();
    const x = c ? c.left - base.left + c.width / 2 : fx.cx, y = c ? c.top - base.top + c.height / 2 : fx.cy;
    const col = TIER_COLORS[r.tier], pal = TIER_PALETTES[r.tier], pc = r.px.color, big = i === 0 ? 1.6 : 0.8;
    fx.burst({ x, y, n: Math.round((14 + r.tier * 30) * big), colors: [...pal, pc, '#fff'], speed: [1.5, (3.5 + r.tier * 1.5) * big], size: [2, 4 + r.tier * 0.4], shape: r.tier >= 2 ? 'star' : 'sq', glow: r.tier >= 2 });
    if (i === 0 && r.tier >= 1) { fx.shatter({ x, y, cells: cellsOf(r.id, 60 + Math.min(100, r.tier * 14)), size: (c?.width || 160) * 0.66, power: 2.5 + r.tier * 0.6 }).wave({ x, y, color: col, r1: 130 + r.tier * 26, cell: 10 }); }
    if (r.tier >= 1) fx.ring({ x, y, color: col, r1: (90 + r.tier * 40) * big, width: 3 + r.tier * 2 });
    if (r.tier === 1) fx.wave({ x, y, color: '#fff', r1: 110, cell: 8, delay: 0.1 });
    if (r.tier === 2) fx.flash({ color: col, alpha: 0.18 }).vortex({ x, y, colors: [col, '#fff'], r: 130, n: 50, arms: 2, size: 5, life: 1.1 });
    if (r.tier >= 3) {
      fx.flash({ color: col, alpha: 0.35 }).shake(9);
      for (let k = 0; k < 4; k++) fx.bolt({ x1: x + (Math.random() - 0.5) * 300, y1: 0, x2: x, y2: y, color: col, delay: k * 0.07 });
      fx.rays({ x, y, color: col, n: 12, len: 320, life: 1.6 });
    }
    if (r.anomaly) { fx.glitch({ life: 0.9 }); fx.burst({ x, y, n: 50, colors: ['#ff00b4', '#00ffd0', '#fff'], speed: [2, 7] }); }
  });
}
/** La rareté claque à l'écran : étincelles autour du titre, tremblement, son. */
function titleFx(r) {
  const t = $('#big-info .rbx');
  if (!t || light() || animOff(r.tier)) return;
  const b = t.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, pal = TIER_PALETTES[r.tier];
  setTimeout(() => {
    gfx.burst({ x, y, n: 10 + r.tier * 8, colors: [...pal, '#fff'], speed: [1.5, 3 + r.tier * 0.6], size: [2, 5], shape: 'star', glow: r.tier >= 3, life: [0.4, 0.9], gravity: 0.03 });
    if (r.tier >= 2) gfx.ring({ x, y, color: TIER_COLORS[r.tier], r0: b.width * 0.3, r1: b.width * 0.9, width: 4, life: 0.5 });
    if (r.isNew) { const n = $('.newsig .rbx')?.getBoundingClientRect(); if (n) { gfx.burst({ x: n.left + n.width / 2, y: n.top + n.height / 2, n: 60, colors: ['#ffd23f', '#fff7a0', '#fff', '#ff9500'], speed: [2, 8], shape: 'star', glow: true }); sfx.badge(); } }
  }, 260);
}
function rewardFx(res) {
  const cvs = [$('#big canvas'), ...$$('#extras canvas')];
  const top = res.reduce((a, b) => (b.tier > a.tier ? b : a), res[0]);
  const ordered = [top, ...res.filter((r) => r !== top)];
  let pending = 0;
  ordered.forEach((r, i) => {
    const c = cvs[i]; if (!c) return;
    const rc = c.getBoundingClientRect(), x = rc.left + rc.width / 2, y = rc.top + (i ? 0 : rc.height * 0.2);
    floater(x, y, `+${fmt(r.value)} ◆`, 'f-cred', i * 0.06);
    floater(x + 34, y + 28, `+${r.xp} XP`, 'f-xp', 0.15 + i * 0.06);
    pending++;
    coins(c, Math.min(14, 2 + r.tier * 3), () => { if (--pending === 0) { setCredits(S.credits); levelUI(); } });
  });
  if (!pending) { setCredits(S.credits); levelUI(); }
  if (top.tier >= 2) { const v = $('#vignette'); v.style.setProperty('--rc', TIER_COLORS[top.tier]); v.classList.remove('pulse'); void v.offsetWidth; v.classList.add('pulse'); }
  if (res.some((r) => r.autoRecycled)) toast('🗄️ Collection pleine : le pixel le moins rare a été recyclé. Astuce : ⚡ Fusion express dans l\'onglet Fusion, ou agrandis ton Coffre à l\'Atelier.');
}

let toldReady = game.canRebirth();
/** Dernière rareté obtenue : on annonce que la renaissance est possible. */
function tellReady() {
  if (!game.canRebirth()) { toldReady = false; return; }
  if (toldReady) return;
  toldReady = true; toast('🔥 <b>Tu as atteint AU-DELÀ !</b><br>Tu peux maintenant renaître, depuis ton profil.', 'gold');
}
function doGenerate() {
  if (busy || !$('#reveal').hidden) return;
  busy = true; holding = true;
  pressFx();
  const res = game.generate();
  lastResults = res;
  if (res.smelted?.length) { const b = res.smelted.reduce((a, x) => (x.tier > a.tier ? x : a)); toast(`⚗️ Fusionneuse : ${fmt(res.smelted.length)} fusions, au mieux ${rarityTag(b.rarity)}`); if (b.tier >= 15 || b.isNew) { b.fused = true; res.prize = b; } }
  const top = res.reduce((a, b) => (b.tier > a.tier || (b.anomaly && !a.anomaly) ? b : a), res[0]);
  header(); comboUI();
  const btn = $('#btn-gen');
  if (btn) btn.disabled = true;
  const t0 = performance.now(), cool = game.rollTime() * 1000;
  shuffleGo(res, () => {
    sfx.gen(top.tier);
    showResults(res);
    requestAnimationFrame(() => { stageEffects(res); rewardFx(res); titleFx(top); });
    pickMeter(); release();
    // plus ta chance rend une rareté courante, plus son animation raccourcit (une vraie découverte reste longue)
    const sp = animSpeed(top, res.luck);
    const cut = !calm() && animOff(top.tier); // coupée par le joueur : jamais de grand écran ni de pause, même pour un pixel jamais vu
    const big = calm() ? animOn(top.tier) : !cut && (top.tier >= 4 || top.newAnomaly || (top.tier === 3 && top.isNew)) && (top.isNew || top.newAnomaly || sp > 0.3);
    // pause une fois l'animation finie : la même pour toutes les raretés
    const hold = big ? HOLD_MS * holdScale : 0;
    const prize = res.prize && opens(res.prize.tier) && (!big || res.prize.tier > top.tier) ? res.prize : null;
    if (prize) { onRevealClose = null; setTimeout(() => reveal(prize, HOLD_MS * holdScale, 1), 250); } else if (big) setTimeout(() => reveal(top, hold, sp), top.tier >= 4 ? 250 : 120);
    setTimeout(() => {
      busy = false;
      const b = $('#btn-gen'); if (b) { b.disabled = false; b.classList.remove('holding'); }
      if ($('#reveal').hidden) tellReady();
      const gs = $('.rb-goal'); if (gs) { const n = h(goalStrip()); if (gs.outerHTML !== n.outerHTML) { n.onclick = gs.onclick; gs.replaceWith(n); } }
      if (tab === 'gen') { const hh = $('#history'); if (hh) fillHistory(hh); const d = $('#daily'); const k = JSON.stringify([S.daily, S.dailyFound.length]); if (d && d.key !== k) { d.key = k; d.replaceChildren(...dailyCards()); } }
      if (!big && !prize) scheduleAuto();
    }, Math.max(hold, cool - (performance.now() - t0)));
  });
}
/** Raretés à grande animation (Épique et au-dessus) : on peut couper celles déjà vues. */
const animOn = (t) => Array.isArray(S.settings.animOn) && S.settings.animOn.includes(t); // mode calme : liste de ce qu'on garde
const animOff = (t) => Array.isArray(S.settings.animOff) && S.settings.animOff.includes(t);
/** Après une fusion : montrer la grande ouverture de cette rareté ? */
const opens = (t) => (calm() ? animOn(t) : t >= 4 && !animOff(t));
const fuseShow = () => !light() && S.settings.fuseAnim !== false; // pixels qui tourbillonnent avant le résultat
function fillAnimFilter(box) {
  if (!box) return;
  box.replaceChildren();
  [...RARITIES].map((r, i) => [r, i]).filter(([, i]) => i >= 3).reverse().forEach(([r, i]) => {
    const quiet = calm(), seen = S.found[i] > 0 || quiet, on = quiet ? animOn(i) : !animOff(i);
    const b = h(`<button type="button" class="anim-chip ${seen ? (on ? 'on' : 'off') : 'locked'}" data-r="${r.id}" ${seen ? '' : 'disabled'} aria-pressed="${seen && on}" title="${seen ? (on ? 'Animation active : touche pour la couper' : 'Animation coupée : touche pour la voir') : 'Pas encore vue'}">
      <span class="rtxt">${seen ? r.name : '???'}</span><i>${seen ? (on ? '✓' : '✕') : '🔒'}</i></button>`);
    if (seen) b.onclick = () => {
      const k = quiet ? 'animOn' : 'animOff', set = new Set(S.settings[k] || []);
      set.has(i) ? set.delete(i) : set.add(i);
      S.settings[k] = [...set].sort((a, c) => a - c);
      save(); fillAnimFilter(box); sfx.click?.();
    };
    box.append(b);
  });
}
/**
 * Vitesse d'animation d'un tirage (0,15 à 1) : 1 tant que la rareté reste rare pour ta chance actuelle,
 * de plus en plus court quand ta pioche la rend courante. Une première découverte garde au moins 60 %.
 */
function animSpeed(r, luck = 1) {
  const odds = RARITIES[r.tier]?.odds || 1;
  if (odds <= 2) return 1;
  const left = Math.max(1, odds / Math.max(1, luck)); // il te faut encore « 1 sur left » tirages
  let k = Math.min(1, Math.log10(left) / Math.min(Math.log10(odds), 4)); // au-delà de 1 sur 10 000 : pleine durée
  k = 0.15 + 0.85 * Math.max(0, k);
  if (!calm() && animOff(r.tier)) return 0.15; // animation coupée par le joueur
  if (r.isNew || r.newAnomaly) k = Math.max(k, 0.6);
  return Math.min(1, k);
}
function shuffleGo(res, done) { if (!S.settings.spin || calm()) strike(res); shuffle(res, done); }
function scheduleAuto() {
  clearTimeout(autoTimer);
  if (!S.auto || !game.lvl('auto')) return;
  autoTimer = setTimeout(() => {
    if (!busy && tab === 'gen' && $('#reveal').hidden && $('#modal').hidden && !document.hidden) doGenerate();
    else scheduleAuto();
  }, 120);
}

// ---------- grande révélation ----------
let ritual = null, overlayFX = null, revealState = null, onRevealClose = null;
function openOverlay(rc) {
  const el = $('#reveal');
  el.style.setProperty('--rc', rc);
  ritual?.stop(); ritual = null;
  el.innerHTML = '<canvas class="burst"></canvas><div class="box"></div>';
  el.hidden = false; document.documentElement.classList.add('showing');
  overlayFX?.stop();
  overlayFX = new FX(el.querySelector('.burst'));
  overlayFX.onShake = (x, y) => { const b = el.querySelector('.box'); if (b) b.style.transform = x || y ? `translate(${x}px,${y}px)` : ''; };
  return el.querySelector('.box');
}
const letters = (txt, rid, d0 = 0) => {
  const n = txt.length;
  return [...txt].map((ch, i) => `<span style="color:${rid ? gradAt(rid, n > 1 ? i / (n - 1) : 0.5) : '#ff6bd5'};animation-delay:${d0 + i * 0.05}s, ${0.8 + i * 0.07}s">${ch === ' ' ? '&nbsp;' : esc(ch)}</span>`).join('');
};
/** Grandes animations en vidéo : le film, quelques textes, et rien d'autre ne tourne. */
let film = null;
function filmStage(name, opts) {
  const el = $('#reveal');
  clearTimeout(autoTimer); film?.stop(); ritual?.stop(); ritual = null; overlayFX?.stop(); gfx.stop(); stageFX?.stop();
  el.innerHTML = '<div class="film-text"></div><div class="f-skip" hidden></div>'; el.className = 'filmed'; el.hidden = false;
  document.documentElement.classList.add('showing');
  film = playFilm(el, name, opts);
  // un premier toucher prévient, le second passe à la fin : on ne rate plus une animation par accident
  const sk = el.querySelector('.f-skip'); let armed = 0;
  return { box: el.querySelector('.film-text'), skip: (direct) => { if (direct || performance.now() - armed < 2600) { sk.hidden = true; film?.skip(); return; } armed = performance.now(); sk.textContent = 'Touche encore pour passer'; sk.hidden = false; setTimeout(() => { if (performance.now() - armed > 2500) sk.hidden = true; }, 2600); } };
}
/** Textes pendant le film : l'incantation phrase par phrase, puis la montée de Commun jusqu'à la rareté. */
function filmWords(box, chant, steps) {
  let line = -1, step = -1;
  return (t) => {
    const l = chant.findIndex((c) => t >= c.at && t < c.to);
    if (l !== line) { line = l; box.querySelector('.f-chant')?.remove(); if (l >= 0) { box.append(h(`<div class="f-chant" style="--d:${(chant[l].to - chant[l].at).toFixed(2)}s">« ${esc(chant[l].text)} »</div>`)); sfx.whoosh(); } }
    let k = -1; while (k + 1 < steps.length && t >= steps[k + 1]) k++;
    if (k !== step) { step = k; box.querySelector('.f-step')?.remove(); if (k >= 0) { box.append(h(`<div class="f-step" style="--s:${(0.7 + (0.5 * k) / steps.length).toFixed(2)}"><span class="rtxt" data-r="${RARITIES[k].id}">${RARITIES[k].name.toUpperCase()}</span></div>`)); sfx.step(k); } }
  };
}
function revealFilm(r, hold, speed) {
  const px = genesOf(r.id), num = px.num, R = RARITY_BY_ID[r.rarity], isAnom = r.anomaly && r.tier < 4, el = $('#reveal');
  el.style.setProperty('--rc', isAnom ? '#ff6bd5' : R.color);
  const st = revealState = { phase: 'film', timers: [], raf: 0 }, wait = hold || HOLD_MS * holdScale, tier = Math.max(3, r.tier);
  const P = num ? NUM_PLAN[num.key] : plan(tier), chant = num ? P.chant.map(([text, at, to]) => ({ text, at, to })) : P.chant;
  let shownAt = 0, words = null;
  const { box, skip } = filmStage(num ? num.key : r.tier === 18 && px.legend?.n === 2 ? '18b' : String(tier), {
    boom: P.boom, rate: tier >= 8 ? 1 : Math.min(1.8, 1 / Math.max(0.55, speed)), onTick: (t) => words?.(t), onBoom: () => {
      if (revealState !== st) return;
      shownAt = performance.now();
      if (P.bas) box.classList.add('bas');
      if (num) box.classList.add('num');
      const fresh = r.newNumber ? `NOUVEAU NOMBRE · ${S.numbers.length} / ${NUMBERS.length}` : r.newLegend ? `NOUVELLE LÉGENDE · ${S.legends.length} / ${LEGENDS.length}` : 'NOUVEAU !';
      box.innerHTML = `<div class="f-rar rtxt" data-r="${isAnom ? 'mythic' : r.rarity}">${num ? `NOMBRE ${num.num}` : isAnom ? 'ANOMALIE' : R.name.toUpperCase()}</div>${r.isNew ? `<div class="f-new">${fresh}</div>` : ''}<div class="f-px"></div>
      <div class="f-name"><b>${esc(nameOf(r.id, r.anomaly))}</b>${num ? `<span>${esc(num.desc)}</span>` : ''}<span>${r.anomaly ? `⚠ ${ANOMALY_BY_ID[r.anomaly].name} · ` : ''}${r.effect && r.effect !== 'none' ? `${EFFECT_BY_ID[r.effect].name} · ` : ''}${r.replay ? 'Dans ta collection' : r.fused ? 'Né d\'une fusion' : `1 chance sur ${fmt(oddsOfPx(px))}`}</span><span class="f-hint"></span></div>`;
      box.querySelector('.f-px').append(pixelCanvas(it(r.id, { effect: r.effect || 'none', anomaly: r.anomaly || '' }), 220, { bare: true }));
      sfx.boom(r.tier); st.timers.push(setTimeout(() => sfx.reveal(Math.max(r.tier, 3)), 120), setTimeout(() => { const q = box.querySelector('.f-hint'); if (q) q.textContent = 'Touchez pour continuer'; }, wait));
    },
  });
  words = filmWords(box, chant, num ? [] : P.steps);
  sfx.whoosh();
  el.onclick = () => { if (!shownAt) skip(tier < 8); else if (performance.now() - shownAt > Math.max(400, wait)) closeReveal(); };
}
/** Raretés absolues et Nombres : toujours en vidéo, sur tous les appareils. */
const filmed = (r) => perf.lite || r.tier >= 15 || !!genesOf(r.id).num;
function reveal(r, hold = 0, speed = 1) {
  if (filmed(r)) { revealFilm(r, hold, speed); return; }
  const sp = Math.max(0.3, Math.min(1, speed)), later = (fn, ms) => setTimeout(fn, ms * sp);
  clearTimeout(autoTimer);
  const R = RARITY_BY_ID[r.rarity];
  const isAnom = r.anomaly && r.tier < 4;
  const box = openOverlay(isAnom ? '#ff6bd5' : R.color);
  const fx = overlayFX;
  box.innerHTML = '<div class="rname ladder"></div><div class="orb-holder"><canvas class="orb" width="240" height="240"></canvas></div><div class="pname"></div><div class="odds-l"></div><div class="muted small hint">Touchez pour passer</div>';
  const orb = box.querySelector('.orb'), octx = orb.getContext('2d'), label = box.querySelector('.rname');
  const st = revealState = { phase: 'ladder', timers: [], raf: 0, color: TIER_COLORS[0], pulse: 0, hold: hold || HOLD_MS * holdScale };
  const shape = r.tier >= 8 ? cellsOf(r.id, 2000) : null;
  const drawOrb = (now) => {
    if (st.phase !== 'ladder') return;
    if (shape) { // rituel : on ne voit que la silhouette, à contre-jour
      const z = 168 * (1 + Math.sin(now / 160) * 0.02 + st.pulse * 0.1); st.pulse *= 0.9;
      octx.clearRect(0, 0, 240, 240); octx.fillStyle = '#07030f';
      for (const c of shape) octx.fillRect(120 + (c.x - c.s / 2) * z, 120 + (c.y - c.s / 2) * z, c.s * z + 0.6, c.s * z + 0.6);
      st.raf = requestAnimationFrame(drawOrb); return;
    }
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
  const from = Math.min(1, r.tier), steps = [];
  for (let t = from; t <= r.tier; t++) steps.push(t);
  let at = 250;
  if (r.tier >= 15) { // la réalité se fissure avant même la montée
    const ov = $('#reveal');
    ov.classList.add('rupture');
    st.timers.push(later(() => { label.innerHTML = `<div class="rar-title" style="--fs:30px">${rbx('⚠ LA RÉALITÉ SE FISSURE ⚠', 'primordial', 'hot')}</div>`; fx.glitch({ life: 1.6 }); fx.shake(18); sfx.boom(8); }, 200));
    for (let k = 0; k < 6; k++) st.timers.push(later(() => { fx.bolt({ x1: Math.random() * fx.W, y1: 0, x2: Math.random() * fx.W, y2: fx.H, color: k % 2 ? '#fff' : RARITIES[r.tier].color, width: 4 }); sfx.step(k + 8); }, 400 + k * 260));
    st.timers.push(later(() => ov.classList.remove('rupture'), 2200));
    at = 2300;
  }
  steps.forEach((t, i) => {
    const last = i === steps.length - 1;
    if (t >= 5 && !last) at += 120;
    if (last && r.tier >= 4) at += 550 + Math.max(0, r.tier - 7) * 150;
    st.timers.push(later(() => {
      st.color = TIER_COLORS[t]; st.pulse = 1;
      label.dataset.r = RARITIES[t].id;
      label.innerHTML = `<div class="rar-title" style="--fs:${34 + t * 2}px">${rbx(RARITIES[t].name.toUpperCase() + (last ? '' : '…'), RARITIES[t].id)}</div>`;
      label.classList.remove('bump'); void label.offsetWidth; label.classList.add('bump');
      fx.ring({ color: TIER_COLORS[t], r1: 120 + t * 25, width: 5, life: 0.5 }).burst({ n: 14 + t * 6, colors: [...TIER_PALETTES[t], '#fff'], speed: [1, 3 + t], size: [2, 4] });
      if (t >= 3) fx.shake(2 + t);
      if (t >= 15) { fx.flash({ color: RARITIES[t].color, alpha: 0.5, life: 0.4 }); fx.implode({ n: 60, colors: TIER_PALETTES[t], life: 0.6 }); }
      sfx.step(t);
    }, at));
    at += t >= 15 ? 900 : Math.max(150, 420 - steps.length * 22);
  });
  if (isAnom) st.timers.push(later(() => { fx.glitch({ life: 0.6 }); label.textContent = 'ERR0R…'; }, at - 100));
  if (r.tier >= 3) { // grande mise en scène 3D derrière la montée des raretés
    const cv = document.createElement('canvas'); cv.className = 'ritual'; $('#reveal').prepend(cv); $('#reveal').classList.add('rit'); if (r.tier >= 8) $('#reveal').classList.add('cine');
    const o = orb.getBoundingClientRect(), petit = r.tier === 18 && genesOf(r.id).legend?.n === 2;
    ritual = new Ritual(cv, { tier: r.tier, colors: TIER_PALETTES[r.tier], petit, charge: ((at + 720) * sp) / 1000, focus: (o.top + o.height / 2) / innerHeight });
  }
  st.timers.push(later(() => { // le pixel se construit case par case, puis explose
    const o = orb.getBoundingClientRect(); orb.classList.add('gone'); label.classList.add('gone');
    fx.assemble({ x: o.left + o.width / 2, y: o.top + o.height / 2, cells: cellsOf(r.id), size: 170, life: 0.6 });
  }, at + 100));
  st.timers.push(later(() => burstReveal(r, box), at + 100 + 620 / sp));
  $('#reveal').onclick = () => {
    if (st.phase === 'ladder') { st.timers.forEach(clearTimeout); burstReveal(r, box); }
    else if (st.phase === 'shown' && performance.now() - st.shownAt > Math.max(400, st.hold)) closeReveal();
  };
}
function burstReveal(r, box) {
  const st = revealState;
  if (!st || st.phase !== 'ladder') return;
  st.phase = 'shown'; st.shownAt = performance.now();
  cancelAnimationFrame(st.raf); ritual?.burst();
  const fx = overlayFX, px = genesOf(r.id), R = RARITY_BY_ID[r.rarity], tier = r.tier;
  const isAnom = r.anomaly && tier < 4;
  const col = isAnom ? '#ff6bd5' : TIER_COLORS[tier];
  box.innerHTML = `<div class="rar-title big-title" style="--fs:${Math.round(44 + tier * 3)}px">${rbx(isAnom ? 'ANOMALIE' : R.name.toUpperCase(), isAnom ? 'mythic' : r.rarity, 'hot')}</div>${r.isNew ? `<div class="newsig inline"><div style="--fs:34px">${rbx('NOUVEAU !', 'legendary', 'hot')}</div><span class="newsig-sub">${r.newLegend ? `Légende découverte · ${S.legends.length} / ${LEGENDS.length}` : `Premier pixel ${R.name}`}</span></div>` : ''}<div class="px-holder"></div>
    <div class="pname">${px.legend ? `<span class="legend-tag">📜 Légende ${LEGENDS.indexOf(px.legend) + 1} / ${LEGENDS.length}</span> ` : ''}${esc(nameOf(r.id, r.anomaly))}${r.anomaly ? ` <span class="tag">⚠ ${ANOMALY_BY_ID[r.anomaly].name}</span>` : ''}${r.effect && r.effect !== 'none' ? ` <span class="tag">${EFFECT_BY_ID[r.effect].name}</span>` : ''}</div>
    <div class="odds-l">${r.fused ? 'Né d\'une fusion' : tier >= 1 ? `1 chance sur ${fmt(R.odds)}` : ''}</div>
    <div class="hint-wrap"><div class="hold-bar"><i style="animation-duration:${st.hold}ms"></i></div><div class="muted small hint">${st.hold > 500 ? 'Savoure le moment…' : 'Touchez pour continuer'}</div></div>`;
  if (st.hold > 500) setTimeout(() => { const hEl = box.querySelector('.hint'); if (hEl) hEl.textContent = 'Touchez pour continuer'; box.querySelector('.hint-wrap')?.classList.add('ready'); }, st.hold);
  box.querySelector('.px-holder').append(pixelCanvas(it(r.id, { effect: r.effect || 'none', anomaly: r.anomaly || '' }), 260, { animate: true, bare: tier >= 3 }));
  sfx.boom(tier); setTimeout(() => sfx.reveal(Math.max(tier, 3)), 120);
  fx.flash({ color: '#fff', alpha: 0.85, life: 0.5 });
  if (tier < 3) for (let k = 0; k < 3 + Math.max(0, tier - 3); k++) fx.ring({ color: k % 2 ? '#fff' : col, r1: 260 + k * 120, width: 14, life: 0.9, delay: k * 0.09 });
  fx.burst({ n: 90 + Math.min(10, tier) * 22, colors: [...(isAnom ? [col] : TIER_PALETTES[tier]), '#fff', px.color], speed: [3, 11 + tier], size: [2, 6], shape: 'star', glow: true, life: [0.8, 1.8] });
  const cells = cellsOf(r.id);
  fx.shatter({ cells, size: 260, power: 6 + Math.min(8, tier) }).wave({ color: col, r1: 340 + tier * 30, cell: 16 }).wave({ color: '#fff', r1: 240 + tier * 20, cell: 10, delay: 0.12 });
  signature(tier, fx, isAnom ? [col, '#fff'] : TIER_PALETTES[tier], col);
  if (tier < 3) fx.rays({ color: col, n: 12 + tier * 2, len: 900, life: 3.5 + tier * 0.4, spin: 0.35, rainbow: tier === 5 || tier === 7 });
  fx.shake(6 + tier * 2.5);
  if (r.anomaly) { fx.glitch({ life: 1.2 }); fx.glitch({ life: 0.8, delay: 0.7 }); }
  if (tier === 4) fx.rain({ dur: 2.5, rate: 45, colors: ['#ffd84a', '#ffb020', '#fff3b0'], size: [4, 7], shape: 'coin' });
  if (tier === 5) fx.rain({ dur: 3, rate: 40, colors: TIER_PALETTES[5], size: [3, 6], sway: 2 });
  if (tier === 6) fx.rain({ dur: 4, rate: 26, colors: ['#ffffff', '#fff3b0', '#ffe28a'], size: [3, 5], up: true, shape: 'feather', sway: 2 });
  if (tier >= 8) fx.shake(24 + (tier - 8) * 3);
  if (tier >= 15) absoluteFx(tier, fx, box);
}
/** L'effet signature de chaque rareté jusqu'à Transcendant (au-dessus : le rituel, render/ritual.js). */
function signature(tier, fx, pal, col) {
  const all = TIER_COLORS;
  switch (tier) {
    case 3: fx.vortex({ colors: pal, r: 240, n: 80, life: 1.6 }); break;
    case 4: fx.nova({ color: col }).comets({ dur: 1.6, rate: 3, colors: pal }); break;
    case 5: for (let k = 0; k < 3; k++) fx.wave({ color: pal[k % pal.length], r1: 480, cell: 18, delay: 0.2 + k * 0.2 }); break;
    case 6: for (let k = 0; k < 3; k++) fx.ring({ color: pal[k], r1: 420, width: 5, life: 1.3, delay: k * 0.25 }); break;
    case 7: all.slice(1, 8).forEach((c, k) => fx.wave({ color: c, r1: 520, cell: 16, delay: 0.1 + k * 0.1 })); fx.comets({ dur: 2, rate: 4, colors: pal }); break;
  }
}
/** Les cinq raretés absolues : chacune a sa mise en scène. */
function absoluteFx(tier, fx, box) {
  const ov = $('#reveal'), pal = TIER_PALETTES[tier];
  ov.classList.add(`abs-${RARITIES[tier].id}`);
  const later = (ms, f) => revealState?.timers.push(setTimeout(f, ms));
  // mises en scène propres
  if (tier === 15) for (let k = 0; k < 4; k++) later(1600 + k * 500, () => { ov.classList.toggle('flipped'); fx.glitch({ life: 0.5 }); }); // le Paradoxe : le monde se retourne
  if (tier === 16) { // le Multivers : des copies du pixel partout
    later(1300, () => {
      const holder = box.querySelector('.px-holder');
      for (let k = 0; k < 10; k++) { const c = holder.firstChild.cloneNode(false); const ctx = c.getContext('2d'); ctx.drawImage(holder.firstChild, 0, 0); c.className = `clone c${k}`; c.style.setProperty('--k', k); holder.append(c); }
    });
  }
}
function closeReveal() {
  const st = revealState;
  if (st) { st.timers.forEach(clearTimeout); cancelAnimationFrame(st.raf); }
  revealState = null;
  ritual?.stop(); ritual = null; film?.stop(); film = null;
  overlayFX?.stop();
  $('#reveal').hidden = true; $('#reveal').innerHTML = ''; $('#reveal').onclick = null;
  $('#reveal').className = ''; document.documentElement.classList.remove('showing');
  const f = onRevealClose; onRevealClose = null;
  f?.(); tellReady();
  scheduleAuto();
}

// =====================================================================
// COLLECTION
// =====================================================================
const colState = { rarity: 'all', sort: 'rare', n: 0 };
const PAGE = 60;
/** Remplit une grille par paquets, à mesure qu'on descend. Renvoie le nombre de cartes via onCount (pour garder la position). */
function paged(grid, list, make, start, onCount) {
  let i = 0;
  const end = h('<i class="more-cards" aria-hidden="true"></i>');
  const more = (n) => { const f = document.createDocumentFragment(); for (const stop = Math.min(list.length, i + n); i < stop; i++) f.append(make(list[i])); grid.append(f); onCount?.(i); if (i < list.length) grid.append(end); else end.remove(); };
  more(Math.max(PAGE, start || 0));
  if (i >= list.length) return;
  const io = new IntersectionObserver((es) => { if (!es.some((e) => e.isIntersecting)) return; more(PAGE); io.unobserve(end); if (i < list.length) io.observe(end); }, { rootMargin: '900px' });
  io.observe(end);
}
function viewCol() {
  const n = game.byTier(), cap = game.capacity();
  const el = h(`<section>
    <div class="row"><div class="grow"><h2>Collection</h2><p class="muted">${S.inv.length} / ${cap} places · ${fmt(S.stats.gens)} pixels générés depuis le début</p><div class="bar" style="max-width:420px;margin-top:6px"><i style="width:${(S.inv.length / cap) * 100}%"></i></div></div>
      <div class="row"><button class="btn primary" id="xp0">⚡ Fusion express</button><button class="btn" id="rc0">♻ Recycler les Communs</button><button class="btn" id="rc1">♻ … et Peu communs</button></div></div>
    <section class="panel numbers"><div class="row"><b class="grow">🔢 Les Nombres</b><span class="muted small">${S.numbers.length} / ${NUMBERS.length}</span></div><p class="muted small">La rareté au-dessus d'AU-DELÀ. ${game.numbersAwake() ? `<b>Les Nombres sont réveillés : 1 génération sur ${NUMBER_RATE} t'en donne un nouveau !</b>` : `Dès que tu obtiens AU-DELÀ, 1 génération sur ${NUMBER_RATE} t'en donne un que tu n'as pas encore.`} Touche un Nombre trouvé pour revoir son animation.</p><div class="num-grid" id="nums"></div></section>
    <details class="panel pantheon" id="pantheon" ${S.legends.length ? 'open' : ''}><summary><b>📜 Les ${LEGENDS.length} légendes</b> <span class="muted small">· ${S.legends.length} / ${LEGENDS.length} découvertes · une pyramide : 1 AU-DELÀ, 2 OMÉGA, 3 Néant Absolu, 5 Multivers… jusqu'aux 233 Célestes</span></summary><div class="pgrid" id="pgrid"></div></details>
    <div class="filters" id="rf"></div>
    <div class="row small muted" style="margin:-4px 0 12px"><span>Trier :</span><select id="sort"><option value="rare">Les plus rares</option><option value="new">Les plus récents</option><option value="fav">Favoris d'abord</option></select><span>· ★ = favori (jamais recyclé)</span></div>
    <div class="grid" id="grid"></div>
  </section>`);
  const ng = el.querySelector('#nums');
  for (const n of NUMBERS) {
    const id = legendId(n), ok = S.numbers.includes(id);
    const c = h(`<button type="button" class="num-card ${ok ? 'got' : ''}" data-k="${n.key}" ${ok ? '' : 'disabled'}><span class="nc-px"></span><b>${ok ? esc(n.name) : '???'}</b><small>${ok ? `${esc(n.desc)}` : 'À trouver'}</small>${ok ? '<i>▶ Revoir</i>' : ''}</button>`);
    c.querySelector('.nc-px').append(pixelCanvas(it(id), 92, { animate: ok, bare: true, lazy: true }));
    if (ok) c.onclick = () => { if (busy || !$('#reveal').hidden) return; reveal({ id, tier: n.tier, rarity: RARITIES[n.tier].id, effect: 'none', anomaly: '', isNew: false, replay: true }); };
    ng.append(c);
  }
  const rf = el.querySelector('#rf'), all = Array(RARITIES.length).fill(0);
  for (const x of S.inv) all[tierOf(x.id)]++;
  for (const r of [{ id: 'all', name: 'Toutes' }, ...[...RARITIES].reverse()]) {
    const k = r.id === 'all' ? S.inv.length : all[RARITIES.indexOf(r)];
    const b = h(`<button class="${colState.rarity === r.id ? 'on' : ''}" ${RARITY_BY_ID[r.id] ? `data-r="${r.id}"` : ''}>${RARITY_BY_ID[r.id] ? `<span class="rtxt">${r.name}</span>` : r.name} <small>${k}</small></button>`);
    b.onclick = () => { colState.rarity = r.id; colState.n = 0; render(); };
    rf.append(b);
  }
  const sort = el.querySelector('#sort');
  sort.value = colState.sort;
  sort.onchange = () => { colState.sort = sort.value; colState.n = 0; render(); };
  const doRecycle = (t) => { const r = game.recycleUpTo(t); if (!r.count) { toast('Rien à recycler (les favoris et les anomalies sont gardés).'); return; } sfx.buy(); toast(`♻ ${fmt(r.count)} pixels recyclés : +${fmt(r.credits)} ◆`); render(); };
  el.querySelector('#xp0').onclick = () => (expressList().length ? express(expressList()) : (toast('Coche les raretés à fusionner.'), go('fuse')));
  el.querySelector('#rc0').onclick = () => doRecycle(0);
  el.querySelector('#rc1').onclick = () => doRecycle(1);
  // Panthéon en pyramide : 1 AU-DELÀ en haut, puis 2, 3, 5, 8… jusqu'aux 233 Célestes. Construit à l'ouverture seulement.
  const pg = el.querySelector('#pgrid'), pan = el.querySelector('#pantheon');
  const buildPantheon = () => {
    if (pg.childElementCount) return;
    const have = new Set(S.legends);
    for (let t = REBIRTH_TIER; t >= LEGEND_MIN_TIER; t--) {
      const all = LEGENDS.filter((l) => l.tier === t), got = all.filter((l) => have.has(legendId(l))), rid = RARITIES[t].id;
      const row = h(`<div class="prow" data-r="${rid}"><div class="prow-head"><span class="rtxt">${RARITIES[t].name}</span> <small>${got.length} / ${all.length}</small></div><div class="prow-cards"></div></div>`);
      const cards = row.querySelector('.prow-cards');
      // en haut de la pyramide on voit tout ; plus bas, tes découvertes puis quelques silhouettes
      const show = all.length <= 13 ? all : [...got, ...all.filter((l) => !have.has(legendId(l))).slice(0, Math.max(0, 8 - got.length))];
      for (const l of show) {
        const id = legendId(l), ok = have.has(id);
        const c = h(`<div class="pcard ${ok ? 'got' : ''}" data-r="${rid}" title="${ok ? esc(l.name) : '???'}"></div>`);
        c.append(pixelCanvas(it(id), t >= 15 ? 84 : t >= 12 ? 70 : 54, { animate: ok, lazy: true }), h(`<span class="pn">${ok ? esc(l.name) : '???'}</span>`));
        cards.append(c);
      }
      if (show.length < all.length) cards.append(h(`<div class="pcard more"><b>+${fmt(all.length - show.length)}</b><span class="pn">à trouver</span></div>`));
      pg.append(row);
    }
  };
  if (pan.open) buildPantheon();
  pan.addEventListener('toggle', () => { if (pan.open) buildPantheon(); });
  const grid = el.querySelector('#grid');
  let list = S.inv.filter((x) => colState.rarity === 'all' || RARITIES[tierOf(x.id)].id === colState.rarity);
  list = [...list].sort((a, b) => colState.sort === 'new' ? b.u - a.u : colState.sort === 'fav' ? (b.f - a.f) || (tierOf(b.id) - tierOf(a.id)) : (tierOf(b.id) - tierOf(a.id)) || (b.u - a.u));
  paged(grid, list, card, colState.n, (n) => { colState.n = n; });
  if (!list.length) grid.append(h('<div class="empty">Rien ici pour l\'instant. Va générer !</div>'));
  return el;
}
function card(x) {
  const px = genesOf(x.id), size = px.tier >= 8 ? 120 : px.tier >= 5 ? 96 : px.tier >= 3 ? 76 : 64;
  const c = h(`<button class="card ${px.tier >= 8 ? 'xl' : px.tier >= 5 ? 'lg' : ''}" data-r="${px.rarity}">${x.f ? '<span class="fav">★</span>' : ''}${x.k ? '<span class="fav past" title="Souvenir d\'une vie passée">♻</span>' : ''}${x.a ? '<span class="cnt">⚠</span>' : ''}</button>`);
  c.append(pixelCanvas(it(x.id, { effect: x.e, anomaly: x.a }), size, { animate: px.tier >= 5, lazy: true }), h(`<span class="nm">${esc(nameOf(x.id, x.a))}</span>`), h(`<span class="rar">${px.num ? `NOMBRE ${px.num.num}` : RARITY_BY_ID[px.rarity].name}</span>`));
  if (px.num) c.classList.add('number');
  c.onclick = () => openPixel(x);
  return c;
}
function openPixel(x) {
  const px = genesOf(x.id), R = RARITY_BY_ID[px.rarity];
  const inShow = S.showcase.some((y) => y && y.s === x.id);
  const el = h(`<div data-r="${px.rarity}">
    <div class="detail"><div class="bigd"></div>
      <div class="grow"><h2>${esc(nameOf(x.id, x.a))}</h2>${rarityTag(px.rarity)} ${x.a ? `<span class="tag anom">⚠ ${ANOMALY_BY_ID[x.a].name}</span>` : ''}
        <dl class="kv">
          <dt>Chance</dt><dd>${px.tier ? `1 sur ${fmt(oddsOfPx(px))}` : '1 sur 2'}</dd>
          <dt>Couleur</dt><dd>${esc(px.colorName)}</dd>
          <dt>Taille</dt><dd>${px.G} × ${px.G} cases · ${px.pal.length} teintes · ${px.layers.length} motif${px.layers.length > 1 ? 's' : ''}${px.animated ? ' animé' + (px.layers.length > 1 ? 's' : '') : ''}</dd>
          <dt>Effet</dt><dd>${EFFECT_BY_ID[x.e]?.name || 'Aucun'}</dd>
          <dt>Numéro</dt><dd class="mono">${px.seed.toString(36).toUpperCase()}${px.tier ? '' : ''}</dd>
        </dl>
        ${x.a ? `<p class="small muted">${ANOMALY_BY_ID[x.a].desc}</p>` : ''}
      </div></div>
    <div class="row" style="margin-top:14px">
      <button class="btn" id="fav">${x.f ? '★ Favori' : '☆ Mettre en favori'}</button>
      <button class="btn" id="sc" ${inShow ? 'disabled' : ''}>🖼️ ${inShow ? 'Déjà en vitrine' : 'Mettre en vitrine'}</button>
      <button class="btn" id="rc" ${x.f || x.k ? 'disabled' : ''}>♻ Recycler (+${fmt(game.recycleValue(x))} ◆)</button>
    </div>
  </div>`);
  el.querySelector('.bigd').append(pixelCanvas(it(x.id, { effect: x.e, anomaly: x.a }), 190, { animate: true }));
  el.querySelector('#fav').onclick = () => { game.toggleFav(x.u); sfx.click(); openPixel(x); if (tab === 'col') render(); };
  el.querySelector('#sc').onclick = () => {
    let i = S.showcase.findIndex((y) => !y);
    if (i < 0) i = S.showcase.reduce((m, y, k) => (parseId(y.s).tier < parseId(S.showcase[m].s).tier ? k : m), 0);
    S.showcase[i] = { s: x.id, e: x.e, a: x.a };
    game.afterChange(); sfx.buy(); toast(`🖼️ Ajouté à ta vitrine (case ${i + 1}).`); openPixel(x);
  };
  el.querySelector('#rc').onclick = () => { const r = game.recycle([x.u]); toast(`♻ +${fmt(r.credits)} ◆`); sfx.buy(); closeModal(); if (tab === 'col') render(); header(); };
  modal(el);
}

// =====================================================================
// FUSION : 4 pixels → toujours 1 pixel (4 de la même rareté : rareté au-dessus)
// =====================================================================
let fuseSel = [], fuseShown = 0;
const expressTiers = new Set(S.settings.express);
const keepExpress = () => { S.settings.express = [...expressTiers].sort((a, b) => a - b); save(); };
/** Raretés cochées ET débloquées (déjà fusionnées une fois à la main). */
/** Raretés affichées dans la Fusion express : les 8 premières, puis chaque rareté supérieure dès qu'on l'a trouvée. */
const expressShown = () => RARITIES.map((_, t) => t).filter((t) => t < MAX_TIER && (t <= 7 || game.expressUnlocked(t)));
const expressList = () => [...expressTiers].filter((t) => game.expressUnlocked(t));
/** Fusion express : résumé animé, et grande révélation si le meilleur pixel est rare. */
function express(tiers) {
  if (!tiers.length) { toast('Coche au moins une rareté à fusionner.'); return; }
  const r = game.fuseAll(tiers);
  if (!r.count) { sfx.fail(); toast(`Rien à fusionner : il faut au moins ${FUSE_COUNT} pixels d'une même rareté cochée (hors favoris et anomalies).`); return; }
  sfx.fuse(); if (fuseShow()) confetti(0.8);
  const el = h(`<div class="express-sum"><h2>⚡ ${fmt(r.count)} fusion${r.count > 1 ? 's' : ''} !</h2><p class="muted">Voici ce que tu as obtenu, les plus rares d'abord.</p><div class="found"></div><div class="best"></div><div class="row" style="justify-content:center;margin-top:12px"><button class="btn primary" id="ok">Super !</button></div></div>`);
  const f = el.querySelector('.found');
  r.byTier.map((n, t) => [n, t]).filter(([n]) => n).reverse().forEach(([n, t], i) => f.append(h(`<div data-r="${RARITIES[t].id}" style="animation-delay:${i * 90}ms" class="pop-in"><span class="rar">${RARITIES[t].name}</span><b>+${fmt(n)}</b></div>`)));
  const b = r.best;
  el.querySelector('.best').append(pixelCanvas(it(b.id, { effect: b.effect, anomaly: b.anomaly }), 120, { animate: true }), h(`<p><b>${esc(genesOf(b.id).name)}</b> ${rarityTag(b.rarity)}</p>`));
  el.querySelector('#ok').onclick = () => { closeModal(); if (opens(b.tier)) { b.fused = true; onRevealClose = () => render(); reveal(b); } else render(); };
  modal(el);
  header();
}
function viewFuse() {
  fuseSel = fuseSel.filter((u) => { const x = game.item(u); return x && !x.f; });
  const sugg = game.suggestions();
  const stock = game.expressStock();
  const el = h(`<section class="lab">
    <div class="panel">
      <h2>Fusion</h2>
      <p class="muted small">Mets <b>${FUSE_COUNT} pixels</b> dans le creuset (3 Néant Absolu, 2 OMÉGA ou 2 AU-DELÀ suffisent) : ils fusionnent <b>toujours</b> en un pixel unique, qui hérite de leur couleur et de leur meilleur effet. ${FUSE_COUNT} pixels de la même rareté donnent la rareté <b>au-dessus</b> ; un mélange donne la meilleure rareté des ${FUSE_COUNT}. Les favoris sont protégés.</p>
      <div class="express panel">
        <div class="grow"><b>⚡ Fusion express</b><p class="small muted">Fusionne d'un coup, par groupes de ${FUSE_COUNT}, tous les pixels des raretés cochées (hors favoris et anomalies), en cascade.</p>
          <div class="express-tiers">${expressShown().map((t) => game.expressUnlocked(t)
            ? `<label class="switch" data-r="${RARITIES[t].id}"><input type="checkbox" value="${t}" ${expressTiers.has(t) ? 'checked' : ''}> <span class="rtxt">${RARITIES[t].name}</span> <small>${stock[t]}</small></label>`
            : `<span class="xp-locked" data-r="${RARITIES[t].id}" title="Trouve un premier pixel ${RARITIES[t].name} pour la débloquer">🔒 <span class="rtxt">${RARITIES[t].name}</span></span>`).join('')}</div>
          <div class="row xp-all"><button class="btn" id="xp-all">Tout cocher</button><button class="btn" id="xp-none">Tout décocher</button></div>
          <p class="small muted">Une rareté se débloque ici dès que tu en as trouvé un pixel, jusqu'à Néant Absolu et même OMÉGA. Mets en favori ceux que tu veux garder.</p></div>
        <button class="btn primary big-btn" id="express"></button>
      </div>
      <h3>Fusions proposées</h3>
      <div class="suggs" id="suggs"></div>
      <div class="crucible"><div class="slots" id="slots"></div><div class="arrow">➜</div><div class="out" id="out"></div></div>
      <div class="row" style="justify-content:center"><button class="btn primary" id="go">⚗ FUSIONNER</button><button class="btn" id="clear">Vider</button></div>
      <h3>Tes pixels <span class="muted small">(les plus rares d'abord)</span></h3>
      <div class="grid" id="inv"></div>
    </div>
  </section>`);
  const xbtn = el.querySelector('#express');
  const xcount = () => { const n = game.expressCount(expressList()); xbtn.disabled = !n; xbtn.textContent = n ? `⚡ TOUT FUSIONNER (${fmt(n)})` : '⚡ RIEN À FUSIONNER'; };
  const xboxes = [...el.querySelectorAll('.express-tiers input')];
  for (const c of xboxes) c.onchange = () => { if (c.checked) expressTiers.add(+c.value); else expressTiers.delete(+c.value); keepExpress(); xcount(); };
  const xset = (on) => () => { for (const c of xboxes) { c.checked = on; if (on) expressTiers.add(+c.value); else expressTiers.delete(+c.value); } keepExpress(); xcount(); sfx.click?.(); };
  el.querySelector('#xp-all').onclick = xset(true); el.querySelector('#xp-none').onclick = xset(false);
  xcount();
  el.querySelector('#express').onclick = () => express(expressList());
  const sg = el.querySelector('#suggs');
  if (!sugg.length) sg.append(h(`<p class="muted small">Aucune fusion proposée pour l'instant : il te faut ${FUSE_COUNT} pixels de la même rareté (hors favoris).</p>`));
  for (const x of sugg) {
    const from = RARITIES[x.tier], to = RARITIES[x.to];
    const b = h(`<button class="sugg" data-r="${to.id}"><span class="sg-from">${fuseNeed(x.tier)} × ${rarityTag(from.id)}</span><span class="sg-arrow">➜</span><span class="sg-to">${rarityTag(to.id)}</span><span class="small muted">${x.count} fusion${x.count > 1 ? 's' : ''} possible${x.count > 1 ? 's' : ''}</span></button>`);
    b.onclick = () => { fuseSel = [...x.uids]; sfx.click(); drawSlots(); drawInv(); };
    sg.append(b);
  }
  const slots = el.querySelector('#slots'), inv = el.querySelector('#inv'), out = el.querySelector('#out');
  const drawSlots = () => {
    slots.innerHTML = '';
    const tierOfSel = fuseSel.map((u) => tierOf(game.item(u).id)), need = Game.need(tierOfSel), full = fuseSel.length === need && Math.max(...tierOfSel) < MAX_TIER;
    for (let i = 0; i < Math.max(need, fuseSel.length); i++) {
      const x = fuseSel[i] && game.item(fuseSel[i]);
      const s2 = h(`<button class="slot ${x ? 'full' : ''}" ${x ? `data-r="${genesOf(x.id).rarity}"` : ''}>${x ? '' : '+'}</button>`);
      if (x) { s2.append(pixelCanvas(it(x.id, { anomaly: x.a }), 58)); s2.onclick = () => { fuseSel.splice(i, 1); drawSlots(); drawInv(); }; }
      slots.append(s2);
    }
    out.innerHTML = '';
    if (full) {
      const tiers = fuseSel.map((u) => parseId(game.item(u).id).tier), t = Game.fuseTier(tiers), up = t > Math.max(...tiers);
      out.dataset.r = RARITIES[t].id;
      out.append(h('<div class="out-ph">?</div>'), h(rarityTag(RARITIES[t].id)), h(`<span class="small ${up ? 'up' : 'muted'}">${up ? '⬆ Rareté supérieure !' : 'Meilleure rareté du lot'}</span>`));
    } else { delete out.dataset.r; out.append(h('<div class="out-ph dim">?</div>'), h(`<span class="small muted">${Math.max(0, need - fuseSel.length)} à ajouter</span>`)); }
    el.querySelector('#go').disabled = !full;
  };
  const cards = new Map(); // numéro du pixel -> sa carte
  const mark = (x, c) => { const sel = fuseSel.includes(x.u); c.classList.toggle('sel', sel); c.classList.toggle('off', x.f || (fuseSel.length >= FUSE_COUNT && !sel)); };
  const drawInv = () => { for (const [x, c] of cards) mark(x, c); };
  const list = [...S.inv].sort((a, b) => a.f - b.f || tierOf(b.id) - tierOf(a.id) || b.u - a.u);
  paged(inv, list, (x) => {
    const c = card(x);
    cards.set(x, c); mark(x, c);
    if (x.f) c.title = 'Favori : protégé de la fusion';
    c.onclick = () => {
      if (fuseSel.includes(x.u)) fuseSel = fuseSel.filter((u) => u !== x.u);
      else if (x.k) { sfx.fail(); toast('C\'est un souvenir d\'une vie passée : il ne peut plus être fusionné.'); return; }
      else if (x.f) { sfx.fail(); toast('Ce pixel est en favori : retire-le des favoris pour le fusionner.'); return; }
      else if (fuseSel.length >= FUSE_COUNT) { sfx.fail(); toast(`Le creuset est plein (${FUSE_COUNT}).`); return; }
      else fuseSel.push(x.u);
      sfx.click(); drawSlots(); drawInv();
    };
    return c;
  }, fuseShown, (n) => { fuseShown = n; });
  if (!list.length) inv.append(h('<div class="empty">Aucun pixel pour l\'instant. Va générer !</div>'));
  el.querySelector('#clear').onclick = () => { fuseSel = []; drawSlots(); drawInv(); };
  el.querySelector('#go').onclick = () => {
    const parents = fuseSel.map((u) => game.item(u));
    const r = game.fuse(fuseSel);
    if (!r.ok) { sfx.fail(); return; }
    fuseSel = [];
    r.result.fused = true;
    fuseAnim(parents, r.result, render);
  };
  drawSlots();
  return el;
}

// =====================================================================
// PIOCHES : la seule façon d'augmenter sa chance
// =====================================================================
function viewPick() {
  const el = h(`<section><h2>Pioches</h2><p class="muted">Ta pioche multiplie la chance de <b>chaque</b> tirage. Pas de hasard, pas de bonus caché : plus la pioche est forte, plus les raretés extrêmes tombent. Achète-les dans l'ordre avec tes crédits ◆.</p>
    <div class="picks" id="picks"></div></section>`);
  const box = el.querySelector('#picks');
  [...PICKAXES].map((P, i) => [P, i]).reverse().forEach(([P, i]) => {
    const owned = i <= S.pick, current = i === S.pick, next = i === S.pick + 1, can = next && S.credits >= game.pickCost(P);
    const best = RARITIES.slice().reverse().find((r) => r.odds / P.mult <= 1e4) || RARITIES[0];
    const c = h(`<div class="panel pick ${current ? 'current' : ''} ${owned ? 'owned' : ''} ${!owned && !next ? 'locked' : ''}" style="--pc:${P.col[0]}">
      <div class="pk"></div><div class="grow"><b>${esc(P.name)}</b> ${current ? '<span class="tag gold">Équipée</span>' : owned ? '<span class="tag">Possédée</span>' : ''}
      <div class="pk-mult big-mult">${multLabel(P.mult)}</div>
      <p class="small muted">Avec elle, ${rarityTag(best.id)} tombe environ 1 fois sur ${fmt(Math.max(1, Math.round(best.odds / P.mult)))}.</p></div>
      ${owned ? '' : `<button class="btn ${can ? 'gold' : ''}" ${can ? '' : 'disabled'}>${next ? `◆ ${fmt(game.pickCost(P))}` : '🔒 ' + fmt(game.pickCost(P)) + ' ◆'}</button>`}</div>`);
    c.querySelector('.pk').replaceWith(pickaxeCanvas(i, current ? 84 : 64, { animate: owned || next }));
    const b = c.querySelector('button');
    if (b) b.onclick = () => { if (game.buyPick()) render(); };
    box.append(c);
  });
  // la pioche suivante (ou l'actuelle) est amenée à l'écran
  setTimeout(() => el.querySelector('.pick:not(.owned):not(.locked), .pick.current')?.scrollIntoView({ block: 'center', behavior: smooth() }), 80);
  return el;
}

/** Animation de fusion : les 5 pixels tourbillonnent, des pixels au hasard défilent, puis le nouveau tombe. */
function fuseAnim(parents, res, done) {
  clearTimeout(autoTimer);
  if (done !== animationMenu && (!fuseShow() || animOff(res.tier))) { // pas d'animation de fusion : l'ouverture choisie, ou le résultat tout simple
    if (opens(res.tier)) { onRevealClose = done; reveal(res); return; }
    sfx.fuse(); done();
    const el = h(`<div class="express-sum"><h2>⚗️ Fusion réussie !</h2><div class="best"></div><div class="row" style="justify-content:center;margin-top:12px"><button class="btn primary" id="ok">Super !</button></div></div>`);
    el.querySelector('.best').append(pixelCanvas(it(res.id, { effect: res.effect, anomaly: res.anomaly }), 140), h(`<p><b>${esc(genesOf(res.id).name)}</b> ${rarityTag(res.rarity)}</p>`));
    el.querySelector('#ok').onclick = closeModal;
    modal(el);
    return;
  }
  const box = openOverlay(RARITY_BY_ID[res.rarity].color);
  const fx = overlayFX;
  onRevealClose = done;
  box.innerHTML = '<canvas class="mix" width="420" height="420"></canvas><div class="pname fz-label">Fusion en cours…</div><div class="muted small hint">Touchez pour passer</div>';
  const cv = box.querySelector('.mix'), ctx = cv.getContext('2d');
  const t0 = performance.now(), SPIRAL = 1500, ROUL = 1100, BREAK = 0.62;
  const cells = parents.map((x) => cellsOf(x.id, 70)), pcol = parents.map((x) => genesOf(x.id).color);
  let broken = false;
  const onScreen = (x, y) => { const b = cv.getBoundingClientRect(), z = b.width / 420; return { x: b.left + x * z, y: b.top + y * z, z }; };
  let raf = 0, finished = false, last = 0, cur = pixelId(res.tier, randomSeed()), boomed = false;
  sfx.whoosh();
  const end = () => {
    if (finished) return;
    finished = true; cancelAnimationFrame(raf);
    revealState = null;
    reveal(res);
    const st = revealState; if (st?.phase === 'ladder') { st.timers.forEach(clearTimeout); burstReveal(res, $('#reveal .box')); }
    onRevealClose = done;
  };
  $('#reveal').onclick = end;
  const frame = (now) => {
    const t = now - t0;
    ctx.clearRect(0, 0, 420, 420);
    if (t < SPIRAL) {
      const k = t / SPIRAL;
      const at = (i, kk) => { const e = kk * kk, a = (i / parents.length) * Math.PI * 2 + e * 9; return [210 + Math.cos(a) * 160 * (1 - e * 0.6), 210 + Math.sin(a) * 160 * (1 - e * 0.6)]; };
      if (k < BREAK) {
        // des liens d'énergie se tendent entre les pixels
        ctx.lineCap = 'round';
        parents.forEach((x, i) => parents.forEach((y, j2) => {
          if (j2 <= i) return;
          const [x0, y0] = at(i, k), [x1, y1] = at(j2, k), w = Math.sin(now / 60 + i * 3 + j2) * 14 * k;
          ctx.strokeStyle = pcol[(i + j2) % pcol.length]; ctx.globalAlpha = Math.min(0.8, k * 1.6); ctx.lineWidth = 2 + k * 5;
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(210 + w, 210 - w, x1, y1); ctx.stroke();
        }));
        for (let trail = 2; trail >= 0; trail--) parents.forEach((x, i) => {
          const [px, py] = at(i, Math.max(0, k - trail * 0.04)), j2 = trail ? 0 : k * 7;
          ctx.globalAlpha = trail ? 0.16 : 1;
          drawPixel(ctx, px + (Math.random() - 0.5) * j2, py + (Math.random() - 0.5) * j2, 96, it(x.id), 0, { still: true, bare: true });
        });
      } else if (!broken) { // ils se brisent : leurs cases se mélangent au centre
        broken = true; const c = onScreen(210, 210);
        parents.forEach((x, i) => { const p = onScreen(...at(i, BREAK)); fx.assemble({ x: c.x, y: c.y, cells: cells[i], size: 30, life: 0.55, from: { x: p.x, y: p.y, size: 63 * p.z } }).ring({ x: p.x, y: p.y, color: pcol[i], r1: 70, width: 5, life: 0.4 }); });
        fx.vortex({ x: c.x, y: c.y, colors: pcol, r: 210, n: 120, arms: 4, life: 0.75, dir: -1 }).shake(7); sfx.step(3);
      }
      // anneau de charge
      ctx.globalAlpha = 0.9; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.strokeStyle = TIER_COLORS[res.tier];
      ctx.beginPath(); ctx.arc(210, 210, 203, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
      const g = ctx.createRadialGradient(210, 210, 0, 210, 210, 60 + k * k * 120);
      g.addColorStop(0, `rgba(255,255,255,${k * k * 0.9})`); g.addColorStop(1, 'transparent');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 420, 420);
      if (Math.random() < 0.5) fx.burst({ n: 2, colors: ['#fff', '#7cf7ff', '#ff3df2'], speed: [0.5, 2], size: [2, 3], life: [0.3, 0.6] });
    } else if (t < SPIRAL + ROUL) {
      if (!boomed) { boomed = true; const c = onScreen(210, 210); fx.flash({ color: '#fff', alpha: 0.7 }).ring({ ...c, color: '#fff', r1: 260, width: 8 }).wave({ ...c, color: TIER_COLORS[res.tier], r1: 360, cell: 14 }).nova({ ...c, color: TIER_COLORS[res.tier], r: 260 }).shake(8); sfx.step(4); }
      const k = (t - SPIRAL) / ROUL;
      if (now - last > 40 + k * k * 260) { last = now; cur = k > 0.9 ? res.id : pixelId(res.tier, randomSeed()); const g = genesOf(cur); box.querySelector('.fz-label').textContent = g.name; sfx.tick(g.rarity); }
      drawPixel(ctx, 210, 210, 300, it(cur), now / 1000, { still: true });
    } else { end(); return; }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
}

// =====================================================================
// ATELIER
// =====================================================================
function viewShop() {
  const el = h('<section><h2>Atelier</h2><p class="muted">Améliore ton générateur avec tes crédits ◆. Recycle les pixels dont tu ne veux plus pour en gagner. Les améliorations marquées 🔥 repartent de zéro à chaque renaissance.</p><div class="cards3" style="margin-top:14px"></div></section>');
  const box = el.querySelector('.cards3');
  for (const u of UPGRADES) {
    const l = game.lvl(u.id), max = l >= u.max, cost = max ? 0 : upgradeCost(u, l);
    const c = h(`<div class="panel upg"><div class="ico">${u.icon}</div><div class="grow"><b>${u.name}</b> <span class="muted small">niv. ${l}${u.max === Infinity ? ' · ∞' : ` / ${u.max}`}${u.life ? ' · 🔥' : ''}</span>
      ${u.max === Infinity ? '' : `<div class="pips">${Array.from({ length: u.max }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div>`}
      <p class="small">${u.desc(l)}${max ? '' : `<br><span class="muted">Prochain : ${u.desc(l + 1)}</span>`}</p></div>
      <button class="btn ${max ? '' : 'primary'}" ${max || S.credits < cost ? 'disabled' : ''}>${max ? 'MAX' : `◆ ${fmt(cost)}`}</button></div>`);
    c.querySelector('button').onclick = () => { if (game.buy(u.id)) { sfx.buy(); toast(`${u.icon} ${u.name} niveau ${game.lvl(u.id)} !`); if (u.id === 'auto') S.auto = true; render(); } };
    box.append(c);
  }
  return el;
}

// =====================================================================
// PROFIL
// =====================================================================
// =====================================================================
// REBIRTH : l'objectif du jeu
// =====================================================================
const rbTitle = (n = S.rebirths) => REBIRTH_PERKS.filter((p) => n >= p.at).pop()?.title || 'Première vie';
const times = (x) => `×${x.toLocaleString('fr-FR', { maximumFractionDigits: 2 })}`;
/** Avancée vers la dernière rareté, dans cette vie. */
const lifeProgress = () => Math.min(1, Math.max(0, S.runBest) / REBIRTH_TIER);
function goalStrip() {
  const ok = game.canRebirth();
  return `<button type="button" class="rb-goal ${ok ? 'ready' : ''}"><b>🔥 ${S.rebirths}</b><span class="grow"><span>${ok ? 'Tu peux renaître !' : `Objectif : ${RARITIES[REBIRTH_TIER].name}`}</span><i class="rb-bar"><i style="width:${(lifeProgress() * 100).toFixed(1)}%"></i></i></span><span class="rb-go">${ok ? 'RENAÎTRE' : `${Math.max(0, S.runBest)} / ${REBIRTH_TIER}`}</span></button>`;
}
function rebirthHero() {
  const n = S.rebirths, ok = game.canRebirth(), next = REBIRTH_PERKS.find((p) => n < p.at), tier = REBIRTH_PERKS.filter((p) => n >= p.at).length;
  const el = h(`<div class="panel rb-hero" data-lv="${tier}">
    <div class="rb-aura"></div>
    <div class="rb-label">REBIRTH</div>
    <div class="rb-num" style="--len:${String(n).length}">${n}</div>
    <div class="rb-title">${rbTitle()}</div>
    <div class="rb-bonus"><span>Crédits <b>${times(game.rebirthCredits())}</b></span><span>Chance <b>${times(game.rebirthLuck())}</b></span></div>
    <div class="rb-track"><i class="rb-bar"><i style="width:${(lifeProgress() * 100).toFixed(1)}%"></i></i><p>${ok ? `<b>${RARITIES[REBIRTH_TIER].name} obtenu !</b> Tu es prêt pour une nouvelle vie.` : `Obtiens ${rarityTag(RARITIES[REBIRTH_TIER].id)} pour renaître. ${S.runBest >= 0 ? `Meilleure rareté de cette vie : ${rarityTag(RARITIES[S.runBest].id)}` : ''}`}</p></div>
    <button class="btn primary rb-btn" ${ok ? '' : 'disabled'}>${ok ? `🔥 RENAÎTRE → ${n + 1}` : '🔒 RENAÎTRE'}</button>
    ${next ? `<p class="rb-next">Prochain palier à <b>${next.at}</b> : ${next.icon} ${next.desc}</p>` : ''}
    <details class="rb-perks"><summary>Tous les paliers</summary><div>${REBIRTH_PERKS.map((p) => `<div class="${n >= p.at ? 'got' : ''}"><b>${p.at}</b><span class="ico">${p.icon}</span><span><b>${p.title}</b><br>${p.desc}</span><i>${n >= p.at ? '✓' : '🔒'}</i></div>`).join('')}</div></details>
  </div>`);
  el.querySelector('.rb-btn').onclick = askRebirth;
  return el;
}
function askRebirth() {
  if (!game.canRebirth() || busy || !$('#reveal').hidden) return;
  const n = S.rebirths + 1, perk = REBIRTH_PERKS.find((p) => p.at === n), fav = S.inv.filter((x) => x.f).length;
  const el = h(`<div class="rb-ask"><h2>🔥 Renaître ?</h2><p>Tu commences ta vie n° <b>${n + 1}</b>. C'est définitif.</p>
    <div class="rb-cols"><div><b>Tu gagnes pour toujours</b><ul><li>Crédits ${times(game.rebirthCredits())} → <b>${times(game.rebirthCredits(n))}</b></li><li>Chance ${times(game.rebirthLuck())} → <b>${times(game.rebirthLuck(n))}</b></li>${perk ? `<li>${perk.icon} ${perk.desc}</li>` : ''}</ul></div>
    <div><b>Tu gardes</b><ul><li>Niveau, badges et Atelier (sauf les améliorations 🔥)</li><li>Panthéon, Nombres, anomalies et vitrine</li><li>Tes ${fav} favoris, en souvenirs (plus fusionnables)</li></ul></div>
    <div class="lose"><b>Tu perds</b><ul><li>Ta pioche, tes crédits et les améliorations 🔥</li><li>Les ${fmt(S.inv.length - fav)} autres pixels</li></ul></div></div>
    <p class="small muted">Les pioches coûteront un peu plus cher à chaque vie. Mets en favori les pixels que tu veux garder avant de renaître.</p>
    <div class="row" style="justify-content:center"><button class="btn" id="no">Pas encore</button><button class="btn primary" id="yes">🔥 RENAÎTRE</button></div></div>`);
  el.querySelector('#no').onclick = closeModal;
  el.querySelector('#yes').onclick = () => { closeModal(); clearTimeout(autoTimer); if (game.rebirth()) { lastResults = []; fuseSel = []; save(); rebirthShow(); } };
  modal(el);
}
/** La renaissance en grand : le rituel, l'explosion, puis le nouveau chiffre. */
function rebirthShow(n = S.rebirths, after = null) {
  const perk = REBIRTH_PERKS.find((p) => p.at === n), done = after || (() => { header(); go('profile'); scrollTo(0, 0); });
  if (calm() && !after) { done(); toast(`🔥 <b>Rebirth ${n}</b> ! Crédits ${times(game.rebirthCredits(n))} · Chance ${times(game.rebirthLuck(n))}`, 'gold'); return; }
  if (perf.lite) {
    const st = revealState = { phase: 'film', timers: [], raf: 0 }; let shownAt = 0; onRevealClose = done; sfx.whoosh();
    const { box, skip } = filmStage('rebirth', { boom: 4.2, onBoom: () => {
      if (revealState !== st) return;
      shownAt = performance.now(); sfx.boom(14); setTimeout(() => sfx.reveal(14), 150);
      box.innerHTML = `<div class="rb-label big">REBIRTH</div><div class="f-px"><div class="rb-num huge" style="--len:${String(n).length}">${n}</div></div><div class="f-name"><b>${rbTitle(n)}</b><span>Crédits ${times(game.rebirthCredits(n))} · Chance ${times(game.rebirthLuck(n))}</span>${perk ? `<span>${perk.icon} ${perk.desc}</span>` : ''}<span class="f-hint">Touchez pour commencer ta nouvelle vie</span></div>`;
    } });
    $('#reveal').onclick = () => { if (!shownAt) skip(); else if (performance.now() - shownAt > HOLD_MS) closeReveal(); };
    return;
  }
  const box = openOverlay('#ff6a2b'), fx = overlayFX, cv = document.createElement('canvas'), CHARGE = 3600;
  cv.className = 'ritual'; $('#reveal').prepend(cv); $('#reveal').classList.add('cine');
  ritual = new Ritual(cv, { tier: REBIRTH_TIER, rebirth: true, colors: ['#ff6a2b', '#ffd23f', '#ff2e63', '#ffffff'], charge: CHARGE / 1000, focus: 0.4 });
  box.innerHTML = `<div class="rb-label big">REBIRTH</div><div class="rb-num huge" style="--len:${String(n - 1).length}">${n - 1}</div><div class="rb-after" hidden><div class="rb-title">${rbTitle(n)}</div><div class="rb-bonus"><span>Crédits <b>${times(game.rebirthCredits(n))}</b></span><span>Chance <b>${times(game.rebirthLuck(n))}</b></span></div>${perk ? `<p class="rb-next">${perk.icon} ${perk.desc}</p>` : ''}<div class="muted small hint">Touchez pour commencer ta nouvelle vie</div></div>`;
  const num = box.querySelector('.rb-num'), st = revealState = { phase: 'rebirth', timers: [], raf: 0 };
  onRevealClose = done; sfx.whoosh();
  num.classList.add('melt');
  let shownAt = 0;
  const boom = () => {
    if (shownAt || revealState !== st) return;
    shownAt = performance.now(); ritual?.burst();
    num.textContent = n; num.style.setProperty('--len', String(n).length); num.classList.remove('melt'); num.classList.add('born');
    box.querySelector('.rb-after').hidden = false;
    fx.flash({ color: '#fff', alpha: 1, life: 0.8 }).shake(40).burst({ n: 220, colors: ['#ff6a2b', '#ffd23f', '#ff2e63', '#fff'], speed: [4, 18], size: [2, 7], shape: 'star', glow: true, life: [1, 2.2] }).wave({ color: '#ffd23f', r1: 620, cell: 18 }).geyser({ dur: 3, rate: 90, colors: ['#ff6a2b', '#ffd23f', '#ff2e63'] });
    sfx.boom(14); setTimeout(() => sfx.reveal(14), 150);
  };
  for (let k = 0; k < 6; k++) st.timers.push(setTimeout(() => { sfx.step(k * 2); fx.shake(3 + k * 2); }, 400 + k * 520));
  st.timers.push(setTimeout(boom, CHARGE));
  $('#reveal').onclick = () => { if (!shownAt) boom(); else if (performance.now() - shownAt > HOLD_MS) closeReveal(); };
}
function viewProfile() {
  const best = S.stats.bestId ? genesOf(S.stats.bestId) : null;
  const el = h(`<section>
    <div class="panel"><div class="profile-head"><div class="best"></div><div class="grow">
      <input id="name" maxlength="20" value="${esc(S.name)}" aria-label="Ton pseudo">
      <p class="muted small">Pixel le plus rare : ${best ? `<b>${esc(best.name)}</b> ${rarityTag(best.rarity)}` : 'aucun pour l\'instant'}</p></div></div>
      <div class="stats">
        <div class="stat"><b>${fmt(S.stats.gens)}</b><span>générations</span></div>
        <div class="stat"><b>${S.level}</b><span>niveau</span></div>
        <div class="stat"><b>${multLabel(game.luck())}</b><span>${esc(game.pickaxe().name)}</span></div>
        <div class="stat"><b>${fmt(S.stats.fusions)}</b><span>fusions</span></div>
        <div class="stat"><b>${game.counts().anomalyTypes} / ${ANOMALIES.length}</b><span>types d'anomalies</span></div>
        <div class="stat"><b>${S.stats.bestCombo || 0}</b><span>meilleur combo</span></div>
        <div class="stat"><b>${S.badges.length} / ${BADGES.length}</b><span>badges</span></div>
        <div class="stat"><b>${S.inv.length}</b><span>pixels en collection</span></div>
        <div class="stat"><b>${Math.floor(S.stats.playtime / 3600)} h ${String(Math.floor((S.stats.playtime % 3600) / 60)).padStart(2, '0')}</b><span>temps de jeu</span></div>
      </div>
      <h3>Pixels trouvés par rareté</h3>
      <div class="found">${RARITIES.map((r, i) => [r, i]).reverse().map(([r, i]) => `<div data-r="${r.id}" class="${S.found[i] ? '' : 'none'}"><span class="rar">${r.name}</span><b>${fmt(S.found[i])}</b></div>`).join('')}</div>
    </div>
    <h3>Vitrine (10 meilleurs pixels)</h3><p class="muted small">Ajoute un pixel depuis sa fiche dans la Collection. Touche une case pour la vider. Ta vitrine est visible dans le classement.</p>
    <div class="showcase" style="margin-top:8px"></div>
    <h3>Badges</h3><div class="badges"></div>
  </section>`);
  el.prepend(rebirthHero(), accountCard());
  if (best) el.querySelector('.best').append(pixelCanvas(it(best.id), 96, { animate: true }));
  const nm = el.querySelector('#name');
  nm.onchange = () => { S.name = nm.value.trim().slice(0, 20) || 'Explorateur'; nm.value = S.name; save(); toast('Pseudo enregistré.'); };
  const sc = el.querySelector('.showcase');
  S.showcase.forEach((x, i) => {
    const s = h(`<button class="sc-slot ${x ? 'full' : ''}" ${x ? `data-r="${genesOf(x.s).rarity}" title="${esc(genesOf(x.s).name)}"` : ''}>${x ? '' : i + 1}</button>`);
    if (x) { s.append(pixelCanvas(it(x.s, { effect: x.e, anomaly: x.a }), 80, { animate: true })); s.onclick = () => { S.showcase[i] = null; render(); }; } else s.onclick = () => go('col');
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
  await online.submit(S, { ...sm, bestName: S.stats.bestId ? genesOf(S.stats.bestId).name : '' });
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
        const g = e.bestId && genesOf(e.bestId);
        const label = lbBoard === 'rarest' ? (g ? `${esc(g.name)} ${rarityTag(g.rarity)}` : '—') : esc(def.unit(e));
        const tr = h(`<tr class="click ${e.id === S.id ? 'me' : ''}"><td class="rk">#${i + 1}</td><td><b>${esc(e.name)}</b></td><td>${label}</td></tr>`);
        tr.onclick = () => openProfile(e.id);
        t.tBodies[0].append(tr);
      });
      box.innerHTML = ''; box.append(t);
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
    const g = p.bestId && genesOf(p.bestId);
    const el = h(`<div><h2>${esc(p.name)}</h2><div class="stats">
      <div class="stat"><b>${fmt(p.gens || 0)}</b><span>générations</span></div>
      <div class="stat"><b>${p.level || '—'}</b><span>niveau</span></div>
      <div class="stat"><b>${fmt(p.collection || 0)}</b><span>pixels Rare ou mieux</span></div>
      <div class="stat"><b>${fmt(p.evolved || 0)}</b><span>fusions</span></div>
      <div class="stat"><b>${p.badges || 0}</b><span>badges</span></div></div>
      <h3>Pixel le plus rare</h3><div class="best"></div><h3>Vitrine</h3><div class="showcase"></div></div>`);
    if (g) el.querySelector('.best').append(pixelCanvas(it(g.id), 90, { animate: true }), h(`<p><b>${esc(g.name)}</b> ${rarityTag(g.rarity)}</p>`));
    const sc = el.querySelector('.showcase');
    for (const x of p.showcase || []) {
      const s = h(`<div class="sc-slot ${x ? 'full' : ''}"></div>`);
      if (x && parseId(x.s)) { s.title = genesOf(x.s).name; s.dataset.r = genesOf(x.s).rarity; s.append(pixelCanvas(it(x.s, { effect: EFFECT_BY_ID[x.e] ? x.e : 'none', anomaly: ANOMALY_BY_ID[x.a] ? x.a : '' }), 80, { animate: true })); }
      sc.append(s);
    }
    modal(el);
  } catch { toast('Profil indisponible.'); }
}

// ---------- démarrage ----------
// pendant une révélation, rien d'autre ne se dessine ; en mode fluide, les pixels de la page ne bougent pas
startPixelLoop((c) => (light() || document.documentElement.classList.contains('showing')) && !c.closest('#reveal'));
game.afterChange();
render();
scheduleAuto();
setInterval(() => { syncProfile().catch(() => {}); }, 120000);
if (migrated) toast('✨ Nouvelle version : pixels infinis, 15 raretés et des pioches pour la chance ! Ta collection repart de zéro ; tu gardes tes crédits (améliorations de chance remboursées), ton niveau et tes autres améliorations.', 'gold');
else if (!S.stats.gens) toast('Bienvenue ! Appuie sur <b>GÉNÉRER</b> : chaque pixel est unique, et il en existe une infinité.');
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
window.__onepixel = { game, render, go, reveal, doGenerate, celebrate, banner, express, setHoldScale: (x) => { holdScale = x; } };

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


// ---------- compte : sauvegarde en ligne (compte GameBank) ----------
const ICON_USER = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="8" r="4.2" fill="currentColor"/><path fill="currentColor" d="M3.5 21a8.5 8.5 0 0 1 17 0z"/></svg>';
let cloudTimer = 0, cloudBusy = false, cloudState = { at: 0, msg: '' };
function cloudDirty() {
  if (!account.current()) return;
  account.markDirty();
  clearTimeout(cloudTimer);
  cloudTimer = setTimeout(() => cloudFlush(), 20000); // regroupe les changements : un envoi toutes les 20 s au plus
}
async function cloudFlush(keepalive = false) {
  if (!account.current() || cloudBusy || reloading) return;
  clearTimeout(cloudTimer);
  cloudBusy = true;
  try {
    const r = await account.push(S, undefined, { keepalive });
    if (r.kind === 'pushed') { cloudState = { at: r.at, msg: '' }; accountUI(); }
    else if (r.kind === 'conflict' && !keepalive) chooseSave(r);
  } catch (e) { cloudState.msg = e.offline ? 'Hors ligne : envoi dès le retour du réseau.' : e.message; accountUI(); }
  finally { cloudBusy = false; }
}
function applyCloud(saveObj, at) {
  reloading = true;
  try { localStorage.setItem(KEY, JSON.stringify(saveObj)); } catch { /* rien */ }
  if (at) account.adopt(at);
  toast('☁️ Progression du compte chargée…');
  setTimeout(() => location.reload(), 600);
}
async function cloudSync({ quiet = false } = {}) {
  if (!account.current()) return;
  save();
  try {
    const r = await account.sync(S);
    if (r.kind === 'pull') applyCloud(r.save);
    else if (r.kind === 'conflict') chooseSave(r);
    else if (r.kind === 'pushed') { cloudState = { at: r.at, msg: '' }; if (!quiet) toast('☁️ Progression sauvegardée dans ton compte.'); }
    else if (r.kind === 'same' && !quiet) toast('☁️ Tout est à jour.');
  } catch (e) { cloudState.msg = e.offline ? 'Hors ligne pour l\'instant.' : e.message; if (!quiet) toast(esc(cloudState.msg)); }
  accountUI();
}
const saveSummary = (x) => {
  const best = Number(x?.stats?.best ?? -1);
  return `<b>Niveau ${Number(x?.level) || 1}</b><span>${fmt(Number(x?.stats?.gens) || 0)} générations</span><span>${fmt((x?.inv || []).length)} pixels</span><span>${best >= 0 && RARITIES[best] ? `meilleur : ${rarityTag(RARITIES[best].id)}` : 'aucun pixel rare'}</span>`;
};
function chooseSave(r) {
  const el = h(`<div class="acct choose"><h2>☁️ Quelle progression garder ?</h2>
    <p class="muted small">Ton compte et cet appareil ont chacun une progression différente. Choisis celle que tu gardes : l'autre sera remplacée.</p>
    <div class="choose-grid">
      <button class="choice" data-k="cloud"><span class="ch-t">Celle du compte</span>${saveSummary(r.save)}</button>
      <button class="choice" data-k="local"><span class="ch-t">Celle de cet appareil</span>${saveSummary(S)}</button>
    </div></div>`);
  el.querySelector('[data-k=cloud]').onclick = () => { closeModal(); applyCloud(r.save, r.at); };
  el.querySelector('[data-k=local]').onclick = async () => {
    closeModal();
    try { const p = await account.push(S, r.at, { force: true }); cloudState = { at: p.at, msg: '' }; toast('☁️ La progression de cet appareil est maintenant dans ton compte.'); }
    catch (e) { toast(esc(e.message)); }
    accountUI();
  };
  modal(el);
}
function accountUI() {
  const b = $('#btn-account');
  if (!b) return;
  const u = account.current();
  b.classList.toggle('on', !!u);
  b.innerHTML = u ? `<span class="acct-ini">${esc((u.name || u.email).trim().charAt(0).toUpperCase())}</span>` : ICON_USER;
  b.title = u ? `Connecté : ${u.name || u.email}` : 'Se connecter pour sauvegarder sa progression';
  b.setAttribute('aria-label', b.title);
  const card = $('#acct-card');
  if (card) card.replaceWith(accountCard());
}
/** Réservé aux comptes host : revoir toutes les animations, même sans avoir les pixels. La sauvegarde n'est jamais touchée. */
let showVideo = false;
async function openAnimations() {
  let ok = false;
  try { ok = await account.isHost(); } catch { toast('Impossible de vérifier ton compte : il faut être connecté à internet.'); return; }
  if (!ok) { toast('Réservé aux comptes host.'); accountUI(); return; }
  animationMenu();
}
function animationMenu() {
  const el = h(`<div class="anims"><h2>🎬 Animations</h2><p class="muted small">Compte host : tout est visible, même ce que tu n'as pas débloqué. Rien n'est ajouté à ta collection.</p>
    ${perf.lite ? '' : `<label class="switch"><input type="checkbox" id="as-video" ${showVideo ? 'checked' : ''}> Voir la version tablette (vidéo) d'Épique à ONE</label>`}
    <h3>Les Nombres</h3><div class="an-grid" id="an-num"></div><h3>Raretés</h3><div class="an-grid" id="an-rar"></div><h3>Autres</h3><div class="an-grid" id="an-etc"></div>
    <h3>Un pixel précis</h3><div class="row"><input id="an-q" list="an-l" placeholder="Nom d'une légende ou d'un Nombre" class="grow"><datalist id="an-l">${[...NUMBERS, ...LEGENDS].map((l) => `<option value="${esc(l.name)}">`).join('')}</datalist><button class="btn primary" id="an-go">▶ Voir</button></div></div>`);
  const play = (id) => { const g = genesOf(id); closeModal(); onRevealClose = animationMenu; (showVideo ? revealFilm : reveal)({ id, tier: g.tier, rarity: g.rarity, effect: 'none', anomaly: '', isNew: false, replay: true }, HOLD_MS, 1); };
  const add = (box, name, rid, fn) => { const b = h(`<button type="button" class="btn an-b">▶ <span class="${rid ? 'rtxt' : ''}" ${rid ? `data-r="${rid}"` : ''}>${name}</span></button>`); b.onclick = fn; el.querySelector(box).append(b); };
  const any = (l) => l[Math.floor(Math.random() * l.length)];
  for (const n of NUMBERS) add('#an-num', `${n.num} · ${esc(n.name)}`, '', () => play(legendId(n)));
  for (let t = REBIRTH_TIER; t >= 3; t--) {
    const l = LEGENDS.filter((x) => x.tier === t);
    if (t === 18) l.forEach((x, i) => add('#an-rar', `OMÉGA ${i ? 'ω' : 'Ω'}`, 'omega', () => play(legendId(x)))); else add('#an-rar', RARITIES[t].name, RARITIES[t].id, () => play(l.length ? legendId(any(l)) : pixelId(t, randomSeed())));
  }
  add('#an-etc', '🔥 Rebirth', '', () => { closeModal(); rebirthShow(S.rebirths + 1, animationMenu); });
  add('#an-etc', '⚗️ Fusion', '', () => { closeModal(); const res = { id: pixelId(7, randomSeed()), tier: 7, rarity: RARITIES[7].id, effect: 'none', anomaly: '', isNew: false, fused: true }; fuseAnim(Array.from({ length: FUSE_COUNT }, () => ({ id: pixelId(6, randomSeed()) })), res, animationMenu); });
  const v = el.querySelector('#as-video'); if (v) v.onchange = () => { showVideo = v.checked; };
  const go = () => { const q = el.querySelector('#an-q').value.trim().toLowerCase(), l = [...NUMBERS, ...LEGENDS].find((x) => x.name.toLowerCase() === q) || [...NUMBERS, ...LEGENDS].find((x) => q && x.name.toLowerCase().includes(q)); if (l) play(legendId(l)); else toast('Aucun pixel de ce nom.'); };
  el.querySelector('#an-go').onclick = go; el.querySelector('#an-q').onkeydown = (e) => { if (e.key === 'Enter') go(); };
  modal(el);
}
function accountCard() {
  const u = account.current();
  const el = h(`<div class="panel acct-card" id="acct-card">
    <div class="acct-ico">${u ? `<span class="acct-ini big">${esc((u.name || u.email).trim().charAt(0).toUpperCase())}</span>` : '☁️'}</div>
    <div class="grow">${u
      ? `<b>Connecté : ${esc(u.name || u.email)}</b><p class="muted small">Ta progression est sauvegardée dans ton compte GameBank${cloudState.at ? ` (dernier envoi à ${new Date(cloudState.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })})` : ''}. Connecte-toi sur un autre appareil pour la retrouver.${cloudState.msg ? ` <br><span class="warn">${esc(cloudState.msg)}</span>` : ''}</p>`
      : '<b>Garde ta progression</b><p class="muted small">Connecte-toi avec un compte GameBank (gratuit) : tes pixels, ta pioche et ton niveau sont sauvegardés en ligne, et tu les retrouves sur n\'importe quel appareil.</p>'}</div>
    <div class="row">${u ? '<button class="btn small" data-a="sync">☁️ Synchroniser</button><button class="btn small" data-a="out">Se déconnecter</button>' + (u.admin ? '<button class="btn small gold" data-a="anim">🎬 Animations</button>' : '') : '<button class="btn primary" data-a="in">Se connecter</button>'}</div></div>`);
  el.querySelector('[data-a=in]')?.addEventListener('click', () => openAccount());
  el.querySelector('[data-a=anim]')?.addEventListener('click', openAnimations);
  el.querySelector('[data-a=sync]')?.addEventListener('click', () => cloudSync());
  el.querySelector('[data-a=out]')?.addEventListener('click', async () => { await cloudFlush(); account.logout(); cloudState = { at: 0, msg: '' }; toast('Déconnecté. Ta progression reste aussi sur cet appareil.'); accountUI(); });
  return el;
}
function openAccount(mode = 'login') {
  if (account.current()) { modal(h('<div class="acct"><h2>☁️ Mon compte</h2></div>')); $('#modal .acct').append(accountCard()); return; }
  const reg = mode === 'register';
  const el = h(`<form class="acct" novalidate><h2>${reg ? 'Créer un compte' : 'Se connecter'}</h2>
    <p class="muted small">Un compte GameBank, gratuit, pour sauvegarder ta progression ONE PIXEL et la retrouver sur tous tes appareils. Le même compte marche sur la GameBank.</p>
    ${reg ? '<label>Pseudo<input name="name" maxlength="40" autocomplete="nickname"></label>' : ''}
    <label>E-mail<input name="email" type="email" autocomplete="email" maxlength="120" required></label>
    <label>Mot de passe<input name="password" type="password" minlength="8" maxlength="128" autocomplete="${reg ? 'new-password' : 'current-password'}" required>${reg ? '<small class="muted">8 caractères au moins.</small>' : ''}</label>
    <p class="acct-err" role="alert"></p>
    <button class="btn primary" type="submit">${reg ? 'Créer mon compte' : 'Se connecter'}</button>
    <p class="small acct-switch">${reg ? 'Déjà un compte ? <button type="button" class="linkbtn">Se connecter</button>' : 'Pas encore de compte ? <button type="button" class="linkbtn">Créer un compte</button>'}</p></form>`);
  if (reg) el.querySelector('[name=name]').value = S.name && S.name !== 'Explorateur' ? S.name : '';
  el.querySelector('.linkbtn').onclick = () => openAccount(reg ? 'login' : 'register');
  el.onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(el), err = el.querySelector('.acct-err'), btn = el.querySelector('[type=submit]');
    const email = String(f.get('email') || '').trim(), pw = String(f.get('password') || '');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { err.textContent = 'Adresse e-mail invalide.'; return; }
    if (pw.length < 8) { err.textContent = 'Le mot de passe doit faire au moins 8 caractères.'; return; }
    btn.disabled = true; err.textContent = '';
    try {
      const u = reg ? await account.register(String(f.get('name') || '').trim(), email, pw) : await account.login(email, pw);
      closeModal(); sfx.badge(); toast(`☁️ Bienvenue <b>${esc(u.name || u.email)}</b> !`, 'gold');
      accountUI(); cloudSync({ quiet: true });
    } catch (x) { err.textContent = x.message; btn.disabled = false; }
  };
  modal(el);
  setTimeout(() => el.querySelector('input')?.focus(), 50);
}
(() => {
  const theme = $('#btn-theme');
  if (theme && !$('#btn-account')) {
    const b = h('<button class="acct-btn" id="btn-account" type="button"></button>');
    theme.before(b);
    b.onclick = () => openAccount();
  }
  account.onChange(() => accountUI());
  accountUI();
  lastSaved = fingerprint();
  if (account.current()) account.refresh().then(() => cloudSync({ quiet: true }));
  addEventListener('online', () => { if (account.current()) cloudFlush(); });
})();
