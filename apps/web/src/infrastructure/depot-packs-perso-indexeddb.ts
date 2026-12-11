import type { DepotPacksPerso } from '../application/ports/depot-packs-perso.ts';
import type { BaseLocale, LignePackPersoStockee } from './base-locale.ts';

/**
 * Adaptateur : les packs perso dans IndexedDB, sur l'appareil seulement. Rien ici ne les
 * envoie ailleurs ; la validation est faite par le cas d'usage.
 */
export function creerDepotPacksPersoIndexedDB(base: BaseLocale): DepotPacksPerso {
  return {
    lister: () => base.packsPerso.toArray(),
    lire: (cle) => base.packsPerso.get(cle),
    async enregistrer(ligne) {
      await base.packsPerso.put({ ...ligne } as LignePackPersoStockee);
    },
    async supprimer(cle) {
      await base.packsPerso.delete(cle);
    },
  };
}
