import { RARITIES, RARITY_BY_ID, tierOf, oddsLabel } from './data/rarities.js';
import { WORLDS, WORLD_BY_ID } from './data/worlds.js';
import { SPECIES } from './data/species.js';
import { EFFECTS, EFFECT_BY_ID, ANOMALIES, ANOMALY_BY_ID, DAILY_PIXELS, DAILY_CHANCE, RECIPES, STAGES } from './data/extras.js';
import { UPGRADES, upgradeCost, BADGES, HUNT_GROUPS, HUNT_GOAL, COMMUNITY_GOAL } from './data/meta.js';
import { Game, validateSave, ALL, WORLD_MILESTONES, isWeekend, weekKey } from './core/game.js';
import { pixelCanvas, startPixelLoop, drawMosaic } from './render/pixelArt.js';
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
  $('#credits').textContent = fmt(S.credits);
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

game.on((type, d) => {
  if (type === 'badge') { const b = BADGES.find((x) => x.id === d.id); toast(`${b.icon} Badge débloqué : <b>${b.name}</b>`, 'gold'); sfx.badge(); }
  if (type === 'world') { const w = WORLD_BY_ID[d.id]; toast(`${w.icon} Nouveau monde : <b>${w.name}</b> !`, 'gold'); sfx.badge(); }
  if (type === 'milestone') toast(`🧱 ${WORLD_BY_ID[d.world].name} reconstruit à ${d.pct} % : +${fmt(d.credits)} ◆ et chance +${Math.round(d.luck * 100)} %`, 'gold');
  if (type === 'hunt') toast(`🎯 Chasse aux couleurs réussie ! +400 ◆ et +40 ✦`, 'gold');
  if (type === 'fusionChallenge') toast('⚗️ Défi de fusion du jour réussi ! +800 ◆', 'gold');
});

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
      <div class="world-line"><span class="tag">${w.icon} ${w.name}</span><span class="muted small" id="luck-line"></span></div>
      <div class="result" id="result"></div>
      <div class="gen-controls">
        <button class="btn primary gen-btn" id="btn-gen">GÉNÉRER<i class="cool"></i></button>
      </div>
      <div class="gen-controls">
        ${game.lvl('auto') ? `<label class="switch"><input type="checkbox" id="auto" ${S.auto ? 'checked' : ''}> Auto-générateur</label>` : ''}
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
    odds.append(h(`<div data-r="${r.id}"><b style="color:var(--rc)">${r.name}</b><span>${r.id === 'common' ? '1 / 2' : oddsLabel(Math.max(1, Math.round(o)))}</span></div>`));
  }
  const L = game.luck();
  el.querySelector('#luck-line').textContent = `Chance ×${L.toFixed(2).replace('.', ',')}${isWeekend() ? ' · Lucky Weekend ×2' : ''}`;
  el.querySelector('#mini-goals').append(...miniGoals());
  const hist = el.querySelector('#history');
  for (const x of S.history.slice(0, 24)) { const c = pixelCanvas(item(x.id, { effect: x.e, anomaly: x.a }), 36); c.title = ALL[x.id].name; hist.append(c); }
  el.querySelector('#btn-gen').onclick = doGenerate;
  const auto = el.querySelector('#auto');
  if (auto) auto.onchange = () => { S.auto = auto.checked; scheduleAuto(); };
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

function doGenerate() {
  if (busy || !$('#reveal').hidden) return;
  busy = true;
  const res = game.generate();
  lastResults = res;
  const top = res.reduce((a, b) => (b.tier > a.tier || (b.anomaly && !a.anomaly) ? b : a), res[0]);
  sfx.gen(top.tier);
  showResults(res);
  header();
  const btn = $('#btn-gen');
  const t = game.rollTime() * 1000;
  if (btn) {
    btn.disabled = true;
    const cool = btn.querySelector('.cool');
    cool.style.transition = 'none'; cool.style.width = '100%';
    requestAnimationFrame(() => { cool.style.transition = `width ${t}ms linear`; cool.style.width = '0'; });
  }
  setTimeout(() => {
    busy = false;
    const b = $('#btn-gen'); if (b) b.disabled = false;
    if (tab === 'gen') { refreshAside(); }
  }, t);
  if (top.tier >= 4 || top.newAnomaly || (top.tier === 3 && top.isNew)) reveal(top);
  else if (top.tier === 3) $('.stage')?.classList.add('shake'), setTimeout(() => $('.stage')?.classList.remove('shake'), 500);
  scheduleAuto();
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
    if (tab === 'gen' && $('#reveal').hidden && $('#modal').hidden && !document.hidden) doGenerate();
    else scheduleAuto();
  }, game.rollTime() * 1000 + 60);
}

