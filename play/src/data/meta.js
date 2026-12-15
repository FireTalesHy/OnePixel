import { bigNum } from './rarities.js';
// Pioches, améliorations de l'atelier, badges, défis du jour.
/** Chaque pioche multiplie la chance de tous les tirages. On les achète dans l'ordre. */
export const PICKAXES = [
  { name: 'Pioche en bois', mult: 1, cost: 0, col: ['#a8743a', '#d9a35f', '#6b4520'] },
  { name: 'Pioche en pierre', mult: 1.5, cost: 250, col: ['#8d939e', '#c2c7d0', '#555b66'] },
  { name: 'Pioche en cuivre', mult: 2, cost: 600, col: ['#d9824a', '#ffc09a', '#8a4421'] },
  { name: 'Pioche en fer', mult: 3, cost: 1200, col: ['#c9d1dc', '#f4f7fb', '#7d8794'] },
  { name: 'Pioche en or', mult: 5, cost: 2500, col: ['#ffc928', '#fff28a', '#c07a00'] },
  { name: 'Pioche en diamant', mult: 8, cost: 5000, col: ['#4de8ff', '#c8fbff', '#1590b8'] },
  { name: 'Pioche en émeraude', mult: 12, cost: 9000, col: ['#2fe07a', '#a6ffc8', '#0d8a45'] },
  { name: 'Pioche en rubis', mult: 18, cost: 15000, col: ['#ff2e4d', '#ff9aa8', '#9a0018'] },
  { name: 'Pioche en saphir', mult: 27, cost: 25000, col: ['#2f6bff', '#a8c0ff', '#0b2a9a'] },
  { name: 'Pioche en améthyste', mult: 40, cost: 40000, col: ['#b45cff', '#e7c4ff', '#6a1cc0'] },
  { name: 'Pioche en obsidienne', mult: 60, cost: 65000, col: ['#3a2a5c', '#8a6bd0', '#150c26'], glow: '#3a2a5c' },
  { name: 'Pioche néon', mult: 100, cost: 100000, col: ['#ff3df2', '#ffb3f9', '#8a00a0'], glow: '#ff3df2' },
  { name: 'Pioche plasma', mult: 200, cost: 150000, col: ['#ff8a1f', '#fff2a0', '#c02a00'], glow: '#ff8a1f' },
  { name: 'Pioche cristal stellaire', mult: 400, cost: 250000, col: ['#bff8ff', '#ffffff', '#5ac8e8'], glow: '#bff8ff' },
  { name: 'Pioche météorite', mult: 1000, cost: 400000, col: ['#7a5a48', '#ffb070', '#3a2418'], glow: '#7a5a48' },
  { name: 'Pioche cosmique', mult: 2500, cost: 650000, col: ['#4d6bff', '#b8c6ff', '#1a1f7a'], glow: '#4d6bff', stars: true },
  { name: 'Pioche nébuleuse', mult: 6000, cost: 1000000, col: ['#d14dff', '#ffb8f0', '#4a1a7a'], glow: '#d14dff', stars: true },
  { name: 'Pioche pulsar', mult: 15000, cost: 2000000, col: ['#7cf7ff', '#ffffff', '#2a6aff'], glow: '#7cf7ff', stars: true },
  { name: 'Pioche quasar', mult: 40000, cost: 4500000, col: ['#fff35c', '#ffffff', '#ff6a00'], glow: '#fff35c', stars: true },
  { name: 'Pioche supernova', mult: 100000, cost: 10000000, col: ['#ff6a2b', '#fff0a0', '#a3120a'], glow: '#ff6a2b', stars: true },
  { name: 'Pioche trou noir', mult: 300000, cost: 25000000, col: ['#16121f', '#7a6aaa', '#000000'], glow: '#b48cff', stars: true },
  { name: 'Pioche du Néant', mult: 1000000, cost: 60000000, col: ['#0b0714', '#5a4a7a', '#000000'], glow: '#b48cff', stars: true },
  { name: 'Pioche temporelle', mult: 3000000, cost: 200000000, col: ['#ffd23f', '#fff8d0', '#5a7a9a'], glow: '#ffd23f', stars: true },
  { name: 'Pioche dimensionnelle', mult: 10000000, cost: 450000000, col: ['#2bffd5', '#e8fffb', '#5a2aff'], glow: '#2bffd5', stars: true },
  { name: 'Pioche céleste', mult: 40000000, cost: 1500000000, col: ['#c9f4ff', '#ffffff', '#6fd3ff'], glow: '#c9f4ff', stars: true },
  { name: 'Pioche astrale', mult: 150000000, cost: 4500000000, col: ['#4d5bff', '#b9c2ff', '#1b1f6e'], glow: '#4d5bff', stars: true },
  { name: 'Pioche primordiale', mult: 600000000, cost: 15000000000, col: ['#a3120a', '#ffd08a', '#200000'], glow: '#a3120a', stars: true },
  { name: 'Pioche éternelle', mult: 2500000000, cost: 45000000000, col: ['#ffffff', '#ffe08a', '#9aa3b8'], glow: '#ffffff', stars: true, rainbow: true },
  { name: 'Pioche infinie', mult: 10000000000, cost: 150000000000, col: ['#2bffd5', '#ffffff', '#000000'], glow: '#2bffd5', stars: true, rainbow: true },
  { name: 'Pioche ONE', mult: 50000000000, cost: 450000000000, col: ['#ffffff', '#ffffff', '#000000'], glow: '#ffffff', stars: true, rainbow: true },
  { name: 'Pioche paradoxale', mult: 3e11, cost: 1.5e12, col: ['#00e5a0', '#ffffff', '#ff2e63'], glow: '#00e5a0', stars: true, rainbow: false },
  { name: 'Pioche multiverselle', mult: 2e12, cost: 6.5e12, col: ['#ff8a3d', '#fff35c', '#4d5bff'], glow: '#ff8a3d', stars: true, rainbow: false },
  { name: 'Pioche du Vide', mult: 2e13, cost: 2.5e13, col: ['#2a0a4a', '#9a6bff', '#000000'], glow: '#9a6bff', stars: true, rainbow: false },
  { name: 'Pioche quantique', mult: 3e14, cost: 1.0e14, col: ['#4dd8ff', '#ffffff', '#6a00ff'], glow: '#4dd8ff', stars: true, rainbow: true },
  { name: 'Pioche oméga', mult: 5e15, cost: 5.0e14, col: ['#ffd23f', '#ffffff', '#ff9500'], glow: '#ffd23f', stars: true, rainbow: false },
  { name: 'Pioche singularité', mult: 1e17, cost: 2.0e15, col: ['#000000', '#ffffff', '#000000'], glow: '#9a6bff', stars: true, rainbow: false },
  { name: 'Pioche de la Création', mult: 3e18, cost: 2.0e16, col: ['#ffffff', '#fff8d0', '#ffd23f'], glow: '#ffffff', stars: true, rainbow: true },
  { name: 'Pioche AU-DELÀ', mult: 1e20, cost: 1.0e17, col: ['#ffffff', '#ffffff', '#000000'], glow: '#ffffff', stars: true, rainbow: true },
];
/** Frappe : à chaque tirage, la pioche frappe plus ou moins fort (multiplicateur tiré au hasard). */
export const STRIKES = [
  { mult: 1, weight: 600, name: 'Frappe' },
  { mult: 1.5, weight: 220, name: 'Bonne frappe' },
  { mult: 2, weight: 110, name: 'Belle frappe' },
  { mult: 3, weight: 45, name: 'Super frappe' },
  { mult: 5, weight: 18, name: 'Frappe parfaite' },
  { mult: 10, weight: 6, name: 'COUP CRITIQUE' },
  { mult: 25, weight: 1, name: 'MÉGA CRITIQUE' },
];
/** Événements aléatoires : ils arrivent pendant que tu joues et multiplient la chance pendant un moment. */
export const EVENTS = [
  { id: 'rain', name: 'Pluie de chance', icon: '🌧️', mult: 2, secs: 60, weight: 50, color: '#2fa8ff' },
  { id: 'gold', name: 'Filon doré', icon: '🪙', mult: 3, secs: 45, weight: 25, color: '#ffb81c' },
  { id: 'eclipse', name: 'Éclipse', icon: '🌑', mult: 5, secs: 40, weight: 15, color: '#b24dff' },
  { id: 'meteor', name: 'Pluie de météorites', icon: '☄️', mult: 10, secs: 30, weight: 8, color: '#ff6a2b' },
  { id: 'cosmic', name: 'Alignement cosmique', icon: '🪐', mult: 25, secs: 20, weight: 2, color: '#ff5ce1' },
];
export const EVENT_CHECK_SECS = 30, EVENT_CHANCE = 0.14; // toutes les 30 s de jeu, 14 % de chance qu'un événement commence
/** Pause après un tirage, en millisecondes, selon la rareté : courte jusqu'à Divin, puis de plus en plus longue jusqu'à ONE. */
export const HOLD_MS = [0, 0, 0, 800, 1300, 2000, 2800, 3800, 5000, 6500, 8200, 10200, 12800, 16000, 20000, 24000, 28000, 33000, 40000, 50000];
export const multLabel = (m) => (m < 1e6 ? `×${m.toLocaleString('fr-FR')}` : `×${bigNum(m)}`);

