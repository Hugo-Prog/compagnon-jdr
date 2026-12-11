import { analyserFormule, references } from '@compagnon/moteur';
import { beforeAll, describe, expect, it } from 'vitest';
import { chargerDonnees5e, lireDonneesBrutes, validerDonnees5e } from './chargement.ts';
import { echellesConnues, valeurAuNiveau } from './echelles.ts';
import type { Donnees5e } from './schemas.ts';

let donnees: Donnees5e;

beforeAll(async () => {
  const resultat = validerDonnees5e(await lireDonneesBrutes());
  if (!resultat.ok) throw new Error(resultat.erreur);
  donnees = resultat.valeur;
});

describe('données du SRD 5.2.1 : schémas', () => {
  it('respectent les schémas zod', () => {
    expect(donnees.classes).toHaveLength(12);
    expect(donnees.especes).toHaveLength(9);
    expect(donnees.historiques).toHaveLength(4);
    expect(Object.keys(donnees.dons)).toHaveLength(17);
    expect(Object.keys(donnees.sorts)).toHaveLength(339);
  });

  it('refusent une donnée mal formée, avec un message lisible', async () => {
    const brutes = await lireDonneesBrutes();
    const abimees = { ...brutes, classes: [{ id: 'paladin', hd: 7 }] };
    const resultat = validerDonnees5e(abimees);
    expect(resultat.ok).toBe(false);
    if (!resultat.ok) expect(resultat.erreur).toContain('classes.0');
  });

  it('se chargent une seule fois', async () => {
    const premier = chargerDonnees5e();
    expect(chargerDonnees5e()).toBe(premier);
    expect((await premier).classes).toHaveLength(12);
  });
});

describe('données du SRD 5.2.1 : références', () => {
  /** Liste les identifiants cités qui ne mènent à rien. */
  const introuvables = (ids: Iterable<string>, ...familles: Record<string, unknown>[]) =>
    [...ids].filter((id) => !familles.some((famille) => id in famille));

  it('chaque aptitude citée par une classe ou une sous-classe existe', () => {
    const ids = donnees.classes.flatMap((c) => [
      ...c.features.map((f) => f.id),
      ...c.subclasses.flatMap((s) => s.features.map((f) => f.id)),
    ]);
    expect(introuvables(ids, donnees.aptitudes)).toEqual([]);
  });

  it('chaque trait et chaque choix d’espèce existent', () => {
    const traits = donnees.especes.flatMap((e) => [...e.traits, ...e.choices.map((c) => c.from)]);
    const options = donnees.especes.flatMap((e) =>
      e.choices.flatMap((c) => (c.type === 'item' ? c.pool : [])),
    );
    expect(introuvables(traits, donnees.aptitudes)).toEqual([]);
    expect(introuvables(options, donnees.aptitudes, donnees.dons)).toEqual([]);
  });

  it('chaque option, sort accordé, don et objet de départ existe', () => {
    const aptitudes = Object.values(donnees.aptitudes);
    const options = aptitudes.flatMap((a) => (a.choices ?? []).flatMap((c) => c.pool));
    const sorts = aptitudes.flatMap((a) => (a.grants ?? []).flatMap((g) => g.spells));
    const dons = donnees.historiques.map((h) => h.feat);
    const objets = [...donnees.classes, ...donnees.historiques].flatMap((x) =>
      x.equip.flatMap((option) => option.items.flatMap((o) => ('id' in o ? [o.id] : []))),
    );
    expect(introuvables(options, donnees.aptitudes, donnees.dons)).toEqual([]);
    expect(introuvables(sorts, donnees.sorts)).toEqual([]);
    expect(introuvables(dons, donnees.dons)).toEqual([]);
    expect(introuvables(objets, donnees.objets)).toEqual([]);
  });
});

describe('données du SRD 5.2.1 : formules', () => {
  /** Toutes les formules des données : ressources, recharges et valeurs d'effets. */
  const formules = () => {
    const sources = [
      ...Object.values(donnees.aptitudes),
      ...Object.values(donnees.dons),
      ...Object.values(donnees.sorts),
    ];
    const liste: string[] = [];
    for (const source of sources) {
      if ('uses' in source && source.uses) {
        liste.push(source.uses.max);
        for (const recharge of source.uses.rec) {
          if (recharge.f) liste.push(recharge.f);
          if (recharge.p.startsWith('@')) liste.push(recharge.p);
        }
      }
      for (const effet of source.eff ?? []) {
        for (const [, , valeur] of effet.ch) {
          if (typeof valeur === 'string' && valeur.includes('@')) liste.push(valeur);
        }
      }
    }
    return [...new Set(liste)];
  };

  it('toutes passent l’analyseur du moteur', () => {
    const refusees = formules().filter((f) => !analyserFormule(f).ok);
    expect(refusees).toEqual([]);
  });

  it('chaque référence @scale mène à une échelle des données', () => {
    // Le prototype lisait 0 pour une échelle inconnue : le barbare n'avait aucune rage.
    const connues = new Set(echellesConnues(donnees).map((e) => e.chemin));
    const inconnues = formules()
      .flatMap((f) => {
        const analyse = analyserFormule(f);
        return analyse.ok ? references(analyse.valeur) : [];
      })
      .filter((chemin) => chemin.startsWith('scale.') && !connues.has(chemin));
    expect(inconnues).toEqual([]);
  });

  it('les autres références sont celles que le calcul de la fiche fournira', () => {
    const prevues = [
      /^prof$/,
      /^mod$/,
      /^abilities\.(str|dex|con|int|wis|cha)\.mod$/,
      /^classes\.[a-z]+\.levels$/,
      /^attributes\.movement\.(speed|walk)$/,
      /^attributes\.spell\.mod$/,
      /^scale\./,
    ];
    const imprevues = formules()
      .flatMap((f) => {
        const analyse = analyserFormule(f);
        return analyse.ok ? references(analyse.valeur) : [];
      })
      .filter((chemin) => !prevues.some((motif) => motif.test(chemin)));
    expect([...new Set(imprevues)]).toEqual([]);
  });
});

