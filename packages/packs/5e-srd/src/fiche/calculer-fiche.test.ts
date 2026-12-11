import { beforeAll, describe, expect, it } from 'vitest';
import xmlGuerrier from '../../../../../docs/exemples/aide-dd-guerrier-niveau1.xml?raw';
import { chargerDonnees5e } from '../donnees/chargement.ts';
import type { Donnees5e } from '../donnees/schemas.ts';
import { importerAideDD } from '../import-aidedd/importer-aidedd.ts';
import modelePackPerso from '../pack-perso/modele-pack-perso.json';
import { fusionnerPacksPerso, idPerso, lirePackPerso5e } from '../pack-perso/pack-perso-5e.ts';
import exportPrototype from '../personnage/exemples/export-prototype.json';
import { migrerDepuisPrototype } from '../personnage/migration-prototype.ts';
import { nouveauPersonnage5e, PERSO, type Personnage5e } from '../personnage/personnage-5e.ts';
import { calculerFiche, enMetres } from './calculer-fiche.ts';

const maintenant = new Date('2026-12-11T10:00:00.000Z');
let srd: Donnees5e;
let guerrier: Personnage5e;
let aldric: Personnage5e;

beforeAll(async () => {
  srd = await chargerDonnees5e();
  const importe = importerAideDD(xmlGuerrier, srd, { id: 'g', maintenant });
  if (!importe.ok) throw new Error(importe.erreur);
  guerrier = importe.valeur.personnage;
  const migre = migrerDepuisPrototype(exportPrototype[0], maintenant);
  if (!migre.ok) throw new Error(migre.erreur);
  aldric = migre.valeur.personnage as Personnage5e;
});

/** Un personnage dont on change quelques choix ou l'inventaire. */
const variante = (
  base: Personnage5e,
  choix: Partial<Personnage5e['choix']>,
  reste: Partial<Personnage5e> = {},
): Personnage5e => ({ ...base, ...reste, choix: { ...base.choix, ...choix } });

describe('fiche calculée du guerrier importé (périmètre v0.2)', () => {
  it('CA, PV, initiative, maîtrise, perception passive, vitesse', () => {
    const f = calculerFiche(guerrier, srd);
    expect(f.ca).toBe(14);
    expect(f.pvMax).toBe(11);
    expect(f.initiative).toBe(2);
    expect(f.maitrise).toBe(2);
    expect(f.perceptionPassive).toBe(10);
    expect(enMetres(f.vitesse)).toBe('9 m');
    expect(f.taille).toBe('med');
  });

  it('sauvegardes : For +4 et Con +3 maîtrisées, Dex +2, Int −1, Sag +0, Cha +1', () => {
    const s = calculerFiche(guerrier, srd).sauvegardes;
    expect(s).toEqual({
      str: { bonus: 4, maitrise: true },
      dex: { bonus: 2, maitrise: false },
      con: { bonus: 3, maitrise: true },
      int: { bonus: -1, maitrise: false },
      wis: { bonus: 0, maitrise: false },
      cha: { bonus: 1, maitrise: false },
    });
  });

  it('attaques : Cimeterre +4, Épée courte +4, Arc long +6 avec Archerie', () => {
    expect(calculerFiche(guerrier, srd).attaques).toEqual([
      {
        objetId: 'phbwepScimitar00',
        nom: 'Cimeterre',
        toucher: 4,
        degats: '1d6+2',
        type: 'slashing',
      },
      {
        objetId: 'phbwepShortsword',
        nom: 'Épée courte',
        toucher: 4,
        degats: '1d6+2',
        type: 'piercing',
      },
      {
        objetId: 'phbwepLongbow000',
        nom: 'Arc long',
        toucher: 6,
        degats: '1d8+2',
        type: 'piercing',
      },
    ]);
  });

  it('compétences de l’Acolyte, sorts d’Initié à la magie, ressources', () => {
    const f = calculerFiche(guerrier, srd);
    expect(f.competences.ins).toEqual({ bonus: 2, maitrise: 'historique' });
    expect(f.competences.rel).toEqual({ bonus: 1, maitrise: 'historique' });
    expect(f.competences.ath).toEqual({ bonus: 2, maitrise: null });
    expect(f.sortsToujoursPrepares).toEqual([
      { id: 'phbsplGuidance00', source: 'Initié à la magie' },
      { id: 'phbsplBless00000', source: 'Initié à la magie' },
    ]);
    expect(f.incantation).toBeNull();
    expect(f.ressources.map((r) => [r.nom, r.max, r.recharges])).toEqual(
      expect.arrayContaining([['Second souffle', 2, ['lr', 'sr']]]),
    );
    expect(f.aptitudes.find((a) => a.nom === 'Bagarreur de tavernes')).toMatchObject({
      perso: true,
      source: 'Perso',
    });
  });
});