export const UPGRADES = [
  { id: 'speed', name: 'Vitesse', icon: '⚡', max: 10, base: 40, growth: 1.6, desc: (l) => `Génération en ${(1.2 * Math.pow(0.88, l)).toFixed(2).replace('.', ',')} s` },
  { id: 'auto', name: 'Auto-générateur', icon: '🤖', max: 1, base: 300, growth: 1, desc: (l) => (l ? 'Génère tout seul quand il est activé' : 'Débloque la génération automatique') },
  { id: 'magnet', name: 'Recycleur', icon: '♻️', max: 10, base: 120, growth: 1.7, desc: (l) => `Crédits du recyclage ×${(1 + 0.2 * l).toFixed(1).replace('.', ',')}` },
  { id: 'storage', name: 'Coffre', icon: '🗄️', max: 8, base: 400, growth: 2.1, desc: (l) => `${200 + 100 * l} places dans la collection` },
  { id: 'detector', name: 'Détecteur d\'anomalies', icon: '📡', max: 10, base: 500, growth: 1.8, desc: (l) => `Anomalies ×${(1 + 0.25 * l).toFixed(2).replace('.', ',')}` },
];
export const UPGRADE_BY_ID = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));
export const upgradeCost = (u, level) => Math.round(u.base * Math.pow(u.growth, level));

