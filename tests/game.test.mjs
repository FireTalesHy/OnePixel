import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, defaultSave, validateSave, weekKey, dayKey, xpNeed, comboMult, dailyPixelId, LEGENDS, legendId } from '../play/src/core/game.js';
import { genes, genesOf, parseId, pixelId, colorOf } from '../play/src/core/procgen.js';
import { RARITIES, MAX_TIER } from '../play/src/data/rarities.js';
import { FUSE_COUNT, PICKAXES, fuseNeed } from '../play/src/data/meta.js';

const rng = (seed = 1) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const weekday = () => new Date(2026, 11, 15, 12);
const game = (seed = 1, save = defaultSave(), now = weekday) => new Game(save, { rng: rng(seed), now });

test('procédural : même graine = même pixel, graines différentes = pixels différents', () => {
  const a = genes(4, 123456), b = genes(4, 123456), c = genes(4, 123457);
  assert.equal(a.name, b.name); assert.deepEqual([...a.mask], [...b.mask]);
  assert.notDeepEqual([...a.mask], [...c.mask]);
  const names = new Set(), masks = new Set();
  for (let i = 0; i < 2000; i++) { const g = genes(i % 8, i * 2654435761 >>> 0); names.add(g.name); masks.add([...g.mask].join('')); }
  assert.ok(names.size > 1900, `noms variés (${names.size})`);
  assert.ok(masks.size > 1950, `formes variées (${masks.size})`);
});

test('procédural : silhouette d\'un seul tenant, assez remplie, symétrique, plus grande pour les raretés hautes', () => {
  for (let i = 0; i < 400; i++) {
    const tier = i % 8, g = genes(tier, (i * 7919 + 17) >>> 0), G = g.G;
    const filled = [...g.mask].filter(Boolean).length;
    assert.ok(filled >= G * G * 0.2, `remplissage ${filled}/${G * G}`);
    for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) assert.equal(!!g.mask[y * G + x], !!g.mask[y * G + G - 1 - x], 'symétrie');
    assert.ok(g.pal.length >= 3);
  }
  assert.ok(genes(7, 1).G > genes(0, 1).G);
});

test('identifiants : aller-retour, rejet des valeurs bizarres', () => {
  const id = pixelId(5, 4294967295, 200);
  assert.match(id, /^[a-z0-9_-]{3,48}$/);
  assert.deepEqual(parseId(id), { tier: 5, seed: 4294967295, hue: 200 });
  assert.equal(parseId('p99-abc'), null); assert.equal(parseId('<script>'), null); assert.equal(parseId(''), null);
  assert.equal(genesOf(id).hue, 200);
  assert.equal(colorOf(210)[2], 'bleu');
});

test('génération : probabilités proches de 1/6, 1/25, 1/120, 1/700', () => {
  const g = game(3); const c = Array(8).fill(0);
  for (let i = 0; i < 200000; i++) { const r = g.rollOne(); const p = parseId(r.id); if (r.id !== g.s.daily.dailyId) c[p.tier]++; }
  const p = (t) => c[t] / 200000;
  assert.ok(p(1) > 0.14 && p(1) < 0.17, `peu commun ${p(1)}`);
  assert.ok(p(2) > 0.034 && p(2) < 0.044, `rare ${p(2)}`);
  assert.ok(p(3) > 0.0068 && p(3) < 0.0098, `épique ${p(3)}`);
  assert.ok(p(4) > 0.001 && p(4) < 0.0019, `légendaire ${p(4)}`);
});

test('collection : ajout, compteurs, crédits, place limitée (recyclage auto, favoris protégés)', () => {
  const g = game(5);
  g.generate();
  assert.equal(g.s.inv.length, 1); assert.equal(g.s.stats.gens, 1); assert.ok(g.s.credits > 0);
  assert.ok(g.s.badges.includes('first'));
  g.toggleFav(g.s.inv[0].u);
  for (let i = 0; i < 250; i++) g.add(g.rollOne());
  assert.equal(g.s.inv.length, g.capacity());
  assert.ok(g.s.inv[0].f, 'le favori est toujours là');
});

