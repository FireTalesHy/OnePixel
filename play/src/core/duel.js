// Règles des duels : mêmes chances pour tout le monde, 10 tirages, deux jokers. Le serveur a la même table
// (api/_lib/duel.js, dépôt WBwyzanfiret) et c'est lui qui tire ; ici, elle sert à l'affichage et à l'entraînement hors ligne.
/** Sur 10 000 tirages, de Commun à AU-DELÀ : AU-DELÀ sort 10 fois, soit 1 sur 1 000. */
export const WEIGHTS = [3002, 2000, 1400, 1000, 720, 500, 360, 260, 190, 140, 105, 80, 60, 48, 38, 30, 24, 19, 14, 10];
export const POINTS = [1, 2, 4, 7, 12, 20, 30, 45, 65, 90, 120, 160, 210, 270, 340, 420, 520, 640, 800, 1000];
export const DRAWS = 10;
export function roll(rng = Math.random) {
  let r = Math.floor(rng() * 10000), t = 0;
  while (t < WEIGHTS.length - 1 && r >= WEIGHTS[t]) r -= WEIGHTS[t++];
  return { t, s: Math.floor(rng() * 1e6) };
}
/** Points d'un tirage : ×2 avec le joker, ×2 si c'est la même rareté que le tirage d'avant (« doublé »). */
export const drawPoints = (draws, i) => POINTS[draws[i].t] * (draws[i].x ? 2 : 1) * (i && draws[i - 1].t === draws[i].t ? 2 : 1);
export const score = (draws) => draws.reduce((a, _, i) => a + drawPoints(draws, i), 0);
/** Rangs de duel : les points ne baissent jamais. */
export const RANKS = [
  { at: 0, name: 'Recrue', icon: '🥚', col: '#9aa0b4' }, { at: 60, name: 'Bronze', icon: '🥉', col: '#d08a4a' }, { at: 200, name: 'Argent', icon: '🥈', col: '#b8c4da' },
  { at: 450, name: 'Or', icon: '🥇', col: '#ffc531' }, { at: 900, name: 'Platine', icon: '💠', col: '#5ad1ff' }, { at: 1600, name: 'Diamant', icon: '💎', col: '#8a7bff' },
  { at: 2800, name: 'Maître', icon: '👑', col: '#ff5ce1' }, { at: 5000, name: 'Légende', icon: '🐉', col: '#ff4d2e' }, { at: 9000, name: 'Absolu', icon: '🌌', col: '#2bffd5' },
];
export const rankOf = (pts) => RANKS.findLast((r) => pts >= r.at);
export const nextRank = (pts) => RANKS.find((r) => pts < r.at) || null;

/** Un duel d'entraînement contre un robot, sans serveur et sans points. Même forme d'état que le serveur. */
export class Training {
  constructor(me, rng = Math.random) {
    this.rng = rng; this.p = { ...me, draws: [], re: false, x2: false, done: false };
    this.bot = Array.from({ length: DRAWS }, () => roll(rng)); this.bot[Math.floor(rng() * DRAWS)].x = 1;
  }
  roll(x2) { const p = this.p; if (p.done || p.draws.length >= DRAWS) return; const x = x2 && !p.x2; if (x) p.x2 = true; p.draws.push({ ...roll(this.rng), ...(x ? { x: 1 } : {}) }); if (p.draws.length >= DRAWS && p.re) p.done = true; }
  reroll() { const p = this.p; if (p.done || p.re || !p.draws.length) return; p.re = true; Object.assign(p.draws[p.draws.length - 1], roll(this.rng), { re: 1 }); if (p.draws.length >= DRAWS) p.done = true; }
  finish() { if (this.p.draws.length >= DRAWS) this.p.done = true; }
  view() {
    const p = this.p, b = p.done ? this.bot : this.bot.slice(0, p.draws.length), draws = p.draws.map((d) => ({ ...d }));
    return { code: '', mode: 'training', start: 1, over: p.done, players: [{ ...p, draws, score: score(draws) }, { i: 'ghost', n: 'Robot', ghost: true, robot: true, draws: b, re: false, x2: b.some((d) => d.x), done: p.done, score: score(b) }] };
  }
}
