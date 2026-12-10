/** Attaques d'arme, DD et attaque des sorts (règles 2024). */

/**
 * Attaque d'arme : Force, ou Dextérité pour une arme à distance ; une arme de finesse
 * prend la meilleure des deux. La maîtrise s'ajoute au toucher seulement.
 */
export function attaqueArme(entree: {
  modFor: number;
  modDex: number;
  finesse?: boolean;
  distance?: boolean;
  maitrisee: boolean;
  bonusMaitrise: number;
  /** Bonus au toucher (style Archerie, arme magique…). */
  bonusToucher?: number;
  /** Bonus aux dégâts (arme magique…). */
  bonusDegats?: number;
}): { toucher: number; modDegats: number } {
  const mod = entree.distance
    ? entree.modDex
    : entree.finesse
      ? Math.max(entree.modFor, entree.modDex)
      : entree.modFor;
  const maitrise = entree.maitrisee ? entree.bonusMaitrise : 0;
  return {
    toucher: mod + maitrise + (entree.bonusToucher ?? 0),
    modDegats: mod + (entree.bonusDegats ?? 0),
  };
}

/** Notation des dégâts d'une arme : `1d8+4`, `1d6`, `1d4-1`. */
export function notationDegats(desArme: string, modDegats: number): string {
  if (modDegats === 0) return desArme;
  return modDegats > 0 ? `${desArme}+${modDegats}` : `${desArme}${modDegats}`;
}

/** DD des sorts : 8 + modificateur d'incantation + bonus de maîtrise. */
export function ddSorts(modIncantation: number, bonusMaitrise: number): number {
  return 8 + modIncantation + bonusMaitrise;
}

/** Attaque des sorts : modificateur d'incantation + bonus de maîtrise. */
export function attaqueSorts(modIncantation: number, bonusMaitrise: number): number {
  return modIncantation + bonusMaitrise;
}