describe('Sire Aldric, paladin niveau 6 (scénario de docs/prototype.md)', () => {
  it('ouverture de la fiche : CA 19, initiative +3, PV max 52, épée longue +7 et 1d8+4', () => {
    const f = calculerFiche(aldric, srd);
    expect(f.niveau).toBe(6);
    expect(f.ca).toBe(19);
    expect(f.initiative).toBe(3);
    expect(f.pvMax).toBe(52);
    expect(f.attaques.find((a) => a.nom === 'Épée longue')).toMatchObject({
      toucher: 7,
      degats: '1d8+4',
    });
  });

  it('incantation : DD 13, emplacements 4 et 2', () => {
    const { incantation } = calculerFiche(aldric, srd);
    expect(incantation).toMatchObject({
      carac: 'cha',
      dd: 13,
      attaque: 5,
      emplacements: { type: 'standard', parNiveau: [4, 2] },
      niveauMax: 2,
    });
  });

  it('ressources : Imposition des mains 30 (réserve), Conduit divin 2', () => {
    const ressources = calculerFiche(aldric, srd).ressources;
    expect(ressources.find((r) => r.id === 'phbpdnLayOnHands')).toMatchObject({
      max: 30,
      reserve: true,
      cle: 'ressource.phbpdnLayOnHands',
    });
    expect(ressources.find((r) => r.nom === 'Conduit divin')).toMatchObject({ max: 2 });
  });

  it('aura de protection : +2 (Cha 15) sur toutes les sauvegardes', () => {
    const f = calculerFiche(aldric, srd);
    expect(f.aura).toBe(2);
    // Sag 12 (+1), maîtrisée (+3), aura (+2)
    expect(f.sauvegardes.wis).toEqual({ bonus: 6, maitrise: true });
    // For 18 (+4), non maîtrisée, aura (+2)
    expect(f.sauvegardes.str).toEqual({ bonus: 6, maitrise: false });
  });

  it('sorts toujours préparés (classe et Serment de dévotion), non comptés dans la limite', () => {
    const f = calculerFiche(aldric, srd);
    expect(f.sortsToujoursPrepares.map((s) => s.id)).toEqual([
      // Châtiment du paladin (niveau 2) et Destrier fidèle (niveau 5)
      'phbsplDivineSmit',
      'phbsplFindSteed0',
      'phbsplShieldofFa',
      'phbEvilAndGoodPr',
      'phbsplZoneofTrut',
      'phbsplAid0000000',
    ]);
    expect(f.incantation?.sortsPrepares).toBe(6);
  });
});

