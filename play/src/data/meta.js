import { bigNum } from './rarities.js';
// Pioches, améliorations de l'atelier, badges, défis du jour.
/** Chaque pioche multiplie la chance de tous les tirages. On les achète dans l'ordre. */
export const PICKAXES = [
  { name: 'Pioche en bois', mult: 1, cost: 0, col: ['#a8743a', '#d9a35f', '#6b4520'] },
  { name: 'Pioche en pierre', mult: 1.5, cost: 75, col: ['#8d939e', '#c2c7d0', '#555b66'] },
  { name: 'Pioche en cuivre', mult: 2.5, cost: 380, col: ['#d9824a', '#ffc09a', '#8a4421'] },
  { name: 'Pioche en fer', mult: 4, cost: 2100, col: ['#c9d1dc', '#f4f7fb', '#7d8794'] },
  { name: 'Pioche en or', mult: 6, cost: 3100, col: ['#ffc928', '#fff28a', '#c07a00'] },
  { name: 'Pioche en diamant', mult: 10, cost: 4200, col: ['#4de8ff', '#c8fbff', '#1590b8'] },
  { name: 'Pioche en émeraude', mult: 15, cost: 5500, col: ['#2fe07a', '#a6ffc8', '#0d8a45'] },
  { name: 'Pioche en rubis', mult: 22, cost: 11000, col: ['#ff2e4d', '#ff9aa8', '#9a0018'] },
  { name: 'Pioche en saphir', mult: 35, cost: 37000, col: ['#2f6bff', '#a8c0ff', '#0b2a9a'] },
  { name: 'Pioche en améthyste', mult: 50, cost: 100000, col: ['#b45cff', '#e7c4ff', '#6a1cc0'] },
  { name: 'Pioche en obsidienne', mult: 75, cost: 230000, col: ['#3a2a5c', '#8a6bd0', '#150c26'], glow: '#3a2a5c' },
  { name: 'Pioche néon', mult: 120, cost: 700000, col: ['#ff3df2', '#ffb3f9', '#8a00a0'], glow: '#ff3df2' },
  { name: 'Pioche plasma', mult: 180, cost: 1.6e6, col: ['#ff8a1f', '#fff2a0', '#c02a00'], glow: '#ff8a1f' },
  { name: 'Pioche cristal stellaire', mult: 270, cost: 5e6, col: ['#bff8ff', '#ffffff', '#5ac8e8'], glow: '#bff8ff' },
  { name: 'Pioche météorite', mult: 420, cost: 1.1e7, col: ['#7a5a48', '#ffb070', '#3a2418'], glow: '#7a5a48' },
  { name: 'Pioche cosmique', mult: 620, cost: 2.3e7, col: ['#4d6bff', '#b8c6ff', '#1a1f7a'], glow: '#4d6bff', stars: true },
  { name: 'Pioche nébuleuse', mult: 950, cost: 3.7e7, col: ['#d14dff', '#ffb8f0', '#4a1a7a'], glow: '#d14dff', stars: true },
  { name: 'Pioche pulsar', mult: 1400, cost: 7.5e7, col: ['#7cf7ff', '#ffffff', '#2a6aff'], glow: '#7cf7ff', stars: true },
  { name: 'Pioche quasar', mult: 2000, cost: 1.3e8, col: ['#fff35c', '#ffffff', '#ff6a00'], glow: '#fff35c', stars: true },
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
/** Pause après une grande animation, en millisecondes : la même pour toutes les raretés. */
export const HOLD_MS = 1500;
export const multLabel = (m) => (m < 1e6 ? `×${m.toLocaleString('fr-FR')}` : `×${bigNum(m)}`);

/**
 * REBIRTH : quand on obtient la toute dernière rareté, on peut renaître. Pioche, crédits et pixels repartent de zéro,
 * mais chaque renaissance donne un bonus pour toujours, et des paliers débloquent des avantages en plus.
 */
export const REBIRTH = { credits: 0.5, luck: 0.07, price: 0.35 }; // à chaque renaissance : +50 % de crédits, +7 % de chance, mais des pioches 35 % plus chères
export const REBIRTH_PERKS = [
  { at: 1, icon: '🔥', title: 'Réincarné', desc: 'Aura de feu sur ton profil' },
  { at: 2, icon: '⛏️', title: 'Héritier', desc: 'Tu recommences avec la Pioche en or', pick: 4 },
  { at: 3, icon: '⚡', title: 'Pressé', desc: 'Générations 15 % plus rapides', speed: 0.85 },
  { at: 5, icon: '🌧️', title: 'Aimé du hasard', desc: 'Événements de chance deux fois plus fréquents', events: 2 },
  { at: 7, icon: '💎', title: 'Riche de naissance', desc: 'Tu recommences avec la Pioche en rubis', pick: 7 },
  { at: 10, icon: '👁️', title: 'Hors du cycle', desc: 'Anomalies deux fois plus fréquentes', anomalies: 2 },
  { at: 15, icon: '💥', title: 'Main divine', desc: 'Coups critiques trois fois plus fréquents', crits: 3 },
  { at: 25, icon: '🌌', title: 'Éternel retour', desc: 'Tu recommences avec la Pioche néon', pick: 11 },
  { at: 50, icon: 'Ω', title: 'Dernier des hommes', desc: 'Tu recommences avec la Pioche cosmique', pick: 15 },
  { at: 100, icon: '∞', title: 'AU-DELÀ', desc: 'Tous les bonus de renaissance comptent double', double: 2 },
];

const pct = (x) => `${Math.round(x * 100)} %`;
/** max: Infinity = on peut toujours l'améliorer. life : repart de zéro à chaque renaissance. */
export const UPGRADES = [
  { id: 'sharp', name: 'Affûtage', icon: '🗡️', max: Infinity, base: 1500, growth: 1.32, life: true, desc: (l) => `Chance +${pct(0.02 * l)}, sans limite de niveau` },
  { id: 'mine', name: 'Multiminage', icon: '⛏️', max: 4, base: 5000, growth: 12, life: true, desc: (l) => `${1 + l} pixel${l ? 's' : ''} à chaque génération` },
  { id: 'speed', name: 'Vitesse', icon: '⚡', max: 10, base: 40, growth: 1.6, desc: (l) => `Génération en ${(1.5 * Math.pow(0.92, l)).toFixed(2).replace('.', ',')} s` },
  { id: 'fortune', name: 'Fortune', icon: '💰', life: true, max: 20, base: 600, growth: 1.75, desc: (l) => `Crédits gagnés +${pct(0.15 * l)}` },
  { id: 'lynx', name: 'Œil de lynx', icon: '🎯', life: true, max: 10, base: 900, growth: 2, desc: (l) => `Coups critiques ×${(1 + 0.4 * l).toFixed(1).replace('.', ',')} plus fréquents` },
  { id: 'radar', name: 'Radar à chance', icon: '🌠', life: true, max: 10, base: 1200, growth: 2, desc: (l) => `Événements de chance +${pct(0.2 * l)} plus fréquents` },
  { id: 'auto', name: 'Auto-générateur', icon: '🤖', max: 1, base: 300, growth: 1, desc: (l) => (l ? 'Génère tout seul quand il est activé' : 'Débloque la génération automatique') },
  { id: 'smelter', name: 'Fusionneuse', icon: '⚗️', max: 1, base: 40000, growth: 1, desc: (l) => (l ? 'Coffre plein : lance la Fusion express toute seule, avec les raretés cochées' : 'Fusionne toute seule quand le coffre est plein') },
  { id: 'magnet', name: 'Recycleur', icon: '♻️', max: 10, base: 120, growth: 1.7, desc: (l) => `Crédits du recyclage ×${(1 + 0.2 * l).toFixed(1).replace('.', ',')}` },
  { id: 'storage', name: 'Coffre', icon: '🗄️', max: 12, base: 400, growth: 2, desc: (l) => `${200 + 100 * l} places dans la collection` },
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
  { id: 'rebirth1', icon: '🔥', name: 'Renaissance', desc: 'Renaître une première fois', test: (s) => s.rebirths >= 1 },
  { id: 'rebirth5', icon: '🐦‍🔥', name: 'Phénix', desc: '5 renaissances', test: (s) => s.rebirths >= 5 },
  { id: 'rebirth10', icon: '♻️', name: 'Le cycle', desc: '10 renaissances', test: (s) => s.rebirths >= 10 },
  { id: 'rebirth25', icon: '🌌', name: 'Éternel retour', desc: '25 renaissances', test: (s) => s.rebirths >= 25 },
  { id: 'rebirth100', icon: '∞', name: 'Cent vies', desc: '100 renaissances', test: (s) => s.rebirths >= 100 },
  { id: 'comet', icon: '☄️', name: 'Attrape-comètes', desc: 'Attraper 25 comètes', test: (s) => (s.stats.comets || 0) >= 25 },
  { id: 'number1', secret: true, icon: '🔢', name: 'Compter autrement', desc: 'Trouver un Nombre', test: (s) => s.numbers.length >= 1 },
  { id: 'number7', secret: true, icon: '🐉', name: 'Les sept Nombres', desc: 'Trouver les 7 Nombres', test: (s) => s.numbers.length >= 7 },
  { id: 'legend1', icon: '📜', name: 'Première légende', desc: 'Trouver une légende (Céleste ou mieux)', test: (s) => s.counts.legends >= 1 },
  { id: 'legend10', icon: '🏛️', name: 'Panthéon', desc: 'Trouver 10 légendes', test: (s) => s.counts.legends >= 10 },
  { id: 'legend50', icon: '👑', name: 'Les 50', desc: 'Trouver 50 légendes', test: (s) => s.counts.legends >= 50 },
  { id: 'legend100', icon: '🗿', name: 'Les 100', desc: 'Trouver 100 légendes', test: (s) => s.counts.legends >= 100 },
  { id: 'legend55', icon: '🏆', name: 'Collection absolue', desc: 'Les 608 légendes de la pyramide', test: (s) => s.counts.legends >= 608 },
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
  { id: 'pick15', icon: '🕳️', name: 'Mineur cosmique', desc: 'Avoir la Pioche cosmique', test: (s) => s.pick >= 15 },
  { id: 'pick18', icon: '♾️', name: 'Au bout de la mine', desc: 'Avoir la Pioche quasar', test: (s) => s.pick >= 18 },
  { id: 'sharp50', icon: '🗡️', name: 'Lame parfaite', desc: 'Affûtage niveau 50', test: (s) => (s.upgrades.sharp || 0) >= 50 },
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
/** Pixels à réunir pour monter d'une rareté : 4, mais 3 Néant Absolu ou 2 OMÉGA suffisent. */
export const fuseNeed = (tier) => (tier === 17 ? 3 : tier === 18 ? 2 : FUSE_COUNT);
export const COMMUNITY_GOAL = 1000000; // générations par semaine, tous joueurs confondus
