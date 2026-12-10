/**
 * Journal d'une salle de jeu (v3) : chaque action de partie est un événement,
 * numéroté par le relais. L'état d'une salle se reconstruit en rejouant le journal.
 * Squelette posé en v0.1 ; les types précis et les réducteurs arrivent en v3.
 */

export const VERSION_SCHEMA_EVENEMENTS = 1;

export interface Evenement {
  /** Numéro d'ordre attribué par le relais. */
  readonly seq: number;
  readonly salle: string;
  readonly auteur: string;
  /** Date ISO 8601. */
  readonly le: string;
  readonly type: string;
  /** Charge propre au type, validée par schéma à la réception. */
  readonly charge: unknown;
}

/** Remet les événements dans l'ordre du relais, sans modifier la liste reçue. */
export function ordonner(evenements: readonly Evenement[]): Evenement[] {
  return [...evenements].sort((a, b) => a.seq - b.seq);
}
