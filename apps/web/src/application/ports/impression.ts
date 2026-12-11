/**
 * Ports de l'impression : ce dont le cas d'usage a besoin, sans savoir comment c'est fait.
 *
 * - le PDF (pdf-lib aujourd'hui) : lire une fiche vierge, exécuter un plan d'impression ;
 * - l'empreinte SHA-256 d'un fichier (Web Crypto) ;
 * - la fiche vierge fournie par l'utilisateur (IndexedDB, sur son appareil seulement) ;
 * - le décalage d'impression mémorisé (stockage local du navigateur).
 */
import type { Decalage, PlanImpression, Resultat } from '@compagnon/moteur';

export interface GenerateurPdf {
  /** Nombre de pages d'un PDF, ou une erreur claire si le fichier n'en est pas un. */
  compterPages(octets: Uint8Array): Promise<Resultat<number>>;
  /**
   * Exécute le plan : sur une copie de la fiche vierge fournie, ou sur des pages blanches
   * créées au format du plan (fiche maison). Rend le PDF obtenu.
   */
  dessiner(
    plan: PlanImpression,
    options: { readonly fond?: Uint8Array; readonly titre: string },
  ): Promise<Uint8Array>;
}

export interface CalculEmpreinte {
  /** Empreinte SHA-256, en hexadécimal minuscule. */
  sha256(octets: Uint8Array): Promise<string>;
}

/** La fiche vierge d'un système, telle que l'utilisateur l'a fournie. */
export interface FicheVierge {
  /** Identifiant du système (une fiche par système). */
  readonly systeme: string;
  /** Nom du fichier choisi. */
  readonly nom: string;
  readonly octets: Uint8Array;
  readonly empreinte: string;
  /** Date d'ajout, ISO 8601. */
  readonly ajouteeLe: string;
}

export interface DepotFichesVierges {
  lire(systeme: string): Promise<FicheVierge | undefined>;
  /** Crée ou remplace la fiche du système. */
  enregistrer(fiche: FicheVierge): Promise<void>;
  supprimer(systeme: string): Promise<void>;
}

export interface DepotDecalages {
  lire(systeme: string): Decalage;
  enregistrer(systeme: string, decalage: Decalage): void;
}
