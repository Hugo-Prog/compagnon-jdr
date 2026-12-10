import { systeme5e } from '@compagnon/pack-5e-srd';
import type { CatalogueSystemes } from '../application/ports/catalogue-systemes.ts';

/**
 * Adaptateur : les packs livrés avec l'appli.
 * C'est le seul endroit de l'appli qui importe un pack précis ; ajouter un système livré,
 * c'est ajouter une ligne ici.
 */
export const cataloguePacksLivres: CatalogueSystemes = {
  lister: () => [systeme5e],
};