test('recyclage : par numéro et par rareté, jamais les favoris ni les anomalies en masse', () => {
  const g = game(1);
  for (let i = 0; i < 6; i++) g.add({ id: pixelId(0, i), effect: 'none', anomaly: '' });
  g.add({ id: pixelId(2, 99), effect: 'none', anomaly: '' });
  g.add({ id: pixelId(0, 77), effect: 'none', anomaly: 'ghost' });
  g.toggleFav(g.s.inv[0].u);
  const c0 = g.s.credits;
  const r = g.recycleUpTo(1);
  assert.equal(r.count, 5); assert.ok(g.s.credits > c0);
  assert.equal(g.s.inv.length, 3);
});

test('fusion : 4 pixels donnent toujours un résultat ; 4 de la même rareté montent d\'un cran', () => {
  const g = game(1);
  for (let i = 0; i < 4; i++) g.add({ id: pixelId(2, 1000 + i, 120), effect: i === 3 ? 'aura' : 'none', anomaly: '' });
  const u = g.s.inv.map((x) => x.u);
  assert.ok(g.canFuse(u)); assert.ok(!g.canFuse(u.slice(0, 3)), `il en faut ${FUSE_COUNT}`);
  const r = g.fuse(u);
  assert.ok(r.ok); assert.equal(r.result.tier, 3); assert.ok(r.result.upgrade); assert.equal(genesOf(r.result.id).hue, 120); assert.equal(r.result.effect, 'aura');
  assert.equal(g.s.inv.length, 1); assert.ok(g.s.daily.fusion.done); assert.ok(g.s.badges.includes('fusion'));
  // mélange : la meilleure rareté des 4, sans montée
  for (const t of [0, 1, 5, 0]) g.add({ id: pixelId(t, 50 + t), effect: 'none', anomaly: '' });
  const mix = g.fuse(g.s.inv.slice(-4).map((x) => x.u));
  assert.ok(mix.ok); assert.equal(mix.result.tier, 5); assert.ok(!mix.result.upgrade);
  // tout en haut : reste au maximum
  assert.equal(Game.fuseTier([MAX_TIER, MAX_TIER, MAX_TIER, MAX_TIER]), MAX_TIER);
  // favoris protégés
  for (let i = 0; i < 4; i++) g.add({ id: pixelId(0, 900 + i), effect: 'none', anomaly: '' });
  g.toggleFav(g.s.inv.at(-1).u);
  assert.ok(!g.canFuse(g.s.inv.slice(-4).map((x) => x.u)));
});

test('fusions proposées : rareté la plus haute d\'abord', () => {
  const g = game(1);
  for (let i = 0; i < 9; i++) g.add({ id: pixelId(0, i), effect: 'none', anomaly: '' });
  for (let i = 0; i < 4; i++) g.add({ id: pixelId(4, 100 + i), effect: 'none', anomaly: '' });
  for (let i = 0; i < 3; i++) g.add({ id: pixelId(2, 200 + i), effect: 'none', anomaly: '' });
  const s = g.suggestions();
  assert.deepEqual(s.map((x) => [x.tier, x.to, x.count]), [[4, 5, 1], [0, 1, 2]]);
  assert.ok(g.canFuse(s[0].uids));
});

