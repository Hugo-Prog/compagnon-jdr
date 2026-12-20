import { describe, expect, it } from 'vitest';
import { creerIndexMiniSearch } from './index-minisearch.ts';

const index = creerIndexMiniSearch([
  { id: 'b', nom: 'Bouclier', autresNoms: 'Shield', texte: 'Une barrière invisible.' },
  {
    id: 'f',
    nom: 'Bouclier de la foi',
    autresNoms: 'Shield of Faith',
    texte: 'Un champ chatoyant.',
  },
  { id: 'e', nom: 'Éclair', autresNoms: 'Lightning Bolt', texte: 'Un trait de foudre.' },
  { id: 'r', nom: 'Rayon', autresNoms: '', texte: 'Il traverse un bouclier.' },
]);

describe('index de recherche (MiniSearch)', () => {
  it('trouve les débuts de mots, sans accents ni majuscules', () => {
    expect(index.chercher('bouc').slice(0, 2).sort()).toEqual(['b', 'f']);
    expect(index.chercher('ECLAIR')).toEqual(['e']);
    expect(index.chercher('eclai')).toEqual(['e']);
  });

  it('cherche aussi le nom anglais et le texte, le nom d’abord', () => {
    expect(index.chercher('lightning')).toEqual(['e']);
    expect(index.chercher('foudre')).toEqual(['e']);
    // « bouclier » est dans le texte du Rayon, mais les noms passent devant.
    expect(index.chercher('bouclier').at(-1)).toBe('r');
  });

  it('tolère une petite faute sur un mot long, et combine les mots', () => {
    expect(index.chercher('bouclir')).toContain('b');
    expect(index.chercher('bouclier foi')).toEqual(['f']);
  });
});

describe('le vrai compendium de la 5e, indexé par MiniSearch', () => {
  it('se charge en entier (pas d’identifiant en double) et trouve un sort par son nom', async () => {
    const { creerServicesCompendium } = await import('../application/cas-usage/compendium.ts');
    const { cataloguePacksLivres } = await import('./catalogue-packs-livres.ts');
    const services = creerServicesCompendium({
      catalogue: cataloguePacksLivres,
      packsPerso: { lister: async () => [] },
      creerIndex: creerIndexMiniSearch,
      filtres: { lire: () => ({}), enregistrer: () => {} },
    });
    const ouvert = await services.ouvrir('5e-srd');
    if (!ouvert.ok) throw new Error(ouvert.erreur);
    const debut = performance.now();
    const trouves = ouvert.valeur.chercher({
      texte: 'bouclier de la foi',
      famille: null,
      filtres: {},
    });
    expect(performance.now() - debut).toBeLessThan(200);
    expect(trouves[0]?.nom).toBe('Bouclier de la foi');
    expect(ouvert.valeur.entree('dons:phbftSkilled0000')?.famille).toBe('dons');
    expect(ouvert.valeur.entree('aptitudes:phbftSkilled0000')?.famille).toBe('aptitudes');
  });
});
