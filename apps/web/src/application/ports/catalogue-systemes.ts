import type { SystemeDeJeu } from '@compagnon/moteur';

/**
 * Port : la liste des systèmes de jeu installés.
 * L'application en a besoin sans savoir d'où ils viennent (packs livrés, packs importés en v5) :
 * c'est l'infrastructure qui le fournit.
 */
export interface CatalogueSystemes {
  lister(): readonly SystemeDeJeu[];
}
