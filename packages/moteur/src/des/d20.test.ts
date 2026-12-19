import { describe, expect, it } from 'vitest';
import { formuleD20, naturel } from './d20.ts';
import { analyserDes } from './notation.ts';
import { lancer } from './tirage.ts';

describe('jets de d20', () => {
  it('avantage et désavantage gardent le meilleur ou le pire de deux d20', () => {
    expect(formuleD20('1d20+6', 'normal')).toBe('1d20+6');
    expect(formuleD20('1d20+6', 'avantage')).toBe('2d20kh1+6');
    expect(formuleD20('d20-1', 'desavantage')).toBe('2d20kl1-1');
    // Pas un jet de d20 : rendu tel quel.
    expect(formuleD20('1d8+4', 'avantage')).toBe('1d8+4');
    expect(formuleD20('1d200', 'avantage')).toBe('1d200');
  });

  it('repère le 20 et le 1 naturels sur le d20 gardé', () => {
    const jet = (formule: string, valeurs: number[]) => {
      const e = analyserDes(formule);
      if (!e.ok) throw new Error(e.erreur);
      let i = 0;
      return lancer(e.valeur, () => valeurs[i++]!);
    };
    expect(naturel(jet('1d20+3', [20]))).toBe(20);
    expect(naturel(jet('2d20kl1+3', [20, 1]))).toBe(1);
    expect(naturel(jet('2d20kh1', [1, 12]))).toBeNull();
    expect(naturel(jet('1d8', [8]))).toBeNull();
  });
});
