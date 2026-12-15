// Effets visuels (tirés à chaque génération), anomalies, pixels du jour, recettes de fusion, évolution.
export const EFFECTS = [
  { id: 'none', name: 'Aucun', weight: 600 },
  { id: 'glow', name: 'Lueur', weight: 160 },
  { id: 'particles', name: 'Particules', weight: 100 },
  { id: 'pulse', name: 'Pulsation', weight: 60 },
  { id: 'scan', name: 'Balayage', weight: 40 },
  { id: 'orbit', name: 'Satellites', weight: 25 },
  { id: 'glitch', name: 'Glitch', weight: 10 },
  { id: 'aura', name: 'Aura', weight: 5 },
];
export const EFFECT_BY_ID = Object.fromEntries(EFFECTS.map((e) => [e.id, e]));

/** Anomalies : une infime chance à chaque génération. Collection et badges à part. */
export const ANOMALY_CHANCE = 1 / 1500;
export const ANOMALIES = [
  { id: 'chroma', name: 'Chromatique', desc: 'Change constamment de couleur.', weight: 30 },
  { id: 'corrupt', name: 'Corrompu', desc: 'Sa texture est rongée par le bruit.', weight: 25 },
  { id: 'multi', name: 'Multiple', desc: 'Semble contenir plusieurs pixels.', weight: 15 },
  { id: 'unreadable', name: 'Illisible', desc: 'Son nom refuse de se laisser lire.', weight: 12 },
  { id: 'ghost', name: 'Fantôme', desc: 'Apparaît et disparaît.', weight: 8 },
  { id: 'inverted', name: 'Inversé', desc: 'Ses couleurs sont à l\'envers.', weight: 5 },
  { id: 'fractal', name: 'Fractal', desc: 'Un pixel dans un pixel dans un pixel…', weight: 3 },
  { id: 'echo', name: 'Écho', desc: 'Laisse des copies de lui-même derrière lui.', weight: 2 },
];
export const ANOMALY_BY_ID = Object.fromEntries(ANOMALIES.map((a) => [a.id, a]));

/** Pixels du jour : un seul disponible chaque jour, pendant 24 heures. */
export const DAILY_CHANCE = 1 / 300;
export const DAILY_PIXELS = [
  { id: 'daily-lundi', name: 'Pixel du Lundi', color: '#5fd8ff', pattern: 'rings', world: 'city' },
  { id: 'daily-mardi', name: 'Pixel du Mardi', color: '#ff5ad1', pattern: 'star', world: 'space' },
  { id: 'daily-mercredi', name: 'Pixel du Mercredi', color: '#b6ff2e', pattern: 'circuit', world: 'city' },
  { id: 'daily-jeudi', name: 'Pixel du Jeudi', color: '#ffd23a', pattern: 'rays', world: 'inferno' },
  { id: 'daily-vendredi', name: 'Pixel du Vendredi', color: '#8fe6ff', pattern: 'diamond', world: 'frozen' },
  { id: 'daily-samedi', name: 'Pixel du Samedi', color: '#ff8a1f', pattern: 'flame', world: 'inferno' },
  { id: 'daily-dimanche', name: 'Pixel du Dimanche', color: '#d8b45a', pattern: 'rune', world: 'ancient' },
].map((d) => ({ ...d, rarity: 'epic', typeName: 'Quotidien', colorName: '', group: 'special', tag: 'quotidien', daily: true }));

/**
 * Recettes de fusion (2 ou 3 ingrédients). Un ingrédient :
 * { group } couleur, { tag } nature du type, { species } pixel précis, { fusion } pixel de fusion, { anomaly } anomalie, { rarity } rareté minimale.
 */
