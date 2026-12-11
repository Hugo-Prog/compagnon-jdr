import Dexie from 'dexie';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { afterEach, describe, expect, it } from 'vitest';
import { BaseLocale } from './base-locale.ts';
import { creerDepotFichesViergesIndexedDB } from './depot-fiches-vierges-indexeddb.ts';

const ouvertes: Dexie[] = [];
afterEach(() => {
  ouvertes.splice(0).forEach((b) => b.close());
});

function base(indexedDB = new IDBFactory()) {
  const b = new BaseLocale('test', { indexedDB, IDBKeyRange });
  ouvertes.push(b);
  return b;
}

const fiche = {
  systeme: '5e-srd',
  nom: 'fiche.pdf',
  octets: new Uint8Array([37, 80, 68, 70]),
  empreinte: 'abc',
  ajouteeLe: '2026-12-11T10:00:00.000Z',
};

describe('dépôt des fiches vierges (IndexedDB)', () => {
  it('range, relit, remplace et supprime la fiche d’un système', async () => {
    const depot = creerDepotFichesViergesIndexedDB(base());
    expect(await depot.lire('5e-srd')).toBeUndefined();
    await depot.enregistrer(fiche);
    const lue = await depot.lire('5e-srd');
    expect(lue).toMatchObject({ nom: 'fiche.pdf', empreinte: 'abc' });
    expect([...lue!.octets]).toEqual([37, 80, 68, 70]);

    await depot.enregistrer({ ...fiche, nom: 'autre.pdf' });
    expect((await depot.lire('5e-srd'))?.nom).toBe('autre.pdf');
    await depot.supprimer('5e-srd');
    expect(await depot.lire('5e-srd')).toBeUndefined();
  });

  it('ignore une ligne abîmée, accepte des octets rangés en tampon', async () => {
    const b = base();
    const depot = creerDepotFichesViergesIndexedDB(b);
    await b.fichesVierges.put({ ...fiche, empreinte: 3 } as never);
    expect(await depot.lire('5e-srd')).toBeUndefined();
    await b.fichesVierges.put({ ...fiche, octets: 'pas des octets' } as never);
    expect(await depot.lire('5e-srd')).toBeUndefined();
    await b.fichesVierges.put({ ...fiche, octets: new Uint8Array([1, 2]).buffer } as never);
    expect([...(await depot.lire('5e-srd'))!.octets]).toEqual([1, 2]);
  });

  it('met à niveau une base de la version 2 sans perdre les packs perso', async () => {
    const indexedDB = new IDBFactory();
    const ancienne = new Dexie('test', { indexedDB, IDBKeyRange });
    ancienne.version(1).stores({ personnages: 'id, packId, majLe' });
    ancienne.version(2).stores({ packsPerso: 'cle, systeme' });
    await ancienne.table('packsPerso').put({ cle: '5e-srd:a', systeme: '5e-srd' });
    ancienne.close();

    const nouvelle = base(indexedDB);
    expect(await nouvelle.packsPerso.count()).toBe(1);
    await creerDepotFichesViergesIndexedDB(nouvelle).enregistrer(fiche);
    expect(await nouvelle.fichesVierges.count()).toBe(1);
  });
});
