// Les 21 raretés. odds = 1 chance sur N avec la pioche de départ (×1). value = crédits gagnés à la génération.
// Calées sur la pioche la plus forte (Quasar, ×2 000) : avec elle, Néant Absolu 1/100 000, OMÉGA 1/200 000, AU-DELÀ 1/500 000.
export const RARITIES = [
  { id: 'common', name: 'Commun', odds: 2, color: '#c3cbd9', grad: ['#eef1f7', '#a3adc0', '#7d879b'], value: 1 },
  { id: 'uncommon', name: 'Peu commun', odds: 6, color: '#4cf06a', grad: ['#b6ff6e', '#38e05a', '#10a83f'], value: 3 },
  { id: 'rare', name: 'Rare', odds: 25, color: '#2fa8ff', grad: ['#8ee6ff', '#2fa8ff', '#1a4fff'], value: 10 },
  { id: 'epic', name: 'Épique', odds: 120, color: '#b24dff', grad: ['#f0a0ff', '#b24dff', '#6a1cff'], value: 40 },
  { id: 'legendary', name: 'Légendaire', odds: 700, color: '#ffb81c', grad: ['#fff7a0', '#ffd23f', '#ff9500', '#ffd23f', '#fff7a0'], value: 200 },
  { id: 'mythic', name: 'Mythique', odds: 4000, color: '#ff2e63', grad: ['#ff9ac1', '#ff2e63', '#c3002f', '#ff2e63', '#ff9ac1'], value: 1000 },
  { id: 'divine', name: 'Divin', odds: 25000, color: '#ffe9a3', grad: ['#ffffff', '#fff1b8', '#ffc94d', '#fff1b8', '#ffffff'], value: 5000 },
  { id: 'transcendent', name: 'Transcendant', odds: 1e5, color: '#b48cff', grad: ['#ff4d6d', '#ffb347', '#fff35c', '#5cff9d', '#4dd8ff', '#8a6bff', '#ff4dd8', '#ff4d6d'], value: 16000 },
  { id: 'celestial', name: 'Céleste', odds: 3e5, color: '#9fe8ff', grad: ['#ffffff', '#c9f4ff', '#6fd3ff', '#c9f4ff', '#ffffff'], value: 40000 },
  { id: 'astral', name: 'Astral', odds: 7e5, color: '#6f7dff', grad: ['#1b1f6e', '#4d5bff', '#b9c2ff', '#4d5bff', '#1b1f6e'], value: 85000 },
  { id: 'cosmic', name: 'Cosmique', odds: 1.4e6, color: '#ff5ce1', grad: ['#3a0a5c', '#b43dff', '#ff5ce1', '#ffb0f0', '#3a0a5c'], value: 160000 },
  { id: 'eternal', name: 'Éternel', odds: 3e6, color: '#e6e9f5', grad: ['#9aa3b8', '#ffffff', '#ffe08a', '#ffffff', '#9aa3b8'], value: 320000 },
  { id: 'primordial', name: 'Primordial', odds: 6e6, color: '#ff6a2b', grad: ['#200000', '#a3120a', '#ff6a2b', '#ffd08a', '#a3120a', '#200000'], value: 600000 },
  { id: 'infinite', name: 'Infini', odds: 1.2e7, color: '#2bffd5', grad: ['#000000', '#0b3b3a', '#2bffd5', '#e8fffb', '#2bffd5', '#000000'], value: 1.1e6 },
  { id: 'one', name: 'ONE', odds: 2.5e7, color: '#ffffff', grad: ['#000000', '#ff4d6d', '#fff35c', '#4dd8ff', '#ffffff', '#ff4dd8', '#000000'], value: 2.1e6 },
  // au-delà de ONE : cinq raretés absolues, un seul pixel chacune
  { id: 'paradox', name: 'Paradoxe', odds: 5e7, color: '#00e5a0', grad: ['#ff2e63', '#00e5a0', '#ffffff', '#00e5a0', '#ff2e63'], value: 4e6 },
  { id: 'multiverse', name: 'Multivers', odds: 1e8, color: '#ff8a3d', grad: ['#4d5bff', '#ff5ce1', '#ff8a3d', '#fff35c', '#4dd8ff', '#4d5bff'], value: 7.5e6 },
  { id: 'void', name: 'Néant Absolu', odds: 2e8, color: '#9a6bff', grad: ['#000000', '#2a0a4a', '#9a6bff', '#000000', '#9a6bff', '#000000'], value: 1.4e7 },
  { id: 'omega', name: 'OMÉGA', odds: 4e8, color: '#ffd23f', grad: ['#ffffff', '#ffd23f', '#ff9500', '#ffffff', '#ffd23f', '#ffffff'], value: 2.7e7 },
  { id: 'beyond', name: 'AU-DELÀ', odds: 1e9, color: '#ffffff', grad: ['#ff0040', '#ff9500', '#ffee00', '#00ff88', '#00c8ff', '#6a00ff', '#ff00d4', '#ff0040'], value: 6e7 },
  // hors classement : les Nombres, secrets (jamais tirés par la chance ordinaire ; voir NUMBER_RATE)
  { id: 'number', name: 'NOMBRE', odds: 1.4e9, color: '#c9a6ff', grad: ['#ffffff', '#b9a6ff', '#5ad1ff', '#ffffff', '#ffd23f', '#ff5ce1', '#ffffff'], value: 1e8 },
];
export const MAX_TIER = RARITIES.length - 1;
/** AU-DELÀ : la rareté qui permet de renaître. C'est la plus haute. */
export const REBIRTH_TIER = MAX_TIER - 1;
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
/** Grands nombres lisibles : 5 000, 1,2 M, 50 Md, 3 000 Md… */
export function bigNum(n) {
  n = Math.round(n);
  if (n < 1e6) return n.toLocaleString('fr-FR');
  if (n >= 1e27) return n.toExponential(1).replace('.', ',');
  const u = [[1e24, ' Sp'], [1e21, ' Sx'], [1e18, ' Qi'], [1e15, ' Qa'], [1e12, ' T'], [1e9, ' Md'], [1e6, ' M']].find(([v]) => n >= v);
  const x = n / u[0];
  return `${x >= 100 ? Math.round(x).toLocaleString('fr-FR') : x.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}${u[1]}`;
}
export const oddsLabel = (n) => `1 / ${bigNum(n)}`;
