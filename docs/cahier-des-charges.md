# Cahier des charges — Compagnon de jeu de rôle multi-univers

10 décembre 2026

> Né d'un export du doc en ligne « Cahier des charges — Compagnon de jeu de rôle multi-univers » (10 décembre 2026). Depuis le 10 décembre 2026, **ce fichier du dépôt fait référence** : il est mis à jour par Pull Request, avec les décisions prises en cours de route. Le doc en ligne n'est plus tenu à jour.

## Résumé et objectifs

L'application devient un compagnon de jeu de rôle multi-univers : on choisit un univers, puis son rôle (joueur ou maître du jeu), et toute la suite s'adapte. C'est une PWA gratuite, en français, qui marche hors ligne pour le joueur. Le premier univers livré est la 5e édition (règles 2024), avec le contenu du SRD 5.2.1 ; les autres arrivent sous forme de « packs de système ».

Chaque table choisit ce qu'elle passe au numérique, et peut changer d'avis en cours de campagne sans rien perdre :

| Niveau d'usage | Numérique | Reste physique | Réseau |
| --- | --- | --- | --- |
| Fiche seule | fiche de personnage, calculs, ressources, impression | dés, carte, figurines, MJ | aucun |
| Fiche et dés | fiche, jets de dés (ou saisie de ses dés physiques) | carte, figurines, MJ | aucun |
| Table numérique | fiche, dés, outils du MJ, salle de jeu partagée, plateau | ce que la table veut garder | connexion pour la salle de jeu |

Objectifs mesurables :

1. Créer un personnage de niveau 1 complet en moins de 15 minutes, sans connaître les règles.
2. Jouer une séance entière depuis sa fiche, hors ligne, sans papier.
3. Côté MJ, préparer une rencontre (créatures, nombre, carte) en moins de 5 minutes et la lancer d'un geste.
4. En salle de jeu, voir un jet, des dégâts ou un état chez tous les participants en moins d'une demi-seconde, et reprendre sans perte après une coupure.
5. Imprimer une fiche lisible de 2 à 3 pages A4, au format de l'univers choisi.
6. Ajouter un nouvel univers sans toucher au code de l'appli, avec un simple pack de données.

Hors périmètre :

- la reproduction des livres commerciaux (Manuel des joueurs, Guide du maître, Manuel des monstres complets) ;
- la vente de contenu ;
- la voix et la vidéo, que Discord fait déjà très bien ;
- toute dépendance obligatoire à une IA.

Nom de code provisoire : « Compagnon JdR ». Le nom définitif reste générique : sans « D&D », « Donjons et Dragons », « Star Wars » ni aucune autre marque.

## Parcours

L'appli s'ouvre sur le choix de l'univers, puis du rôle ; le joueur arrive sur ses personnages, le MJ sur ses campagnes.

![parcours · univers, rôle, puis joueur ou MJ, reliés par la salle de jeu](images/parcours.png)

La salle de jeu n'est qu'une option : en « fiche seule » ou « fiche et dés », joueur et MJ restent chacun sur leur appareil, hors ligne. Le choix d'univers et de rôle est retenu, pour qu'une séance ordinaire ouvre directement la bonne fiche.

## Retours challengés et propositions

Chaque idée du retour est gardée ; plusieurs changent de forme pour rester faisables, légales et agréables à la table.

| Idée | Ce qui coince | Proposition |
| --- | --- | --- |
| Choisir un univers existant (D&D, Cyberpunk, Star Wars, zombies…) | Tous les univers n'ont pas de licence ouverte : Star Wars n'en a aucune, Cyberpunk RED interdit de reprendre ses règles. Un univers et un système de règles sont deux choses différentes. | Séparer le système (règles sous licence ouverte) de l'univers (ambiance, vocabulaire, images, textes originaux). Livrer des systèmes ouverts (5e SRD, Fate, BRP, Year Zero…) et des univers génériques originaux : fantasy, cyberpunk, apocalypse zombie, space opera. |
| Plusieurs systèmes au choix | Un seul second système ne prouve pas que le moteur est générique pour tous les styles de jeu. | Fate et Basic Roleplaying livrés tous les deux en v1.5 ; chaque joueur ou MJ choisit son système dans l'appli, à l'écran d'accueil. |
| Fournir les manuels pendant le développement | Seuls les textes sous licence ouverte peuvent entrer dans le dépôt et dans l'appli. | Les packs livrés ne contiennent que du contenu ouvert, avec leur mention de licence. Un manuel acheté sert à créer un pack personnel, stocké sur ton appareil. |
| Importer des règles soi-même | Un PDF de règles ne devient pas tout seul un moteur fiable : formules, exceptions, tables. | Un format de pack déclaratif (données, formules sûres, mise en page de fiche), un éditeur guidé, et en option un import assisté par IA qui propose un brouillon à vérifier. |
| Scénarios générés | Une IA générative demande un serveur, un coût par requête et un compte, à l'opposé de « gratuit et sans compte ». | Des générateurs hors ligne à base de tables aléatoires (accroches, PNJ, lieux, rencontres). Plus tard, une IA en option avec la clé API du MJ. |
| Règles du MJ et manuel des monstres | Le Guide du maître et le Manuel des monstres 2024 ne sont pas libres. | Les règles de MJ et les monstres présents dans le SRD 5.2.1, plus les créatures que le MJ saisit lui-même. |
| Lancers du MJ qui modifient les fiches des joueurs | Un dégât appliqué par erreur, une résistance oubliée ou une connexion qui saute peuvent fausser la partie. | Le MJ fait autorité sur les créatures, le joueur sur sa fiche. Les dégâts arrivent pré-calculés (résistances comprises), s'appliquent d'un geste et s'annulent. Un réglage de table permet l'application automatique. |
| Tout le monde relié dans une salle de jeu | Il faut un serveur, ce qui contredit le « sans serveur, sans compte » du MVP. | Un relais minimal, sans compte : une salle = un code ou un QR code, des pseudonymes, des données effacées après la campagne. Fiche et outils du MJ marchent toujours hors ligne. |
| Plateau sur l'appareil de chacun | Un écran de téléphone est petit : voir toute la carte, viser une case et déplacer son jeton au doigt demande une interface pensée pour ça. Beaucoup de systèmes se jouent aussi sans grille. | Chacun ouvre le plateau depuis sa session, joueur ou MJ, avec sa propre caméra : elle suit son personnage, zoome au pincement, montre le chemin et son coût avant de valider un déplacement. Une mini-carte situe le groupe. Plateau optionnel selon le système et la séance. |
| Le MJ choisit la carte et les points d'apparition | Le passage d'une carte à l'autre doit rester sous le contrôle du MJ, sans casser le rythme. | Le MJ dessine des sorties sur la carte. Quand un joueur en atteint une, le MJ reçoit une alerte, choisit la carte suivante et les points d'apparition, puis bascule tout le monde d'un geste. |
| Carte infinie qui continue au bord | Une carte ne peut continuer que si son contenu existe quelque part : il faut la dessiner ou la générer. | Étape 1 : une carte continue faite de régions que le MJ assemble bord à bord ; la caméra glisse d'une région à l'autre et charge la suivante à la volée. Étape 2 : une génération de terrain à partir de tuiles libres et d'une graine commune, pour que tout le monde voie la même chose. |
| Gabarits de sorts et portées | Chaque système compte les cases et les diagonales à sa façon. | Règles de grille déclarées par le pack : taille de case, diagonales, formes de gabarit, règle de couverture des cases. |
| Imprimer sa fiche à jour au format officiel | La fiche officielle est protégée : sa mention autorise la photocopie pour un usage personnel. L'appli ne peut donc pas embarquer le dessin. | L'utilisateur fournit une fois sa fiche vierge (PDF). L'appli connaît l'emplacement de chaque champ et la remplit toute seule, comme le créateur d'aide-dd : fiche officielle à jour, pour son usage personnel. Sans fiche fournie, une fiche maison de même structure. |
| Échanger avec aide-dd | Beaucoup de joueurs ont déjà leur personnage sur le créateur d'aide-dd. | Import du fichier XML d'aide-dd : classe, espèce, historique, caractéristiques, dons, armes et pièces sont repris ; ce qui n'est pas dans le SRD devient du contenu perso. |
| Mode hors ligne avec seulement sa fiche | Rien : c'est le socle. | Conservé tel quel : la fiche ne dépend jamais du réseau ni de la salle de jeu. |

