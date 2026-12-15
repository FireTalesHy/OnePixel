import { RARITIES, RARITY_BY_ID, tierOf } from '../data/rarities.js';
import { WORLDS, WORLD_BY_ID } from '../data/worlds.js';
import { SPECIES, SPECIES_BY_ID, speciesOf } from '../data/species.js';
import { EFFECTS, ANOMALIES, ANOMALY_CHANCE, DAILY_PIXELS, DAILY_CHANCE, RECIPES, STAGES } from '../data/extras.js';
import { UPGRADE_BY_ID, upgradeCost, BADGES, HUNT_GROUPS, HUNT_GOAL, HUNT_REWARD, FUSION_CHALLENGE_REWARD } from '../data/meta.js';

export const WORLD_SIZE = Object.fromEntries(WORLDS.map((w) => [w.id, SPECIES.filter((s) => s.world === w.id).length]));
export const ALL = Object.fromEntries([...SPECIES, ...DAILY_PIXELS, ...RECIPES].map((s) => [s.id, s]));
export const WORLD_MILESTONES = [
  { pct: 25, credits: 500, luck: 0.05 }, { pct: 50, credits: 2500, luck: 0.05 },
  { pct: 75, credits: 10000, luck: 0.1 }, { pct: 100, credits: 40000, luck: 0.2 },
];

