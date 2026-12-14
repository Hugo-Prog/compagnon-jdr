import { describe, expect, it } from 'vitest';
import { creerStockageAppareilNavigateur } from './stockage-appareil-navigateur.ts';

describe('stockage de l’appareil (navigateur)', () => {
  it('lit et demande la protection', async () => {
    let protege = false;
    const stockage = creerStockageAppareilNavigateur({
      persisted: () => Promise.resolve(protege),
      persist: () => {
        protege = true;
        return Promise.resolve(true);
      },
    });
    expect(await stockage.estProtege()).toBe(false);
    expect(await stockage.demanderProtection()).toBe(true);
    expect(await stockage.estProtege()).toBe(true);
  });

  it('rend un état inconnu sans API, ou si elle échoue', async () => {
    const sansApi = creerStockageAppareilNavigateur(undefined);
    expect(await sansApi.estProtege()).toBeUndefined();
    expect(await sansApi.demanderProtection()).toBeUndefined();
    const enEchec = creerStockageAppareilNavigateur({
      persisted: () => Promise.reject(new Error('refusé')),
      persist: () => Promise.reject(new Error('refusé')),
    });
    expect(await enEchec.estProtege()).toBeUndefined();
    expect(await enEchec.demanderProtection()).toBeUndefined();
  });
});
