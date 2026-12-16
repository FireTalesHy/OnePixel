import { RARITIES, RARITY_BY_ID, MAX_TIER, REBIRTH_TIER } from '../data/rarities.js';
import { EFFECTS, ANOMALIES, ANOMALY_CHANCE, DAILY_CHANCE } from '../data/extras.js';
import { UPGRADE_BY_ID, upgradeCost, BADGES, HUNT_GROUPS, HUNT_GOAL, HUNT_REWARD, FUSION_CHALLENGE_REWARD, FUSE_COUNT, fuseNeed, PICKAXES, STRIKES, EVENTS, EVENT_CHANCE, REBIRTH, REBIRTH_PERKS } from '../data/meta.js';
import { genes, genesOf, parseId, tierOf, pixelId, randomSeed, hashStr, legendId } from './procgen.js';
import { LEGENDS, LEGEND_MIN_TIER, legendsOfTier, NUMBERS, NUMBER_RATE, NUMBER_FROM } from '../data/legends.js';

/** Niveau d'explorateur : XP demandée pour passer au niveau suivant, et récompense. */
export const xpNeed = (level) => Math.round(25 * Math.pow(1.22, level - 1));
export const levelReward = (level) => 60 * level;
/** Combo : générer sans traîner fait monter le combo (jusqu'à 50) et les crédits gagnés (jusqu'à ×2). */
export const COMBO_WINDOW = 3000, COMBO_MAX = 50;
export const comboMult = (c) => 1 + Math.min(COMBO_MAX, c) * 0.02;
export const DAILY_TIER = 3;
const LEGEND_IDS = new Set(LEGENDS.map(legendId)), NUMBER_IDS = new Set(NUMBERS.map(legendId));
const OLD_NUMBERS = NUMBERS.map((n) => [pixelId(14, n.seed, n.hue), legendId(n)]); // avant d'avoir leur propre rareté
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
export const dailyPixelId = (day) => pixelId(DAILY_TIER, hashStr(`daily:${day}`));

export function defaultSave() {
  return {
    v: 2, eco: 2, name: 'Explorateur', id: '', key: '',
    credits: 0, upgrades: {}, uid: 1,
    inv: [], found: Array(RARITIES.length).fill(0), legends: [], numbers: [], anomalies: {}, dailyFound: [], badges: [],
    showcase: Array(10).fill(null),
    stats: { gens: 0, best: -1, bestId: '', playtime: 0, hunts: 0, fusions: 0, recycled: 0, bestCombo: 0, events: 0, comets: 0, crits: 0, fusedTiers: [] },
    pick: 0, event: null, rebirths: 0, runBest: -1, runStart: 0, // runBest : meilleure rareté depuis la dernière renaissance
    level: 1, xp: 0, rolls: 0, combo: 0, lastRoll: 0,
    daily: { day: '', hunt: null, fusion: null },
    auto: false, history: [], community: { pending: 0, reached: '' },
    settings: { sound: true, reduced: false, spin: true, express: [0, 1, 2] },
  };
}

