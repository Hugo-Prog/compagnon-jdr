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
