import { describe, expect, it } from 'vitest';
import { analyserDes, ecrireDes, type ExpressionDes } from './notation.ts';
import { desGardes, lancer, lancerAvecValeurs, tireurAleatoire, type Tireur } from './tirage.ts';

/** Analyse une notation qu'on sait valide (dans les tests seulement). */
function expr(notation: string): ExpressionDes {
  const resultat = analyserDes(notation);
  if (!resultat.ok) throw new Error(resultat.erreur);
  return resultat.valeur;
}

/** Tireur qui rend les valeurs données, dans l'ordre. */
const suite = (...valeurs: number[]): Tireur => {
  let i = 0;
  return () => valeurs[i++] ?? 1;
};

describe('analyserDes', () => {
  it.each([
    ['1d8+4', '1d8+4'],
    ['d20', '1d20'],
    ['2D20KH1 + 5', '2d20kh1+5'],
    ['4d6kh3', '4d6kh3'],
    ['2d20kl1-1', '2d20kl1-1'],
    ['1d8+4+1d6', '1d8+4+1d6'],
    ['-1d4', '-1d4'],
    ['d%', '1d100'],
    ['7', '7'],
  ])('comprend « %s » et le réécrit « %s »', (notation, attendu) => {
    expect(ecrireDes(expr(notation))).toBe(attendu);
  });

  it.each([
    ['', 'vide'],
    ['abc', 'incompréhensible'],
    ['1d8 4', 'incompréhensible'],
    ['1d', 'incompréhensible'],
    ['0d6', 'nombre de dés'],
    ['101d6', 'nombre de dés'],
    ['1d1', 'faces'],
    ['1d1001', 'faces'],
    ['2d20kh3', 'garder'],
    ['2d20kh0', 'garder'],
    ['999999', 'trop grande'],
  ])('refuse « %s » avec un message clair', (notation, extrait) => {
    const resultat = analyserDes(notation);
    expect(resultat.ok).toBe(false);
    if (!resultat.ok) expect(resultat.erreur.toLowerCase()).toContain(extrait);
  });
});

describe('lancer', () => {
  it('additionne les dés et les valeurs fixes', () => {
    const jet = lancer(expr('1d8+4+1d6'), suite(5, 3));
    expect(jet.total).toBe(12);
    expect(jet.termes).toEqual([
      { type: 'des', signe: 1, des: [{ faces: 8, valeur: 5, garde: true }] },
      { type: 'fixe', valeur: 4 },
      { type: 'des', signe: 1, des: [{ faces: 6, valeur: 3, garde: true }] },
    ]);
  });

  it('garde le meilleur de deux d20 (avantage)', () => {
    const jet = lancer(expr('2d20kh1+5'), suite(7, 16));
    expect(jet.total).toBe(21);
    expect(desGardes(jet)).toEqual([{ faces: 20, valeur: 16, garde: true }]);
  });

  it('garde le pire de deux d20 (désavantage)', () => {
    expect(lancer(expr('2d20kl1'), suite(7, 16)).total).toBe(7);
  });

  it('garde les 3 meilleurs de 4d6, et le premier dé à égalité', () => {
    const jet = lancer(expr('4d6kh3'), suite(2, 5, 2, 6));
    expect(jet.total).toBe(13);
    const des = jet.termes[0]?.type === 'des' ? jet.termes[0].des : [];
    expect(des.map((d) => d.garde)).toEqual([true, true, false, true]);
  });

  it('soustrait un terme négatif', () => {
    expect(lancer(expr('10-1d4'), suite(3)).total).toBe(7);
  });

  it('tire au hasard des valeurs toujours comprises entre 1 et le nombre de faces', () => {
    const vues = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      const valeur = tireurAleatoire(6);
      expect(valeur).toBeGreaterThanOrEqual(1);
      expect(valeur).toBeLessThanOrEqual(6);
      vues.add(valeur);
    }
    expect(vues.size).toBe(6);
  });

  it('utilise le tirage au hasard par défaut', () => {
    const total = lancer(expr('3d6')).total;
    expect(total).toBeGreaterThanOrEqual(3);
    expect(total).toBeLessThanOrEqual(18);
  });
});

describe('lancerAvecValeurs (dés physiques)', () => {
  it('calcule le total à partir des dés saisis', () => {
    const resultat = lancerAvecValeurs(expr('2d20kh1+5'), [14, 9]);
    expect(resultat.ok && resultat.valeur.total).toBe(19);
  });

  it('refuse un nombre de valeurs qui ne correspond pas', () => {
    const resultat = lancerAvecValeurs(expr('2d20kh1'), [14]);
    expect(resultat).toEqual({ ok: false, erreur: 'Il faut 2 valeur(s) de dé, 1 saisie(s).' });
  });

  it.each([[0], [21], [2.5]])('refuse la valeur impossible %s sur un d20', (valeur) => {
    const resultat = lancerAvecValeurs(expr('1d20'), [valeur]);
    expect(resultat.ok).toBe(false);
  });
});
