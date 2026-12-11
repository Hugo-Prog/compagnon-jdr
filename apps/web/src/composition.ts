/**
 * Racine de composition : le seul fichier qui relie les couches entre elles.
 * Il choisit les adaptateurs d'infrastructure et les passe aux cas d'usage.
 */
import { creerServicesAccueil } from './application/cas-usage/accueil.ts';
import { creerServicesPacksPerso } from './application/cas-usage/packs-perso.ts';
import { creerServicesPersonnages } from './application/cas-usage/personnages.ts';
import { BaseLocale } from './infrastructure/base-locale.ts';
import { cataloguePacksLivres } from './infrastructure/catalogue-packs-livres.ts';
import { creerDepotChoixAccueilLocal } from './infrastructure/depot-choix-accueil-local.ts';
import { creerDepotPacksPersoIndexedDB } from './infrastructure/depot-packs-perso-indexeddb.ts';
import { creerDepotPersonnagesIndexedDB } from './infrastructure/depot-personnages-indexeddb.ts';
import type { Services } from './interface/services.tsx';

export function composerServices(): Services {
  const base = new BaseLocale();
  const horloge = { maintenant: () => new Date() };
  const depotPacksPerso = creerDepotPacksPersoIndexedDB(base);
  return {
    accueil: creerServicesAccueil({
      catalogue: cataloguePacksLivres,
      depot: creerDepotChoixAccueilLocal(globalThis.localStorage),
    }),
    personnages: creerServicesPersonnages({
      catalogue: cataloguePacksLivres,
      depot: creerDepotPersonnagesIndexedDB(base),
      packsPerso: depotPacksPerso,
      horloge,
      identifiants: { nouveau: () => globalThis.crypto.randomUUID() },
    }),
    packsPerso: creerServicesPacksPerso({
      catalogue: cataloguePacksLivres,
      depot: depotPacksPerso,
      horloge,
    }),
  };
}