// ---------- grande révélation ----------
let burstRaf = 0;
function reveal(r) {
  const sp = ALL[r.id], R = RARITY_BY_ID[r.rarity];
  const el = $('#reveal');
  el.style.setProperty('--rc', r.anomaly && r.tier < 4 ? '#ff6bd5' : R.color);
  el.innerHTML = '';
  const cv = h('<canvas class="burst"></canvas>');
  const box = h(`<div class="box">
    <div class="rname">${r.anomaly && r.tier < 4 ? 'ANOMALIE' : R.name.toUpperCase()}</div>
    <div class="px-holder"></div>
    <div class="pname">${esc(sp.name)}${r.anomaly ? ` <span class="tag">⚠ ${ANOMALY_BY_ID[r.anomaly].name}</span>` : ''}</div>
    <div class="odds-l">${r.tier >= 1 ? `1 chance sur ${fmt(R.odds)}` : ''}${r.isNew ? ' · NOUVEAU' : ''}</div>
    <div class="muted small">Touchez pour continuer</div>
  </div>`);
  box.querySelector('.px-holder').append(pixelCanvas(item(r.id, { effect: r.effect, anomaly: r.anomaly }), 240, { animate: true }));
  el.append(cv, box);
  el.hidden = false;
  el.onclick = closeReveal;
  if (r.tier >= 5) document.body.classList.add('shake'), setTimeout(() => document.body.classList.remove('shake'), 500);
  sfx.build(); setTimeout(() => sfx.reveal(Math.max(r.tier, 3)), 300);
  // gerbe de particules
  const ctx = cv.getContext('2d');
  const W = (cv.width = innerWidth), H = (cv.height = innerHeight);
  const n = 60 + r.tier * 30, parts = [];
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 2 + Math.random() * (4 + r.tier); parts.push({ x: W / 2, y: H / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, s: 2 + Math.random() * 5, c: r.tier >= 7 ? `hsl(${180 + Math.random() * 60},100%,75%)` : Math.random() > 0.3 ? R.color : '#fff' }); }
  cancelAnimationFrame(burstRaf);
  const step = () => {
    ctx.clearRect(0, 0, W, H);
    let alive = 0;
    for (const p of parts) {
      if (p.life <= 0) continue;
      alive++;
      p.x += p.vx; p.y += p.vy; p.vy += 0.04; p.vx *= 0.99; p.life -= 0.008;
      ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.c; ctx.fillRect(p.x, p.y, p.s, p.s);
    }
    if (alive && !el.hidden) burstRaf = requestAnimationFrame(step);
  };
  step();
}
function closeReveal() { $('#reveal').hidden = true; $('#reveal').innerHTML = ''; cancelAnimationFrame(burstRaf); scheduleAuto(); }

