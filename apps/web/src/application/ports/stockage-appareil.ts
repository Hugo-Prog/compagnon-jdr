/**
 * Port : la protection du stockage de l'appareil.
 *
 * Par défaut, un navigateur peut effacer les données d'un site (IndexedDB compris) s'il
 * manque de place. Un stockage « persistant » ne l'est plus sans l'accord de l'utilisateur.
 * Les packs perso n'existent que sur l'appareil : l'appli demande cette protection.
 */
export interface StockageAppareil {
  /** Vrai si le stockage est protégé ; undefined si le navigateur ne le dit pas. */
  estProtege(): Promise<boolean | undefined>;
  /** Demande la protection ; rend l'état obtenu (undefined si le navigateur ne sait pas). */
  demanderProtection(): Promise<boolean | undefined>;
}
