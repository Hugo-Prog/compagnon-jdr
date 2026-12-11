/**
 * Gabarit d'une fiche 5e : la position de chaque champ, en points, origine en haut à
 * gauche de la page.
 *
 * C'est le format mesuré sur la fiche officielle imprimée depuis aide-dd
 * (`gabarit-fiche-dnd2024-aidedd.json`), gardé tel quel en v0.2 (décision 4 du périmètre
 * v0.2). La fiche maison en suit le même format : les deux se remplissent avec le même code.
 *
 * Abréviations du format mesuré : `blank` (masques blancs), `txt` (textes d'une ligne),
 * `abil` (caractéristiques), `boxes` (zones de texte long), `slots` (emplacements de sorts).
 */
import { z } from 'zod';
import { decrireErreurs, echec, succes, type Resultat } from '@compagnon/moteur';
import { codeCarac, codeCompetence } from '../donnees/schemas.ts';

const page = z.number().int().min(0);
const coord = z.number();

/** [page, x, y, taille, alignement, largeur max] : une valeur d'une ligne. */
const champTexte = z.union([
  z.tuple([page, coord, coord, z.number().positive(), z.enum(['l', 'c'])]),
  z.tuple([page, coord, coord, z.number().positive(), z.enum(['l', 'c']), z.number().positive()]),
]);

/** [page, colonnes [x, y, largeur], y bas] : une zone de texte long. */
const zone = z.tuple([page, z.array(z.tuple([coord, coord, z.number().positive()])).min(1), coord]);

/** Noms des valeurs d'une ligne que le gabarit peut placer. */
export const CHAMPS_TEXTE = [
  'name',
  'bg',
  'cls',
  'species',
  'sub',
  'level',
  'xp',
  'ac',
  'hpTemp',
  'hpMax',
  'hdSpent',
  'hdMax',
  'prof',
  'init',
  'speed',
  'size',
  'passive',
  'spAbility',
  'spMod',
  'spDc',
  'spAtk',
  'align',
] as const;
export type ChampTexte = (typeof CHAMPS_TEXTE)[number];

/** Zones de texte long. */
export const ZONES = [
  'features',
  'spTraits',
  'feats',
  'weapons',
  'tools',
  'aspect',
  'story',
  'langs',
  'equip',
  'notes',
] as const;
export type Zone = (typeof ZONES)[number];

export const gabaritFiche5e = z.object({
  format: z.literal('gabarit-impression'),
  version: z.literal(1),
  systeme: z.literal('5e-2024'),
  description: z.string().min(1),
  /** Empreintes SHA-256 des fiches vierges connues (absentes pour la fiche maison). */
  empreintes: z.array(z.string().regex(/^[0-9a-f]{64}$/)).default([]),
  /** Masques blancs : [page, x, y, largeur, hauteur]. */
  blank: z.array(z.tuple([page, coord, coord, z.number().positive(), z.number().positive()])),
  txt: z.partialRecord(z.enum(CHAMPS_TEXTE), champTexte),
  /** Centre de chaque caractéristique : le modificateur y est écrit en grand. */
  abil: z.record(codeCarac, z.tuple([coord, coord])),
  /** Abscisse du score, selon l'abscisse du modificateur (une par colonne de la fiche). */
  scoreX: z.record(z.string(), coord),
  /** Ligne de base du score, sous le centre de la caractéristique (2 pt par défaut). */
  scoreDy: coord.default(2),
  /** Sauvegardes et compétences : [colonne, haut de la ligne]. */
  saves: z.record(codeCarac, z.tuple([z.number().int().min(0), coord])),
  skills: z.partialRecord(codeCompetence, z.tuple([z.number().int().min(0), coord])),
  /** Par colonne : abscisse de la case de maîtrise et de la valeur. */
  colBox: z.array(coord).min(1),
  colVal: z.array(coord).min(1),
  attacks: z.object({
    rows: z.array(coord),
    x: z.tuple([coord, coord, coord, coord]),
    w: z.tuple([coord, coord, coord, coord]),
    size: z.number().positive(),
  }),
  boxes: z.record(z.enum(ZONES), zone),
  armor: z.record(z.enum(['lgt', 'med', 'hvy', 'shl']), z.tuple([coord, coord])),
  shield: z.tuple([coord, coord]),
  insp: z.tuple([coord, coord]),
  /** Emplacements de sorts : 3 colonnes de 3 niveaux. Page 1 par défaut. */
  slots: z.object({ p: page.default(1), x: z.array(coord).length(3), y: z.array(coord).length(3) }),
  /** Pièces, sur une ligne. Page 1 par défaut. */
  coins: z.object({
    p: page.default(1),
    pc: coord,
    pa: coord,
    pe: coord,
    po: coord,
    pp: coord,
    y: coord,
  }),
  /** Tableau des sorts, sur une ou plusieurs pages : les traits horizontaux de ses lignes. */
  spells: z.array(z.object({ p: page, lines: z.array(coord).min(2) })),
  /**
   * Colonnes du tableau des sorts : niveau, nom, temps, portée, composantes, notes. Une
   * abscisse nulle laisse la colonne vide (quand les composantes sont des cases à cocher).
   */
  spellCols: z.object({
    x: z.array(coord.nullable()).length(6),
    w: z.array(coord).length(6),
    size: z.number().positive(),
  }),
  /**
   * Cases « concentration, rituel, matériel » de chaque ligne de sort : abscisses de leurs
   * centres, et ordonnée par rapport au trait sous la ligne. Avec `dessiner`, l'appli dessine
   * elle-même les losanges et leurs lettres (la fiche n'a qu'une colonne vide).
   */
  spellMarques: z
    .object({ x: z.tuple([coord, coord, coord]), dy: coord, dessiner: z.boolean().default(false) })
    .optional(),
});

export type GabaritFiche5e = z.infer<typeof gabaritFiche5e>;

/** Valide un gabarit ; les erreurs sont décrites avec leur chemin. */
export function lireGabarit5e(brut: unknown): Resultat<GabaritFiche5e> {
  const lu = gabaritFiche5e.safeParse(brut);
  if (lu.success) return succes(lu.data);
  return echec(`Gabarit d’impression invalide :\n${decrireErreurs(lu.error)}`);
}
