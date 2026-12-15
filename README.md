# ONE PIXEL — Beyond the Color

> Un seul pixel peut tout changer.

**🌐 Site du jeu : https://firetaleshy.github.io/OnePixel/**

**▶ Jouer : https://firetaleshy.github.io/OnePixel/play/**

Un jeu de collection navigateur : génère des pixels, découvre les 700 espèces, fusionne-les, fais-les évoluer et reconstruis cinq mondes numériques. Classement mondial en ligne.

## Le jeu

- **Générateur** : chaque pixel a une couleur, un type, une forme, un effet (lueur, particules, pulsation, balayage, satellites, glitch, aura) et une rareté. Un tirage animé fait défiler les pixels avant de s'arrêter sur le résultat (désactivable).
- **8 raretés** : Commun (1/2), Peu commun (1/10), Rare (1/50), Épique (1/500), Légendaire (1/5 000), Mythique (1/50 000), Divin (1/500 000), Transcendant (1/5 000 000). Plus c'est rare, plus la révélation est spectaculaire : montée de rareté palier par palier, puis ondes de choc, rayons, éclairs, pluie de pièces, feux d'artifice, plumes, saut hyperspatial selon la rareté.
- **700 pixels** répartis dans **5 mondes** (Digital City, Frozen Core, Inferno, Deep Space, Ancient Code), 140 par monde : 14 types × 10 couleurs, avec des silhouettes variées (rond, losange, hexagone, cœur, étoile, goutte, bouclier…). Chaque découverte reconstruit une case de la mosaïque du monde ; à 25, 50, 75 et 100 % : crédits et chance permanente. Les mondes se débloquent en complétant le précédent.
- **Fusion** : 20 recettes (3 rouges = Magma, 3 bleus = Glace, Magma + Glace = Vapeur, 2 électriques + une anomalie chromatique = Tesla…), plusieurs secrètes. Le labo grise les ingrédients qui ne peuvent mener à aucune recette avec ta sélection. La fusion est animée (tourbillon puis roulette de recettes) ; une fusion ratée ne coûte rien et donne un indice.
- **Évolution** en 4 stades (Éveillé, Ascendant, Absolu) avec des exemplaires, des fragments du monde et, pour le dernier, deux effets différents.
- **Anomalies** (≈ 1/1 500) : chromatique, corrompue, multiple, illisible, fantôme, inversée, fractale, écho. Elles ont leur propre collection.
- **Défis** : pixel du jour (un par jour de la semaine), chasse aux couleurs, défi de fusion, Lucky Weekend (chance ×2 le week-end) et un objectif communautaire hebdomadaire (1 000 000 de générations, +25 % de chance pour tous s'il est atteint).
- **Sensations** : niveau d'explorateur avec XP et récompenses, Roll chanceux (×2) toutes les 10 générations et Super roll (×10) toutes les 100, combo qui monte quand tu génères sans traîner (crédits jusqu'à ×2), pièces qui volent vers ton compteur, chiffres flottants, bannières, confettis et fond animé.
- **Atelier** : Chance, Vitesse, Multi-génération, Auto-générateur, Aimant à fragments, Détecteur d'anomalies.
- **Profil** : statistiques, vitrine de 10 pixels, 34 badges.
- **Classements** : pixel le plus rare, collection la plus complète, le plus évolué, recettes découvertes, générations. Touche un joueur pour voir son profil et sa vitrine.

Sauvegarde automatique dans le navigateur, jouable hors ligne (PWA), sans inscription.

## Structure

- `index.html` + `site/` : le site de présentation (démo jouable, raretés, mondes, fusion, anomalies, classement en direct, FAQ). Il réutilise le moteur et le rendu du jeu.
- `play/` : le jeu lui-même (PWA).

## Technique

- JavaScript (modules ES) et canvas, sans dépendance ni étape de build ; les pixels sont dessinés en code.
- `play/src/data/` : raretés, mondes, les 700 espèces, effets, anomalies, recettes, améliorations, badges.
- `play/src/core/game.js` : toute la logique (tirages, collection, recyclage, évolution, fusion, mondes, défis, badges), testée sous Node.
- `play/src/render/pixelArt.js` : le rendu des pixels et des mosaïques.
- `play/src/render/fx.js` : les effets (particules, ondes de choc, rayons, éclairs, feux d'artifice…).
- `play/src/main.js` : l'interface.
- Classement : l'API `api/onepixel.js` du dépôt [WBwyzanfiret](https://github.com/FireTalesHy/WBwyzanfiret) (Vercel + Upstash Redis). Le jeu crée un identifiant anonyme et une clé secrète sur l'appareil ; seule cette clé peut modifier le profil.

```bash
npm start   # serveur local : site sur http://localhost:8080, jeu sur /play/
npm test    # tests de la logique du jeu
python3 tests/e2e.py http://localhost:8080/play/   # test navigateur (Playwright)
```

Par FireTalesHy. Retrouve-le sur la [GameBank](https://firetaleshy.github.io/WBwyzanfiret/onepixel.html).