// =====================================================================
// COLLECTION
// =====================================================================
const colState = { world: 'city', rarity: 'all', only: false };
function viewCol() {
  const el = h(`<section>
    <div class="row"><div class="grow"><h2>Collection</h2><p class="muted">${game.counts().unique} / 300 pixels découverts · ${S.recipes.length} / ${RECIPES.length} fusions · ${game.counts().anomalyTypes} / ${ANOMALIES.length} anomalies</p></div>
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
      const b = h(`<button class="${colState.rarity === r.id ? 'on' : ''}" ${r.id !== 'all' ? `data-r="${r.id}" style="color:var(--rc)"` : ''}>${r.name}</button>`);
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
    body.append(h(`<div class="row" style="margin-bottom:12px"><span class="muted small">${WORLD_BY_ID[colState.world].name} : ${game.uniqueIn(colState.world)} / 60</span><div class="bar grow"><i style="width:${pct}%"></i></div><span class="small">✦ ${fmt(S.frags[colState.world])}</span></div>`));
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
    el.querySelector('#preview').textContent = !fuseSel.length ? '' : m && S.recipes.includes(m.id) ? `→ ${m.name}` : fuseSel.length < 2 ? 'Ajoute au moins un autre ingrédient.' : 'Résultat inconnu… tente ta chance !';
    el.querySelector('#go').disabled = fuseSel.length < 2;
  };
  const inv = el.querySelector('#inv');
  const fw = el.querySelector('#fw');
  const drawInv = () => {
    inv.innerHTML = '';
    const used = (kind, id) => fuseSel.filter((x) => x.kind === kind && x.id === id).length;
    if (fw.value === 'anomalies') {
      for (const a of ANOMALIES) {
        const got = S.anomalies[a.id];
        if (!got || got.n - used('anomaly', a.id) <= 0) continue;
        const c = h(`<button class="card"><span class="cnt">×${got.n - used('anomaly', a.id)}</span><span class="nm">${a.name}</span></button>`);
        c.prepend(pixelCanvas(item(got.last, { anomaly: a.id }), 56));
        c.onclick = () => add({ kind: 'anomaly', id: a.id });
        inv.append(c);
      }
    } else {
      const ids = Object.keys(S.pixels).filter((id) => S.pixels[id].n - used('pixel', id) > 0 && (fw.value === 'all' || ALL[id].world === fw.value));
      ids.sort((a, b) => tierOf(ALL[b].rarity) - tierOf(ALL[a].rarity));
      for (const id of ids.slice(0, 240)) {
        const c = h(`<button class="card" data-r="${ALL[id].rarity}"><span class="cnt">×${S.pixels[id].n - used('pixel', id)}</span><span class="nm">${esc(ALL[id].name)}</span></button>`);
        c.prepend(pixelCanvas(item(id), 56));
        c.onclick = () => add({ kind: 'pixel', id });
        inv.append(c);
      }
    }
    if (!inv.children.length) inv.append(h('<div class="empty">Aucun ingrédient disponible ici.</div>'));
  };
  const add = (x) => { if (fuseSel.length >= 3) { toast('3 ingrédients maximum.'); return; } fuseSel.push(x); sfx.click(); drawSlots(); drawInv(); };
  fw.onchange = drawInv;
  el.querySelector('#clear').onclick = () => { fuseSel = []; drawSlots(); drawInv(); };
  el.querySelector('#go').onclick = () => {
    const r = game.fuse(fuseSel);
    if (!r.ok) {
      sfx.fail();
      const close = RECIPES.filter((x) => !S.recipes.includes(x.id) && x.needs.length === fuseSel.length);
      toast(r.reason === 'missing' ? 'Il te manque des exemplaires.' : `Rien ne se passe… ${close.length ? `Indice : ${esc(close[Math.floor(Math.random() * close.length)].hint)}` : ''}`);
      return;
    }
    fuseSel = [];
    sfx.fuse();
    if (r.isNewRecipe) reveal({ ...r.result, isNew: true });
    else toast(`⚗ ${esc(r.recipe.name)} obtenu !`);
    render();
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
      <canvas class="mosaic" width="200" height="120"></canvas>
      <div class="row"><div class="bar grow"><i style="width:${pct}%"></i></div><b class="small">${game.uniqueIn(w.id)} / 60</b></div>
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
    for (const [ctx, w] of live) drawMosaic(ctx, 200, 120, w, SPECIES.filter((s) => s.world === w.id), (id) => S.pixels[id]?.total, S.settings.reduced ? 0 : t / 1000);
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
        <div class="stat"><b>${c.unique} / 300</b><span>pixels découverts</span></div>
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
      <div class="stat"><b>${p.unique || 0} / 300</b><span>pixels</span></div>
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
window.__onepixel = { game, render, go, reveal };
