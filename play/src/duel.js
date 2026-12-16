// L'arène : duels en direct (2 à 4 joueurs), fantômes, épreuve du jour, entraînement.
// Rien ici ne touche à la partie : ni pixels, ni crédits, ni compteur de générations. Seulement des points de duel.
import { WEIGHTS, DRAWS, POINTS, RANKS, rankOf, nextRank, drawPoints, Training } from './core/duel.js';
import { RARITIES } from './data/rarities.js';
import { LEGENDS, legendId, pixelId } from './core/game.js';
import { pixelCanvas } from './render/pixelArt.js';
import { TIER_COLORS, TIER_PALETTES } from './render/fx.js';
import { sfx } from './audio.js';
import * as online from './online.js';

const byTier = new Map();
const legends = (t) => { if (!byTier.has(t)) byTier.set(t, LEGENDS.filter((l) => l.tier === t)); return byTier.get(t); };
const idOf = (d) => { const l = legends(d.t); return l.length ? legendId(l[d.s % l.length]) : pixelId(d.t, d.s); };
const KEEP = 'onepixel-duel'; // duel en cours : on y revient après un rechargement

export function makeDuel(app) {
  const { S, h, esc, fmt, rbx, toast, gfx, confetti, light, save } = app;
  let root = null, screen = 'home', st = null, local = null, timer = 0, busy = false, armed = false, me = null, board = 'top', shown = 0, finale = '', solo0 = false, searchAt = 0, lastShown = null;
  const $ = (q) => root?.querySelector(q);
  const mine = () => st?.players.find((p) => p.i === S.id);
  const remember = (c) => { try { if (c) sessionStorage.setItem(KEEP, c); else sessionStorage.removeItem(KEEP); } catch { /* rien */ } };

  // ---------- liaison avec le serveur ----------
  function every(ms) { clearTimeout(timer); timer = setTimeout(poll, ms); }
  async function poll() {
    if (!root?.isConnected || !st || local || st.over) return;
    if (document.hidden) { every(3000); return; }
    const code = st.code;
    try {
      const s = screen === 'search' && performance.now() - searchAt > 8000 ? await online.duel(S, 'ghost', { code }) : await online.duelGet({ code });
      if (st?.code === code && !busy) apply(s);
    } catch (e) { if (e.status === 404) { toast('Ce duel est terminé.'); home(); return; } }
    if (st && !st.over) every(screen === 'play' ? 2000 : 1600);
  }
  function apply(s) {
    if (st && s.code === st.code) { const a = mine(), b = s.players.find((p) => p.i === S.id); if (a && b && b.draws.length < a.draws.length) return; } // réponse en retard
    const fresh = !st || st.code !== s.code, started = !st?.start && s.start;
    st = s; if (s.code) remember(s.over ? '' : s.code);
    if (s.start && (fresh || started || screen !== 'play')) { if (screen !== 'play') { screen = 'play'; shown = mine()?.draws.length || 0; lastShown = null; finale = ''; armed = false; paint(); if (!s.over && !shown) intro(); } }
    else if (!s.start && s.mode === 'private') screen = 'lobby';
    update();
  }
  async function act(action, extra = {}) {
    if (local) { if (action === 'roll') local.roll(extra.x2); if (action === 'reroll') local.reroll(); if (action === 'finish') local.finish(); return local.view(); }
    return online.duel(S, action, { code: st?.code, ...extra });
  }
  async function open(action, extra, wait) {
    if (busy) return; busy = true; solo0 = action === 'daily'; screen = wait; st = null; local = null; searchAt = performance.now(); paint();
    try { const s = await online.duel(S, action, extra); busy = false; apply(s); if (!s.over) every(1600); }
    catch (e) { busy = false; toast(/^HTTP/.test(e.message) ? 'Les duels en ligne ne sont pas encore ouverts. En attendant, l\'entraînement marche !' : e.status ? esc(e.message) : 'Serveur injoignable : vérifie ta connexion. L\'entraînement marche hors ligne.'); home(); }
  }
  function home() { clearTimeout(timer); remember(''); screen = 'home'; st = null; local = null; busy = false; paint(); }
  function leave() { if (st && !st.start && st.code) online.duel(S, 'leave', { code: st.code }).catch(() => {}); home(); }

  // ---------- écrans ----------
  function paint() {
    if (!root) return;
    root.innerHTML = ''; root.className = `duel d-${screen}`;
    root.append(...{ home: homeView, search: searchView, lobby: lobbyView, play: playView }[screen]());
    update();
  }
  function homeView() {
    const a = h(`<section class="arena d-hero"><h2>⚔️ Duels</h2><p>10 tirages chacun, <b>la même chance pour tous</b> : ni pioche, ni bonus. AU-DELÀ sort <b>1 fois sur 1 000</b>. Rien ne compte dans ta partie, tu joues pour les points.</p>
      <div class="d-rank" id="d-rank"></div>
      <label class="d-name">Ton pseudo <input id="d-name" maxlength="20" value="${esc(S.name)}"></label>
      <div class="d-btns"><button class="btn primary big" data-a="quick">⚔️ Trouver un adversaire</button>
      <button class="btn" data-a="create">👥 Créer un salon</button><button class="btn" data-a="join">🔑 Rejoindre avec un code</button>
      <button class="btn" data-a="daily">🎯 Épreuve du jour</button><button class="btn" data-a="train">🤖 S'entraîner</button></div></section>`);
    a.querySelector('#d-name').onchange = (e) => { S.name = e.target.value.trim().slice(0, 20) || 'Explorateur'; e.target.value = S.name; save(); };
    a.onclick = (e) => {
      const k = e.target.closest('[data-a]')?.dataset.a; if (!k) return; sfx.click();
      if (k === 'quick') open('quick', {}, 'search'); else if (k === 'create') open('create', {}, 'lobby'); else if (k === 'daily') open('daily', {}, 'search');
      else if (k === 'train') train(); else if (k === 'join') ask();
    };
    const how = h(`<details class="panel d-how"><summary><b>Comment on gagne ?</b></summary><p class="small">Chaque rareté donne des points, le meilleur total gagne. Deux raretés identiques de suite : <b>doublé</b>, le second compte double. Et tu as deux jokers par duel :</p>
      <p class="small"><b>✖️2</b> à armer <b>avant</b> un tirage : ses points sont doublés.<br><b>🔁</b> à jouer <b>après</b> un tirage : il est remplacé par un nouveau, meilleur… ou pire.</p>
      <div class="d-odds">${RARITIES.slice(0, 20).map((r, t) => `<div data-r="${r.id}"><span class="rtxt">${r.name}</span><small>${(WEIGHTS[t] / 100).toLocaleString('fr-FR')} %</small><b>${fmt(POINTS[t])}</b></div>`).reverse().join('')}</div>
      <p class="small muted">Victoire 30 points de duel, défaite 8. À 3 ou 4 joueurs : 30, 12, 8 et 5. Contre un fantôme : 15 ou 4. Épreuve du jour : 10. Un AU-DELÀ : +20.</p></details>`);
    const lb = h('<section class="panel"><div class="filters"><button data-b="top">🏆 Meilleurs duellistes</button><button data-b="daily">🎯 Épreuve du jour</button></div><div id="d-lb"><div class="empty">Chargement…</div></div></section>');
    lb.querySelector('.filters').onclick = (e) => { const b = e.target.closest('[data-b]'); if (b) { board = b.dataset.b; loadBoard(); } };
    loadMe(); setTimeout(loadBoard, 0);
    return [a, how, lb];
  }
  function rankCard() {
    const box = $('#d-rank'); if (!box) return;
    const p = me?.points || 0, r = rankOf(p), n = nextRank(p);
    box.style.setProperty('--rk', r.col);
    box.innerHTML = `<span class="rk-ico">${r.icon}</span><div class="grow"><b>${r.name}</b> <span>${fmt(p)} points${me?.rank ? ` · #${me.rank}` : ''}</span><div class="bar"><i style="width:${n ? ((p - r.at) / (n.at - r.at)) * 100 : 100}%"></i></div><small>${n ? `${n.icon} ${n.name} à ${fmt(n.at)} points` : 'Le plus haut rang !'}${me?.played ? ` · ${me.won} victoire${me.won > 1 ? 's' : ''} sur ${me.played}` : ''}</small></div>`;
    const d = root.querySelector('[data-a=daily]'); if (d && me?.daily != null) d.innerHTML = `🎯 Épreuve du jour : <b>${fmt(me.daily)}</b> ✓`;
  }
  async function loadMe() { rankCard(); try { me = await online.duelGet({ me: S.id }); } catch { /* hors ligne */ } rankCard(); }
  async function loadBoard() {
    const box = $('#d-lb'); if (!box) return; const b = board;
    root.querySelectorAll('[data-b]').forEach((x) => x.classList.toggle('on', x.dataset.b === b));
    try {
      const d = await online.duelGet({ [b]: 1, me: S.id }); if (b !== board || !box.isConnected) return;
      if (!d.top.length) { box.innerHTML = `<div class="empty">${b === 'top' ? 'Personne pour l\'instant.' : 'Personne n\'a encore joué aujourd\'hui.'} À toi l'honneur !</div>`; return; }
      box.innerHTML = `<table class="lb"><tbody>${d.top.map((e, i) => `<tr class="${e.id === S.id ? 'me' : ''}"><td class="rk">#${i + 1}</td><td><b>${esc(e.name)}</b></td><td>${b === 'top' ? `${rankOf(e.score).icon} ` : ''}${fmt(e.score)} points</td></tr>`).join('')}</tbody></table>${d.me && d.me.rank > d.top.length ? `<p class="small muted">Ton rang : #${d.me.rank}</p>` : ''}`;
    } catch { box.innerHTML = '<div class="empty">Classement indisponible pour l\'instant.</div>'; }
  }
  function ask(v = '') {
    const el = h(`<form class="d-join"><h2>🔑 Rejoindre un salon</h2><p class="muted small">Demande le code à ton ami.</p><input id="d-code" maxlength="8" autocomplete="off" autocapitalize="characters" placeholder="ABCDE" value="${esc(v)}"><button class="btn primary">Rejoindre</button></form>`);
    el.onsubmit = (e) => { e.preventDefault(); const c = el.querySelector('input').value.trim().toUpperCase(); if (c.length < 5) return; app.closeModal(); join(c); };
    app.modal(el); el.querySelector('input').focus();
  }
  const join = (code) => open('join', { code }, 'lobby');
  function train() { clearTimeout(timer); st = null; local = new Training({ i: S.id, n: S.name }); screen = 'home'; apply(local.view()); }
  const searchView = () => { if (solo0) return [h('<section class="arena d-wait"><div class="radar"><i></i><i></i><i></i><span>🎯</span></div><h2>Épreuve du jour</h2></section>')]; const el = h('<section class="arena d-wait"><div class="radar"><i></i><i></i><i></i><span>⚔️</span></div><h2>Recherche d\'un adversaire…</h2><p>Si personne n\'arrive, tu affronteras un <b>fantôme</b> : la vraie partie d\'un autre joueur.</p><button class="btn">Annuler</button></section>'); el.querySelector('.btn').onclick = leave; return [el]; };
  function lobbyView() {
    const el = h('<section class="arena d-wait"><h2>👥 Ton salon</h2><p>Donne ce code à tes amis (2 à 4 joueurs) :</p><div class="d-code" id="d-code-t">·····</div><div class="d-btns"><button class="btn" data-l="share">🔗 Envoyer le lien</button></div><ul class="d-people" id="d-people"></ul><button class="btn primary big" data-l="start" disabled>Lancer le duel</button><button class="btn" data-l="leave">Quitter</button></section>');
    el.onclick = async (e) => {
      const k = e.target.closest('[data-l]')?.dataset.l; if (!k) return;
      if (k === 'leave') leave();
      if (k === 'start') { try { apply(await act('start')); every(1500); } catch (x) { toast(esc(x.message)); } }
      if (k === 'share' && st) { const url = `${location.origin}${location.pathname}?duel=${st.code}`; try { if (navigator.share) await navigator.share({ title: 'Duel ONE PIXEL', text: `Je te défie sur ONE PIXEL ! Code : ${st.code}`, url }); else { await navigator.clipboard.writeText(url); toast('🔗 Lien copié !'); } } catch { /* partage annulé */ } }
    };
    return [el];
  }
  function playView() {
    const el = h(`<section class="arena d-play"><div class="d-foes" id="d-foes"></div>
      <div class="d-stage" id="d-stage"><div class="d-px" id="d-px"></div><div class="d-res" id="d-res"></div><div class="d-pts" id="d-pts"></div></div>
      <div class="d-me" id="d-me"></div>
      <div class="d-ctl"><button class="btn joker" id="j-re" title="Remplacer ton dernier tirage">🔁<small>Relancer</small></button><button class="btn primary gen-btn d-go" id="d-go"><span>TIRER</span></button><button class="btn joker" id="j-x2" title="Doubler le prochain tirage">✖️2<small>Doubler</small></button></div>
      <p class="d-tip" id="d-tip"></p><button class="btn small d-quit">Quitter</button></section>`);
    el.querySelector('#d-go').onclick = () => { const p = mine(); if (p && p.draws.length >= DRAWS) end(); else draw('roll'); };
    el.querySelector('#j-re').onclick = () => draw('reroll');
    el.querySelector('#j-x2').onclick = () => { const p = mine(); if (busy || !p || p.x2 || p.draws.length >= DRAWS) return; armed = !armed; (armed ? sfx.lucky : sfx.click)(); update(); };
    el.querySelector('.d-quit').onclick = () => { if (st?.over || local || st?.mode === 'daily' || confirm('Quitter ? Tes tirages restants se feront tout seuls.')) home(); };
    return [el];
  }

  // ---------- affichage d'une partie ----------
  const cells = (p) => Array.from({ length: DRAWS }, (_, i) => { const d = p.draws[i]; return d ? `<i class="on ${d.x ? 'x2' : ''} ${i && p.draws[i - 1].t === d.t ? 'pair' : ''} ${d.t >= 8 ? 'hot' : ''}" style="--c:${TIER_COLORS[d.t]}" title="${RARITIES[d.t].name} : ${drawPoints(p.draws, i)} points"></i>` : '<i></i>'; }).join('');
  const lane = (p, lead) => `<div class="d-lane ${lead ? 'lead' : ''} ${p.done ? 'done' : ''}"><span class="d-n">${p.robot ? '🤖 ' : p.ghost ? '👻 ' : ''}${esc(p.n)}</span><b>${fmt(p.score)}</b><div class="d-cells">${cells(p)}</div></div>`;
  function update() {
    if (!root || !st) return;
    if (screen === 'lobby') {
      if ($('#d-code-t')) $('#d-code-t').textContent = st.code;
      const u = $('#d-people'), host = st.host === S.id;
      if (u) u.innerHTML = st.players.map((p) => `<li>${p.i === st.host ? '👑' : '🎮'} <b>${esc(p.n)}</b>${p.i === S.id ? ' (toi)' : ''}</li>`).join('');
      const b = root.querySelector('[data-l=start]'); if (b) { b.disabled = !host || st.players.length < 2; b.textContent = host ? (st.players.length < 2 ? 'En attente de tes amis…' : `Lancer à ${st.players.length}`) : 'L\'hôte va lancer le duel…'; }
      return;
    }
    if (screen !== 'play') return;
    const p = mine(); if (!p) return;
    const best = Math.max(...st.players.map((x) => x.score)), foes = st.players.filter((x) => x.i !== S.id), n = p.draws.length, full = n >= DRAWS;
    $('#d-foes').innerHTML = foes.map((x) => lane(x, best > 0 && x.score === best)).join('') || `<div class="d-lane solo"><span class="d-n">🎯 Épreuve du jour</span><small>un seul essai, fais le meilleur score !</small></div>`;
    if (!busy) $('#d-me').innerHTML = lane({ ...p, n: `${p.n} (toi)` }, best > 0 && p.score === best);
    const go = $('#d-go'), re = $('#j-re'), x2 = $('#j-x2');
    go.disabled = busy || p.done; go.firstElementChild.textContent = p.done ? 'FINI' : full ? 'VALIDER' : `TIRER ${n + 1}/${DRAWS}`;
    re.disabled = busy || p.re || !n || p.done; re.classList.toggle('used', p.re);
    x2.disabled = busy || p.x2 || full || p.done; x2.classList.toggle('used', p.x2); x2.classList.toggle('armed', armed && !p.x2);
    $('#d-stage').classList.toggle('armed', armed && !p.x2);
    const late = foes.filter((x) => !x.done);
    $('#d-tip').textContent = st.over ? '' : p.done ? `En attente de ${late.map((x) => x.n).join(', ')}…` : full ? 'Il te reste un 🔁 : tu tentes ta chance sur le dernier, ou tu valides ?' : armed ? 'Prochain tirage : points doublés !' : !n ? 'À toi de jouer !' : '';
    if (!busy && n && !lastShown) showDraw(p, n - 1, false);
    if (st.over && !busy && finale !== st.code + n) { finale = st.code + n; setTimeout(showEnd, local || st.mode === 'daily' ? 700 : 1000); }
  }
  function intro() {
    const foe = st.players.filter((p) => p.i !== S.id).map((p) => esc(p.n)).join(' · ');
    sfx.superroll();
    const el = h(`<div class="d-vs"><b>${esc(S.name)}</b><span>${foe ? 'VS' : '🎯'}</span><b>${foe || 'Épreuve du jour'}</b></div>`); root.querySelector('.arena').append(el); setTimeout(() => el.remove(), 1500);
  }
  function showDraw(p, i, anim = true) {
    const d = p.draws[i], R = RARITIES[d.t], px = $('#d-px'); if (!px) return; lastShown = d;
    const pts = drawPoints(p.draws, i), pair = i && p.draws[i - 1].t === d.t;
    px.innerHTML = ''; px.append(pixelCanvas({ id: idOf(d), effect: 'none', anomaly: '' }, 170, { animate: true, bare: true }));
    $('#d-stage').style.setProperty('--c', TIER_COLORS[d.t]);
    $('#d-res').innerHTML = `<div class="rar-title" style="--fs:${Math.min(46, 26 + d.t * 1.4)}px">${rbx(R.name.toUpperCase(), R.id, d.t >= 5 ? 'hot' : '')}</div>`;
    $('#d-pts').innerHTML = `+${fmt(pts)} point${pts > 1 ? 's' : ''}${d.x ? ' <em>✖️2</em>' : ''}${pair ? ' <em>DOUBLÉ !</em>' : ''}${d.re ? ' <em>🔁</em>' : ''}`;
    if (!anim) return;
    sfx.gen(Math.min(7, d.t)); if (d.t >= 3) sfx.reveal(Math.min(7, d.t)); if (d.t >= 6) sfx.boom(Math.min(12, d.t));
    if (pair || d.x) sfx.lucky();
    if (light()) return;
    const b = px.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
    gfx.burst({ x, y, n: 16 + d.t * 14, colors: [...TIER_PALETTES[d.t], '#fff'], speed: [1.5, 4 + d.t * 0.7], size: [2, 5], shape: d.t >= 2 ? 'star' : 'sq', glow: d.t >= 2 }).ring({ x, y, color: TIER_COLORS[d.t], r1: 120 + d.t * 18, width: 4 });
    if (d.t >= 8) { gfx.flash({ color: TIER_COLORS[d.t], alpha: 0.4 }); confetti(0.5 + d.t * 0.06); }
    if (d.t >= 15) { gfx.rays({ x, y, color: TIER_COLORS[d.t], n: 18, len: 900, life: 2.2 }); gfx.shake(16); }
  }
  async function draw(action) {
    const p = mine(); if (busy || !p || !st.start || st.over || (action === 'roll' && p.draws.length >= DRAWS) || (action === 'reroll' && (p.re || !p.draws.length))) return;
    busy = true; clearTimeout(timer); const x2 = action === 'roll' && armed, t0 = performance.now(); update(); $('#d-stage').classList.add('roll'); sfx.whoosh();
    let k = 0; const spin = setInterval(() => { k++; const t = Math.floor(Math.random() ** 2 * 12); $('#d-res').innerHTML = `<div class="rar-title still" style="--fs:26px;color:${TIER_COLORS[t]}">${RARITIES[t].name.toUpperCase()}</div>`; if (k % 2) sfx.tick(RARITIES[t].id); }, 70);
    $('#d-pts').innerHTML = '&nbsp;';
    let s = null, err = null;
    for (let i = 0; i < 2 && !s; i++) try { s = await act(action, x2 ? { x2: true } : {}); } catch (e) { err = e; if (e.status) break; if (!local) try { const g = await online.duelGet({ code: st.code }), m = g.players.find((q) => q.i === S.id); if (m && (m.draws.length > p.draws.length || (action === 'reroll' && m.re))) s = g; } catch { /* encore coupé */ } }
    await new Promise((r) => setTimeout(r, Math.max(0, (light() ? 250 : 620) - (performance.now() - t0))));
    clearInterval(spin); busy = false; $('#d-stage')?.classList.remove('roll');
    if (!s) { toast(err?.status ? esc(err.message) : 'Connexion coupée : réessaie.'); if (st && root?.isConnected) { lastShown = null; update(); every(1500); } return; }
    if (x2) armed = false;
    if (!root?.isConnected || screen !== 'play') return;
    st = s; const q = mine(); if (q?.draws.length) showDraw(q, q.draws.length - 1); update(); if (!st.over) every(1200);
  }
  async function end() { if (busy) return; busy = true; try { const s = await act('finish'); busy = false; apply(s); if (!s.over) every(1200); } catch (e) { busy = false; toast(esc(e.message)); } update(); }
  function showEnd() {
    if (!st?.over || screen !== 'play' || !root?.isConnected || root.querySelector('.d-end')) return;
    const L = [...st.players].sort((a, b) => b.score - a.score), p = mine(), rank = L.filter((x) => x.score > p.score).length, tie = L.filter((x) => x.score === p.score).length > 1, solo = L.length === 1, win = !solo && rank === 0 && !tie, aw = st.awards?.[S.id];
    const title = solo ? `${fmt(p.score)} POINTS` : win ? 'VICTOIRE !' : rank === 0 ? 'ÉGALITÉ !' : L.length > 2 ? `${rank + 1}e PLACE` : 'DÉFAITE';
    const before = me?.points ?? null;
    const el = h(`<div class="d-end ${win ? 'win' : rank ? 'lose' : ''}"><h2>${title}</h2><ol>${L.map((x) => `<li class="${x.i === S.id ? 'me' : ''}"><span>${x.robot ? '🤖 ' : x.ghost ? '👻 ' : ''}${esc(x.n)}${x.auto ? ' <small>(parti)</small>' : ''}</span><b>${fmt(x.score)}</b><div class="d-cells">${cells(x)}</div></li>`).join('')}</ol>
      ${aw ? `<p class="d-win">${aw.pts ? `+${aw.pts} points de duel` : 'Pas de points : 15 duels entre amis par jour en rapportent.'}</p>` : st.mode === 'training' ? '<p class="small">Entraînement : pas de points en jeu.</p>' : ''}
      <div class="d-btns">${st.mode === 'private' ? '<button class="btn primary" data-e="again">🔥 Revanche</button>' : st.mode === 'quick' ? '<button class="btn primary" data-e="next">⚔️ Duel suivant</button>' : st.mode === 'training' ? '<button class="btn primary" data-e="train">🤖 Encore</button>' : ''}<button class="btn" data-e="home">Retour</button></div></div>`);
    el.onclick = (e) => { const k = e.target.closest('[data-e]')?.dataset.e; if (k === 'again') { const code = st.code; open('rematch', { code }, 'lobby'); } if (k === 'next') open('quick', {}, 'search'); if (k === 'train') train(); if (k === 'home') home(); };
    root.querySelector('.arena').append(el); remember('');
    if (win || (solo && p.score >= 150)) { sfx.levelup(); if (!light()) { confetti(1.6); gfx.rays({ x: innerWidth / 2, y: innerHeight * 0.35, color: '#ffd23f', n: 20, len: 900, life: 2.4 }); } } else if (rank) sfx.fail(); else sfx.badge();
    if (aw?.pts && before != null) { const a = rankOf(before), b = rankOf(before + aw.pts); me.points = before + aw.pts; if (b !== a) setTimeout(() => { sfx.superroll(); app.banner({ icon: b.icon, title: `RANG ${b.name.toUpperCase()} !`, sub: 'Tu montes dans les duels', cls: 'super', fx: () => confetti(1.2) }); }, 900); }
  }
  return {
    view() {
      root = h('<section class="duel"></section>'); setTimeout(() => { paint(); if (st && !local && !st.over) every(300); }, 0);
      if (!st) { let c = ''; try { c = sessionStorage.getItem(KEEP) || ''; } catch { /* rien */ } if (c) online.duelGet({ code: c }).then((s) => { if (!st && screen === 'home' && s.players.some((p) => p.i === S.id) && !s.over) { screen = 'home'; apply(s); if (screen === 'lobby') paint(); every(1500); } else if (s.over) remember(''); }).catch(() => remember('')); }
      return root;
    },
    join, ranks: RANKS, state: () => ({ screen, st, busy }),
  };
}