test('21 raretés : identifiants, pixels et chances jusqu\'à AU-DELÀ', () => {
  assert.equal(RARITIES.length, 21); assert.equal(MAX_TIER, 20);
  for (let t = 0; t <= MAX_TIER; t++) { const id = pixelId(t, 42); assert.equal(parseId(id).tier, t); assert.ok(genesOf(id).name.length > 2); }
  assert.equal(parseId('p25-abc'), null);
  for (let i = 1; i < RARITIES.length; i++) { assert.ok(RARITIES[i].odds > RARITIES[i - 1].odds); assert.ok(RARITIES[i].value > RARITIES[i - 1].value); }
  for (let i = 1; i < PICKAXES.length; i++) { assert.ok(PICKAXES[i].mult > PICKAXES[i - 1].mult); assert.ok(PICKAXES[i].cost > PICKAXES[i - 1].cost, PICKAXES[i].name); }
  const g = game(9); g.s.pick = PICKAXES.length - 1; let top = 0; assert.equal(PICKAXES.at(-1).name, 'Pioche quasar');
  const at = (id) => RARITIES.find((x) => x.id === id).odds / g.luck(); assert.equal(at('void'), 1e5); assert.equal(at('omega'), 2e5); assert.equal(at('beyond'), 5e5); assert.ok(at('number') > at('beyond'));
  for (let i = 0; i < 2000; i++) top = Math.max(top, parseId(g.rollOne().id).tier);
  assert.ok(top >= 9, `avec la dernière pioche on atteint les raretés extrêmes (${top})`);
});

test('pixel du jour : un par jour, rare, une fois compté', () => {
  const g = game(1), day = dayKey(weekday());
  assert.equal(g.s.daily.dailyId, dailyPixelId(day));
  assert.equal(parseId(g.s.daily.dailyId).tier, 3);
  const r = g.add({ id: g.s.daily.dailyId, effect: 'none', anomaly: '' });
  assert.ok(r.daily); g.add({ id: g.s.daily.dailyId, effect: 'none', anomaly: '' });
  assert.deepEqual(g.s.dailyFound, [day]);
  assert.notEqual(dailyPixelId('2026-12-16'), dailyPixelId(day));
});

test('chasse aux couleurs', () => {
  const g = game(1), grp = g.s.daily.hunt.group;
  let seed = 0; const ids = [];
  while (ids.length < 5) { const id = pixelId(0, seed++); if (genesOf(id).group === grp) ids.push(id); }
  for (const id of ids) g.add({ id, effect: 'none', anomaly: '' });
  assert.ok(g.s.daily.hunt.done); assert.equal(g.s.stats.hunts, 1);
});

test('un seul pixel par tirage, combo, niveaux', () => {
  let t = weekday().getTime();
  const g = new Game(defaultSave(), { rng: rng(4), now: () => new Date(t) });
  g.s.upgrades.multi = 4; // ancienne amélioration : sans effet
  for (let i = 1; i <= 60; i++) { assert.equal(g.generate().length, 1); t += 1000; }
  assert.equal(g.s.stats.gens, 60);
  assert.equal(g.s.combo, 50); assert.equal(comboMult(50), 2);
  t += 10000; g.generate(); assert.equal(g.s.combo, 0);
  assert.ok(g.s.level > 1);
  const lv = game(1); lv.addXp(xpNeed(1) + xpNeed(2)); assert.equal(lv.s.level, 3);
  assert.equal(lv.luck(), 1, 'le niveau ne donne pas de chance');
});

test('pioches : achetées dans l\'ordre, elles multiplient la chance', () => {
  const g = game(1), sat = game(1, defaultSave(), () => new Date(2026, 11, 19, 12));
  assert.equal(g.luck(), 1); assert.equal(sat.luck(), 1, 'plus de bonus du week-end');
  assert.ok(!g.buyPick(), 'pas assez de crédits');
  g.s.credits = PICKAXES[1].cost + PICKAXES[2].cost;
  const got = []; g.on((type, d) => type === 'pick' && got.push(d.pick));
  assert.ok(g.buyPick()); assert.equal(g.luck(), PICKAXES[1].mult);
  assert.ok(g.buyPick()); assert.equal(g.luck(), PICKAXES[2].mult); assert.equal(g.s.credits, 0);
  assert.deepEqual(got, [1, 2]);
  const out = g.generate(); assert.equal(out.luck, PICKAXES[2].mult * out.strike.mult); assert.equal(out.pickMult, PICKAXES[2].mult);
  const lucky = game(7); lucky.s.pick = 4; let r = 0, base = 0; const plain = game(7);
  for (let i = 0; i < 40000; i++) { if (parseId(lucky.rollOne().id).tier >= 2) r++; if (parseId(plain.rollOne().id).tier >= 2) base++; }
  assert.ok(r > base * 4, `×5 donne bien plus de raretés (${r} contre ${base})`);
  g.s.pick = PICKAXES.length - 1; g.s.credits = 1e12; assert.ok(!g.buyPick(), 'dernière pioche');
  assert.equal(validateSave(JSON.parse(JSON.stringify({ ...g.s, pick: 99 }))).pick, PICKAXES.length - 1);
});

