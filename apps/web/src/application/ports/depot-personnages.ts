/**
 * Port : où vivent les personnages de l'utilisateur (IndexedDB aujourd'hui).
 *
 * Le dépôt range et rend des objets sans les interpréter : c'est le cas d'usage qui les
 * valide avec le système concerné. Un personnage abîmé ou d'un ancien schéma ne fait donc
 * jamais planter l'appli.
 */
export interface DepotPersonnages {
  /** Tous les personnages stockés, tels quels. */
  listerBruts(): Promise<unknown[]>;
  lireBrut(id: string): Promise<unknown>;
  /** Crée ou remplace le personnage qui a cet identifiant. */
  enregistrer(personnage: {
    readonly id: string;
    readonly packId: string;
    readonly [cle: string]: unknown;
  }): Promise<void>;
  supprimer(id: string): Promise<void>;
}
