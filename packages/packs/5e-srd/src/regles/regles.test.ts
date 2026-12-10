import { describe, expect, it } from 'vitest';
import { attaqueArme, attaqueSorts, ddSorts, notationDegats } from './attaques.ts';
import {
  bonusMaitrise,
  bornerNiveau,
  modificateur,
  niveauDepuisXp,
  signe,
  XP_PAR_NIVEAU,
} from './caracteristiques.ts';
import { classeArmure } from './classe-armure.ts';
import {
  appliquerDegats,
  appliquerSoins,
  estAZero,
  moyenneDeVie,
  pvMax,
  recevoirPvTemporaires,
} from './points-de-vie.ts';
import {
  bonusTest,
  initiative,
  lireD20Naturel,
  modeD20,
  notationD20,
  valeurPassive,
} from './tests-d20.ts';

describe('caractéristiques', () => {
  it.each([
    [1, -5],
    [8, -1],
    [9, -1],
    [10, 0],
    [11, 0],
    [15, 2],
    [18, 4],
    [20, 5],
    [30, 10],
  ])('le score %s donne le modificateur %s', (score, mod) => {
    expect(modificateur(score)).toBe(mod);
  });

  it.each([
    [1, 2],
    [4, 2],
    [5, 3],
    [8, 3],
    [9, 4],
    [13, 5],
    [17, 6],
    [20, 6],
  ])('au niveau %s, le bonus de maîtrise est +%s', (niveau, bonus) => {
    expect(bonusMaitrise(niveau)).toBe(bonus);
  });

  it('suit la table d’XP du cahier des charges à chaque seuil', () => {
    XP_PAR_NIVEAU.forEach((seuil, index) => {
      expect(niveauDepuisXp(seuil)).toBe(index + 1);
      if (seuil > 0) expect(niveauDepuisXp(seuil - 1)).toBe(index);
    });
    expect(niveauDepuisXp(15_200)).toBe(6);
    expect(niveauDepuisXp(1_000_000)).toBe(20);
  });

  it('borne le niveau entre 1 et 20', () => {
    expect([bornerNiveau(0), bornerNiveau(7.9), bornerNiveau(25)]).toEqual([1, 7, 20]);
  });

  it('écrit les bonus avec leur signe', () => {
    expect([signe(3), signe(0), signe(-1)]).toEqual(['+3', '+0', '−1']);
  });
});

describe('tests de d20', () => {
  it('ajoute la maîtrise, doublée avec l’expertise, et les bonus', () => {
    const base = { modCarac: 2, bonusMaitrise: 3 };
    expect(bonusTest({ ...base, maitrise: 'aucune' })).toBe(2);
    expect(bonusTest({ ...base, maitrise: 'maitrise' })).toBe(5);
    expect(bonusTest({ ...base, maitrise: 'expertise' })).toBe(8);
    expect(bonusTest({ ...base, maitrise: 'maitrise', bonus: [1, -2] })).toBe(4);
  });

  it('calcule les valeurs passives et l’initiative', () => {
    expect(valeurPassive(3)).toBe(13);
    expect(initiative(2)).toBe(2);
    expect(initiative(0, [3])).toBe(3);
  });

  it('annule avantage et désavantage, quel que soit le nombre de sources', () => {
    expect(modeD20(0, 0)).toBe('normal');
    expect(modeD20(2, 0)).toBe('avantage');
    expect(modeD20(0, 1)).toBe('desavantage');
    expect(modeD20(3, 1)).toBe('normal');
  });

  it('écrit la notation du jet', () => {
    expect(notationD20('normal', 5)).toBe('1d20+5');
    expect(notationD20('avantage', 0)).toBe('2d20kh1');
    expect(notationD20('desavantage', -1)).toBe('2d20kl1-1');
  });

  it('signale le 20 et le 1 naturels', () => {
    expect(lireD20Naturel(20)).toEqual({ critique: true, echecCritique: false });
    expect(lireD20Naturel(1)).toEqual({ critique: false, echecCritique: true });
    expect(lireD20Naturel(12)).toEqual({ critique: false, echecCritique: false });
  });
});

