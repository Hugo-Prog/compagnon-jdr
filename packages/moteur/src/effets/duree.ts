/** Durée des effets : le temps qui passe, les repos, et l'affichage du temps restant. */

export const ROUND = 6;
export const MINUTE = 60;
export const HEURE = 3600;
export const REPOS_COURT = HEURE;
export const REPOS_LONG = 8 * HEURE;

/** Ce qu'il faut d'un effet pour le faire vieillir. */
export interface AvecDuree {
  /** Secondes restantes, ou null : jusqu'au prochain repos long. */
  readonly resteSecondes: number | null;
}

/**
 * Fait passer le temps : chaque effet perd `secondes` et prend fin à 0. Les effets sans durée
 * (null) ne prennent fin qu'avec un repos long.
 */
export function avancer<T extends AvecDuree>(
  effets: readonly T[],
  secondes: number,
  options: { readonly reposLong?: boolean } = {},
): { restants: T[]; termines: T[] } {
  const restants: T[] = [];
  const termines: T[] = [];
  for (const e of effets) {
    if (e.resteSecondes === null) {
      (options.reposLong ? termines : restants).push(e);
      continue;
    }
    const reste = e.resteSecondes - Math.max(0, secondes);
    if (reste <= 0) termines.push(e);
    else restants.push({ ...e, resteSecondes: reste });
  }
  return { restants, termines };
}

/** « 3 rounds » jusqu'à une minute, puis « 10 min », « 8 h », « jusqu’au repos long ». */
export function libelleDuree(secondes: number | null): string {
  if (secondes === null) return 'jusqu’au repos long';
  if (secondes <= MINUTE) {
    const rounds = Math.max(1, Math.ceil(secondes / ROUND));
    return `${rounds} round${rounds > 1 ? 's' : ''}`;
  }
  if (secondes < HEURE) return `${Math.ceil(secondes / MINUTE)} min`;
  const heures = Math.floor(secondes / HEURE);
  const minutes = Math.ceil((secondes % HEURE) / MINUTE);
  return minutes ? `${heures} h ${minutes} min` : `${heures} h`;
}
