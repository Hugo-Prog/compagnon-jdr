import { describe, expect, it } from 'vitest';
import {
  analyserFormule,
  calculer,
  contexteDepuis,
  evaluerFormule,
  references,
} from './formule.ts';

const contexte = contexteDepuis({
  'carac.for.mod': 4,
  'carac.cha.mod': 2,
  prof: 3,
  'classes.paladin.levels': 6,
  'scale.paladin.channel-divinity': 2,
});

const valeur = (source: string) => {
  const r = calculer(source, contexte);
  if (!r.ok) throw new Error(r.erreur);
  return r.valeur;
};

describe('formules', () => {
  it.each([
    ['8 + @carac.cha.mod + @prof', 13],
    ['10 + 2 * 3', 16],
    ['(10 + 2) * 3', 36],
    ['-2 + 5', 3],
    ['- (2 + 3)', -5],
    ['+@prof', 3],
    ['2 - +1', 1],
    ['7 / 2', 3.5],
    ['floor(7 / 2)', 3],
    ['ceil(7 / 2)', 4],
    ['max(10, @carac.for.mod * 2, 3)', 10],
    ['min(@prof, 2)', 2],
    ['5 * @classes.paladin.levels', 30],
    ['@scale.paladin.channel-divinity', 2],
    ['@prof-1', 2],
    ['1.5 * 2', 3],
  ])('%s = %s', (source, attendu) => {
    expect(valeur(source)).toBe(attendu);
  });

  it.each([
    ['', 'vide'],
    ['2 +', 'trop tôt'],
    ['(2 + 3', '« ) » attendu'],
    ['2 3', 'en trop'],
    ['alert(1)', 'fonction inconnue'],
    ['floor(1, 2)', 'arguments'],
    ['2 ; 3', 'caractère inattendu'],
    ['*2', 'symbole inattendu'],
    ['max 2', '« ( » attendu'],
    ['1+'.repeat(300) + '1', 'trop longue'],
  ])('refuse « %s »', (source, extrait) => {
    const r = analyserFormule(source);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erreur.toLowerCase()).toContain(extrait.toLowerCase());
  });

  it('signale une référence inconnue au lieu de renvoyer 0', () => {
    expect(calculer('@carac.dex.mod + 1', contexte)).toEqual({
      ok: false,
      erreur: 'Valeur inconnue : @carac.dex.mod.',
    });
  });

  it.each(['-@inconnue', 'max(1, @inconnue)', '@inconnue * 2', '2 * @inconnue'])(
    'propage l’erreur d’une référence inconnue dans « %s »',
    (source) => {
      expect(calculer(source, contexte).ok).toBe(false);
    },
  );

  it('refuse la division par zéro', () => {
    expect(calculer('4 / (2 - 2)', contexte)).toEqual({
      ok: false,
      erreur: 'Division par zéro dans la formule.',
    });
  });

  it('s’analyse une fois et s’évalue avec plusieurs contextes', () => {
    const r = analyserFormule('10 + @dex');
    if (!r.ok) throw new Error(r.erreur);
    expect(evaluerFormule(r.valeur, contexteDepuis({ dex: 2 }))).toEqual({ ok: true, valeur: 12 });
    expect(evaluerFormule(r.valeur, contexteDepuis({ dex: -1 }))).toEqual({ ok: true, valeur: 9 });
  });

  it('liste les références utilisées', () => {
    const r = analyserFormule('max(@a, -@b) + @a * (@c / 2)');
    if (!r.ok) throw new Error(r.erreur);
    expect(references(r.valeur)).toEqual(['a', 'b', 'c']);
  });

  it('ne lit pas les propriétés héritées du contexte', () => {
    expect(calculer('@toString', contexteDepuis({})).ok).toBe(false);
  });
});
