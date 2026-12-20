import { describe, expect, it } from 'vitest';
import aptitudes from '../../donnees/aptitudes.json';
import dons from '../../donnees/dons.json';
import sorts from '../../donnees/sorts.json';
import type { Donnees5e } from '../donnees/schemas.ts';
import { definitionCle } from './cles-5e.ts';
import { changementSrd, variantesSrd } from './traduire-srd.ts';

const d = { aptitudes, dons, sorts } as unknown as Pick<Donnees5e, 'sorts' | 'aptitudes' | 'dons'>;
const tous = () =>
  (['sort', 'aptitude', 'don'] as const).flatMap((famille) =>
    Object.keys(famille === 'sort' ? d.sorts : famille === 'don' ? d.dons : d.aptitudes).flatMap(
      (id) => variantesSrd(d, famille, id),
    ),
  );

describe('traduction des effets du SRD', () => {
  it('traduit chaque mode', () => {
    expect(changementSrd(['ac', 'add', 2])).toEqual({ cle: 'ac', mode: 'ajout', valeur: 2 });
    expect(changementSrd(['speed', 'subtract', 10])).toEqual({
      cle: 'speed',
      mode: 'retrait',
      valeur: 10,
    });
    expect(changementSrd(['speedMult', 'multiply', 0])).toEqual({
      cle: 'speedMult',
      mode: 'multiplie',
      valeur: 0,
    });
    expect(changementSrd(['acMin', 'upgrade', 17])).toEqual({
      cle: 'acMin',
      mode: 'auMoins',
      valeur: 17,
    });
    expect(changementSrd(['crit', 'downgrade', 19])).toEqual({
      cle: 'crit',
      mode: 'auPlus',
      valeur: 19,
    });
    expect(changementSrd(['move.fly', 'override', 10])).toEqual({
      cle: 'move.fly',
      mode: 'remplace',
      valeur: 10,
    });
  });
  it('les clés de mode donnent une source d’avantage ou de désavantage, jamais un bonus', () => {
    expect(changementSrd(['mode.atk', 'dnd5e.advantage', 1]).mode).toBe('avantage');
    expect(changementSrd(['mode.save.dex', 'add', 1])).toEqual({
      cle: 'mode.save.dex',
      mode: 'avantage',
      valeur: 1,
    });
    expect(changementSrd(['vs', 'add', -1])).toEqual({ cle: 'vs', mode: 'desavantage', valeur: 1 });
    expect(changementSrd(['mode.check.str', 'add', '-1']).mode).toBe('desavantage');
  });
  it('tous les effets des données se traduisent, et chaque clé est connue du pack', () => {
    const variantes = tous();
    expect(variantes.length).toBeGreaterThan(300);
    const inconnues = new Set(
      variantes
        .flatMap((v) => v.changements.map((c) => c.cle))
        .filter((cle) => !definitionCle(cle)),
    );
    expect([...inconnues]).toEqual([]);
  });
  it('Bouclier de la foi : CA +2, 10 minutes, lié au lancement', () => {
    const id = Object.entries(d.sorts).find(
      ([, s]) => (s as { en?: string }).en === 'Shield of Faith',
    )![0];
    const [v] = variantesSrd(d, 'sort', id);
    expect(v).toMatchObject({
      dureeSecondes: 600,
      passif: false,
      changements: [{ cle: 'ac', mode: 'ajout', valeur: 2 }],
    });
  });
  it('ne garde que les états de la 5e', () => {
    const etats = new Set(tous().flatMap((v) => v.etats));
    expect(etats.has('poisoned' as never)).toBe(true);
    expect(etats.has('cursed' as never)).toBe(false);
  });
});
