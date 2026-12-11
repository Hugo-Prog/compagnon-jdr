# Compagnon JdR

Compagnon gratuit, en français, pour jouer au jeu de rôle dans plusieurs univers : on choisit un univers, puis son rôle (joueur ou maître du jeu).

- **Joueur** : assistant de création et fiche de personnage interactive, hors ligne.
- **Maître du jeu** : campagnes, rencontres, initiative, puis salle de jeu partagée et plateau.

Premier système : la 5e édition, règles 2024 (SRD 5.2.1). Projet non officiel, non affilié aux éditeurs des jeux pris en charge.

**État** : version 0.1.0, le socle (10 décembre 2026).

- **Accueil** : on choisit l'univers puis le rôle, et ces choix sont retenus.
- **Dés et formules** : le moteur lance les dés et calcule les formules.
- **Règles de base de la 5e** : premières règles, testées avec les chiffres du prototype.

Rien n'est encore jouable : la version 0.2 apportera l'import depuis le créateur d'aide-dd, la mise à jour du personnage et l'impression de sa fiche. Le détail de chaque version est dans `docs/versions/`, le cahier des charges dans `docs/`, le prototype du parcours joueur dans `prototype/`.

## Développer

Il faut Node 22 (voir `.nvmrc`).

```bash
npm install
npm run dev
```

`npm run verifier` lance tout ce que vérifie la CI : lint, types, tests et build. L'architecture est décrite dans `docs/architecture.md`.

## Licences

- Code : MIT (voir `LICENSE`).
- Police d'écriture des fiches imprimées : Caveat, © 2014 The Caveat Project Authors, sous SIL Open Font License 1.1 (voir `apps/web/public/polices/caveat/OFL.txt`).
- Chaque système est livré avec sa propre licence et sa mention d'attribution. Le pack 5e est sous CC-BY-4.0 (voir `prototype/data/LICENSE-SRD.md`) :

This work includes material from the System Reference Document 5.2 ("SRD 5.2") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.
