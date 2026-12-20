import { describe, expect, it } from 'vitest';
import { creerDepotFiltresCompendiumLocal } from './depot-filtres-compendium-local.ts';

describe('filtres du compendium (stockage local)', () => {
  it('retient les filtres par système, d’une visite à l’autre', () => {
    localStorage.clear();
    creerDepotFiltresCompendiumLocal(localStorage).enregistrer('5e', { niveau: '1' });
    expect(creerDepotFiltresCompendiumLocal(localStorage).lire('5e')).toEqual({ niveau: '1' });
    expect(creerDepotFiltresCompendiumLocal(localStorage).lire('autre')).toEqual({});
  });

  it('ignore une valeur abîmée, et sans stockage garde les filtres pour la visite', () => {
    localStorage.setItem('compagnon-jdr:filtres-compendium', '{ abîmé');
    expect(creerDepotFiltresCompendiumLocal(localStorage).lire('5e')).toEqual({});
    localStorage.setItem(
      'compagnon-jdr:filtres-compendium',
      JSON.stringify({ '5e': { niveau: '2', bizarre: 3 }, autre: 'texte' }),
    );
    expect(creerDepotFiltresCompendiumLocal(localStorage).lire('5e')).toEqual({ niveau: '2' });
    localStorage.setItem('compagnon-jdr:filtres-compendium', 'null');
    expect(creerDepotFiltresCompendiumLocal(localStorage).lire('5e')).toEqual({});
    const sansStockage = creerDepotFiltresCompendiumLocal(undefined);
    sansStockage.enregistrer('5e', { ecole: 'evo' });
    expect(sansStockage.lire('5e')).toEqual({ ecole: 'evo' });
    const plein = {
      getItem: () => {
        throw new Error('interdit');
      },
      setItem: () => {
        throw new Error('plein');
      },
    } as unknown as Storage;
    const depot = creerDepotFiltresCompendiumLocal(plein);
    depot.enregistrer('5e', { niveau: '4' });
    expect(depot.lire('5e')).toEqual({ niveau: '4' });
  });
});
