import { describe, expect, it } from 'vitest';
import { ordonner, type Evenement } from './evenement.ts';

const evenement = (seq: number): Evenement => ({
  seq,
  salle: 'ABC123',
  auteur: 'mj',
  le: '2026-12-10T20:00:00Z',
  type: 'JetLance',
  charge: null,
});

describe('ordonner', () => {
  it("remet les événements dans l'ordre du relais sans toucher à la liste reçue", () => {
    const recus = [evenement(3), evenement(1), evenement(2)];
    expect(ordonner(recus).map((e) => e.seq)).toEqual([1, 2, 3]);
    expect(recus.map((e) => e.seq)).toEqual([3, 1, 2]);
  });
});
