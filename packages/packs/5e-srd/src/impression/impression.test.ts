/**
 * Impression de la fiche 5e : valeurs (`donneesFiche`), gabarit, plan de la fiche
 * officielle et fiche maison. Les valeurs attendues viennent du prototype (`sheetData()`).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { InstructionImpression, InstructionTexte } from '@compagnon/moteur';
import xmlGuerrier from '../../../../../docs/exemples/aide-dd-guerrier-niveau1.xml?raw';
import { chargerDonnees5e } from '../donnees/chargement.ts';
import type { Donnees5e } from '../donnees/schemas.ts';
import { importerAideDD } from '../import-aidedd/importer-aidedd.ts';
import { systeme5e } from '../index.ts';
import exportPrototype from '../personnage/exemples/export-prototype.json';
import { migrerDepuisPrototype } from '../personnage/migration-prototype.ts';
import { COMPTEURS_5E, PERSO, type Personnage5e } from '../personnage/personnage-5e.ts';
import { donneesFiche, type ValeursFiche5e } from './donnees-fiche.ts';
import { decorFicheMaison, gabaritFicheMaison, planFicheMaison } from './fiche-maison.ts';
import { lireGabarit5e, type GabaritFiche5e } from './gabarit.ts';
import gabaritBrut from './gabarit-fiche-dnd2024-aidedd.json';
// Le gabarit mesuré par le prototype (fiche d'aide-dd avec en-tête et pied de page) : il fixe
// les positions attendues des tests de `planFiche`, indépendamment du calage livré.
import gabaritPrototypeBrut from './exemples/gabarit-prototype-aidedd.json';
import { FICHE_AIDEDD, gabaritsOfficiels } from './impression-5e.ts';
import { nomMaitriseArme, nomOutil, signe } from './libelles.ts';
import { lireComposantes, planFiche } from './plan-fiche.ts';

const maintenant = new Date('2026-12-11T10:00:00.000Z');
let srd: Donnees5e;
let guerrier: Personnage5e;
let aldric: Personnage5e;
let gabarit: GabaritFiche5e;
let gabaritPrototype: GabaritFiche5e;

beforeAll(async () => {
  srd = await chargerDonnees5e();
  const importe = importerAideDD(xmlGuerrier, srd, { id: 'g', maintenant });
  if (!importe.ok) throw new Error(importe.erreur);
  guerrier = importe.valeur.personnage;
  const migre = migrerDepuisPrototype(exportPrototype[0], maintenant);
  if (!migre.ok) throw new Error(migre.erreur);
  aldric = migre.valeur.personnage as Personnage5e;
  gabarit = gabaritsOfficiels()[FICHE_AIDEDD]!;
  const lu = lireGabarit5e(gabaritPrototypeBrut);
  if (!lu.ok) throw new Error(lu.erreur);
  gabaritPrototype = lu.valeur;
});

const variante = (
  base: Personnage5e,
  choix: Partial<Personnage5e['choix']>,
  reste: Partial<Personnage5e> = {},
): Personnage5e => ({ ...base, ...reste, choix: { ...base.choix, ...choix } });

const textes = (plan: readonly InstructionImpression[]) =>
  plan.filter((i): i is InstructionTexte => i.type === 'texte');
const texteA = (plan: readonly InstructionImpression[], contenu: string) =>
  textes(plan).find((t) => t.texte === contenu);

describe('donneesFiche : le guerrier importé d’aide-dd', () => {
  let v: ValeursFiche5e;
  beforeAll(() => {
    v = donneesFiche(guerrier, srd);
  });

  it('identité', () => {
    expect(v).toMatchObject({
      name: 'Personnage importé',
      bg: 'Acolyte',
      cls: 'Guerrier',
      species: 'Humain',
      sub: '',
      level: '1',
      xp: '',
    });
  });

  it('combat : CA 14, PV max 11, 1d10, +2, 9 m, perception passive 10', () => {
    expect(v).toMatchObject({
      ac: '14',
      shield: false,
      hpMax: '11',
      hpTemp: '',
      hdMax: '1d10',
      hdSpent: '',
      prof: '+2',
      init: '+2',
      speed: '9 m',
      size: 'Moyenne',
      passive: '10',
      insp: false,
    });
  });

  it('caractéristiques et sauvegardes, avec le vrai signe moins', () => {
    expect(v.abil.str).toEqual({ score: '15', mod: '+2' });
    expect(v.abil.int).toEqual({ score: '9', mod: '−1' });
    expect(v.saves.str).toEqual({ p: true, v: '+4' });
    expect(v.saves.con).toEqual({ p: true, v: '+3' });
    expect(v.saves.int).toEqual({ p: false, v: '−1' });
    expect(v.skills.rel).toEqual({ p: true, v: '+1' });
  });

  it('attaques des armes équipées, types de dégâts en français', () => {
    expect(v.attacks).toEqual([
      ['Cimeterre', '+4', '1d6+2 tranchant', ''],
      ['Épée courte', '+4', '1d6+2 perforant', ''],
      ['Arc long', '+6', '1d8+2 perforant', ''],
    ]);
  });

  it('aptitudes avec leurs ressources, dons et traits d’espèce', () => {
    expect(v.features.split('\n')).toContain('Second souffle (niv. 1) (2 utilisations)');
    expect(v.feats.split('\n')).toEqual([
      'Archerie',
      'Initié à la magie (origine)',
      'Bagarreur de tavernes',
    ]);
    expect(v.spTraits).toContain('Ingénieux');
  });

  it('maîtrises, sorts d’Initié à la magie, équipement et pièces', () => {
    expect(v.armor).toEqual({ lgt: true, med: true, hvy: true, shl: true });
    expect(v.weapons).toBe('Armes courantes, Armes de guerre');
    expect(v.tools).toBe('matériel de calligraphe');
    // Un historique à outil au choix imprime l'outil retenu dans l'assistant.
    const soldat = (outilHistorique: string) =>
      donneesFiche(
        {
          ...guerrier,
          choix: { ...guerrier.choix, historique: 'phbbgSoldier0000', outilHistorique },
        },
        srd,
      ).tools;
    expect(soldat('Dés')).toBe('Dés');
    expect(soldat('')).toBe('un jeu au choix');
    expect(v.spAbility).toBe('');
    expect(v.slots).toEqual([]);
    expect(v.spells.map((s) => s[1])).toEqual(['Assistance', 'Bénédiction']);
    expect(v.spells[1]).toEqual([
      '1',
      'Bénédiction',
      '1 A',
      '9 m',
      'C · V,S,M',
      'Initié à la magie',
    ]);
    expect(v.equip.split(', ')).toHaveLength(12);
    expect(v.equip).toContain('Flèches ×20');
    expect(v.coins).toEqual({ pc: '0', pa: '0', pe: '0', po: '19', pp: '0' });
  });
});

describe('donneesFiche : Sire Aldric, paladin niveau 6', () => {
  let v: ValeursFiche5e;
  beforeAll(() => {
    v = donneesFiche(aldric, srd);
  });

  it('identité, XP et combat', () => {
    expect(v).toMatchObject({
      name: 'Sire Aldric',
      cls: 'Paladin',
      sub: 'Serment de dévotion',
      level: '6',
      ac: '19',
      shield: true,
      hpMax: '52',
      hdMax: '6d10',
      init: '+3',
      align: 'Loyal bon',
    });
    expect(v.xp.replace(/\s/g, ' ')).toBe('15 200');
  });

  it('incantation : Charisme, DD 13, +5, emplacements 4 et 2', () => {
    expect(v).toMatchObject({ spAbility: 'Charisme', spMod: '+2', spDc: '13', spAtk: '+5' });
    expect(v.slots).toEqual([4, 2, 0, 0, 0, 0, 0, 0, 0]);
  });

  it('sorts : toujours préparés et lancements gratuits notés', () => {
    expect(v.spells.find((s) => s[1] === 'Châtiment divin')?.[5]).toBe(
      'toujours préparé, gratuit 1/RL',
    );
    expect(v.spells.find((s) => s[1] === 'Bénédiction')?.[5]).toBe('');
    const niveaux = v.spells.map((s) => Number(s[0]));
    expect(niveaux).toEqual([...niveaux].sort((a, b) => a - b));
  });

  it('ressources : Imposition des mains en réserve, Conduit divin en utilisations', () => {
    expect(v.features).toContain('Imposition des mains (niv. 1) (réserve 30)');
    expect(v.features).toContain('Conduit divin (niv. 3) (2 utilisations)');
    expect(v.feats).toContain('Vigilant (Polyvalent)');
  });
});

describe('donneesFiche : autres cas', () => {
  it('compteurs : PV temporaires, dés de vie dépensés, inspiration ; jamais les PV actuels', () => {
    const v = donneesFiche(
      variante(
        aldric,
        {},
        {
          compteurs: {
            ...aldric.compteurs,
            [COMPTEURS_5E.pv]: 37,
            [COMPTEURS_5E.pvTemporaires]: 5,
            [COMPTEURS_5E.desDeVieDepenses]: 2,
            [COMPTEURS_5E.inspiration]: 1,
          },
        },
      ),
      srd,
    );
    expect(v).toMatchObject({ hpTemp: '5', hdSpent: '2', insp: true });
    expect(JSON.stringify(v)).not.toContain('37');
  });

  it('contenu perso : sous-classe et historique saisis', () => {
    const v = donneesFiche(
      variante(aldric, {
        sousClasse: PERSO,
        sousClassePerso: { nom: 'Serment perso', aptitudes: [], sorts: [] },
        historique: PERSO,
        historiquePerso: {
          nom: 'Historique perso',
          caracteristiques: ['str', 'con', 'cha'],
          competences: ['ath', 'ins'],
          don: '',
          outil: 'outils de forgeron',
        },
      }),
      srd,
    );
    expect(v.sub).toBe('Serment perso');
    expect(v.bg).toBe('Historique perso');
    expect(v.tools).toBe('outils de forgeron');
    const sansNom = donneesFiche(
      variante(aldric, {
        sousClasse: PERSO,
        sousClassePerso: { nom: '', aptitudes: [], sorts: [] },
        historique: PERSO,
        historiquePerso: { ...aldric.choix.historiquePerso, nom: '' },
      }),
      srd,
    );
    expect(sansNom.sub).toBe('Sous-classe perso');
    expect(sansNom.bg).toBe('Historique perso');
  });

  it('sorts mineurs offensifs ajoutés aux attaques, avec leurs dés au niveau 5', () => {
    const v = donneesFiche(
      variante(aldric, {
        classe: 'wizard',
        sousClasse: null,
        niveau: 5,
        sortsMineurs: ['phbsplFireBolt00', 'phbsplAcidSplash'],
        sortsPrepares: [],
      }),
      srd,
    );
    const feu = v.attacks.find((a) => a[0] === 'Trait de feu');
    expect(feu).toEqual(['Trait de feu', v.spAtk, '2d10 feu', 'sort mineur']);
    const acide = v.attacks.find((a) => a[2].endsWith('acide'));
    expect(acide?.[1]).toBe(`DD ${v.spDc}`);
    expect(acide?.[3]).toBe('sauvegarde de Dextérité');
  });

  it('dégâts en plus dans les notes : Frappes radieuses au niveau 11', () => {
    const v = donneesFiche(variante(aldric, { niveau: 11 }), srd);
    expect(v.attacks[0]).toEqual(['Épée longue', '+8', '1d8+4 tranchant', '+1d8 radiant']);
    expect(donneesFiche(aldric, srd).attacks[0]?.[3]).toBe('');
  });

  it('magie de pacte : des emplacements à un seul niveau', () => {
    const v = donneesFiche(variante(aldric, { classe: 'warlock', sousClasse: null }), srd);
    expect(v.slots).toEqual([0, 0, 2, 0, 0, 0, 0, 0, 0]);
  });

  it('personnage tout neuf : des valeurs vides, sans erreur', () => {
    const v = donneesFiche(
      variante(
        aldric,
        { classe: null, espece: null, historique: null, sousClasse: null },
        {
          inventaire: [{ nom: 'Corde', qte: 1 }],
        },
      ),
      srd,
    );
    expect(v).toMatchObject({ cls: '', species: '', bg: '', sub: '', spAbility: '' });
    expect(v.equip).toBe('Corde');
    expect(v.weapons).toBe('');
  });
});

describe('libellés', () => {
  it('outils et armes au choix', () => {
    expect(nomOutil('choice:tool:game:*')).toBe('un jeu au choix');
    expect(nomOutil('choice:3:tool:music:*')).toBe('un instrument au choix');
    expect(nomOutil('choice:1:tool:art:*')).toBe('un outil d’artisan au choix');
    expect(nomOutil('choice:1:tool:vehicle:*')).toBe('un outil au choix');
    expect(nomOutil('thief')).toBe('outils de voleur');
    expect(nomOutil('inconnu')).toBe('inconnu');
    expect(nomMaitriseArme('mar:rapier')).toBe('rapière');
    expect(nomMaitriseArme('autre')).toBe('autre');
    expect(signe(0)).toBe('+0');
    expect(signe(-2)).toBe('−2');
  });
});

describe('gabarit de la fiche officielle', () => {
  it('est valide et garde ses mesures', () => {
    // Calé sur la fiche d'Hugo imprimée sans en-tête ni pied de page : plus de masques pour eux.
    expect(gabarit.txt.name).toEqual([0, 36.4, 33, 14, 'l', 145]);
    expect(gabarit.blank).toHaveLength(19);
    expect(gabarit.slots.p).toBe(1);
    expect(gabarit.coins.p).toBe(1);
  });

  it('refuse un gabarit abîmé, en disant où', () => {
    const lu = lireGabarit5e({ ...gabaritBrut, txt: { name: [0, 'x'] } });
    expect(lu.ok).toBe(false);
    if (!lu.ok) expect(lu.erreur).toMatch(/^Gabarit d’impression invalide :\ntxt\.name/);
  });

  it('la fiche maison suit le même format', () => {
    expect(lireGabarit5e(gabaritFicheMaison).ok).toBe(true);
  });
});

describe('planFiche sur la fiche officielle (positions du prototype)', () => {
  let plan: InstructionImpression[];
  beforeAll(() => {
    plan = planFiche(donneesFiche(aldric, srd), gabaritPrototype);
  });

  it('masque d’abord les « ... » et l’en-tête du navigateur', () => {
    const masques = plan.filter((i) => i.type === 'masque');
    expect(masques).toHaveLength(gabaritPrototype.blank.length);
    expect(plan.slice(0, masques.length).every((i) => i.type === 'masque')).toBe(true);
  });

  it('écrit chaque valeur d’une ligne à sa place', () => {
    expect(texteA(plan, 'Sire Aldric')).toMatchObject({
      page: 0,
      x: 52,
      y: 46,
      taille: 13,
      alignement: 'gauche',
      largeurMax: 135,
      gras: true,
    });
    expect(texteA(plan, '19')).toMatchObject({ page: 0, x: 330, y: 76, alignement: 'centre' });
    expect(texteA(plan, 'Charisme')).toMatchObject({ page: 1, x: 45, y: 52 });
    expect(texteA(plan, 'Loyal bon')).toMatchObject({ page: 1, x: 397, y: 293 });
  });

  it('caractéristiques : modificateur en grand, score en dessous', () => {
    const force = textes(plan).filter((t) => t.page === 0 && t.x === 62.5 && t.y === 232.5);
    expect(force).toEqual([expect.objectContaining({ texte: '+4', taille: 14, gras: true })]);
    expect(textes(plan).find((t) => t.x === 92.5 && t.y === 229.5)?.texte).toBe('18');
  });

  it('coche les maîtrises, le bouclier et les armures', () => {
    const croix = plan.filter((i) => i.type === 'croix');
    expect(croix).toContainEqual({ type: 'croix', page: 0, x: 138.5, y: 504.5 }); // Cha
    expect(croix).toContainEqual({ type: 'croix', page: 0, x: 330, y: 91.5 }); // bouclier
    expect(croix).toContainEqual({ type: 'croix', page: 0, x: 141, y: 607.5 }); // lourdes
    expect(croix).not.toContainEqual({ type: 'croix', page: 0, x: 42.5, y: 260 }); // For
    expect(croix).not.toContainEqual({ type: 'croix', page: 0, x: 76, y: 557.5 }); // inspiration
  });

  it('attaques, emplacements, sorts et pièces', () => {
    expect(texteA(plan, 'Épée longue')).toMatchObject({ page: 0, x: 232, y: 211 });
    expect(texteA(plan, '1d8+4 tranchant')).toMatchObject({ page: 0, x: 372, y: 211 });
    expect(textes(plan).filter((t) => t.page === 1 && t.y === 102.5 && t.x === 192)).toEqual([
      expect.objectContaining({ texte: '4' }),
    ]);
    expect(texteA(plan, 'Bénédiction')).toMatchObject({ page: 1, x: 62, y: 208 });
    expect(texteA(plan, '23')).toMatchObject({ page: 1, x: 507, y: 670 });
  });

  it('les textes longs coulent dans leurs zones', () => {
    const notes = plan.find((i) => i.type === 'zone' && i.page === 2);
    expect(notes).toMatchObject({
      colonnes: [{ x: 400, y: 62, largeur: 155 }],
      basY: 605,
      tailleMin: 5,
    });
    const aptitudes = plan.find((i) => i.type === 'zone' && i.taille === 7);
    expect(aptitudes).toMatchObject({ page: 0, colonnes: [{ x: 231 }, { x: 398 }] });
  });

  it('les sorts au-delà des lignes du tableau sont laissés de côté', () => {
    const v = donneesFiche(aldric, srd);
    const trop = { ...v, spells: Array.from({ length: 100 }, () => v.spells[0]!) };
    const lignes = gabaritPrototype.spells.reduce((n, t) => n + t.lines.length - 1, 0);
    const p = planFiche(trop, gabaritPrototype);
    expect(textes(p).filter((t) => t.texte === 'Bénédiction')).toHaveLength(lignes);
  });
});

describe('fiche maison', () => {
  it('3 pages A4, tout à l’intérieur de la page', () => {
    const plan = planFicheMaison(donneesFiche(aldric, srd));
    expect(plan.pages).toBe(3);
    for (const i of plan.instructions) {
      expect(i.page).toBeGreaterThanOrEqual(0);
      expect(i.page).toBeLessThan(3);
      const points =
        i.type === 'trait'
          ? [
              [i.x1, i.y1],
              [i.x2, i.y2],
            ]
          : i.type === 'zone'
            ? i.colonnes.map((c) => [c.x + c.largeur, i.basY])
            : i.type === 'cadre' || i.type === 'masque'
              ? [[i.x + i.largeur, i.y + i.hauteur]]
              : [[i.x, i.y]];
      for (const [x, y] of points) {
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(plan.format.largeur);
        expect(y).toBeGreaterThan(0);
        expect(y).toBeLessThan(plan.format.hauteur);
      }
    }
  });

  it('dessine ses intitulés en noir et écrit les valeurs en bleu stylo', () => {
    const decor = textes(decorFicheMaison());
    expect(decor.every((t) => t.encre === 'impression' || t.encre === 'discret')).toBe(true);
    expect(decor.map((t) => t.texte)).toEqual(
      expect.arrayContaining([
        'FORCE',
        'Perception',
        'PV ACTUELS',
        'SORTS MINEURS ET SORTS PRÉPARÉS',
      ]),
    );
    const plan = planFicheMaison(donneesFiche(aldric, srd));
    expect(texteA(plan.instructions, 'Sire Aldric')?.encre).toBeUndefined();
  });

  it('sépare identité et combat, sorts, équipement et histoire', () => {
    const plan = planFicheMaison(donneesFiche(aldric, srd)).instructions;
    expect(texteA(plan, 'Sire Aldric')?.page).toBe(0);
    expect(texteA(plan, 'Châtiment divin')?.page).toBe(1);
    expect(texteA(plan, '23')?.page).toBe(2);
    const zone = plan.find((i) => i.type === 'zone' && i.texte.startsWith('Séance 9'));
    expect(zone?.page).toBe(2);
  });

  it('porte la mention d’attribution du SRD 5.2.1', () => {
    const zones = decorFicheMaison().filter((i) => i.type === 'zone');
    expect(zones.some((z) => z.type === 'zone' && z.texte.includes('SRD 5.2.1'))).toBe(true);
  });
});

describe('cases C, R, M du tableau des sorts', () => {
  it('lit concentration, rituel et matériel', () => {
    expect(lireComposantes('C · V,S,M')).toEqual([true, false, true]);
    expect(lireComposantes('R · V,S')).toEqual([false, true, false]);
    expect(lireComposantes('C · R · V,M')).toEqual([true, true, true]);
    expect(lireComposantes('V')).toEqual([false, false, false]);
    expect(lireComposantes('')).toEqual([false, false, false]);
  });

  it('dessine les losanges sur chaque ligne et coche au lieu d’écrire', () => {
    const v = donneesFiche(aldric, srd);
    const plan = planFiche(v, gabarit);
    const lignes = gabarit.spells.reduce((n, t) => n + t.lines.length - 1, 0);
    // 3 losanges de 4 traits par ligne du tableau.
    expect(plan.filter((i) => i.type === 'trait')).toHaveLength(lignes * 3 * 4);
    // Les composantes ne sont plus écrites en toutes lettres.
    expect(texteA(plan, 'C · V,S,M')).toBeUndefined();
    const cochees = v.spells.flatMap((s) => lireComposantes(s[4])).filter(Boolean).length;
    const croixSorts = plan.filter((i) => i.type === 'croix' && i.page > 0);
    expect(cochees).toBeGreaterThan(0);
    expect(croixSorts).toHaveLength(cochees);
  });
});

describe('impression du système 5e', () => {
  const impression = systeme5e.impression!;

  it('déclare la fiche officielle d’aide-dd, 3 pages', () => {
    expect(impression.fichesOfficielles).toEqual([
      expect.objectContaining({
        id: FICHE_AIDEDD,
        pages: 3,
        // Empreinte de la fiche vierge d'Hugo (imprimée sans en-tête ni pied de page).
        empreintes: ['bb00579b2c6b171c0757e0b554095b78a859561271464f257c50fbaeb5428a3a'],
      }),
    ]);
  });

  it('remplit la fiche officielle et la fiche maison', async () => {
    const officielle = await impression.planFicheOfficielle(aldric, FICHE_AIDEDD, {
      packsPerso: [],
    });
    expect(officielle.ok && officielle.valeur.pages).toBe(3);
    const maison = await impression.planFicheMaison(aldric, { packsPerso: [] });
    expect(maison.ok && maison.valeur.pages).toBe(3);
  });

  it('refuse une fiche inconnue ou un personnage invalide', async () => {
    const inconnue = await impression.planFicheOfficielle(aldric, 'autre', { packsPerso: [] });
    expect(inconnue).toEqual({ ok: false, erreur: 'Fiche officielle inconnue : autre.' });
    const invalide = await impression.planFicheMaison(
      { ...aldric, choix: { classe: 3 } },
      { packsPerso: [] },
    );
    expect(invalide.ok).toBe(false);
  });
});