test('sauvegarde : aller-retour, données abîmées, reprise d\'une sauvegarde v1', () => {
  const g = game(2); for (let i = 0; i < 50; i++) g.generate();
  const back = validateSave(JSON.parse(JSON.stringify(g.s)));
  assert.deepEqual(back.inv, g.s.inv); assert.equal(back.credits, g.s.credits); assert.deepEqual(back.found, g.s.found);
  const bad = validateSave({ v: 2, credits: -5, inv: [{ id: 'p99-x' }, { id: '<b>' }, null], showcase: [{ s: 'x' }], stats: { bestId: 'nope', best: 7 } });
  assert.equal(bad.credits, 0); assert.deepEqual(bad.inv, []); assert.equal(bad.showcase[0], null); assert.equal(bad.stats.best, -1);
  const old = validateSave({ v: 1, name: 'Ced', credits: 500, level: 7, upgrades: { luck: 3, magnet: 2 }, pixels: { 'city-neon-lime': { n: 3 } }, worlds: ['city'], stats: { gens: 900, best: 4, bestId: 'city-x' } });
  assert.equal(old.v, 2); assert.equal(old.name, 'Ced'); assert.equal(old.credits, 500 + 60 + 93 + 144, 'Chance remboursée'); assert.equal(old.level, 7); assert.equal(old.stats.gens, 900);
  assert.equal(old.upgrades.luck, undefined); assert.equal(old.upgrades.magnet, 2); assert.deepEqual(old.inv, []); assert.equal(old.stats.best, -1);
  assert.equal(validateSave(null).v, 2);
});

test('résumé public compatible avec le serveur', () => {
  const g = game(1); for (let i = 0; i < 30; i++) g.generate();
  const s = g.summary();
  assert.match(s.bestId, /^[a-z0-9_-]{3,48}$/);
  assert.equal(s.showcase.length, 10);
  assert.equal(weekKey(new Date(2026, 11, 15)), '2026-W51');
  assert.equal(RARITIES.length, 21);
});

test('les légendes forment une pyramide (Fibonacci), fixes, nommées et toujours identiques', () => {
  assert.equal(LEGENDS.length, 608);
  assert.equal(new Set(LEGENDS.map((l) => l.name)).size, 608);
  const per = {}; for (const l of LEGENDS) per[l.tier] = (per[l.tier] || 0) + 1;
  assert.deepEqual(per, { 8: 233, 9: 144, 10: 89, 11: 55, 12: 34, 13: 21, 14: 13, 15: 8, 16: 5, 17: 3, 18: 2, 19: 1 });
  assert.equal(LEGENDS[0].name, 'Au-delà'); assert.equal(LEGENDS[0].tier, 19); assert.equal(LEGENDS[19].name, 'ONE');
  assert.ok(LEGENDS.some((l) => l.name === 'Orion' && l.tier === 9), 'les anciennes légendes gardent leur nom');
  for (let i = 1; i < LEGENDS.length; i++) assert.ok(LEGENDS[i].tier <= LEGENDS[i - 1].tier, 'du plus rare au moins rare');
  for (const l of LEGENDS) { const g = genesOf(legendId(l)); assert.equal(g.name, l.name); assert.equal(g.legend, l); }
  const g = game(9); g.s.pick = PICKAXES.length - 1; const got = new Set();
  for (let i = 0; i < 3000; i++) { const r = g.rollOne(); const p = parseId(r.id); if (p.tier >= 8) { assert.ok(genesOf(r.id).legend || genesOf(r.id).num, 'au-dessus de Transcendant : une légende'); got.add(r.id); } }
  assert.ok(got.size > 5);
  const r = g.add({ id: legendId(LEGENDS[20]), effect: 'none', anomaly: '' });
  assert.ok(r.newLegend && r.isNew); assert.ok(!g.add({ id: legendId(LEGENDS[20]), effect: 'none', anomaly: '' }).newLegend);
  assert.deepEqual(validateSave(JSON.parse(JSON.stringify(g.s))).legends, g.s.legends);
});

