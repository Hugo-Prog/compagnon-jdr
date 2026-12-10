/**
 * Racine de composition : le seul fichier qui relie les couches entre elles.
 * Il choisit les adaptateurs d'infrastructure et les passe aux cas d'usage.
 */
import { creerServicesAccueil } from './application/cas-usage/accueil.ts';
import { cataloguePacksLivres } from './infrastructure/catalogue-packs-livres.ts';
import { creerDepotChoixAccueilLocal } from './infrastructure/depot-choix-accueil-local.ts';
import type { Services } from './interface/services.tsx';

export function composerServices(): Services {
  return {
    accueil: creerServicesAccueil({
      catalogue: cataloguePacksLivres,
      depot: creerDepotChoixAccueilLocal(globalThis.localStorage),
    }),
  };
}
