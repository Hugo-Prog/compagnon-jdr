# Compagnon JdR

Compagnon gratuit, en français, pour jouer au jeu de rôle dans plusieurs univers : on choisit un univers, puis son rôle (joueur ou maître du jeu).

- **Joueur** : assistant de création et fiche de personnage interactive, hors ligne.
- **Maître du jeu** : campagnes, rencontres, initiative, puis salle de jeu partagée et plateau.

Premier système : la 5e édition, règles 2024 (SRD 5.2.1). Projet non officiel, non affilié aux éditeurs des jeux pris en charge.

**État** : version 0.3.0, le contenu de ses propres livres au complet (décembre 2026). L'appli est en ligne : https://hugo-prog.github.io/compagnon-jdr/

Pour la 5e édition, côté joueur :

- **Importer** son personnage depuis le créateur d'aide-dd (XML), depuis le prototype ou depuis un export de l'appli (JSON).
- **Le compléter et le faire évoluer** avec l'assistant : classe, sous-classe, historique, espèce, caractéristiques, compétences, options, équipement, sorts. Monter de niveau, c'est changer le niveau puis compléter ce que l'assistant signale.
- **Ajouter le contenu de ses propres livres** avec un « pack perso » : espèces, sous-classes, historiques, dons, sorts, objets, options de classe, et leurs effets chiffrés (bonus, maîtrises, caractéristiques, vision dans le noir, résistances), que la fiche calcule. On prépare un fichier JSON (modèle et schéma fournis pour l'éditeur de texte), on voit un aperçu avant l'import, puis on colle les textes de son livre dans l'appli. Tout reste sur l'appareil : l'appli ne le publie jamais.
- **Consulter « Mon personnage »** : la fiche calculée, avec l'XP, l'inventaire, les pièces et les notes modifiables.
- **Imprimer sa fiche** : sur la fiche vierge qu'on fournit une fois (gardée sur l'appareil), ou sur la fiche maison de l'appli.
- **Exporter** son personnage en JSON, pour le garder ou le passer sur un autre appareil.

Tout marche hors ligne après la première visite. Sur téléphone, « Ajouter à l'écran d'accueil » installe l'appli. Les personnages restent dans le navigateur de l'appareil : exporte-les pour les garder.

La fiche de jeu interactive, les effets, les dés et le compendium arrivent en version 1.0. Le détail de chaque version est dans `docs/versions/`, le cahier des charges dans `docs/`, le prototype du parcours joueur dans `prototype/`.

## Développer

Il faut Node 22 (voir `.nvmrc`).

```bash
npm install
npm run dev
```

`npm run verifier` lance lint, types, tests et build. `npm run e2e` lance le parcours du joueur dans Chromium (Playwright), sur l'appli construite, mode hors ligne compris ; la CI le lance après le build. L'architecture est décrite dans `docs/architecture.md`.

## Licences

- Code : MIT (voir `LICENSE`).
- Police d'écriture des fiches imprimées : Caveat, © 2014 The Caveat Project Authors, sous SIL Open Font License 1.1 (voir `apps/web/public/polices/caveat/OFL.txt`).
- Chaque système est livré avec sa propre licence et sa mention d'attribution. Le pack 5e est sous CC-BY-4.0 (voir `prototype/data/LICENSE-SRD.md`) :

This work includes material from the System Reference Document 5.2 ("SRD 5.2") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.
