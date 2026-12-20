/**
 * Adaptateur : les filtres du compendium, dans le stockage local du navigateur, par
 * système. Sans stockage (navigation privée stricte), ils valent pour la visite seulement.
 */
import type { DepotFiltresCompendium } from '../application/ports/recherche.ts';

const CLE = 'compagnon-jdr:filtres-compendium';

/** Relit sans faire confiance : seules les paires de textes sont gardées. */
function relire(brut: string | null): Record<string, Record<string, string>> {
  if (brut === null) return {};
  try {
    const lu: unknown = JSON.parse(brut);
    if (typeof lu !== 'object' || lu === null) return {};
    const tout: Record<string, Record<string, string>> = {};
    for (const [systeme, filtres] of Object.entries(lu)) {
      if (typeof filtres !== 'object' || filtres === null) continue;
      tout[systeme] = Object.fromEntries(
        Object.entries(filtres).filter((e): e is [string, string] => typeof e[1] === 'string'),
      );
    }
    return tout;
  } catch {
    return {};
  }
}

export function creerDepotFiltresCompendiumLocal(
  stockage: Storage | undefined,
): DepotFiltresCompendium {
  const memoire: Record<string, Record<string, string>> = {};
  const tout = () => {
    try {
      return { ...relire(stockage?.getItem(CLE) ?? null), ...memoire };
    } catch {
      return { ...memoire };
    }
  };
  return {
    lire: (systeme) => tout()[systeme] ?? {},
    enregistrer(systeme, filtres) {
      memoire[systeme] = { ...filtres };
      try {
        stockage?.setItem(CLE, JSON.stringify({ ...tout(), [systeme]: filtres }));
      } catch {
        // Stockage plein ou interdit : les filtres restent pour la visite.
      }
    },
  };
}
