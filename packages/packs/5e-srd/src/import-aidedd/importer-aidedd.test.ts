import { beforeAll, describe, expect, it } from 'vitest';
import xmlGuerrier from '../../../../../docs/exemples/aide-dd-guerrier-niveau1.xml?raw';
import { chargerDonnees5e } from '../donnees/chargement.ts';
import type { Donnees5e } from '../donnees/schemas.ts';
import exportPrototype from '../personnage/exemples/export-prototype.json';
import { migrerDepuisPrototype } from '../personnage/migration-prototype.ts';
import { PERSO, validerPersonnage5e } from '../personnage/personnage-5e.ts';
import modelePackPerso from '../pack-perso/modele-pack-perso.json';
import { fusionnerPacksPerso, idPerso, lirePackPerso5e } from '../pack-perso/pack-perso-5e.ts';
import { importerAideDD, type ImportAideDD } from './importer-aidedd.ts';
import { decoderEntites, lireXmlAideDD, PAS_UN_EXPORT_AIDEDD } from './xml-aidedd.ts';

const contexte = { id: 'p1', maintenant: new Date('2026-12-11T09:00:00.000Z') };
let srd: Donnees5e;
beforeAll(async () => {
  srd = await chargerDonnees5e();
});

/** Le XML du guerrier, avec certains champs remplacés. */
function avec(champs: Record<string, string>, xml = xmlGuerrier): string {
  return Object.entries(champs).reduce((texte, [nom, valeur]) => {
    const element = new RegExp(`<${nom}>[\\s\\S]*?</${nom}>`);
    return element.test(texte)
      ? texte.replace(element, `<${nom}>${valeur}</${nom}>`)
      : texte.replace('</creator>', `<${nom}>${valeur}</${nom}>\n</creator>`);
  }, xml);
}

function importer(xml: string, donnees = srd): ImportAideDD {
  const resultat = importerAideDD(xml, donnees, contexte);
  if (!resultat.ok) throw new Error(resultat.erreur);
  return resultat.valeur;
}

function erreur(xml: string): string {
  const resultat = importerAideDD(xml, srd, contexte);
  if (resultat.ok) throw new Error('l’import aurait dû échouer');
  return resultat.erreur;
}

describe('le guerrier niveau 1 de docs/exemples', () => {
  it('donne exactement le personnage que le prototype en avait tiré', () => {
    const migre = migrerDepuisPrototype(exportPrototype[1], contexte.maintenant);
    if (!migre.ok) throw new Error(migre.erreur);
    const attendu = migre.valeur.personnage;
    const { personnage } = importer(xmlGuerrier);

    expect(personnage.nom).toBe('Personnage importé');
    // Seule différence : l'apostrophe typographique du texte du don perso.
    expect(personnage.choix).toEqual({
      ...attendu.choix,
      aptitudesPerso: attendu.choix.aptitudesPerso.map((a) => ({
        ...a,
        texte: a.texte.replace("'", '’'),
      })),
    });
    // La migration garde les compteurs à zéro ; l'import ne les écrit pas (absent vaut 0).
    expect(personnage.compteurs).toEqual(
      Object.fromEntries(
        Object.entries(attendu.compteurs).filter(([cle, v]) => v !== 0 || cle === 'xp'),
      ),
    );
    expect(personnage.inventaire).toEqual(attendu.inventaire);
    expect(validerPersonnage5e(personnage).ok).toBe(true);
  });

  it('valeurs du périmètre v0.2', () => {
    const { personnage } = importer(xmlGuerrier);
    expect(personnage.choix).toMatchObject({
      classe: 'fighter',
      niveau: 1,
      espece: 'phbspHuman000000',
      historique: 'phbbgAcolyte0000',
      base: { str: 15, dex: 14, con: 13, int: 8, wis: 10, cha: 12 },
      modeBonus: '111',
      choixAptitudes: { 'phbftrFightingSt@1': ['phbfstArchery000'] },
      sortsAuChoix: { phbftMagicInitia: ['phbsplGuidance00', 'phbsplBless00000'] },
      choixEspece: { phbsptVersatile0: [PERSO] },
      competences: [],
    });
    expect(personnage.inventaire).toHaveLength(12);
    expect(personnage.inventaire.filter((o) => o.equipe).map((o) => o.nom)).toEqual([
      'Armure de cuir clouté',
      'Cimeterre',
      'Épée courte',
      'Arc long',
    ]);
    expect(personnage.compteurs['pieces.po']).toBe(19);
    expect(personnage.compteurs['pv']).toBe(11);
  });

  it('rapport : 6 éléments repris, 1 contenu perso, rien à vérifier', () => {
    const { rapport } = importer(xmlGuerrier);
    expect(rapport.repris).toEqual([
      'Guerrier niveau 1',
      'Espèce : Humain',
      'Historique : Acolyte',
      'Caractéristiques : For 15, Dex 14, Con 13, Int 8+1, Sag 10+1, Cha 12+1',
      'Option de classe : Archerie',
      'Sorts d’Initié à la magie : Assistance, Bénédiction',
    ]);
    expect(rapport.perso).toEqual([
      'Don « Bagarreur de tavernes » : recopie son effet depuis ton manuel',
    ]);
    expect(rapport.aVerifier).toEqual([]);
  });
});

