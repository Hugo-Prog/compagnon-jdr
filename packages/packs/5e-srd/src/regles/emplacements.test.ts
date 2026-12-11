import { describe, expect, it } from 'vitest';
import { emplacementsDeSorts, niveauSortMax } from './emplacements.ts';

describe('emplacements de sorts', () => {
  it.each([
    [1, [2]],
    [3, [4, 2]],
    [5, [4, 3, 2]],
    [11, [4, 3, 3, 3, 2, 1]],
    [20, [4, 3, 3, 3, 3, 2, 2, 1, 1]],
  ])('lanceur complet niveau %s : %j', (niveau, attendu) => {
    expect(emplacementsDeSorts('full', niveau)).toEqual({ type: 'standard', parNiveau: attendu });
  });

  it.each([
    [1, [2]],
    [2, [2]],
    [5, [4, 2]],
    // Le paladin d'Hugo, niveau 6 : 4 emplacements de niveau 1 et 2 de niveau 2.
    [6, [4, 2]],
    [9, [4, 3, 2]],
    [17, [4, 3, 3, 3, 1]],
    [20, [4, 3, 3, 3, 2]],
  ])('demi-lanceur niveau %s : %j', (niveau, attendu) => {
    expect(emplacementsDeSorts('half', niveau)).toEqual({ type: 'standard', parNiveau: attendu });
  });

  it.each([
    [1, 1, 1],
    [2, 2, 1],
    [3, 2, 2],
    [6, 2, 3],
    [9, 2, 5],
    [11, 3, 5],
    [17, 4, 5],
  ])('magie de pacte niveau %s : %s emplacement(s) de niveau %s', (niveau, nombre, niveauSort) => {
    expect(emplacementsDeSorts('pact', niveau)).toEqual({ type: 'pacte', nombre, niveauSort });
  });

  it('borne le niveau entre 1 et 20', () => {
    expect(emplacementsDeSorts('full', 0)).toEqual(emplacementsDeSorts('full', 1));
    expect(emplacementsDeSorts('full', 25)).toEqual(emplacementsDeSorts('full', 20));
  });

  it('donne le plus haut niveau de sort accessible', () => {
    expect(niveauSortMax(emplacementsDeSorts('half', 6))).toBe(2);
    expect(niveauSortMax(emplacementsDeSorts('full', 17))).toBe(9);
    expect(niveauSortMax(emplacementsDeSorts('pact', 7))).toBe(4);
  });
});
