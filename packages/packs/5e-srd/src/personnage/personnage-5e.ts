/**
 * Personnage de la 5e : le contenu de `choix` et les clés de `compteurs`.
 *
 * Les identifiants (classe, sorts, objets…) sont ceux des données du pack (`donnees/`).
 * Le contenu perso (sous-classe, historique, aptitudes d'un livre de l'utilisateur) reste
 * dans le personnage, sur l'appareil : il n'est jamais versionné ni envoyé.
 */
import {
  personnage,
  validerPersonnage,
  VERSION_SCHEMA_PERSONNAGE,
  decrireErreurs,
  echec,
  succes,
  type Personnage,
  type Resultat,
} from '@compagnon/moteur';
import { z } from 'zod';
import { manifeste5e } from '../manifeste.ts';
import { codeCarac } from '../donnees/schemas.ts';

/** Codes des caractéristiques des données (`str`, `wis`…), comme dans `donnees/`. */
const parCarac = z.partialRecord(codeCarac, z.number().int());
const ids = z.array(z.string().min(1));

/** Valeur prise pour un choix de contenu perso, à la place d'un identifiant du pack. */
export const PERSO = 'perso';

/** Une aptitude saisie par l'utilisateur depuis son livre. */
export const aptitudePerso = z.strictObject({
  /** Niveau d'acquisition ; 0 pour une aptitude sans niveau (don, trait). */
  niveau: z.number().int().min(0).max(20),
  nom: z.string(),
  texte: z.string(),
});

/** Équipement de départ choisi : une option du pack, l'or, ou repris d'un import. */
const choixEquipement = z
  .union([z.number().int().nonnegative(), z.enum(['or', 'import'])])
  .nullable();

export const choix5e = z.strictObject({
  classe: z.string().min(1).nullable(),
  niveau: z.number().int().min(1).max(20),
  /** Sous-classe du SRD, `perso`, ou null avant le niveau d'accès. */
  sousClasse: z.string().min(1).nullable(),
  sousClassePerso: z.strictObject({
    nom: z.string(),
    aptitudes: z.array(aptitudePerso),
    /** Sorts toujours préparés, identifiants du pack. */
    sorts: ids,
  }),
  historique: z.string().min(1).nullable(),
  /** Outil retenu quand l'historique en laisse un au choix (« Outils de forgeron »). */
  outilHistorique: z.string().default(''),
  historiquePerso: z.strictObject({
    nom: z.string(),
    caracteristiques: z.array(codeCarac).max(3),
    competences: z.array(z.string()).max(2),
    don: z.string(),
    outil: z.string(),
  }),
  espece: z.string().min(1).nullable(),
  /** `sm` (petite) ou `med` (moyenne), vide tant que l'espèce ne l'a pas fixée. */
  taille: z.enum(['', 'sm', 'med']),
  /** Choix offerts par l'espèce : trait → options retenues. */
  choixEspece: z.record(z.string(), ids),
  /** Tableau standard, achat de points ou saisie libre. */
  methodeCaracs: z.enum(['standard', 'point', 'manual']),
  /** Attribution du tableau standard (15, 14, 13, 12, 10, 8). */
  tableauStandard: parCarac,
  /** Valeurs de base en achat de points ou en saisie libre. */
  base: z.record(codeCarac, z.number().int().min(1).max(30)),
  /** Bonus d'historique : +2/+1 ou +1/+1/+1. */
  modeBonus: z.enum(['21', '111']),
  bonusHistorique: parCarac,
  /** Améliorations de caractéristiques par niveau : `{ "4": { "str": 1, "cha": 1 } }`. */
  ameliorations: z.record(z.string().regex(/^\d+$/), parCarac),
  competences: ids,
  /** Options d'aptitudes : `aptitude@niveau` → options retenues. */
  choixAptitudes: z.record(z.string(), ids),
  /** Sorts choisis par une aptitude ou un don (Initié à la magie…) : source → sorts. */
  sortsAuChoix: z.record(z.string(), ids),
  sortsMineurs: ids,
  sortsPrepares: ids,
  equipementClasse: choixEquipement,
  equipementHistorique: choixEquipement,
  /** PV gagnés à chaque niveau après le premier, sans la Constitution. */
  pvParNiveau: z.array(z.number().int().min(1)),
  /** Aptitudes et dons perso hors sous-classe (don d'un livre, aptitude importée…). */
  aptitudesPerso: z.array(aptitudePerso),
  alignement: z.string(),
  apparence: z.string(),
  histoire: z.string(),
  /**
   * Effets actifs et modèles d'effets du prototype, gardés tels quels : la v1.0 les
   * convertira quand les effets arriveront. Absent pour un personnage créé dans l'appli.
   */
  effetsPrototype: z
    .strictObject({ actifs: z.array(z.unknown()), modeles: z.array(z.unknown()) })
    .optional(),
});

