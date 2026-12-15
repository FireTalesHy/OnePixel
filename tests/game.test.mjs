import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, defaultSave, validateSave, ALL, weekKey, dayKey, xpNeed, comboMult } from '../play/src/core/game.js';
import { SPECIES } from '../play/src/data/species.js';
import { RARITIES } from '../play/src/data/rarities.js';
import { RECIPES, ANOMALIES, DAILY_PIXELS } from '../play/src/data/extras.js';

const rng = (seed = 1) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const weekday = () => new Date(2026, 11, 15, 12); // un mardi (pas de bonus du week-end)
const game = (seed = 1, save = defaultSave(), now = weekday) => new Game(save, { rng: rng(seed), now });

test('catalogue : 700 pixels, 140 par monde, raretés réparties', () => {
  assert.equal(SPECIES.length, 700);
  assert.equal(new Set(SPECIES.map((s) => s.id)).size, 700);
  assert.equal(new Set(SPECIES.map((s) => s.name)).size, 700, 'noms uniques');
  assert.equal(SPECIES.filter((s) => s.rarity === 'transcendent').length, 10);
  for (const w of ['city', 'frozen', 'inferno', 'space', 'ancient']) {
    const ws = SPECIES.filter((s) => s.world === w);
    assert.equal(ws.length, 140);
    for (const r of RARITIES) assert.ok(ws.some((s) => s.rarity === r.id), `${w} a des ${r.id}`);
  }
});

test('génération : probabilités proches de 1/2, 1/10, 1/50, 1/500', () => {
  const g = game(3);
  const c = {};
  for (let i = 0; i < 200000; i++) { const r = g.rollOne(); if (ALL[r.id].daily) continue; const rar = ALL[r.id].rarity; c[rar] = (c[rar] || 0) + 1; }
  const p = (id) => (c[id] || 0) / 200000;
  assert.ok(p('uncommon') > 0.08 && p('uncommon') < 0.11, `peu commun ${p('uncommon')}`);
  assert.ok(p('rare') > 0.015 && p('rare') < 0.025, `rare ${p('rare')}`);
  assert.ok(p('epic') > 0.0013 && p('epic') < 0.0028, `épique ${p('epic')}`);
  assert.ok(p('common') > 0.85, 'le reste en commun');
});

test('la chance augmente les raretés ; le week-end double la chance', () => {
  const g = game(1); const base = g.luck();
  g.s.upgrades.luck = 5;
  assert.ok(Math.abs(g.luck() - base * 1.5) < 1e-9);
  const w = game(1, defaultSave(), () => new Date(2026, 11, 19, 12)); // samedi
  assert.equal(w.luck(), 2);
});

test('collection : nouveauté, compteurs, crédits, meilleur pixel, historique', () => {
  const g = game(5);
  const out = g.generate();
  assert.equal(out.length, 1); assert.ok(out[0].isNew);
  assert.equal(g.s.stats.gens, 1); assert.ok(g.s.credits > 0); assert.equal(g.s.history.length, 1);
  g.s.upgrades.multi = 3;
  assert.equal(g.generate().length, 4);
  assert.ok(g.s.badges.includes('first'));
});

test('recyclage : garde un exemplaire, donne crédits et fragments du monde', () => {
  const g = game(1);
  const id = SPECIES.find((s) => s.world === 'city' && s.rarity === 'common').id;
  g.add({ id, effect: 'none', anomaly: '' }); for (let i = 0; i < 9; i++) g.add({ id, effect: 'none', anomaly: '' });
  const c0 = g.s.credits;
  const r = g.recycle(id, 1);
  assert.equal(r.count, 9); assert.equal(g.s.pixels[id].n, 1);
  assert.ok(g.s.credits > c0); assert.equal(g.s.frags.city, 9);
});

test('évolution : exemplaires et fragments consommés, stade 4 demande 2 effets', () => {
  const g = game(1);
  const id = SPECIES.find((s) => s.world === 'city').id;
  for (let i = 0; i < 70; i++) g.add({ id, effect: 'none', anomaly: '' });
  g.s.frags.city = 10000;
  assert.ok(g.evolve(id)); assert.equal(g.s.pixels[id].stage, 2);
  assert.ok(g.evolve(id)); assert.equal(g.s.pixels[id].stage, 3);
  assert.ok(!g.canEvolve(id), 'stade 4 : il faut 2 effets différents');
  g.add({ id, effect: 'glow', anomaly: '' }); g.add({ id, effect: 'orbit', anomaly: '' });
  assert.ok(g.evolve(id)); assert.equal(g.s.pixels[id].stage, 4);
  assert.ok(!g.canEvolve(id));
  assert.ok(g.s.badges.includes('stage4'));
});

