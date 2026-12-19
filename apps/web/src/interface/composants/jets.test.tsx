import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { analyserDes, lancer } from '@compagnon/moteur';
import { Blocs } from './Blocs.tsx';
import { decrireJet } from './Jets.tsx';

const jet = (formule: string, valeurs: number[]) => {
  const e = analyserDes(formule);
  if (!e.ok) throw new Error(e.erreur);
  let i = 0;
  return lancer(e.valeur, () => valeurs[i++]!);
};

describe('jets', () => {
  it('décrit un jet en clair', () => {
    expect(decrireJet(jet('2d20kh1+6', [13, 8]))).toBe('d20 : 13 et 8 (garde 13) + 6');
    expect(decrireJet(jet('1d8+4+1d6', [5, 3]))).toBe('d8 : 5 + 4 + d6 : 3');
    expect(decrireJet(jet('1d20-1', [9]))).toBe('d20 : 9 − 1');
    expect(decrireJet(jet('3d6', [1, 2, 3]))).toBe('d6 : 1, 2, 3');
    expect(decrireJet(jet('1d6-1d4', [4, 2]))).toBe('d6 : 4 − d4 : 2');
  });

  it('sans journal autour, un bouton de jet montre son propre résultat', async () => {
    render(
      <Blocs blocs={[{ type: 'jet', libelle: 'Dés', formule: '2d6' }]} surAction={() => {}} />,
    );
    await userEvent.setup().click(screen.getByRole('button', { name: 'Dés' }));
    const total = Number(/= (\d+)/.exec(screen.getByRole('button').textContent!)![1]);
    expect(total).toBeGreaterThanOrEqual(2);
    expect(total).toBeLessThanOrEqual(12);
  });
});
