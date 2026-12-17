# Pack perso : mode d'emploi

Un pack perso ajoute à un univers le contenu de **tes propres livres** : sous-classes, historiques, dons, aptitudes et sorts qui ne sont pas sous licence ouverte. Il est stocké sur ton appareil seulement : l'appli ne le livre pas, ne l'envoie nulle part, et il n'entre jamais dans Git.

C'est la seule façon d'utiliser dans l'appli un contenu hors SRD, par exemple le Serment de vengeance ou l'historique Artisan. Le texte vient de toi, depuis tes livres : l'appli et ce dépôt n'en contiennent aucun.

## En bref

1. Dans l'appli : univers, puis **Joueur**, puis **Mes packs perso**, puis **Télécharger le modèle**.
2. Range le fichier dans `packs-perso/` à la racine du dépôt (ce dossier est ignoré par Git), ou n'importe où sur ton appareil.
3. Remplace l'exemple inventé par ton contenu.
4. Choisis le fichier avec **Importer un pack perso**. Si quelque chose ne va pas, l'appli liste chaque erreur avec son chemin, par exemple `sousClasses.0.aptitudes.1.niveau : Entrée invalide : nombre attendu`. Sinon, elle montre un **aperçu** (contenu, changements, personnages concernés) : rien n'est enregistré avant **Importer**.
5. Relis le pack avec **Voir le contenu** : chaque élément se déplie. Une recherche (nom, détail ou texte, accents facultatifs), un filtre par famille et un filtre « sans texte » aident à s'y retrouver dans un gros pack.
   - **Coller le texte de mon livre** : tu peux laisser les champs `texte` (et `description`) vides dans le fichier, puis coller chaque texte dans l'appli. Il est rangé avec le pack, dans le navigateur, et **survit à un réimport du même pack** : tu peux corriger le fichier sans perdre tes textes. Le badge « texte collé » le signale ; **Revenir au texte du fichier** l'oublie.
   - **Télécharger mon fichier** rend le fichier avec les textes collés : c'est une sauvegarde complète, à garder sur ton ordinateur (hors du dépôt).
6. Pour corriger ou compléter le pack, modifie le fichier et réimporte-le : un pack de même `id` remplace l'ancien. L'aperçu liste les éléments ajoutés, modifiés et retirés, et prévient si un personnage utilise un élément retiré.

Garde ton fichier **hors du clone du dépôt** (par exemple dans tes Documents) : aucun `git add` ne pourra alors l'embarquer. **Télécharger mon fichier** rend le fichier importé, pour le retrouver sur un autre appareil.

Le modèle est aussi dans le dépôt : `packages/packs/5e-srd/src/pack-perso/modele-pack-perso.json`. Ses noms sont inventés et ne contiennent aucun texte de livre.

## Forme du fichier (5e, version 1)

Le fichier est un JSON. Toute clé qui commence par `_` est un commentaire, ignoré à l'import (`"_aide": "…"`).

```json
{
  "format": "compagnon-jdr/pack-perso",
  "version": 1,
  "systeme": "5e-srd",
  "id": "mes-livres",
  "nom": "Mes livres",
  "description": "",
  "aptitudes": {},
  "sousClasses": [],
  "historiques": [],
  "dons": {},
  "sorts": {}
}
```

| Clé | Rôle |
| --- | --- |
| `format`, `version` | Toujours `"compagnon-jdr/pack-perso"` et `1`. |
| `systeme` | `"5e-srd"`. |
| `id` | Identifiant du pack : minuscules, chiffres et tirets (`mes-livres`). |
| `nom`, `description` | Ce que l'appli affiche. |

Les familles sont toutes facultatives. `aptitudes`, `dons` et `sorts` sont des dictionnaires : la clé (`"lueur-du-veilleur"`) est l'identifiant de l'élément, que les autres éléments du pack utilisent pour y faire référence.

### Références

