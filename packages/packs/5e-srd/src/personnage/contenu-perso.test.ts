import { describe, expect, it } from 'vitest';
import { contenuPerso5e } from './contenu-perso.ts';
import { nouveauPersonnage5e, PERSO, type Personnage5e } from './personnage-5e.ts';

const maintenant = new Date('2026-12-11T22:00:00.000Z');
const neuf = nouveauPersonnage5e('p1', maintenant, 'Brenna');

/** Un personnage neuf dont on remplace quelques choix. */
const avec = (choix: Partial<Personnage5e['choix']>): Personnage5e => ({
  ...neuf,
  choix: { ...neuf.choix, ...choix },
});

describe('contenu perso d’un personnage 5e', () => {
  it('un personnage du SRD seulement n’a pas de contenu perso', () => {
    expect(contenuPerso5e(avec({ classe: 'paladin', sousClasse: 'oath-of-devotion' }))).toEqual([]);
  });

  it('nomme la sous-classe, l’historique, le choix d’espèce et les aptitudes perso', () => {
    const perso = avec({
      classe: 'paladin',
      niveau: 6,
      sousClasse: PERSO,
      sousClassePerso: { nom: 'Serment inventé', aptitudes: [], sorts: [] },
      historique: PERSO,
      historiquePerso: { nom: '', caracteristiques: [], competences: [], don: '', outil: '' },
      choixEspece: { talentueux: [PERSO] },
      aptitudesPerso: [{ niveau: 0, nom: 'Don inventé', texte: '' }],
    });
    expect(contenuPerso5e(perso)).toEqual([
      'Sous-classe « Serment inventé »',
      'Historique « perso »',
      'Choix d’espèce perso',
      'Aptitude « Don inventé »',
    ]);
  });

  it('compte une seule fois chaque élément d’un pack perso', () => {
    const perso = avec({
      sousClasse: 'perso:mon-pack:serment',
      sortsPrepares: ['perso:mon-pack:sort', 'perso:mon-pack:sort'],
    });
    expect(contenuPerso5e(perso)).toEqual([
      '2 éléments de ton pack perso (importe aussi le pack sur l’autre appareil)',
    ]);
    expect(contenuPerso5e(avec({ historique: 'perso:mon-pack:hist' }))).toEqual([
      '1 élément de ton pack perso (importe aussi le pack sur l’autre appareil)',
    ]);
  });

  it('ne dit rien d’un personnage invalide', () => {
    expect(contenuPerso5e({ ...neuf, choix: {} })).toEqual([]);
  });
});
