import type { ManifesteSysteme } from '@compagnon/moteur';
import type { CatalogueSystemes } from '../ports/catalogue-systemes.ts';

/** Cas d'usage : les univers proposés à l'accueil, triés par nom. */
export function listerUnivers(catalogue: CatalogueSystemes): ManifesteSysteme[] {
  return catalogue
    .lister()
    .map((systeme) => systeme.manifeste)
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
}
