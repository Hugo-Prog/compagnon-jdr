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
  theme: {
    libelle: 'Thème',
    auto: 'Comme le système',
    clair: 'Clair',
    sombre: 'Sombre',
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
    imprimer: 'Imprimer',
    jouer: 'Jouer',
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
    importerJson: 'Fichier JSON (exporté par l’appli ou par le prototype)',
    importesJson: (noms: readonly string[]) =>
      noms.length === 1
        ? `Import réussi : ${noms[0]}.`
        : `Import réussi : ${noms.length} personnages (${noms.join(', ')}).`,
    exporter: 'Exporter',
    exporte: (fichier: string) => `« ${fichier} » est téléchargé.`,
    exportePerso:
      'Ce fichier contient ton contenu perso. Garde-le pour toi ou pour ta table, ne le publie pas :',
    importe: (nom: string) => `Import réussi : ${nom}.`,
    repris: 'Repris',
    perso: 'Devenu du contenu perso (hors SRD)',
    aVerifier: 'À vérifier',
    fermerRapport: 'Fermer le rapport',
    illisibles: (n: number) =>
      n === 1
        ? '1 personnage enregistré est illisible : il n’est pas affiché.'
        : `${n} personnages enregistrés sont illisibles : ils ne sont pas affichés.`,
    illisiblesDetail: 'Voir pourquoi, et récupérer ses données',
    telechargerBrut: 'Télécharger ses données (JSON)',
    illisiblesAide:
      'Garde d’abord ses données : le message dit quel champ pose problème. Envoie-le à qui maintient l’appli (sans le fichier s’il contient le texte de tes livres), puis supprime le personnage si tu veux.',
  },
  zoneFichier: {
    consigne: 'Glisse ton fichier ici, ou choisis-le sur ton appareil.',
    choisir: 'Choisir un fichier',
  },
  packsPerso: {
    lien: 'Mes packs perso',
    titre: 'Mes packs perso',
    intro:
      'Un pack perso ajoute le contenu de tes propres livres (espèces, sous-classes, historiques, dons, sorts, objets) à cet univers. Il reste sur cet appareil : l’appli ne l’envoie nulle part et ne le publie jamais.',
    importer: 'Importer un pack perso (fichier JSON)',
    modele: 'Télécharger le modèle',
    schema: 'Télécharger le schéma (pour ton éditeur)',
    aideModele:
      'Le modèle contient un exemple inventé, avec un commentaire pour chaque champ. Remplace-le par le contenu de tes livres, puis importe le fichier. Range le schéma à côté du fichier : ton éditeur de texte (VS Code…) proposera alors les clés et les valeurs, et soulignera les erreurs. Les textes peuvent rester vides : tu les colleras dans l’appli.',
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
    voirContenu: 'Voir le contenu',
    telechargerFichier: 'Télécharger mon fichier',
    // Aperçu avant l'import
    apercuTitre: (nom: string) => `Aperçu de « ${nom} »`,
    apercuNouveau: 'Nouveau pack : rien n’est encore enregistré.',
    apercuRemplace:
      'Un pack de même identifiant est installé : l’importer le remplacera. Rien n’est encore enregistré.',
    ajoutes: (n: number) => `Ajoutés (${n})`,
    modifies: (n: number) => `Modifiés (${n})`,
    retires: (n: number) => `Retirés (${n})`,
    aucunChangement: 'Aucun changement par rapport à la version installée.',
    element: (famille: string, nom: string) => `${famille} : ${nom}`,
    personnagesTouches:
      'Attention : ces personnages utilisent des éléments que le nouveau fichier retire. Ils les perdront.',
    utilisation: (nom: string, elements: readonly string[]) => `${nom} (${elements.join(', ')})`,
    confirmerImport: 'Importer',
    annulerImport: 'Annuler l’import',
    importAnnule: 'Import annulé : rien n’a été enregistré.',
    // Suppression
    utiliseParAvant: 'Ces personnages utilisent ce pack et perdront ses éléments :',
    // Stockage de l'appareil
    stockageProtege: 'Stockage protégé : ton navigateur ne l’effacera pas sans ton accord.',
    stockageNonProtege:
      'Ton navigateur peut effacer ces données s’il manque de place : garde ton fichier sur ton ordinateur pour pouvoir le réimporter.',
    // Page « Contenu du pack »
    contenuTitre: (nom: string) => `Contenu de « ${nom} »`,
    contenuIntro:
      'Le contenu de ton fichier. Tu peux coller le texte de chaque élément depuis ton livre : il reste sur cet appareil et survit à un réimport du même pack. Pour le reste (noms, niveaux, sorts…), modifie le fichier puis réimporte-le.',
    introuvable: 'Ce pack perso n’est pas installé sur cet appareil.',
    retourPacks: 'Revenir à mes packs perso',
    // Recherche et filtres
    rechercher: 'Rechercher',
    rechercheAide: 'Nom, détail ou texte, accents facultatifs',
    famille: 'Famille',
    toutesFamilles: 'Toutes les familles',
    sansTexte: 'Seulement les éléments sans texte',
    resultats: (n: number, total: number) =>
      n === total
        ? `${total} élément${total > 1 ? 's' : ''}`
        : `${n} élément${n > 1 ? 's' : ''} sur ${total}`,
    aucunResultat: 'Aucun élément ne correspond à ta recherche.',
    // Textes collés dans l'appli
    badgeTexteColle: 'texte collé',
    badgeSansTexte: 'texte à compléter',
    collerTexte: 'Coller le texte de mon livre',
    modifierTexte: 'Modifier le texte',
    champTexte: (nom: string) => `Texte de « ${nom} »`,
    aideTexte:
      'Colle ici le texte de ton propre livre. Il reste sur cet appareil, avec ton pack : l’appli ne l’envoie nulle part. Une ligne vide commence un nouveau paragraphe.',
    enregistrerTexte: 'Enregistrer le texte',
    annulerTexte: 'Annuler',
    revenirTexteFichier: 'Revenir au texte du fichier',
    texteEnregistre: (nom: string) => `Texte de « ${nom} » enregistré sur cet appareil.`,
    texteOublie: (nom: string) => `« ${nom} » reprend le texte de ton fichier.`,
    illisibles: (n: number) =>
      n === 1
        ? '1 pack perso enregistré est illisible : il n’est pas affiché. Réimporte-le après l’avoir corrigé.'
        : `${n} packs perso enregistrés sont illisibles : ils ne sont pas affichés. Réimporte-les après les avoir corrigés.`,
    nonAccepte: 'Cet univers n’accepte pas encore de pack perso.',
    retour: 'Revenir à mes personnages',
  },
  impression: {
    titre: (nom: string) => `Imprimer la fiche de ${nom}`,
    chargement: 'Préparation…',
    intro:
      'Ta fiche est imprimée avec les valeurs calculées, sans les effets ni les états en cours. Les PV actuels restent vides, à remplir au crayon.',
    officielle: 'Ma fiche officielle',
    officielleIntro:
      'L’appli remplit ta propre fiche officielle vierge (PDF de 3 pages), fournie une fois. Elle reste sur cet appareil, pour ton usage personnel : l’appli ne l’envoie nulle part et ne la livre jamais.',
    calibrage: (nom: string) => `Placement calibré sur la ${nom}.`,
    aucuneFiche: 'Aucune fiche vierge enregistrée pour l’instant.',
    ficheEnregistree: (nom: string, date: string) =>
      `Fiche vierge enregistrée : ${nom} (ajoutée le ${date}).`,
    reconnue: (nom: string) => `Fiche reconnue : ${nom}.`,
    inconnue:
      'Cette fiche n’est pas reconnue : elle reste imprimable, mais vérifie le résultat et ajuste le placement si besoin.',
    empreinte: (empreinte: string) => `Empreinte du fichier : ${empreinte}`,
    choisir: 'Choisir ma fiche vierge (PDF)',
    remplacer: 'Remplacer ma fiche vierge (PDF)',
    oublier: 'Oublier cette fiche',
    placement: 'Ajuster le placement',
    placementAide:
      'Utile seulement si ta fiche a été imprimée avec d’autres marges. Le réglage est mémorisé.',
    droite: 'Vers la droite (mm)',
    bas: 'Vers le bas (mm)',
    imprimerOfficielle: 'Imprimer ma fiche officielle',
    maison: 'Fiche maison',
    maisonIntro:
      'Sans fiche officielle, l’appli dessine sa propre fiche de même structure : 3 pages A4 (identité, caractéristiques et combat ; sorts ; équipement et histoire).',
    imprimerMaison: 'Imprimer la fiche maison',
    enCours: 'Création du PDF…',
    pret: (fichier: string) => `PDF prêt : ${fichier}`,
    telecharger: 'Télécharger le PDF',
    nonProposee: 'Cet univers ne sait pas encore imprimer de fiche.',
    retour: 'Revenir à mes personnages',
  },
  blocs: {
    perso: 'perso',
    /** Nom complet du pack, en infobulle et pour les lecteurs d'écran. */
    persoDuPack: (pack: string) => `Contenu perso, pack « ${pack} »`,
    sourcePack: (pack: string) => `Source : pack perso « ${pack} »`,
    caseNumero: (libelle: string, n: number, max: number) => `${libelle} : case ${n} sur ${max}`,
    confirmer: (action: string) => `Confirmer : ${action.toLowerCase()}`,
    annuler: 'Annuler',
    vo: 'VO',
    voTitre: 'Texte resté en anglais',
    aucun: '—',
    moins: (libelle: string) => `${libelle} : moins un`,
    plus: (libelle: string) => `${libelle} : plus un`,
    compte: (pris: number, max: number) => `${pris} / ${max}`,
    valeurCarac: 'valeur',
    maitrisee: 'maîtrisée',
    expertise: 'expertise',
    nonMaitrisee: 'non maîtrisée',
    concentration: 'Concentration',
    rituel: 'Rituel',
    materiel: 'Composante matérielle',
    sansTexte: 'Pas encore de texte pour ce sort.',
    ouvrirCompendium: 'Ouvrir dans le compendium',
    aucunSort: 'Aucun sort préparé.',
    colonnesSorts: {
      niveau: 'Niv.',
      nom: 'Nom',
      temps: 'Temps',
      portee: 'Portée',
      crmTitre: 'Concentration, rituel, composante matérielle',
      notes: 'Notes',
    },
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
    jouer: 'Jouer (fiche de jeu)',
    imprimer: 'Imprimer ma fiche',
    exporter: 'Exporter (JSON)',
    aCompleter: 'Étapes à compléter',
    aCompleterIntro:
      'Il manque encore des choix pour que ta fiche soit juste (un import ne peut pas tout deviner). Complète ces étapes avec l’assistant :',
    enregistre: 'Enregistré sur cet appareil.',
    pagesFiche: 'Pages de la fiche',
  },
  jets: {
    titre: 'Jets de dés',
    mode: 'Mode',
    modes: { normal: 'normal', avantage: 'avantage', desavantage: 'désavantage' },
    mesDes: 'Je lance mes propres dés',
    saisieTitre: (libelle: string) => `Résultat de tes dés pour : ${libelle}`,
    valeurDe: (faces: number, n: number) => `Valeur du d${faces} n° ${n}`,
    valider: 'Valider',
    annuler: 'Annuler',
    aucun: 'Touche un jet ci-dessous pour le lancer.',
    historique: 'Jets précédents',
    fermer: 'Fermer le résultat',
    naturel: (n: 20 | 1) => (n === 20 ? '20 naturel !' : '1 naturel'),
  },
  compendium: {
    titre: 'Compendium',
    lien: 'Compendium',
    intro:
      'Les règles à portée de main, même sans réseau : sorts, aptitudes, dons, objets, espèces et historiques, ton contenu perso compris.',
    chargement: 'Chargement du compendium…',
    indisponible: 'Cet univers n’a pas encore de compendium.',
    rechercher: 'Rechercher dans le compendium',
    rechercheAide: 'Un nom ou un mot, dès 2 lettres',
    familles: 'Familles',
    tout: 'Tout',
    tous: 'Tous',
    titreResultats: 'Résultats',
    resultats: (n: number) => (n <= 1 ? `${n} résultat` : `${n} résultats`),
    aucun: 'Aucun résultat : essaie un autre mot ou retire un filtre.',
    affiner: (n: number) =>
      `Seuls les ${n} premiers résultats sont affichés : affine ta recherche.`,
    choisir: 'Choisis un résultat pour lire sa fiche.',
    retourResultats: '‹ Résultats',
    sansTexte: 'Pas de texte de règles pour cet élément.',
    retour: 'Revenir à mes personnages',
  },
  ficheDeJeu: {
    chargement: 'Chargement de la fiche de jeu…',
    indisponible: 'Ce système n’a pas encore de fiche de jeu.',
    monPersonnage: 'Mon personnage',
    modifier: 'Modifier avec l’assistant',
    compendium: 'Compendium',
    retour: 'Revenir à mes personnages',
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