test('frappe : multiplicateur tiré au hasard à chaque tirage, en moyenne autour de ×1,6', () => {
  const g = game(11); const seen = new Set(); let sum = 0;
  for (let i = 0; i < 3000; i++) { const out = g.generate(); seen.add(out.strike.mult); sum += out.strike.mult; assert.equal(out.luck, out.pickMult * out.strike.mult); }
  assert.ok(seen.has(1) && seen.has(2) && seen.has(10), [...seen].join(','));
  assert.ok(sum / 3000 > 1.3 && sum / 3000 < 2, `moyenne ${sum / 3000}`);
  assert.equal(g.strike, 1, 'la frappe ne reste pas');
});

test('événements aléatoires : ils arrivent, multiplient la chance, puis s\'arrêtent', () => {
  let t = weekday().getTime();
  const g = new Game(defaultSave(), { rng: rng(3), now: () => new Date(t) });
  let ev = null, tries = 0; const got = [];
  g.on((type, d) => type === 'event' && got.push(d.id));
  while (!ev && tries++ < 200) ev = g.tickEvent();
  assert.ok(ev, 'un événement finit par arriver');
  assert.deepEqual(got, [ev.id]);
  assert.equal(g.luck(), ev.mult); assert.equal(g.event().id, ev.id);
  assert.equal(g.tickEvent(), null, 'un seul à la fois');
  const out = g.generate(); assert.equal(out.luck, ev.mult * out.strike.mult); assert.equal(out.event.id, ev.id);
  assert.equal(validateSave(JSON.parse(JSON.stringify(g.s))).event.id, ev.id);
  t += ev.secs * 1000 + 1; assert.equal(g.event(), null); assert.equal(g.luck(), 1);
});

test('fusion express : tout fusionner d\'un coup, en cascade, sans toucher aux favoris ni aux anomalies', () => {
  const g = game(1);
  for (let i = 0; i < 64; i++) g.add({ id: pixelId(0, 10000 + i), effect: 'none', anomaly: '' });
  for (let i = 0; i < 6; i++) g.add({ id: pixelId(1, 20000 + i), effect: 'none', anomaly: '' });
  g.add({ id: pixelId(0, 99), effect: 'none', anomaly: 'ghost' });
  g.toggleFav(g.s.inv[0].u);
  const r = g.fuseAll([0, 1, 2]);
  // 63 communs libres → 15 peu communs (3 restent) ; 6 + 15 = 21 peu communs → 5 rares (1 reste) ; 5 rares → 1 épique (1 reste)
  assert.equal(r.byTier[1], 15); assert.equal(r.byTier[2], 5); assert.equal(r.byTier[3], 1);
  assert.equal(r.count, 21); assert.equal(r.best.tier, 3);
  const left = (t) => g.s.inv.filter((x) => parseId(x.id).tier === t && !x.f && !x.a).length;
  assert.ok(left(0) < 4 && left(1) < 4 && left(2) < 4);
  assert.ok(g.s.inv[0].f, 'favori gardé'); assert.ok(g.s.inv.some((x) => x.a === 'ghost'), 'anomalie gardée');
  assert.equal(g.fuseAll([0, 1, 2]).count, 0);
});

