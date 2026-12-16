# ONE PIXEL — Beyond the Color

> Un seul pixel peut tout changer.

**🌐 Site du jeu : https://firetaleshy.github.io/OnePixel/**

**▶ Jouer : https://firetaleshy.github.io/OnePixel/play/**

Un jeu de collection navigateur où chaque pixel est généré pour toi seul. Direction artistique claire, dans le style de la GameBank. Classement mondial en ligne.

## Le jeu

- **Pixels infinis** : chaque pixel vient d'une graine (plus de 4 milliards par rareté) qui décide de sa silhouette, de sa texture, de sa palette et de son nom. La même graine redonne toujours le même pixel.
- **20 raretés** (avec la pioche de départ) : Commun 1/2, Peu commun 1/6, Rare 1/25, Épique 1/120, Légendaire 1/700, Mythique 1/4 000, Divin 1/25 000, Transcendant 1/100 000, Céleste 1/300 000, Astral 1/700 000, Cosmique 1/1,4 M, Éternel 1/3 M, Primordial 1/6 M, Infini 1/12 M, ONE 1/25 M, Paradoxe 1/50 M, Multivers 1/100 M, Néant Absolu 1/200 M, OMÉGA 1/400 M, AU-DELÀ 1/1 Md. Avec la Pioche quasar (×2 000, la plus forte) : Néant Absolu 1/100 000, OMÉGA 1/200 000, AU-DELÀ 1/500 000.
- **Les 608 légendes, en pyramide** : au-delà de Transcendant, chaque pixel est unique, nommé et toujours identique, et leur nombre suit la suite de Fibonacci : 1 AU-DELÀ, 2 OMÉGA, 3 Néant Absolu, 5 Multivers, 8 Paradoxe, 13 ONE, 21 Infini, 34 Primordial, 55 Éternel, 89 Cosmique, 144 Astral, 233 Céleste. Le Panthéon de la collection les range en pyramide.
- **REBIRTH, l'objectif du jeu** : obtenir AU-DELÀ permet de renaître. Pioche, crédits et pixels repartent de zéro (les favoris restent en souvenirs), l'Atelier, le niveau, les badges et le Panthéon sont gardés. Chaque renaissance donne pour toujours +50 % de crédits et +7 % de chance, rend les pioches 35 % plus chères, et dix paliers (1 à 100) débloquent des avantages. Le nombre de rebirths s'affiche en très grand sur le profil. Durée simulée d'une vie en jeu continu : environ 3 h 40 pour la première, 2 h vers la 7e, 1 h vers la 50e.
- **Duels en ligne** (`play/src/duel.js`, règles dans `play/src/core/duel.js`) : 10 tirages chacun, mêmes chances pour tous (AU-DELÀ 1/1 000), deux jokers (relancer, doubler), contre un inconnu, un fantôme ou de 2 à 4 amis avec un code. Épreuve du jour, entraînement hors ligne, points, rangs et classement. Rien ne touche à la partie. Les tirages sont faits par le serveur (`api/duel.js`, dépôt WBwyzanfiret).
- **Comètes** : toutes les 2 à 4 minutes, une comète traverse l'écran ; la toucher donne des crédits ou un événement de chance.
- **Des secrets** : certains pixels n'apparaissent nulle part tant qu'on ne les a pas trouvés.
- **Grandes animations** : des vidéos calculées d'avance (`play/fx`), une par rareté à partir d'Épique, les mêmes sur tous les appareils. Chacune a sa propre histoire, de plus en plus longue : 5 s pour Épique (une améthyste fendue par la foudre) jusqu'à 37 s pour AU-DELÀ (un méca sort du sol). À partir de Paradoxe : incantation, puis montée de Commun jusqu'à la rareté. Toutes passent par le même rendu « illustration » (`tools/films/encre.js`) : peinture, contours à l'encre, hachures, grain d'impression. Sources dans `tools/films` ; pour les refaire : `node tools/films/rendu.cjs http://localhost:8000 play/fx sept 17 …`.
- **Chance** = pioche × frappe × événement × renaissances × Affûtage (amélioration sans limite). 19 pioches, de la Pioche en bois (×1) à la Pioche quasar (×2 000), achetées dans l'ordre. À chaque tirage, la frappe tire un multiplicateur (×1 à ×25, coups critiques) et le calcul s'affiche. Des événements aléatoires (Pluie de chance ×2, Filon doré ×3, Éclipse ×5, Pluie de météorites ×10, Alignement cosmique ×25) arrivent pendant le jeu pour quelques dizaines de secondes.
- **Animations qui s'adaptent** : quand ta chance rend une rareté courante, son animation, son suspense et sa pause raccourcissent peu à peu (jusqu'à 15 % de la durée) ; une animation coupée le reste même pour un nouveau pixel, et pendant les fusions. Dans les Réglages (onglet Générer), chaque animation d'ouverture déjà vue (Épique et au-dessus) peut être coupée ou réactivée.
- **Un tirage à la fois**, lisible : la pioche frappe, le calcul de la chance s'affiche, les pixels défilent puis ralentissent (plus longtemps quand c'est rare), et la rareté s'affiche en très grand façon Roblox, avec un signal NOUVEAU. Une pause de 1,5 s suit chaque grande animation, la même pour toutes les raretés.
- **Compte et sauvegarde en ligne** : le bouton 👤 (ou l'onglet Profil) connecte un compte GameBank. La progression est envoyée en ligne (toutes les 20 s au plus, et en quittant) et se retrouve sur tout autre appareil ; si deux appareils ont joué, le jeu demande laquelle garder.
- **Thème clair ou sombre** : le bouton soleil / lune en haut à droite (jeu et site), retenu dans le navigateur.
- **Fusion** : ⚡ Fusion express pour tout fusionner d'un coup, en cascade : chaque rareté s'y débloque dès que tu en as trouvé un pixel, jusqu'à OMÉGA. 4 pixels donnent toujours 1 pixel (3 Néant Absolu, 2 OMÉGA ou 2 AU-DELÀ suffisent) ; 4 de la même rareté donnent la rareté au-dessus, un mélange donne la meilleure rareté des 4. Le jeu propose les fusions possibles, les plus rares en premier.
- **Collection** : favoris protégés, recyclage en un clic, coffre qui s'agrandit, vitrine de 10 pixels, les raretés les plus hautes toujours en premier et en plus grand.
- **Défis du jour** (pixel du jour, chasse aux couleurs, défi de fusion), anomalies, combo, niveaux, 40 badges, classement mondial.

## Structure

- `index.html` + `site/` : le site de présentation (démo jouable, raretés, pioches, légendes, fusion, anomalies, classement en direct, FAQ). Il réutilise le moteur et le rendu du jeu.
- `play/` : le jeu (PWA, jouable hors ligne).
- `play/src/core/procgen.js` : la génération procédurale des pixels.
- `play/src/core/game.js` : la logique (tirages, pioches, collection, fusion, défis, badges), testée sous Node.
- `play/src/data/` : raretés, pioches, légendes, effets, anomalies, badges.
- `play/src/render/` : rendu des pixels et des pioches, effets.
- Classement : l'API `api/onepixel.js` du dépôt [WBwyzanfiret](https://github.com/FireTalesHy/WBwyzanfiret) (Vercel + Upstash Redis).

```bash
npm start   # serveur local : site sur http://localhost:8080, jeu sur /play/
npm test    # tests de la logique du jeu
python3 tests/e2e.py http://localhost:8080/play/   # test navigateur (Playwright)
```

Par FireTalesHy. Retrouve-le sur la [GameBank](https://firetaleshy.github.io/WBwyzanfiret/onepixel.html).
