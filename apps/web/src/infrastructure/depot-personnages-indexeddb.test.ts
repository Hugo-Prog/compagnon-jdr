import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { afterEach, describe, expect, it } from 'vitest';
import { BaseLocale } from './base-locale.ts';
import { creerDepotPersonnagesIndexedDB } from './depot-personnages-indexeddb.ts';

const bases: BaseLocale[] = [];
/** Une base neuve à chaque test, dans un IndexedDB en mémoire. */
function nouvelleBase(nom = 'test') {
  const base = new BaseLocale(nom, { indexedDB: new IDBFactory(), IDBKeyRange });
  bases.push(base);
  return base;
}

afterEach(() => {
  bases.splice(0).forEach((b) => b.close());
});

const aldric = {
  id: 'p1',
  packId: '5e-srd',
  nom: 'Sire Aldric',
  majLe: '2026-12-10T20:00:00.000Z',
  choix: { classe: 'paladin', niveau: 6 },
};

describe('dépôt des personnages (IndexedDB)', () => {
  it('range et relit un personnage à l’identique', async () => {
    const depot = creerDepotPersonnagesIndexedDB(nouvelleBase());
    await depot.enregistrer(aldric);
    expect(await depot.lireBrut('p1')).toEqual(aldric);
    expect(await depot.listerBruts()).toEqual([aldric]);
  });

  it('remplace un personnage qui a le même identifiant', async () => {
    const depot = creerDepotPersonnagesIndexedDB(nouvelleBase());
    await depot.enregistrer(aldric);
    await depot.enregistrer({ ...aldric, nom: 'Aldric le Juste' });
    expect(await depot.listerBruts()).toEqual([{ ...aldric, nom: 'Aldric le Juste' }]);
  });

  it('supprime, et rend undefined pour un identifiant inconnu', async () => {
    const depot = creerDepotPersonnagesIndexedDB(nouvelleBase());
    await depot.enregistrer(aldric);
    await depot.supprimer('p1');
    expect(await depot.lireBrut('p1')).toBeUndefined();
    expect(await depot.listerBruts()).toEqual([]);
  });

  it('garde les personnages d’une ouverture à l’autre', async () => {
    const indexedDB = new IDBFactory();
    const premiere = new BaseLocale('persistance', { indexedDB, IDBKeyRange });
    await creerDepotPersonnagesIndexedDB(premiere).enregistrer(aldric);
    premiere.close();
    const seconde = new BaseLocale('persistance', { indexedDB, IDBKeyRange });
    bases.push(seconde);
    expect(await creerDepotPersonnagesIndexedDB(seconde).lireBrut('p1')).toEqual(aldric);
  });
});
