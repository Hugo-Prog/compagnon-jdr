import { describe, expect, it } from 'vitest';
import { changement, effetActif, MODES_CHANGEMENT } from '../contrats/personnage.ts';
import { soldeSources } from '../des/d20.ts';
import { combiner, regrouper, type ChangementSource } from './appliquer.ts';
import { activer, ddConcentration, enConcentration, rompreConcentration } from './concentration.ts';
import { avancer, libelleDuree, REPOS_LONG, ROUND } from './duree.ts';
import { lireValeur } from './valeur.ts';

const c = (
  cle: string,
  mode: ChangementSource['changement']['mode'],
  valeur: number | string,
  source = 'S',
): ChangementSource => ({
  changement: { cle, mode, valeur },
  source,
});

describe('lireValeur', () => {
  it('reconnaît nombres, dés, formules et mots', () => {
    expect(lireValeur(2)).toEqual({ genre: 'nombre', n: 2 });
    expect(lireValeur(' -3 ')).toEqual({ genre: 'nombre', n: -3 });
    expect(lireValeur('')).toEqual({ genre: 'nombre', n: 0 });
    expect(lireValeur('1d4')).toEqual({ genre: 'des', signe: 1, des: '1d4' });
    expect(lireValeur('-1d4')).toEqual({ genre: 'des', signe: -1, des: '1d4' });
    expect(lireValeur('- 1d8')).toEqual({ genre: 'des', signe: -1, des: '1d8' });
    expect(lireValeur('1d8[radiant]')).toEqual({
      genre: 'des',
      signe: 1,
      des: '1d8',
      type: 'radiant',
    });
    expect(lireValeur('+@scale.paladin.aura')).toEqual({
      genre: 'formule',
      formule: '@scale.paladin.aura',
    });
    expect(lireValeur('max(1, @abilities.cha.mod)')).toEqual({
      genre: 'formule',
      formule: 'max(1, @abilities.cha.mod)',
    });
    expect(lireValeur('fire')).toEqual({ genre: 'mot', mot: 'fire' });
  });
});

describe('combiner', () => {
  it('additionne, sépare les dés et nomme les sources', () => {
    const r = combiner(19, [
      c('ca', 'ajout', 2, 'Bouclier de la foi'),
      c('ca', 'ajout', '1d4', 'Bénédiction'),
    ]);
    expect(r.valeur).toBe(21);
    expect(r.des).toEqual([{ signe: 1, des: '1d4', source: 'Bénédiction' }]);
    expect(r.sources).toEqual(['Bouclier de la foi']);
  });
  it('applique les modes dans l’ordre : multiplie, ajout, retrait, auPlus, auMoins, remplace', () => {
    expect(combiner(10, [c('v', 'ajout', 2), c('v', 'multiplie', 2)]).valeur).toBe(22);
    expect(combiner(10, [c('v', 'retrait', 3), c('v', 'ajout', 1)]).valeur).toBe(8);
    expect(combiner(20, [c('crit', 'auPlus', 19), c('crit', 'auPlus', 18)]).valeur).toBe(18);
    expect(combiner(14, [c('ca', 'auMoins', 16)]).valeur).toBe(16);
    expect(combiner(18, [c('ca', 'auMoins', 16)]).valeur).toBe(18);
    expect(
      combiner(30, [c('vol', 'remplace', 10, 'A'), c('vol', 'remplace', 60, 'B')]).valeur,
    ).toBe(60);
    expect(combiner(30, [c('vitesse', 'multiplie', 0)]).valeur).toBe(0);
  });
  it('compte l’avantage et le désavantage sans toucher à la valeur', () => {
    const r = combiner(5, [
      c('atk', 'avantage', 1, 'Vœu'),
      c('atk', 'desavantage', 1, 'Empoisonné'),
    ]);
    expect(r.valeur).toBe(5);
    expect(r.avantage).toEqual(['Vœu']);
    expect(r.desavantage).toEqual(['Empoisonné']);
    expect(soldeSources(r)).toBe('normal');
  });
  it('rassemble les mots et évalue les formules', () => {
    const r = combiner(0, [c('dr', 'ajout', 'fire', 'Rage'), c('dr', 'ajout', 'fire', 'Sort')]);
    expect(r.mots.get('fire')).toEqual(['Rage', 'Sort']);
    expect(combiner(3, [c('arme', 'ajout', '@mod')], () => 4).valeur).toBe(7);
    expect(combiner(3, [c('arme', 'ajout', '@mod')]).valeur).toBe(3);
  });
  it('un retrait de dés devient un dé négatif', () => {
    expect(combiner(0, [c('atk', 'retrait', '1d4', 'Fléau')]).des).toEqual([
      { signe: -1, des: '1d4', source: 'Fléau' },
    ]);
  });
  it('regrouper range par clé dans l’ordre reçu', () => {
    const p = regrouper([c('ca', 'ajout', 1), c('save', 'ajout', 1), c('ca', 'ajout', 2)]);
    expect([...p.keys()]).toEqual(['ca', 'save']);
    expect(p.get('ca')).toHaveLength(2);
  });
});

