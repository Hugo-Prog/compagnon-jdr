/**
 * Contrats que chaque système de jeu remplit.
 *
 * Les briques génériques de l'appli (accueil, assistant, fiche, dés, impression, import…)
 * ne connaissent que ces contrats, jamais un système précis. Un pack livré avec l'appli
 * les remplit avec un module TypeScript ; un pack importé (v5) les remplira avec des
 * données seulement, sans code.
 *
 * Les contrats grandissent avec les briques : chaque version ajoute ce dont elle a besoin.
 */

/** Licence ouverte sous laquelle un système est livré, avec sa mention obligatoire. */
export interface LicenceSysteme {
  /** Nom court de la licence, par exemple « CC-BY-4.0 ». */
  readonly nom: string;
  /** Adresse du texte de la licence. */
  readonly url: string;
  /** Mention d'attribution à afficher telle quelle dans l'appli. */
  readonly attribution: string;
}

/** Ce qu'il faut savoir d'un système pour le proposer à l'accueil. */
export interface ManifesteSysteme {
  /** Identifiant stable, par exemple « 5e-srd ». */
  readonly id: string;
  /** Version du pack (SemVer). */
  readonly version: string;
  /** Nom affiché, sans aucune marque protégée. */
  readonly nom: string;
  /** Phrase courte qui décrit le système à l'accueil. */
  readonly description: string;
  readonly licence: LicenceSysteme;
  /** Un pack livré peut contenir du code ; un pack importé, jamais. */
  readonly origine: 'livre-avec-appli' | 'importe';
}

/** Un système de jeu, tel que les briques génériques le voient. */
export interface SystemeDeJeu {
  readonly manifeste: ManifesteSysteme;
}
