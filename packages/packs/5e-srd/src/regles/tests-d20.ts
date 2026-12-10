/**
 * Tests de d20 : jets de sauvegarde, compétences, initiative, perception passive,
 * avantage et désavantage (règles 2024).
 */

/** Niveau de maîtrise d'une sauvegarde ou d'une compétence. */
export type Maitrise = 'aucune' | 'maitrise' | 'expertise';

/** Bonus d'un test : modificateur, plus la maîtrise (doublée avec l'expertise), plus des bonus. */
export function bonusTest(entree: {
  modCarac: number;
  maitrise: Maitrise;
  bonusMaitrise: number;
  bonus?: readonly number[];
}): number {
  const multiplicateur = { aucune: 0, maitrise: 1, expertise: 2 }[entree.maitrise];
  const autres = (entree.bonus ?? []).reduce((a, b) => a + b, 0);
  return entree.modCarac + multiplicateur * entree.bonusMaitrise + autres;
}

/** Perception passive (et autres valeurs passives) : 10 + bonus du test. */
export function valeurPassive(bonus: number): number {
  return 10 + bonus;
}

/** Initiative : modificateur de Dextérité, plus les bonus (par exemple le don Vigilant). */
export function initiative(modDex: number, bonus: readonly number[] = []): number {
  return modDex + bonus.reduce((a, b) => a + b, 0);
}

export type ModeD20 = 'normal' | 'avantage' | 'desavantage';

/**
 * Avantage et désavantage : s'il y a au moins une source de chaque, ils s'annulent,
 * quel que soit le nombre de sources.
 */
export function modeD20(sourcesAvantage: number, sourcesDesavantage: number): ModeD20 {
  if (sourcesAvantage > 0 && sourcesDesavantage > 0) return 'normal';
  if (sourcesAvantage > 0) return 'avantage';
  if (sourcesDesavantage > 0) return 'desavantage';
  return 'normal';
}

/** Notation de dés d'un test de d20 : `1d20+5`, `2d20kh1+5` (avantage), `2d20kl1-1`. */
export function notationD20(mode: ModeD20, bonus: number): string {
  const des = { normal: '1d20', avantage: '2d20kh1', desavantage: '2d20kl1' }[mode];
  if (bonus === 0) return des;
  return bonus > 0 ? `${des}+${bonus}` : `${des}${bonus}`;
}

/** Lecture d'un d20 naturel : un 20 et un 1 sont signalés. */
export function lireD20Naturel(valeur: number): { critique: boolean; echecCritique: boolean } {
  return { critique: valeur === 20, echecCritique: valeur === 1 };
}
