import { describe, expect, it } from 'vitest';
import { marquesTrouvees } from './marques.ts';

describe('marquesTrouvees', () => {
  it('accepte la formule descriptive autorisée', () => {
    expect(marquesTrouvees('compatible avec la 5e édition (règles 2024)')).toEqual([]);
  });

  it.each([
    ['Fiche D&D', 'D&D'],
    ['Donjons et Dragons', 'Donjons et Dragons'],
    ['Dungeons & Dragons', 'Dungeons & Dragons'],
    ['Univers Star Wars', 'Star Wars'],
    ['Règles de Cyberpunk RED', 'Cyberpunk RED'],
  ])('repère la marque dans « %s »', (texte, marque) => {
    expect(marquesTrouvees(texte)).toContain(marque);
  });
});
