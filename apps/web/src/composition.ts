/**
 * Racine de composition : le seul fichier qui relie les couches entre elles.
 * Il choisit les adaptateurs d'infrastructure et les passe aux cas d'usage.
 */
import { creerServicesAccueil } from './application/cas-usage/accueil.ts';
import { creerServicesCompendium } from './application/cas-usage/compendium.ts';
import { creerDepotFiltresCompendiumLocal } from './infrastructure/depot-filtres-compendium-local.ts';
import { creerIndexMiniSearch } from './infrastructure/index-minisearch.ts';
import { creerServicesImpression } from './application/cas-usage/impression.ts';
import { creerServicesPacksPerso } from './application/cas-usage/packs-perso.ts';
import { creerServicesPersonnages } from './application/cas-usage/personnages.ts';
import { creerServicesPreferences } from './application/cas-usage/preferences.ts';
import { creerDepotPreferencesLocal } from './infrastructure/depot-preferences-local.ts';
import { BaseLocale } from './infrastructure/base-locale.ts';
import { cataloguePacksLivres } from './infrastructure/catalogue-packs-livres.ts';
import { creerDepotChoixAccueilLocal } from './infrastructure/depot-choix-accueil-local.ts';
import { creerDepotDecalagesLocal } from './infrastructure/depot-decalages-local.ts';
import { creerDepotFichesViergesIndexedDB } from './infrastructure/depot-fiches-vierges-indexeddb.ts';
import { creerDepotPacksPersoIndexedDB } from './infrastructure/depot-packs-perso-indexeddb.ts';
import { creerDepotPersonnagesIndexedDB } from './infrastructure/depot-personnages-indexeddb.ts';
import { empreinteWebCrypto } from './infrastructure/empreinte-webcrypto.ts';
import { creerGenerateurPdfLib } from './infrastructure/generateur-pdf-pdflib.ts';
import { policeCaveat } from './infrastructure/police-caveat.ts';
import { creerStockageAppareilNavigateur } from './infrastructure/stockage-appareil-navigateur.ts';
import type { Services } from './interface/services.tsx';

export function composerServices(): Services {
  const base = new BaseLocale();
  const horloge = { maintenant: () => new Date() };
  const depotPacksPerso = creerDepotPacksPersoIndexedDB(base);
  const depotPersonnages = creerDepotPersonnagesIndexedDB(base);
  const personnages = creerServicesPersonnages({
    catalogue: cataloguePacksLivres,
    depot: depotPersonnages,
    packsPerso: depotPacksPerso,
    horloge,
    identifiants: { nouveau: () => globalThis.crypto.randomUUID() },
  });
  return {
    accueil: creerServicesAccueil({
      catalogue: cataloguePacksLivres,
      depot: creerDepotChoixAccueilLocal(globalThis.localStorage),
    }),
    personnages,
    packsPerso: creerServicesPacksPerso({
      catalogue: cataloguePacksLivres,
      depot: depotPacksPerso,
      personnages: depotPersonnages,
      stockage: creerStockageAppareilNavigateur(),
      horloge,
    }),
    compendium: creerServicesCompendium({
      catalogue: cataloguePacksLivres,
      packsPerso: depotPacksPerso,
      creerIndex: creerIndexMiniSearch,
      filtres: creerDepotFiltresCompendiumLocal(globalThis.localStorage),
    }),
    preferences: creerServicesPreferences({
      depot: creerDepotPreferencesLocal(globalThis.localStorage),
    }),
    impression: creerServicesImpression({
      catalogue: cataloguePacksLivres,
      lirePersonnage: personnages.lire,
      packsPerso: depotPacksPerso,
      fichesVierges: creerDepotFichesViergesIndexedDB(base),
      decalages: creerDepotDecalagesLocal(globalThis.localStorage),
      pdf: creerGenerateurPdfLib(policeCaveat(import.meta.env.BASE_URL)),
      empreinte: empreinteWebCrypto,
      horloge,
    }),
  };
}