describe('soldeSources', () => {
  it('le choix manuel compte comme une source', () => {
    expect(soldeSources({ avantage: [], desavantage: ['Empoisonné'] }, 'avantage')).toBe('normal');
    expect(soldeSources({ avantage: [], desavantage: [] }, 'desavantage')).toBe('desavantage');
    expect(soldeSources({ avantage: ['A', 'B'], desavantage: [] })).toBe('avantage');
  });
});

describe('durée', () => {
  const e = (id: string, resteSecondes: number | null) => ({
    id,
    resteSecondes,
    concentration: false,
  });
  it('le temps passe, un effet à 0 prend fin', () => {
    const { restants, termines } = avancer([e('a', 60), e('b', 6), e('c', null)], ROUND);
    expect(restants).toEqual([e('a', 54), e('c', null)]);
    expect(termines.map((x) => x.id)).toEqual(['b']);
  });
  it('un effet sans durée ne prend fin qu’au repos long ; un effet de 24 h y survit', () => {
    const { restants, termines } = avancer([e('jour', 86400), e('repos', null)], REPOS_LONG, {
      reposLong: true,
    });
    expect(restants).toEqual([e('jour', 86400 - REPOS_LONG)]);
    expect(termines.map((x) => x.id)).toEqual(['repos']);
  });
  it('affiche le temps restant', () => {
    expect(libelleDuree(6)).toBe('1 round');
    expect(libelleDuree(60)).toBe('10 rounds');
    expect(libelleDuree(600)).toBe('10 min');
    expect(libelleDuree(28800)).toBe('8 h');
    expect(libelleDuree(5400)).toBe('1 h 30 min');
    expect(libelleDuree(null)).toBe('jusqu’au repos long');
  });
});

describe('concentration', () => {
  const e = (id: string, concentration: boolean) => ({ id, concentration });
  const meme = (a: { id: string }, b: { id: string }) => a.id === b.id;
  it('une seule concentration à la fois, relancer remplace', () => {
    let r = activer([e('bouclier', true), e('aide', false)], e('benediction', true), meme);
    expect(r.effets.map((x) => x.id)).toEqual(['aide', 'benediction']);
    expect(r.termines.map((x) => x.id)).toEqual(['bouclier']);
    r = activer(r.effets, e('aide', false), meme);
    expect(r.effets.map((x) => x.id)).toEqual(['benediction', 'aide']);
    expect(enConcentration(r.effets)?.id).toBe('benediction');
    expect(rompreConcentration(r.effets).effets.map((x) => x.id)).toEqual(['aide']);
  });
  it('difficulté de la sauvegarde', () => {
    expect(ddConcentration(9)).toBe(10);
    expect(ddConcentration(22)).toBe(11);
    expect(ddConcentration(70)).toBe(30);
  });
});

describe('contrat', () => {
  it('accepte les deux genres d’effet et refuse un mode inconnu', () => {
    expect(MODES_CHANGEMENT).toContain('auMoins');
    expect(
      effetActif.safeParse({
        genre: 'reference',
        ref: 'sort:x',
        variante: 0,
        id: 'e1',
        resteSecondes: 600,
        concentration: true,
        surSoi: true,
      }).success,
    ).toBe(true);
    expect(
      effetActif.safeParse({
        genre: 'perso',
        nom: 'Vœu',
        changements: [{ cle: 'atk', mode: 'avantage', valeur: 1 }],
        etats: [],
        id: 'e2',
        resteSecondes: 60,
        concentration: false,
        surSoi: true,
      }).success,
    ).toBe(true);
    expect(changement.safeParse({ cle: 'ca', mode: 'custom', valeur: 1 }).success).toBe(false);
  });
});
