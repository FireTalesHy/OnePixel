# ONE PIXEL — Beyond the Color

> Un seul pixel peut tout changer.

**🌐 Site du jeu : https://firetaleshy.github.io/OnePixel/**

**▶ Jouer : https://firetaleshy.github.io/OnePixel/play/**

Un jeu de collection navigateur où chaque pixel est généré pour toi seul. Classement mondial en ligne.

## Le jeu

- **Pixels infinis** : chaque pixel vient d'une graine (plus de 4 milliards par rareté) qui décide de sa silhouette, de sa texture, de sa palette et de son nom. La même graine redonne toujours le même pixel.
- **15 raretés** (avec la pioche de départ) : Commun 1/2, Peu commun 1/8, Rare 1/40, Épique 1/250, Légendaire 1/2 000, Mythique 1/15 000, Divin 1/100 000, Transcendant 1/750 000, Céleste 1/7,5 M, Astral 1/75 M, Cosmique 1/750 M, Éternel 1/7,5 Md, Primordial 1/75 Md, Infini 1/750 Md, ONE 1/10 000 Md.
- **Les 50 légendes** : au-delà de Transcendant, il n'existe que 50 pixels, nommés et toujours identiques (20 Célestes, 12 Astraux, 7 Cosmiques, 5 Éternels, 3 Primordiaux, 2 Infinis et ONE). Ils apparaissent en silhouettes dans le Panthéon.
- **Pioches** : la seule source de chance. 30 pioches, de la Pioche en bois (×1) à la Pioche ONE (×50 milliards), achetées dans l'ordre avec les crédits. La pioche frappe et affiche son multiplicateur à chaque tirage. Pas de roll chanceux ni de bonus au hasard.
- **Un tirage à la fois** : la pioche frappe, les pixels défilent puis ralentissent, et la rareté s'affiche en très grand façon Roblox, avec un signal NOUVEAU pour chaque première fois.
- **Fusion** : 4 pixels donnent toujours 1 pixel ; 4 de la même rareté donnent la rareté au-dessus, un mélange donne la meilleure rareté des 4. Le jeu propose les fusions possibles, les plus rares en premier.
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
