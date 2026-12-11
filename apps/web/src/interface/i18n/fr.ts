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
    intro: 'Tes personnages restent sur cet appareil et sont enregistrés à chaque modification.',
    chargement: 'Chargement de tes personnages…',
    vide: 'Aucun personnage pour l’instant.',
    bientot: 'Bientôt dans la version 0.2 : l’impression de ta fiche.',
    completer: 'Compléter avec l’assistant',
    ouvrir: (nom: string) => `Ouvrir ${nom}`,
    nom: 'Nom du nouveau personnage',
    creer: 'Créer',
    sansNom: 'Personnage sans nom',
    modifieLe: (date: string) => `Modifié le ${date}`,
    supprimer: 'Supprimer',
    confirmer: (nom: string) => `Supprimer définitivement ${nom}`,
    annuler: 'Annuler',
    importer: 'Importer un personnage',
    importe: (nom: string) => `Import réussi : ${nom}.`,
    repris: 'Repris',
    perso: 'Devenu du contenu perso (hors SRD)',
    aVerifier: 'À vérifier',
    fermerRapport: 'Fermer le rapport',
    illisibles: (n: number) =>
      n === 1
        ? '1 personnage enregistré est illisible : il n’est pas affiché.'
        : `${n} personnages enregistrés sont illisibles : ils ne sont pas affichés.`,
  },
  packsPerso: {
    lien: 'Mes packs perso',
    titre: 'Mes packs perso',
    intro:
      'Un pack perso ajoute le contenu de tes propres livres (sous-classes, historiques, dons, sorts) à cet univers. Il reste sur cet appareil : l’appli ne l’envoie nulle part et ne le publie jamais.',
    importer: 'Importer un pack perso (fichier JSON)',
    modele: 'Télécharger le modèle',
    aideModele:
      'Le modèle contient un exemple inventé, avec un commentaire pour chaque champ. Remplace-le par le contenu de tes livres, puis importe le fichier.',
    chargement: 'Chargement de tes packs perso…',
    vide: 'Aucun pack perso pour l’instant.',
    importe: (nom: string) => `« ${nom} » est importé.`,
    remplace: (nom: string) => `« ${nom} » est importé : il remplace l’ancienne version.`,
    importeLe: (date: string) => `Importé le ${date}`,
    badge: 'perso',
    contenu: (familles: readonly { famille: string; nombre: number }[]) =>
      familles.length === 0
        ? 'Vide'
        : familles.map((f) => `${f.famille} : ${f.nombre}`).join(' · '),
    supprimer: 'Supprimer',
    confirmer: (nom: string) => `Supprimer définitivement ${nom}`,
    annuler: 'Annuler',
    illisibles: (n: number) =>
      n === 1
        ? '1 pack perso enregistré est illisible : il n’est pas affiché. Réimporte-le après l’avoir corrigé.'
        : `${n} packs perso enregistrés sont illisibles : ils ne sont pas affichés. Réimporte-les après les avoir corrigés.`,
    nonAccepte: 'Cet univers n’accepte pas encore de pack perso.',
    retour: 'Revenir à mes personnages',
  },
  blocs: {
    perso: 'perso',
    vo: 'VO',
    voTitre: 'Texte resté en anglais',
    aucun: '—',
    moins: (libelle: string) => `${libelle} : moins un`,
    plus: (libelle: string) => `${libelle} : plus un`,
    compte: (pris: number, max: number) => `${pris} / ${max}`,
  },
  assistant: {
    titre: (nom: string) => `Modifier ${nom}`,
    chargement: 'Préparation de l’assistant…',
    etapes: 'Étapes',
    etapeComplete: 'Étape complète.',
    etapeAFaire: 'à compléter',
    toutEstPret: 'Tout est prêt.',
    restent: (etapes: string) => `Encore à compléter : ${etapes}.`,
    precedent: 'Précédent',
    suivant: 'Suivant',
    annuler: 'Annuler',
    enregistrer: 'Enregistrer',
    enregistrement: 'Enregistrement…',
  },
  monPersonnage: {
    chargement: 'Chargement du personnage…',
    retour: 'Revenir à mes personnages',
    modifier: 'Modifier avec l’assistant',
    imprimer: 'Imprimer ma fiche',
    imprimerBientot: 'L’impression arrive dans la prochaine étape de la version 0.2.',
    aCompleter: 'Étapes à compléter',
    aCompleterIntro:
      'Il manque encore des choix pour que ta fiche soit juste (un import ne peut pas tout deviner). Complète ces étapes avec l’assistant :',
    enregistre: 'Enregistré sur cet appareil.',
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
