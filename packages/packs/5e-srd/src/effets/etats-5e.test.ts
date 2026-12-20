import { marquesTrouvees } from '@compagnon/moteur';
import { describe, expect, it } from 'vitest';
import {
  avecImplications,
  estNeutralise,
  etat5e,
  ETATS_5E,
  idEtat,
  IDS_ETATS,
} from './etats-5e.ts';

describe('états de la 5e', () => {
  it('les 15 états du SRD 5.2.1, chacun résumé en une phrase', () => {
    expect(ETATS_5E.map((e) => e.id)).toEqual([...IDS_ETATS]);
    for (const e of ETATS_5E) {
      expect(e.resume.trim().endsWith('.')).toBe(true);
      expect(e.resume.slice(0, -1)).not.toMatch(/\.\s/);
      expect(marquesTrouvees(`${e.nom} ${e.resume}`)).toEqual([]);
    }
  });
  it('retrouve un état par son nom français, anglais ou son identifiant', () => {
    expect(idEtat('Empoisonné')).toBe('poisoned');
    expect(idEtat('empoisonne')).toBe('poisoned');
    expect(idEtat('À terre')).toBe('prone');
    expect(idEtat('Unconscious')).toBe('unconscious');
    expect(idEtat('maudit')).toBeUndefined();
    expect(etat5e('stunned')?.nom).toBe('Étourdi');
  });
  it('ajoute les états impliqués', () => {
    expect(avecImplications(['Inconscient'])).toEqual(['incapacitated', 'prone', 'unconscious']);
    expect(avecImplications(['paralyzed', 'paralyzed'])).toEqual(['incapacitated', 'paralyzed']);
    expect(estNeutralise(['stunned'])).toBe(true);
    expect(estNeutralise(['poisoned', 'prone'])).toBe(false);
  });
  it('Empoisonné donne un désavantage aux attaques et aux tests', () => {
    expect(etat5e('poisoned')?.changements).toEqual([
      { cle: 'mode.atk', mode: 'desavantage', valeur: 1 },
      { cle: 'mode.check', mode: 'desavantage', valeur: 1 },
    ]);
  });
});
