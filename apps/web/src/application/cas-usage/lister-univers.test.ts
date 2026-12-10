import { describe, expect, it } from 'vitest';
import type { ManifesteSysteme, SystemeDeJeu } from '@compagnon/moteur';
import { listerUnivers } from './lister-univers.ts';

const systeme = (id: string, nom: string): SystemeDeJeu => {
  const manifeste: ManifesteSysteme = {
    id,
    version: '1.0.0',
    nom,
    description: '',
    licence: { nom: 'CC-BY-4.0', url: '', attribution: '' },
    origine: 'livre-avec-appli',
  };
  return { manifeste };
};

describe('listerUnivers', () => {
  it('renvoie les manifestes des systèmes installés, triés par nom', () => {
    const catalogue = {
      lister: () => [systeme('fate', 'Fate'), systeme('brp', 'Basic Roleplaying')],
    };
    expect(listerUnivers(catalogue).map((m) => m.id)).toEqual(['brp', 'fate']);
  });
});