describe('variantes', () => {
  it('nom, XP, niveau, PV par niveau, apparence et histoire', () => {
    const { personnage } = importer(
      avec({
        name: 'Brenna &amp; Cie',
        XP: '2700',
        level1: '4',
        hp: '0,10,7,,3,,,',
        appearance: 'Cheveux roux',
        backstory: 'Née au port',
      }),
    );
    expect(personnage.nom).toBe('Brenna & Cie');
    expect(personnage.compteurs['xp']).toBe(2700);
    expect(personnage.choix.niveau).toBe(4);
    // niveau 2 : 7 ; niveau 3 : vide, donc la moyenne du d10 (6) ; niveau 4 : 3
    expect(personnage.choix.pvParNiveau).toEqual([7, 6, 3]);
    // 10 + 7 + 6 + 3, plus Con +1 à chaque niveau
    expect(personnage.compteurs['pv']).toBe(30);
    expect(personnage.choix).toMatchObject({ apparence: 'Cheveux roux', histoire: 'Née au port' });
  });

  it('signale le multiclassage et les améliorations de caractéristique', () => {
    const { rapport } = importer(avec({ level1: '4', level2: '1' }));
    expect(rapport.aVerifier).toEqual([
      expect.stringContaining('multiclassage'),
      expect.stringContaining('Améliorations de caractéristique'),
    ]);
  });

  it('trouve la classe par class1 quand className est vide', () => {
    const { personnage } = importer(avec({ className: '', class1: '7' }));
    expect(personnage.choix.classe).toBe('paladin');
  });

  it('refuse une classe inconnue', () => {
    expect(erreur(avec({ className: 'Artificier', class1: '13' }))).toContain(
      'Classe inconnue dans le fichier d’aide-dd : « Artificier »',
    );
  });

  it('sous-classe du SRD, sous-classe hors SRD', () => {
    const srdOk = importer(
      avec({ className: 'Paladin', level1: '3', subClassName: 'Serment de dévotion' }),
    );
    expect(srdOk.personnage.choix.sousClasse).toBe('phbpdnOathOfDevo');
    expect(srdOk.rapport.repris).toContain('Sous-classe : Serment de dévotion');

    const hors = importer(
      avec({ className: 'Paladin', level1: '6', subClassName: 'Serment de vengeance' }),
    );
    expect(hors.personnage.choix.sousClasse).toBe(PERSO);
    expect(hors.personnage.choix.sousClassePerso.nom).toBe('Serment de vengeance');
    expect(hors.rapport.perso[0]).toContain('Sous-classe « Serment de vengeance »');
  });

  it('reconnaît la sous-classe et l’historique d’un pack perso', () => {
    const pack = lirePackPerso5e(modelePackPerso, srd);
    if (!pack.ok) throw new Error(pack.erreur);
    const donnees = fusionnerPacksPerso(srd, [pack.valeur]);
    const { personnage, rapport } = importer(
      avec({
        className: 'Paladin',
        level1: '3',
        subClassName: 'Serment de la Lanterne',
        backName: 'Gardien de phare',
        bstr: '',
        bint: '+1',
        bwis: '+1',
        bcon: '+1',
        bcha: '',
        feats: 'Veilleur attentif,,,',
      }),
      donnees,
    );
    const P = (id: string) => idPerso('exemple-invente', id);
    expect(personnage.choix.sousClasse).toBe(P('serment-de-la-lanterne'));
    expect(personnage.choix.historique).toBe(P('gardien-de-phare'));
    expect(personnage.choix.modeBonus).toBe('111');
    expect(rapport.repris).toContain('Sous-classe : Serment de la Lanterne (pack perso)');
    expect(rapport.repris).toContain('Historique : Gardien de phare (pack perso)');
    // le don de l'historique n'est pas compté deux fois
    expect(personnage.choix.aptitudesPerso).toEqual([]);
    expect(rapport.perso).toEqual([]);
  });

  it('historique hors SRD : devient un historique perso', () => {
    const { personnage, rapport } = importer(
      avec({
        backName: 'Artisan',
        feats: 'Doué,Archerie',
        tool: 'Outils de forgeron,,',
        bint: '',
        bstr: '+2',
        bdex: '+1',
        bcha: '',
      }),
    );
    expect(personnage.choix.historique).toBe(PERSO);
    expect(personnage.choix.historiquePerso).toEqual({
      nom: 'Artisan',
      caracteristiques: ['str', 'dex', 'wis'],
      competences: ['ins', 'rel'],
      don: 'phbftSkilled0000',
      outil: 'Outils de forgeron',
    });
    expect(personnage.choix.modeBonus).toBe('21');
    expect(personnage.choix.bonusHistorique).toEqual({ str: 2, dex: 1, wis: 1 });
    expect(rapport.perso[0]).toContain('Historique « Artisan »');
    // « Doué » est le don de cet historique perso : pas une deuxième fois pour l'humain
    expect(personnage.choix.choixEspece).toEqual({});
  });

  it('espèce, lignée et don d’origine de l’humain', () => {
    const elfe = importer(
      avec({ speciesName: 'Elfe', lineage: 'Elfe sylvestre', feats: 'Archerie' }),
    );
    expect(elfe.personnage.choix.espece).toBe('phbspElf00000000');
    expect(elfe.personnage.choix.taille).toBe('med');
    expect(elfe.personnage.choix.choixEspece).toEqual({ phbsptElvenLinea: ['phbsptWoodElfLin'] });

    const humain = importer(avec({ feats: 'Vigilant,Archerie' }));
    expect(humain.personnage.choix.choixEspece).toEqual({ phbsptVersatile0: ['phbftAlert000000'] });
    expect(humain.rapport.repris).toContain('Don d’espèce : Vigilant');

    const inconnue = importer(avec({ speciesName: 'Aasimar' }));
    expect(inconnue.personnage.choix.espece).toBeNull();
    expect(inconnue.rapport.aVerifier[0]).toContain('Espèce « Aasimar » absente du SRD');
  });

  it('nain : +1 PV par niveau', () => {
    const { personnage } = importer(avec({ speciesName: 'Nain' }));
    expect(personnage.compteurs['pv']).toBe(12);
  });

  it('sorts de classe, sorts hors liste, compétences de classe', () => {
    const { personnage, rapport } = importer(
      avec({
        className: 'Clerc',
        spells0: 'Assistance,Thaumaturgie,,',
        spells1: 'Bénédiction,Projectile magique,Sort inventé,',
        skillC: '6,9,14,0',
        feats: '',
      }),
    );
    expect(personnage.choix.sortsMineurs).toEqual(['phbsplGuidance00', 'phbsplThaumaturg']);
    expect(personnage.choix.sortsPrepares).toEqual(['phbsplBless00000']);
    expect(personnage.choix.competences).toEqual(['ins', 'med']);
    expect(personnage.notes).toBe(
      'Sorts importés d’aide-dd (hors liste de classe) : Projectile magique, Sort inventé',
    );
    expect(rapport.aVerifier).toContain(
      'Sorts venus d’un don ou hors de ta liste de classe, notés dans tes notes : Projectile magique, Sort inventé',
    );
    // Initié à la magie vient de l'Acolyte : ses sorts sont repris
    expect(personnage.choix.sortsAuChoix).toEqual({
      phbftMagicInitia: ['phbsplGuidance00', 'phbsplBless00000'],
    });
  });

  it('sans Initié à la magie, les sorts d’option vont dans les notes', () => {
    const { personnage } = importer(avec({ backName: 'Soldat', feats: 'Archerie' }));
    expect(personnage.choix.sortsAuChoix).toEqual({});
    expect(personnage.notes).toContain('Assistance, Bénédiction');
  });

  it('pièces de chaque sorte', () => {
    const { personnage } = importer(avec({ cp: '3', sp: '4', ep: '1', gp: '0', pp: '2' }));
    expect(personnage.compteurs).toMatchObject({
      'pieces.pc': 3,
      'pieces.pa': 4,
      'pieces.pe': 1,
      'pieces.pp': 2,
    });
    expect(personnage.compteurs['pieces.po']).toBeUndefined();
  });
});

