/**
 * Emplacements de sorts (SRD 5.2.1) selon la progression de la classe.
 *
 * - lanceur complet (barde, clerc, druide, ensorceleur, magicien) : table complète ;
 * - demi-lanceur (paladin, rôdeur) : en règles 2024, il dispose d'emplacements dès le
 *   niveau 1, et sa table est celle du lanceur complet au niveau ⌈niveau / 2⌉ ;
 * - magie de pacte (occultiste) : peu d'emplacements, tous du même niveau, rendus par
 *   un repos court.
 */
import { bornerNiveau } from './caracteristiques.ts';

export type Progression = 'full' | 'half' | 'pact';

/** Table du lanceur complet : nombre d'emplacements par niveau de sort, du niveau 1 au 20. */
export const EMPLACEMENTS_LANCEUR_COMPLET: readonly (readonly number[])[] = [
  [2],
  [3],
  [4, 2],
  [4, 3],
  [4, 3, 2],
  [4, 3, 3],
  [4, 3, 3, 1],
  [4, 3, 3, 2],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 2, 1, 1],
];

/** Emplacements d'un personnage, selon sa progression. */
export type Emplacements =
  | {
      readonly type: 'standard';
      /** `parNiveau[0]` : emplacements de niveau 1, etc. */
      readonly parNiveau: readonly number[];
    }
  | {
      readonly type: 'pacte';
      /** Nombre d'emplacements de pacte. */
      readonly nombre: number;
      /** Niveau de sort de tous les emplacements. */
      readonly niveauSort: number;
    };

/** Magie de pacte : nombre d'emplacements et niveau de sort, selon le niveau d'occultiste. */
function pacte(niveau: number): Emplacements {
  const nombre = niveau < 2 ? 1 : niveau < 11 ? 2 : niveau < 17 ? 3 : 4;
  const niveauSort = Math.min(5, Math.ceil(niveau / 2));
  return { type: 'pacte', nombre, niveauSort };
}

/** Emplacements de sorts au niveau de classe donné (borné entre 1 et 20). */
export function emplacementsDeSorts(progression: Progression, niveau: number): Emplacements {
  const n = bornerNiveau(niveau);
  if (progression === 'pact') return pacte(n);
  const niveauTable = progression === 'full' ? n : Math.ceil(n / 2);
  return { type: 'standard', parNiveau: EMPLACEMENTS_LANCEUR_COMPLET[niveauTable - 1] ?? [] };
}

/** Plus haut niveau de sort accessible avec ces emplacements. */
export function niveauSortMax(emplacements: Emplacements): number {
  return emplacements.type === 'pacte' ? emplacements.niveauSort : emplacements.parNiveau.length;
}
