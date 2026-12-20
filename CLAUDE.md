# Compagnon JdR : contexte pour Claude

Ce fichier est lu au début de chaque session. Il résume ce qui est décidé ; le détail est dans `docs/`.

## Le projet

PWA gratuite en français, compagnon de jeu de rôle multi-univers.

1. L'utilisateur choisit un univers (un pack de système).
2. Il choisit ensuite son rôle :
   - joueur : assistant de création, puis fiche de jeu ;
   - maître du jeu : campagnes, rencontres, initiative, puis salle de jeu et plateau.

Le premier pack livré est la 5e édition, règles 2024, avec le contenu du SRD 5.2.1.

Chaque table choisit son niveau d'usage :
- « fiche seule » ;
- « fiche et dés » (y compris la saisie de ses dés physiques) ;
- « table numérique » (salle de jeu partagée en temps réel, plateau quadrillé, gabarits).

La référence est `docs/cahier-des-charges.md`. Ne t'en écarte pas sans le dire.

**Feuille de route**

| Version | Contenu |
| --- | --- |
| v0.1 | Socle : monorepo, CI, accueil « univers puis rôle », premiers modules du moteur |
| v0.2 | **Premier livrable** : import aide-dd, mise à jour guidée, fiche officielle remplie et imprimée |
| v0.3 | Pack perso complet (format 2) : espèces, options de classe, objets, apports chiffrés, aperçu avant import |
| v1.0 | Joueur hors ligne (MVP) : pack 5e complet, assistant, fiche, effets, dés, compendium |
| v1.5 | Fate et Basic Roleplaying livrés ensemble, au choix de l'utilisateur dans l'appli |
| v2 | Outils du MJ en solo |
| v3 | Salle de jeu |
| v4 | Plateau sur l'appareil de chacun |
| v5 | Packs importables et éditeur |

## Avec qui tu travailles

Hugo (`Hugo-Prog` sur GitHub) porte le projet. Pour Git et la CI/CD, il veut être guidé pas à pas :

- À chaque étape Git, donne les commandes exactes (création de branche, add, commit, push, Pull Request, fusion, suppression de branche) et explique chacune en une ligne.
- Montre un schéma Gitflow (bloc `mermaid` gitGraph) dès qu'on crée, fusionne ou change de branche.
- Écris en français : code commenté, messages de commit, documentation.

Cas de test réel : un paladin niveau 6 (Serment de vengeance, historique Artisan). Ni ce serment ni cet historique ne sont dans le SRD : ils passent par le contenu perso.

## Règles juridiques (non négociables)

- **Système et univers** : un système (les règles) et un univers (ambiance, vocabulaire, images) sont séparés. On ne livre que des systèmes sous licence ouverte, avec leur mention :
  - SRD 5.2.1 (CC-BY-4.0) ;
  - Fate (CC-BY 3.0) ;
  - Basic Roleplaying (ORC) ;
  - Year Zero Engine (Free Tabletop License, à confirmer pour une appli) ;
  - Cypher (Cypher Open License).
- **Univers** : les univers sont écrits par nous (fantasy, cyberpunk, apocalypse zombie, space opera), sans marque ni nom protégé. Pas de Star Wars (aucune licence), ni règles ni univers de Cyberpunk RED (politique « homebrew » : un résumé au plus).
- **Extensions à étudier** (après v1.5, licence lue avant tout ajout) : Level Up A5E (CC-BY 4.0), Black Flag (ORC), Forged in the Dark (CC-BY 3.0), Ironsworn (CC-BY 4.0), Pathfinder 2e remanié (ORC). Liste et conditions dans le cahier des charges.
- **Livres commerciaux** : jamais de texte du Manuel des joueurs, du Guide du maître ou du Manuel des monstres, même reformulé.
- **Contenu hors licence** (sous-classes, historiques, aptitudes d'un livre de l'utilisateur, pack importé) : saisi ou importé par l'utilisateur, stocké sur son appareil uniquement, jamais versionné ni partagé par l'appli. Le « pack perso » (v0.2) en est la forme : un JSON écrit par l'utilisateur, rangé dans `packs-perso/` (ignoré par Git). L'appli publiée et le dépôt sont publics : la règle « même reformulé » tient sans exception.
- **Fiches officielles** : la fiche D&D 2024 est © Wizards of the Coast, photocopie autorisée pour un usage personnel seulement. L'appli ne l'embarque pas et ne la versionne pas. Elle remplit automatiquement la fiche vierge que l'utilisateur fournit une fois, grâce à un gabarit qui donne la position de chaque champ ; sans fiche fournie, elle imprime une fiche maison de même structure. Les fiches vierges d'Hugo restent dans `fiches-vierges/`, un dossier ignoré par Git.
- **Noms** : aucune marque dans le nom de l'appli ni des univers. Formule autorisée pour le pack 5e : « compatible avec la 5e édition (règles 2024) ».
- **Salle de jeu** : pseudonymes, ni compte ni pistage, salles inactives effacées.

