# Données du pack 5e

Ces fichiers JSON contiennent les règles du System Reference Document 5.2.1 utiles à l'appli : classes, sous-classes, espèces, historiques, dons, aptitudes, sorts et objets.

**Ne pas les modifier à la main.** Ils sont produits par `scripts/build_srd.py` (mode d'emploi : `scripts/README.md`) :

```bash
python3 scripts/build_srd.py srcdata/foundry/packs/_source scripts/fr.json srcdata/srd.json --pack packages/packs/5e-srd/donnees
```

| Fichier | Contenu | Forme |
| --- | --- | --- |
| `classes.json` | 12 classes et leurs sous-classes du SRD | liste |
| `especes.json` | 9 espèces | liste |
| `historiques.json` | 4 historiques | liste |
| `aptitudes.json` | aptitudes de classe, de sous-classe et d'espèce, avec leurs options | dictionnaire par identifiant |
| `dons.json` | dons d'origine, généraux, styles de combat, faveurs épiques | dictionnaire par identifiant |
| `sorts.json` | 339 sorts | dictionnaire par identifiant |
| `objets.json` | armes, armures et équipement de départ | dictionnaire par identifiant |

Chaque fichier a son schéma zod dans `src/donnees/schemas.ts`. La CI les valide (`src/donnees/donnees.test.ts`), avec deux contrôles de plus : chaque identifiant cité existe, et chaque formule passe l'analyseur du moteur.

## Origine

- **Données structurées** : dépôt libre [foundryvtt/dnd5e](https://github.com/foundryvtt/dnd5e), commit `1e7d2d89d34bae1300c884776b43b663a3260cf9`. Seul le contenu du SRD y est extrait.
- **Traductions** : `scripts/fr.json`, à remplacer peu à peu par les textes de la version française officielle du SRD 5.2.1.
- **Version du SRD** : les données de Foundry suivent le SRD 5.2. Elles ont été vérifiées le 10 décembre 2026 contre le PDF officiel du SRD 5.2.1 : armes, armures, classes (dé de vie, caractéristiques, sauvegardes, compétences, équipement en or), espèces, historiques, dons, et niveau, école et classes des 339 sorts. Écarts corrigés par le script :
  - **Arcane Vigor** retiré : ce sort n'est pas dans le SRD 5.2.1 ;
  - **Liberté de mouvement** : ajouté à la liste du barde ;
  - **compétences** du barde (3), du rôdeur (3) et du roublard (4, avec Investigation) : le script lisait celles du multiclassage.
- **Pas encore dans les données** : la botte d'arme (Mastery) de chaque arme. Elle viendra avec les attaques de la fiche.

## Licence

Données sous licence Creative Commons Attribution 4.0 International (CC-BY-4.0) :

This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.

Ces données ne contiennent aucun texte des livres commerciaux.
