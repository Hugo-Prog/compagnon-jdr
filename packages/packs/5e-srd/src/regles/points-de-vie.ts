/** Points de vie : maximum, dégâts, soins et PV temporaires (règles 2024). */

export type DeVie = 6 | 8 | 10 | 12;

/** Valeur fixe d'un niveau, au lieu du jet : d6 → 4, d8 → 5, d10 → 6, d12 → 7. */
export function moyenneDeVie(de: DeVie): number {
  return de / 2 + 1;
}

/**
 * PV maximum : au niveau 1, le maximum du dé de vie ; ensuite, à chaque niveau, le jet saisi
 * (ou la moyenne fixe s'il manque) ; plus le modificateur de Constitution à chaque niveau.
 * Un niveau rapporte toujours au moins 1 PV (à vérifier contre le SRD 5.2.1 avec les données en v0.2).
 */
export function pvMax(entree: {
  de: DeVie;
  niveau: number;
  modCon: number;
  /** Jets des niveaux 2 et suivants, dans l'ordre ; la moyenne remplace un jet manquant. */
  jets?: readonly number[];
  /** Bonus de PV par niveau (Robustesse…). */
  bonusParNiveau?: number;
}): number {
  const { de, niveau, modCon } = entree;
  const parNiveau = modCon + (entree.bonusParNiveau ?? 0);
  let total = Math.max(1, de + parNiveau);
  for (let n = 2; n <= niveau; n++) {
    const jet = entree.jets?.[n - 2] ?? moyenneDeVie(de);
    total += Math.max(1, jet + parNiveau);
  }
  return total;
}

/** Ce qui bouge en jeu : PV actuels et temporaires. Le maximum, lui, est recalculé. */
export interface EtatPv {
  readonly actuels: number;
  readonly temporaires: number;
}

/** Dégâts : les PV temporaires absorbent d'abord, puis les PV actuels, sans descendre sous 0. */
export function appliquerDegats(etat: EtatPv, montant: number): EtatPv {
  const degats = Math.max(0, Math.trunc(montant));
  const absorbes = Math.min(etat.temporaires, degats);
  return {
    temporaires: etat.temporaires - absorbes,
    actuels: Math.max(0, etat.actuels - (degats - absorbes)),
  };
}

/** Soins : les PV actuels remontent sans dépasser le maximum ; les temporaires ne changent pas. */
export function appliquerSoins(etat: EtatPv, montant: number, maximum: number): EtatPv {
  const soins = Math.max(0, Math.trunc(montant));
  return { ...etat, actuels: Math.min(maximum, etat.actuels + soins) };
}

/** PV temporaires : ils ne s'additionnent pas ; on garde la plus grande valeur. */
export function recevoirPvTemporaires(etat: EtatPv, montant: number): EtatPv {
  return { ...etat, temporaires: Math.max(etat.temporaires, Math.trunc(montant)) };
}

/** À 0 PV, les jets contre la mort apparaissent. */
export function estAZero(etat: EtatPv): boolean {
  return etat.actuels === 0;
}
