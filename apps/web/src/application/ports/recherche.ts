/**
 * Ports de la recherche (compendium) : un index plein texte, et la mémoire des filtres.
 */

/** Un document à indexer : son identifiant et ses textes. */
export interface DocumentRecherche {
  readonly id: string;
  readonly nom: string;
  readonly autresNoms: string;
  readonly texte: string;
}

/** Un index plein texte, déjà rempli. */
export interface IndexRecherche {
  /** Les identifiants qui répondent au texte, du plus pertinent au moins pertinent. */
  chercher(texte: string): string[];
}

/** Construit un index à partir de documents (MiniSearch aujourd'hui). */
export type CreerIndexRecherche = (documents: readonly DocumentRecherche[]) => IndexRecherche;

/** Les filtres choisis dans le compendium, retenus d'une visite à l'autre, par système. */
export interface DepotFiltresCompendium {
  lire(systeme: string): Readonly<Record<string, string>>;
  enregistrer(systeme: string, filtres: Readonly<Record<string, string>>): void;
}
