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

/** Un changement appliqué par un effet actif (v1.0) : `ca` + 1, avantage aux sauvegardes… */
export const effet = z.strictObject({
  cle: z.string().min(1),
  type: z.enum(['ajout', 'remplace', 'avantage', 'desavantage']),
  /** Nombre, formule ou dés (« 1d4 »). */
  valeur: z.string(),
});

export const effetActif = z.strictObject({
  id: z.string().min(1),
  /** Ce qui produit l'effet : identifiant d'un sort, d'une aptitude, d'un état… */
  source: z.string().min(1),
  effets: z.array(effet),
  /** Durée restante en secondes, ou null pour un effet sans limite. */
  resteSecondes: z.number().int().nonnegative().nullable(),
  concentration: z.boolean(),
});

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

export type Effet = z.infer<typeof effet>;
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
