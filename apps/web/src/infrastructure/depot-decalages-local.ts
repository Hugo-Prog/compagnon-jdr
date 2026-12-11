/**
 * Adaptateur : le décalage d'impression de chaque système, dans le stockage local du
 * navigateur. Sans stockage (navigation privée stricte), il vaut pour la visite seulement.
 */
import { SANS_DECALAGE, type Decalage } from '@compagnon/moteur';
import type { DepotDecalages } from '../application/ports/impression.ts';

const CLE = 'compagnon-jdr:decalage-impression';
const VERSION = 1;

type Decalages = Record<string, Decalage>;

/** Relit sans faire confiance : une valeur abîmée revient à « sans décalage ». */
function relire(brut: string | null): Decalages {
  if (brut === null) return {};
  try {
    const lu: unknown = JSON.parse(brut);
    if (typeof lu !== 'object' || lu === null) return {};
    const { version, parSysteme } = lu as Record<string, unknown>;
    if (version !== VERSION || typeof parSysteme !== 'object' || parSysteme === null) return {};
    const valides: Decalages = {};
    for (const [systeme, d] of Object.entries(parSysteme)) {
      const { x, y } = (d ?? {}) as Record<string, unknown>;
      if (typeof x === 'number' && typeof y === 'number' && Number.isFinite(x + y))
        valides[systeme] = { x, y };
    }
    return valides;
  } catch {
    return {};
  }
}

export function creerDepotDecalagesLocal(stockage: Storage | undefined): DepotDecalages {
  const memoire: Decalages = {};
  const tout = (): Decalages => {
    try {
      return { ...relire(stockage?.getItem(CLE) ?? null), ...memoire };
    } catch {
      return { ...memoire };
    }
  };
  return {
    lire: (systeme) => tout()[systeme] ?? SANS_DECALAGE,
    enregistrer: (systeme, decalage) => {
      memoire[systeme] = decalage;
      try {
        stockage?.setItem(CLE, JSON.stringify({ version: VERSION, parSysteme: tout() }));
      } catch {
        // Stockage plein ou interdit : le décalage vaut pour cette visite.
      }
    },
  };
}
