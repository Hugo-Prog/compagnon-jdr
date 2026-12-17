import type { SystemeDeJeu } from '@compagnon/moteur';
import { describe, expect, it } from 'vitest';
import { contenuAvecTextes, contenusPacksPerso, textesDe } from './contenus-packs-perso.ts';

const manifeste = {
  version: '1.0.0',
  nom: 'Essai',
  description: '',
  licence: { nom: 'CC-BY-4.0', url: '', attribution: '' },
  origine: 'livre-avec-appli' as const,
};

/** Le système replace chaque texte sous `textes` du fichier, pour qu'on le voie. */
const avecTextes: SystemeDeJeu = {
  manifeste: { ...manifeste, id: 'essai' },
  packsPerso: {
    lire: () => Promise.reject(new Error('inutile ici')),
    appliquerTextes: (brut, textes) => ({ ...(brut as object), textes }),
    modele: {},
  },
};
const sansTextes: SystemeDeJeu = {
  manifeste: { ...manifeste, id: 'brut' },
  packsPerso: { lire: () => Promise.reject(new Error('inutile ici')), modele: {} },
};
const catalogue = { lister: () => [avecTextes, sansTextes] };

describe('contenu des packs perso pour les autres cas d’usage', () => {
  it('garde les textes bien formés seulement', () => {
    expect(textesDe(undefined)).toEqual({});
    expect(textesDe({ textes: 'abîmé' as never })).toEqual({});
    expect(textesDe({ textes: { a: 'A', b: 3 as never } })).toEqual({ a: 'A' });
  });

  it('applique les textes quand le système sait le faire', () => {
    const ligne = { contenu: { id: 'p' }, textes: { x: 'X' } };
    expect(contenuAvecTextes(ligne, avecTextes.packsPerso)).toEqual({
      id: 'p',
      textes: { x: 'X' },
    });
    expect(contenuAvecTextes(ligne, sansTextes.packsPerso)).toEqual({ id: 'p' });
    expect(contenuAvecTextes({ contenu: { id: 'p' } }, avecTextes.packsPerso)).toEqual({
      id: 'p',
    });
  });

  it('rend les fichiers d’un système, textes compris', () => {
    const lignes = [
      { systeme: 'essai', contenu: { id: 'a' }, textes: { x: 'X' } },
      { systeme: 'brut', contenu: { id: 'b' }, textes: { x: 'X' } },
      { systeme: 'essai', contenu: { id: 'c' } },
      null,
    ];
    expect(contenusPacksPerso(lignes, 'essai', catalogue)).toEqual([
      { id: 'a', textes: { x: 'X' } },
      { id: 'c' },
    ]);
    expect(contenusPacksPerso(lignes, 'brut', catalogue)).toEqual([{ id: 'b' }]);
    expect(contenusPacksPerso(lignes, 'inconnu', catalogue)).toEqual([]);
  });
});