describe('fichiers refusés', () => {
  it('un XML qui n’est pas un export d’aide-dd', () => {
    expect(erreur('<?xml version="1.0"?><fiche><nom>Aldric</nom></fiche>')).toBe(
      PAS_UN_EXPORT_AIDEDD,
    );
    expect(erreur('<creator><version>0.8</version></creator>')).toBe(PAS_UN_EXPORT_AIDEDD);
  });

  it('un PDF', () => {
    expect(erreur('%PDF-1.7\n1 0 obj')).toContain('C’est un PDF');
  });

  it('un JSON', () => {
    expect(erreur('{"chars": []}')).toBe(PAS_UN_EXPORT_AIDEDD);
  });
});

describe('lecture du XML', () => {
  it('éléments vides, auto-fermés, CDATA et entités', () => {
    const lu = lireXmlAideDD(
      '<creator><className>Guerrier</className><vide/><a></a><b><![CDATA[x < y]]></b><c>l&#039;arc &#x26; l&apos;&eacute;</c></creator>',
    );
    expect(lu.ok && Object.fromEntries(lu.valeur)).toEqual({
      className: 'Guerrier',
      vide: '',
      a: '',
      b: 'x < y',
      c: "l'arc & l'&eacute;",
    });
  });

  it('décode les entités numériques', () => {
    expect(decoderEntites('&#233;t&#xE9;')).toBe('été');
  });
});

describe('importeur du système 5e', () => {
  it('se sert des packs perso lisibles et ignore les autres', async () => {
    const { systeme5e } = await import('../index.ts');
    const [aideDD] = systeme5e.personnages!.importeurs!;
    expect(aideDD!.id).toBe('aide-dd');
    const resultat = await aideDD!.importer(
      avec({ className: 'Paladin', level1: '3', subClassName: 'Serment de la Lanterne' }),
      { ...contexte, packsPerso: [modelePackPerso, { abime: true }] },
    );
    expect(resultat.ok && resultat.valeur.personnage.choix).toMatchObject({
      sousClasse: idPerso('exemple-invente', 'serment-de-la-lanterne'),
    });
  });
});