describe('classe d’armure', () => {
  it('sans armure : 10 + Dextérité', () => {
    expect(classeArmure({ modDex: 3 })).toBe(13);
  });

  it('armure légère : toute la Dextérité', () => {
    expect(classeArmure({ modDex: 2, armure: { categorie: 'legere', base: 12 } })).toBe(14);
  });

  it('armure intermédiaire : Dextérité limitée à +2', () => {
    expect(classeArmure({ modDex: 4, armure: { categorie: 'intermediaire', base: 14 } })).toBe(16);
    expect(classeArmure({ modDex: -1, armure: { categorie: 'intermediaire', base: 14 } })).toBe(13);
  });

  it('armure lourde : pas de Dextérité, même négative', () => {
    expect(classeArmure({ modDex: 3, armure: { categorie: 'lourde', base: 16 } })).toBe(16);
    expect(classeArmure({ modDex: -1, armure: { categorie: 'lourde', base: 16 } })).toBe(16);
  });
});

describe('points de vie', () => {
  it('donne la moyenne fixe de chaque dé de vie', () => {
    expect([6, 8, 10, 12].map((d) => moyenneDeVie(d as 6 | 8 | 10 | 12))).toEqual([4, 5, 6, 7]);
  });

  it('prend le maximum du dé au niveau 1', () => {
    expect(pvMax({ de: 10, niveau: 1, modCon: 1 })).toBe(11);
  });

  it('utilise les jets saisis, et la moyenne quand il en manque', () => {
    expect(pvMax({ de: 8, niveau: 3, modCon: 0, jets: [8] })).toBe(8 + 8 + 5);
  });

  it('ajoute un bonus par niveau et garantit au moins 1 PV par niveau', () => {
    expect(pvMax({ de: 6, niveau: 2, modCon: 0, bonusParNiveau: 2 })).toBe(8 + 6);
    expect(pvMax({ de: 6, niveau: 2, modCon: -5 })).toBe(2);
  });

  it('fait absorber les dégâts par les PV temporaires d’abord', () => {
    expect(appliquerDegats({ actuels: 20, temporaires: 5 }, 8)).toEqual({
      actuels: 17,
      temporaires: 0,
    });
    expect(appliquerDegats({ actuels: 20, temporaires: 5 }, 3)).toEqual({
      actuels: 20,
      temporaires: 2,
    });
  });

  it('ne descend pas sous 0, et signale les 0 PV', () => {
    const etat = appliquerDegats({ actuels: 4, temporaires: 0 }, 10);
    expect(etat.actuels).toBe(0);
    expect(estAZero(etat)).toBe(true);
  });

  it('ignore un montant négatif', () => {
    expect(appliquerDegats({ actuels: 4, temporaires: 0 }, -3).actuels).toBe(4);
    expect(appliquerSoins({ actuels: 4, temporaires: 0 }, -3, 10).actuels).toBe(4);
  });

  it('soigne sans dépasser le maximum', () => {
    expect(appliquerSoins({ actuels: 40, temporaires: 2 }, 20, 52)).toEqual({
      actuels: 52,
      temporaires: 2,
    });
  });

  it('garde la plus grande valeur de PV temporaires', () => {
    expect(recevoirPvTemporaires({ actuels: 10, temporaires: 5 }, 3).temporaires).toBe(5);
    expect(recevoirPvTemporaires({ actuels: 10, temporaires: 5 }, 8).temporaires).toBe(8);
  });
});

describe('attaques et sorts', () => {
  const base = { modFor: 1, modDex: 3, maitrisee: true, bonusMaitrise: 2 };

  it('utilise la Force au corps à corps, la Dextérité à distance', () => {
    expect(attaqueArme(base)).toEqual({ toucher: 3, modDegats: 1 });
    expect(attaqueArme({ ...base, distance: true })).toEqual({ toucher: 5, modDegats: 3 });
  });

  it('prend la meilleure des deux avec une arme de finesse', () => {
    expect(attaqueArme({ ...base, finesse: true })).toEqual({ toucher: 5, modDegats: 3 });
  });

  it('n’ajoute la maîtrise qu’au toucher, et compte les bonus', () => {
    expect(attaqueArme({ ...base, maitrisee: false })).toEqual({ toucher: 1, modDegats: 1 });
    expect(attaqueArme({ ...base, distance: true, bonusToucher: 2, bonusDegats: 1 })).toEqual({
      toucher: 7,
      modDegats: 4,
    });
  });

  it('écrit la notation des dégâts', () => {
    expect([notationDegats('1d8', 4), notationDegats('1d6', 0), notationDegats('1d4', -1)]).toEqual(
      ['1d8+4', '1d6', '1d4-1'],
    );
  });

  it('calcule le DD et l’attaque des sorts', () => {
    expect(ddSorts(2, 3)).toBe(13);
    expect(attaqueSorts(2, 3)).toBe(5);
  });
});
