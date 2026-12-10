import { beforeEach, describe, expect, it } from 'vitest';
import { CHOIX_VIDE } from '../application/cas-usage/accueil.ts';
import { creerDepotChoixAccueilLocal } from './depot-choix-accueil-local.ts';

const CLE = 'compagnon-jdr:choix-accueil';

describe('dépôt local des choix de l’accueil', () => {
  beforeEach(() => localStorage.clear());

  it('relit ce qu’il a enregistré', () => {
    const depot = creerDepotChoixAccueilLocal(localStorage);
    depot.enregistrer({ dernierUnivers: '5e-srd', roles: { '5e-srd': 'joueur' } });
    expect(creerDepotChoixAccueilLocal(localStorage).lire()).toEqual({
      dernierUnivers: '5e-srd',
      roles: { '5e-srd': 'joueur' },
    });
  });

  it('renvoie un choix vide quand rien n’est enregistré', () => {
    expect(creerDepotChoixAccueilLocal(localStorage).lire()).toEqual(CHOIX_VIDE);
  });

  it.each([
    ['du texte qui n’est pas du JSON', 'pas du json'],
    ['une autre version', JSON.stringify({ version: 99, dernierUnivers: '5e-srd', roles: {} })],
    ['une valeur nulle', 'null'],
  ])('ignore %s', (_, brut) => {
    localStorage.setItem(CLE, brut);
    expect(creerDepotChoixAccueilLocal(localStorage).lire()).toEqual(CHOIX_VIDE);
  });

  it('écarte les rôles inconnus et les champs abîmés', () => {
    localStorage.setItem(
      CLE,
      JSON.stringify({ version: 1, dernierUnivers: 42, roles: { a: 'mj', b: 'pirate' } }),
    );
    expect(creerDepotChoixAccueilLocal(localStorage).lire()).toEqual({
      dernierUnivers: null,
      roles: { a: 'mj' },
    });
  });

  it('marche sans stockage disponible', () => {
    const depot = creerDepotChoixAccueilLocal(undefined);
    depot.enregistrer({ dernierUnivers: '5e-srd', roles: {} });
    expect(depot.lire()).toEqual(CHOIX_VIDE);
  });

  it('ne plante pas si le stockage refuse l’écriture ou la lecture', () => {
    const capricieux = {
      getItem: () => {
        throw new Error('refusé');
      },
      setItem: () => {
        throw new Error('plein');
      },
    } as unknown as Storage;
    const depot = creerDepotChoixAccueilLocal(capricieux);
    expect(() => depot.enregistrer({ dernierUnivers: '5e-srd', roles: {} })).not.toThrow();
    expect(depot.lire()).toEqual(CHOIX_VIDE);
  });
});
