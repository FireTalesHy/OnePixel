// Les 8 raretés. odds = 1 chance sur N (avant bonus de chance). value = crédits gagnés à la génération.
export const RARITIES = [
  { id: 'common', name: 'Commun', odds: 2, color: '#c3cbd9', grad: ['#eef1f7', '#a3adc0', '#7d879b'], value: 1, frag: 1 },
  { id: 'uncommon', name: 'Peu commun', odds: 10, color: '#4cf06a', grad: ['#b6ff6e', '#38e05a', '#10a83f'], value: 4, frag: 2 },
  { id: 'rare', name: 'Rare', odds: 50, color: '#2fa8ff', grad: ['#8ee6ff', '#2fa8ff', '#1a4fff'], value: 20, frag: 4 },
  { id: 'epic', name: 'Épique', odds: 500, color: '#b24dff', grad: ['#f0a0ff', '#b24dff', '#6a1cff'], value: 150, frag: 10 },
  { id: 'legendary', name: 'Légendaire', odds: 5000, color: '#ffb81c', grad: ['#fff7a0', '#ffd23f', '#ff9500', '#ffd23f', '#fff7a0'], value: 1200, frag: 30 },
  { id: 'mythic', name: 'Mythique', odds: 50000, color: '#ff2e63', grad: ['#ff9ac1', '#ff2e63', '#c3002f', '#ff2e63', '#ff9ac1'], value: 10000, frag: 100 },
  { id: 'divine', name: 'Divin', odds: 500000, color: '#ffe9a3', grad: ['#ffffff', '#fff1b8', '#ffc94d', '#fff1b8', '#ffffff'], value: 80000, frag: 400 },
  { id: 'transcendent', name: 'Transcendant', odds: 5000000, color: '#b48cff', grad: ['#ff4d6d', '#ffb347', '#fff35c', '#5cff9d', '#4dd8ff', '#8a6bff', '#ff4dd8', '#ff4d6d'], value: 600000, frag: 2000 },
];
export const RARITY_BY_ID = Object.fromEntries(RARITIES.map((r, i) => [r.id, { ...r, tier: i }]));
export const tierOf = (id) => RARITY_BY_ID[id]?.tier ?? 0;
/** Format « 1 / 5 000 » lisible. */
/** Couleur prise le long du dégradé d'une rareté (t entre 0 et 1). */
export function gradAt(id, t) {
  const g = RARITY_BY_ID[id].grad, x = Math.max(0, Math.min(1, t)) * (g.length - 1), i = Math.min(g.length - 2, Math.floor(x)), f = x - i;
  const a = parseInt(g[i].slice(1), 16), b = parseInt(g[i + 1].slice(1), 16);
  const ch = (s) => Math.round(((a >> s) & 255) * (1 - f) + ((b >> s) & 255) * f);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}
export const oddsLabel = (n) => `1 / ${Math.round(n).toLocaleString('fr-FR')}`;
