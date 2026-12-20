# Direction visuelle

Validée par Hugo le 20 décembre 2026, d'après l'audit des écrans et trois maquettes (Historique, fiche de jeu sur téléphone, Mon personnage). C'est un point de départ : elle évoluera à l'usage. Les jetons sont dans `apps/web/src/interface/styles/global.css`.

## Usage

- **Préparer** : le joueur crée son personnage chez lui, sur ordinateur, au calme (assistant, packs perso, impression).
- **Jouer** : il joue autour d'une table, surtout sur téléphone, parfois sur tablette, souvent d'une main, sous une lumière qui change. Il lit vite : PV, CA, un bonus, un emplacement restant.
- **Plus tard** : un MJ préparera ses parties sur ordinateur.
- **Toujours** : hors ligne.

## Caractère

**Imprimé, annoté, rapide.**

- **Imprimé** : la structure d'une feuille de personnage (intitulés, filets, cases), pas celle d'un tableau d'administration.
- **Annoté** : ce que le joueur a choisi ou écrit se distingue de ce qui est imprimé, comme le stylo sur la feuille.
- **Rapide** : un chiffre se lit d'un coup d'œil, à bout de bras.

## Matière

- La feuille de personnage imprimée, posée sur la table de jeu.
- Le stylo qui la remplit, les cases d'emplacement qu'on coche au crayon, la case des PV qu'on gomme et réécrit.
- Le d20 dont on annonce le résultat.

Pas de pastiche : ni parchemin, ni enluminure, ni police gothique, ni texture de papier.

## Couleurs

Deux thèmes, mêmes rôles. Par défaut, l'appli suit le système. Un réglage en pied de page force Clair (« Papier », pour le plein jour) ou Sombre (« Nuit », pour le soir).

| Jeton | Rôle | Clair | Sombre |
|---|---|---|---|
| `--table` | bandeau, carte du résultat d'un jet | `#1e2340` | `#0a0c14` |
| `--fond-page` | fond de page, neutre teinté indigo | `#eceef4` | `#0f1220` |
| `--papier` | surface des panneaux | `#ffffff` | `#181c2b` |
| `--encre` | texte | `#15171c` | `#e6e7ee` |
| `--encre-douce` | texte secondaire | `#545a6b` | `#a1a6b8` |
| `--filet` | séparateurs (1 px) | `#d5d9e3` | `#2e3448` |
| `--bordure-controle` | contour des champs, boutons, cases (3:1 au moins) | `#737a90` | `#7c849c` |
| `--stylo` | l'unique accent | `#1f3fbf` | `#a3b5ff` |
| `--annotation` | ce que le joueur écrit (nom, notes), à la main | `#23348f` | `#c2ceff` |
| `--blessure` | dégâts, erreur | `#c4122f` | `#ff7385` |
| `--soin` | soins, succès | `#1d7a46` | `#62d69d` |
| `--alerte` | avertissement | `#8a5a00` | `#f0b45a` |

**Deux rôles distincts pour le bleu.**

- **L'accent `--stylo`** sert à l'action principale et à la sélection. On le trouve à trois endroits au plus par écran.
- **L'annotation** couvre les valeurs écrites par le joueur. Elle passe par l'écriture manuscrite (Caveat), pas par l'accent plein, sinon l'accent serait partout.

**Couleurs d'état.** Elles s'accompagnent toujours d'un texte ou d'une icône.

**Contrastes visés.** 4,5:1 pour le texte, 3:1 pour les contrôles, dans les deux thèmes. Les contrastes calculés pour ces valeurs :

| Élément | Clair | Sombre |
|---|---|---|
| Texte | 17,9:1 | 13,7:1 |
| Contrôles | 4,3:1 | 4,6:1 |
| Stylo | 8,3:1 | 8,6:1 |

## Typographie

Toutes les polices sont embarquées dans l'appli, sans police distante, sous licence SIL OFL 1.1.

- **Barlow** pour le texte et les valeurs, **Barlow Condensed** pour les intitulés de la feuille et les titres. Paquets `@fontsource/barlow` et `@fontsource/barlow-condensed`.
- **Caveat** pour ce que le joueur écrit (nom du personnage, notes). Elle est déjà embarquée pour l'impression. Jamais pour un chiffre de jeu.
- **Graisses** : deux au plus par famille.
- **Échelle** : 12, 14, 16, 20, 28 px, plus 40 px réservé aux chiffres de jeu (`--taille-1` à `--taille-6`). Chiffres alignés (`tabular-nums`).

Les polices arrivent avec la passe « typographie ». D'ici là, l'appli utilise la police du système.

## Espacement, surfaces, mouvement

- **Espacements** : échelle 4, 8, 12, 16, 24, 32, 48 px (`--espace-1` à `--espace-7`). L'espace entre deux groupes vaut au moins le double de l'espace interne.
- **Rayons** : 6 px pour les contrôles, 10 px pour les panneaux.
- **Surfaces** : un filet de 1 px, une seule profondeur de cadre. Une carte seulement pour un objet manipulable en entier. Une ombre seulement pour ce qui flotte.
- **Mouvement** :
  - appui de 120 ms, sans rebond ;
  - rien pendant une partie qui gênerait la lecture ;
  - réduction des animations du système respectée.

## Densité

- **Préparation** : normale ; des listes denses plutôt que des grilles de cartes, et le détail déplié sur place.
- **Partie** : compacte, mais avec des cibles de 44 px ; le combat d'abord, et aucune consigne permanente.

## Signature

L'encart des points de vie de la fiche de jeu. C'est la case « Points de vie » d'une feuille papier : le chiffre courant en grand, le maximum en petit, les PV temporaires à côté.

Sur téléphone, l'encart se réduit à une ligne collée en haut quand on fait défiler (« PV 38/46, CA 19 »). Les cases d'emplacement et de ressources gardent le même dessin de case à cocher. L'audace se concentre là, et tout le reste reste calme.

## Refus

- fond crème « par défaut », textures ;
- polices médiévales ou distantes ;
- dégradés, halos, ombre sous chaque bloc ;
- badge sur chaque carte, cartes dans des cartes ;
- emojis d'interface ;
- capitales espacées, sauf les sigles (FOR, DEX…).

Les dés 3D prévus au cahier des charges restent un moment rare, sans animation quand le système demande de réduire les mouvements.

## Autres univers

La direction doit tenir pour Fate, Basic Roleplaying ou un univers de science-fiction :
- **ce qui est commun** : la structure de feuille, les rôles de couleur, la signature ;
- **ce qu'un univers peut changer** : la couleur `--table` ou une image d'ambiance, jamais la structure.

## Passes prévues

Une PR vers `develop` par passe :

| Passe | Contenu |
|---|---|
| 0 | Direction, jetons et thème (cette PR) |
| 1 | Contenu |
| 2 | Espacement |
| 3 | Surfaces et navigation |
| 4 | Couleur |
| 5 | Typographie |
| 6 | Icônes |
| 7 | Composants et comportements |
| 8 | Signature |
