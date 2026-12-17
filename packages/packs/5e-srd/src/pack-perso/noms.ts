/**
 * Noms français acceptés dans un pack perso, et leur code dans les données du pack.
 *
 * L'utilisateur écrit « sag », « athletisme » ou « évocation » ; les données (et donc le
 * calcul de la fiche) utilisent les codes de Foundry (`wis`, `ath`, `evo`).
 */

/** Minuscules, sans accents, apostrophes droites, espaces simples. */
export function normaliser(texte: string): string {
  return texte
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/** Caractéristiques : code court français → code des données. */
export const CARACS_PERSO = {
  for: 'str',
  dex: 'dex',
  con: 'con',
  int: 'int',
  sag: 'wis',
  cha: 'cha',
} as const;

/** Compétences : nom français sans accents → code des données. */
export const COMPETENCES_PERSO = {
  acrobaties: 'acr',
  arcanes: 'arc',
  athletisme: 'ath',
  discretion: 'ste',
  dressage: 'ani',
  escamotage: 'slt',
  histoire: 'his',
  intimidation: 'itm',
  intuition: 'ins',
  investigation: 'inv',
  medecine: 'med',
  nature: 'nat',
  perception: 'prc',
  persuasion: 'per',
  religion: 'rel',
  representation: 'prf',
  survie: 'sur',
  tromperie: 'dec',
} as const;

/** Écoles de magie : nom français sans accents → code des données. */
export const ECOLES_PERSO = {
  abjuration: 'abj',
  divination: 'div',
  enchantement: 'enc',
  evocation: 'evo',
  illusion: 'ill',
  invocation: 'con',
  necromancie: 'nec',
  transmutation: 'trs',
} as const;

/** Catégories de don : nom du fichier → code des données. */
export const CATEGORIES_DON_PERSO = {
  origine: 'origin',
  general: 'general',
  'style-de-combat': 'fightingStyle',
  'faveur-epique': 'epicBoon',
} as const;

/** Périodes de récupération d'une ressource : nom du fichier → code des données. */
export const RECUPERATIONS_PERSO = {
  'repos-long': 'lr',
  'repos-court': 'sr',
} as const;

// ---------------------------------------------------------------------------------------
// Format 2 : espèces, objets, apports
// ---------------------------------------------------------------------------------------

/** Tailles d'une espèce : nom du fichier → code des données. */
export const TAILLES_PERSO = {
  'tres-petite': 'tiny',
  petite: 'sm',
  moyenne: 'med',
  grande: 'lg',
} as const;

/** Types de dégâts : nom du fichier → code des données. */
export const TYPES_DEGATS_PERSO = {
  acide: 'acid',
  contondant: 'bludgeoning',
  feu: 'fire',
  force: 'force',
  foudre: 'lightning',
  froid: 'cold',
  necrotique: 'necrotic',
  perforant: 'piercing',
  poison: 'poison',
  psychique: 'psychic',
  radiant: 'radiant',
  tonnerre: 'thunder',
  tranchant: 'slashing',
} as const;

/** Propriétés d'arme : nom du fichier → code des données. */
export const PROPRIETES_ARME_PERSO = {
  allonge: 'rch',
  chargement: 'lod',
  'deux-mains': 'two',
  finesse: 'fin',
  lancer: 'thr',
  legere: 'lgt',
  lourde: 'hvy',
  munitions: 'amm',
  polyvalente: 'ver',
} as const;

/** Catégories d'arme : nom du fichier → code des données. */
export const CATEGORIES_ARME_PERSO = {
  'simple-corps-a-corps': 'simpleM',
  'simple-distance': 'simpleR',
  'guerre-corps-a-corps': 'martialM',
  'guerre-distance': 'martialR',
} as const;

/** Catégories d'armure : nom du fichier → code des données. */
export const CATEGORIES_ARMURE_PERSO = {
  legere: 'light',
  intermediaire: 'medium',
  lourde: 'heavy',
  bouclier: 'shield',
} as const;

/** Autres objets : nom du fichier → code des données. */
export const TYPES_OBJET_PERSO = {
  equipement: 'equipment',
  outil: 'tool',
  consommable: 'consumable',
  contenant: 'container',
  tresor: 'loot',
} as const;

/** Outils « au choix » d'un historique : nom du fichier → code des données. */
export const OUTILS_AU_CHOIX_PERSO = {
  artisan: 'art',
  musique: 'music',
  jeu: 'game',
} as const;

/** Conditions d'un bonus permanent, lues par le calcul de la fiche. */
export const CONDITIONS_PERSO = {
  'sans-armure': 'sans-armure',
  'sans-armure-lourde': 'sans-armure-lourde',
  'avec-armure': 'avec-armure',
  'avec-bouclier': 'avec-bouclier',
} as const;

/** Maîtrises d'armes : nom du fichier → code des données. */
export const ARMES_PERSO = { simples: 'sim', guerre: 'mar' } as const;

/** Maîtrises d'armures : nom du fichier → code des données. */
export const ARMURES_PERSO = {
  legeres: 'lgt',
  intermediaires: 'med',
  lourdes: 'hvy',
  boucliers: 'shl',
} as const;

/** Cibles d'un bonus sans paramètre : nom du fichier → code interne. */
export const CIBLES_BONUS_SIMPLES = {
  ca: 'ca',
  vitesse: 'vitesse',
  initiative: 'initiative',
  'pv-par-niveau': 'pv-par-niveau',
  sauvegardes: 'sauvegardes',
  'attaque:corps-a-corps': 'attaque:mw',
  'attaque:distance': 'attaque:rw',
  'degats:corps-a-corps': 'degats:mw',
  'degats:distance': 'degats:rw',
} as const;

/**
 * Toutes les cibles de bonus acceptées, nom du fichier → code interne : les cibles simples,
 * puis `sauvegarde:<carac>` et `competence:<compétence>`.
 */
export const CIBLES_BONUS_PERSO: Readonly<Record<string, string>> = {
  ...CIBLES_BONUS_SIMPLES,
  ...Object.fromEntries(
    Object.entries(CARACS_PERSO).map(([fr, code]) => [`sauvegarde:${fr}`, `sauvegarde:${code}`]),
  ),
  ...Object.fromEntries(
    Object.entries(COMPETENCES_PERSO).map(([fr, code]) => [
      `competence:${fr}`,
      `competence:${code}`,
    ]),
  ),
};
