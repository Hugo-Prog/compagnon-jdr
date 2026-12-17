/**
 * Port : où vivent les packs perso de l'utilisateur (IndexedDB aujourd'hui).
 *
 * Un pack perso contient le texte de livres que l'utilisateur possède : il reste sur
 * l'appareil. Le dépôt garde le fichier tel qu'il a été importé ; le cas d'usage le
 * revalide à chaque lecture avec le système concerné, pour profiter des corrections.
 */
export interface LignePackPerso {
  /** `<systeme>:<id>` : un pack par identifiant et par système. */
  readonly cle: string;
  readonly systeme: string;
  readonly id: string;
  /** Date d'import, ISO 8601. */
  readonly importeLe: string;
  /** Le fichier importé, tel quel. */
  readonly contenu: unknown;
  /**
   * Textes collés par l'utilisateur dans l'appli, par identifiant complet d'élément. Ils
   * complètent ou remplacent ceux du fichier, et sont gardés quand le pack est réimporté.
   */
  readonly textes?: Readonly<Record<string, string>>;
}

export interface DepotPacksPerso {
  lister(): Promise<unknown[]>;
  lire(cle: string): Promise<unknown>;
  /** Crée ou remplace le pack qui a cette clé. */
  enregistrer(ligne: LignePackPerso): Promise<void>;
  supprimer(cle: string): Promise<void>;
}
