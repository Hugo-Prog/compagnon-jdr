/**
 * Jets de d20 : avantage et désavantage, 20 et 1 naturels. Générique : tout système à d20
 * (5e, et d'autres plus tard) s'en sert ; les autres systèmes l'ignorent.
 */
import { desGardes, type Jet } from './tirage.ts';

/** Mode d'un jet de d20. */
export type ModeJet = 'normal' | 'avantage' | 'desavantage';

/**
 * La formule d'un jet de d20 dans ce mode : `1d20+6` devient `2d20kh1+6` avec avantage et
 * `2d20kl1+6` avec désavantage. Une formule sans `1d20` en tête est rendue telle quelle.
 */
export function formuleD20(formule: string, mode: ModeJet): string {
  if (mode === 'normal' || !/^1?d20(?![\dk])/i.test(formule.trim())) return formule;
  return formule.trim().replace(/^1?d20/i, mode === 'avantage' ? '2d20kh1' : '2d20kl1');
}

/** Le d20 gardé d'un jet : 20 ou 1 naturel, sinon null. */
export function naturel(jet: Jet): 20 | 1 | null {
  const d20 = desGardes(jet).find((d) => d.faces === 20);
  return d20?.valeur === 20 ? 20 : d20?.valeur === 1 ? 1 : null;
}

/** Sources d'avantage et de désavantage d'un jet, par leur nom. */
export interface SourcesD20 {
  readonly avantage: readonly string[];
  readonly desavantage: readonly string[];
}

/**
 * Mode d'un jet selon ses sources : s'il y en a au moins une de chaque, avantage et
 * désavantage s'annulent, quel que soit leur nombre. Le choix manuel du joueur compte comme
 * une source de plus.
 */
export function soldeSources(sources: SourcesD20, manuel: ModeJet = 'normal'): ModeJet {
  const avantage = sources.avantage.length + (manuel === 'avantage' ? 1 : 0);
  const desavantage = sources.desavantage.length + (manuel === 'desavantage' ? 1 : 0);
  if (avantage > 0 && desavantage > 0) return 'normal';
  if (avantage > 0) return 'avantage';
  if (desavantage > 0) return 'desavantage';
  return 'normal';
}
