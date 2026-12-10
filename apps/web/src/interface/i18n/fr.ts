/** Libellés de l'interface en français : aucun texte en dur dans les composants. */
export const fr = {
  appli: {
    nom: 'Compagnon JdR',
    accroche: 'Ton compagnon de jeu de rôle, multi-univers et hors ligne.',
  },
  navigation: {
    accueil: 'Accueil',
    changer: 'Changer',
    univers: 'Univers',
    role: 'Rôle',
  },
  univers: {
    titre: 'Choisis ton univers',
    intro: 'Chaque univers apporte ses propres règles. Tu pourras en changer à tout moment.',
    dernierUtilise: 'Dernier utilisé',
    licence: 'Licence',
    reprendre: (univers: string, role: string) => `Reprendre : ${univers}, ${role}`,
  },
  role: {
    titre: 'Quel est ton rôle ?',
    intro: 'Ton choix est retenu pour cet univers. Tu pourras en changer à tout moment.',
    dernierChoix: 'Ton dernier choix',
    joueur: {
      nom: 'Joueur',
      description: 'Crée ton personnage pas à pas, puis joue avec ta fiche.',
    },
    mj: {
      nom: 'Maître du jeu',
      description: 'Prépare tes campagnes et tes rencontres, puis mène la partie.',
    },
  },
  personnages: {
    titre: 'Mes personnages',
    vide: 'Aucun personnage pour l’instant.',
    bientot:
      'La version 0.2 permettra d’importer ton personnage depuis le créateur d’aide-dd, de le mettre à jour et d’imprimer ta fiche.',
  },
  campagnes: {
    titre: 'Mes campagnes',
    bientot:
      'Les outils du maître du jeu (campagnes, rencontres, initiative) arrivent avec la version 2.',
  },
  introuvable: {
    titre: 'Page introuvable',
    texte: 'Cet univers ou cette page n’existe pas, ou n’est plus installé.',
    retour: 'Revenir à l’accueil',
  },
} as const;
