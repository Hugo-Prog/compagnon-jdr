import { describe, expect, it } from 'vitest';
import { creerDepotDecalagesLocal } from './depot-decalages-local.ts';

const CLE = 'compagnon-jdr:decalage-impression';

describe('dépôt des décalages (stockage local)', () => {
  it('sans rien d’enregistré : aucun décalage', () => {
    expect(creerDepotDecalagesLocal(localStorage).lire('5e-srd')).toEqual({ x: 0, y: 0 });
  });

  it('retient le décalage de chaque système, d’une visite à l’autre', () => {
    creerDepotDecalagesLocal(localStorage).enregistrer('5e-srd', { x: 2, y: -1.5 });
    creerDepotDecalagesLocal(localStorage).enregistrer('autre', { x: 1, y: 1 });
    const relu = creerDepotDecalagesLocal(localStorage);
    expect(relu.lire('5e-srd')).toEqual({ x: 2, y: -1.5 });
    expect(relu.lire('autre')).toEqual({ x: 1, y: 1 });
  });

  it('ignore ce qui est abîmé', () => {
    for (const brut of [
      'pas du json',
      'null',
      JSON.stringify({ version: 9, parSysteme: {} }),
      JSON.stringify({ version: 1, parSysteme: { '5e-srd': { x: 'a', y: 1 } } }),
    ]) {
      localStorage.setItem(CLE, brut);
      expect(creerDepotDecalagesLocal(localStorage).lire('5e-srd')).toEqual({ x: 0, y: 0 });
    }
  });

  it('sans stockage, ou stockage plein : le décalage vaut pour la visite', () => {
    const sans = creerDepotDecalagesLocal(undefined);
    sans.enregistrer('5e-srd', { x: 3, y: 3 });
    expect(sans.lire('5e-srd')).toEqual({ x: 3, y: 3 });
    const plein = {
      getItem: () => {
        throw new Error('interdit');
      },
      setItem: () => {
        throw new Error('plein');
      },
    } as unknown as Storage;
    const depot = creerDepotDecalagesLocal(plein);
    depot.enregistrer('5e-srd', { x: 1, y: 2 });
    expect(depot.lire('5e-srd')).toEqual({ x: 1, y: 2 });
  });
});
