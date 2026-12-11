import { describe, expect, it } from 'vitest';
import { decalerPlan, POINTS_PAR_MM, SANS_DECALAGE, type PlanImpression } from './impression.ts';

const plan: PlanImpression = {
  pages: 1,
  format: { largeur: 595.28, hauteur: 841.89 },
  instructions: [
    { type: 'masque', page: 0, x: 10, y: 20, largeur: 5, hauteur: 5 },
    { type: 'texte', page: 0, x: 100, y: 200, texte: 'Aldric', taille: 10, alignement: 'gauche' },
    { type: 'croix', page: 0, x: 30, y: 40 },
    {
      type: 'zone',
      page: 0,
      colonnes: [
        { x: 50, y: 60, largeur: 100 },
        { x: 200, y: 60, largeur: 100 },
      ],
      basY: 300,
      texte: 'Long texte',
      taille: 7,
      tailleMin: 5,
    },
    { type: 'cadre', page: 0, x: 1, y: 2, largeur: 3, hauteur: 4 },
    { type: 'trait', page: 0, x1: 0, y1: 0, x2: 10, y2: 0 },
  ],
};

describe('decalerPlan', () => {
  it('ne change rien sans décalage', () => {
    expect(decalerPlan(plan, SANS_DECALAGE)).toBe(plan);
  });

  it('déplace toutes les instructions vers la droite et vers le bas, en mm', () => {
    const decale = decalerPlan(plan, { x: 10, y: -5 });
    const dx = 10 * POINTS_PAR_MM;
    const dy = -5 * POINTS_PAR_MM;
    const [masque, texte, croix, zone, cadre, trait] = decale.instructions;
    expect(masque).toMatchObject({ x: 10 + dx, y: 20 + dy, largeur: 5, hauteur: 5 });
    expect(texte).toMatchObject({ x: 100 + dx, y: 200 + dy, texte: 'Aldric' });
    expect(croix).toMatchObject({ x: 30 + dx, y: 40 + dy });
    expect(zone).toMatchObject({
      colonnes: [
        { x: 50 + dx, y: 60 + dy, largeur: 100 },
        { x: 200 + dx, y: 60 + dy, largeur: 100 },
      ],
      basY: 300 + dy,
    });
    expect(cadre).toMatchObject({ x: 1 + dx, y: 2 + dy });
    expect(trait).toMatchObject({ x1: dx, y1: dy, x2: 10 + dx, y2: dy });
  });

  it('ne modifie pas le plan d’origine', () => {
    decalerPlan(plan, { x: 3, y: 3 });
    expect(plan.instructions[0]).toMatchObject({ x: 10, y: 20 });
  });

  it('1 mm vaut 72/25,4 points', () => {
    expect(POINTS_PAR_MM * 25.4).toBeCloseTo(72);
  });
});
