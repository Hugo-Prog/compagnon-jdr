/**
 * Contrat générique du compendium : le recueil des règles d'un système, consultable et
 * cherchable hors ligne (sorts, aptitudes, dons, objets…). Chaque système décrit ses
 * familles, ses filtres et ses entrées ; l'appli les indexe et les affiche sans rien
 * connaître du système.
 */

/** Une entrée du compendium : un sort, un don, un objet… */
export interface EntreeCompendium {
  /** Identifiant dans les données du système (y compris `perso:<pack>:<id>`). */
  readonly id: string;
  /** Identifiant de la famille (« sorts »). */
  readonly famille: string;
  readonly nom: string;
  /** Autres noms reconnus par la recherche (nom anglais…). */
  readonly autresNoms: readonly string[];
  /** Une ligne sous le nom (« Niveau 1 · Abjuration »). */
  readonly resume: string;
  /** Caractéristiques en paires (« Portée : 18 m »). */
  readonly details: readonly { readonly terme: string; readonly definition: string }[];
  /** Texte de règles en HTML, fourni par le système (déjà échappé pour un contenu perso). */
  readonly html: string;
  /** Valeurs filtrables, par clé de filtre (« niveau » : « 1 », « classes » : [« paladin »]). */
  readonly filtres: Readonly<Record<string, string | readonly string[]>>;
  /** Contenu hors licence ouverte (pack perso) : badge « perso », avec le nom du pack. */
  readonly perso?: boolean;
  readonly pack?: string;
  /** Texte resté en anglais : badge « VO ». */
  readonly vo?: boolean;
}

/** Un filtre proposé pour une famille (niveau d'un sort, classe…). */
export interface FiltreCompendium {
  readonly cle: string;
  readonly libelle: string;
  /** Famille à laquelle le filtre s'applique. */
  readonly famille: string;
  readonly options: readonly { readonly valeur: string; readonly libelle: string }[];
}

export interface Compendium {
  readonly familles: readonly { readonly id: string; readonly libelle: string }[];
  readonly filtres: readonly FiltreCompendium[];
  /** Les entrées, déjà triées par nom. */
  readonly entrees: readonly EntreeCompendium[];
}

/** Ce qu'un système sait faire de son compendium. */
export interface CompendiumDuSysteme {
  /** Charge le compendium : les données du système, plus les packs perso de l'utilisateur. */
  charger(packsPerso: readonly unknown[]): Promise<Compendium>;
}