/** Vérifie et complète une sauvegarde (v2), ou reprend ce qui peut l'être d'une sauvegarde v1 (avant les pixels infinis). */
export function validateSave(raw) {
  const d = defaultSave();
  if (raw && Array.isArray(raw.numbers) && raw.numbers.length) { let j = JSON.stringify(raw); for (const [a, b] of OLD_NUMBERS) j = j.replaceAll(`"${a}"`, `"${b}"`); raw = JSON.parse(j); }
  if (!raw || typeof raw !== 'object' || (raw.v !== 1 && raw.v !== 2)) return d;
  const num = (v, def = 0) => (Number.isFinite(v) && v >= 0 ? v : def);
  const s = d;
  s.name = String(raw.name || d.name).slice(0, 20);
  s.id = String(raw.id || ''); s.key = String(raw.key || '');
  s.credits = num(raw.credits);
  for (const [k, v] of Object.entries(raw.upgrades || {})) if (UPGRADE_BY_ID[k]) s.upgrades[k] = Math.min(UPGRADE_BY_ID[k].max, Math.floor(num(v)));
  // nouvel équilibrage (pioche maximale : Quasar) : les fortunes d'avant n'ont plus de sens, on garde de quoi bien repartir
  if (raw.eco !== 2) s.credits = Math.min(s.credits, PICKAXES[PICKAXES.length - 1].cost);
  // améliorations retirées (Chance, Multi-génération) : remboursées
  const OLD = { luck: [60, 1.55, 20], multi: [800, 6, 4] };
  for (const [k, [base, growth, max]] of Object.entries(OLD)) for (let l = 0; l < Math.min(max, Math.floor(num(raw.upgrades?.[k]))); l++) s.credits += Math.round(base * Math.pow(growth, l));
  s.level = Math.max(1, Math.min(999, Math.floor(num(raw.level, 1)) || 1));
  s.xp = Math.floor(num(raw.xp));
  s.rolls = Math.floor(num(raw.rolls));
  s.pick = Math.min(PICKAXES.length - 1, Math.floor(num(raw.pick)));
  s.rebirths = Math.min(99999, Math.floor(num(raw.rebirths)));
  s.runStart = Math.floor(num(raw.runStart));
  s.event = raw.event && EVENTS.some((e) => e.id === raw.event.id) && Number.isFinite(raw.event.until) ? { id: raw.event.id, until: raw.event.until } : null;
  s.stats = { ...d.stats, ...(raw.stats || {}) };
  // raretés déjà fusionnées « 4 identiques » : ce sont elles que la Fusion express peut traiter
  if (!Array.isArray(raw.stats?.fusedTiers)) s.stats.fusedTiers = (Number(s.stats.fusions) > 0 ? [0, 1, 2] : []);
  s.stats.fusedTiers = [...new Set(s.stats.fusedTiers.filter((t) => Number.isInteger(t) && t >= 0 && t < REBIRTH_TIER))].sort((a, b) => a - b);
  for (const k of Object.keys(d.stats)) if (k !== 'bestId' && !Number.isFinite(s.stats[k])) s.stats[k] = d.stats[k];
  s.settings = { ...d.settings, ...(raw.settings || {}) };
  s.settings.animOff = Array.isArray(s.settings.animOff) ? [...new Set(s.settings.animOff.filter((t) => Number.isInteger(t) && t >= 3 && t <= MAX_TIER))] : [];
  // mode « Réduire les animations » : raretés que le joueur a choisi de voir quand même
  s.settings.animOn = Array.isArray(s.settings.animOn) ? [...new Set(s.settings.animOn.filter((t) => Number.isInteger(t) && t >= 3 && t <= MAX_TIER))] : [];
  if (typeof s.settings.calm !== 'boolean') delete s.settings.calm; // pas encore choisi : on suit le réglage du système
  if (!Array.isArray(s.settings.express)) s.settings.express = [0, 1, 2]; // raretés cochées dans la Fusion express
  s.settings.express = [...new Set(s.settings.express.filter((t) => Number.isInteger(t) && t >= 0 && t < REBIRTH_TIER))];
  s.community = { ...d.community, ...(raw.community || {}) };
  s.auto = !!raw.auto;
  s.badges = (raw.badges || []).filter((b) => BADGES.some((x) => x.id === b));
  if (raw.v === 1) { s.stats.bestId = ''; s.stats.best = -1; s.badges = s.badges.filter((b) => !['rare', 'epic', 'legendary', 'mythic', 'divine', 'transcendent', 'fusion'].includes(b)); return s; }
  if (!parseId(s.stats.bestId)) { s.stats.bestId = ''; s.stats.best = -1; }
  s.uid = Math.floor(num(raw.uid, 1)) || 1;
  s.inv = (Array.isArray(raw.inv) ? raw.inv : []).filter((x) => x && parseId(x.id)).map((x) => ({ u: Math.floor(num(x.u)), id: x.id, e: x.e || 'none', a: x.a || '', f: !!x.f, ...(x.k ? { k: 1 } : {}) })); // k : souvenir d'une vie passée
  s.found = Array.from({ length: RARITIES.length }, (_, i) => Math.floor(num(raw.found?.[i])));
  for (const a of ANOMALIES) if (raw.anomalies?.[a.id]) s.anomalies[a.id] = { total: Math.floor(num(raw.anomalies[a.id].total)), last: parseId(raw.anomalies[a.id].last) ? raw.anomalies[a.id].last : '' };
  s.runBest = Number.isInteger(raw.runBest) ? Math.max(-1, Math.min(REBIRTH_TIER, raw.runBest)) : s.stats.best; // avant les renaissances : toute la partie compte
  s.legends = (Array.isArray(raw.legends) ? raw.legends : []).filter((id) => LEGEND_IDS.has(id));
  s.numbers = [...new Set((Array.isArray(raw.numbers) ? raw.numbers : []).filter((id) => NUMBER_IDS.has(id)))];
  s.found[MAX_TIER] = Math.max(s.found[MAX_TIER], s.numbers.length);
  s.dailyFound = (raw.dailyFound || []).filter((x) => /^\d{4}-\d\d-\d\d$/.test(x)).slice(-60);
  s.showcase = Array.from({ length: 10 }, (_, i) => { const x = raw.showcase?.[i]; return x && parseId(x.s) ? { s: x.s, e: x.e || 'none', a: x.a || '' } : null; });
  s.history = (Array.isArray(raw.history) ? raw.history : []).filter((x) => x && parseId(x.id)).slice(0, 30);
  s.daily = raw.daily && typeof raw.daily === 'object' ? raw.daily : d.daily;
  return s;
}

