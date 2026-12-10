import { describe, expect, it } from 'vitest';
import { marquesTrouvees } from '@compagnon/moteur';
import { manifeste5e } from './manifeste.ts';

describe('manifeste du pack 5e', () => {
  it('ne contient aucune marque dans les textes affichés', () => {
    expect(marquesTrouvees(manifeste5e.nom)).toEqual([]);
    expect(marquesTrouvees(manifeste5e.description)).toEqual([]);
  });

  it('porte la licence CC-BY-4.0 et la mention du SRD 5.2.1', () => {
    expect(manifeste5e.licence.nom).toBe('CC-BY-4.0');
    expect(manifeste5e.licence.attribution).toContain('System Reference Document 5.2.1');
  });
});
