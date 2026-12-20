/**
 * Adaptateur : l'index plein texte du compendium, avec MiniSearch. La recherche ignore les
 * accents et les majuscules, trouve les débuts de mots (« bouc » → « Bouclier ») et tolère
 * une petite faute de frappe.
 */
import MiniSearch from 'minisearch';
import type { CreerIndexRecherche, DocumentRecherche } from '../application/ports/recherche.ts';

/** Minuscules, sans accents. */
const normaliser = (terme: string) =>
  terme
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

export const creerIndexMiniSearch: CreerIndexRecherche = (documents) => {
  const index = new MiniSearch<DocumentRecherche>({
    idField: 'id',
    fields: ['nom', 'autresNoms', 'texte'],
    processTerm: (terme) => normaliser(terme),
    searchOptions: {
      // Le nom compte plus que le texte : « bouclier » trouve d'abord le sort Bouclier.
      boost: { nom: 4, autresNoms: 2 },
      prefix: true,
      fuzzy: (terme) => (terme.length > 4 ? 0.2 : 0),
      combineWith: 'AND',
    },
  });
  index.addAll([...documents]);
  return { chercher: (texte) => index.search(texte).map((r) => String(r.id)) };
};
