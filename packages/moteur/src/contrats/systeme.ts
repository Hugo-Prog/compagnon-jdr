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
import type { Resultat } from '../resultat.ts';
import type { ImpressionDuSysteme } from './impression.ts';
import type { PacksPersoDuSysteme } from './pack-perso.ts';
import type { CompendiumDuSysteme } from './compendium.ts';
import type { Personnage } from './personnage.ts';
import type { Action, VuePage } from './vue.ts';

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

/** Ce que l'import d'un personnage a repris, converti ou laissé à vérifier. */
export interface RapportImport {
  /** Éléments reconnus et repris tels quels. */
  readonly repris: readonly string[];
  /** Éléments hors licence ouverte, devenus du contenu perso à compléter. */
  readonly perso: readonly string[];
  /** Points que l'utilisateur doit vérifier lui-même. */
  readonly aVerifier: readonly string[];
}

/** Ce dont un importeur a besoin en plus du fichier. */
export interface ContexteImport {
  /** Identifiant du personnage créé. */
  readonly id: string;
  readonly maintenant: Date;
  /** Fichiers des packs perso de l'utilisateur pour ce système, tels qu'importés. */
  readonly packsPerso: readonly unknown[];
}

/** Un format de fichier d'une autre appli, qu'un système sait convertir en personnage. */
export interface ImporteurPersonnage {
  /** Identifiant stable, ex. « aide-dd ». */
  readonly id: string;
  /** Libellé du bouton, ex. « Importer depuis aide-dd (XML) ». */
  readonly libelle: string;
  /** Types acceptés par le champ de fichier (attribut `accept`). */
  readonly accepte: string;
  /** Convertit le texte du fichier. Fonction pure : rien n'est enregistré ici. */
  importer(
    texte: string,
    contexte: ContexteImport,
  ): Promise<Resultat<{ readonly personnage: Personnage; readonly rapport: RapportImport }>>;
}

/** Une étape de l'assistant, et ce qui lui manque pour être complète. */
export interface EtapeAssistant {
  readonly id: string;
  readonly titre: string;
  /** Ce qu'il reste à faire (« Choisis 2 compétences de classe (0 pour l'instant). »), ou vide. */
  readonly manque: string;
}

/**
 * Ce que le système sait faire d'un personnage dans l'assistant et le résumé. Fonctions
 * pures et synchrones : les données du système (et les packs perso) sont déjà chargées.
 */
export interface EditeurPersonnage {
  /** Étapes à montrer pour ce personnage, dans l'ordre : elles changent avec ses choix. */
  etapes(personnage: Personnage): readonly EtapeAssistant[];
  /** Contenu d'une étape. */
  etape(personnage: Personnage, etapeId: string): VuePage;
  /** Résumé calculé du personnage (« Mon personnage »), avec ses quelques champs modifiables. */
  resume(personnage: Personnage): VuePage;
  /**
   * La fiche de jeu, pendant une partie : seuls les champs qui bougent en jeu (PV,
   * ressources, repos…) s'y modifient, par `appliquer`. Facultative pour un système.
   */
  jeu?(personnage: Personnage): VuePage;
  /**
   * Applique une action de l'utilisateur et rend le nouveau personnage. Un choix en amont
   * efface les choix devenus invalides en aval (une autre classe efface les compétences de
   * classe…). Une action inconnue ne change rien.
   */
  appliquer(personnage: Personnage, action: Action): Personnage;
  /** Dernières retouches avant d'enregistrer la sortie de l'assistant (PV actuels…). */
  terminer(personnage: Personnage): Personnage;
}

/** Un personnage d'un ancien format (schéma 1 du prototype…), converti au schéma actuel. */
export interface PersonnageMigre {
  readonly personnage: Personnage;
  /** Ce que l'utilisateur doit savoir : champs ajustés, effets mis de côté… */
  readonly remarques: readonly string[];
}

/** Ce que les briques génériques savent faire des personnages d'un système. */
export interface PersonnagesDuSysteme {
  /** Un personnage vide, prêt pour l'assistant. */
  nouveau(id: string, maintenant: Date, nom: string): Personnage;
  /** Valide un personnage stocké ou importé : l'enveloppe, puis les choix propres au système. */
  valider(brut: unknown): Resultat<Personnage>;
  /** Formats d'autres applis que le système sait importer. */
  readonly importeurs?: readonly ImporteurPersonnage[];
  /**
   * Convertit un personnage d'un ancien schéma (export JSON du prototype…). Fonction pure :
   * rien n'est enregistré ici. Absent si le système n'a pas d'ancien format.
   */
  migrer?(brut: unknown, maintenant: Date): Resultat<PersonnageMigre>;
  /**
   * Noms du contenu perso (hors licence ouverte) que contient le personnage : l'export JSON
   * prévient l'utilisateur que ce contenu part dans le fichier.
   */
  contenuPerso?(personnage: Personnage): readonly string[];
  /**
   * Prépare l'assistant et le résumé : charge les données du système, avec les packs perso
   * de l'utilisateur (fichiers tels qu'importés).
   */
  editeur?(packsPerso: readonly unknown[]): Promise<EditeurPersonnage>;
}

/** Un système de jeu, tel que les briques génériques le voient. */
export interface SystemeDeJeu {
  readonly manifeste: ManifesteSysteme;
  /** Absent pour un système qui ne propose pas encore de personnages. */
  readonly personnages?: PersonnagesDuSysteme;
  /** Absent pour un système qui n'accepte pas de pack perso. */
  readonly packsPerso?: PacksPersoDuSysteme;
  /** Absent pour un système qui ne sait pas encore imprimer de fiche. */
  readonly impression?: ImpressionDuSysteme;
  /** Le recueil des règles, consultable hors ligne (facultatif). */
  readonly compendium?: CompendiumDuSysteme;
}