export const RECIPES = [
  { id: 'magma', name: 'Pixel de Magma', rarity: 'rare', color: '#ff5a1f', pattern: 'cracks', needs: [{ group: 'rouge' }, { group: 'rouge' }, { group: 'rouge' }], hint: '3 pixels de la même couleur chaude' },
  { id: 'glace', name: 'Pixel de Glace', rarity: 'rare', color: '#8fe6ff', pattern: 'facets', needs: [{ group: 'bleu' }, { group: 'bleu' }, { group: 'bleu' }], hint: '3 pixels de la même couleur froide' },
  { id: 'vapeur', name: 'Pixel de Vapeur', rarity: 'epic', color: '#dfe8f5', pattern: 'swirl', needs: [{ fusion: 'magma' }, { fusion: 'glace' }], hint: 'Le chaud rencontre le froid' },
  { id: 'tesla', name: 'Pixel Tesla', rarity: 'legendary', color: '#7ab8ff', pattern: 'waves', needs: [{ tag: 'electrique' }, { tag: 'electrique' }, { anomaly: 'chroma' }], hint: '2 pixels électriques et une anomalie qui change de couleur' },
  { id: 'jungle', name: 'Pixel Jungle', rarity: 'rare', color: '#3ad05a', pattern: 'dots', needs: [{ group: 'vert' }, { group: 'vert' }, { group: 'vert' }], hint: '3 pixels de la couleur de la nature' },
  { id: 'soleil', name: 'Pixel Soleil', rarity: 'rare', color: '#ffd23a', pattern: 'rays', needs: [{ group: 'jaune' }, { group: 'jaune' }, { group: 'jaune' }], hint: '3 pixels dorés' },
  { id: 'crepuscule', name: 'Pixel Crépuscule', rarity: 'rare', color: '#c050ff', pattern: 'bands', needs: [{ group: 'violet' }, { group: 'violet' }, { group: 'violet' }], hint: '3 pixels de la couleur du soir' },
  { id: 'bonbon', name: 'Pixel Bonbon', rarity: 'rare', color: '#ff8ad0', pattern: 'dots', needs: [{ group: 'rose' }, { group: 'rose' }, { group: 'rose' }], hint: '3 pixels sucrés' },
  { id: 'eclipse', name: 'Pixel Éclipse', rarity: 'epic', color: '#1a1030', pattern: 'void', needs: [{ group: 'noir' }, { group: 'blanc' }, { fusion: 'soleil' }], hint: 'L\'ombre, la lumière et le soleil' },
  { id: 'arcenciel', name: 'Pixel Arc-en-ciel', rarity: 'legendary', color: '#ff5ad1', pattern: 'iris', needs: [{ fusion: 'magma' }, { fusion: 'jungle' }, { fusion: 'glace' }], hint: 'Trois fusions de couleurs différentes' },
  { id: 'circuit_vivant', name: 'Circuit Vivant', rarity: 'epic', color: '#3dffb0', pattern: 'circuit', needs: [{ tag: 'tech' }, { tag: 'tech' }, { group: 'vert' }], hint: 'De la technologie et un soupçon de vie' },
  { id: 'aurore_boreale', name: 'Aurore Absolue', rarity: 'epic', color: '#5dffa8', pattern: 'bands', needs: [{ tag: 'lumiere' }, { tag: 'froid' }, { tag: 'froid' }], hint: 'La lumière dans le grand froid' },
  { id: 'cendres_vives', name: 'Cendres Vives', rarity: 'epic', color: '#ff7a3a', pattern: 'cracks', needs: [{ tag: 'chaud' }, { tag: 'chaud' }, { group: 'orange' }], hint: 'Deux pixels brûlants et un pixel orange' },
  { id: 'trou_noir', name: 'Trou Noir', rarity: 'legendary', color: '#0a0618', pattern: 'void', needs: [{ tag: 'vide' }, { tag: 'cosmique' }, { tag: 'cosmique' }], hint: 'Le vide qui avale le cosmos' },
  { id: 'supernova', name: 'Supernova', rarity: 'mythic', color: '#fff3b0', pattern: 'rays', needs: [{ fusion: 'trou_noir' }, { fusion: 'soleil' }, { rarity: 'epic' }], hint: 'Un trou noir, un soleil et un pixel épique' },
  { id: 'oracle_eveille', name: 'Oracle Éveillé', rarity: 'epic', color: '#d8b45a', pattern: 'eye', needs: [{ tag: 'mystere' }, { tag: 'ancien' }, { tag: 'ancien' }], hint: 'Le mystère des anciens' },
  { id: 'bug', name: 'Pixel Bug', rarity: 'epic', color: '#b6ff2e', pattern: 'glitch', needs: [{ tag: 'corrompu' }, { anomaly: 'corrupt' }], hint: 'Un glitch et une corruption' },
  { id: 'miroir', name: 'Pixel Miroir', rarity: 'legendary', color: '#e0e8ff', pattern: 'iris', needs: [{ anomaly: 'inverted' }, { group: 'blanc' }, { group: 'blanc' }], hint: 'Une anomalie inversée face à deux reflets clairs' },
  { id: 'chimere', name: 'Chimère', rarity: 'mythic', color: '#ff4a8d', pattern: 'swirl', needs: [{ rarity: 'legendary' }, { rarity: 'legendary' }, { anomaly: 'multi' }], hint: 'Deux légendes et un pixel multiple' },
  { id: 'omega', name: 'Pixel Oméga', rarity: 'divine', color: '#ffffff', pattern: 'rings', needs: [{ fusion: 'supernova' }, { fusion: 'chimere' }, { fusion: 'arcenciel' }], hint: 'La fusion des fusions' },
].map((r) => ({ ...r, id: `fusion-${r.id}`, key: r.id, needs: r.needs.map((n) => (n.fusion ? { fusion: `fusion-${n.fusion}` } : n)),
  world: 'fusion', typeName: 'Fusion', colorName: '', group: 'special', tag: 'fusion', fusion: true }));

/** Évolution : 4 stades. Coût en exemplaires (consommés) et en fragments du monde. */
export const STAGES = [
  null,
  { stage: 2, copies: 5, frags: 25, name: 'Éveillé' },
  { stage: 3, copies: 15, frags: 120, name: 'Ascendant' },
  { stage: 4, copies: 40, frags: 500, name: 'Absolu', effects: 2 },
];