/** Badges : condition sur l'état de la sauvegarde (fonction pure). */
export const BADGES = [
  { id: 'first', icon: '✨', name: 'Premier pixel', desc: 'Générer ton premier pixel', test: (s) => s.stats.gens >= 1 },
  { id: 'g100', icon: '💯', name: 'Centurion', desc: '100 générations', test: (s) => s.stats.gens >= 100 },
  { id: 'g1k', icon: '🔁', name: 'Assidu', desc: '1 000 générations', test: (s) => s.stats.gens >= 1000 },
  { id: 'g10k', icon: '🌀', name: 'Infatigable', desc: '10 000 générations', test: (s) => s.stats.gens >= 10000 },
  { id: 'g100k', icon: '♾️', name: 'Machine', desc: '100 000 générations', test: (s) => s.stats.gens >= 100000 },
  { id: 'rare', icon: '🔷', name: 'Rare !', desc: 'Obtenir un pixel Rare', test: (s) => s.stats.best >= 2 },
  { id: 'epic', icon: '🟣', name: 'Épique !', desc: 'Obtenir un pixel Épique', test: (s) => s.stats.best >= 3 },
  { id: 'legendary', icon: '🌟', name: 'Légende', desc: 'Obtenir un pixel Légendaire', test: (s) => s.stats.best >= 4 },
  { id: 'mythic', icon: '💗', name: 'Mythe vivant', desc: 'Obtenir un pixel Mythique', test: (s) => s.stats.best >= 5 },
  { id: 'divine', icon: '👼', name: 'Touché par la grâce', desc: 'Obtenir un pixel Divin', test: (s) => s.stats.best >= 6 },
  { id: 'transcendent', icon: '🔆', name: 'Au-delà de la couleur', desc: 'Obtenir un pixel Transcendant', test: (s) => s.stats.best >= 7 },
  { id: 'celestial', icon: '☁️', name: 'Dans les nuages', desc: 'Obtenir un pixel Céleste', test: (s) => s.stats.best >= 8 },
  { id: 'astral', icon: '🌠', name: 'Voyage astral', desc: 'Obtenir un pixel Astral', test: (s) => s.stats.best >= 9 },
  { id: 'cosmic', icon: '🌌', name: 'Poussière d\'étoiles', desc: 'Obtenir un pixel Cosmique', test: (s) => s.stats.best >= 10 },
  { id: 'eternal', icon: '⏳', name: 'Hors du temps', desc: 'Obtenir un pixel Éternel', test: (s) => s.stats.best >= 11 },
  { id: 'primordial', icon: '🌋', name: 'Aux origines', desc: 'Obtenir un pixel Primordial', test: (s) => s.stats.best >= 12 },
  { id: 'infinite', icon: '♾️', name: 'Sans limite', desc: 'Obtenir un pixel Infini', test: (s) => s.stats.best >= 13 },
  { id: 'one', icon: '☝️', name: 'THE ONE', desc: 'Obtenir le pixel ONE', test: (s) => s.stats.best >= 14 },
  { id: 'paradox', icon: '🌀', name: 'Ça ne devrait pas exister', desc: 'Obtenir le Paradoxe', test: (s) => s.stats.best >= 15 },
  { id: 'omega', icon: 'Ω', name: 'Fin de partie ?', desc: 'Obtenir Oméga', test: (s) => s.stats.best >= 18 },
  { id: 'beyond', icon: '🌌', name: 'Au-delà de tout', desc: 'Obtenir AU-DELÀ', test: (s) => s.stats.best >= 19 },
  { id: 'legend1', icon: '📜', name: 'Première légende', desc: 'Trouver l\'un des 50 pixels légendaires', test: (s) => s.counts.legends >= 1 },
  { id: 'legend10', icon: '🏛️', name: 'Panthéon', desc: '10 des 50 pixels légendaires', test: (s) => s.counts.legends >= 10 },
  { id: 'legend50', icon: '👑', name: 'Les 50', desc: '50 pixels légendaires', test: (s) => s.counts.legends >= 50 },
  { id: 'legend55', icon: '🏆', name: 'Collection absolue', desc: 'Les 55 légendes', test: (s) => s.counts.legends >= 55 },
  { id: 'anomaly', icon: '👁️', name: 'Ça bug ?', desc: 'Trouver une anomalie', test: (s) => s.counts.anomalyTypes >= 1 },
  { id: 'anomaly4', icon: '🧿', name: 'Chasseur d\'anomalies', desc: '4 types d\'anomalies', test: (s) => s.counts.anomalyTypes >= 4 },
  { id: 'anomaly8', icon: '🕳️', name: 'Hors de la matrice', desc: 'Les 8 anomalies', test: (s) => s.counts.anomalyTypes >= 8 },
  { id: 'fusion', icon: '⚗️', name: 'Alchimiste', desc: 'Réussir une fusion', test: (s) => s.stats.fusions >= 1 },
  { id: 'fusion10', icon: '🧪', name: 'Grand alchimiste', desc: '10 fusions', test: (s) => s.stats.fusions >= 10 },
  { id: 'fusion100', icon: '📕', name: 'Maître des fusions', desc: '100 fusions', test: (s) => s.stats.fusions >= 100 },
  { id: 'level10', icon: '⬆️', name: 'Explorateur', desc: 'Atteindre le niveau 10', test: (s) => s.level >= 10 },
  { id: 'level25', icon: '🏅', name: 'Vétéran', desc: 'Atteindre le niveau 25', test: (s) => s.level >= 25 },
  { id: 'level50', icon: '🏆', name: 'Légende vivante', desc: 'Atteindre le niveau 50', test: (s) => s.level >= 50 },
  { id: 'combo', icon: '🔥', name: 'En feu', desc: 'Combo de 50', test: (s) => s.stats.bestCombo >= 50 },
  { id: 'pick3', icon: '⛏️', name: 'Chercheur d\'or', desc: 'Avoir la Pioche en or', test: (s) => s.pick >= 3 },
  { id: 'pick6', icon: '💎', name: 'Mineur de légende', desc: 'Avoir la Pioche en améthyste', test: (s) => s.pick >= 6 },
  { id: 'pick11', icon: '🌌', name: 'Mineur néon', desc: 'Avoir la Pioche néon', test: (s) => s.pick >= 11 },
  { id: 'pick20', icon: '🕳️', name: 'Horizon des événements', desc: 'Avoir la Pioche trou noir', test: (s) => s.pick >= 20 },
  { id: 'pick29', icon: '☝️', name: 'Pioche ONE', desc: 'Avoir la Pioche ONE', test: (s) => s.pick >= 29 },
  { id: 'pick37', icon: '♾️', name: 'Au bout de la mine', desc: 'Avoir la Pioche AU-DELÀ', test: (s) => s.pick >= 37 },
  { id: 'daily', icon: '📅', name: 'Pixel du jour', desc: 'Trouver un pixel du jour', test: (s) => s.counts.daily >= 1 },
  { id: 'daily7', icon: '🗓️', name: 'Toute la semaine', desc: '7 pixels du jour', test: (s) => s.counts.daily >= 7 },
  { id: 'hunt', icon: '🎯', name: 'Chasseur de couleurs', desc: 'Réussir une chasse aux couleurs', test: (s) => s.stats.hunts >= 1 },
  { id: 'showcase', icon: '🖼️', name: 'Vernissage', desc: 'Remplir les 10 places de la vitrine', test: (s) => s.showcase.filter(Boolean).length >= 10 },
];

/** Chasse aux couleurs et défi de fusion du jour (déterministes par date). */
export const HUNT_GROUPS = [
  { id: 'rouge', name: 'rouges', hex: '#ff2a3d' }, { id: 'bleu', name: 'bleus', hex: '#3d7bff' }, { id: 'vert', name: 'verts', hex: '#3dffb0' },
  { id: 'jaune', name: 'jaunes', hex: '#ffd23a' }, { id: 'violet', name: 'violets', hex: '#9b45ff' }, { id: 'rose', name: 'roses', hex: '#ff7ab8' },
  { id: 'orange', name: 'orange', hex: '#ff8a1f' },
];
export const HUNT_GOAL = 5;
export const HUNT_REWARD = { credits: 400 };
export const FUSION_CHALLENGE_REWARD = { credits: 800 };
/** Fusion : 4 pixels donnent toujours 1 pixel. Les 4 de la même rareté : rareté supérieure. Sinon : la meilleure rareté des 4. */
export const FUSE_COUNT = 4;
export const COMMUNITY_GOAL = 1000000; // générations par semaine, tous joueurs confondus
