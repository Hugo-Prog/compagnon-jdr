import { describe, expect, it } from 'vitest';
import exportPrototype from './exemples/export-prototype.json';
import { lireExportPrototype, migrerDepuisPrototype } from './migration-prototype.ts';
import { nouveauPersonnage5e, PERSO, validerPersonnage5e } from './personnage-5e.ts';

const maintenant = new Date('2026-12-10T22:00:00.000Z');
const [aldricProto, guerrierProto] = exportPrototype;

const migrer = (brut: unknown) => {
  const resultat = migrerDepuisPrototype(brut, maintenant);
  if (!resultat.ok) throw new Error(resultat.erreur);
  return resultat.valeur;
};

describe('personnage 5e, schéma 2', () => {
  it('un personnage neuf est valide', () => {
    const neuf = nouveauPersonnage5e('p1', maintenant, 'Brenna');
    expect(validerPersonnage5e(neuf).ok).toBe(true);
    expect(neuf.packId).toBe('5e-srd');
    expect(neuf.majLe).toBe('2026-12-10T22:00:00.000Z');
  });

  it('refuse un choix mal formé', () => {
    const neuf = nouveauPersonnage5e('p1', maintenant);
    const abime = { ...neuf, choix: { ...neuf.choix, niveau: 25 } };
    const resultat = validerPersonnage5e(abime);
    expect(resultat.ok).toBe(false);
    if (!resultat.ok) expect(resultat.erreur).toContain('choix.niveau');
  });

  it('refuse un personnage d’un autre pack', () => {
    const neuf = nouveauPersonnage5e('p1', maintenant);
    expect(validerPersonnage5e({ ...neuf, packId: 'fate' }).ok).toBe(false);
  });

  it('refuse l’enveloppe invalide avant de regarder les choix', () => {
    const resultat = validerPersonnage5e({ nom: 'Brenna' });
    expect(resultat.ok).toBe(false);
    if (!resultat.ok) expect(resultat.erreur).toContain('Personnage invalide');
  });
});

