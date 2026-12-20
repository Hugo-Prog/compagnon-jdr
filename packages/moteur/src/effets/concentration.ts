/**
 * Activation et concentration. Un seul effet de concentration à la fois ; relancer le même
 * effet remplace l'ancien.
 */

export interface AvecConcentration {
  readonly concentration: boolean;
}

/**
 * Ajoute un effet. Retire d'abord les effets identiques (selon `memeEffet`) et, si le nouveau
 * demande la concentration, celui qui la tenait.
 */
export function activer<T extends AvecConcentration>(
  effets: readonly T[],
  nouveau: T,
  memeEffet: (a: T, b: T) => boolean,
): { effets: T[]; termines: T[] } {
  const gardes: T[] = [];
  const termines: T[] = [];
  for (const e of effets) {
    if (memeEffet(e, nouveau) || (nouveau.concentration && e.concentration)) termines.push(e);
    else gardes.push(e);
  }
  return { effets: [...gardes, nouveau], termines };
}

/** Rompt la concentration : l'effet concerné prend fin. */
export function rompreConcentration<T extends AvecConcentration>(
  effets: readonly T[],
): { effets: T[]; termines: T[] } {
  return {
    effets: effets.filter((e) => !e.concentration),
    termines: effets.filter((e) => e.concentration),
  };
}

/** L'effet sur lequel on se concentre, s'il y en a un. */
export function enConcentration<T extends AvecConcentration>(effets: readonly T[]): T | undefined {
  return effets.find((e) => e.concentration);
}

/** Difficulté de la sauvegarde de concentration après des dégâts : 10, ou la moitié, 30 au plus. */
export function ddConcentration(degats: number): number {
  return Math.min(30, Math.max(10, Math.floor(Math.max(0, degats) / 2)));
}
