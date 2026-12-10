import { describe, expect, it } from 'vitest';
import { cataloguePacksLivres } from './catalogue-packs-livres.ts';

describe('cataloguePacksLivres', () => {
  it('fournit le pack 5e livré avec l’appli', () => {
    expect(cataloguePacksLivres.lister().map((s) => s.manifeste.id)).toEqual(['5e-srd']);
  });
});
