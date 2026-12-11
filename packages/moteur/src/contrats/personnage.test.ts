import { describe, expect, it } from 'vitest';
import { validerPersonnage, VERSION_SCHEMA_PERSONNAGE } from './personnage.ts';

const valide = {
  schemaVersion: VERSION_SCHEMA_PERSONNAGE,
  id: 'p1',
  packId: '5e-srd',
  packVersion: '0.1.0',
  nom: 'Sire Aldric',
  choix: { classe: 'paladin' },
  compteurs: { pv: 41, xp: 15200 },
  effetsActifs: [],
  etats: [],
  inventaire: [{ elementId: 'phbwepLongsword0', nom: 'Épée longue', qte: 1, equipe: true }],
  notes: '',
  majLe: '2026-12-10T21:00:00.000Z',
};

describe('personnage, schéma 2', () => {
  it('accepte un personnage complet', () => {
    expect(validerPersonnage(valide).ok).toBe(true);
  });

  it.each([
    [{ ...valide, schemaVersion: 1 }, 'schemaVersion'],
    [{ ...valide, compteurs: { pv: 'beaucoup' } }, 'compteurs.pv'],
    [{ ...valide, inventaire: [{ nom: '', qte: 1 }] }, 'inventaire.0.nom'],
    [{ ...valide, majLe: 'hier' }, 'majLe'],
    [{ ...valide, pvMax: 52 }, 'pvMax'],
  ])('refuse un personnage mal formé et dit où (%#)', (brut, chemin) => {
    const resultat = validerPersonnage(brut);
    expect(resultat.ok).toBe(false);
    if (!resultat.ok) expect(resultat.erreur).toContain(chemin);
  });

  it('refuse ce qui n’est pas un objet', () => {
    const resultat = validerPersonnage('Sire Aldric');
    expect(resultat.ok).toBe(false);
  });
});