export type Choix5e = z.infer<typeof choix5e>;
export type AptitudePerso = z.infer<typeof aptitudePerso>;

/** Personnage de la 5e : l'enveloppe générique, avec des choix de la 5e. */
export const personnage5e = personnage.extend({
  packId: z.literal(manifeste5e.id),
  choix: choix5e,
});

export type Personnage5e = z.infer<typeof personnage5e>;

/**
 * Clés de `compteurs` utilisées par la 5e. Les ressources et emplacements ont une clé
 * par élément : `emplacements.1`, `ressource.<aptitude>`, `lancementGratuit.<sort>`.
 */
export const COMPTEURS_5E = {
  xp: 'xp',
  pv: 'pv',
  pvTemporaires: 'pvTemporaires',
  ajustementPvMax: 'ajustementPvMax',
  desDeVieDepenses: 'desDeVieDepenses',
  succesMort: 'mort.succes',
  echecsMort: 'mort.echecs',
  epuisement: 'epuisement',
  inspiration: 'inspiration',
  emplacements: (niveau: number) => `emplacements.${niveau}`,
  ressource: (aptitude: string) => `ressource.${aptitude}`,
  lancementGratuit: (sort: string) => `lancementGratuit.${sort}`,
  pieces: (piece: 'pc' | 'pa' | 'pe' | 'po' | 'pp') => `pieces.${piece}`,
} as const;

/** Choix d'un personnage tout neuf, avant l'assistant. */
export function choixVides(): Choix5e {
  return {
    classe: null,
    niveau: 1,
    sousClasse: null,
    sousClassePerso: { nom: '', aptitudes: [], sorts: [] },
    historique: null,
    outilHistorique: '',
    historiquePerso: { nom: '', caracteristiques: [], competences: [], don: '', outil: '' },
    espece: null,
    taille: '',
    choixEspece: {},
    methodeCaracs: 'standard',
    tableauStandard: {},
    base: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    modeBonus: '21',
    bonusHistorique: {},
    ameliorations: {},
    competences: [],
    choixAptitudes: {},
    sortsAuChoix: {},
    sortsMineurs: [],
    sortsPrepares: [],
    equipementClasse: null,
    equipementHistorique: null,
    pvParNiveau: [],
    aptitudesPerso: [],
    alignement: '',
    apparence: '',
    histoire: '',
  };
}

/** Un personnage 5e vide, prêt pour l'assistant. */
export function nouveauPersonnage5e(id: string, maintenant: Date, nom = ''): Personnage5e {
  return {
    schemaVersion: VERSION_SCHEMA_PERSONNAGE,
    id,
    packId: manifeste5e.id,
    packVersion: manifeste5e.version,
    nom,
    choix: choixVides(),
    compteurs: { [COMPTEURS_5E.xp]: 0 },
    effetsActifs: [],
    etats: [],
    inventaire: [],
    notes: '',
    majLe: maintenant.toISOString(),
  };
}

/** Valide un personnage de la 5e : l'enveloppe, puis ses choix. */
export function validerPersonnage5e(brut: unknown): Resultat<Personnage5e> {
  const enveloppe = validerPersonnage(brut);
  if (!enveloppe.ok) return enveloppe;
  const resultat = personnage5e.safeParse(enveloppe.valeur satisfies Personnage);
  if (resultat.success) return succes(resultat.data);
  return echec(`Personnage 5e invalide :\n${decrireErreurs(resultat.error)}`);
}
