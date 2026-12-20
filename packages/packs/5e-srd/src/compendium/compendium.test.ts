import { beforeAll, describe, expect, it } from 'vitest';
import { chargerDonnees5e } from '../donnees/chargement.ts';
import type { Donnees5e, Sort } from '../donnees/schemas.ts';
import { systeme5e } from '../index.ts';
import modele from '../pack-perso/modele-pack-perso.json';
import { compendium5e, duree, incantation, portee } from './compendium-5e.ts';

let srd: Donnees5e;
beforeAll(async () => {
  srd = await chargerDonnees5e();
});

describe('compendium de la 5e', () => {
  it('décrit un sort : résumé, caractéristiques, texte et filtres', () => {
    const c = compendium5e(srd);
    const bouclier = c.entrees.find((e) => e.id === 'phbsplShieldofFa')!;
    expect(bouclier).toMatchObject({
      famille: 'sorts',
      nom: 'Bouclier de la foi',
      autresNoms: ['Shield of Faith'],
      resume: 'Niveau 1 · Abjuration · concentration',
      details: [
        { terme: 'Incantation', definition: '1 action bonus' },
        { terme: 'Portée', definition: '18 m' },
        { terme: 'Composantes', definition: 'V, S, M (un parchemin de prière)' },
        { terme: 'Durée', definition: 'Concentration, jusqu’à 10 minutes' },
        { terme: 'Classes', definition: 'Clerc, Paladin' },
      ],
      filtres: {
        niveau: '1',
        ecole: 'abj',
        classes: ['cleric', 'paladin'],
        rituel: 'non',
        concentration: 'oui',
      },
    });
    expect(bouclier.html).toContain('+2 à la CA');
    expect(bouclier.perso).toBeUndefined();
  });

  it('couvre toutes les familles, triées par nom, avec leurs filtres', () => {
    const c = compendium5e(srd);
    const parFamille: Record<string, typeof c.entrees> = {};
    for (const e of c.entrees) parFamille[e.famille] = [...(parFamille[e.famille] ?? []), e];
    expect(Object.keys(parFamille).sort()).toEqual([
      'aptitudes',
      'dons',
      'especes',
      'historiques',
      'objets',
      'sorts',
    ]);
    expect(parFamille.sorts).toHaveLength(Object.keys(srd.sorts).length);
    expect(parFamille.especes).toHaveLength(srd.especes.length);
    const noms = c.entrees.map((e) => e.nom);
    expect(noms).toEqual([...noms].sort((a, b) => a.localeCompare(b, 'fr')));
    expect(c.filtres.map((f) => `${f.famille}.${f.cle}`)).toEqual([
      'sorts.niveau',
      'sorts.classes',
      'sorts.ecole',
      'sorts.rituel',
      'sorts.concentration',
      'dons.categorie',
      'objets.type',
    ]);
    const historique = parFamille.historiques![0]!;
    expect(historique.details.map((d) => d.terme)).toEqual([
      'Caractéristiques',
      'Compétences',
      'Outil',
      'Don d’origine',
    ]);
    const arme = parFamille.objets!.find((o) => o.id === 'phbwepLongsword0')!;
    expect(arme.details).toEqual([{ terme: 'Dégâts', definition: '1d8 tranchant' }]);
    // Un texte resté en anglais porte le badge « VO ».
    expect(c.entrees.some((e) => e.vo)).toBe(true);
  });

  it('ajoute le contenu des packs perso, avec son badge, sans les aptitudes internes', async () => {
    const c = await systeme5e.compendium!.charger([modele]);
    const lumignon = c.entrees.find((e) => e.nom === 'Lumignon')!;
    expect(lumignon).toMatchObject({ famille: 'especes', perso: true, pack: 'Exemple inventé' });
    expect(lumignon.details).toContainEqual({ terme: 'Vision dans le noir', definition: '18 m' });
    expect(c.entrees.some((e) => e.id.includes('--'))).toBe(false);
    expect(c.entrees.find((e) => e.nom === 'Rayon du veilleur')?.vo).toBeUndefined();
  });

  it('écrit incantation, portée et durée en clair dans tous les cas', () => {
    const sort = (champs: Partial<Sort>): Sort => ({ ...srd.sorts.phbsplShieldofFa!, ...champs });
    expect(incantation(sort({ time: ['reaction', null, 'quand vous êtes touché'] }))).toBe(
      '1 réaction, quand vous êtes touché',
    );
    expect(incantation(sort({ time: ['minute', 10, ''] }))).toBe('10 minutes');
    expect(incantation(sort({ time: ['hour', 1, ''] }))).toBe('1 heure');
    expect(incantation(sort({ time: ['special', null, '1 action'] }))).toBe('1 action');
    expect(portee(sort({ range: ['self', null, 'cône de 4,5 m'] }))).toBe(
      'Personnelle (cône de 4,5 m)',
    );
    expect(portee(sort({ range: ['self', null, ''] }))).toBe('Personnelle');
    expect(portee(sort({ range: ['touch', null, ''] }))).toBe('Contact');
    expect(portee(sort({ range: ['mi', '1', ''] }))).toBe('1,5 km');
    expect(portee(sort({ range: ['any', null, ''] }))).toBe('Illimitée');
    expect(portee(sort({ range: ['special', null, '18 m'] }))).toBe('18 m');
    expect(portee(sort({ range: ['spec', null, ''] }))).toBe('Spéciale');
    expect(duree(sort({ dur: ['inst', ''], conc: false }))).toBe('Instantanée');
    expect(duree(sort({ dur: ['round', '1'], conc: false }))).toBe('1 round');
    expect(duree(sort({ dur: ['hour', '8'], conc: false }))).toBe('8 heures');
    expect(duree(sort({ dur: ['day', '1'], conc: false }))).toBe('1 jour');
    expect(duree(sort({ dur: ['disp', ''], conc: false }))).toBe('Jusqu’à dissipation');
    expect(duree(sort({ dur: ['dstr', ''], conc: false }))).toBe(
      'Jusqu’à dissipation ou déclenchement',
    );
    expect(duree(sort({ dur: ['special', '1 minute'], conc: false }))).toBe('1 minute');
  });
});
