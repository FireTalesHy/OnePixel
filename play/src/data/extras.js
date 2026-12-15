// Effets visuels (tirés à chaque génération), anomalies, chance du pixel du jour.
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
