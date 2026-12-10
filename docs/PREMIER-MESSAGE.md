Bonjour ! On démarre le projet « Compagnon JdR » : une PWA en français, compagnon de jeu de rôle multi-univers.
L'utilisateur choisit un univers (un pack de système), puis son rôle :
- joueur : assistant de création et fiche ;
- maître du jeu : campagnes, rencontres, salle de jeu, plateau.

Premier pack : la 5e édition (SRD 5.2.1).

Lis CLAUDE.md, puis docs/cahier-des-charges.md (la référence : ne t'en écarte pas sans me le dire) et docs/prototype.md. Ouvre prototype/index.html pour voir le parcours joueur que j'ai validé.

Ma priorité : importer mon personnage depuis aide-dd, le mettre à jour, puis imprimer ma fiche officielle remplie. C'est la v0.2, le premier livrable, juste après le socle (v0.1). Le prototype le fait déjà ; le gabarit mesuré est dans docs/gabarit-fiche-dnd2024-aidedd.json.

Première tâche : rédige docs/versions/v0.1.0.md et docs/versions/v0.2.0.md, les périmètres « à venir ».
- v0.1 : initialisation du monorepo (apps/web, packages/moteur, packages/evenements, packages/packs/5e-srd), CI GitHub Actions (lint, tests, build), écran d'accueil « univers puis rôle », premiers modules du moteur (dés, formules, modificateurs, sauvegardes, compétences, PV, CA) avec des tests Vitest qui reprennent les scénarios chiffrés de docs/prototype.md.
- v0.2 : import du XML d'aide-dd avec son rapport, ouverture de l'assistant sur la première étape incomplète, impression de la fiche officielle fournie (pdf-lib, gabarit JSON, décalage réglable), tests de non-régression sur docs/exemples/aide-dd-guerrier-niveau1.xml.

Attends ma validation avant de coder. Ensuite, travaille sur une branche feature/initialisation partie de develop. À chaque étape, donne-moi les commandes Git exactes avec un schéma Gitflow.
