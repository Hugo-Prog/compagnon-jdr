/** Classe d'armure (règles 2024). Les armures et leurs valeurs viennent des données du SRD. */

export type CategorieArmure = 'legere' | 'intermediaire' | 'lourde';

export interface Armure {
  readonly categorie: CategorieArmure;
  /** CA de base de l'armure (cuir clouté 12, cotte de mailles 16…). */
  readonly base: number;
}

/**
 * Dextérité ajoutée selon la catégorie : toute (malus compris), au plus +2 (malus compris),
 * ou aucune avec une armure lourde, ni bonus ni malus.
 */
function dexterite(categorie: CategorieArmure, modDex: number): number {
  if (categorie === 'lourde') return 0;
  return categorie === 'intermediaire' ? Math.min(modDex, 2) : modDex;
}

/**
 * CA : sans armure 10 + Dextérité ; sinon base de l'armure + Dextérité selon la catégorie ;
 * plus le bouclier et les bonus fixes (style de combat Défense…).
 * Les variantes de classe (barbare, moine) arriveront avec les données des classes.
 */
export function classeArmure(entree: {
  modDex: number;
  armure?: Armure | undefined;
  bouclier?: number | undefined;
  bonus?: readonly number[];
}): number {
  const { modDex, armure } = entree;
  const base = armure ? armure.base + dexterite(armure.categorie, modDex) : 10 + modDex;
  const autres = (entree.bonus ?? []).reduce((a, b) => a + b, 0);
  return base + (entree.bouclier ?? 0) + autres;
}
