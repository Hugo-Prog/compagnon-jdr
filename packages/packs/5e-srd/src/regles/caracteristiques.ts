/**
 * Caractéristiques, bonus de maîtrise et niveaux (règles 2024, SRD 5.2.1).
 * Fonctions pures : elles reçoivent tout ce dont elles ont besoin.
 */

export type Carac = 'for' | 'dex' | 'con' | 'int' | 'sag' | 'cha';

export const CARACS: readonly Carac[] = ['for', 'dex', 'con', 'int', 'sag', 'cha'];

/** Modificateur d'une caractéristique : floor((score − 10) / 2). */
export function modificateur(score: number): number {
  return Math.floor((score - 10) / 2);
}

/** Bonus de maîtrise : 2 + floor((niveau − 1) / 4), de +2 au niveau 1 à +6 au niveau 17. */
export function bonusMaitrise(niveau: number): number {
  return 2 + Math.floor((bornerNiveau(niveau) - 1) / 4);
}

/** XP requis pour atteindre chaque niveau (index 0 = niveau 1). */
export const XP_PAR_NIVEAU: readonly number[] = [
  0, 300, 900, 2_700, 6_500, 14_000, 23_000, 34_000, 48_000, 64_000, 85_000, 100_000, 120_000,
  140_000, 165_000, 195_000, 225_000, 265_000, 305_000, 355_000,
];

/** Niveau atteint avec un total d'XP (de 1 à 20). */
export function niveauDepuisXp(xp: number): number {
  let niveau = 1;
  XP_PAR_NIVEAU.forEach((seuil, index) => {
    if (xp >= seuil) niveau = index + 1;
  });
  return niveau;
}

/** Ramène un niveau entre 1 et 20. */
export function bornerNiveau(niveau: number): number {
  return Math.min(20, Math.max(1, Math.trunc(niveau)));
}

/** Écrit un bonus avec son signe, comme sur la fiche : « +3 », « −1 », « +0 ». */
export function signe(valeur: number): string {
  return valeur < 0 ? `−${Math.abs(valeur)}` : `+${valeur}`;
}
