# Extraction des données SRD

`build_srd.py` lit les données SRD 5.2 du dépôt libre [foundryvtt/dnd5e](https://github.com/foundryvtt/dnd5e) (fichiers YAML de `packs/_source`). Il applique les traductions de `fr.json`, puis écrit un JSON compact.

## Lancer l'extraction

Il faut Python 3 et PyYAML (`pip install pyyaml`).

```bash
# 1. Récupérer seulement les données de Foundry (dossier ignoré par Git)
git clone --depth 1 --filter=blob:none --sparse https://github.com/foundryvtt/dnd5e.git srcdata/foundry
git -C srcdata/foundry sparse-checkout set packs/_source

# 2. Générer le JSON
python3 scripts/build_srd.py srcdata/foundry/packs/_source scripts/fr.json prototype/data/srd.json

# Option : --dump textes.txt écrit tous les textes anglais, pratique pour traduire
```

Version de Foundry utilisée pour le prototype : commit `1e7d2d89d34bae1300c884776b43b663a3260cf9` (9 décembre 2026). Pour un résultat identique : `git -C srcdata/foundry fetch --depth 1 origin <commit>` puis `git -C srcdata/foundry checkout <commit>`.

## Ce que fait le script

- **Indexation** : il indexe tous les éléments, puis construit les classes, les sous-classes du SRD, les espèces, les historiques, les dons, les aptitudes, les sorts et l'équipement.
- **Nettoyage des textes** : il retire le balisage Foundry (`@UUID`, `&Reference`, `[[/damage]]`, `@Embed`…).
- **Mécanique** : il convertit les avancements Foundry en données simples (aptitudes par niveau, choix, valeurs par niveau, utilisations et recharge, sorts gratuits).
- **Effets actifs** : il normalise les `effects[].changes` en clés courtes (voir `docs/prototype.md`), avec la durée en secondes et la ressource consommée. Il extrait aussi les jets de dégâts et de soins des sorts.
- **Traductions** : il fusionne `fr.json`, par id ou par nom anglais (`*_by_en`).

## Licence

Les données produites viennent du SRD 5.2 (CC-BY-4.0) : la mention d'attribution doit les accompagner. Seul le contenu SRD présent dans Foundry est extrait ; aucun autre livre ne doit être ajouté à `fr.json`.

## Pour la version React

Le script pourra écrire directement dans `data/srd/fr/*.json` (un fichier par type), avec un schéma zod vérifié en CI. Les textes de `fr.json` sont à remplacer progressivement par ceux du PDF officiel du SRD 5.2.1 en français.
