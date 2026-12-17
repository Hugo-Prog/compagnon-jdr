/**
 * Libellés français de la fiche imprimée : caractéristiques, compétences, types de dégâts,
 * maîtrises. Ce sont des termes de règles du SRD, sans texte d'un livre commercial.
 */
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

export const TYPE_DEGATS: Readonly<Record<string, string>> = {
  acid: 'acide',
  bludgeoning: 'contondant',
  cold: 'froid',
  fire: 'feu',
  force: 'force',
  lightning: 'foudre',
  necrotic: 'nécrotique',
  piercing: 'perforant',
  poison: 'poison',
  psychic: 'psychique',
  radiant: 'radiant',
  slashing: 'tranchant',
  thunder: 'tonnerre',
};

const ARMES: Readonly<Record<string, string>> = {
  sim: 'Armes courantes',
  mar: 'Armes de guerre',
  'mar:handcrossbow': 'arbalète de poing',
  'mar:rapier': 'rapière',
  'mar:scimitar': 'cimeterre',
  'mar:shortsword': 'épée courte',
  'mar:whip': 'fouet',
};

/** Maîtrise d'armes, code des données (`sim`, `mar:rapier`…) → libellé. */
export const nomMaitriseArme = (code: string): string => ARMES[code] ?? code;

const OUTILS: Readonly<Record<string, string>> = {
  'art:calligrapher': 'matériel de calligraphe',
  thief: 'outils de voleur',
  herb: 'matériel d’herboriste',
};

/** Maîtrise d'outil, code des données (`thief`, `choice:…`) → libellé. */
export function nomOutil(code: string): string {
  if (code.startsWith('choice:'))
    return code.includes('game')
      ? 'un jeu au choix'
      : code.includes('music')
        ? 'un instrument au choix'
        : code.includes(':art:')
          ? 'un outil d’artisan au choix'
          : 'un outil au choix';
  return OUTILS[code] ?? code;
}

/** Bonus signé, avec le vrai signe moins : +3, −1. */
export const signe = (n: number): string => (n < 0 ? '−' : '+') + Math.abs(n);

/** Distance en pieds → mètres, comme sur la fiche : 30 → « 9 m ». */
export const metres = (pieds: number): string => `${((pieds / 5) * 1.5).toLocaleString('fr-FR')} m`;
