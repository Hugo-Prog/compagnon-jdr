import type { ManifesteSysteme } from '@compagnon/moteur';
import type { CatalogueSystemes } from '../ports/catalogue-systemes.ts';
import type { DepotChoixAccueil } from '../ports/depot-choix-accueil.ts';
import { listerUnivers } from './lister-univers.ts';

/** Les deux rôles proposés après le choix de l'univers. */
export type Role = 'joueur' | 'mj';

export const ROLES: readonly Role[] = ['joueur', 'mj'];

/** Ce que l'accueil retient d'une visite à l'autre (US-21 et US-22). */
export interface ChoixAccueil {
  /** Dernier univers choisi, présélectionné à l'accueil. */
  readonly dernierUnivers: string | null;
  /** Rôle retenu pour chaque univers (clé : identifiant de l'univers). */
  readonly roles: Readonly<Record<string, Role>>;
}

export const CHOIX_VIDE: ChoixAccueil = { dernierUnivers: null, roles: {} };

/** Univers et rôle à reprendre d'un appui, quand les deux sont connus. */
export interface Reprise {
  readonly univers: ManifesteSysteme;
  readonly role: Role;
}

/** Ce que l'interface peut faire à l'accueil, sans savoir où sont stockés les choix. */
export interface ServicesAccueil {
  /** Univers installés, triés par nom. */
  readonly univers: readonly ManifesteSysteme[];
  lireChoix(): ChoixAccueil;
  choisirUnivers(universId: string): ChoixAccueil;
  choisirRole(universId: string, role: Role): ChoixAccueil;
}

/** Oublie ce qui concerne des univers qui ne sont plus installés. */
export function nettoyerChoix(
  choix: ChoixAccueil,
  univers: readonly ManifesteSysteme[],
): ChoixAccueil {
  const installes = new Set(univers.map((u) => u.id));
  const roles = Object.fromEntries(
    Object.entries(choix.roles).filter(([id, role]) => installes.has(id) && ROLES.includes(role)),
  );
  const dernierUnivers =
    choix.dernierUnivers !== null && installes.has(choix.dernierUnivers)
      ? choix.dernierUnivers
      : null;
  return { dernierUnivers, roles };
}

/** L'univers et le rôle à reprendre, ou `null` s'il manque l'un des deux. */
export function reprise(choix: ChoixAccueil, univers: readonly ManifesteSysteme[]): Reprise | null {
  if (choix.dernierUnivers === null) return null;
  const trouve = univers.find((u) => u.id === choix.dernierUnivers);
  const role = choix.roles[choix.dernierUnivers];
  return trouve && role ? { univers: trouve, role } : null;
}

/** Cas d'usage de l'accueil, reliés à leurs ports par la racine de composition. */
export function creerServicesAccueil(dependances: {
  catalogue: CatalogueSystemes;
  depot: DepotChoixAccueil;
}): ServicesAccueil {
  const { catalogue, depot } = dependances;
  const univers = listerUnivers(catalogue);
  const estInstalle = (id: string) => univers.some((u) => u.id === id);

  const lireChoix = () => nettoyerChoix(depot.lire(), univers);
  const enregistrer = (choix: ChoixAccueil) => {
    depot.enregistrer(choix);
    return choix;
  };

  return {
    univers,
    lireChoix,
    choisirUnivers(universId) {
      const choix = lireChoix();
      if (!estInstalle(universId)) return choix;
      return enregistrer({ ...choix, dernierUnivers: universId });
    },
    choisirRole(universId, role) {
      const choix = lireChoix();
      if (!estInstalle(universId)) return choix;
      return enregistrer({
        dernierUnivers: universId,
        roles: { ...choix.roles, [universId]: role },
      });
    },
  };
}