/** Niveau d'explorateur : XP demandée pour passer au niveau suivant, et récompense. */
export const xpNeed = (level) => Math.round(25 * Math.pow(1.22, level - 1));
export const levelReward = (level) => 60 * level;
/** Rolls bonus : chaque 10e génération est un Roll chanceux (×2), chaque 100e un Super roll (×10). */
export const LUCKY_EVERY = 10, SUPER_EVERY = 100, LUCKY_MULT = 2, SUPER_MULT = 10;
/** Combo : générer sans traîner fait monter le combo (jusqu'à 50) et les crédits gagnés (jusqu'à ×2). */
export const COMBO_WINDOW = 3000, COMBO_MAX = 50;
export const comboMult = (c) => 1 + Math.min(COMBO_MAX, c) * 0.02;
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Semaine ISO (pour l'événement communautaire). */
export function weekKey(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return `${t.getUTCFullYear()}-W${String(Math.ceil(((t - y0) / 86400000 + 1) / 7)).padStart(2, '0')}`;
}
export const isWeekend = (d = new Date()) => d.getDay() === 0 || d.getDay() === 6;
const hash = (str) => [...str].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

export function defaultSave() {
  return {
    v: 1, name: 'Explorateur', id: '', key: '',
    credits: 0, frags: Object.fromEntries(WORLDS.map((w) => [w.id, 0])),
    upgrades: {}, world: 'city', worlds: ['city'], milestones: {},
    pixels: {}, anomalies: {}, recipes: [], dailyFound: [], badges: [],
    showcase: Array(10).fill(null),
    stats: { gens: 0, best: -1, bestId: '', bestAnomaly: '', playtime: 0, hunts: 0, fusions: 0, recycled: 0, evolutions: 0, bestCombo: 0 },
    level: 1, xp: 0, rolls: 0, combo: 0, lastRoll: 0,
    daily: { day: '', hunt: null, fusion: null },
    auto: false, history: [], community: { pending: 0, reached: '' },
    settings: { sound: true, reduced: false, skipCommon: false, spin: true },
  };
}

/** Vérifie et complète une sauvegarde lue du stockage local (jamais de plantage sur des données abîmées). */
export function validateSave(raw) {
  const d = defaultSave();
  if (!raw || typeof raw !== 'object' || raw.v !== 1) return d;
  const num = (v, def = 0) => (Number.isFinite(v) && v >= 0 ? v : def);
  const s = { ...d, ...raw };
  s.name = String(raw.name || d.name).slice(0, 20);
  s.credits = num(raw.credits);
  s.frags = { ...d.frags };
  for (const w of WORLDS) s.frags[w.id] = num(raw.frags?.[w.id]);
  s.worlds = Array.isArray(raw.worlds) ? raw.worlds.filter((w) => WORLD_BY_ID[w]) : ['city'];
  if (!s.worlds.includes('city')) s.worlds.unshift('city');
  if (!s.worlds.includes(s.world)) s.world = 'city';
  s.pixels = {};
  for (const [id, p] of Object.entries(raw.pixels || {})) {
    if (!ALL[id] || !p) continue;
    s.pixels[id] = { n: Math.floor(num(p.n)), total: Math.floor(num(p.total, p.n || 0)), stage: Math.min(4, Math.max(1, Math.floor(num(p.stage, 1)))), effects: typeof p.effects === 'object' && p.effects ? p.effects : {} };
  }
  s.anomalies = {};
  for (const a of ANOMALIES) if (raw.anomalies?.[a.id]) s.anomalies[a.id] = { n: Math.floor(num(raw.anomalies[a.id].n)), total: Math.floor(num(raw.anomalies[a.id].total)), last: String(raw.anomalies[a.id].last || '') };
  s.recipes = (raw.recipes || []).filter((r) => ALL[r]);
  s.dailyFound = (raw.dailyFound || []).filter((r) => ALL[r]);
  s.badges = (raw.badges || []).filter((b) => BADGES.some((x) => x.id === b));
  s.showcase = Array.from({ length: 10 }, (_, i) => { const x = raw.showcase?.[i]; return x && ALL[x.s] ? x : null; });
  s.stats = { ...d.stats, ...(raw.stats || {}) };
  s.upgrades = {};
  for (const [k, v] of Object.entries(raw.upgrades || {})) if (UPGRADE_BY_ID[k]) s.upgrades[k] = Math.min(UPGRADE_BY_ID[k].max, Math.floor(num(v)));
  s.history = Array.isArray(raw.history) ? raw.history.slice(0, 30) : [];
  s.settings = { ...d.settings, ...(raw.settings || {}) };
  s.community = { ...d.community, ...(raw.community || {}) };
  s.level = Math.max(1, Math.min(999, Math.floor(num(raw.level, 1)) || 1));
  s.xp = Math.floor(num(raw.xp));
  s.rolls = Math.floor(num(raw.rolls));
  s.combo = 0; s.lastRoll = 0;
  s.milestones = typeof raw.milestones === 'object' && raw.milestones ? raw.milestones : {};
  return s;
}

/**
 * Le jeu : génération, collection, recyclage, évolution, fusion, mondes, défis et badges.
 * Ne touche ni au DOM ni au stockage : la sauvegarde est un objet simple, rng et date sont injectables.
 */
export class Game {
  constructor(save = defaultSave(), { rng = Math.random, now = () => new Date() } = {}) {
    this.s = save; this.rng = rng; this.now = now;
    this.listeners = [];
    this.ensureDaily();
  }

  on(fn) { this.listeners.push(fn); }
  emit(type, data = {}) { for (const fn of this.listeners) fn(type, data); }
  lvl(id) { return this.s.upgrades[id] || 0; }

  // ---------- chance ----------
  luck() {
    const worldLuck = Object.values(this.s.milestones).flat().reduce((a, pct) => a + (WORLD_MILESTONES.find((m) => m.pct === pct)?.luck || 0), 0);
    let l = (1 + 0.1 * this.lvl('luck')) * (1 + worldLuck);
    if (isWeekend(this.now())) l *= 2; // Lucky Weekend
    if (this.s.community.reached === weekKey(this.now())) l *= 1.25; // objectif communautaire atteint
    return l * (this.bonus || 1);
  }
  /** Type du prochain roll : '' | 'lucky' | 'super'. */
  nextRollKind() {
    const n = this.s.rolls + 1;
    return n % SUPER_EVERY === 0 ? 'super' : n % LUCKY_EVERY === 0 ? 'lucky' : '';
  }
  addXp(n) {
    const s = this.s;
    s.xp += n;
    let ups = 0;
    while (s.xp >= xpNeed(s.level)) { s.xp -= xpNeed(s.level); s.level++; ups++; s.credits += levelReward(s.level); this.emit('level', { level: s.level, reward: levelReward(s.level) }); }
    return ups;
  }
  rollTime() { return 1.2 * Math.pow(0.88, this.lvl('speed')); }
  perRoll() { return 1 + this.lvl('multi'); }
  /** Probabilité affichée d'une rareté (1 chance sur N) avec la chance actuelle. */
  oddsOf(rarityId) { const r = RARITY_BY_ID[rarityId]; return r.tier === 0 ? 2 : r.odds / this.luck(); }

  pickWeighted(list) {
    const total = list.reduce((a, x) => a + x.weight, 0);
    let r = this.rng() * total;
    for (const x of list) { r -= x.weight; if (r < 0) return x; }
    return list[0];
  }

  /** Un tirage : pixel du jour, rareté (de la plus rare à la plus commune), pixel du monde actif, effet, anomalie. */
  rollOne() {
    const L = this.luck();
    let sp = null;
    if (this.rng() < DAILY_CHANCE * L) sp = ALL[this.s.daily.dailyId];
    if (!sp) {
      let tier = 0;
      for (let i = RARITIES.length - 1; i >= 1; i--) if (this.rng() < L / RARITIES[i].odds) { tier = i; break; }
      const pool = speciesOf(this.s.world, RARITIES[tier].id);
      sp = pool[Math.floor(this.rng() * pool.length)];
    }
    const effect = this.pickWeighted(EFFECTS).id;
    const anomaly = this.rng() < ANOMALY_CHANCE * (1 + 0.25 * this.lvl('detector')) ? this.pickWeighted(ANOMALIES).id : '';
    return { id: sp.id, effect, anomaly };
  }

  /** Ajoute un pixel trouvé à la collection et applique ses conséquences. */
  add(r) {
    const s = this.s, sp = ALL[r.id], tier = tierOf(sp.rarity);
    const p = s.pixels[r.id] || (s.pixels[r.id] = { n: 0, total: 0, stage: 1, effects: {} });
    r.isNew = p.total === 0;
    r.newEffect = r.effect !== 'none' && !p.effects[r.effect];
    p.n++; p.total++;
    p.effects[r.effect] = (p.effects[r.effect] || 0) + 1;
    r.rarity = sp.rarity; r.tier = tier;
    let value = RARITY_BY_ID[sp.rarity].value;
    if (r.anomaly) {
      const a = s.anomalies[r.anomaly] || (s.anomalies[r.anomaly] = { n: 0, total: 0, last: '' });
      r.newAnomaly = a.total === 0;
      a.n++; a.total++; a.last = r.id;
      value *= 5;
      if (!s.stats.bestAnomaly) s.stats.bestAnomaly = r.anomaly;
    }
    s.credits += value; r.value = value;
    if (sp.daily && !s.dailyFound.includes(sp.id)) s.dailyFound.push(sp.id);
    if (tier > s.stats.best || (tier === s.stats.best && !s.stats.bestId)) { s.stats.best = tier; s.stats.bestId = r.id; }
    // chasse aux couleurs
    const h = s.daily.hunt;
    if (h && !h.done && sp.group === h.group) {
      h.n++;
      if (h.n >= HUNT_GOAL) { h.done = true; s.stats.hunts++; s.credits += HUNT_REWARD.credits; s.frags[s.world] += HUNT_REWARD.frags; this.emit('hunt', { group: h.group }); }
    }
    s.history.unshift({ id: r.id, e: r.effect, a: r.anomaly });
    s.history.length = Math.min(s.history.length, 30);
    return r;
  }

  /** Une génération : 1 à 5 pixels selon la Multi-génération. */
  generate() {
    this.ensureDaily();
    const s = this.s, t = this.now().getTime();
    // combo
    s.combo = t - s.lastRoll <= COMBO_WINDOW ? Math.min(COMBO_MAX, s.combo + 1) : 0;
    s.lastRoll = t;
    if (s.combo > s.stats.bestCombo) s.stats.bestCombo = s.combo;
    // roll bonus
    const kind = this.nextRollKind();
    s.rolls++;
    this.bonus = kind === 'super' ? SUPER_MULT : kind === 'lucky' ? LUCKY_MULT : 1;
    const out = [];
    for (let i = 0; i < this.perRoll(); i++) out.push(this.add(this.rollOne()));
    this.bonus = 1;
    // crédits du combo et expérience
    const cm = comboMult(s.combo);
    let xp = 0;
    for (const r of out) {
      const extra = Math.round(r.value * (cm - 1));
      s.credits += extra; r.value += extra;
      r.xp = 1 + r.tier * 3 + (r.isNew ? 5 : 0) + (r.anomaly ? 10 : 0);
      xp += r.xp;
    }
    out.kind = kind; out.combo = s.combo; out.levelUps = this.addXp(xp);
    this.s.stats.gens += out.length;
    this.s.community.pending += out.length;
    this.afterChange();
    return out;
  }

  // ---------- recyclage, évolution ----------
  /** Recycle les exemplaires en trop (on en garde `keep`) contre des crédits et des fragments du monde. */
  recycle(id, keep = 1) {
    const p = this.s.pixels[id], sp = ALL[id];
    if (!p || p.n <= keep) return { count: 0, credits: 0, frags: 0 };
    const count = p.n - keep, R = RARITY_BY_ID[sp.rarity];
    const credits = Math.ceil(R.value * 0.5) * count;
    const frags = Math.round(R.frag * count * (1 + 0.2 * this.lvl('magnet')));
    const world = WORLD_BY_ID[sp.world] ? sp.world : this.s.world;
    p.n = keep;
    this.s.credits += credits; this.s.frags[world] += frags; this.s.stats.recycled += count;
    return { count, credits, frags, world };
  }

  /** Recycle tous les doublons, en gardant `keep` exemplaires de chaque pixel (et ceux en vitrine). */
  recycleAll(keep = 1, maxTier = 3) {
    const tot = { count: 0, credits: 0, frags: 0 };
    for (const id of Object.keys(this.s.pixels)) {
      const sp = ALL[id];
      if (sp.fusion || tierOf(sp.rarity) > maxTier) continue;
      const r = this.recycle(id, keep);
      tot.count += r.count; tot.credits += r.credits; tot.frags += r.frags;
    }
    this.afterChange();
    return tot;
  }

  evolveCost(id) {
    const p = this.s.pixels[id], sp = ALL[id];
    if (!p || !WORLD_BY_ID[sp.world] || p.stage >= 4) return null;
    return STAGES[p.stage];
  }
  /** Peut évoluer : assez d'exemplaires (on en garde un), de fragments, et d'effets différents pour le stade 4. */
  canEvolve(id) {
    const c = this.evolveCost(id), p = this.s.pixels[id];
    if (!c) return false;
    const effects = Object.keys(p.effects).filter((e) => e !== 'none').length;
    return p.n > c.copies && this.s.frags[ALL[id].world] >= c.frags && (!c.effects || effects >= c.effects);
  }
  evolve(id) {
    if (!this.canEvolve(id)) return false;
    const c = this.evolveCost(id), p = this.s.pixels[id];
    p.n -= c.copies; this.s.frags[ALL[id].world] -= c.frags; p.stage = c.stage;
    this.s.stats.evolutions++;
    this.emit('evolve', { id, stage: p.stage });
    this.afterChange();
    return true;
  }

  // ---------- fusion ----------
  /** Un ingrédient : { kind: 'pixel', id } ou { kind: 'anomaly', id }. */
  static fits(need, ing) {
    if (need.anomaly) return ing.kind === 'anomaly' && ing.id === need.anomaly;
    if (ing.kind !== 'pixel') return false;
    const sp = ALL[ing.id];
    if (need.fusion) return ing.id === need.fusion;
    if (need.species) return ing.id === need.species;
    if (need.group) return sp.group === need.group;
    if (need.tag) return sp.tag === need.tag;
    if (need.rarity) return tierOf(sp.rarity) >= tierOf(need.rarity);
    return false;
  }
  /** Recette correspondant exactement aux ingrédients (dans n'importe quel ordre). */
  static match(ings) {
    const assign = (needs, left) => {
      if (!needs.length) return left.length === 0;
      const [n, ...rest] = needs;
      return left.some((ing, i) => Game.fits(n, ing) && assign(rest, left.filter((_, k) => k !== i)));
    };
    // si plusieurs recettes conviennent, la plus rare l'emporte
    return RECIPES.filter((r) => r.needs.length === ings.length && assign(r.needs, ings)).sort((a, b) => tierOf(b.rarity) - tierOf(a.rarity))[0] || null;
  }
  /** Ces ingrédients peuvent-ils encore mener à une recette (en en ajoutant d'autres) ? */
  static compatible(ings) {
    const assign = (needs, left) => {
      if (!left.length) return true;
      const [ing, ...rest] = left;
      return needs.some((n, i) => Game.fits(n, ing) && assign(needs.filter((_, k) => k !== i), rest));
    };
    return RECIPES.some((r) => r.needs.length >= ings.length && assign(r.needs, ings));
  }
  /** Nombre de recettes encore possibles avec ces ingrédients. */
  static possible(ings) {
    const assign = (needs, left) => !left.length || needs.some((n, i) => Game.fits(n, left[0]) && assign(needs.filter((_, k) => k !== i), left.slice(1)));
    return RECIPES.filter((r) => r.needs.length >= ings.length && assign(r.needs, ings));
  }
  /** Peut-on utiliser ces ingrédients (assez d'exemplaires) ? */
  hasIngredients(ings) {
    const need = {};
    for (const x of ings) { const k = `${x.kind}:${x.id}`; need[k] = (need[k] || 0) + 1; }
    return Object.entries(need).every(([k, n]) => {
      const [kind, id] = k.split(':');
      return kind === 'pixel' ? (this.s.pixels[id]?.n || 0) >= n : (this.s.anomalies[id]?.n || 0) >= n;
    });
  }
  fuse(ings) {
    if (!ings.length || !this.hasIngredients(ings)) return { ok: false, reason: 'missing' };
    const r = Game.match(ings);
    if (!r) return { ok: false, reason: 'nomatch' };
    for (const x of ings) { if (x.kind === 'pixel') this.s.pixels[x.id].n--; else this.s.anomalies[x.id].n--; }
    const isNewRecipe = !this.s.recipes.includes(r.id);
    if (isNewRecipe) this.s.recipes.push(r.id);
    const res = this.add({ id: r.id, effect: 'aura', anomaly: '' });
    this.s.stats.fusions++;
    const f = this.s.daily.fusion;
    if (f && !f.done && f.recipe === r.id) { f.done = true; this.s.credits += FUSION_CHALLENGE_REWARD.credits; this.emit('fusionChallenge', { recipe: r.id }); }
    this.afterChange();
    return { ok: true, recipe: r, isNewRecipe, result: res };
  }

  // ---------- mondes ----------
  uniqueIn(world) { return SPECIES.filter((s) => s.world === world && this.s.pixels[s.id]?.total).length; }
  worldPct(world) { return Math.floor((this.uniqueIn(world) / WORLD_SIZE[world]) * 100); }
  canUnlock(w) {
    if (!w.unlock) return true;
    return this.uniqueIn(w.unlock.world) >= w.unlock.count && (!w.unlock.recipes || this.s.recipes.length >= w.unlock.recipes);
  }
  setWorld(id) { if (this.s.worlds.includes(id)) { this.s.world = id; return true; } return false; }

  // ---------- atelier ----------
  buy(id) {
    const u = UPGRADE_BY_ID[id], l = this.lvl(id);
    if (!u || l >= u.max) return false;
    const c = upgradeCost(u, l);
    if (this.s.credits < c) return false;
    this.s.credits -= c; this.s.upgrades[id] = l + 1;
    this.afterChange();
    return true;
  }

  // ---------- défis du jour ----------
  ensureDaily() {
    const d = this.now(), day = dayKey(d);
    if (this.s.daily.day === day) return this.s.daily;
    const h = hash(day);
    const simple = RECIPES.filter((r) => r.needs.every((n) => n.group || n.tag));
    this.s.daily = {
      day,
      dailyId: DAILY_PIXELS[(d.getDay() + 6) % 7].id,
      hunt: { group: HUNT_GROUPS[h % HUNT_GROUPS.length].id, n: 0, done: false },
      fusion: { recipe: simple[(h >>> 3) % simple.length].id, done: false },
    };
    return this.s.daily;
  }

  // ---------- compteurs, badges, mondes ----------
  counts() {
    const s = this.s;
    const unique = SPECIES.filter((x) => s.pixels[x.id]?.total).length;
    return {
      unique,
      total: Object.keys(s.pixels).filter((id) => s.pixels[id].total).length,
      anomalyTypes: Object.values(s.anomalies).filter((a) => a.total).length,
      recipes: s.recipes.length,
      evolved: Object.values(s.pixels).reduce((a, p) => a + (p.stage - 1), 0),
      stage4: Object.values(s.pixels).filter((p) => p.stage >= 4).length,
      fullWorlds: WORLDS.filter((w) => this.uniqueIn(w.id) >= WORLD_SIZE[w.id]).length,
      daily: s.dailyFound.length,
    };
  }

  afterChange() {
    const s = this.s;
    for (const w of WORLDS) {
      if (!s.worlds.includes(w.id) && this.canUnlock(w)) { s.worlds.push(w.id); this.emit('world', { id: w.id }); }
      const pct = this.worldPct(w.id), got = s.milestones[w.id] || [];
      for (const m of WORLD_MILESTONES) {
        if (pct >= m.pct && !got.includes(m.pct)) { got.push(m.pct); s.credits += m.credits; this.emit('milestone', { world: w.id, ...m }); }
      }
      if (got.length) s.milestones[w.id] = got;
    }
    const view = { ...s, counts: this.counts() };
    for (const b of BADGES) if (!s.badges.includes(b.id) && b.test(view)) { s.badges.push(b.id); this.emit('badge', { id: b.id }); }
  }

  /** Résumé public (profil et classements). */
  summary() {
    const s = this.s, c = this.counts();
    return {
      name: s.name, gens: s.stats.gens, best: s.stats.best, bestId: s.stats.bestId,
      collection: c.total, unique: c.unique, evolved: c.evolved, recipes: c.recipes, anomalies: c.anomalyTypes,
      worlds: s.worlds.length, badges: s.badges.length, playtime: Math.floor(s.stats.playtime),
      showcase: s.showcase.map((x) => x && { s: x.s, e: x.e || 'none', a: x.a || '', st: s.pixels[x.s]?.stage || 1 }),
    };
  }
}