test('fusion : 3 rouges = Magma, Magma + Glace = Vapeur, recette inconnue sans perte', () => {
  const g = game(1);
  const reds = SPECIES.filter((s) => s.group === 'rouge').slice(0, 3);
  const blues = SPECIES.filter((s) => s.group === 'bleu').slice(0, 3);
  for (const s of [...reds, ...blues]) g.add({ id: s.id, effect: 'none', anomaly: '' });
  const r1 = g.fuse(reds.map((s) => ({ kind: 'pixel', id: s.id })));
  assert.ok(r1.ok); assert.equal(r1.recipe.key, 'magma'); assert.ok(r1.isNewRecipe);
  assert.equal(g.s.pixels[reds[0].id].n, 0, 'ingrédients consommés');
  assert.equal(g.fuse(blues.map((s) => ({ kind: 'pixel', id: s.id }))).recipe.key, 'glace');
  const v = g.fuse([{ kind: 'pixel', id: 'fusion-glace' }, { kind: 'pixel', id: 'fusion-magma' }]);
  assert.equal(v.recipe.key, 'vapeur');
  const neon = SPECIES.find((s) => s.group === 'vert');
  g.add({ id: neon.id, effect: 'none', anomaly: '' });
  const bad = g.fuse([{ kind: 'pixel', id: neon.id }, { kind: 'pixel', id: 'fusion-vapeur' }]);
  assert.ok(!bad.ok); assert.equal(g.s.pixels[neon.id].n, 1, 'rien n\'est perdu');
  assert.ok(!g.fuse([{ kind: 'pixel', id: neon.id }, { kind: 'pixel', id: neon.id }]).ok, 'pas assez d\'exemplaires');
});

test('Tesla : 2 électriques + une anomalie chromatique', () => {
  const g = game(1);
  const el = SPECIES.filter((s) => s.tag === 'electrique').slice(0, 2);
  for (const s of el) g.add({ id: s.id, effect: 'none', anomaly: '' });
  g.add({ id: el[0].id, effect: 'none', anomaly: 'chroma' });
  const r = g.fuse([{ kind: 'pixel', id: el[0].id }, { kind: 'anomaly', id: 'chroma' }, { kind: 'pixel', id: el[1].id }]);
  assert.ok(r.ok); assert.equal(r.recipe.key, 'tesla');
});

test('chaque recette est réalisable (aucune recette impossible)', () => {
  const tierIdx = (id) => RARITIES.findIndex((x) => x.id === id);
  for (const r of RECIPES) {
    const cands = r.needs.map((n) => {
      if (n.anomaly) return [{ kind: 'anomaly', id: n.anomaly }];
      if (n.fusion) return [{ kind: 'pixel', id: n.fusion }];
      return SPECIES.filter((s) => (n.group && s.group === n.group) || (n.tag && s.tag === n.tag) || (n.rarity && tierIdx(s.rarity) >= tierIdx(n.rarity))).map((s) => ({ kind: 'pixel', id: s.id }));
    });
    let ok = false;
    for (let k = 0; k < 60 && !ok; k++) ok = Game.match(cands.map((c, i) => c[(k * (i + 1)) % c.length]))?.id === r.id;
    assert.ok(ok, `${r.key} réalisable`);
  }
});

test('les 300 premiers pixels ne changent pas (sauvegardes existantes)', () => {
  const first = SPECIES.slice(0, 300);
  assert.ok(first.every((s) => !s.extra));
  assert.equal(SPECIES.find((s) => s.id === 'city-neon-magenta').rarity, 'common');
  const sig = first.map((s) => s.id + s.rarity).join('|');
  let h = 0; for (const c of sig) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  assert.equal(h, 121846515);
});

test('fusion : ingrédients compatibles et incompatibles', () => {
  const red = SPECIES.find((s) => s.group === 'rouge'), noir = SPECIES.find((s) => s.group === 'noir' && s.tag === 'ancien');
  assert.ok(Game.compatible([{ kind: 'pixel', id: red.id }]));
  assert.ok(Game.compatible([{ kind: 'pixel', id: red.id }, { kind: 'pixel', id: red.id }]));
  const blue = SPECIES.find((s) => s.group === 'bleu' && s.tag === 'froid');
  assert.ok(!Game.compatible([{ kind: 'pixel', id: red.id }, { kind: 'pixel', id: red.id }, { kind: 'pixel', id: blue.id }]) || Game.possible([{ kind: 'pixel', id: red.id }, { kind: 'pixel', id: red.id }, { kind: 'pixel', id: blue.id }]).length > 0);
  assert.ok(Game.possible([]).length === RECIPES.length);
  for (const r of RECIPES) assert.ok(Game.possible([]).includes(r));
  assert.ok(noir);
});

test('mondes : Frozen Core se débloque à 20 pixels de Digital City, paliers de reconstruction', () => {
  const g = game(1);
  const city = SPECIES.filter((s) => s.world === 'city');
  for (const s of city.slice(0, 19)) g.add({ id: s.id, effect: 'none', anomaly: '' });
  g.afterChange();
  assert.ok(!g.s.worlds.includes('frozen'));
  g.add({ id: city[19].id, effect: 'none', anomaly: '' }); g.afterChange();
  assert.ok(g.s.worlds.includes('frozen'));
  assert.ok(!g.s.milestones.city, 'pas encore 25 % (20 / 140)');
  for (const s of city.slice(20, 35)) g.add({ id: s.id, effect: 'none', anomaly: '' });
  g.afterChange();
  assert.ok(g.s.milestones.city.includes(25), '35 / 140 = 25 %');
  const c0 = g.s.credits;
  for (const s of city) g.add({ id: s.id, effect: 'none', anomaly: '' });
  g.afterChange();
  assert.deepEqual(g.s.milestones.city, [25, 50, 75, 100]);
  assert.ok(g.s.credits > c0 + 40000); assert.ok(g.luck() > 1.3);
  assert.ok(g.setWorld('frozen')); assert.ok(!g.setWorld('space'));
  for (let i = 0; i < 50; i++) { const sp = ALL[g.rollOne().id]; assert.ok(sp.world === 'frozen' || sp.daily); }
});