describe('migration du prototype (schéma 1) vers le schéma 2', () => {
  it('Sire Aldric : identité, choix et compteurs', () => {
    const { personnage, remarques } = migrer(aldricProto);
    expect(remarques).toEqual([]);
    expect(personnage).toMatchObject({
      schemaVersion: 2,
      id: aldricProto?.id,
      packId: '5e-srd',
      nom: 'Sire Aldric',
      notes: 'Séance 9 : la tour de guet abandonnée. Le baron Merrow nous doit 200 po.',
      majLe: '2026-12-10T22:00:00.000Z',
      effetsActifs: [],
      etats: [],
    });
    expect(personnage.choix).toMatchObject({
      classe: 'paladin',
      niveau: 6,
      sousClasse: 'phbpdnOathOfDevo',
      historique: 'phbbgSoldier0000',
      espece: 'phbspHuman000000',
      taille: 'med',
      methodeCaracs: 'standard',
      tableauStandard: { str: 15, cha: 14, con: 13, wis: 12, dex: 10, int: 8 },
      modeBonus: '21',
      bonusHistorique: { str: 2, con: 1 },
      ameliorations: { '4': { str: 1, cha: 1 } },
      competences: ['per', 'ins'],
      choixAptitudes: { 'phbpdnFightingSt@2': ['phbfstDefense000'] },
      choixEspece: { phbsptSkillful00: ['prc'], phbsptVersatile0: ['phbftAlert000000'] },
      equipementClasse: 0,
      equipementHistorique: 0,
      pvParNiveau: [6, 6, 6, 6, 6],
      alignement: 'Loyal bon',
    });
    expect(personnage.choix.sortsPrepares).toHaveLength(6);
    expect(personnage.compteurs).toEqual({
      xp: 15200,
      pv: 41,
      pvTemporaires: 0,
      ajustementPvMax: 0,
      desDeVieDepenses: 0,
      'mort.succes': 0,
      'mort.echecs': 0,
      epuisement: 0,
      inspiration: 0,
      'emplacements.1': 1,
      'ressource.phbpdnLayOnHands': 8,
      'pieces.po': 23,
    });
    expect(personnage.inventaire[0]).toEqual({
      elementId: 'phbarmChainMail0',
      nom: 'Cotte de mailles',
      qte: 1,
      equipe: true,
    });
    expect(personnage.inventaire).toContainEqual({ nom: 'Symbole sacré', qte: 1 });
  });

  it('le guerrier importé d’aide-dd : contenu perso et sorts d’Initié', () => {
    const { personnage } = migrer(guerrierProto);
    expect(personnage.choix).toMatchObject({
      classe: 'fighter',
      niveau: 1,
      historique: 'phbbgAcolyte0000',
      methodeCaracs: 'manual',
      base: { str: 15, dex: 14, con: 13, int: 8, wis: 10, cha: 12 },
      modeBonus: '111',
      choixEspece: { phbsptVersatile0: [PERSO] },
      choixAptitudes: { 'phbftrFightingSt@1': ['phbfstArchery000'] },
      sortsAuChoix: { phbftMagicInitia: ['phbsplGuidance00', 'phbsplBless00000'] },
      equipementClasse: 'import',
      aptitudesPerso: [
        {
          niveau: 0,
          nom: 'Bagarreur de tavernes',
          texte: expect.stringContaining('aide-dd') as unknown as string,
        },
      ],
    });
    expect(personnage.compteurs['pv']).toBe(11);
    expect(personnage.compteurs['pieces.po']).toBe(19);
    expect(personnage.inventaire).toHaveLength(12);
  });

  it('range une sous-classe et un historique perso sous « perso »', () => {
    const { personnage } = migrer({
      ...aldricProto,
      sub: 'custom',
      customSub: {
        name: 'Serment de mon livre',
        feats: [{ lvl: 3, name: 'Aptitude A', text: 'Texte saisi par le joueur.' }],
        spells: ['phbsplBless00000'],
      },
      bg: 'custom',
      customBg: {
        name: 'Historique de mon livre',
        abilities: ['str', 'con', 'wis', 'bidule'],
        skills: ['ath', ''],
        feat: 'phbftAlert000000',
        tool: 'art:smith',
      },
    });
    expect(personnage.choix.sousClasse).toBe(PERSO);
    expect(personnage.choix.sousClassePerso).toEqual({
      nom: 'Serment de mon livre',
      aptitudes: [{ niveau: 3, nom: 'Aptitude A', texte: 'Texte saisi par le joueur.' }],
      sorts: ['phbsplBless00000'],
    });
    expect(personnage.choix.historique).toBe(PERSO);
    expect(personnage.choix.historiquePerso).toEqual({
      nom: 'Historique de mon livre',
      caracteristiques: ['str', 'con', 'wis'],
      competences: ['ath'],
      don: 'phbftAlert000000',
      outil: 'art:smith',
    });
  });

  it('garde de côté les effets actifs et prévient', () => {
    const effet = { id: 'e1', kind: 'spell', name: 'Bénédiction', left: 60 };
    const { personnage, remarques } = migrer({ ...aldricProto, fx: [effet], fxLib: [] });
    expect(personnage.choix.effetsPrototype).toEqual({ actifs: [effet], modeles: [] });
    expect(remarques[0]).toContain('1 effet(s) actif(s)');
  });

  it('reprend les états, les lancements gratuits et l’or choisi à la place de l’équipement', () => {
    const { personnage, remarques } = migrer({
      ...aldricProto,
      cond: ['poisoned'],
      uses: { 's:phbsplFindSteed0': 1, 'autre:x': 2, 'u:rien': 0 },
      equipClass: 'gold',
      insp: true,
    });
    expect(personnage.etats).toEqual(['poisoned']);
    expect(personnage.compteurs['lancementGratuit.phbsplFindSteed0']).toBe(1);
    expect(personnage.compteurs['utilisations.autre:x']).toBe(2);
    expect(personnage.compteurs['ressource.rien']).toBeUndefined();
    expect(personnage.compteurs['inspiration']).toBe(1);
    expect(personnage.choix.equipementClasse).toBe('or');
    expect(remarques).toEqual(['Ressource « autre:x » reprise telle quelle.']);
  });

  it('tolère un personnage incomplet en prenant les valeurs vides', () => {
    const { personnage } = migrer({ id: 'x1', name: 'Esquisse', level: 30, base: { str: 40 } });
    expect(personnage.choix.niveau).toBe(20);
    expect(personnage.choix.classe).toBeNull();
    expect(personnage.choix.base.str).toBe(30);
    expect(personnage.choix.base.dex).toBe(10);
    expect(personnage.inventaire).toEqual([]);
  });

  it('refuse ce qui n’est pas un personnage du prototype', () => {
    expect(migrerDepuisPrototype({ id: 'x1' }, maintenant).ok).toBe(false);
    expect(migrerDepuisPrototype('texte', maintenant).ok).toBe(false);
    expect(migrerDepuisPrototype(null, maintenant).ok).toBe(false);
  });
});

describe('lecture d’un export du prototype', () => {
  it('migre tous les personnages de l’export', () => {
    const resultat = lireExportPrototype(JSON.stringify(exportPrototype), maintenant);
    if (!resultat.ok) throw new Error(resultat.erreur);
    expect(resultat.valeur.migres.map((m) => m.personnage.nom)).toEqual([
      'Sire Aldric',
      'Personnage importé',
    ]);
    expect(resultat.valeur.refuses).toEqual([]);
  });

  it('accepte un seul personnage et signale les entrées refusées', () => {
    const seul = lireExportPrototype(JSON.stringify(aldricProto), maintenant);
    expect(seul.ok && seul.valeur.migres).toHaveLength(1);
    const melange = lireExportPrototype(JSON.stringify([aldricProto, 42]), maintenant);
    if (!melange.ok) throw new Error(melange.erreur);
    expect(melange.valeur.refuses).toEqual([
      { position: 2, raison: expect.stringContaining('prototype') as unknown as string },
    ]);
  });

  it('refuse un fichier qui n’est pas un export, sans rien importer', () => {
    const pasJson = lireExportPrototype('<xml/>', maintenant);
    expect(pasJson.ok).toBe(false);
    if (!pasJson.ok) expect(pasJson.erreur).toContain('JSON');
    const vide = lireExportPrototype('[]', maintenant);
    expect(vide.ok).toBe(false);
    if (!vide.ok) expect(vide.erreur).toContain('rien n’a été importé');
  });
});
