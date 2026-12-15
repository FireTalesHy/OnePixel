// Les 8 raretés. odds = 1 chance sur N (avant bonus de chance). value = crédits gagnés à la génération.
export const RARITIES = [
  { id: 'common', name: 'Commun', odds: 2, color: '#a9b4c8', value: 1, frag: 1 },
  { id: 'uncommon', name: 'Peu commun', odds: 10, color: '#5ee08a', value: 4, frag: 2 },
  { id: 'rare', name: 'Rare', odds: 50, color: '#4aa8ff', value: 20, frag: 4 },
  { id: 'epic', name: 'Épique', odds: 500, color: '#b45cff', value: 150, frag: 10 },
  { id: 'legendary', name: 'Légendaire', odds: 5000, color: '#ffc94a', value: 1200, frag: 30 },
  { id: 'mythic', name: 'Mythique', odds: 50000, color: '#ff4a8d', value: 10000, frag: 100 },
  { id: 'divine', name: 'Divin', odds: 500000, color: '#fff3b0', value: 80000, frag: 400 },
  { id: 'transcendent', name: 'Transcendant', odds: 5000000, color: '#7cf7ff', value: 600000, frag: 2000 },
];
export const RARITY_BY_ID = Object.fromEntries(RARITIES.map((r, i) => [r.id, { ...r, tier: i }]));
export const tierOf = (id) => RARITY_BY_ID[id]?.tier ?? 0;
/** Format « 1 / 5 000 » lisible. */
export const oddsLabel = (n) => `1 / ${Math.round(n).toLocaleString('fr-FR')}`;
