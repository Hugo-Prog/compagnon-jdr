import { echec, succes, type Resultat } from '../resultat.ts';
import type { ExpressionDes } from './notation.ts';

/**
 * Un tireur donne la valeur d'un dé à `faces` faces, de 1 à `faces`.
 * On l'injecte pour pouvoir tirer au hasard, rejouer un test, ou reprendre les valeurs
 * de dés physiques (ou celles qu'une animation affichera).
 */
export type Tireur = (faces: number) => number;

/** Un dé lancé : ses faces, sa valeur, et s'il compte dans le total. */
export interface DeLance {
  readonly faces: number;
  readonly valeur: number;
  /** Faux pour un dé écarté par « garder les meilleurs ou les pires ». */
  readonly garde: boolean;
}

/** Le détail d'un terme lancé, dans l'ordre de l'expression. */
export type TermeLance =
  | { readonly type: 'des'; readonly signe: 1 | -1; readonly des: readonly DeLance[] }
  | { readonly type: 'fixe'; readonly valeur: number };

/** Un jet complet : de quoi calculer, afficher ou animer chaque dé. */
export interface Jet {
  readonly total: number;
  readonly termes: readonly TermeLance[];
}

/**
 * Tirage au hasard, uniforme, avec le générateur cryptographique de l'appareil.
 * Les valeurs trop hautes sont rejetées pour éviter le biais du modulo.
 */
/** Le générateur aléatoire de l'appareil, présent dans les navigateurs comme dans Node 22. */
interface GenerateurCrypto {
  getRandomValues(tableau: Uint32Array): Uint32Array;
}
const generateur = (globalThis as unknown as { crypto: GenerateurCrypto }).crypto;

export const tireurAleatoire: Tireur = (faces) => {
  const plafond = Math.floor(0x1_0000_0000 / faces) * faces;
  const tampon = new Uint32Array(1);
  for (;;) {
    generateur.getRandomValues(tampon);
    const brut = tampon[0] ?? 0;
    if (brut < plafond) return (brut % faces) + 1;
  }
};

/** Lance une expression avec un tireur ; renvoie le total et le détail de chaque dé. */
export function lancer(expression: ExpressionDes, tireur: Tireur = tireurAleatoire): Jet {
  let total = 0;
  const termes = expression.termes.map((terme): TermeLance => {
    if (terme.type === 'fixe') {
      total += terme.valeur;
      return terme;
    }
    const valeurs = Array.from({ length: terme.nombre }, () => tireur(terme.faces));
    const gardes = indicesGardes(valeurs, terme.garder);
    const des = valeurs.map((valeur, i) => ({ faces: terme.faces, valeur, garde: gardes.has(i) }));
    total += terme.signe * des.reduce((somme, de) => somme + (de.garde ? de.valeur : 0), 0);
    return { type: 'des', signe: terme.signe, des };
  });
  return { total, termes };
}

/**
 * Lance une expression avec des valeurs déjà connues : les dés physiques saisis par le joueur.
 * Il faut exactement une valeur par dé, dans l'ordre, chacune entre 1 et le nombre de faces.
 */
export function lancerAvecValeurs(
  expression: ExpressionDes,
  valeurs: readonly number[],
): Resultat<Jet> {
  const attendus = expression.termes.flatMap((t) =>
    t.type === 'des' ? Array.from({ length: t.nombre }, () => t.faces) : [],
  );
  if (valeurs.length !== attendus.length) {
    return echec(`Il faut ${attendus.length} valeur(s) de dé, ${valeurs.length} saisie(s).`);
  }
  for (const [i, faces] of attendus.entries()) {
    const valeur = valeurs[i] ?? 0;
    if (!Number.isInteger(valeur) || valeur < 1 || valeur > faces) {
      return echec(`La valeur ${valeur} est impossible sur un d${faces}.`);
    }
  }
  let position = 0;
  return succes(lancer(expression, () => valeurs[position++] ?? 0));
}

/** Les dés d'un jet qui comptent, à plat (pratique pour repérer un 20 ou un 1 naturel). */
export function desGardes(jet: Jet): DeLance[] {
  return jet.termes.flatMap((t) => (t.type === 'des' ? t.des.filter((d) => d.garde) : []));
}

function indicesGardes(
  valeurs: readonly number[],
  garder: { sens: 'haut' | 'bas'; nombre: number } | undefined,
): Set<number> {
  const tous = valeurs.map((_, i) => i);
  if (!garder) return new Set(tous);
  // Tri stable : à valeur égale, le premier dé lancé est gardé.
  const tries = [...tous].sort((a, b) =>
    garder.sens === 'haut'
      ? (valeurs[b] ?? 0) - (valeurs[a] ?? 0)
      : (valeurs[a] ?? 0) - (valeurs[b] ?? 0),
  );
  return new Set(tries.slice(0, garder.nombre));
}
