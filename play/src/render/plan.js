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
export function plan(tier) {
  const intro = CHANT[tier] ? INTRO : 0, climb = 2.8 + tier * 0.5, boom = intro + climb, span = climb - 1.4;
  return { intro, boom, end: boom + 5.5, steps: Array.from({ length: tier }, (_, k) => intro + 0.25 + span * Math.pow(k / tier, 1.25)), chant: (CHANT[tier] || []).map((text, i) => ({ text, at: 0.5 + i * 2.6, to: 0.5 + i * 2.6 + 2.3 })) };
}
/** Les Nombres : chaque film a son propre rythme. bas : le nombre s'affiche sous la créature au lieu d'être au centre. */
export const NUM_PLAN = {
  sept: { boom: 11.6, end: 16.5, bas: true, chant: [['Sept sphères, sept lumières.', 0.3, 2.9], ['Réveille-toi, dragon du ciel.', 3.6, 6.4]] },
  pi: { boom: 9.4, end: 13.4, chant: [['Un cercle se déroule…', 0.4, 2.9], ['…et ses décimales ne finissent jamais.', 4.2, 7.4]] },
  phi: { boom: 9.6, end: 13.6, chant: [['La proportion parfaite.', 0.6, 3.4], ['Chaque graine à 137,5° de la précédente.', 5.4, 8.4]] },
  expo: { boom: 9.8, end: 13.8, chant: [['Une seule graine.', 0.4, 2.2], ['Elle double. Et double. Et double encore.', 3.4, 7]] },
  imag: { boom: 9.8, end: 13.8, chant: [['Un nombre qui n\'existe pas…', 0.4, 2.4], ['…ouvre un monde caché.', 3.7, 6.4]] },
  treize: { boom: 10.4, end: 14.6, bas: true, chant: [['Treize bougies.', 0.3, 2.1], ['Ne compte pas la dernière.', 4.6, 7.2]] },
  erreur: { boom: 9.8, end: 13.8, bas: true, chant: [] },
};
