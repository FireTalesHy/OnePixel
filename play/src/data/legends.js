// Les 50 pixels les plus rares ne sont pas tirés au hasard : ils existent en un seul modèle, toujours le même,
// avec un nom choisi. Quand un tirage tombe sur Céleste ou au-dessus, c'est l'un d'eux.
// tier : 8 Céleste, 9 Astral, 10 Cosmique, 11 Éternel, 12 Primordial, 13 Infini, 14 ONE,
// puis 15 Paradoxe, 16 Multivers, 17 Néant Absolu, 18 OMÉGA, 19 AU-DELÀ (un seul pixel chacune).
const T = {
  19: [['Au-delà', 0]],
  18: [['Oméga', 45]],
  17: [['Zéro', 270]],
  16: [['Mille Mondes', 30]],
  15: [['Paradoxe', 160]],
  14: [['ONE', 0]],
  13: [['Ouroboros', 170], ['Boucle Absolue', 190]],
  12: [['Premier Feu', 10], ['Magma Originel', 25], ['Genèse', 40]],
  11: [['Chronos', 45], ['Sablier d\'Argent', 220], ['Gardien du Temps', 50], ['Éon Doré', 42], ['Dernière Seconde', 0]],
  10: [['Nébuleuse Mère', 300], ['Œil de la Galaxie', 280], ['Pulsar Royal', 260], ['Vortex Rose', 320], ['Quasar Sacré', 290], ['Cœur Stellaire', 310], ['Poussière d\'Étoiles', 270]],
  9: [['Orion', 230], ['Andromède', 245], ['Cassiopée', 260], ['Sirius', 210], ['Véga', 225], ['Altaïr', 240], ['Bételgeuse', 15], ['Polaris', 200], ['Antarès', 5], ['Rigel', 215], ['Aldébaran', 30], ['Deneb', 235]],
  8: [['Zéphyr', 190], ['Aurore', 160], ['Nuage d\'Opale', 200], ['Arc-en-Ciel', 0], ['Plume d\'Ange', 50], ['Brise Azur', 205], ['Halo', 45], ['Séraphin', 40], ['Cirrus', 195], ['Nimbus', 210],
    ['Stratus', 220], ['Cumulus', 185], ['Éclaircie', 55], ['Rosée', 150], ['Givre Céleste', 190], ['Ciel d\'Été', 200], ['Lueur Boréale', 140], ['Firmament', 225], ['Écho du Ciel', 215], ['Ailes de Lumière', 48]],
};
export const LEGEND_MIN_TIER = 8;
/** Les 55 légendes, des plus rares aux moins rares. seed fixe (dérivée du nom), teinte fixe. */
export const LEGENDS = Object.entries(T).sort((a, b) => b[0] - a[0]).flatMap(([tier, list]) => list.map(([name, hue], i) => {
  let h = 2166136261;
  for (const c of `legend:${name}`) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return { tier: +tier, name, hue, seed: h >>> 0, n: i + 1 };
}));
export const legendsOfTier = (tier) => LEGENDS.filter((l) => l.tier === tier);