describe('échelles', () => {
  const echelle = (chemin: string) => {
    const trouvee = echellesConnues(donnees).find((e) => e.chemin === chemin);
    if (!trouvee) throw new Error(`échelle ${chemin} absente`);
    return trouvee;
  };

  it.each([
    ['scale.barbarian.rages', 1, 2],
    ['scale.barbarian.rages', 6, 4],
    ['scale.barbarian.rages', 20, 6],
    ['scale.rogue.sneak-attack', 6, '3d6'],
    ['scale.bard.inspiration', 5, 'd8'],
    ['scale.paladin.channel-divinity', 6, 2],
    ['scale.paladin.max-prepared', 6, 6],
    ['scale.action-surge.uses', 17, 2],
    ['scale.bardic-inspiration.recovery', 5, 'sr'],
    ['scale.ranger.favored-enemy', 9, 4],
    ['scale.monk.unarmored-movement', 6, 15],
  ])('%s au niveau %s = %s', (chemin, niveau, attendu) => {
    expect(valeurAuNiveau(echelle(chemin).echelle, niveau)).toBe(attendu);
  });

  it('n’a pas de valeur avant le premier palier', () => {
    expect(valeurAuNiveau(echelle('scale.action-surge.uses').echelle, 1)).toBeUndefined();
  });

  it('rattache une échelle d’aptitude à la classe qui l’accorde', () => {
    expect(echelle('scale.action-surge.uses').classe).toBe('fighter');
    expect(echelle('scale.lands-aid.roll').classe).toBe('druid');
  });
});

describe('conformité au PDF du SRD 5.2.1', () => {
  it.each([
    ['barbarian', 12, 2],
    ['bard', 8, 3],
    ['cleric', 8, 2],
    ['druid', 8, 2],
    ['fighter', 10, 2],
    ['monk', 8, 2],
    ['paladin', 10, 2],
    ['ranger', 10, 3],
    ['rogue', 8, 4],
    ['sorcerer', 6, 2],
    ['warlock', 8, 2],
    ['wizard', 6, 2],
  ])('%s : dé de vie d%s, %s compétences au choix', (id, de, competences) => {
    const classe = donnees.classes.find((c) => c.id === id);
    expect(classe?.hd).toBe(de);
    expect(classe?.skills.n).toBe(competences);
  });

  it('le roublard peut choisir Investigation', () => {
    const roublard = donnees.classes.find((c) => c.id === 'rogue');
    expect(roublard?.skills.pool).toContain('inv');
  });

  it('ne livre pas Arcane Vigor, absent du SRD 5.2.1', () => {
    expect(Object.values(donnees.sorts).map((s) => s.en)).not.toContain('Arcane Vigor');
  });

  it('Liberté de mouvement est aussi un sort de barde', () => {
    expect(donnees.sorts['phbsplFreedomofM']?.cls).toContain('bard');
  });
});

describe('le paladin (classe d’Hugo)', () => {
  const paladin = () => {
    const trouve = donnees.classes.find((c) => c.id === 'paladin');
    if (!trouve) throw new Error('paladin absent');
    return trouve;
  };

  it('a les caractéristiques de classe du SRD', () => {
    const p = paladin();
    expect(p.name).toBe('Paladin');
    expect(p.hd).toBe(10);
    expect(p.saves).toEqual(['wis', 'cha']);
    expect(p.caster).toEqual({ prog: 'half', ab: 'cha' });
    expect(p.subLvl).toBe(3);
    expect(p.asi).toEqual([4, 8, 12, 16, 19]);
  });

  it('a l’Imposition des mains à 5 PV par niveau', () => {
    const imposition = donnees.aptitudes['phbpdnLayOnHands'];
    expect(imposition?.uses?.max).toBe('5 * @classes.paladin.levels');
  });

  it('a ses aptitudes jusqu’au niveau 6', () => {
    const jusqua6 = paladin().features.filter((f) => f.lvl <= 6);
    const noms = jusqua6.map((f) => donnees.aptitudes[f.id]?.en);
    expect(noms).toEqual([
      'Lay on Hands',
      'Spellcasting',
      'Weapon Mastery',
      'Fighting Style',
      "Paladin's Smite",
      'Channel Divinity',
      'Extra Attack',
      'Faithful Steed',
      'Aura of Protection',
    ]);
  });
});
