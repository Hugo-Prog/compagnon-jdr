# Extraction des données SRD

`build_srd.py` lit les données SRD 5.2 du dépôt libre [foundryvtt/dnd5e](https://github.com/foundryvtt/dnd5e) (fichiers YAML de `packs/_source`). Il applique les traductions de `fr.json`, puis écrit un JSON compact.

## Lancer l'extraction

Il faut Python 3 et PyYAML (`pip install pyyaml`).

```bash
# 1. Récupérer seulement les données de Foundry (dossier ignoré par Git)
git clone --depth 1 --filter=blob:none --sparse https://github.com/foundryvtt/dnd5e.git srcdata/foundry
git -C srcdata/foundry sparse-checkout set packs/_source

# 2. Générer les données du pack 5e (un fichier par famille)
python3 scripts/build_srd.py srcdata/foundry/packs/_source scripts/fr.json srcdata/srd.json --pack packages/packs/5e-srd/donnees

# Option : --dump textes.txt écrit tous les textes anglais, pratique pour traduire
```

Le premier argument de sortie (`srcdata/srd.json`) est le fichier unique au format du prototype. Le prototype garde ses données d'origine (`prototype/data/srd.json`) : ne l'écrase pas, c'est la référence validée.

Version de Foundry utilisée pour le prototype et le pack : commit `1e7d2d89d34bae1300c884776b43b663a3260cf9` (9 décembre 2026). Pour un résultat identique : `git -C srcdata/foundry fetch --depth 1 origin <commit>` puis `git -C srcdata/foundry checkout <commit>`.

## Ce que fait le script

- **Indexation** : il indexe tous les éléments, puis construit les classes, les sous-classes du SRD, les espèces, les historiques, les dons, les aptitudes, les sorts et l'équipement.
- **Nettoyage des textes** : il retire le balisage Foundry (`@UUID`, `&Reference`, `[[/damage]]`, `@Embed`…).
- **Écarts avec le SRD 5.2.1** : `HORS_SRD_521` retire ce qui n'est pas dans le PDF 5.2.1 (Arcane Vigor) ; les listes de sorts sont corrigées (Liberté de mouvement pour le barde) ; les maîtrises de multiclassage sont ignorées.
- **Mécanique** : il convertit les avancements Foundry en données simples (aptitudes par niveau, choix, valeurs par niveau, utilisations et recharge, sorts gratuits).
- **Valeurs par niveau** : celles des classes (`@scale.paladin.channel-divinity`) et celles portées par une aptitude (`@scale.action-surge.uses`, champ `scale` de l'aptitude). Un identifiant vide dans Foundry est déduit du nom, comme le fait Foundry (« Rages » → `rages`). Les dés gardent leurs faces d'un palier à l'autre (`1d6`, `2d6`…).
- **Effets actifs** : il normalise les `effects[].changes` en clés courtes (voir `docs/prototype.md`), avec la durée en secondes et la ressource consommée. Il extrait aussi les jets de dégâts et de soins des sorts.
- **Traductions** : il fusionne `fr.json`, par id ou par nom anglais (`*_by_en`).

## Licence

Les données produites viennent du SRD 5.2 (CC-BY-4.0) : la mention d'attribution doit les accompagner. Seul le contenu SRD présent dans Foundry est extrait ; aucun autre livre ne doit être ajouté à `fr.json`.

## Dans le monorepo

Avec `--pack`, le script écrit un fichier par famille dans `packages/packs/5e-srd/donnees/`, une entrée par ligne pour des diffs lisibles. Les schémas zod (`packages/packs/5e-srd/src/donnees/schemas.ts`) les valident en CI. Les textes de `fr.json` sont à remplacer progressivement par ceux du PDF officiel du SRD 5.2.1 en français.

Corrections par rapport aux données du prototype :

- trois valeurs par niveau sans identifiant dans Foundry manquaient : nombre de rages du barbare, déplacement sans armure du moine, ennemi juré du rôdeur (le prototype les lisait à 0) ;
- les valeurs portées par une aptitude manquaient : Fougue (Action Surge), Inflexible, Frappe brutale, recharge de l'Inspiration bardique, Forme sauvage, Étincelle divine, Aide de la terre ;
- l'attaque sournoise valait `d6`, puis `2`, `3`… : elle vaut désormais `1d6`, `2d6`, `3d6`….
