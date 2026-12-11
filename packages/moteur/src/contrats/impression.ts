/**
 * Contrat de l'impression : un système décrit ce qu'il faut dessiner, l'appli le dessine.
 *
 * Le pack d'un système ne touche jamais au PDF. Il produit un **plan d'impression** : une
 * liste d'instructions simples (masquer, écrire, cocher, encadrer…), en points, origine en
 * haut à gauche de la page. L'infrastructure de l'appli exécute ce plan avec pdf-lib, soit
 * sur la fiche vierge que l'utilisateur a fournie, soit sur des pages blanches (fiche maison).
 *
 * Ce format générique reste minimal en v0.2. Le format générique des gabarits
 * (`GabaritImpression` du cahier des charges) sera tiré de deux systèmes réels en v1.5.
 */
import type { Resultat } from '../resultat.ts';
import type { Personnage } from './personnage.ts';

/** 1 mm en points (1/72 de pouce). */
export const POINTS_PAR_MM = 72 / 25.4;

/** Format A4 en points. */
export const A4 = { largeur: 595.28, hauteur: 841.89 } as const;

/** Encre d'une valeur : le bleu stylo pour ce que l'appli remplit, le noir pour le décor. */
export type Encre = 'stylo' | 'impression' | 'discret';

/** Un rectangle blanc qui cache un élément de la fiche vierge (« ... », en-tête…). */
export interface InstructionMasque {
  readonly type: 'masque';
  readonly page: number;
  readonly x: number;
  readonly y: number;
  readonly largeur: number;
  readonly hauteur: number;
}

/** Un texte sur une ligne. `y` est la ligne de base. */
export interface InstructionTexte {
  readonly type: 'texte';
  readonly page: number;
  readonly x: number;
  readonly y: number;
  readonly texte: string;
  readonly taille: number;
  /** Centré sur `x`, ou commencé à `x`. */
  readonly alignement: 'gauche' | 'centre';
  /** Largeur à ne pas dépasser : le texte rapetisse, puis est coupé avec « … ». */
  readonly largeurMax?: number;
  readonly gras?: boolean;
  readonly encre?: Encre;
}

/** Une case cochée d'une croix, centrée sur (x, y). */
export interface InstructionCroix {
  readonly type: 'croix';
  readonly page: number;
  readonly x: number;
  readonly y: number;
}

/**
 * Un texte long qui coule dans une ou plusieurs colonnes, de haut en bas, puis de colonne
 * en colonne. Il rapetisse d'un demi-point à la fois jusqu'à `tailleMin` pour tout tenir.
 */
export interface InstructionZone {
  readonly type: 'zone';
  readonly page: number;
  /** Colonnes : coin haut gauche (ligne de base de la première ligne) et largeur. */
  readonly colonnes: readonly {
    readonly x: number;
    readonly y: number;
    readonly largeur: number;
  }[];
  /** Ligne de base la plus basse autorisée. */
  readonly basY: number;
  readonly texte: string;
  readonly taille: number;
  readonly tailleMin: number;
  /** Écart entre deux lignes, en multiple de la taille du texte (1,3 par défaut). */
  readonly interligne?: number;
  readonly encre?: Encre;
}

/** Un cadre, pour le dessin de la fiche maison. */
export interface InstructionCadre {
  readonly type: 'cadre';
  readonly page: number;
  readonly x: number;
  readonly y: number;
  readonly largeur: number;
  readonly hauteur: number;
  readonly epaisseur?: number;
  /** Fond légèrement teinté, pour un titre de section. */
  readonly fond?: boolean;
}

/** Un trait, pour le dessin de la fiche maison (lignes d'un tableau). */
export interface InstructionTrait {
  readonly type: 'trait';
  readonly page: number;
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
  readonly epaisseur?: number;
}

export type InstructionImpression =
  | InstructionMasque
  | InstructionTexte
  | InstructionCroix
  | InstructionZone
  | InstructionCadre
  | InstructionTrait;

/** Tout ce qu'il faut dessiner, page par page. */
export interface PlanImpression {
  /** Nombre de pages : celles de la fiche fournie, ou à créer pour une fiche maison. */
  readonly pages: number;
  /** Taille des pages à créer (fiche maison), en points. */
  readonly format: { readonly largeur: number; readonly hauteur: number };
  readonly instructions: readonly InstructionImpression[];
}

/** Décalage en millimètres, pour une fiche imprimée avec d'autres marges. */
export interface Decalage {
  /** Vers la droite. */
  readonly x: number;
  /** Vers le bas. */
  readonly y: number;
}

export const SANS_DECALAGE: Decalage = { x: 0, y: 0 };

/**
 * Déplace tout le plan du décalage donné (en mm) : vers la droite et vers le bas pour des
 * valeurs positives. Fonction pure : le plan d'origine n'est pas modifié.
 */
export function decalerPlan(plan: PlanImpression, decalage: Decalage): PlanImpression {
  const dx = decalage.x * POINTS_PAR_MM;
  const dy = decalage.y * POINTS_PAR_MM;
  if (!dx && !dy) return plan;
  const instructions = plan.instructions.map((i): InstructionImpression => {
    switch (i.type) {
      case 'zone':
        return {
          ...i,
          colonnes: i.colonnes.map((c) => ({ ...c, x: c.x + dx, y: c.y + dy })),
          basY: i.basY + dy,
        };
      case 'trait':
        return { ...i, x1: i.x1 + dx, y1: i.y1 + dy, x2: i.x2 + dx, y2: i.y2 + dy };
      default:
        return { ...i, x: i.x + dx, y: i.y + dy };
    }
  });
  return { ...plan, instructions };
}

/** Une fiche officielle que le système sait remplir. */
export interface FicheOfficielle {
  /** Identifiant stable, ex. « dnd2024-aidedd ». */
  readonly id: string;
  /** Nom affiché, ex. « fiche 2024 imprimée depuis aide-dd (A4) ». */
  readonly nom: string;
  /** Nombre de pages attendu : une fiche plus courte est refusée. */
  readonly pages: number;
  /**
   * Empreintes SHA-256 (hexadécimal) des fichiers vierges connus. Une fiche à l'empreinte
   * inconnue reste imprimable, avec un avertissement. Une empreinte ne contient rien de la
   * fiche elle-même.
   */
  readonly empreintes: readonly string[];
}

/** Ce dont le système a besoin en plus du personnage. */
export interface ContexteImpression {
  /** Fichiers des packs perso de l'utilisateur pour ce système, tels qu'importés. */
  readonly packsPerso: readonly unknown[];
}

/** Ce que les briques génériques savent imprimer pour un système. */
export interface ImpressionDuSysteme {
  /** Fiches officielles que le système sait remplir, la plus courante en premier. */
  readonly fichesOfficielles: readonly FicheOfficielle[];
  /** Plan pour remplir la fiche officielle fournie par l'utilisateur. */
  planFicheOfficielle(
    personnage: Personnage,
    ficheId: string,
    contexte: ContexteImpression,
  ): Promise<Resultat<PlanImpression>>;
  /** Plan de la fiche maison : son dessin et ses valeurs, sur des pages blanches. */
  planFicheMaison(
    personnage: Personnage,
    contexte: ContexteImpression,
  ): Promise<Resultat<PlanImpression>>;
}
