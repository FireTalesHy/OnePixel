// Découpage des grandes animations en vidéo : partagé par le jeu (textes, sons) et par le rendu des films (tools/films).
/** Incantation avant la montée (secondes), pour les raretés absolues. */
export const CHANT = {
  15: ['Ce qui est vrai est faux.', 'Ce qui finit n\'a jamais commencé.', 'Cette incantation n\'existe pas.'],
  16: ['Qu\'un univers naisse.', 'Que mille autres le suivent.', 'Et qu\'ils se percutent.'],
  17: ['Que les étoiles s\'éteignent.', 'Que le temps s\'arrête.', 'Que plus rien ne reste.'],
  18: ['Au commencement était Alpha.', 'Vingt-quatre lettres, un seul destin.', 'Voici la dernière.'],
  19: ['Passe les dix-huit portes.', 'Oublie les trois dimensions.', 'Il n\'y a plus de mots après celui-ci.'],
};
const INTRO = 8.4;
/** AU-DELÀ : une fois toutes les raretés franchies, un méca sort du sol (secondes). */
export const MECA = 9.6;
export function plan(tier) {
  // Épique : 2,5 s… ONE : 16 s ; puis les raretés absolues, avec incantation
  const intro = CHANT[tier] ? INTRO : 0, climb = tier < 15 ? 2.5 + (tier - 3) * 1.1 + Math.max(0, tier - 10) * 0.35 : 2.8 + tier * 0.5, extra = tier === 19 ? MECA : 0, boom = intro + climb + extra, span = climb - Math.min(1.4, climb * 0.35);
  return { intro, climb, boom, end: boom + (tier < 15 ? 2.4 + (tier - 3) * 0.25 : extra ? 7 : 5.5), steps: Array.from({ length: tier }, (_, k) => intro + 0.25 + span * Math.pow(k / tier, 1.25)), chant: (CHANT[tier] || []).map((text, i) => ({ text, at: 0.5 + i * 2.6, to: 0.5 + i * 2.6 + 2.3 })) };
}
/** Les Nombres : chaque film a son propre rythme. bas : le nombre s'affiche sous la créature au lieu d'être au centre. */
export const NUM_PLAN = {
  sept: { boom: 20, end: 24.9, bas: true, chant: [['Sept sphères, cachées dans le monde.', 0.2, 2.8], ['Sept lumières réunies.', 8.7, 11.2], ['Réveille-toi, dragon du ciel.', 12, 14.8]] },
  pi: { boom: 20.1, end: 24.6, chant: [['Un cercle se déroule…', 0.4, 2.9], ['…et ses décimales ne finissent jamais.', 14.9, 18.1]] },
  phi: { boom: 18, end: 22, chant: [['La proportion parfaite.', 0.6, 3.4], ['Chaque graine à 137,5° de la précédente.', 14.6, 17.4]] },
  expo: { boom: 18.6, end: 23, chant: [['Une seule graine.', 0.4, 2.2], ['Elle double. Et double. Et double encore.', 2.8, 5.2]] },
  imag: { boom: 17.6, end: 22, chant: [['Un nombre qui n\'existe pas…', 0.3, 1.9], ['…ouvre un monde caché.', 3.7, 5.8]] },
  treize: { boom: 16.4, end: 21.4, bas: true, chant: [['Treize bougies.', 0.3, 2.1], ['Ne compte pas la dernière.', 2.8, 5]] },
  erreur: { boom: 17.4, end: 22, bas: true, chant: [['Il n\'y a jamais eu de bureau 404.', 14.6, 17.2]] },
};
