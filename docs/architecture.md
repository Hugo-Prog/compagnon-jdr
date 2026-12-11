# Architecture

L'appli suit une **clean architecture** : des briques génériques que chaque système de jeu adapte. Les briques (accueil, assistant, fiche, dés, impression, import, puis outils du MJ, salle de jeu et plateau) ne connaissent aucun système précis. Tout ce qui est propre à un système (la 5e, plus tard Fate ou Basic Roleplaying) vit dans son pack, qui remplit les contrats des briques.

Ajouter un système, c'est donc écrire un pack. On ne touche pas aux briques.

## Les couches

```mermaid
flowchart TB
  interface["Interface<br/>apps/web/src/interface<br/>écrans React"]
  application["Application<br/>apps/web/src/application<br/>cas d'usage et ports"]
  infrastructure["Infrastructure<br/>apps/web/src/infrastructure<br/>stockage, PDF, packs installés"]
  pack["Domaine d'un système<br/>packages/packs/&lt;système&gt;<br/>règles et données"]
  moteur["Domaine générique<br/>packages/moteur<br/>dés, formules, contrats"]
  composition["Racine de composition<br/>apps/web/src/composition.ts"]

  interface --> application
  interface --> moteur
  application --> moteur
  infrastructure -- "remplit les ports" --> application
  infrastructure --> pack
  pack -- "remplit les contrats" --> moteur
  composition --> infrastructure
  composition --> application
  composition --> interface
```

Une flèche signifie « dépend de ». Les dépendances vont toujours vers l'intérieur : le domaine ne dépend de rien, et l'interface de tout le reste sauf de l'infrastructure.

| Couche | Dossier | Rôle | Peut importer |
| --- | --- | --- | --- |
| Domaine générique | `packages/moteur` | Dés, formules, effets, grille, gabarits : des fonctions pures. Aussi les **contrats** que chaque système remplit (`SystemeDeJeu`, `ManifesteSysteme`…). | rien du dépôt |
| Journal de salle | `packages/evenements` | Types et réducteurs des événements, partagés par l'appli et le relais (v3). | `moteur` |
| Domaine d'un système | `packages/packs/<système>` | Règles, données, étapes d'assistant, fiche, gabarits d'impression, importeurs du système. | `moteur` |
| Application | `apps/web/src/application` | **Cas d'usage** génériques (lister les univers, importer un personnage, imprimer une fiche) et **ports** : les interfaces de ce dont ils ont besoin (dépôt de personnages, stockage de la fiche vierge…). | `moteur` |
| Infrastructure | `apps/web/src/infrastructure` | **Adaptateurs** qui remplissent les ports : IndexedDB avec Dexie, pdf-lib, catalogue des packs installés. | application, `moteur`, packs |
| Interface | `apps/web/src/interface` | Écrans React, état d'écran (Zustand), libellés (`i18n/`). Elle appelle les cas d'usage et affiche ce que le pack décrit. | application, `moteur` |
| Racine de composition | `apps/web/src/composition.ts` | Le seul endroit qui assemble tout : il choisit les adaptateurs et les passe aux cas d'usage. | tout |

## Qui fait respecter les règles

ESLint, dans `eslint.config.js`. Chaque couche a sa liste d'importations interdites, par exemple :

- le moteur ne peut pas importer React ;
- un écran ne peut pas importer un pack ;
- un cas d'usage ne peut pas importer Dexie.

Une infraction fait échouer `npm run lint`, donc la CI : la PR ne peut pas être fusionnée.

## Une brique, de bout en bout

Exemple de la v0.1, « lister les univers à l'accueil » :

1. **Contrat** (`moteur`) : `SystemeDeJeu` expose un `manifeste` (nom, licence, mention d'attribution).
2. **Pack** (`packs/5e-srd`) : `systeme5e` remplit ce contrat pour la 5e.
3. **Port** (`application/ports`) : `CatalogueSystemes` dit « j'ai besoin de la liste des systèmes installés ».
4. **Cas d'usage** (`application/cas-usage`) : `listerUnivers(catalogue)` renvoie les manifestes triés.
5. **Adaptateur** (`infrastructure`) : `cataloguePacksLivres` remplit le port avec les packs livrés. En v5, un second adaptateur y ajoutera les packs importés.
6. **Composition** : `composition.ts` passe l'adaptateur au cas d'usage.
7. **Interface** : l'écran affiche le résultat, sans savoir qu'il s'agit de la 5e.

Les prochaines briques suivent le même chemin. En v0.2, par exemple, le contrat `SystemeDeJeu` gagne :

- `calculerFiche` ;
- `etapesAssistant` ;
- `importeurs` ;
- `impression` : les fiches officielles que le système sait remplir, et un **plan d'impression** (masquer, écrire, cocher…) que l'infrastructure exécute avec pdf-lib. Le pack ne touche jamais au PDF.

Le pack 5e les remplit, et les cas d'usage `importerPersonnage` et `imprimerFiche` restent génériques.

## Exemple prévu : les dés 3D (v1.0)

Le moteur tire le résultat et en donne le détail, dé par dé (`Jet`). L'animation 3D est un composant de l'interface : elle reçoit ce détail et fait rouler les dés jusqu'à ces valeurs, sans jamais décider du résultat. C'est ce qui permet, en v3, de montrer le même jet sur tous les écrans d'une salle. Le module 3D, plus lourd, n'est chargé qu'au premier lancer.

## Deux sortes de packs

- **Pack livré avec l'appli** (5e, puis Fate et Basic Roleplaying) : il remplit les contrats avec du TypeScript, pour les règles trop riches pour des données, comme les effets de la 5e.
- **Pack importé** (v5) : uniquement des données validées par schéma, sans code. Un adaptateur générique les transformera en `SystemeDeJeu`.

Les contrats ne sont pas imaginés à l'avance : ils grandissent avec chaque brique et seront revus quand Fate et Basic Roleplaying arriveront (v1.5). Le cahier des charges le prévoit : les abstractions sont tirées des packs réels.

## Tests

- **Domaine** (`moteur`, packs) : tests Vitest de fonctions pures, au moins 80 % de couverture, vérifiés en CI.
- **Application** : chaque cas d'usage se teste avec un faux adaptateur, sans navigateur ni base de données.
- **Interface** : Testing Library, avec des données factices. Un écran ne connaît aucun pack, même dans ses tests.
- **Parcours complets** : Playwright, à partir de la v0.2.