## Stack et architecture (décidées)

Monorepo en npm workspaces :

| Dossier | Contenu |
| --- | --- |
| `apps/web` | la PWA |
| `apps/relais` | le relais de salle, à partir de la v3 |
| `packages/moteur` | dés, formules, effets, grille, gabarits |
| `packages/evenements` | types et réducteurs du journal de salle |
| `packages/packs/5e-srd` | le pack 5e |

Technologies :

- React, TypeScript strict et Vite ; vite-plugin-pwa ; Zustand ; Dexie (IndexedDB) ; zod ; MiniSearch ; React Router ; CSS Modules ;
- PixiJS pour le plateau (v4) ; pdf-lib pour l'impression ;
- tests avec Vitest, Testing Library et Playwright ; GitHub Actions ;
- appli sur GitHub Pages (dépôt GitHub public, décision d'Hugo du 11 décembre 2026 ; workflow `.github/workflows/pages.yml`, déploiement depuis `main`), relais sur Cloudflare Workers, avec un Durable Object par salle. On ne fusionne une PR que sur une CI verte ; le dépôt public permet de l'imposer par la protection de `main` et `develop`. Qui fusionne : voir « Méthode ».

Principes :

- **Clean architecture** (détail dans `docs/architecture.md`) : des briques génériques que chaque système adapte. Couches : domaine générique (`packages/moteur`, avec les contrats que chaque système remplit), domaine d'un système (`packages/packs/*`), application (`apps/web/src/application` : cas d'usage et ports), infrastructure (`apps/web/src/infrastructure` : adaptateurs), interface (`apps/web/src/interface` : React). Les dépendances vont vers l'intérieur ; seule `apps/web/src/composition.ts` assemble tout. ESLint fait respecter ces frontières en CI.
- **Moteur générique** : fonctions pures testées, sans React. Tout ce qui est propre à un système vit dans son pack.
- **Packs** : un pack = un manifeste (licence, attribution), des données validées par zod, des formules dans un langage sûr (sans `eval`), la description de la fiche et de l'impression. Un pack livré avec l'appli peut ajouter un module TypeScript (effets de la 5e) ; un pack importé ne contient jamais de code.
- **Données** : aucune valeur dérivée n'est stockée. Un personnage, ce sont des choix et des compteurs ; le moteur recalcule le reste.
- **Hors ligne** : joueur et MJ fonctionnent toujours sans réseau ; seule la salle de jeu en a besoin.
- **Plateau (v4)** : il s'ouvre depuis la session de chacun, joueur ou MJ, sans écran partagé. Chaque appareil a sa propre caméra (suivi de son personnage, zoom, mini-carte) et sa propre vision. Le MJ choisit la carte et les points d'apparition, et valide les passages de carte (sorties). La carte continue est faite de régions voisines chargées à la volée.
- **Impression et aide-dd (v0.2, priorité d'Hugo)** : pdf-lib remplit la fiche vierge que l'utilisateur fournit, selon un gabarit (`GabaritImpression`). Le gabarit mesuré et testé est `packages/packs/5e-srd/src/impression/gabarit-fiche-dnd2024-aidedd.json` (points, origine en haut à gauche, masques blancs sur les « ... » et l'en-tête du navigateur). La fiche de Wizards n'est jamais versionnée ni livrée (`fiches-vierges/` est ignoré). Un convertisseur importe le XML du créateur d'aide-dd ; exemple réel : `docs/exemples/aide-dd-guerrier-niveau1.xml`. Le prototype fait déjà les deux (`importAideDD`, `sheetData`, `fillSheet`) : pars de son code et de `prototype/tests/check8.py`.
- **Salle de jeu (v3)** : un journal d'événements ordonné par le relais. L'appareil du MJ fait autorité sur les créatures, la carte et les informations cachées ; le joueur sur sa fiche. Les informations cachées ne quittent jamais l'appareil du MJ.
- **Schémas** : versionnés (`schemaVersion`) et accompagnés de migrations testées. Le schéma 1 du prototype est migré vers le schéma 2.

## Méthode

Gitflow : `main` (production), `develop` (intégration), `feature/*`, `release/x.y.z` et `hotfix/x.y.z`. Jamais de commit direct sur `main` ni sur `develop` : on passe par une branche, une Pull Request et une CI verte, puis on fusionne.

```mermaid
gitGraph
  commit id: "kit de démarrage"
  branch develop
  checkout develop
  branch feature/initialisation
  checkout feature/initialisation
  commit id: "chore: monorepo Vite"
  commit id: "ci: lint, tests, build"
  checkout develop
  merge feature/initialisation id: "PR fusionnée"
  branch release/0.1.0
  checkout release/0.1.0
  commit id: "chore(release): 0.1.0"
  checkout main
  merge release/0.1.0 tag: "v0.1.0"
  checkout develop
  merge release/0.1.0
```

- **Fusions** (décision d'Hugo du 17 décembre 2026, confirmée le 19) : Claude fusionne lui-même les PR vers `develop`, une fois la CI verte et sans conflit, et en rend compte à Hugo. Seul Hugo fusionne vers `main` (releases et hotfixes) : Claude prépare la PR et la lui signale.
- **Réglages GitHub** (tags, protections, Pages) : faits par Hugo. Claude ne peut pas pousser de tag depuis son environnement ; il donne la commande à Hugo. Les branches fusionnées sont supprimées automatiquement par GitHub (« Automatically delete head branches », activé le 19 décembre 2026).
- **Commits** : Conventional Commits en français, par exemple `feat(fiche): …`, `fix(moteur): …`, `docs: …`, `test: …`, `refactor: …`, `chore: …`, `ci: …`.
- **Versions** : SemVer. Chaque version a son document de périmètre dans `docs/versions/`, rédigé « à venir » au début puis complété en « bilan » à la sortie. Le README est mis à jour à chaque version.

## Ce qui existe déjà

- `prototype/` : prototype HTML autonome validé par Hugo (assistant, fiche, effets actifs, pack 5e seulement). C'est la référence fonctionnelle et visuelle du parcours joueur, pas du code à copier tel quel. Pour l'ouvrir : `cd prototype && python3 -m http.server`, puis http://127.0.0.1:8000.
- `prototype/tests/` : scénarios Playwright (Python) avec les valeurs attendues, à réécrire en tests Vitest et Playwright.
- `scripts/build_srd.py` et `scripts/fr.json` : extraction des données SRD depuis foundryvtt/dnd5e, avec les traductions françaises. Ils serviront à construire `packages/packs/5e-srd`. Mode d'emploi : `scripts/README.md`.
- `docs/prototype.md` : modèle de données, moteur de règles et d'effets, scénarios chiffrés, limites connues.

## Commandes

Node 22 (voir `.nvmrc`). À lancer à la racine du dépôt :

| Commande | Effet |
| --- | --- |
| `npm install` | installe les dépendances de tous les paquets |
| `npm run dev` | lance l'appli en développement (http://localhost:5173) |
| `npm test` | lance tous les tests Vitest |
| `npm run test:couverture` | tests avec mesure de couverture (seuil de 80 % sur le moteur et les packs) |
| `npm run lint` | ESLint (frontières d'architecture comprises) et vérification Prettier |
| `npm run format` | reformate le code avec Prettier |
| `npm run typecheck` | vérifie les types de chaque paquet |
| `npm run build` | construit la PWA dans `apps/web/dist` |
| `npm run verifier` | lint, types, tests avec couverture, build |
| `npm run e2e` | parcours du joueur dans Chromium (Playwright), sur l'appli construite ; la CI le lance après le build |

Dépendances :

- TypeScript est fixé en 6.0 : typescript-eslint ne prend pas encore en charge TypeScript 7. Dependabot ignore TypeScript 7 jusqu'à nouvel ordre ; à revoir quand typescript-eslint l'acceptera.
- `overrides` dans `package.json` force `glob` 15 sous `workbox-build` (utilisé par vite-plugin-pwa au build), pour corriger des alertes `npm audit`. À retirer quand workbox-build le fera lui-même.
- Dependabot (`.github/dependabot.yml`) propose chaque mois les mises à jour groupées, en PR vers `develop`.

## Interface

- **La direction visuelle** est `docs/direction-visuelle.md` (validée par Hugo le 20 décembre 2026). La suivre pour tout écran, et passer par les jetons de `apps/web/src/interface/styles/global.css` (aucune couleur ni espacement en dur).
- **Avant de créer ou modifier un écran**, charger la skill `interface-soignee` si elle est disponible. Prévoir les états vide, en cours, erreur et partiel ; vérifier le clavier, les contrastes et les cibles.
- **Avant un choix visuel ou une refonte**, charger la skill `design-distinctif` si elle est disponible. Montrer une maquette à Hugo avant de coder.
- **Un correctif ou un refactoring** ne change pas l'interface.
