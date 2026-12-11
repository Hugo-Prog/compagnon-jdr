import type { DepotPersonnages } from '../application/ports/depot-personnages.ts';
import type { BaseLocale, LignePersonnage } from './base-locale.ts';

/**
 * Adaptateur : les personnages dans IndexedDB. Il range et rend les objets tels quels ;
 * la validation est faite par le cas d'usage, avec le système du personnage.
 */
export function creerDepotPersonnagesIndexedDB(base: BaseLocale): DepotPersonnages {
  return {
    listerBruts: () => base.personnages.toArray(),
    lireBrut: (id) => base.personnages.get(id),
    async enregistrer(personnage) {
      await base.personnages.put(personnage as LignePersonnage);
    },
    async supprimer(id) {
      await base.personnages.delete(id);
    },
  };
}
