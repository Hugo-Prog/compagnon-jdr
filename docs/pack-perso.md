# Pack perso : mode d'emploi

Un pack perso ajoute à un univers le contenu de **tes propres livres** : espèces, sous-classes, historiques, dons, aptitudes, sorts, objets et options de classe qui ne sont pas sous licence ouverte. Il est stocké sur ton appareil seulement : l'appli ne le livre pas, ne l'envoie nulle part, et il n'entre jamais dans Git.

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

## Forme du fichier (5e, format 2)

Le fichier est un JSON. Toute clé qui commence par `_` est un commentaire, ignoré à l'import (`"_aide": "…"`). Un fichier au format 1 (v0.2) reste lu tel quel : le format 2 n'ajoute que des clés facultatives.

```json
{
  "$schema": "./schema-pack-perso-5e-srd.json",
  "format": "compagnon-jdr/pack-perso",
  "version": 2,
  "systeme": "5e-srd",
  "id": "mes-livres",
  "nom": "Mes livres",
  "description": "",
  "especes": [],
  "sousClasses": [],
  "historiques": [],
  "aptitudes": {},
  "dons": {},
  "sorts": {},
  "objets": {},
  "optionsDeClasse": []
}
```

| Clé | Rôle |
| --- | --- |
| `$schema` | Facultatif : le schéma JSON (bouton **Télécharger le schéma**), rangé à côté du fichier. Ton éditeur (VS Code…) propose alors les clés et les valeurs et souligne les erreurs, sans réseau. L'appli ignore cette clé. |
| `format`, `version` | Toujours `"compagnon-jdr/pack-perso"`, et `2` (ou `1` pour un ancien fichier). |
| `systeme` | `"5e-srd"`. |
| `id` | Identifiant du pack : minuscules, chiffres et tirets (`mes-livres`). |
| `nom`, `description` | Ce que l'appli affiche. |

Les familles sont toutes facultatives. `aptitudes`, `dons`, `sorts` et `objets` sont des dictionnaires : la clé (`"lueur-du-veilleur"`) est l'identifiant de l'élément, que les autres éléments utilisent pour y faire référence. **Un identifiant ne sert qu'une fois dans tout le pack**, toutes familles confondues.

Les champs `texte` et `description` peuvent rester vides : tu peux coller tes textes dans l'appli (page **Voir le contenu**).

Les distances s'écrivent en **mètres**, multiples de 1,5 (9 m, 18 m) ; l'appli les convertit.

### Références

