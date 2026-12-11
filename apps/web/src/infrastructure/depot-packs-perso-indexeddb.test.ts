import Dexie from 'dexie';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { afterEach, describe, expect, it } from 'vitest';
import { BaseLocale } from './base-locale.ts';
import { creerDepotPacksPersoIndexedDB } from './depot-packs-perso-indexeddb.ts';

const ouvertes: Dexie[] = [];
afterEach(() => {
  ouvertes.splice(0).forEach((b) => b.close());
});

function base(indexedDB = new IDBFactory()) {
  const b = new BaseLocale('test', { indexedDB, IDBKeyRange });
  ouvertes.push(b);
  return b;
}

const ligne = {
  cle: '5e-srd:mes-livres',
  systeme: '5e-srd',
  id: 'mes-livres',
  importeLe: '2026-12-11T10:00:00.000Z',
  contenu: { format: 'compagnon-jdr/pack-perso', nom: 'Mes livres' },
};

describe('dépôt des packs perso (IndexedDB)', () => {
  it('range, relit, remplace et supprime un pack', async () => {
    const depot = creerDepotPacksPersoIndexedDB(base());
    await depot.enregistrer(ligne);
    expect(await depot.lire(ligne.cle)).toEqual(ligne);

    await depot.enregistrer({ ...ligne, importeLe: '2026-12-12T10:00:00.000Z' });
    expect(await depot.lister()).toEqual([{ ...ligne, importeLe: '2026-12-12T10:00:00.000Z' }]);

    await depot.supprimer(ligne.cle);
    expect(await depot.lister()).toEqual([]);
  });

  it('met à niveau une base de la version 1 sans perdre les personnages', async () => {
    const indexedDB = new IDBFactory();
    const ancienne = new Dexie('test', { indexedDB, IDBKeyRange });
    ancienne.version(1).stores({ personnages: 'id, packId, majLe' });
    await ancienne.table('personnages').put({ id: 'p1', packId: '5e-srd', nom: 'Aldric' });
    ancienne.close();

    const nouvelle = base(indexedDB);
    expect(await nouvelle.personnages.get('p1')).toMatchObject({ nom: 'Aldric' });
    await creerDepotPacksPersoIndexedDB(nouvelle).enregistrer(ligne);
    expect(await nouvelle.packsPerso.count()).toBe(1);
  });
});