test('fusion express : une rareté se débloque dès qu\'on l\'a trouvée, et le compte annoncé est exact', () => {
  const g = game(11);
  assert.ok(!g.expressUnlocked(1));
  for (let i = 0; i < 21; i++) { g.forceTier = i % 2; g.generate(); }
  assert.ok(g.expressUnlocked(0) && g.expressUnlocked(1) && !g.expressUnlocked(5));
  g.s.found[17] = 1; assert.ok(g.expressUnlocked(17));
  g.s.found[MAX_TIER] = 1; assert.ok(!g.expressUnlocked(MAX_TIER), 'rien au-dessus de la plus haute');
  for (const l of [[0], [0, 1], [0, 1, 2]]) { const c = new Game(validateSave(JSON.parse(JSON.stringify(g.s)))), n = c.expressCount(l); assert.ok(n > 0); assert.equal(c.fuseAll(l).count, n); }
});

test('fusion : marche jusqu\'à AU-DELÀ, avec 3 Néant, 2 OMÉGA ; rien au-dessus', () => {
  for (const t of [8, 17, 18]) {
    const need = fuseNeed(t); assert.equal(need, { 8: 4, 17: 3, 18: 2 }[t]);
    const g = game(11), id = LEGENDS.find((l) => l.tier === t), add = () => { for (let i = 0; i < need; i++) g.s.inv.push({ u: ++g.s.uid, id: legendId(id), e: 'none', a: '', f: false }); };
    add();
    assert.ok(g.fuse(g.s.inv.map((x) => x.u)).ok); assert.ok(g.expressUnlocked(t));
    g.s.inv = []; add();
    assert.equal(g.expressCount([t]), 1); assert.equal(g.suggestions()[0].tier, t);
    const r = g.fuseAll([t]);
    assert.equal(r.count, 1); assert.equal(r.best.tier, t + 1);
    assert.ok(validateSave(JSON.parse(JSON.stringify(g.s))).stats.fusedTiers.includes(t));
  }
  const g = game(12), id = legendId(LEGENDS.find((l) => l.tier === 19)); for (let i = 0; i < 2; i++) g.s.inv.push({ u: ++g.s.uid, id, e: 'none', a: '', f: false }); assert.ok(!g.canFuse(g.s.inv.map((x) => x.u))); assert.equal(g.suggestions().length, 0);
});

test('rebirth : possible avec la dernière rareté, remet la partie à zéro et garde les bonus pour toujours', () => {
  const g = game(5);
  assert.ok(!g.rebirth(), 'pas avant AU-DELÀ');
  g.forceTier = MAX_TIER - 1; g.generate(); g.forceTier = 2; g.generate(); g.forceTier = 2; g.generate();
  g.s.inv[1].f = true; g.s.credits = 1e9; g.s.pick = 20; g.s.upgrades.speed = 4; g.s.upgrades.sharp = 9; g.s.upgrades.mine = 2; const legends = g.s.legends.length;
  assert.ok(g.canRebirth() && g.rebirth());
  assert.equal(g.s.rebirths, 1); assert.equal(g.s.pick, 0); assert.equal(g.s.credits, 0); assert.equal(g.s.upgrades.speed, 4); assert.ok(!g.s.upgrades.sharp && !g.s.upgrades.mine, 'les améliorations de puissance repartent de zéro'); assert.equal(g.s.legends.length, legends);
  assert.ok(!g.canRebirth(), 'il faut retrouver la dernière rareté');
  assert.equal(g.luck(), 1.07); assert.equal(g.rebirthCredits(), 1.5); assert.ok(g.pickCost(PICKAXES[1]) > PICKAXES[1].cost);
  // les favoris restent en souvenir, mais ne servent plus à fusionner ni à gagner des crédits
  assert.equal(g.s.inv.length, 1); const k = g.s.inv[0]; k.f = false; assert.equal(g.expressStock().reduce((a, b) => a + b, 0), 0); assert.equal(g.recycleValue(k), 0);
  const back = validateSave(JSON.parse(JSON.stringify(g.s))); assert.equal(back.rebirths, 1); assert.equal(back.runBest, -1); assert.equal(back.inv[0].k, 1);
  g.forceTier = MAX_TIER - 1; g.generate(); g.rebirth(); assert.equal(g.s.pick, 4, 'deuxième renaissance : Pioche en or');
  // une partie d'avant les renaissances qui a déjà AU-DELÀ peut renaître tout de suite
  const old = JSON.parse(JSON.stringify(g.s)); delete old.runBest; delete old.rebirths; assert.ok(new Game(validateSave(old)).canRebirth());
});