Partout où un élément en désigne un autre (l'aptitude d'une sous-classe, un sort, le don d'un historique, un objet, une classe), tu peux écrire au choix :

- l'identifiant d'un élément du pack (`"lueur-du-veilleur"`) ;
- l'identifiant d'un élément du SRD (`"phbsplAid0000000"`) ;
- le nom exact, en français ou en anglais, sans tenir compte des accents ni des majuscules (`"Bouclier de la foi"`, `"Shield of Faith"`).

Si plusieurs éléments du SRD portent le même nom, l'appli le signale et donne leurs identifiants : écris alors l'identifiant.

### `aptitudes`

```json
"mon-aptitude": {
  "nom": "…",
  "texte": "…",
  "utilisations": { "max": "@prof", "recuperation": "repos-long" }
}
```

- `texte` : du texte brut. Une ligne vide (`\n\n`) commence un nouveau paragraphe. Le HTML n'est pas interprété : il s'affiche tel quel.
- `utilisations` (facultatif) : `max` est un nombre ou une formule du langage sûr (`@prof`, `@abilities.cha.mod`, `max(1, @abilities.cha.mod)`) ; `recuperation` vaut `repos-long` ou `repos-court`.

### `sousClasses`

```json
{
  "id": "mon-serment",
  "classe": "paladin",
  "nom": "…",
  "description": "…",
  "aptitudes": [{ "niveau": 3, "aptitude": "mon-aptitude" }],
  "sorts": [{ "niveau": 3, "sorts": ["Bouclier de la foi", "…"] }]
}
```

- `classe` : une classe du SRD, par son identifiant (`barbarian`, `bard`, `cleric`, `druid`, `fighter`, `monk`, `paladin`, `ranger`, `rogue`, `sorcerer`, `warlock`, `wizard`) ou par son nom.
- `sorts` : les sorts toujours préparés, par niveau de classe. Comme dans le SRD, ils passent par une aptitude « Sorts : <nom de la sous-classe> » que l'appli crée elle-même.

### `historiques`

```json
{
  "id": "mon-historique",
  "nom": "…",
  "description": "…",
  "caracteristiques": ["for", "con", "int"],
  "competences": ["athletisme", "investigation"],
  "outil": "…",
  "don": "Doué",
  "equipement": { "objets": [{ "objet": "Livre", "quantite": 1 }], "or": 10 },
  "richesse": 50
}
```

- `caracteristiques` : trois parmi `for`, `dex`, `con`, `int`, `sag`, `cha`.
- `competences` : deux noms français, accents facultatifs : acrobaties, arcanes, athletisme, discretion, dressage, escamotage, histoire, intimidation, intuition, investigation, medecine, nature, perception, persuasion, religion, representation, survie, tromperie.
- `outil` : texte libre.
- `don` : le don d'origine, du pack ou du SRD.
- `equipement` (facultatif) : l'option A, des objets du SRD et des pièces d'or. `richesse` : l'option B, en po (50 par défaut).

### `dons`

```json
"mon-don": { "nom": "…", "categorie": "origine", "prerequis": "", "texte": "…" }
```

`categorie` : `origine`, `general`, `style-de-combat` ou `faveur-epique`. `utilisations` est possible, comme pour une aptitude.

### `sorts`

```json
"mon-sort": {
  "nom": "…",
  "niveau": 1,
  "ecole": "evocation",
  "classes": ["paladin"],
  "incantation": "1 action",
  "portee": "18 m",
  "duree": "Instantanée",
  "composantes": { "verbale": true, "somatique": true, "materielle": "" },
  "concentration": false,
  "rituel": false,
  "texte": "…",
  "niveauxSuperieurs": ""
}
```

`ecole` : abjuration, divination, enchantement, evocation, illusion, invocation, necromancie ou transmutation.

## Ce que fait l'appli du pack

- À l'import, elle vérifie la forme, puis chaque référence, et refuse le fichier entier s'il y a une erreur : rien n'est enregistré à moitié.
- Elle garde le fichier tel quel dans IndexedDB (table `packsPerso`) et le revérifie à chaque lecture. Un pack devenu illisible (après un changement de format) est signalé, pas supprimé.
- À chaque import, elle demande au navigateur de protéger son stockage, pour qu'il ne l'efface pas s'il manque de place. La page dit si c'est accordé ; sinon, garde ton fichier pour pouvoir le réimporter.
- Avant une suppression, elle liste les personnages qui utilisent le pack.
- Les éléments du pack rejoignent ceux du SRD avec un identifiant `perso:<pack>:<id>`, qui leur donne le badge « perso ».
- Ils servent à l'assistant, à la fiche, à l'impression et à l'import aide-dd. L'export JSON d'un personnage avertit s'il fait référence à un pack perso.
- Le format 2 (v0.3.0 : espèces, options de classe, objets, apports chiffrés, choix) est décrit dans `docs/versions/v0.3.0.md`.

## Règle juridique

Le contenu d'un livre commercial ne doit jamais entrer dans le dépôt, même reformulé. Ton pack reste dans `packs-perso/` (ignoré par Git) ou ailleurs sur ton appareil, et dans l'IndexedDB de ton navigateur. Ne le joins pas à une issue ni à une Pull Request.