### Innovations proposées

- **Dés 3D** : un jet roule à l'écran, avec de vrais rebonds, avant d'afficher le résultat tiré par le moteur ; chacun choisit le thème de ses dés.
- **Dés physiques saisis** : on lance ses vrais dés, on tape « 14 », l'appli ajoute modificateurs et avantage. Le plaisir des dés reste, les calculs disparaissent.
- **Demandes de jet ciblées** : le MJ envoie « Perception DD 15 » à certains joueurs, qui reçoivent un bouton déjà réglé. Le MJ voit qui réussit sans dévoiler le DD.
- **Jets secrets** : le MJ teste en silence avec les valeurs passives des joueurs, sans alerter la table.
- **Issues préparées** : dans le scénario, un jet prévu porte ses issues par seuil (« moins de 10 », « 10 à 14 », « 15 et plus »). L'issue s'affiche au MJ dès le résultat.
- **Écran du MJ vivant** : CA, PV, perception passive et états de chaque joueur, à jour en direct.
- **État des créatures pour les joueurs** : ils voient « blessé » ou « en sang », jamais les PV exacts.
- **Journal de partie** : jets, dégâts et événements horodatés ; en fin de séance, un résumé « précédemment » prêt pour la suivante.
- **Documents à distribuer** : le MJ pousse une image, une lettre ou une carte sur les écrans des joueurs.
- **Reprise après coupure** : un téléphone sorti de veille retrouve la salle et l'état exact de la partie.
- **Annuler** : toute action du MJ ou d'un joueur s'annule pendant quelques secondes.

## Cadre juridique et sources de contenu

L'appli ne livre que des règles sous licence ouverte ; tout le reste est saisi ou importé par l'utilisateur et reste sur son appareil. Les livres commerciaux ne sont jamais recopiés, même reformulés ligne à ligne.

Un univers et un système de règles se séparent : un pack de système porte les règles (sous licence), un univers porte l'ambiance, le vocabulaire et les illustrations, écrits par nous.