test('les Nombres : secrets, réveillés par le Néant Absolu, sans doublon, protégés', async () => {
  const { NUMBERS } = await import('../play/src/core/game.js');
  assert.equal(NUMBERS.length, 7);
  for (const n of NUMBERS) { const g = genesOf(legendId(n)); assert.equal(g.num, n); assert.equal(g.tier, MAX_TIER); assert.equal(g.legend, null); assert.ok(g.mask.some((m) => m === 1) && g.mask.some((m) => m === 2)); }
  const g = game(3); assert.ok(!g.numbersAwake());
  g.forceTier = 16; g.generate(); assert.ok(!g.numbersAwake()); g.forceTier = 17; g.generate(); assert.ok(g.numbersAwake() && !g.canRebirth());
  let k = 0; while (g.numbersAwake() && k < 60000) { g.generate(); k++; }
  assert.equal(new Set(g.s.numbers).size, 7); assert.equal(g.s.inv.filter((x) => parseId(x.id).tier === MAX_TIER).length, 7, 'jamais deux fois le même avant de les avoir tous');
  assert.ok(k > 1500 && k < 20000, `environ 7 000 générations (${k})`); assert.ok(g.s.runBest < MAX_TIER, 'un Nombre ne permet pas de renaître');
  assert.ok(g.s.inv.filter((x) => parseId(x.id).tier === MAX_TIER).every((x) => x.f), 'favoris tout de suite');
  // une renaissance ne change rien : toujours éveillés, toujours la même chance, rien de perdu
  const rate = (births) => { const x = game(5); x.s.found[17] = 1; for (let i = 0; i < births; i++) { x.forceTier = 19; x.generate(); x.rebirth(); } assert.ok(x.numbersAwake()); const all = x.s.numbers; let n = 0; for (let i = 0; i < 30000; i++) { x.s.numbers = []; if (x.generate().some((y) => y.px.num)) n++; } x.s.numbers = all; return n; };
  const a0 = rate(0), a9 = rate(9); for (const v of [a0, a9]) assert.ok(v > 15 && v < 48, `environ 30 pour 30 000 (${v})`);
  const keep = game(6); keep.s.numbers = [legendId(NUMBERS[0])]; keep.forceTier = 19; keep.generate(); keep.rebirth(); assert.deepEqual(keep.s.numbers, [legendId(NUMBERS[0])]);
  assert.deepEqual(validateSave(JSON.parse(JSON.stringify(g.s))).numbers, g.s.numbers);
  // ancienne sauvegarde : les Nombres étaient au niveau de ONE
  const old = JSON.parse(JSON.stringify(g.s).replaceAll('"p20-', '"p14-')); delete old.eco; old.credits = 1e20; old.pick = 37; const b = validateSave(old);
  assert.equal(b.numbers.length, 7); assert.equal(b.pick, PICKAXES.length - 1); assert.ok(b.credits <= PICKAXES.at(-1).cost);
});

test('multiminage, affûtage sans limite et fusionneuse', () => {
  const g = game(8); g.s.credits = 1e30; for (let i = 0; i < 60; i++) assert.ok(g.buy('sharp')); assert.ok(Math.abs(g.luck() - 2.2) < 1e-9);
  for (let i = 0; i < 4; i++) g.buy('mine'); assert.ok(!g.buy('mine')); assert.equal(g.generate().length, 5);
  g.buy('smelter'); let smelted = 0; for (let i = 0; i < 80; i++) smelted += g.generate().smelted?.length || 0; assert.ok(smelted > 20, 'coffre plein : elle fusionne'); assert.ok(g.s.inv.length <= g.capacity());
});