test('défis du jour : pixel du jour, chasse aux couleurs, défi de fusion', () => {
  const g = game(1);
  const d = g.s.daily;
  assert.equal(d.day, dayKey(weekday()));
  assert.equal(d.dailyId, DAILY_PIXELS[1].id, 'mardi');
  const target = SPECIES.find((s) => s.group === d.hunt.group);
  const c0 = g.s.credits;
  for (let i = 0; i < 5; i++) g.add({ id: target.id, effect: 'none', anomaly: '' });
  assert.ok(d.hunt.done); assert.equal(g.s.stats.hunts, 1); assert.ok(g.s.credits >= c0 + 400);
  const g2 = game(1, defaultSave(), () => new Date(2026, 11, 16, 12));
  assert.notEqual(g2.s.daily.day, d.day);
});

test('anomalies : collection séparée, valeur ×5, badge', () => {
  const g = game(1);
  const id = SPECIES[0].id;
  const r = g.add({ id, effect: 'none', anomaly: 'ghost' });
  assert.ok(r.newAnomaly); assert.equal(g.s.anomalies.ghost.n, 1); assert.equal(r.value, 5);
  g.afterChange(); assert.ok(g.s.badges.includes('anomaly'));
  assert.equal(ANOMALIES.length, 8);
});

test('atelier : achat, coût croissant, maximum', () => {
  const g = game(1); g.s.credits = 1e9;
  for (let i = 0; i < 30; i++) g.buy('luck');
  assert.equal(g.s.upgrades.luck, 20);
  assert.ok(!g.buy('luck'));
  assert.ok(g.buy('auto')); assert.ok(!g.buy('auto'));
});

test('sauvegarde : aller-retour et données abîmées', () => {
  const g = game(2); for (let i = 0; i < 50; i++) g.generate();
  const back = validateSave(JSON.parse(JSON.stringify(g.s)));
  assert.deepEqual(back.pixels, g.s.pixels); assert.equal(back.credits, g.s.credits);
  const bad = validateSave({ v: 1, credits: -5, pixels: { nope: { n: 3 } }, worlds: ['space'], world: 'inferno', showcase: [{ s: 'x' }] });
  assert.equal(bad.credits, 0); assert.deepEqual(bad.pixels, {}); assert.deepEqual(bad.worlds, ['city', 'space']); assert.equal(bad.world, 'city');
  assert.equal(validateSave(null).v, 1);
});

test('semaine ISO pour l\'événement communautaire', () => {
  assert.equal(weekKey(new Date(2026, 11, 15)), '2026-W51');
  assert.equal(weekKey(new Date(2027, 0, 1)), '2026-W53');
});

test('rolls bonus : 10e génération ×2, 100e ×10', () => {
  const g = game(1);
  let lucky = [], sup = [];
  for (let i = 1; i <= 100; i++) { const k = g.nextRollKind(); if (k === 'lucky') lucky.push(i); if (k === 'super') sup.push(i); const out = g.generate(); assert.equal(out.kind, k); assert.equal(g.bonus, 1, 'bonus remis à zéro'); }
  assert.deepEqual(lucky, [10, 20, 30, 40, 50, 60, 70, 80, 90]); assert.deepEqual(sup, [100]);
});

test('combo : monte si on génère vite, retombe sinon, crédits jusqu\'à ×2', () => {
  let t = new Date(2026, 11, 15, 12).getTime();
  const g = new Game(defaultSave(), { rng: rng(4), now: () => new Date(t) });
  for (let i = 0; i < 60; i++) { g.generate(); t += 1000; }
  assert.equal(g.s.combo, 50); assert.equal(comboMult(50), 2); assert.equal(g.s.stats.bestCombo, 50);
  t += 10000; g.generate(); assert.equal(g.s.combo, 0);
});

test('niveau d\'explorateur : XP, passage de niveau, récompense', () => {
  const g = game(1); const levels = [];
  g.on((type, d) => type === 'level' && levels.push(d.level));
  const c0 = g.s.credits;
  g.addXp(xpNeed(1) + xpNeed(2) + 3);
  assert.equal(g.s.level, 3); assert.equal(g.s.xp, 3); assert.deepEqual(levels, [2, 3]);
  assert.equal(g.s.credits - c0, 60 * 2 + 60 * 3);
  const out = g.generate(); assert.ok(out[0].xp >= 1);
  assert.equal(validateSave(JSON.parse(JSON.stringify(g.s))).level, 3);
});