Partout où un élément en désigne un autre (l'aptitude d'une sous-classe, un sort, le don d'un historique, un objet, une classe), tu peux écrire au choix :

- l'identifiant d'un élément du pack (`"lueur-du-veilleur"`) ;
- l'identifiant d'un élément du SRD (`"phbsplAid0000000"`) ;
- le nom exact, en français ou en anglais, sans tenir compte des accents ni des majuscules (`"Bouclier de la foi"`, `"Shield of Faith"`).

Si plusieurs éléments du SRD portent le même nom, l'appli le signale et donne leurs identifiants : écris alors l'identifiant.

### `especes`

```json
{
  "id": "mon-espece",
  "nom": "…",
  "description": "",
  "resume": "Une ligne pour l'assistant.",
  "tailles": ["petite", "moyenne"],
  "vitesse": 9,
  "visionDansLeNoir": 18,
  "traits": ["mon-trait"],
  "choix": [
    { "nom": "Lignée", "parmi": ["lignee-a", "lignee-b"] },
    { "nom": "Sens aiguisés", "competences": ["perception", "survie"] }
  ]
}
```

- `tailles` : `petite`, `moyenne` (`tres-petite`, `grande`). Avec deux tailles, l'assistant fait choisir.
- `vitesse`, `visionDansLeNoir` : en mètres (`0` ou absent : pas de vision dans le noir).
- `traits` : des aptitudes du pack ou du SRD, acquises dès la création.
- `choix` : une option `parmi` des aptitudes (une lignée, un héritage…), ou des `competences` (une liste, ou `"toutes"`). `nombre` vaut 1 par défaut. L'assistant les propose à l'étape de l'espèce.

### `aptitudes`

```json
"mon-aptitude": {
  "nom": "…",
  "texte": "",
  "utilisations": { "max": "@prof", "recuperation": "repos-long" },
  "apports": [{ "type": "bonus", "cible": "ca", "valeur": 1, "si": "avec-bouclier" }],
  "sorts": [{ "niveau": 3, "sorts": ["Lumière"], "gratuit": { "nombre": 1, "recuperation": "repos-long" } }],
  "choix": [{ "niveau": 3, "nombre": 1, "parmi": ["option-a", "option-b"] }],
  "echelles": { "des": { "3": "1d8", "10": "1d10" } }
}
```

- `texte` : du texte brut. Une ligne vide (`\n\n`) commence un nouveau paragraphe. Le HTML n'est pas interprété : il s'affiche tel quel.
- `utilisations` : `max` est un nombre ou une formule du langage sûr (`@prof`, `@abilities.cha.mod`, `max(1, @abilities.cha.mod)`, `@scale.<aptitude>.<clé>`) ; `recuperation` vaut `repos-long` ou `repos-court`.
- `apports` : les effets permanents chiffrés (voir plus bas).
- `sorts` : des sorts toujours préparés à partir d'un niveau (`0` : dès la création), avec des lancements gratuits facultatifs.
- `choix` : des options à choisir à un niveau, parmi des aptitudes ou des dons. L'assistant les propose pour les aptitudes de classe et de sous-classe.
- `echelles` : des valeurs par niveau de classe, lues par les formules : `@scale.mon-aptitude.des`.

### Apports (effets permanents)

Une aptitude ou un don peut décrire ses effets permanents : la fiche les calcule. Ce qui dépend de la situation (avantage, réaction, effet d'une durée limitée) reste dans le texte, en attendant les effets actifs de la v1.0.

| `type` | Champs | Exemple |
| --- | --- | --- |
| `bonus` | `cible`, `valeur` (nombre ou formule ; des dés pour des dégâts ; des mètres pour la vitesse), `si` facultatif | `{ "type": "bonus", "cible": "vitesse", "valeur": 3, "si": "sans-armure-lourde" }` |
| `maitrise` | `genre` (`competence`, `expertise`, `sauvegarde`, `outil`, `arme`, `armure`), puis `valeurs` (d'office) et/ou `parmi` + `nombre` (au choix) | `{ "type": "maitrise", "genre": "competence", "parmi": ["escamotage", "medecine"], "nombre": 1 }` |
| `caracteristique` | `parmi`, `valeur` (1 par défaut), `max` (20 par défaut) | `{ "type": "caracteristique", "parmi": ["dex", "sag"] }` |
| `vision-dans-le-noir` | `portee` en mètres | `{ "type": "vision-dans-le-noir", "portee": 18 }` |
| `resistance` | `degats` | `{ "type": "resistance", "degats": ["feu", "froid"] }` |

- **Cibles de bonus** : `ca`, `vitesse`, `initiative`, `pv-par-niveau`, `sauvegardes`, `sauvegarde:<carac>` (`sauvegarde:sag`), `competence:<compétence>` (`competence:perception`), `attaque:corps-a-corps`, `attaque:distance`, `degats:corps-a-corps`, `degats:distance`.
- **Conditions** (`si`) : `sans-armure`, `sans-armure-lourde`, `avec-armure`, `avec-bouclier`.
- **Maîtrises d'armes** : `simples`, `guerre`. **D'armures** : `legeres`, `intermediaires`, `lourdes`, `boucliers`. **D'outils** : texte libre.
- **Types de dégâts** : acide, contondant, feu, force, foudre, froid, necrotique, perforant, poison, psychique, radiant, tonnerre, tranchant.

### `sousClasses`

```json
{
  "id": "mon-serment",
  "classe": "paladin",
  "nom": "…",
  "description": "",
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
  "description": "",
  "caracteristiques": ["for", "con", "int"],
  "competences": ["athletisme", "investigation"],
  "outil": { "auChoix": "artisan" },
  "don": "Doué",
  "equipement": { "objets": [{ "objet": "Livre", "quantite": 1 }], "or": 10 },
  "richesse": 50
}
```

- `caracteristiques` : trois parmi `for`, `dex`, `con`, `int`, `sag`, `cha`.
- `competences` : deux noms français, accents facultatifs : acrobaties, arcanes, athletisme, discretion, dressage, escamotage, histoire, intimidation, intuition, investigation, medecine, nature, perception, persuasion, religion, representation, survie, tromperie.
- `outil` : un texte libre, ou un outil au choix : `{ "auChoix": "artisan" }` (ou `musique`, `jeu`).
- `don` : le don d'origine, du pack ou du SRD.
- `equipement` (facultatif) : l'option A, des objets du pack ou du SRD et des pièces d'or. `richesse` : l'option B, en po (50 par défaut).

### `dons`

```json
"mon-don": {
  "nom": "…",
  "categorie": "general",
  "prerequis": "Niveau 4+",
  "repetable": false,
  "texte": "",
  "apports": [{ "type": "caracteristique", "parmi": ["for", "con"] }]
}
```

`categorie` : `origine`, `general`, `style-de-combat` ou `faveur-epique`. `utilisations` et `apports` sont possibles, comme pour une aptitude. Un style de combat du pack rejoint d'office les choix de style de combat des classes.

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
  "texte": "",
  "niveauxSuperieurs": ""
}
```

`ecole` : abjuration, divination, enchantement, evocation, illusion, invocation, necromancie ou transmutation.

### `objets`

```json
"mon-arme": { "type": "arme", "nom": "…", "categorie": "guerre-corps-a-corps", "degats": "1d8", "typeDegats": "tranchant", "proprietes": ["polyvalente"] },
"mon-armure": { "type": "armure", "nom": "…", "categorie": "intermediaire", "ca": 14, "dexMax": 2 },
"mon-objet": { "type": "equipement", "nom": "…", "texte": "" }
```

- `type` : `arme`, `armure`, `equipement`, `outil`, `consommable`, `contenant` ou `tresor`.
- Arme : `categorie` (`simple-corps-a-corps`, `simple-distance`, `guerre-corps-a-corps`, `guerre-distance`), `degats`, `typeDegats`, `proprietes` (allonge, chargement, deux-mains, finesse, lancer, legere, lourde, munitions, polyvalente).
- Armure : `categorie` (`legere`, `intermediaire`, `lourde`, `bouclier`), `ca` (le bonus pour un bouclier), `dexMax` (plafond du modificateur de Dextérité ; absent : sans plafond).

### `optionsDeClasse`

```json
[{ "aptitude": "Manifestations occultes", "options": ["ma-manifestation", "mon-autre-option"] }]
```

Des options qui rejoignent le choix d'une aptitude existante, du SRD ou du pack : manifestations occultes, options de métamagie, manœuvres… `options` désigne des aptitudes ou des dons. L'assistant les propose avec celles du SRD.

## Ce que fait l'appli du pack

- À l'import, elle vérifie la forme, puis chaque référence, et refuse le fichier entier s'il y a une erreur : rien n'est enregistré à moitié.
- Elle garde le fichier tel quel dans IndexedDB (table `packsPerso`) et le revérifie à chaque lecture. Un pack devenu illisible (après un changement de format) est signalé, pas supprimé.
- À chaque import, elle demande au navigateur de protéger son stockage, pour qu'il ne l'efface pas s'il manque de place. La page dit si c'est accordé ; sinon, garde ton fichier pour pouvoir le réimporter.
- Avant une suppression, elle liste les personnages qui utilisent le pack.
- Les éléments du pack rejoignent ceux du SRD avec un identifiant `perso:<pack>:<id>`, qui leur donne le badge « perso ».
- Ils servent à l'assistant, à la fiche, à l'impression et à l'import aide-dd. L'export JSON d'un personnage avertit s'il fait référence à un pack perso.
- **Apports** : le calcul de la fiche les applique (CA, vitesse, maîtrises, expertise, caractéristiques…). Ceux « au choix » se règlent à l'étape **Options** de l'assistant. « Mon personnage » et la fiche imprimée montrent aussi la vision dans le noir, les résistances et les outils.

## Règle juridique

Le contenu d'un livre commercial ne doit jamais entrer dans le dépôt, même reformulé. Ton pack reste dans `packs-perso/` (ignoré par Git) ou ailleurs sur ton appareil, et dans l'IndexedDB de ton navigateur. Ne le joins pas à une issue ni à une Pull Request.