test('duels : mêmes chances pour tous, AU-DELÀ à 1 sur 1 000, jokers uniques, rien ne touche à la partie', async () => {
  const { WEIGHTS, POINTS, DRAWS, RANKS, roll, score, drawPoints, rankOf, nextRank, Training } = await import('../play/src/core/duel.js');
  assert.equal(WEIGHTS.length, 20); assert.equal(POINTS.length, 20); assert.equal(WEIGHTS.reduce((a, b) => a + b), 10000); assert.equal(WEIGHTS[19], 10);
  for (let i = 1; i < 20; i++) { assert.ok(WEIGHTS[i] < WEIGHTS[i - 1]); assert.ok(POINTS[i] > POINTS[i - 1]); }
  assert.equal(roll(() => 0.99999).t, 19); assert.equal(roll(() => 0).t, 0);
  assert.equal(score([{ t: 3 }, { t: 3 }, { t: 0, x: 1 }]), 7 + 14 + 2); assert.equal(drawPoints([{ t: 4 }, { t: 4, x: 1 }], 1), 48);
  const t = new Training({ i: 'a', n: 'A' }); t.roll(true); t.roll(true); assert.equal(t.p.draws.filter((d) => d.x).length, 1);
  for (let i = 0; i < 20; i++) t.roll(); assert.equal(t.p.draws.length, DRAWS); assert.ok(!t.view().over); t.reroll(); t.reroll(); assert.equal(t.p.draws.filter((d) => d.re).length, 1);
  const v = t.view(); assert.ok(v.over); assert.equal(v.players[1].draws.length, DRAWS); assert.equal(rankOf(0), RANKS[0]); assert.equal(rankOf(1e9), RANKS.at(-1)); assert.equal(nextRank(1e9), null);
});

test('comète : crédits ou événement de chance', () => {
  const g = game(8); let ev = 0, cr = 0; for (let i = 0; i < 200; i++) { g.s.event = null; const c = g.s.credits, r = g.comet(); if (r.event) { ev++; assert.ok(g.event()); } else { cr++; assert.ok(g.s.credits > c); } }
  assert.ok(ev > 40 && cr > 90); assert.equal(g.s.stats.comets, 200); assert.equal(validateSave(JSON.parse(JSON.stringify(g.s))).stats.comets, 200);
});

test('anciennes copies : renvoi vers le vrai site avec la partie, sans HTML ni partie abîmée', async () => {
  const { isCopy, target, unpack, pack, SITE } = await import('../play/src/move.js');
  assert.ok(isCopy('onepixel-delta.vercel.app')); assert.ok(isCopy('onepixel-64bt.vercel.app')); assert.ok(!isCopy('firetaleshy.github.io')); assert.ok(!isCopy('gamebank-gamma.vercel.app')); assert.ok(!isCopy('localhost'));
  const at = (pathname, search = '', hash = '') => ({ pathname, search, hash });
  assert.equal(await target(at('/'), null), SITE + '/'); assert.equal(await target(at('/play/', '?duel=ABCD'), '{"rolls":0}'), SITE + '/play/?duel=ABCD');
  const s = game(3).s; s.rolls = 1234; s.name = 'Lùca'; const url = await target(at('/', '?x=1'), JSON.stringify(s));
  assert.ok(url.startsWith(SITE + '/play/?x=1#save=g')); assert.deepEqual(validateSave(await unpack(url.split('#save=')[1])), validateSave(JSON.parse(JSON.stringify(s))));
  assert.equal(await unpack('gzzzz'), null); assert.equal(await unpack(await pack('{"rolls":0}')), null);
  assert.equal((await unpack(await pack('{"rolls":1,"name":"<img>"}'))).name, 'img');
});
