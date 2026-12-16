// Au-dessus de Transcendant, les pixels ne sont pas tirés au hasard : chacun existe en un seul modèle, toujours le même,
// avec un nom. Leur nombre forme une pyramide (suite de Fibonacci) : 1 AU-DELÀ, 2 OMÉGA, 3 Néant Absolu, 5 Multivers,
// 8 Paradoxe, 13 ONE, 21 Infini, 34 Primordial, 55 Éternel, 89 Cosmique, 144 Astral, 233 Céleste.
// tier : 8 Céleste, 9 Astral, 10 Cosmique, 11 Éternel, 12 Primordial, 13 Infini, 14 ONE,
// puis 15 Paradoxe, 16 Multivers, 17 Néant Absolu, 18 OMÉGA, 19 AU-DELÀ 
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
// combien de légendes par rareté : la pyramide
export const PYRAMID = { 19: 1, 18: 2, 17: 3, 16: 5, 15: 8, 14: 13, 13: 21, 12: 34, 11: 55, 10: 89, 9: 144, 8: 233 };
// noms écrits à la main pour le sommet
const EXTRA = {
  18: [['Dernier Pixel', 50]],
  17: [['Vide Absolu', 275], ['Silence', 260]],
  16: [['Monde Miroir', 200], ['Univers Parallèle', 240], ['Mille Reflets', 320], ['Branche d\'Ailleurs', 25]],
  15: [['Mensonge Vrai', 150], ['Escalier sans Fin', 170], ['Chat de Schrödinger', 35], ['Boucle de Zénon', 190], ['Triangle Impossible', 0], ['Miroir Inversé', 300], ['Hier Demain', 60]],
  14: [['Monade', 0], ['Unité', 200], ['Alpha', 45], ['Origine', 20], ['Point Unique', 330], ['Premier Pixel', 180], ['Le Seul', 0], ['Unisson', 260], ['Solitaire', 220], ['Noyau', 10], ['Germe', 120], ['Étincelle Une', 50]],
};
// les autres naissent de deux listes : un nom et un complément, toujours dans le même ordre
const WORDS = {
  13: [['Boucle', 'Spirale', 'Ruban', 'Écho', 'Miroir', 'Fractale', 'Anneau'], ['sans Fin', 'de Möbius', 'de l\'Infini', 'sans Bord'], [160, 200]],
  12: [['Brasier', 'Magma', 'Forge', 'Étincelle', 'Cœur', 'Souffle', 'Cendre', 'Lave', 'Braise'], ['des Origines', 'du Chaos', 'de la Genèse', 'du Premier Monde', 'Primitif'], [0, 45]],
  11: [['Sablier', 'Horloge', 'Éon', 'Cadran', 'Pendule', 'Instant', 'Siècle', 'Rouage', 'Calendrier', 'Métronome'], ['d\'Argent', 'd\'Or Blanc', 'de l\'Éternité', 'du Premier Jour', 'du Dernier Jour', 'sans Âge', 'des Âges'], [30, 60]],
  10: [['Nébuleuse', 'Spirale', 'Vortex', 'Galaxie', 'Quasar', 'Pulsar', 'Trame', 'Matrice', 'Nova', 'Abysse', 'Halo', 'Courant'], ['d\'Améthyste', 'de Magenta', 'des Confins', 'de Plasma', 'd\'Ultraviolet', 'des Mille Soleils', 'du Grand Vide', 'Pourpre', 'd\'Andromède'], [260, 330]],
  9: [['Étoile', 'Astre', 'Comète', 'Phare', 'Lanterne', 'Couronne', 'Flèche', 'Sceptre', 'Œil', 'Trône', 'Boussole', 'Diadème', 'Météore', 'Lance'], ['de Lyra', 'd\'Hydra', 'de Draco', 'de Cygnus', 'de Pégase', 'de Persée', 'd\'Aquila', 'du Centaure', 'du Phénix', 'du Bouvier', 'de la Licorne', 'du Dauphin'], [200, 250]],
  8: [['Nuage', 'Brise', 'Plume', 'Voile', 'Halo', 'Souffle', 'Aile', 'Éclat', 'Rayon', 'Ciel', 'Arc', 'Nimbe', 'Écume', 'Lueur', 'Songe', 'Perle', 'Larme'], ['d\'Azur', 'de Nacre', 'd\'Opale', 'du Matin', 'de l\'Aube', 'des Cimes', 'de Soie', 'd\'Argent', 'du Zénith', 'de Brume', 'd\'Hiver', 'de Printemps', 'du Soir', 'des Anges', 'de Cristal', 'd\'Été'], [140, 230]],
};
const fnv = (str) => { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
for (const [tier, list] of Object.entries(EXTRA)) T[tier].push(...list);
for (const [tier, [nouns, comps, [h0, h1]]] of Object.entries(WORDS)) {
  const have = new Set(T[tier].map((x) => x[0]));
  // toutes les paires, mélangées de façon fixe, jusqu'à remplir l'étage de la pyramide
  const pairs = nouns.flatMap((n) => comps.map((c) => `${n} ${c}`)).sort((a, b) => fnv(`o:${a}`) - fnv(`o:${b}`));
  for (const name of pairs) {
    if (T[tier].length >= PYRAMID[tier]) break;
    if (have.has(name)) continue;
    have.add(name);
    const h = fnv(`hue:${name}`);
    T[tier].push([name, (h0 + (h % (h1 - h0 + 1)) + (h % 7 === 0 ? 180 : 0)) % 360]);
  }
}
export const LEGEND_MIN_TIER = 8;
/** Toutes les légendes, des plus rares aux moins rares. seed fixe (dérivée du nom), teinte fixe. */
export const LEGENDS = Object.entries(T).sort((a, b) => b[0] - a[0]).flatMap(([tier, list]) => list.map(([name, hue], i) => ({ tier: +tier, name, hue, seed: fnv(`legend:${name}`), n: i + 1 })));
export const legendsOfTier = (tier) => LEGENDS.filter((l) => l.tier === tier);

// ---------- LES NOMBRES : des pixels secrets, jamais annoncés tant qu'on n'en a pas trouvé un ----------
/** key : nom du film (play/fx) · num : symbole */
export const NUMBERS = [
  { key: 'sept', num: '7', name: 'Sept', hue: 250, desc: 'Le dragon des sept sphères' },
  { key: 'pi', num: 'π', name: 'Pi', hue: 215, desc: '3,14159265… sans fin et sans répétition' },
  { key: 'phi', num: 'φ', name: 'Nombre d\'or', hue: 42, desc: '1,61803398… la proportion parfaite' },
  { key: 'expo', num: 'e', name: 'Exponentielle', hue: 160, desc: '2,71828182… la croissance pure' },
  { key: 'imag', num: 'i', name: 'Imaginaire', hue: 310, desc: 'Le nombre dont le carré vaut −1' },
  { key: 'treize', num: '13', name: 'Treize', hue: 350, desc: 'Ne compte pas la dernière bougie' },
  { key: 'erreur', num: '404', name: 'Introuvable', hue: 265, desc: 'Ce nombre n\'existe pas' },
].map((x) => ({ ...x, tier: 20, seed: fnv(`nombre:${x.key}`) }));
/** Dès le premier Néant Absolu (ou mieux) : 1 génération sur 1 000 cache un Nombre qu'on n'a pas encore, jusqu'à les avoir tous. */
export const NUMBER_RATE = 1000, NUMBER_FROM = 17;
