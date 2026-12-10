import {
  CHOIX_VIDE,
  ROLES,
  type ChoixAccueil,
  type Role,
} from '../application/cas-usage/accueil.ts';
import type { DepotChoixAccueil } from '../application/ports/depot-choix-accueil.ts';

const CLE = 'compagnon-jdr:choix-accueil';
const VERSION = 1;

/** Lit une valeur enregistrée sans lui faire confiance : tout ce qui est abîmé est ignoré. */
function relire(brut: string | null): ChoixAccueil {
  if (brut === null) return CHOIX_VIDE;
  try {
    const lu: unknown = JSON.parse(brut);
    if (typeof lu !== 'object' || lu === null) return CHOIX_VIDE;
    const { version, dernierUnivers, roles } = lu as Record<string, unknown>;
    if (version !== VERSION) return CHOIX_VIDE;
    const rolesValides: Record<string, Role> = {};
    if (typeof roles === 'object' && roles !== null) {
      for (const [id, role] of Object.entries(roles)) {
        if (ROLES.includes(role as Role)) rolesValides[id] = role as Role;
      }
    }
    return {
      dernierUnivers: typeof dernierUnivers === 'string' ? dernierUnivers : null,
      roles: rolesValides,
    };
  } catch {
    return CHOIX_VIDE;
  }
}

/**
 * Adaptateur : les choix de l'accueil dans le stockage local du navigateur.
 * Si le stockage est indisponible (navigation privée stricte), l'appli marche sans mémoire.
 */
export function creerDepotChoixAccueilLocal(stockage: Storage | undefined): DepotChoixAccueil {
  return {
    lire: () => {
      try {
        return relire(stockage?.getItem(CLE) ?? null);
      } catch {
        return CHOIX_VIDE;
      }
    },
    enregistrer: (choix) => {
      try {
        stockage?.setItem(CLE, JSON.stringify({ version: VERSION, ...choix }));
      } catch {
        // Stockage plein ou interdit : le choix vaut pour cette visite seulement.
      }
    },
  };
}