| Système | Licence | Ce que l'appli peut livrer |
| --- | --- | --- |
| 5e édition, règles 2024 | [SRD 5.2.1](https://www.dndbeyond.com/srd), CC-BY-4.0 | Règles, classes, sorts, objets, monstres et règles de MJ du SRD, avec attribution. Jamais le nom « D&D » dans le titre. |
| Fate Core, Accelerated, Condensed | [CC-BY 3.0](https://fate-srd.com/official-licensing-fate/cc) | Le SRD complet, avec la mention d'attribution d'Evil Hat. |
| Basic Roleplaying, moteur de Chaosium (base de L'Appel de Cthulhu) | [ORC](https://chaosium.com/orclicense) | Le texte du moteur universel, avec la mention ORC et le crédit « Powered by BRP ». Bon socle pour le moderne, l'horreur et les zombies. |
| Year Zero Engine (Alien, Mutant…) | [Free Tabletop License](https://freeleaguepublishing.com/wp-content/uploads/2023/11/Year-Zero-Engine-License-Agreement.pdf) | Le SRD seulement. La licence vise l'imprimé, le PDF et les modules de table virtuelle, pas les jeux vidéo : à confirmer pour une appli. |
| Cypher System | [Cypher Open License](https://col.montecookgames.com/), contrat avec Monte Cook Games | Le document de référence du Cypher, après lecture du contrat. |
| Level Up Advanced 5th Edition (EN Publishing) | A5E SRD, CC-BY 4.0 (voir l'[annonce d'EN Publishing](https://enpublishingrpg.com/blogs/news/the-future-of-level-up-advanced-5e), à confirmer sur le site officiel) | Une extension compatible 5e : sous-classes, historiques, dons, sorts et créatures en plus du SRD, réécrits par l'éditeur. Étude de licence avant tout ajout. |
| Black Flag Roleplaying, Tales of the Valiant (Kobold Press) | [Black Flag Reference Document](https://koboldpress.com/?p=47386), ORC (à confirmer) | Une autre extension compatible 5e. Le document cite aussi le SRD de Wizards : les deux mentions seraient à afficher. Étude de licence avant tout ajout. |
| Forged in the Dark (moteur de Blades in the Dark) | [SRD](https://bladesinthedark.com/node/33), CC-BY 3.0 | Le SRD seulement, avec la mention de John Harper. Ni le nom « Blades in the Dark » dans un titre, ni la ville de Doskvol, ses PNJ, illustrations ou cartes. |
| Ironsworn, Starforged (Shawn Tomkin) | [Licence](https://tomkinpress.com/pages/licensing), CC-BY 4.0 pour le guide de référence et les tables d'oracles | Le texte sous CC-BY 4.0 seulement ; le livre complet de Starforged est sous licence non commerciale et partage à l'identique. Bon candidat pour le jeu en solo. |
| Pathfinder 2e, version remaniée (Paizo) | ORC (voir [Player Core](https://paizo.com/products/btq02ej2)) | Les règles des livres remaniés (Player Core, GM Core, Monster Core), jamais le monde de Golarion ni les noms réservés par Paizo. Système lourd : à étudier après la v1.5. |
| Daggerheart | [DPCGL](https://darringtonpress.com/license) | Le SRD, mais la licence peut être modifiée par l'éditeur : à garder pour plus tard. |
| Cyberpunk RED | [Homebrew Content Policy](https://rtalsoriangames.com/homebrew-content-policy/), pas de licence ouverte | Ni ses règles, ni son univers (Night City, ses corporations, ses gangs, ses personnages) : la politique ne permet qu'un résumé des règles. Redemandé par Hugo le 10 décembre 2026 et écarté pour cette raison. L'univers cyberpunk de l'appli est écrit par nous, sur un système ouvert (Fate, BRP ou Forged in the Dark). |
| Star Wars | Aucune licence, propriété de Lucasfilm | Rien. Un univers « space opera » original sur un système ouvert. |
| Contenu importé par l'utilisateur | Sous sa responsabilité | Stocké sur son appareil, jamais publié ni partagé par l'appli. L'export d'un pack porte un avertissement. |

Autres points juridiques :

- **Fiches officielles** : la fiche D&D 2024 porte « TM & © 2024 Wizards of the Coast LLC. Permission is granted to photocopy this document for personal use. » L'appli n'embarque donc pas ce dessin. Elle remplit toute seule la fiche vierge que l'utilisateur fournit une fois, pour son usage personnel, grâce à un gabarit qui situe chaque champ ; sans fiche fournie, elle imprime une fiche maison de même structure.
- **Marques** : aucun nom de jeu ni logo d'éditeur dans le nom de l'appli ou des univers. Les formules descriptives restent permises quand la licence le dit (« compatible avec la 5e édition (règles 2024) »).
- **Salle de jeu** : seules des données de partie et des pseudonymes transitent ; ni compte, ni e-mail, ni pistage. Les salles inactives s'effacent (durée à fixer), avec une mention d'information RGPD dans l'appli.
- **IA en option** : la clé API reste sur l'appareil du MJ ; aucun texte protégé n'est envoyé par l'appli.

Mention d'attribution du pack 5e (texte anglais de référence, à reprendre dans la version française exacte de la page de licence du PDF FR) :

> This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.

Licences du dépôt : le code sous MIT ; chaque pack dans son dossier `packs/<système>/` avec sa propre licence et sa mention.

Sources : [page officielle du SRD](https://dndbeyond.com/srd), [Politique des contenus de fans](https://company.wizards.com/en/legal/fancontentpolicy), et les pages de licence liées dans le tableau.

## Utilisateurs cibles

Le joueur débutant reste la priorité de la v1 ; le maître du jeu devient la cible des versions suivantes, car c'est lui qui fait entrer toute une table dans l'appli.

| Persona | Situation | Ce qu'il attend |
| --- | --- | --- |
| Joueur débutant | Première partie, ne connaît pas les règles, n'a pas le livre | Être guidé pas à pas, comprendre chaque chiffre de sa fiche |
| Joueur régulier | Joue chaque semaine, a le manuel en papier | Une fiche rapide à tenir à jour sur téléphone, son contenu perso saisi une fois |
| MJ débutant | Prépare sa première campagne | Des rencontres prêtes à lancer, les règles et les monstres à portée de main, des demandes de jet simples |
| MJ expérimenté | Mène plusieurs campagnes | Gagner du temps : initiative, PV des créatures, issues préparées, plateau |
| Table autour d'une vraie table | Joue en présentiel avec figurines et dés | Chacun sa fiche sur téléphone, et le plateau en option sur ce même téléphone |
| Table à distance | Joue en ligne, souvent avec Discord pour la voix | Une table entièrement numérique : salle de jeu, dés partagés, plateau |

Terrain de test : une table de joueurs réelle, qui teste chaque version ; un de ses joueurs a relu le projet et proposé le passage au multi-univers.

## Périmètre fonctionnel

Le MVP reste le joueur hors ligne (v1.0), construit dès le départ sur le socle multi-systèmes. Le premier livrable (v0.2) en avance une partie : les données du SRD, le calcul de la fiche et l'assistant, sans les effets, parce que l'import aide-dd et l'impression en ont besoin. Les outils du MJ, la salle de jeu et le plateau arrivent ensuite, chacun utilisable sans les suivants.

| Module | Contenu | Version |
| --- | --- | --- |
| Socle multi-systèmes | Accueil « univers puis rôle », packs de système, moteur de règles générique, pack 5e (SRD 5.2.1) | v0.1 (accueil, moteur), v0.2 (données SRD), v1.0 (complet) |
| Compendium | Règles, classes, espèces, historiques, dons, sorts, équipement, états, glossaire ; recherche plein texte et filtres | v1.0 |
| Assistant de création | Séparé de la fiche ; chaque choix filtre les suivants ; création directe à tout niveau ; sous-classes et historiques perso | v0.2 (mode modification, saisie perso minimale), v1.0 (confort de création) |
| Fiche de jeu | Valeurs toutes calculées ; effets actifs des sorts, aptitudes et états ; ressources, repos, montée de niveau | v1.0 |
| Dés | Jets numériques, avantage et désavantage, saisie des dés physiques, formules libres, historique ; dés 3D animés avec physique et thèmes de dés au choix | v1.0 |
| Impression | Remplissage automatique de la fiche officielle vierge fournie par l'utilisateur (usage personnel), gardée sur son appareil ; gabarit calibré sur l'impression A4 du créateur d'aide-dd, décalage réglable en mm ; fiche maison de même structure sinon | v0.2 (premier livrable, fiche maison comprise) |
| Échange avec aide-dd | Import du fichier XML du créateur d'aide-dd, puis l'assistant fait compléter ce qui manque ; export vers ce format à étudier | v0.2 (premier livrable) |
| Export et import JSON | Sauvegarde d'un personnage en JSON versionné ; import d'un export du prototype (migration du schéma 1 vers le schéma 2) | v0.2 |
| Pack perso | Fichier JSON écrit par l'utilisateur à partir de ses propres livres (sous-classes, historiques, dons, sorts), validé par schéma, importé dans le stockage de l'appareil ; jamais livré, versionné ni partagé par l'appli | v0.2 (données, sans éditeur), v0.3 (format 2 complet, aperçu avant import, contenu relisible), v5 (éditeur guidé) |
| Mode débutant | Aide contextuelle sur chaque champ de la fiche et chaque étape de l'assistant | v1.0 |
| Systèmes au choix | Fate et Basic Roleplaying livrés ensemble, choisis par l'utilisateur dans l'appli ; preuve que le moteur est générique | v1.5 |
| Outils du MJ | Campagnes, scènes, PNJ, jets prévus avec leurs issues, bestiaire du SRD 5.2.1 (environ 300 créatures, extraites et vérifiées comme les sorts), rencontres avec difficulté estimée, initiative et PV des créatures, générateurs aléatoires | v2 |
| Salle de jeu | Code ou QR code, pseudonymes, demandes de jet, dégâts et états appliqués, journal de partie, documents distribués, reprise après coupure | v3 |
| Plateau | Sur l'appareil de chacun, caméra individuelle ; cartes choisies par le MJ, sorties et points d'apparition ; jetons, cases atteignables, portées, gabarits, vision par personnage, brouillard, zones déclencheurs | v4 |
| Carte continue | Régions assemblées bord à bord et chargées à la volée ; plus tard, terrain généré à partir de tuiles libres | v4 puis plus tard |
| Packs ouverts à tous | Import et validation de packs, éditeur guidé, export | v5 |
| Packs d'extension sous licence ouverte | Contenu compatible 5e en plus du SRD (Level Up, Black Flag) et autres systèmes ouverts (Forged in the Dark, Ironsworn), chacun avec sa mention | Après étude des licences, au plus tôt après la v1.5 |
| IA en option | Brouillon de scénario, import assisté d'un pack, avec la clé API de l'utilisateur | Plus tard |
| Synchronisation | Retrouver ses personnages sur un autre appareil | Plus tard |

## User stories du MVP

Les stories US-01 à US-20 couvrent le joueur (v1.0) ; US-21 à US-47 couvrent le multi-univers, le MJ, la salle de jeu et le plateau. Chacune est terminée quand tous ses critères passent en test automatisé.

Certaines arrivent plus tôt, avec le socle et le premier livrable :

- **v0.1** : une première version d'US-21 et US-22 (accueil « univers puis rôle »).
- **v0.2** : US-14 (export et import JSON), US-16 et US-17 (assistant), US-18 (saisie minimale du contenu perso), US-25 (impression, fiche maison comprise), US-32 (import aide-dd) et US-50 (pack perso).

| ID | En tant que joueur, je veux… | Critères d'acceptation |
| --- | --- | --- |
| US-01 | chercher un sort ou une règle par un mot, pour le lire en pleine partie | Résultats dès 2 caractères ; recherche insensible aux accents et à la casse ; moins de 200 ms hors ligne |
| US-02 | filtrer les sorts par niveau, école, classe, rituel, concentration | Filtres combinables ; nombre de résultats affiché ; filtres mémorisés |
| US-03 | comparer les classes en langage simple avant de choisir | Pour chaque classe : dé de vie, caractéristique principale, maîtrises, rôle en une phrase |
| US-04 | choisir mon historique et mon espèce | L'historique applique +2/+1 ou +1/+1/+1 sur ses 3 caractéristiques, son don d'origine, 2 compétences, 1 outil, son équipement ou 50 po ; aucun score au-delà de 20 |
| US-05 | déterminer mes caractéristiques | Tableau standard 15-14-13-12-10-8 ; achat de 27 points (scores 8 à 15) avec compteur ; tirage 4d6 en gardant les 3 meilleurs, jets affichés |
| US-06 | appliquer des dégâts ou des soins en saisissant un montant | Les dégâts entament d'abord les PV temporaires ; PV bornés entre 0 et le max ; à 0 PV, les jets contre la mort apparaissent |
| US-07 | faire un repos long en un appui | PV au maximum, tous les dés de vie récupérés, emplacements restaurés, épuisement réduit de 1, PV temporaires retirés ; confirmation avant d'appliquer |
| US-08 | dépenser des dés de vie pendant un repos court | Un dé à la fois : jet + modificateur de Constitution ajouté aux PV ; compteur de dés restants |
| US-09 | ajouter ou retirer des pièces par type | PC, PA, PE, PO, PP ; total converti en po affiché ; aucune valeur négative |
| US-10 | passer en mode partie | Seuls les champs qui bougent en jeu restent modifiables ; zones tactiles d'au moins 44 px |
| US-11 | lancer un jet en touchant une compétence ou une sauvegarde | d20 + modificateur ; avantage et désavantage ; 20 et 1 naturels signalés |
| US-12 | être prévenu quand j'ai assez d'XP pour monter de niveau | Bandeau « niveau N disponible » au franchissement du seuil ; l'assistant montre ce que le niveau apporte |
| US-13 | activer le mode débutant | Une icône d'aide sur chaque champ ouvre 2 à 3 phrases d'explication ; activable et désactivable à tout moment |
| US-14 | exporter et importer mon personnage | JSON avec numéro de version du schéma ; un fichier invalide est refusé avec un message clair, sans rien écraser |
| US-15 | utiliser l'appli sans réseau | Après la première visite, tout fonctionne en mode avion, compendium compris |

Cinq stories ajoutées après le test du premier prototype, le 9 décembre 2026 :

| ID | En tant que joueur, je veux… | Critères d'acceptation |
| --- | --- | --- |
| US-16 | créer directement mon personnage déjà en campagne, par exemple au niveau 6 | Le niveau se choisit dès la première étape ; aptitudes, emplacements et nombre de sorts suivent ce niveau ; PV calculés à la moyenne et ajustables |
| US-17 | que chaque choix limite les suivants | Seules les options compatibles sont proposées : sous-classes de la classe, compétences de sa liste, bonus limité aux 3 caractéristiques de l'historique, sorts de la classe aux niveaux accessibles ; un changement en amont efface les choix devenus invalides |
| US-18 | saisir une sous-classe ou un historique de mon manuel absent du SRD (Serment de vengeance, Artisan) | Nom, aptitudes par niveau et sorts toujours préparés saisis une fois ; ils apparaissent dans la fiche avec un badge « perso » ; rien n'est partagé |
| US-19 | voir tous les sorts de ma classe et changer mes sorts préparés | Liste par niveau, limite affichée, sorts toujours préparés verrouillés, rappel de la règle de la classe (paladin : un sort après un repos long) |
| US-20 | lire le détail d'un sort ou d'une aptitude en pleine partie | Un appui ouvre incantation, portée, composantes, durée, description et effet aux niveaux supérieurs ; depuis le sort, dépenser un emplacement ou un lancement gratuit |

Stories ajoutées le 10 décembre 2026, après le retour d'un ami de la table :

| ID | Version | En tant que…, je veux… | Critères d'acceptation |
| --- | --- | --- | --- |
| US-21 | v1.0 | joueur ou MJ, choisir l'univers au premier écran | Les systèmes installés s'affichent avec leur licence ; le dernier utilisé est présélectionné ; un appui suffit |
| US-22 | v1.0 | choisir mon rôle, joueur ou maître du jeu | Le rôle est retenu par univers et se change à tout moment ; joueur mène à mes personnages, MJ à mes campagnes |
| US-23 | v1.0 | choisir le niveau d'usage de ma table | Fiche seule : boutons de dés masqués ; fiche et dés : jets actifs ; table numérique : accès à la salle de jeu et au plateau |
| US-24 | v1.0 | saisir le résultat de mes dés physiques | Après un appui sur une compétence, je tape le résultat (deux d20 en cas d'avantage) ; le total s'affiche avec ses modificateurs |
| US-25 | v0.2 | imprimer ma fiche à jour au format officiel, pour mon usage | Je fournis une fois ma fiche vierge (PDF) ; l'appli remplit tous les champs (identité, caractéristiques, compétences, attaques, capacités, sorts préparés, équipement, pièces) ; les PV actuels restent vides pour le crayon ; sans fiche fournie, une fiche maison de même structure |
| US-26 | v1.5 | choisir mon système dans l'appli | 5e, Fate et Basic Roleplaying au choix ; assistant, fiche, dés et impression marchent pour chacun, sans écran spécifique à un système |
| US-27 | v2 | MJ, créer une campagne et ses scènes | Scène = notes, lieux, PNJ, rencontres, jets prévus et cartes ; tout marche hors ligne et s'exporte |
| US-28 | v2 | MJ, préparer un jet avec ses issues | Chaque issue a un seuil ; au résultat, l'issue correspondante s'affiche ; je peux aussi décider librement |
| US-29 | v2 | MJ, créer une rencontre depuis le bestiaire | Choix des créatures et du nombre ; difficulté estimée selon le niveau et la taille du groupe ; lancement en un geste |
| US-30 | v2 | MJ, suivre l'initiative et les créatures | Ordre d'initiative automatique, tour courant mis en avant, PV et états de chaque créature modifiables d'un geste |
| US-31 | v2 | MJ, générer des idées hors ligne | Tables aléatoires d'accroches, de PNJ, de lieux et de rencontres, filtrées par univers ; résultat ajoutable à une scène |
| US-32 | v0.2 | importer mon personnage depuis aide-dd | Le fichier XML du créateur d'aide-dd crée un personnage : classe, niveau, espèce, historique, caractéristiques et bonus, dons, sorts choisis, armes, armure, outils, PV, équipement, pièces ; ce qui n'est pas dans le SRD devient du contenu perso, signalé à l'import |
| US-33 | v3 | joueur, rejoindre la salle du MJ sans compte | Code à 6 caractères ou QR code ; pseudonyme et personnage choisis ; entrée en moins de 30 s |
| US-34 | v3 | joueur, répondre à une demande de jet | La demande arrive avec un bouton déjà réglé (modificateurs, avantage) ou la saisie de mon dé ; le résultat part au MJ |
| US-35 | v3 | MJ, attaquer un joueur depuis la fiche d'une créature | Jet contre la CA du joueur ; si touché, les dégâts arrivent sur sa fiche, résistances comprises ; il valide ou annule |
| US-36 | v3 | joueur, attaquer une créature | Le MJ voit le jet et la CA cachée aux joueurs ; il applique les dégâts d'un geste ; les joueurs voient « blessé » ou « en sang » |
| US-37 | v3 | tous, suivre le journal et reprendre après une coupure | Jets, dégâts, états horodatés ; un appareil reconnecté retrouve l'état exact en moins de 5 s |
| US-38 | v4 | tous, ouvrir le plateau depuis ma propre session | Joueur ou MJ, sur mon téléphone ou mon ordinateur ; ma caméra suit mon personnage, zoome au pincement ; une mini-carte situe le groupe ; aucun écran partagé nécessaire |
| US-39 | v4 | joueur, déplacer mon personnage dans l'espace | Hors combat, déplacement libre ; en combat, pendant mon tour et dans la limite de ma vitesse ; le chemin et son coût s'affichent avant validation ; tous voient le mouvement en moins de 500 ms |
| US-40 | v4 | joueur, voir ce que j'atteins | Cases atteignables selon ma vitesse et le terrain difficile ; portée de l'arme ou du sort choisi en surbrillance ; cibles à portée mises en avant |
| US-41 | v4 | poser un gabarit de zone | Sphère, cube, cône, ligne, cylindre ou émanation ; cases et créatures touchées en surbrillance chez tous ; jets de sauvegarde demandés aux cibles |
| US-42 | v5 | importer ou créer un pack de système | Fichier validé par schéma, sans code exécutable ; erreurs expliquées ligne par ligne ; éditeur guidé pour les caractéristiques, compétences, formules et la fiche |
| US-43 | v4 | MJ, choisir la carte et faire apparaître les joueurs | Je choisis la carte de la scène et place des points d'apparition ; les jetons des joueurs y apparaissent ; je peux faire apparaître des créatures en temps réel |
| US-44 | v4 | MJ, faire passer le groupe d'une carte à l'autre | Un joueur qui atteint une sortie me déclenche une alerte ; je choisis la carte suivante et les points d'apparition ; tout le monde bascule d'un geste |
| US-45 | v4 | MJ, déclencher des événements selon les déplacements | Zones déclencheurs dessinées sur la carte (piège, embuscade, découverte) ; un jeton qui y entre m'alerte ou envoie une demande de jet au joueur concerné |
| US-46 | v4 | joueur, ne voir que ce que mon personnage voit | Ligne de vue bloquée par les murs dessinés, vision dans le noir et lumière selon le pack ; le MJ voit toute la carte et peut révéler des zones |
| US-47 | v4 | tous, explorer une carte continue | Le MJ assemble des régions bord à bord ; au bord d'une région, la caméra continue et la région voisine se charge sans coupure |

Stories ajoutées le 10 décembre 2026, à la demande d'Hugo :

| ID | Version | En tant que…, je veux… | Critères d'acceptation |
| --- | --- | --- | --- |
| US-48 | v1.0 | joueur ou MJ, voir mes dés rouler à l'écran avant le résultat | Dés 3D avec physique (rebonds, ombres) qui s'arrêtent sur le résultat tiré par le moteur, jamais décidé par la physique ; environ 1,5 s, un appui passe l'animation ; réglage pour la couper, coupée aussi quand l'appareil demande moins d'animations ; aucune animation pour la saisie des dés physiques ni en « fiche seule » ; module 3D chargé au premier lancer seulement, hors ligne ensuite. En salle de jeu (v3), chacun voit le même jet rouler sur son écran. |
| US-49 | v1.0 | joueur ou MJ, choisir mes dés parmi une liste de thèmes | Une dizaine de thèmes au départ (couleurs, matières comme le métal, la pierre, le bois ou le verre, couleur des chiffres), dessinés par nous, sans modèle commercial ni marque ; choix retenu sur l'appareil ; aperçu avant de choisir. En salle de jeu (v3), les autres voient mes dés. Plus tard : d'autres thèmes et un éditeur. |
| US-50 | v0.2 | joueur ou MJ, importer mon pack perso tiré de mes propres livres | Un fichier JSON que j'écris (sous-classes, historiques, dons, sorts), validé par schéma avec des erreurs expliquées ; stocké sur mon appareil seulement, jamais publié ni versionné ; ses éléments apparaissent dans l'assistant et la fiche avec un badge « perso » ; un modèle de fichier vide et documenté est fourni, sans aucun texte d'un livre |

## Règles métier à implémenter

Les règles se rangent en deux étages : un socle commun à tous les systèmes, puis ce que chaque pack déclare.

### Socle commun à tous les systèmes

| Sujet | Règle |
| --- | --- |
| Notation des dés | `NdX+M`, garder les meilleurs ou les pires (`2d20kh1`), dés qui explosent, réserves de dés comptées en succès, dés Fate (`4dF`), d100 ; tirage aléatoire côté appareil du lanceur, ou saisie du dé physique |
| Formules | Langage d'expressions sûr (arithmétique, `min`, `max`, `floor`, références `@carac.for.mod`) ; aucun code exécutable dans un pack importé |
| Effets actifs | Un effet modifie des valeurs nommées (ajout, remplacement, avantage) pendant une durée en rounds, minutes ou jusqu'au repos ; concentration et fin automatique gérées par le moteur |
| Autorité en salle de jeu | Le joueur décide pour sa fiche, le MJ pour les créatures et la carte ; une modification venue de l'autre camp est une proposition, validée d'un geste ou automatiquement selon le réglage de la table |
| Grille | Déclarée par le pack : taille de case (5e : 1,5 m), coût des diagonales (5e : une case), terrain difficile, aucune grille possible |
| Gabarits | Formes sphère, cube, cylindre, cône, ligne, émanation ; origine sur une intersection ou une case selon le pack ; règle de couverture des cases paramétrable |
| Cartes | Le MJ choisit la carte et les points d'apparition ; une sortie alerte le MJ, qui choisit la suite ; une carte continue = des régions voisines (nord, sud, est, ouest) chargées à la volée |
| Déplacements | Hors combat, libres ; en combat, au tour du personnage et dans la limite de sa vitesse ; le MJ peut verrouiller ou déplacer n'importe quel jeton |
| Visibilité | Ce qui est caché aux joueurs (PV et CA des créatures, DD, zones non révélées) ne quitte jamais l'appareil du MJ ; chaque joueur ne voit que ce que voit son personnage |
| Impression | Chaque pack déclare ses gabarits de fiche : pour une fiche officielle connue, reconnue par l'empreinte du fichier, la position de chaque champ ; sinon la fiche maison |

### Pack 5e (règles 2024)

Toute valeur dérivée de la fiche est calculée, jamais saisie : l'utilisateur modifie les scores et les choix, le moteur de règles fait le reste. Chaque formule ci-dessous devient une fonction pure testée.

```latex
\text{mod} = \left\lfloor \frac{\text{score} - 10}{2} \right\rfloor \qquad \text{bonus de maîtrise} = 2 + \left\lfloor \frac{\text{niveau} - 1}{4} \right\rfloor
```

| Valeur | Calcul |
| --- | --- |
| Compétence | mod de la caractéristique + bonus de maîtrise si maîtrisée, + 2 × bonus si expertise |
| Jet de sauvegarde | mod + bonus de maîtrise si la classe le maîtrise |
| Perception passive | 10 + modificateur de Perception |
| Initiative | mod de Dextérité (+ bonus éventuels) |
| CA sans armure | 10 + mod de Dextérité (variantes de classe en données : barbare, moine) |
| DD des sorts | 8 + mod d'incantation + bonus de maîtrise |
| Attaque des sorts | mod d'incantation + bonus de maîtrise |
| Attaque d'arme | mod de Force (Dextérité si finesse ou distance) + bonus de maîtrise si maîtrisée |
| PV au niveau 1 | valeur max du dé de vie + mod de Constitution |
| PV par niveau suivant | jet du dé de vie ou moyenne fixe (d6 : 4, d8 : 5, d10 : 6, d12 : 7) + mod de Constitution |
| Monnaie | 1 pp = 10 po ; 1 po = 2 pe = 10 pa = 100 pc |

États et repos (règles 2024) :

- Épuisement de 1 à 6 : chaque niveau donne −2 aux tests de d20 et −1,5 m de vitesse ; au niveau 6, le personnage meurt.
- Repos long : PV au maximum, tous les dés de vie récupérés, emplacements restaurés, épuisement réduit de 1.
- Repos court : dépense de dés de vie, chacun soigne jet + mod de Constitution.
- Jets contre la mort à 0 PV : DD 10 ; 3 réussites = stable, 3 échecs = mort ; 20 naturel = 1 PV ; 1 naturel = 2 échecs.

Création de personnage, dans l'ordre des règles 2024 : classe, puis origine (historique, espèce, langues), puis caractéristiques, puis alignement, puis détails. L'historique donne le bonus de caractéristiques et le don d'origine, plus l'espèce.

Montée de niveau : amélioration de caractéristique ou don aux niveaux 4, 8, 12 et 16 (plus des niveaux propres à certaines classes, stockés en données), faveur épique au niveau 19. Les emplacements de sorts viennent de trois tables en données : lanceur complet, demi-lanceur, magie de pacte.

Unités : mètres et kilogrammes, comme le SRD français (1,5 m par case).

| Niveau | XP requis | Bonus de maîtrise |
| --- | --- | --- |
| 1 | 0 | +2 |
| 2 | 300 | +2 |
| 3 | 900 | +2 |
| 4 | 2 700 | +2 |
| 5 | 6 500 | +3 |
| 6 | 14 000 | +3 |
| 7 | 23 000 | +3 |
| 8 | 34 000 | +3 |
| 9 | 48 000 | +4 |
| 10 | 64 000 | +4 |
| 11 | 85 000 | +4 |
| 12 | 100 000 | +4 |
| 13 | 120 000 | +5 |
| 14 | 140 000 | +5 |
| 15 | 165 000 | +5 |
| 16 | 195 000 | +5 |
| 17 | 225 000 | +6 |
| 18 | 265 000 | +6 |
| 19 | 305 000 | +6 |
| 20 | 355 000 | +6 |

Chaque valeur de ce tableau est à contrôler contre le PDF du SRD au moment de l'extraction des données.

## Exigences non fonctionnelles

La fiche doit tenir une séance de 4 heures sur un téléphone sans réseau ; la salle de jeu doit survivre à un téléphone qui se met en veille.

| Catégorie | Exigence | Mesure |
| --- | --- | --- |
| Plateforme | PWA installable sur Android, iOS, Windows, macOS ; utilisable dans le navigateur sans installation | Affichage correct de 360 px à 1 440 px de large, et sur télé en mode écran de table |
| Hors ligne | Compendium, assistant, fiche, dés, impression et outils du MJ marchent sans réseau | Parcours complet réussi en mode avion |
| Temps réel | Une action en salle de jeu apparaît chez tous rapidement | Moins de 500 ms pour 8 appareils en 4G |
| Reprise | Un appareil déconnecté retrouve l'état exact | Reprise en moins de 5 s, sans action perdue ni doublée |
| Plateau | Fluide sur un téléphone moyen de gamme | 60 images par seconde avec 50 jetons et un gabarit affiché |
| Performance | Ouverture rapide, même en 4G | Premier affichage en moins de 2 s ; score Lighthouse d'au moins 90 |
| Fiabilité | Sauvegarde automatique à chaque modification | Aucune perte après rechargement ou fermeture brutale |
| Données personnelles | Ni compte, ni e-mail, ni pistage ; salles identifiées par un code aléatoire | Salles inactives effacées après une durée fixée ; mention RGPD dans l'appli |
| Sécurité | Code de salle non devinable, MJ seul à exclure un participant ; packs importés validés par schéma, sans code exécutable ; politique CSP stricte | Tests d'import de fichiers malformés ; limite de débit côté relais |
| Coût | Hébergement gratuit pour l'usage d'un groupe d'amis | Appli sur GitHub Pages ; relais sur Cloudflare Workers, dans l'offre gratuite |
| Accessibilité | WCAG 2.1 niveau AA, thème clair et sombre | Zones tactiles d'au moins 44 px ; plateau utilisable au clavier |
| Évolutivité | Schémas versionnés (personnage, pack, campagne, événements) avec migrations | Un export v1 s'importe dans toute version ultérieure |
| Qualité | TypeScript strict, ESLint, Prettier ; clean architecture dont les frontières sont vérifiées par ESLint | Couverture d'au moins 80 % sur le moteur de règles, les packs et la synchronisation |
| Traduction | Aucun texte d'interface en dur dans le code | Tous les libellés dans des fichiers de langue |

## Architecture technique proposée

Une PWA « local-first » : tout ce qui concerne une personne vit sur son appareil, et un petit relais ne sert qu'à faire circuler les événements d'une salle de jeu. La stack reste celle du Cockpit : React, TypeScript, Vite.

![architecture · deux appareils autonomes et un relais de salle](images/architecture.png)

Le joueur et le MJ ont chacun le moteur et les packs ; seuls les événements de partie passent par le relais, et les informations cachées restent sur l'appareil du MJ.

Principes :

- **Clean architecture** : des briques génériques (accueil, assistant, fiche, dés, impression, import, puis outils du MJ, salle de jeu et plateau) que chaque système adapte. Le domaine générique (`packages/moteur`) porte les contrats que chaque pack remplit ; l'application (`apps/web/src/application`) porte les cas d'usage et leurs ports ; l'infrastructure (`apps/web/src/infrastructure`) branche le stockage, le PDF et les packs installés ; l'interface (`apps/web/src/interface`) ne connaît aucun système. Les dépendances vont vers l'intérieur, et ESLint le vérifie en CI. Détail dans `docs/architecture.md`.
- **Packs de système** : un pack = un manifeste (nom, licence, mention d'attribution), des données validées par schéma (caractéristiques, compétences, classes, sorts, créatures…), des formules dans le langage sûr, la description de la fiche et un gabarit d'impression. Les packs livrés avec l'appli peuvent ajouter un module TypeScript pour les règles trop riches (effets du 5e) ; un pack importé ne contient jamais de code.
- **Moteur générique** : il calcule les valeurs dérivées, applique effets et états, lance les dés, mesure distances et gabarits à partir de ce que le pack déclare. L'interface ne contient aucune règle.
- **Journal d'événements** : chaque action de partie est un événement (`JetDemande`, `JetLance`, `DegatsProposes`, `DegatsAppliques`, `EtatAjoute`, `JetonDeplace`…). L'état d'une salle se reconstruit en rejouant le journal ; reprise après coupure, annulation et résumé de séance en découlent.
- **Autorité** : l'appareil du MJ fait référence pour les créatures, la carte et les informations cachées ; celui du joueur pour sa fiche. Le relais ordonne les événements, ne calcule rien et ne voit jamais les valeurs cachées.
- **Relais** : un Worker Cloudflare avec un Durable Object par salle, en WebSocket. Les Durable Objects sont [disponibles dans l'offre gratuite](https://developers.cloudflare.com/changelog/2025-04-07-durable-objects-free-tier) depuis avril 2025, et l'[API d'hibernation des WebSockets](https://developers.cloudflare.com/durable-objects/best-practices/websockets) évite de payer les salles inactives. Alternatives à comparer : PartyKit, Supabase Realtime.
- **Pourquoi pas du pair-à-pair (WebRTC)** : il faut quand même un serveur de mise en relation, les réseaux mobiles bloquent souvent les connexions directes, et la reprise après coupure devient plus difficile. Un mode réseau local sans Internet reste une piste pour plus tard.

* **Plateau** : rendu sur chaque appareil avec PixiJS et une caméra propre (suivi du personnage, zoom au pincement, mini-carte). Seules les positions et les actions passent par le relais. Les images des cartes sont déposées une fois dans un stockage d'objets (par exemple Cloudflare R2), puis gardées en cache par chaque appareil. La vision de chaque personnage se calcule localement à partir des murs de la carte.
* **Impression** : pdf-lib ouvre la fiche vierge fournie par l'utilisateur, reconnaît sa version par l'empreinte du fichier et écrit chaque valeur à sa place selon le gabarit du pack. La fiche reste sur l'appareil et n'est jamais livrée avec l'appli.
* **Import aide-dd** : un convertisseur lit le XML du créateur d'aide-dd (format observé en version 0.8) et rapproche les noms français des éléments du SRD ; ce qu'il ne trouve pas devient du contenu perso.

| Besoin | Choix | Raison |
| --- | --- | --- |
| Interface | React + TypeScript strict + Vite | Stack déjà maîtrisée |
| PWA et hors ligne | vite-plugin-pwa (Workbox) | Service worker généré, packs mis en cache |
| État local | Zustand | Simple, peu de code, facile à tester |
| Stockage | Dexie (IndexedDB) | Personnages, campagnes, packs, journal de partie |
| Validation | zod | Packs, imports et événements reçus vérifiés par schéma |
| Recherche | MiniSearch | Plein texte hors ligne, insensible aux accents |
| Formules | Analyseur maison (déjà écrit pour le prototype) | Sûr, sans `eval` |
| Plateau | PixiJS (WebGL) | Grille, jetons et gabarits fluides sur mobile |
| Impression | pdf-lib | Fiche maison et remplissage d'une fiche importée |
| Temps réel | WebSocket + Cloudflare Workers et Durable Objects | Une salle = un objet ; ordre des événements garanti |
| Tests | Vitest, Testing Library, Playwright | Moteur, et synchronisation testée avec plusieurs navigateurs |
| CI/CD | GitHub Actions, GitHub Pages | Lint, types, tests et build sur chaque PR ; l'appli est déployée sur GitHub Pages depuis main, le relais par GitHub Actions à partir de la v3 |
| Hébergement | GitHub Pages (appli), Cloudflare Workers (relais) | Gratuit avec un dépôt public, déployé par GitHub Actions |

Arborescence de départ (monorepo en npm workspaces) :

```text
apps/
  web/            la PWA : briques génériques en couches
    src/application/     cas d'usage et ports
    src/infrastructure/  adaptateurs (stockage, PDF, packs installés)
    src/interface/       écrans React
    src/composition.ts   assemblage des couches
  relais/         Worker et Durable Object de salle (à partir de la v3)
packages/
  moteur/         dés, formules, effets, grille, gabarits, et contrats des systèmes (fonctions pures + tests)
  evenements/     types et réducteurs du journal, partagés par l'appli et le relais
  packs/
    5e-srd/       données SRD 5.2.1, module de règles, fiche, impression, LICENSE
    fate/         second pack (v1.5)
scripts/          extraction du SRD, outils de packs
docs/             cahier des charges, versions
```

## Modèle de données

Trois familles de données, jamais mélangées : les packs de système, les données de l'utilisateur sur son appareil, et le journal d'une salle qui transite par le relais. Un personnage ne stocke que des choix et des compteurs ; tout le reste est recalculé par le moteur.

- **Packs** : fichiers JSON versionnés dans `packages/packs/`, ou importés et rangés dans IndexedDB ; chaque élément porte un `id` stable et sa source.
- **Données de l'utilisateur** : IndexedDB, tables `personnages`, `campagnes`, `packsImportes`, `journaux`.
- **Salle de jeu** : le relais ne garde que le code, les pseudonymes et le journal de la séance, sans valeur cachée.

```ts
type Id = string;

interface PackManifeste {
  id: string; version: string; nom: string;
  licence: { nom: string; url: string; attribution: string };
  origine: 'livre-avec-appli' | 'importe';
  grille: { caseM: number; diagonale: 'une-case' | 'alternee' | 'euclidienne' } | null;
  des: string[]; // notations utilisées : 'd20', '4dF', 'd100'…
}

interface PackDonnees {
  caracteristiques: { id: string; nom: string }[];
  competences: { id: string; nom: string; carac?: string }[];
  formules: Record<string, string>;     // 'ca': '10 + @carac.dex.mod'
  etats: { id: string; nom: string; effets: Effet[] }[];
  elements: Record<string, Element[]>;  // classes, sorts, objets, créatures… selon le pack
  creation: EtapeCreation[];            // étapes de l'assistant et leurs filtres
  fiche: BlocFiche[];                   // fiche de jeu et gabarit d'impression
}

interface Effet {
  cle: string; // 'ca', 'sauvegarde.dex', 'attaque.arme'…
  type: 'ajout' | 'remplace' | 'avantage' | 'desavantage';
  valeur: string; // nombre, formule ou dés ('1d4')
}

interface Personnage {
  schemaVersion: 2; id: Id; packId: string; packVersion: string;
  nom: string;
  choix: Record<string, unknown>;   // choix de l'assistant, propres au pack
  compteurs: Record<string, number>; // PV actuels, emplacements dépensés, XP…
  effetsActifs: { id: Id; source: string; effets: Effet[]; resteSecondes: number | null; concentration: boolean }[];
  etats: string[];
  inventaire: { elementId?: Id; nom: string; qte: number; equipe?: boolean }[];
  notes: string; majLe: string;
}

interface Campagne {
  schemaVersion: 1; id: Id; packId: string; nom: string;
  scenes: { id: Id; titre: string; notes: string; pnj: Id[];
            rencontres: { creatures: { elementId: Id; nombre: number }[]; carteId?: Id }[];
            jetsPrevus: { libelle: string; jet: string; dd?: number;
                          issues: { min: number; texte: string }[] }[] }[];
}

interface Evenement { // journal d'une salle, ordonné par le relais
  seq: number; salle: string; auteur: Id; le: string;
  type: 'JetDemande' | 'JetLance' | 'DegatsProposes' | 'DegatsAppliques'
      | 'EtatAjoute' | 'JetonDeplace' | 'GabaritPose' | 'Annulation' | string;
  charge: unknown; // validée par schéma selon le type
}

interface Jeton {
  id: Id; x: number; y: number; taille: number;
  personnageId?: Id; creatureId?: Id; cacheAuxJoueurs?: boolean;
}
```

Cartes du plateau et gabarits d'impression :

```ts
type Zone = { x: number; y: number; l: number; h: number } | { points: [number, number][] };

interface Carte {
  id: Id; campagneId: Id; nom: string;
  fond: { image?: Id; tuiles?: Id[] };  // image importée par le MJ ou tuiles libres
  grille: { casePx: number; origineX: number; origineY: number } | null;
  voisines?: { nord?: Id; sud?: Id; est?: Id; ouest?: Id }; // carte continue
  pointsApparition: { id: Id; x: number; y: number }[];
  sorties: { zone: Zone; versCarte?: Id; versPoint?: Id }[]; // vide = le MJ choisit
  declencheurs: { zone: Zone; action: 'alerterMJ' | 'demanderJet' | 'revelerZone'; detail?: string }[];
  murs: [number, number, number, number][]; // segments pour la ligne de vue
}

interface GabaritImpression {
  packId: string; nom: string;
  empreintes: string[];  // SHA-256 des fiches vierges reconnues
  champs: { cle: string; page: number; x: number; y: number; largeur: number;
            taille: number; type: 'texte' | 'case' | 'losange' | 'liste' }[];
}
```

Le gabarit mesuré de la v0.2 (`packages/packs/5e-srd/src/impression/gabarit-fiche-dnd2024-aidedd.json`, fiche A4 en points) garde son format propre ; l'interface générique `GabaritImpression` ci-dessus en sera tirée en v1.5, à partir de deux systèmes réels.

Toute modification d'un schéma incrémente son `schemaVersion` et ajoute une fonction de migration testée. Le prototype (schéma 1, 5e seulement) se migre vers le schéma 2 en rangeant ses champs dans `choix` et `compteurs`.

## Organisation du projet

Le projet suit Gitflow (Atlassian), Conventional Commits et le versionnage sémantique, comme le Cockpit. Chaque version a son document de périmètre dans `docs/versions/` : rédigé « à venir » au début, complété en « bilan » à la sortie.

Le dépôt est un monorepo (npm workspaces) : l'appli, le moteur, les packs et, à partir de la v3, le relais vivent ensemble et partagent les types d'événements. GitHub Pages publie l'appli depuis main, par GitHub Actions ; le relais est déployé sur Cloudflare depuis main et a son propre environnement de test, alimenté depuis develop.

![Gitflow · cycle d'une fonctionnalité, d'une version et d'un correctif](images/gitflow.png)

On ne code jamais directement sur main ni sur develop : tout passe par une branche feature, release ou hotfix, puis par une Pull Request dont la CI doit être verte.

Conventions :

- Branches : `feature/fiche-pv`, `release/0.1.0`, `hotfix/0.1.1`.
- Commits : `feat(fiche): dégâts et soins`, `fix(creator): …`, `docs: …`, `test: …`, `refactor: …`, `chore: …`, `ci: …`.
- Le dépôt est public depuis le 11 décembre 2026. La règle « PR obligatoire, CI verte, seul Hugo fusionne » s'impose par la protection de main et develop, à activer dans les réglages du dépôt.
- Dependabot propose chaque mois les mises à jour des dépendances, en PR vers develop.

**1. Récupérer le dépôt** (il existe déjà, avec main et develop) :

```bash
git clone https://github.com/Hugo-Prog/compagnon-jdr.git
cd compagnon-jdr
git switch develop
npm install
npm run dev
```

**2. Développer une fonctionnalité :**

```bash
git switch develop
git pull
git switch -c feature/fiche-pv
# … travail, puis autant de commits que nécessaire :
git add .
git commit -m "feat(fiche): dégâts et soins avec PV temporaires"
git push -u origin feature/fiche-pv
# Sur GitHub : Pull Request feature/fiche-pv vers develop, CI verte, puis fusion
git switch develop
git pull
git branch -d feature/fiche-pv
```

**3. Sortir une version :**

```bash
git switch develop
git pull
git switch -c release/0.1.0
npm version 0.1.0 --no-git-tag-version
# Compléter docs/versions/v0.1.0.md (bilan) et le README
git commit -am "chore(release): 0.1.0"
git push -u origin release/0.1.0
# Sur GitHub : Pull Request release/0.1.0 vers main, puis fusion
git switch main
git pull
git tag -a v0.1.0 -m "v0.1.0"
git push origin v0.1.0
git switch develop
git merge --no-ff release/0.1.0
git push
git branch -d release/0.1.0
```

**4. Corriger en urgence la production :**

```bash
git switch main
git pull
git switch -c hotfix/0.1.1
# … correctif
git commit -am "fix(fiche): repos long ne restaurait pas les dés de vie"
npm version 0.1.1 --no-git-tag-version
git commit -am "chore(release): 0.1.1"
git push -u origin hotfix/0.1.1
# Sur GitHub : Pull Request hotfix/0.1.1 vers main, puis fusion
git switch main
git pull
git tag -a v0.1.1 -m "v0.1.1"
git push origin v0.1.1
git switch develop
git merge --no-ff hotfix/0.1.1
git push
git branch -d hotfix/0.1.1
```

## Feuille de route

Après le socle (v0.1), sept étapes, chacune livrable et utile seule : d'abord la fiche importée d'aide-dd, mise à jour et imprimée (déjà dans le prototype, pour la séance du 12 décembre), puis le joueur hors ligne, puis la preuve du multi-systèmes, puis le MJ, la salle de jeu, le plateau et les packs ouverts à tous. Les dates restent libres : le projet avance en parallèle de l'appli Magic.

| Version | Contenu | Jalon |
| --- | --- | --- |
| v0.1 | Le socle : monorepo en clean architecture, CI, accueil « univers puis rôle », dés, formules et premières règles 5e | La CI est verte et les tests retrouvent les chiffres de Sire Aldric |
| v0.2 | Ta fiche à jour, imprimée : import aide-dd, mise à jour guidée avec l'assistant, pack perso, fiche officielle remplie ou fiche maison, export JSON, appli en ligne sur GitHub Pages | Une vraie fiche importée, mise à jour et imprimée avant une séance |
| v1.0 | Le joueur, hors ligne (MVP) : pack 5e complet, assistant, fiche, effets, dés, compendium, mode débutant | Une séance entière jouée depuis la fiche |
| v1.5 | Systèmes au choix : Fate et Basic Roleplaying, choisis dans l'appli | Un personnage créé et joué dans chaque système |
| v2 | Outils du MJ, en solo | Une séance menée avec les outils, sans salle |
| v3 | Salle de jeu | Une séance à distance, sans perte après une coupure |
| v4 | Plateau sur l'appareil de chacun | Un combat complet joué sur le plateau |
| v5 | Packs ouverts à tous | — |

![feuille de route · 7 versions, 6 jalons franchis en séance réelle](images/feuille-de-route.png)

Chaque jalon se franchit sur une séance réelle de la table de test ; les retours alimentent la version suivante. La salle de jeu (v3) ne démarre qu'une fois les outils du MJ utilisés pendant au moins une séance en solo, pour ne synchroniser que des écrans déjà validés.

## Risques et parades

Le risque principal est la taille du projet : un compagnon multi-univers avec MJ, salle de jeu et plateau rejoint ce que font Foundry ou Roll20 avec des équipes entières. La parade est le découpage en versions utiles seules, et un MVP qui reste le joueur hors ligne.

| Risque | Impact | Parade |
| --- | --- | --- |
| Périmètre qui explose | Fort | Versions livrables seules ; toute idée nouvelle va dans le backlog de la version concernée ; un jalon franchi sur une vraie séance avant de passer à la suite |
| Moteur trop lié à la 5e, ou trop abstrait pour servir | Fort | Second système très différent dès la v1.5 ; abstractions extraites des deux packs réels, jamais imaginées à l'avance |
| Synchronisation temps réel (ordre, doublons, reprise) | Fort | Journal d'événements ordonné par le relais, réducteurs purs testés, tests Playwright à plusieurs navigateurs, coupure simulée |
| Contenu sous licence ajouté par erreur | Fort (juridique) | Chaque pack porte sa licence ; revue de chaque ajout ; contenu importé jamais publié ; aucun nom de marque dans les noms |
| Coût ou abus du relais | Moyen | Offre gratuite, limite de débit par salle, salles effacées après inactivité ; codes non devinables |
| Plateau inconfortable sur téléphone | Moyen | Caméra qui suit son personnage, zoom au pincement, aperçu du chemin avant validation, mini-carte ; plateau optionnel ; tests sur un téléphone moyen de gamme |
| Extraction des données SRD longue et fautive | Moyen | Données structurées du projet libre foundryvtt/dnd5e et textes du PDF français officiel ; script rejouable déjà prototypé ; schéma vérifié en CI |
| Packs importés malveillants ou cassés | Moyen | Aucun code exécutable, validation par schéma, formules dans un langage sans `eval` |
| Perte de données locales (cache vidé par le navigateur) | Moyen | Stockage persistant demandé, rappel d'export régulier, export de campagne pour le MJ |
| Charge de mener deux projets en même temps | Moyen | Une session Claude par projet, versions courtes, un document de périmètre par version |

## Questions ouvertes

Ces décisions ne bloquent pas le démarrage, mais doivent être tranchées avant la version indiquée.

- [ ] Nom définitif de l'appli, générique (le dépôt s'appelle `compagnon-jdr` en attendant)
- [ ] Export vers le format XML d'aide-dd : utile, ou l'import suffit ? (avant v1.0 ; l'export JSON arrive en v0.2)
- [ ] Univers génériques à écrire en premier : fantasy, cyberpunk, apocalypse zombie, space opera ? (avant v1.5)
- [ ] Packs d'extension : lire les licences de Level Up (A5E SRD), Black Flag, Forged in the Dark, Ironsworn et Pathfinder 2e, et choisir lesquels livrer (après v1.5)
- [ ] Year Zero Engine : demander à Free League si une appli gratuite entre dans « module de table virtuelle » (avant de l'ajouter)
- [ ] Durée de conservation des salles inactives sur le relais (avant v3)
- [ ] Dégâts envoyés par le MJ : appliqués seuls ou après validation du joueur, par défaut ? (avant v3)
- [ ] Fonds de carte : images importées par le MJ, tuiles libres à assembler, ou les deux ? (avant v4)
- [ ] Terrain généré automatiquement au bord de la carte : utile à ta table, ou les régions assemblées par le MJ suffisent ? (fin de v4)
- [ ] IA en option : quel fournisseur, et faut-il la proposer du tout ? (après v5)
- [x] Dépôt public dès le départ, ou privé jusqu'à la v1.0 ? **Privé** le 10 décembre 2026, puis **public** à partir du 11 décembre 2026, après vérification de l'historique.
- [x] Hébergement de l'appli : GitHub Pages, Netlify ou Cloudflare Pages ? **GitHub Pages** : gratuit avec le dépôt public, déployé par GitHub Actions (décision du 11 décembre 2026, qui remplace Cloudflare Pages retenu le 10 décembre).

## Brief de démarrage pour une session Claude

Utilisé le 10 décembre 2026 pour lancer la première session ; gardé pour mémoire. Le contexte à jour est dans `CLAUDE.md`.

```markdown
On démarre le projet « Compagnon JdR » : une PWA en français, compagnon de jeu de rôle multi-univers.
L'utilisateur choisit un univers (un pack de système), puis son rôle : joueur (assistant de création et fiche)
ou maître du jeu (campagnes, rencontres, salle de jeu, plateau). Premier pack : la 5e édition (SRD 5.2.1).

Lis CLAUDE.md, puis docs/cahier-des-charges.md (la référence : ne t'en écarte pas sans me le dire)
et docs/prototype.md. Ouvre prototype/index.html pour voir le parcours joueur que j'ai validé.

Décisions déjà prises :
- Monorepo npm workspaces : apps/web, packages/moteur, packages/evenements, packages/packs/5e-srd ;
  apps/relais arrivera en v3.
- Le moteur de règles est générique ; tout ce qui est propre à la 5e vit dans son pack.
  Un pack importé ne contient jamais de code.
- Contenu : uniquement des règles sous licence ouverte, avec attribution. Le contenu hors licence
  est saisi par l'utilisateur et reste sur son appareil. Aucune marque dans les noms.
- Le joueur doit pouvoir tout faire hors ligne. La salle de jeu (v3) passera par un journal
  d'événements et un relais Cloudflare (Durable Object par salle).

Priorité : l'import aide-dd et l'impression de la fiche officielle remplie forment la v0.2, juste après
le socle (v0.1). Le prototype les a déjà : reprends son gabarit (packages/packs/5e-srd/src/impression/gabarit-fiche-dnd2024-aidedd.json).

Pour Git et la CI/CD, à chaque étape, donne-moi les commandes exactes
et un schéma Gitflow quand on change de branche.

Première tâche : rédige docs/versions/v0.1.0.md (périmètre « à venir ») : initialisation du monorepo,
CI GitHub Actions, écran d'accueil univers puis rôle, premiers modules du moteur (dés, formules,
modificateurs, sauvegardes, compétences, PV, CA) avec des tests Vitest reprenant les scénarios
chiffrés de docs/prototype.md. Attends ma validation avant de coder, puis travaille sur
feature/initialisation, partie de develop.
```
