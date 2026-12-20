/**
 * Personnage générique, schéma 2 (cahier des charges, « Modèle de données »).
 *
 * Un personnage ne stocke que des choix et des compteurs : le moteur et le pack recalculent
 * tout le reste (CA, PV max, attaques…). Le contenu de `choix` est propre à chaque système :
 * c'est le pack qui le décrit et le valide. Ici, on ne fixe que l'enveloppe commune.
 */
import { z } from 'zod';
import { echec, succes, type Resultat } from '../resultat.ts';

export const VERSION_SCHEMA_PERSONNAGE = 2;

/**
 * Comment un changement agit sur sa clé. L'ordre d'application est fixé par
 * `effets/appliquer.ts` : multiplie, ajout et retrait, auPlus, auMoins, remplace.
 * `avantage` et `desavantage` ne changent pas la valeur : ils ajoutent une source nommée.
 */
export const MODES_CHANGEMENT = [
  'multiplie',
  'ajout',
  'retrait',
  'auPlus',
  'auMoins',
  'remplace',
  'avantage',
  'desavantage',
] as const;

/**
 * Un changement porté par un effet : `ca` + 2, avantage aux attaques… La clé est opaque pour
 * le moteur : c'est le pack qui sait où l'appliquer.
 */
export const changement = z.strictObject({
  cle: z.string().min(1),
  mode: z.enum(MODES_CHANGEMENT),
  /** Nombre, formule (« @prof »), dés (« 1d4 ») ou mot (« fire » pour une résistance). */
  valeur: z.union([z.number().finite(), z.string()]),
});

const communEffet = {
  id: z.string().min(1),
  /** Durée restante en secondes, ou null : jusqu'au prochain repos long. */
  resteSecondes: z.number().int().nonnegative().nullable(),
  concentration: z.boolean(),
  /** Faux : l'effet vise une autre créature, seuls ses changements « pour le lanceur » comptent. */
  surSoi: z.boolean(),
  /** Valeurs fixées à l'activation : niveau d'emplacement, modificateur d'un autre lanceur… */
  valeurs: z.record(z.string(), z.number().finite()).optional(),
  note: z.string().optional(),
};

/**
 * Un effet en cours sur le personnage.
 * - `reference` : tiré des données du pack ; seuls la référence et ses choix sont stockés, les
 *   changements sont recalculés à chaque fois (aucune valeur dérivée stockée).
 * - `perso` : écrit par l'utilisateur ; ses changements sont des choix, donc stockés.
 */
export const effetActif = z.discriminatedUnion('genre', [
  z.strictObject({
    genre: z.literal('reference'),
    /** Élément du pack, par exemple « sort:phbsplBless0000 ». */
    ref: z.string().min(1),
    /** Variante retenue parmi les effets de l'élément. */
    variante: z.number().int().nonnegative(),
    ...communEffet,
  }),
  z.strictObject({
    genre: z.literal('perso'),
    nom: z.string().min(1),
    changements: z.array(changement),
    /** États que l'effet impose, identifiants du pack. */
    etats: z.array(z.string().min(1)),
    ...communEffet,
  }),
]);

export const objetInventaire = z.strictObject({
  /** Élément du pack, absent pour un objet saisi librement. */
  elementId: z.string().min(1).optional(),
  nom: z.string().min(1),
  qte: z.number().int().nonnegative(),
  equipe: z.boolean().optional(),
});

/** Enveloppe commune à tous les systèmes. `choix` est validé ensuite par le pack. */
export const personnage = z.strictObject({
  schemaVersion: z.literal(VERSION_SCHEMA_PERSONNAGE),
  id: z.string().min(1),
  packId: z.string().min(1),
  /** Version du pack au moment de la dernière modification. */
  packVersion: z.string().min(1),
  nom: z.string(),
  /** Choix de l'assistant, propres au pack (classe, caractéristiques…). */
  choix: z.record(z.string(), z.unknown()),
  /** PV actuels, emplacements dépensés, XP… Des nombres seulement. */
  compteurs: z.record(z.string(), z.number().finite()),
  effetsActifs: z.array(effetActif),
  /** États en cours (empoisonné, à terre…), identifiants du pack. */
  etats: z.array(z.string().min(1)),
  inventaire: z.array(objetInventaire),
  notes: z.string(),
  /** Date de dernière modification, ISO 8601 en UTC. */
  majLe: z.iso.datetime(),
});

export type Changement = z.infer<typeof changement>;
export type ModeChangement = (typeof MODES_CHANGEMENT)[number];
export type EffetActif = z.infer<typeof effetActif>;
export type ObjetInventaire = z.infer<typeof objetInventaire>;
export type Personnage = z.infer<typeof personnage>;

/** Décrit les erreurs de validation de zod en français, chemin compris. */
export function decrireErreurs(erreur: z.ZodError, maximum = 10): string {
  return erreur.issues
    .slice(0, maximum)
    .map((e) => (e.path.length ? `${e.path.join('.')} : ${e.message}` : e.message))
    .join('\n');
}

/** Valide l'enveloppe d'un personnage (sans le contenu de `choix`). */
export function validerPersonnage(brut: unknown): Resultat<Personnage> {
  const resultat = personnage.safeParse(brut);
  if (resultat.success) return succes(resultat.data);
  return echec(`Personnage invalide :\n${decrireErreurs(resultat.error)}`);
}
