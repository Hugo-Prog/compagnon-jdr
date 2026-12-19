/** Libellés français de l'assistant et du résumé de la 5e. */
import type { CodeCarac, CodeCompetence } from '../fiche/calculer-fiche.ts';

export const NOM_CARAC: Readonly<Record<CodeCarac, string>> = {
  str: 'Force',
  dex: 'Dextérité',
  con: 'Constitution',
  int: 'Intelligence',
  wis: 'Sagesse',
  cha: 'Charisme',
};

export const ABREGE_CARAC: Readonly<Record<CodeCarac, string>> = {
  str: 'FOR',
  dex: 'DEX',
  con: 'CON',
  int: 'INT',
  wis: 'SAG',
  cha: 'CHA',
};

export const NOM_COMPETENCE: Readonly<Record<CodeCompetence, string>> = {
  acr: 'Acrobaties',
  ani: 'Dressage',
  arc: 'Arcanes',
  ath: 'Athlétisme',
  dec: 'Tromperie',
  his: 'Histoire',
  ins: 'Intuition',
  itm: 'Intimidation',
  inv: 'Investigation',
  med: 'Médecine',
  nat: 'Nature',
  prc: 'Perception',
  prf: 'Représentation',
  per: 'Persuasion',
  rel: 'Religion',
  slt: 'Escamotage',
  ste: 'Discrétion',
  sur: 'Survie',
};

export const NOM_ECOLE: Readonly<Record<string, string>> = {
  abj: 'Abjuration',
  con: 'Invocation',
  div: 'Divination',
  enc: 'Enchantement',
  evo: 'Évocation',
  ill: 'Illusion',
  nec: 'Nécromancie',
  trs: 'Transmutation',
};

export const NOM_TAILLE: Readonly<Record<string, string>> = {
  tiny: 'Très petite',
  sm: 'Petite',
  med: 'Moyenne',
  lg: 'Grande',
};

export const NOM_ARMURE: Readonly<Record<string, string>> = {
  lgt: 'légères',
  med: 'intermédiaires',
  hvy: 'lourdes',
  shl: 'boucliers',
};

/**
 * Outils proposés quand un historique en laisse un « au choix », par famille (code des
 * données : `choice:tool:art:*` → `art`). Noms des outils de la 5e, en français.
 */
export const OUTILS_AU_CHOIX: Readonly<Record<string, readonly string[]>> = {
  art: [
    'Matériel d’alchimiste',
    'Matériel de brasseur',
    'Matériel de calligraphe',
    'Outils de charpentier',
    'Outils de cartographe',
    'Outils de cordonnier',
    'Ustensiles de cuisinier',
    'Outils de souffleur de verre',
    'Outils de joaillier',
    'Outils de tanneur',
    'Outils de maçon',
    'Matériel de peintre',
    'Outils de potier',
    'Outils de forgeron',
    'Outils de bricoleur',
    'Outils de tisserand',
    'Outils de sculpteur sur bois',
  ],
  music: [
    'Chalemie',
    'Cor',
    'Cornemuse',
    'Flûte',
    'Flûte de Pan',
    'Luth',
    'Lyre',
    'Tambour',
    'Tympanon',
    'Viole',
  ],
  game: ['Cartes à jouer', 'Dés', 'Échecs draconiques', 'Jeu des trois dragons'],
};

/** La famille d'un outil au choix (`choice:tool:art:*` → `art`), ou undefined. */
export function familleOutilAuChoix(outil: string | undefined): string | undefined {
  if (!outil?.startsWith('choice:')) return undefined;
  return Object.keys(OUTILS_AU_CHOIX).find((f) => outil.includes(`:${f}:`));
}

export const NOM_DEGATS: Readonly<Record<string, string>> = {
  acid: 'acide',
  bludgeoning: 'contondants',
  cold: 'froid',
  fire: 'feu',
  force: 'force',
  lightning: 'foudre',
  necrotic: 'nécrotiques',
  piercing: 'perforants',
  poison: 'poison',
  psychic: 'psychiques',
  radiant: 'radiants',
  slashing: 'tranchants',
  thunder: 'tonnerre',
};

/** Objets d'un équipement de départ « au choix » (`other`) ou focaliseur (`focus`). */
export const NOM_OBJET_AU_CHOIX: Readonly<Record<string, string>> = {
  music: 'Instrument de musique',
  game: 'Jeu',
  art: 'Outils d’artisan',
  holy: 'Symbole sacré',
};

export const ALIGNEMENTS = [
  'Loyal bon',
  'Neutre bon',
  'Chaotique bon',
  'Loyal neutre',
  'Neutre',
  'Chaotique neutre',
  'Loyal mauvais',
  'Neutre mauvais',
  'Chaotique mauvais',
] as const;

export const PIECES = [
  ['pc', 'Pièces de cuivre'],
  ['pa', 'Pièces d’argent'],
  ['pe', 'Pièces d’électrum'],
  ['po', 'Pièces d’or'],
  ['pp', 'Pièces de platine'],
] as const;

/** « 2 sorts mineurs », « 1 compétence » : le nom s'accorde avec le nombre. */
export const pluriel = (n: number, singulier: string, plurielForme = `${singulier}s`) =>
  `${n} ${n > 1 ? plurielForme : singulier}`;