/**
 * Le jeu : génération procédurale, collection, recyclage, fusion, défis, badges.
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
  capacity() { return 200 + 100 * this.lvl('storage'); }

  // ---------- chance : uniquement la pioche ----------
  pickaxe() { return PICKAXES[this.s.pick]; }
  nextPickaxe() { return PICKAXES[this.s.pick + 1] || null; }
  /** Événement en cours (ou null). */
  event() {
    const e = this.s.event;
    if (!e || e.until <= this.now().getTime()) return null;
    return { ...EVENTS.find((x) => x.id === e.id), until: e.until };
  }
  /** Tente de lancer un événement aléatoire (appelé toutes les 30 s de jeu). */
  tickEvent() {
    if (this.event() || this.rng() >= EVENT_CHANCE * this.perk('events') * (1 + 0.2 * this.lvl('radar'))) return null;
    const ev = this.pickWeighted(EVENTS);
    this.s.event = { id: ev.id, until: this.now().getTime() + ev.secs * 1000 };
    this.s.stats.events = (this.s.stats.events || 0) + 1;
    this.emit('event', { ...ev });
    return ev;
  }
  /** Une comète attrapée : des crédits (selon la prochaine pioche), ou un événement de chance. */
  comet() {
    const s = this.s, k = this.rng(); s.stats.comets = (s.stats.comets || 0) + 1;
    if (k < 0.35 && !this.event()) { const ev = EVENTS.find((e) => e.id === (k < 0.07 ? 'meteor' : 'gold')); s.event = { id: ev.id, until: this.now().getTime() + ev.secs * 1000 }; s.stats.events = (s.stats.events || 0) + 1; this.emit('event', { ...ev }); this.afterChange(); return { event: ev.id }; }
    const next = this.nextPickaxe(), credits = Math.max(60, Math.ceil((next ? this.pickCost(next) : PICKAXES[s.pick].cost) * 0.05)); s.credits += credits; this.afterChange(); return { credits };
  }
  /** Chance de base : pioche × événement. La frappe s'y ajoute à chaque tirage. */
  /** Avantage débloqué par les renaissances (1 si on ne l'a pas). */
  perk(k) { let v = 1; for (const p of REBIRTH_PERKS) if (p[k] && this.s.rebirths >= p.at) v = p[k]; return v; }
  /** Bonus permanents des renaissances. */
  rebirthLuck(n = this.s.rebirths) { return 1 + REBIRTH.luck * n * (n >= 100 ? 2 : 1); }
  rebirthCredits(n = this.s.rebirths) { return 1 + REBIRTH.credits * n * (n >= 100 ? 2 : 1); }
  /** Prix d'une pioche dans cette vie : chaque renaissance rend la suivante un peu plus exigeante. */
  pickCost(p) { return Math.round(p.cost * (1 + REBIRTH.price * this.s.rebirths)); }
  canRebirth() { return this.s.runBest >= REBIRTH_TIER; }
  /** Renaître : la pioche, les crédits et les pixels repartent de zéro. Les favoris deviennent des souvenirs (gardés, mais plus fusionnables). */
  rebirth() {
    if (!this.canRebirth()) return false;
    const s = this.s;
    s.rebirths++; s.runBest = -1; s.runStart = Math.floor(s.stats.playtime);
    const start = this.perk('pick'); s.pick = start > 1 ? start : 0;
    for (const k of Object.keys(s.upgrades)) if (UPGRADE_BY_ID[k]?.life) delete s.upgrades[k];
    s.credits = 0; s.event = null; s.combo = 0; s.history = [];
    s.inv = s.inv.filter((x) => x.f).map((x) => ({ ...x, k: 1 }));
    this.emit('rebirth', { n: s.rebirths });
    this.afterChange();
    return true;
  }
  luck() { return this.pickaxe().mult * this.rebirthLuck() * (1 + 0.02 * this.lvl('sharp')) * (this.event()?.mult || 1) * (this.strike || 1); }
  /** Achète la pioche suivante (dans l'ordre). */
  buyPick() {
    const nx = this.nextPickaxe();
    if (!nx || this.s.credits < this.pickCost(nx)) return false;
    this.s.credits -= this.pickCost(nx); this.s.pick++;
    this.emit('pick', { pick: this.s.pick, ...nx });
    this.afterChange();
    return true;
  }
  addXp(n) {
    const s = this.s;
    s.xp += n;
    let ups = 0;
    while (s.xp >= xpNeed(s.level)) { s.xp -= xpNeed(s.level); s.level++; ups++; s.credits += levelReward(s.level); this.emit('level', { level: s.level, reward: levelReward(s.level) }); }
    return ups;
  }
  rollTime() { return 1.5 * this.perk('speed') * Math.pow(0.92, this.lvl('speed')); } // au plus vite, environ 0,65 s entre deux tirages
  perRoll() { return 1 + this.lvl('mine'); }
  /** Crédits : renaissances × Fortune. */
  creditMult() { return this.rebirthCredits() * (1 + 0.15 * this.lvl('fortune')); }
  /** Un Nombre au hasard, de préférence un qu'on n'a pas encore. */
  anyNumber(k = this.rng()) { const l = NUMBERS.filter((n) => !this.s.numbers.includes(legendId(n))), p = l.length ? l : NUMBERS; return p[Math.floor(k * p.length) % p.length]; }
  /** Secret : après le premier Néant Absolu, même dans une vie passée, les Nombres manquants peuvent apparaître. */
  numbersAwake() { return this.s.found.slice(NUMBER_FROM, MAX_TIER).some((n) => n > 0) && this.s.numbers.length < NUMBERS.length; }
  oddsOf(rarityId) { const r = RARITY_BY_ID[rarityId]; return r.tier === 0 ? 2 : r.odds / this.luck(); }
  pickWeighted(list) {
    const total = list.reduce((a, x) => a + x.weight, 0);
    let r = this.rng() * total;
    for (const x of list) { r -= x.weight; if (r < 0) return x; }
    return list[0];
  }

  /** Un tirage : pixel du jour (rare), sinon rareté de la plus rare à la plus commune et une graine au hasard. */
  rollOne() {
    const L = this.luck();
    let id;
    if (this.rng() < DAILY_CHANCE) id = this.s.daily.dailyId; // la pioche ne change pas la chance du pixel du jour
    else {
      let tier = 0;
      for (let i = REBIRTH_TIER; i >= 1; i--) if (this.rng() < L / RARITIES[i].odds) { tier = i; break; }
      if (this.forceTier != null) { tier = this.forceTier; this.forceTier = null; } // pour les démos et les vidéos
      if (tier >= LEGEND_MIN_TIER) { const l = legendsOfTier(tier); id = legendId(tier === MAX_TIER ? this.anyNumber() : l[Math.floor(this.rng() * l.length)]); }
      else id = pixelId(tier, randomSeed(this.rng));
    }
    const effect = this.pickWeighted(EFFECTS).id;
    const anomaly = this.rng() < ANOMALY_CHANCE * this.perk('anomalies') * (1 + 0.25 * this.lvl('detector')) ? this.pickWeighted(ANOMALIES).id : '';
    return { id, effect, anomaly };
  }

  /** Ajoute un pixel à la collection (et recycle le plus faible s'il n'y a plus de place). */
  add(r, { fusion = false } = {}) {
    const s = this.s, px = genesOf(r.id), tier = px.tier;
    r.tier = tier; r.rarity = px.rarity; r.px = px;
    r.u = s.uid++;
    s.found[tier]++;
    r.isNew = tier >= 2 && s.found[tier] === 1; // première fois dans cette rareté
    if (px.legend && !s.legends.includes(r.id)) { s.legends.push(r.id); r.newLegend = true; r.isNew = true; }
    if (px.num && !s.numbers.includes(r.id)) { s.numbers.push(r.id); r.newNumber = true; r.isNew = true; }
    let value = RARITY_BY_ID[px.rarity].value;
    if (r.anomaly) {
      const a = s.anomalies[r.anomaly] || (s.anomalies[r.anomaly] = { total: 0, last: '' });
      r.newAnomaly = a.total === 0;
      a.total++; a.last = r.id;
      value *= 5;
    }
    value = Math.round(value * this.creditMult());
    if (!fusion) { s.credits += value; r.value = value; } else r.value = 0;
    const isDaily = r.id === s.daily.dailyId;
    if (isDaily && !s.dailyFound.includes(s.daily.day)) { s.dailyFound.push(s.daily.day); r.daily = true; }
    if (tier > s.runBest && !px.num) s.runBest = tier; // un Nombre ne compte pas comme une rareté : seul AU-DELÀ permet de renaître
    if (tier > s.stats.best && !px.num) { s.stats.best = tier; s.stats.bestId = r.id; }
    const h = s.daily.hunt;
    if (!fusion && h && !h.done && px.group === h.group) {
      h.n++;
      if (h.n >= HUNT_GOAL) { h.done = true; s.stats.hunts++; s.credits += HUNT_REWARD.credits; this.emit('hunt', { group: h.group }); }
    }
    s.inv.push({ u: r.u, id: r.id, e: r.effect || 'none', a: r.anomaly || '', f: !!px.num }); // un Nombre est tout de suite en favori : jamais fusionné ni recyclé par erreur
    if (s.inv.length > this.capacity()) r.autoRecycled = this.trimInventory();
    s.history.unshift({ id: r.id, e: r.effect, a: r.anomaly });
    s.history.length = Math.min(s.history.length, 30);
    return r;
  }
  /** Collection pleine : on recycle le pixel le moins rare (le plus ancien), jamais un favori. */
  trimInventory() {
    const s = this.s;
    let worst = -1;
    s.inv.forEach((x, i) => { if (x.f) return; if (worst < 0 || tierOf(x.id) < tierOf(s.inv[worst].id)) worst = i; });
    if (worst < 0) return 0;
    return this.recycle([s.inv[worst].u]).credits;
  }

  /** Une génération : 1 à 5 pixels selon la Multi-génération. */
  generate() {
    this.ensureDaily();
    const s = this.s, t = this.now().getTime();
    s.combo = t - s.lastRoll <= COMBO_WINDOW ? Math.min(COMBO_MAX, s.combo + 1) : 0;
    s.lastRoll = t;
    if (s.combo > s.stats.bestCombo) s.stats.bestCombo = s.combo;
    s.rolls++;
    const strike = this.forceStrike ? STRIKES.find((x) => x.mult === this.forceStrike) || STRIKES[0] : this.pickWeighted(STRIKES.map((x) => (x.mult >= 10 ? { ...x, weight: x.weight * this.perk('crits') * (1 + 0.4 * this.lvl('lynx')) } : x)));
    this.forceStrike = 0;
    this.strike = strike.mult;
    const total = this.luck();
    const out = [];
    for (let k = this.perRoll(); k > 0; k--) out.push(this.rollOne());
    if (this.numbersAwake() && this.forceTier == null && this.rng() < 1 / NUMBER_RATE) out[0] = { id: legendId(this.anyNumber()), effect: 'none', anomaly: '' };
    const room = this.capacity() - this.s.inv.length;
    if (this.lvl('smelter') && room < out.length) out.smelted = this.fuseAll(this.s.settings.express.filter((t) => this.expressUnlocked(t))).results;
    out.forEach((x, i) => { out[i] = this.add(x); });
    this.strike = 1;
    out.strike = strike; out.event = this.event(); out.pickMult = this.pickaxe().mult;
    if (strike.mult >= 10) s.stats.crits = (s.stats.crits || 0) + 1;
    const cm = comboMult(s.combo);
    let xp = 0;
    for (const r of out) {
      const extra = Math.round(r.value * (cm - 1));
      s.credits += extra; r.value += extra;
      r.xp = 1 + r.tier * 3 + (r.isNew ? 5 : 0) + (r.anomaly ? 10 : 0);
      xp += r.xp;
    }
    out.luck = total; out.combo = s.combo; out.levelUps = this.addXp(xp);
    s.stats.gens += out.length;
    s.community.pending += out.length;
    this.afterChange();
    return out;
  }

  // ---------- collection ----------
  item(u) { return this.s.inv.find((x) => x.u === u); }
  recycleValue(x) { return x.k ? 0 : Math.ceil(this.creditMult() * RARITY_BY_ID[RARITIES[tierOf(x.id)].id].value * (x.a ? 5 : 1) * 0.5 * (1 + 0.2 * this.lvl('magnet'))); }
  /** Recycle des pixels (par leur numéro) contre des crédits. Les favoris sont protégés. */
  recycle(uids) {
    const set = new Set(uids), s = this.s;
    let count = 0, credits = 0;
    s.inv = s.inv.filter((x) => {
      if (!set.has(x.u) || x.f) return true;
      count++; credits += this.recycleValue(x);
      return false;
    });
    s.credits += credits; s.stats.recycled += count;
    return { count, credits };
  }
  /** Recycle tous les pixels non favoris jusqu'à une rareté donnée (incluse). */
  recycleUpTo(maxTier) {
    return this.recycle(this.s.inv.filter((x) => !x.f && !x.a && tierOf(x.id) <= maxTier).map((x) => x.u));
  }
  toggleFav(u) { const x = this.item(u); if (x) x.f = !x.f; return x?.f; }

  // ---------- fusion ----------
  /** Combien de pixels pour fusionner cette sélection : 4, ou moins si tous sont d'une même très haute rareté. */
  static need(tiers) { return tiers.length && tiers.every((t) => t === tiers[0]) ? fuseNeed(tiers[0]) : FUSE_COUNT; }
  /** Rareté du résultat : la même partout → la suivante ; sinon la meilleure. */
  static fuseTier(tiers) { return tiers.every((t) => t === tiers[0]) ? Math.min(Math.max(REBIRTH_TIER, tiers[0]), tiers[0] + 1) : Math.max(...tiers); }
  /** 4 pixels (hors favoris) : toujours un résultat. */
  canFuse(uids) {
    if (uids.length < 2 || new Set(uids).size !== uids.length) return false;
    const its = uids.map((u) => this.item(u)); if (!its.every(Boolean) || uids.length !== Game.need(its.map((x) => tierOf(x.id)))) return false;
    if (its.every((x) => tierOf(x.id) >= REBIRTH_TIER)) return false; // rien au-dessus d'AU-DELÀ
    return uids.every((u) => { const x = this.item(u); return x && !x.f && !x.k; });
  }
  fuse(uids) {
    if (!this.canFuse(uids)) return { ok: false };
    const items = uids.map((u) => this.item(u)), pxs = items.map((x) => genesOf(x.id));
    const sx = pxs.reduce((a, p) => a + Math.cos((p.hue * Math.PI) / 180), 0), sy = pxs.reduce((a, p) => a + Math.sin((p.hue * Math.PI) / 180), 0);
    const hue = Math.round(((Math.atan2(sy, sx) * 180) / Math.PI + 360) % 360);
    const seed = hashStr(pxs.map((p) => p.seed).sort().join(':') + ':' + this.s.uid);
    const effect = items.map((x) => x.e).sort((a, b) => EFFECTS.findIndex((e) => e.id === b) - EFFECTS.findIndex((e) => e.id === a))[0];
    const anomaly = items.find((x) => x.a && this.rng() < 0.5)?.a || '';
    const tier = Game.fuseTier(pxs.map((p) => p.tier)), upgrade = tier > Math.max(...pxs.map((p) => p.tier));
    const set = new Set(uids);
    this.s.inv = this.s.inv.filter((x) => !set.has(x.u));
    const kin = legendsOfTier(tier);
    const id = tier >= LEGEND_MIN_TIER ? legendId(kin[seed % kin.length]) : pixelId(tier, seed, hue);
    const r = this.add({ id, effect, anomaly }, { fusion: true });
    r.upgrade = upgrade;
    this.s.stats.fusions++;
    const t0 = pxs[0].tier;
    if (pxs.every((p) => p.tier === t0) && !this.s.stats.fusedTiers.includes(t0)) { // 1re fusion de ce niveau : débloquée en express
      this.s.stats.fusedTiers = [...this.s.stats.fusedTiers, t0].sort((a, b) => a - b);
    }
    const f = this.s.daily.fusion;
    if (f && !f.done) { f.done = true; this.s.credits += FUSION_CHALLENGE_REWARD.credits; this.emit('fusionChallenge', {}); }
    this.addXp(5 + r.tier * 4);
    this.afterChange();
    return { ok: true, result: r, parents: items };
  }
  /**
   * Fusion express : fusionne par groupes de 4 tous les pixels des raretés choisies (hors favoris et anomalies),
   * des plus anciens aux plus récents. En cascade, les pixels créés sont refusionnés s'ils restent dans ces raretés.
   */
  /** Une rareté entre dans la Fusion express dès qu'on l'a trouvée une fois (la plus haute n'a rien au-dessus d'elle). */
  expressUnlocked(t) { return t < REBIRTH_TIER && (this.s.found[t] > 0 || this.s.stats.fusedTiers.includes(t)); }
  /** Pixels que la Fusion express peut prendre, par rareté (ni favoris, ni anomalies). */
  expressStock() {
    const n = Array(RARITIES.length).fill(0);
    for (const x of this.s.inv) if (!x.f && !x.a && !x.k) n[tierOf(x.id)]++;
    return n;
  }
  /** Nombre de fusions que fuseAll(tiers) fera, cascade comprise. */
  expressCount(tiers) {
    const n = this.expressStock(), on = new Set(tiers);
    let total = 0;
    for (let t = 0; t < REBIRTH_TIER; t++) if (on.has(t)) { const k = Math.floor(n[t] / fuseNeed(t)); total += k; n[t + 1] += k; }
    return total;
  }
  fuseAll(tiers = [0, 1, 2], { cascade = true } = {}) {
    const allowed = new Set(tiers), results = [];
    let again = true;
    while (again) {
      again = false;
      for (const t of [...allowed].sort((a, b) => a - b)) {
        const list = () => this.s.inv.filter((x) => !x.f && !x.a && !x.k && tierOf(x.id) === t).sort((a, b) => a.u - b.u);
        let pool = list(), at = 0;
        while (pool.length - at >= fuseNeed(t)) {
          const r = this.fuse(pool.slice(at, at + fuseNeed(t)).map((x) => x.u));
          if (!r.ok) break;
          at += fuseNeed(t);
          results.push(r.result);
          if (cascade && allowed.has(r.result.tier)) again = true;
          if (r.result.autoRecycled) { pool = list(); at = 0; } // un pixel a été recyclé : la liste a changé
        }
      }
      if (!cascade) break;
    }
    const byTier = Array(RARITIES.length).fill(0);
    for (const r of results) byTier[r.tier]++;
    const best = results.reduce((a, b) => (!a || b.tier > a.tier ? b : a), null);
    return { count: results.length, results, byTier, best };
  }
  /** Fusions proposées : pour chaque rareté où l'on a 4 pixels hors favoris, les 4 plus anciens (rareté la plus haute d'abord). */
  suggestions() {
    const by = new Map();
    for (const x of this.s.inv) { if (x.f || x.k) continue; const t = tierOf(x.id); if (!by.has(t)) by.set(t, []); by.get(t).push(x); }
    return [...by.entries()].filter(([t, l]) => t < REBIRTH_TIER && l.length >= fuseNeed(t)).sort((a, b) => b[0] - a[0])
      .map(([t, l]) => ({ tier: t, to: Game.fuseTier([t, t, t, t]), count: Math.floor(l.length / fuseNeed(t)), uids: l.sort((a, b) => a.u - b.u).slice(0, fuseNeed(t)).map((x) => x.u) }));
  }
  /** Y a-t-il au moins une fusion possible ? (version rapide de suggestions, pour la pastille de l'onglet) */
  hasSuggestion() { return this.byTier().some((n, t) => t < REBIRTH_TIER && n >= fuseNeed(t)); }
  /** Nombre de pixels disponibles (hors favoris) par rareté. */
  byTier() {
    const n = Array(RARITIES.length).fill(0);
    for (const x of this.s.inv) if (!x.f && !x.k) n[tierOf(x.id)]++;
    return n;
  }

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
    if (this.s.daily.day === day && this.s.daily.dailyId) return this.s.daily;
    const h = hashStr(day);
    this.s.daily = { day, dailyId: dailyPixelId(day), hunt: { group: HUNT_GROUPS[h % HUNT_GROUPS.length].id, n: 0, done: false }, fusion: { done: false } };
    return this.s.daily;
  }

  counts() {
    return { anomalyTypes: Object.values(this.s.anomalies).filter((a) => a.total).length, daily: this.s.dailyFound.length, inv: this.s.inv.length, legends: this.s.legends.length };
  }
  afterChange() {
    const s = this.s, view = { ...s, counts: this.counts() };
    for (const b of BADGES) if (!s.badges.includes(b.id) && b.test(view)) { s.badges.push(b.id); this.emit('badge', { id: b.id }); }
  }

  /** Résumé public (profil et classements). collection = pixels Rare ou mieux trouvés, evolved = fusions, recipes = anomalies trouvées. */
  summary() {
    const s = this.s;
    return {
      name: s.name, gens: s.stats.gens, best: s.stats.best, bestId: s.stats.bestId,
      collection: s.found.slice(2).reduce((a, b) => a + b, 0), unique: s.inv.length, evolved: s.stats.fusions,
      recipes: Object.values(s.anomalies).reduce((a, x) => a + x.total, 0), anomalies: this.counts().anomalyTypes,
      worlds: Math.min(5, s.level), level: s.level, rebirths: s.rebirths, badges: s.badges.length, playtime: Math.floor(s.stats.playtime),
      showcase: s.showcase.map((x) => x && { s: x.s, e: x.e || 'none', a: x.a || '', st: 1 }),
    };
  }
}
export { NUMBERS, genes, genesOf, parseId, pixelId, legendId, LEGENDS };
