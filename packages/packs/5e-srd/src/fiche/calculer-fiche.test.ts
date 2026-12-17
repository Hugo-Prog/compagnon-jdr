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
import { calculerFiche, cleChoixApport, enMetres } from './calculer-fiche.ts';
import xmlPaladin from './exemples/aide-dd-paladin-niveau6.xml?raw';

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
        degatsEnPlus: [],
      },
      {
        objetId: 'phbwepShortsword',
        nom: 'Épée courte',
        toucher: 4,
        degats: '1d6+2',
        type: 'piercing',
        degatsEnPlus: [],
      },
      {
        objetId: 'phbwepLongbow000',
        nom: 'Arc long',
        toucher: 6,
        degats: '1d8+2',
        type: 'piercing',
        degatsEnPlus: [],
      },
    ]);
  });

  it('compétences de l’Acolyte, sorts d’Initié à la magie, ressources', () => {
    const f = calculerFiche(guerrier, srd);
    expect(f.competences.ins).toEqual({ bonus: 2, maitrise: 'historique', expertise: false });
    expect(f.competences.rel).toEqual({ bonus: 1, maitrise: 'historique', expertise: false });
    expect(f.competences.ath).toEqual({ bonus: 2, maitrise: null, expertise: false });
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
    expect(elfe.competences.prc).toEqual({ bonus: 2, maitrise: 'espece', expertise: false });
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

/**
 * Le paladin d'Hugo (niveau 6, Serment de vengeance et historique Artisan, hors SRD), imité par
 * un XML fabriqué au format d'aide-dd : ses valeurs sont inventées et les valeurs attendues
 * calculées à la main d'après le SRD 5.2.1. À remplacer par le vrai export d'Hugo.
 */
describe('le paladin d’Hugo importé d’aide-dd (fichier fabriqué)', () => {
  let paladin: Personnage5e;
  beforeAll(() => {
    const importe = importerAideDD(xmlPaladin, srd, { id: 'p', maintenant });
    if (!importe.ok) throw new Error(importe.erreur);
    paladin = importe.valeur.personnage;
  });

  it('garde le serment et l’historique en contenu perso', () => {
    expect(paladin.choix.sousClasse).toBe(PERSO);
    expect(paladin.choix.historique).toBe(PERSO);
  });

  it('For 18, CA 19, 48 PV, initiative +3 (Vigilant), maîtrise +3, 9 m', () => {
    const f = calculerFiche(paladin, srd);
    expect(f.caracteristiques.str.score).toBe(18);
    expect([f.ca, f.pvMax, f.initiative, f.maitrise]).toEqual([19, 48, 3, 3]);
    expect(enMetres(f.vitesse)).toBe('9 m');
  });

  it('sauvegardes avec l’aura, compétences de classe et d’historique', () => {
    const f = calculerFiche(paladin, srd);
    expect(Object.values(f.sauvegardes).map((s) => s.bonus)).toEqual([6, 2, 3, 1, 6, 7]);
    const maitrisees = Object.entries(f.competences)
      .filter(([, c]) => c.maitrise)
      .map(([code, c]) => [code, c.bonus, c.maitrise]);
    expect(maitrisees).toEqual([
      ['ath', 7, 'classe'],
      ['ins', 4, 'classe'],
      ['inv', 2, 'historique'],
      ['per', 5, 'historique'],
    ]);
    expect(f.perceptionPassive).toBe(11);
  });

  it('épée longue et javeline à +7, incantation et ressources du paladin 6', () => {
    const f = calculerFiche(paladin, srd);
    expect(f.attaques.map((a) => [a.nom, a.toucher, a.degats])).toEqual([
      ['Épée longue', 7, '1d8+4'],
      ['Javeline', 7, '1d6+4'],
    ]);
    expect(f.incantation).toMatchObject({ dd: 13, attaque: 5, niveauMax: 2, sortsPrepares: 6 });
    expect(f.incantation?.emplacements).toEqual({ type: 'standard', parNiveau: [4, 2] });
    expect(f.ressources.map((r) => [r.nom, r.max])).toEqual([
      ['Imposition des mains', 30],
      ['Conduit divin', 2],
      ['Châtiment divin (gratuit)', 1],
      ['Appel de destrier (gratuit)', 1],
    ]);
  });

  it('garde les sorts du serment saisis qui sont lançables avec ses emplacements', () => {
    // Saisie inventée : ce ne sont pas les vrais sorts du serment.
    const f = calculerFiche(
      variante(paladin, {
        sousClassePerso: {
          nom: 'Serment de vengeance',
          aptitudes: [],
          sorts: ['phbsplBane000000', 'phbsplHoldPerson', 'phbsplFireball00'],
        },
      }),
      srd,
    );
    expect(
      f.sortsToujoursPrepares.filter((s) => s.source === 'Serment de vengeance').map((s) => s.id),
    ).toEqual(['phbsplBane000000', 'phbsplHoldPerson']);
  });

  it('gagne les Frappes radieuses au niveau 11 : 1d8 radiant en plus au corps à corps', () => {
    const f = calculerFiche(variante(paladin, { niveau: 11 }), srd);
    expect(f.attaques.map((a) => a.degatsEnPlus)).toEqual([['1d8 radiant'], ['1d8 radiant']]);
  });
});

describe('compléments : échelles, armes nommées, aptitudes passives', () => {
  const vierge = (
    choix: Partial<Personnage5e['choix']>,
    inventaire: Personnage5e['inventaire'] = [],
  ) => {
    const p = nouveauPersonnage5e('t', maintenant, 'Test');
    return { ...p, choix: { ...p.choix, methodeCaracs: 'manual' as const, ...choix }, inventaire };
  };

  it('Inspiration bardique : repos long, puis repos court dès le niveau 5', () => {
    const barde = (niveau: number) =>
      calculerFiche(
        vierge({
          classe: 'bard',
          niveau,
          base: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 16 },
        }),
        srd,
      ).ressources.find((r) => r.nom === 'Inspiration bardique');
    expect(barde(4)).toMatchObject({ max: 3, recharges: ['lr'] });
    expect(barde(5)?.recharges).toEqual(['sr']);
  });

  it('le roublard maîtrise la rapière, pas l’épée longue', () => {
    const f = calculerFiche(
      vierge({ classe: 'rogue' }, [
        { elementId: 'phbwepRapier0000', nom: 'Rapière', qte: 1, equipe: true },
        { elementId: 'phbwepLongsword0', nom: 'Épée longue', qte: 1, equipe: true },
      ]),
      srd,
    );
    expect(f.attaques.map((a) => a.toucher)).toEqual([2, 0]);
  });

  it('Déplacement sans armure du moine, et Déplacement rapide du barbare sauf en armure lourde', () => {
    expect(calculerFiche(vierge({ classe: 'monk', niveau: 2 }), srd).vitesse).toBe(40);
    const cuir = [{ elementId: 'phbarmLeatherArm', nom: 'Armure de cuir', qte: 1, equipe: true }];
    expect(calculerFiche(vierge({ classe: 'monk', niveau: 2 }, cuir), srd).vitesse).toBe(30);
    expect(calculerFiche(vierge({ classe: 'barbarian', niveau: 5 }), srd).vitesse).toBe(40);
    const plates = [{ elementId: 'phbarmPlateArmor', nom: 'Harnois', qte: 1, equipe: true }];
    expect(calculerFiche(vierge({ classe: 'barbarian', niveau: 5 }, plates), srd).vitesse).toBe(30);
  });

  it('Ordre divin, thaumaturge : Sagesse en plus aux Arcanes et à la Religion', () => {
    const f = calculerFiche(
      vierge({
        classe: 'cleric',
        base: { str: 10, dex: 10, con: 10, int: 10, wis: 16, cha: 10 },
        choixAptitudes: { 'phbclcDivineOrde@1': ['phbDivineOrderTh'] },
      }),
      srd,
    );
    expect([f.competences.arc.bonus, f.competences.rel.bonus]).toEqual([3, 3]);
  });
});

describe('apports d’un pack perso (format 2)', () => {
  const P = (id: string) => idPerso('exemple-invente', id);

  /** Les données du SRD avec le modèle, éventuellement modifié, ou sans aucun apport. */
  function donnees(changer?: (pack: typeof modelePackPerso) => void, sansApports = false) {
    const copie = JSON.parse(JSON.stringify(modelePackPerso)) as typeof modelePackPerso;
    changer?.(copie);
    if (sansApports) {
      for (const a of Object.values(copie.aptitudes)) delete (a as { apports?: unknown }).apports;
      for (const d of Object.values(copie.dons)) delete (d as { apports?: unknown }).apports;
    }
    const pack = lirePackPerso5e(copie, srd);
    if (!pack.ok) throw new Error(pack.erreur);
    return fusionnerPacksPerso(srd, [pack.valeur]);
  }

  /** Sire Aldric en lumignon niveau 7, serment et historique du modèle, sans armure. */
  const lumignon = (choix: Partial<Personnage5e['choix']> = {}, inventaire = aldric.inventaire) =>
    variante(
      aldric,
      {
        niveau: 7,
        sousClasse: P('serment-de-la-lanterne'),
        espece: P('lumignon'),
        taille: 'sm',
        choixEspece: {
          [P('lumignon--choix-1')]: [P('lignee-du-crepuscule')],
          [P('lumignon--choix-2')]: ['prc'],
        },
        historique: P('gardien-de-phare'),
        choixAptitudes: { [`${P('lueur-du-veilleur')}@3`]: [P('eclat-protecteur')] },
        ...choix,
      },
      { inventaire: inventaire.map((o) => ({ ...o, equipe: false })) },
    );

  it('vitesse, initiative, vision, résistance, maîtrise et sorts accordés', () => {
    const sans = calculerFiche(lumignon(), donnees(undefined, true));
    const avec = calculerFiche(lumignon(), donnees());
    // Pas assuré : +3 m sans armure lourde ; Veilleur attentif : +2 à l'initiative.
    expect(avec.vitesse - sans.vitesse).toBe(10);
    expect(avec.initiative - sans.initiative).toBe(2);
    expect(avec.visionDansLeNoir).toBe(60);
    expect(avec.resistances).toEqual(['radiant']);
    expect(sans.resistances).toEqual([]);
    // Lignée du crépuscule : maîtrise de Discrétion. Perception vient d'abord de l'historique.
    expect(avec.competences.ste).toMatchObject({ maitrise: 'aptitude', expertise: false });
    expect(sans.competences.ste.maitrise).toBeNull();
    expect(avec.competences.prc.maitrise).toBe('historique');
    // Lueur intérieure accorde Lumière dès la création.
    expect(avec.sortsToujoursPrepares).toContainEqual({
      id: 'phbsplLight00000',
      source: 'Lueur intérieure',
    });
  });

  it('respecte les conditions d’équipement : bouclier, armure lourde', () => {
    const d = donnees();
    const bouclier = { elementId: 'phbarmShield0000', nom: 'Bouclier', qte: 1, equipe: true };
    const plates = { elementId: 'phbarmPlateArmor', nom: 'Harnois', qte: 1, equipe: true };
    const nu = calculerFiche(lumignon(), d);
    const avecBouclier = calculerFiche({ ...lumignon(), inventaire: [bouclier] }, d);
    // Éclat protecteur : +1 à la CA avec un bouclier, en plus des 2 du bouclier.
    expect(avecBouclier.ca - nu.ca).toBe(3);
    const lourd = calculerFiche({ ...lumignon(), inventaire: [plates] }, d);
    expect(lourd.vitesse).toBe(nu.vitesse - 10);
  });

  it('caractéristique et maîtrises au choix, expertise, bonus chiffrés', () => {
    const d = donnees((p) => {
      p.aptitudes['lueur-interieure'].apports = [
        { type: 'caracteristique', parmi: ['sag', 'cha'], valeur: 1 },
        { type: 'caracteristique', parmi: ['con'], valeur: 2, max: 22 },
        { type: 'maitrise', genre: 'expertise', parmi: ['athletisme', 'histoire'], nombre: 1 },
        { type: 'maitrise', genre: 'sauvegarde', valeurs: ['dex'] },
        { type: 'maitrise', genre: 'outil', valeurs: ['Outils de veille'] },
        { type: 'maitrise', genre: 'armure', valeurs: ['lourdes'] },
        { type: 'bonus', cible: 'sauvegarde:sag', valeur: 1 },
        { type: 'bonus', cible: 'competence:histoire', valeur: '@prof' },
        { type: 'bonus', cible: 'pv-par-niveau', valeur: 1 },
        { type: 'bonus', cible: 'attaque:corps-a-corps', valeur: 1 },
        { type: 'bonus', cible: 'degats:corps-a-corps', valeur: 2 },
        { type: 'vision-dans-le-noir', portee: 36 },
      ] as never;
    });
    const sans = calculerFiche(lumignon(), donnees(undefined, true));
    const choix = {
      [cleChoixApport(P('lueur-interieure'), 0)]: ['wis'],
      [cleChoixApport(P('lueur-interieure'), 2)]: ['his', 'ath'],
    };
    const f = calculerFiche(
      lumignon({ choixAptitudes: { ...lumignon().choix.choixAptitudes, ...choix } }),
      d,
    );
    expect(f.caracteristiques.wis.score - sans.caracteristiques.wis.score).toBe(1);
    expect(f.caracteristiques.cha.score).toBe(sans.caracteristiques.cha.score);
    expect(f.caracteristiques.con.score - sans.caracteristiques.con.score).toBe(2);
    // Expertise : une seule option retenue (nombre 1), la maîtrise doublée.
    expect(f.competences.his).toMatchObject({ maitrise: 'aptitude', expertise: true });
    expect(f.competences.ath.expertise).toBe(false);
    expect(f.competences.his.bonus).toBe(f.caracteristiques.int.mod + 2 * f.maitrise + f.maitrise);
    expect(f.sauvegardes.dex.maitrise).toBe(true);
    expect(f.sauvegardes.wis.bonus - sans.sauvegardes.wis.bonus).toBe(
      1 + (f.caracteristiques.wis.mod - sans.caracteristiques.wis.mod),
    );
    expect(f.maitrisesPerso).toEqual({ outils: ['Outils de veille'], armes: [], armures: ['hvy'] });
    expect(f.pvMax - sans.pvMax).toBe(
      7 + 7 * (f.caracteristiques.con.mod - sans.caracteristiques.con.mod),
    );
    expect(f.visionDansLeNoir).toBe(120);
  });

  it('dégâts en dés et bonus d’attaque sur les armes équipées', () => {
    const d = donnees((p) => {
      p.aptitudes['lueur-interieure'].apports = [
        { type: 'bonus', cible: 'attaque:corps-a-corps', valeur: 1 },
        { type: 'bonus', cible: 'degats:corps-a-corps', valeur: 2 },
      ] as never;
    });
    const epee = aldric.inventaire.find(
      (o) => o.elementId && srd.objets[o.elementId]?.k === 'weapon',
    )!;
    const choix = { choixAptitudes: { [`${P('lueur-du-veilleur')}@3`]: [P('eclat-vengeur')] } };
    const base = calculerFiche(
      { ...lumignon(choix), inventaire: [{ ...epee, equipe: true }] },
      srd,
    );
    const f = calculerFiche({ ...lumignon(choix), inventaire: [{ ...epee, equipe: true }] }, d);
    const [attaque] = f.attaques;
    expect(attaque!.toucher - base.attaques[0]!.toucher).toBe(1);
    expect(attaque!.degatsEnPlus).toContain('1d4');
    expect(attaque!.degats).not.toBe(base.attaques[0]!.degats);
  });
});
