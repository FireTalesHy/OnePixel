// Améliorations de l'atelier, badges, défis du jour.
export const UPGRADES = [
  { id: 'luck', name: 'Chance', icon: '🍀', max: 20, base: 60, growth: 1.55, desc: (l) => `Chances de rareté ×${(1 + 0.1 * l).toFixed(1).replace('.', ',')}` },
  { id: 'speed', name: 'Vitesse', icon: '⚡', max: 10, base: 40, growth: 1.6, desc: (l) => `Génération en ${(1.2 * Math.pow(0.88, l)).toFixed(2).replace('.', ',')} s` },
  { id: 'multi', name: 'Multi-génération', icon: '✳️', max: 4, base: 800, growth: 6, desc: (l) => `${1 + l} pixel${l ? 's' : ''} par génération` },
  { id: 'auto', name: 'Auto-générateur', icon: '🤖', max: 1, base: 300, growth: 1, desc: (l) => (l ? 'Génère tout seul quand il est activé' : 'Débloque la génération automatique') },
  { id: 'magnet', name: 'Aimant à fragments', icon: '🧲', max: 10, base: 120, growth: 1.7, desc: (l) => `Fragments du recyclage ×${(1 + 0.2 * l).toFixed(1).replace('.', ',')}` },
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
  { id: 'c25', icon: '📗', name: 'Collectionneur', desc: '25 pixels différents', test: (s) => s.counts.unique >= 25 },
  { id: 'c100', icon: '📘', name: 'Archiviste', desc: '100 pixels différents', test: (s) => s.counts.unique >= 100 },
  { id: 'c200', icon: '📙', name: 'Conservateur', desc: '200 pixels différents', test: (s) => s.counts.unique >= 200 },
  { id: 'c300', icon: '🏛️', name: 'Bibliothécaire', desc: '300 pixels différents', test: (s) => s.counts.unique >= 300 },
  { id: 'c500', icon: '📚', name: 'Érudit', desc: '500 pixels différents', test: (s) => s.counts.unique >= 500 },
  { id: 'c700', icon: '👑', name: 'Encyclopédie', desc: 'Les 700 pixels', test: (s) => s.counts.unique >= 700 },
  { id: 'anomaly', icon: '👁️', name: 'Ça bug ?', desc: 'Trouver une anomalie', test: (s) => s.counts.anomalyTypes >= 1 },
  { id: 'anomaly4', icon: '🧿', name: 'Chasseur d\'anomalies', desc: '4 types d\'anomalies', test: (s) => s.counts.anomalyTypes >= 4 },
  { id: 'anomaly8', icon: '🕳️', name: 'Hors de la matrice', desc: 'Les 8 anomalies', test: (s) => s.counts.anomalyTypes >= 8 },
  { id: 'fusion', icon: '⚗️', name: 'Alchimiste', desc: 'Réussir une fusion', test: (s) => s.counts.recipes >= 1 },
  { id: 'fusion10', icon: '🧪', name: 'Grand alchimiste', desc: '10 recettes découvertes', test: (s) => s.counts.recipes >= 10 },
  { id: 'fusion20', icon: '📕', name: 'Livre complet', desc: 'Les 20 recettes', test: (s) => s.counts.recipes >= 20 },
  { id: 'evolve', icon: '⬆️', name: 'Évolution', desc: 'Faire évoluer un pixel', test: (s) => s.counts.evolved >= 1 },
  { id: 'stage4', icon: '👑', name: 'Absolu', desc: 'Amener un pixel au stade 4', test: (s) => s.counts.stage4 >= 1 },
  { id: 'w2', icon: '❄️', name: 'Cœur gelé', desc: 'Débloquer Frozen Core', test: (s) => s.worlds.includes('frozen') },
  { id: 'w3', icon: '🔥', name: 'Dans les flammes', desc: 'Débloquer Inferno', test: (s) => s.worlds.includes('inferno') },
  { id: 'w4', icon: '🌌', name: 'Vers les étoiles', desc: 'Débloquer Deep Space', test: (s) => s.worlds.includes('space') },
  { id: 'w5', icon: '📜', name: 'Code source', desc: 'Débloquer Ancient Code', test: (s) => s.worlds.includes('ancient') },
  { id: 'world100', icon: '🗺️', name: 'Monde reconstruit', desc: 'Compléter un monde à 100 %', test: (s) => s.counts.fullWorlds >= 1 },
  { id: 'daily', icon: '📅', name: 'Pixel du jour', desc: 'Trouver un pixel du jour', test: (s) => s.counts.daily >= 1 },
  { id: 'daily7', icon: '🗓️', name: 'Toute la semaine', desc: 'Les 7 pixels du jour', test: (s) => s.counts.daily >= 7 },
  { id: 'hunt', icon: '🎯', name: 'Chasseur de couleurs', desc: 'Réussir une chasse aux couleurs', test: (s) => s.stats.hunts >= 1 },
  { id: 'showcase', icon: '🖼️', name: 'Vernissage', desc: 'Remplir les 10 places de la vitrine', test: (s) => s.showcase.filter(Boolean).length >= 10 },
];

/** Chasse aux couleurs et défi de fusion du jour (déterministes par date). */
export const HUNT_GROUPS = [
  { id: 'rouge', name: 'rouges', hex: '#ff2a3d' }, { id: 'bleu', name: 'bleus', hex: '#3d7bff' }, { id: 'vert', name: 'verts', hex: '#3dffb0' },
  { id: 'jaune', name: 'jaunes', hex: '#ffd23a' }, { id: 'violet', name: 'violets', hex: '#9b45ff' }, { id: 'rose', name: 'roses', hex: '#ff7ab8' },
  { id: 'blanc', name: 'blancs', hex: '#e8fbff' }, { id: 'orange', name: 'orange', hex: '#ff8a1f' },
];
export const HUNT_GOAL = 5;
export const HUNT_REWARD = { credits: 400, frags: 40 };
export const FUSION_CHALLENGE_REWARD = { credits: 800 };
export const COMMUNITY_GOAL = 1000000; // générations par semaine, tous joueurs confondus