describe('cas particuliers', () => {
  it('personnage neuf, sans classe : valeurs par défaut', () => {
    const f = calculerFiche(nouveauPersonnage5e('n', maintenant), srd);
    expect(f.classe).toBeUndefined();
    // d8 au niveau 1, Con 8 (−1)
    expect(f.pvMax).toBe(7);
    expect(f.ca).toBe(9);
    expect(f.caracteristiques.str).toEqual({ score: 8, mod: -1 });
    expect(f.attaques).toEqual([]);
    expect(f.incantation).toBeNull();
  });

  it('tableau standard, améliorations jusqu’au niveau atteint, plafond à 20', () => {
    const f = calculerFiche(
      variante(guerrier, {
        methodeCaracs: 'standard',
        tableauStandard: { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 },
        modeBonus: '21',
        bonusHistorique: { str: 2, con: 1 },
        niveau: 4,
        ameliorations: { '4': { str: 2 }, '8': { str: 2 } },
      }),
      srd,
    );
    expect(f.caracteristiques.str.score).toBe(19);
    const plafond = calculerFiche(variante(guerrier, { ameliorations: { '1': { str: 9 } } }), srd);
    expect(plafond.caracteristiques.str.score).toBe(20);
  });

  it('barbare et moine sans armure, bouclier', () => {
    const sansArmure = guerrier.inventaire.map((o) => ({ ...o, equipe: false }));
    const barbare = calculerFiche(
      variante(guerrier, { classe: 'barbarian' }, { inventaire: sansArmure }),
      srd,
    );
    // 10 + Dex 2 + Con 1
    expect(barbare.ca).toBe(13);
    const moine = calculerFiche(
      variante(guerrier, { classe: 'monk' }, { inventaire: sansArmure }),
      srd,
    );
    // 10 + Dex 2 + Sag 0
    expect(moine.ca).toBe(12);
    const avecBouclier = calculerFiche(
      variante(
        guerrier,
        {},
        {
          inventaire: [
            ...guerrier.inventaire,
            { elementId: 'phbarmShield0000', nom: 'Bouclier', qte: 1, equipe: true },
          ],
        },
      ),
      srd,
    );
    expect(avecBouclier.ca).toBe(16);
    expect(avecBouclier.bouclier).toBe(true);
  });

  it('nain : +1 PV par niveau ; elfe sylvestre : 35 pieds ; épuisement', () => {
    expect(calculerFiche(variante(guerrier, { espece: 'phbspDwarf000000' }), srd).pvMax).toBe(12);
    const elfe = calculerFiche(
      variante(guerrier, {
        espece: 'phbspElf00000000',
        choixEspece: { phbsptElvenLinea: ['phbsptWoodElfLin'], phbsptKeenSenses: ['prc'] },
      }),
      srd,
    );
    expect(elfe.vitesse).toBe(35);
    expect(elfe.competences.prc).toEqual({ bonus: 2, maitrise: 'espece' });
    const fatigue = calculerFiche(
      variante(guerrier, {}, { compteurs: { ...guerrier.compteurs, epuisement: 2 } }),
      srd,
    );
    expect(fatigue.vitesse).toBe(20);
  });

  it('sous-classe et historique perso saisis', () => {
    const f = calculerFiche(
      variante(aldric, {
        sousClasse: PERSO,
        sousClassePerso: {
          nom: 'Serment de mon livre',
          aptitudes: [
            { niveau: 3, nom: 'Aptitude A', texte: 'Texte saisi.' },
            { niveau: 7, nom: 'Aptitude B', texte: 'Plus tard.' },
          ],
          sorts: ['phbsplBless00000', 'inconnu'],
        },
        historique: PERSO,
        historiquePerso: {
          nom: 'Historique de mon livre',
          caracteristiques: ['str', 'con', 'wis'],
          competences: ['ath', 'sur'],
          don: 'phbftAlert000000',
          outil: 'Outils de forgeron',
        },
      }),
      srd,
    );
    expect(f.aptitudes.filter((a) => a.perso).map((a) => a.nom)).toEqual(['Aptitude A']);
    expect(f.sortsToujoursPrepares).toContainEqual({
      id: 'phbsplBless00000',
      source: 'Serment de mon livre',
    });
    expect(f.sortsToujoursPrepares.some((s) => s.id === 'inconnu')).toBe(false);
    expect(f.competences.sur.maitrise).toBe('historique');
  });

  it('sous-classe d’un pack perso : badge et sorts du serment', () => {
    const pack = lirePackPerso5e(modelePackPerso, srd);
    if (!pack.ok) throw new Error(pack.erreur);
    const donnees = fusionnerPacksPerso(srd, [pack.valeur]);
    const f = calculerFiche(
      variante(aldric, { sousClasse: idPerso('exemple-invente', 'serment-de-la-lanterne') }),
      donnees,
    );
    expect(f.aptitudes.find((a) => a.nom === 'Lueur du veilleur')).toMatchObject({
      perso: true,
      source: 'Serment de la Lanterne',
    });
    // max(1, Cha +2)
    expect(f.ressources.find((r) => r.nom === 'Lueur du veilleur')?.max).toBe(2);
    expect(f.sortsToujoursPrepares.map((s) => s.id)).toEqual(
      expect.arrayContaining(['phbsplShieldofFa', 'phbsplMagicWeapo']),
    );
  });

  it('occultiste : magie de pacte ; magicien : sorts mineurs', () => {
    const occultiste = calculerFiche(
      variante(aldric, { classe: 'warlock', sousClasse: null }),
      srd,
    );
    expect(occultiste.incantation?.emplacements).toEqual({
      type: 'pacte',
      nombre: 2,
      niveauSort: 3,
    });
    const magicien = calculerFiche(variante(aldric, { classe: 'wizard', sousClasse: null }), srd);
    expect(magicien.incantation?.sortsMineurs).toBeGreaterThan(0);
  });

  it('ajustement manuel des PV max', () => {
    const f = calculerFiche(
      variante(aldric, {}, { compteurs: { ...aldric.compteurs, ajustementPvMax: -2 } }),
      srd,
    );
    expect(f.pvMax).toBe(50);
  });
});
