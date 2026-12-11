# Prototype : ce qu'il fait et comment

Prototype HTML autonome (`prototype/index.html` et `prototype/data/srd.json`), validé par Hugo le 9 décembre 2026 après deux itérations. Il sert de référence fonctionnelle et visuelle pour la version React. Ce document décrit ce qu'il faut reprendre, et ce qu'il ne faut pas refaire.

## Place du prototype dans le projet multi-univers

Le prototype ne couvre que le parcours joueur et la 5e édition. Dans le projet, il se répartit ainsi :

- `derive()` devient le module de règles du pack 5e (`packages/packs/5e-srd`) ;
- les mécanismes communs (dés, formules `calc` et `evalF`, effets actifs, états, durées, concentration) passent dans `packages/moteur` ;
- les écrans de l'assistant et de la fiche deviennent génériques et lisent la description de fiche du pack.

## Parcours

1. **Mes personnages** : liste, création, import et export JSON. Un personnage d'exemple (Sire Aldric) est créé au premier lancement.
2. **Assistant de création** : séparé de la fiche, en 10 étapes. Chaque choix limite les suivants, et un changement en amont efface les choix devenus invalides. Le niveau se choisit dès la première étape, pour créer directement un personnage déjà en campagne.

| Étape | Contenu | Filtrage |
| --- | --- | --- |
| Classe | 12 classes, niveau 1 à 20 | rôle en une phrase, dé de vie, caractéristique principale |
| Sous-classe | celle du SRD, ou une sous-classe perso (nom, aptitudes par niveau, sorts toujours préparés) | n'apparaît qu'à partir du niveau de sous-classe |
| Historique | 4 du SRD, ou un historique perso (3 caractéristiques, 2 compétences, don d'origine, outil) | le bonus ne porte que sur ses 3 caractéristiques |
| Espèce | 9 espèces, avec lignée, compétence ou don au choix | — |
| Caractéristiques | tableau standard, achat de points (27) ou saisie ; bonus +2/+1 ou +1/+1/+1 ; améliorations aux niveaux 4, 8… | aucun score au-delà de 20 |
| Compétences | liste de la classe | celles déjà données par l'historique sont grisées |
| Options de classe | style de combat, Guerrier béni (sorts mineurs)… | selon la classe et le niveau |
| Équipement | équipement de départ ou or (masqué en modification) | — |
| Sorts | sorts de la classe jusqu'au niveau d'emplacement atteint ; limite de sorts préparés | sorts toujours préparés verrouillés, non comptés |
| Finaliser | nom, alignement, apparence, histoire ; résumé chiffré | — |

3. **Fiche de jeu** : en-tête, XP et montée de niveau, repos court et repos long. Elle est organisée en cartes :

- Effets et états
- Caractéristiques
- Compétences
- Combat
- Attaques
- Ressources (réserve d'Imposition des mains, Conduit divin…)
- Sorts : emplacements, « Mes sorts », changement des sorts préparés
- Aptitudes (fiche détaillée au toucher)
- Équipement et pièces
- Notes

Toutes les valeurs sont calculées. Un appui sur une valeur lance le d20 correspondant. L'allure est celle d'une feuille papier remplie au stylo bleu.

## Données (`srd.json`)

Le fichier est produit par `scripts/build_srd.py` à partir de foundryvtt/dnd5e et de `scripts/fr.json` (voir `scripts/README.md`). Chaque élément garde son nom anglais (`en`), son nom affiché (`name`) et `fr: true` si le texte est traduit ; sinon l'appli affiche un badge « VO ».

| Clé | Contenu |
| --- | --- |
| `classes[]` | `id`, `hd`, `primary`, `saves`, `skills {n, pool}`, `weapons`, `armor`, `tools`, `caster {prog, ab}`, `scales` (valeurs par niveau : sorts préparés, Conduit divin…), `features [{lvl, id}]`, `asi`, `subLvl`, `equip`, `wealth`, `subclasses [{id, features}]`, `role` |
| `species[]` | `size`, `speed`, `dark`, `traits`, `choices` (lignée, compétence, don) |
| `backgrounds[]` | `abilities` (3), `skills`, `tool`, `feat`, `equip`, `wealth` |
| `features{}` | `desc` (HTML nettoyé), `uses` (`max` sous forme de formule, `rec` lr/sr), `grants` (sorts gratuits), `choices`, `eff` (effets) |
| `feats{}` | `cat` (origin, fightingStyle, general, epicBoon), `desc`, `eff` |
| `spells{}` | `lvl`, `school`, `time`, `range`, `dur`, `v/s/m`, `conc`, `rit`, `desc`, `higher`, `cls`, `eff` (effets), `rolls` (dégâts et soins) |
| `items{}` | `k` (weapon, armor, gear, tool…), `cat`, `ac`, `dex`, `dmg`, `dt`, `props` |

Formules Foundry évaluées par un petit analyseur (`calc` et `evalF`) : `@classes.paladin.levels`, `@prof`, `@abilities.cha.mod`, `@scale.paladin.channel-divinity`, `max()`, `min()`, `floor()`, `ceil()`.

## Modèle de personnage (ce qui est stocké)

Le personnage ne contient que des choix et des compteurs, jamais une valeur dérivée.

- **Identité et création** : `name`, `cls`, `level`, `sub` (ou `customSub`), `bg` (ou `customBg`), `species` et `spChoices`, `abMethod`, `std`, `base`, `bonusMode`, `bgBonus`, `asi {niveau: {car: +n}}`, `skills`, `choices {aptitude@niveau: [ids]}`, `cantripPicks`, `prepared`, `align`, `looks`, `story`.
- **Partie en cours** : `xp`, `hpGains`, `hpAdjust`, `hp {cur, temp}`, `hdSpent`, `death {s, f}`, `exh`, `cond` (états cochés), `insp`, `slotsUsed[9]`, `uses {clé: dépensé}`, `inventory [{id?, name, q, eq}]`, `coins`, `customFeats`, `notes`.
- **Effets** : `fx` (effets actifs) et `fxLib` (modèles d'effets perso réutilisables).

`derive(c)` calcule tout le reste à chaque affichage :

- bonus de maîtrise ;
- modificateurs, sauvegardes et compétences ;
- aptitudes acquises et ressources (`max`, recharge) ;
- incantation (DD, attaque, emplacements, nombre de sorts préparés) ;
- PV max, CA, initiative, vitesse, attaques ;
- aura de protection.

## Moteur des effets actifs (demande d'Hugo du 9 décembre)

Hugo voulait qu'un sort lancé, une aptitude activée ou un état modifie tout de suite les valeurs de la fiche pendant sa durée. Exemple : Bouclier de la foi fait passer la CA de 19 à 21. La règle vaut pour tous les sorts et tous les états.

**Sources d'effets**

1. **Aptitudes passives** : effets Foundry `transfer: true`, non désactivés et non liés à une activité (par exemple Frappes radieuses). La Défense et l'Aura de protection sont déjà calculées à part.
2. **Aptitudes activables** : effets liés à une activité ou désactivés par défaut. Exemples : Arme sacrée et Sens divin (dépensent un Conduit divin), Rage.
3. **Sorts lancés** : on retient les variantes « bénéfiques pour soi » ; un sort hostile (Fléau, Immobilisation de personne) est seulement suivi pour sa durée. La variante est choisie automatiquement selon le niveau d'emplacement (Aide, Arme magique) ou par l'utilisateur (Assistance : quelle compétence).
4. **Compléments** (`FX_EXTRA`) là où Foundry ne chiffre pas l'effet :
   - Marque du chasseur et Maléfice donnent +1d6 aux dégâts du lanceur ;
   - Grande foulée, Armure de mage, Héroïsme (PV temporaires à chaque tour), Flou ;
   - Lien de protection est ciblé sur un autre par défaut ;
   - notes texte : Protection contre le mal et le bien, Protection contre la mort.
5. **États** (`COND_FX`) : les 14 états des règles 2024, chacun avec ses effets.
   - Empoisonné : désavantage aux attaques et aux tests.
   - Entravé : vitesse 0, désavantage aux attaques et aux sauvegardes de Dextérité, avantage aux attaques contre soi.
   - Paralysé, Étourdi, Inconscient : neutralisé et échec automatique aux sauvegardes de Force et de Dextérité.
   - Invisible : avantage aux attaques et à l'initiative.
   - Une immunité d'état annule l'état.
6. **Effets perso** : nom, durée, concentration, ressource consommée, CA, attaques, avantage, dégâts, sauvegardes, vitesse, PV max, attaques contre soi, résistances. Ils couvrent le contenu hors SRD (Vœu d'hostilité), les objets et les sorts lancés par un allié. Ils peuvent être gardés dans « Mes effets ».

**Clés normalisées** (extraites des `changes` Foundry par `norm_key`) :

- `ac`, `acMin`, `acBase`
- `save`, `save.<car>`, `check`, `check.<car>`, `skill.<comp>`
- `atk.mw|rw|ms|rs`, `dmg.mw|rw|ms|rs`
- `mode.save.<car>`, `mode.check.<car>`, `mode.atk`, `mode.death`, `vs` (attaques contre soi)
- `hpMax`, `init`, `speed`, `speedMult`, `move.*`, `sense.*`
- `dr`, `di`, `ci`, `wpn` (arme magique), `wpnAtk`, `crit`, `tempTurn`

Les valeurs sont un nombre, une formule ou des dés (`1d4[radiant]`, `-1d4`). La durée est en secondes.

**Règles appliquées**

- **Jets** : `rollInfo(D, spec)` renvoie le bonus fixe, les dés en plus, les sources d'avantage et de désavantage, et l'échec automatique. Avantage et désavantage s'annulent. Le choix manuel de la barre du haut compte comme une source.
- **Affichage** : une valeur modifiée est surlignée, avec ses dés en plus (« +1d4 ») et une pastille « av. » ou « dés. ». La perception passive prend ±5 en cas d'avantage ou de désavantage.
- **Concentration** : un seul effet à la fois. Un nouveau sort de concentration termine l'ancien. Après des dégâts, l'appli propose une sauvegarde de Constitution DD max(10, dégâts/2). Un état qui neutralise ou une chute à 0 PV la rompt.
- **0 PV** : l'état Inconscient est ajouté automatiquement, puis retiré dès qu'on regagne des PV.
- **Durées** : « Round suivant » retire 6 s. Un repos court retire 3 600 s. Un repos long termine tous les effets.
- **Aide** : augmente les PV max et les PV actuels du même montant. À la fin d'un effet, les PV actuels sont ramenés sous le nouveau maximum.
- **Épuisement** : −2 par niveau aux tests de d20 et −1,5 m de vitesse par niveau.

## Règles 2024 codées (à transformer en tests)

- **Maîtrise** : bonus = 2 + floor((niveau − 1) / 4) ; seuils d'XP standard.
- **Emplacements** : table du lanceur complet ; un demi-lanceur utilise la ligne `ceil(niveau / 2)`. Magie de pacte à part.
- **Repos long** : PV au maximum, tous les dés de vie récupérés, emplacements restaurés, épuisement −1.
- **Repos court** : dépense de dés de vie et ressources de repos court ; le Conduit divin regagne 1 utilisation.
- **Paladin** : change 1 sort préparé après un repos long.
- **Distances** : pieds convertis en mètres (5 ft = 1,5 m).

## Scénarios chiffrés (personnage d'exemple)

Sire Aldric est un paladin niveau 6, Serment de dévotion, humain, historique Soldat.

- Scores : For 15, Dex 10, Con 13, Int 8, Sag 12, Cha 14 au tableau standard ; bonus d'historique +2 For, +1 Con ; amélioration au niveau 4 : +1 For, +1 Cha.
- Style de combat Défense. Cotte de mailles, bouclier, épée longue. 15 200 XP, 41 PV sur 52.

| Action | Résultat attendu |
| --- | --- |
| Ouverture de la fiche | CA 19, initiative +3, PV 41/52, attaque d'épée longue +7 et 1d8+4, DD des sorts 13, emplacements 4 et 2, Imposition des mains 22/30, Conduit divin 2 |
| Bouclier de la foi sur soi | CA 21, effet « 10 min » avec concentration |
| Bénédiction | Bouclier de la foi se termine (concentration), CA 19, sauvegardes et attaques +1d4 |
| Aide au niveau 2 sur soi | PV 46/57 |
| Arme sacrée | attaque +9, Conduit divin 1 restant |
| Empoisonné | pastille « dés. » sur les attaques et les tests de caractéristique |
| 9 dégâts pendant la concentration | dialogue « sauvegarde de Constitution DD 10 » |
| Soins au niveau 2 | 4d8+2 |
| Châtiment divin gratuit | 2d8 radiants, ou 3d8 contre fiélon ou mort-vivant |
| Marque du chasseur | dégâts de l'épée 1d8+4 +1d6 force |
| Flamme sacrée au niveau 6 | 2d8 radiants, sauvegarde de Dextérité DD 13 |
| Repos long | PV 52/52, plus aucun effet |

## Import aide-dd et impression de la fiche officielle (10 décembre)

Hugo voulait mettre sa fiche à jour et l'imprimer avant sa séance du 12 décembre. Le prototype le fait :

- **Import** (« Importer depuis aide-dd (XML) » sur l'écran « Mes personnages », ou depuis « Exporter ou importer ») : `importAideDD(text)` lit le XML v0.8 et rapproche les noms français du SRD. Classe par `className` (sinon `class1`, index alphabétique anglais à partir de 1), sous-classe, espèce, historique (sinon historique perso), caractéristiques de base et bonus (`bstr`…`bcha`, mode « +1/+1/+1 » quand ils tombent sur les 3 caractéristiques de l'historique), dons (le don d'historique est ignoré, un style de combat devient l'option de classe, un don hors SRD devient une aptitude perso et l'origine de l'humain prend la valeur `@perso`), sorts (`option0..6` = sorts d'Initié à la magie, `spells0..19` = sorts de classe), armure, armes, outils, équipement, PV (`hp`, index = niveau, dé brut sans CON), PX, pièces, apparence et histoire.
- Un rapport liste ce qui est repris, ce qui devient du contenu perso et ce qui reste à vérifier, puis l'assistant s'ouvre en modification sur la première étape incomplète (ex. compétences de classe : `skillC` est ambigu).
- **Impression** (« Imprimer ma fiche » dans l'en-tête) : l'utilisateur choisit une fois sa fiche vierge (PDF), gardée dans le navigateur. `sheetData(c)` calcule les valeurs sans effets ni états en cours ; `fillSheet()` masque en blanc les « ... », « Character Name », les « 0 » et l'en-tête du navigateur, puis écrit en bleu stylo (Helvetica, WinAnsi). Les listes longues se replient et rapetissent jusqu'à 5 pt. Décalage réglable en mm si la fiche a été imprimée avec d'autres marges. Les PV actuels restent vides (crayon).
- Dans la visionneuse d'artefacts, le PDF passe par la capacité `downloads` ; ailleurs, par un lien classique.
- Gabarit : `packages/packs/5e-srd/src/impression/gabarit-fiche-dnd2024-aidedd.json`. Test : `python3 prototype/tests/check8.py <ta-fiche-vierge.pdf>` (import du XML d'exemple, puis PDF rempli de Sire Aldric dans `fiche-remplie-test.pdf`).
- Vérifié à l'œil sur la fiche d'Hugo : Sire Aldric (paladin 6) et le guerrier importé (CA 14, arc long +6 avec Archerie, Assistance et Bénédiction d'Initié à la magie).

## Limites connues et choses à ne pas refaire

**Limites à corriger dans la version React**

- Arme magique et Arme sacrée s'appliquent à toutes les armes équipées (en règle : une seule arme).
- Les textes français ont été traduits par nous depuis les données anglaises. Ils sont à remplacer par ceux du SRD 5.2.1 officiel en français, que l'environnement cloud de Claude ne pouvait pas télécharger.
- Seuls les sorts de paladin de niveau 1 et 2 et les aptitudes de paladin sont entièrement traduits ; le reste s'affiche avec un badge « VO ».

**Bugs déjà corrigés, à ne pas réintroduire**

- Un re-rendu sur l'événement `change` avalait le clic suivant : ne re-rendre que pour les listes déroulantes.
- Les sorts toujours préparés étaient comptés dans la limite des sorts préparés.
- Le bonus +1/+1/+1 ne s'appliquait pas.
- Les références Foundry `&Reference[...]` étaient tronquées (« Half » au lieu de « Half Cover »).
- Les durées d'effets Foundry ont des unités variées (secondes, minutes, rounds) : tout est converti en secondes.
