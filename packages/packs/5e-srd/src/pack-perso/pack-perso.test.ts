import { beforeAll, describe, expect, it } from 'vitest';
import { chargerDonnees5e } from '../donnees/chargement.ts';
import type { Donnees5e } from '../donnees/schemas.ts';
import { systeme5e } from '../index.ts';
import { choixDeClasse } from '../editeur/regles-assistant.ts';
import { choixVides } from '../personnage/personnage-5e.ts';
import modele from './modele-pack-perso.json';
import {
  appliquerTextes5e,
  estPerso,
  marquePerso,
  fusionnerPacksPerso,
  idPerso,
  lirePackPerso5e,
  resumerPackPerso5e,
  schemaJsonPackPerso5e,
  texteEnHtml,
  formuleEnClair,
  TEXTE_A_COLLER,
  type PackPerso5e,
} from './pack-perso-5e.ts';

/** Copie profonde (le pack n'a pas `structuredClone` : ni DOM ni Node dans ses types). */
const copier = <T>(valeur: T): T => JSON.parse(JSON.stringify(valeur)) as T;

let srd: Donnees5e;
beforeAll(async () => {
  srd = await chargerDonnees5e();
});

/** Le modèle, modifié par `changer` (copie profonde : le modèle reste intact). */
function variante(changer: (pack: typeof modele) => void): unknown {
  const copie = copier(modele);
  changer(copie);
  return copie;
}

function lireOk(brut: unknown): PackPerso5e {
  const lu = lirePackPerso5e(brut, srd);
  if (!lu.ok) throw new Error(lu.erreur);
  return lu.valeur;
}

function erreurDe(brut: unknown): string {
  const lu = lirePackPerso5e(brut, srd);
  if (lu.ok) throw new Error('le pack aurait dû être refusé');
  return lu.erreur;
}

const P = (id: string) => idPerso('exemple-invente', id);

describe('le modèle fourni', () => {
  it('est un pack perso valide', () => {
    const pack = lireOk(modele);
    expect(pack.id).toBe('exemple-invente');
    expect(resumerPackPerso5e(pack).contenu).toEqual([
      { famille: 'Espèces', nombre: 1 },
      { famille: 'Sous-classes', nombre: 1 },
      { famille: 'Historiques', nombre: 1 },
      { famille: 'Dons', nombre: 2 },
      // les aptitudes écrites ; celles que l'appli crée (sorts du serment, choix de
      // l'espèce) ne comptent pas
      { famille: 'Aptitudes', nombre: 8 },
      { famille: 'Sorts', nombre: 1 },
      { famille: 'Objets', nombre: 3 },
    ]);
  });

  it('ne reprend aucun nom de sous-classe ou d’historique du SRD', () => {
    const noms = new Set([
      ...srd.classes.flatMap((c) => c.subclasses.map((s) => s.name)),
      ...srd.historiques.map((h) => h.name),
    ]);
    expect(modele.sousClasses.some((s) => noms.has(s.nom))).toBe(false);
    expect(modele.historiques.some((h) => noms.has(h.nom))).toBe(false);
  });

  it('est celui que le système propose au téléchargement', () => {
    expect(systeme5e.packsPerso?.modele).toBe(modele);
  });
});

describe('conversion dans la forme des données du SRD', () => {
  it('rattache la sous-classe à sa classe, sorts du serment compris', () => {
    const [{ classe, sousClasse }] = lireOk(modele).sousClasses as [PackPerso5e['sousClasses'][0]];
    expect(classe).toBe('paladin');
    expect(sousClasse.id).toBe(P('serment-de-la-lanterne'));
    expect(sousClasse.features).toEqual([
      { lvl: 3, id: P('serment-de-la-lanterne--sorts') },
      { lvl: 3, id: P('lueur-du-veilleur') },
      { lvl: 7, id: P('pas-assure') },
    ]);
  });

  it('résout les sorts par nom français, par identifiant du SRD', () => {
    const pack = lireOk(modele);
    expect(pack.aptitudes[P('serment-de-la-lanterne--sorts')]?.grants).toEqual([
      { lvl: 3, spells: ['phbsplShieldofFa', 'phbsplDetectMagi'], free: '', per: '' },
      { lvl: 5, spells: ['phbsplAid0000000', 'phbsplMagicWeapo'], free: '', per: '' },
    ]);
    // L'aptitude se lit sur la fiche : les sorts accordés, niveau par niveau, en français.
    const desc = pack.aptitudes[P('serment-de-la-lanterne--sorts')]?.desc ?? '';
    expect(desc).toMatch(/^<p>Toujours préparés, sans compter dans ta limite/);
    expect(desc).toMatch(/<p>Niveau 3 : [^<]+\.<\/p><p>Niveau 5 : [^<]+\.<\/p>$/);
    expect(desc).not.toContain('phbspl');
  });

  it('convertit ressources, compétences, caractéristiques, école et catégorie', () => {
    const pack = lireOk(modele);
    expect(pack.aptitudes[P('lueur-du-veilleur')]?.uses).toEqual({
      max: 'max(1, @abilities.cha.mod)',
      rec: [{ p: 'lr', t: 'recoverAll', f: null }],
    });
    expect(pack.historiques[0]).toMatchObject({
      id: P('gardien-de-phare'),
      abilities: ['con', 'wis', 'int'],
      skills: ['prc', 'sur'],
      feat: P('veilleur-attentif'),
      equip: [
        {
          items: [
            { id: P('lanterne-de-veille'), n: 1 },
            { id: 'phbagBook0000000', n: 1 },
          ],
          gold: 12,
        },
      ],
      wealth: '50',
    });
    expect(pack.sorts[P('rayon-du-veilleur')]).toMatchObject({
      lvl: 1,
      school: 'evo',
      cls: ['paladin', 'cleric'],
    });
    expect(pack.dons[P('veilleur-attentif')]?.cat).toBe('origin');
  });

  it('accepte un don du SRD par son nom, des valeurs par défaut, sans commentaires', () => {
    const pack = lireOk({
      format: 'compagnon-jdr/pack-perso',
      version: 1,
      systeme: '5e-srd',
      id: 'mini',
      nom: 'Mini',
      historiques: [
        {
          id: 'h',
          nom: 'H',
          caracteristiques: ['for', 'dex', 'cha'],
          competences: ['Athlétisme', 'Représentation'],
          outil: 'au choix',
          don: 'vigilant',
        },
      ],
    });
    expect(pack.historiques[0]).toMatchObject({
      feat: 'phbftAlert000000',
      skills: ['ath', 'prf'],
      equip: [],
      wealth: '50',
      sum: 'H',
    });
    expect(pack.sousClasses).toEqual([]);
  });

  it('écrit les prérequis d’un don comme le SRD', () => {
    const pack = lireOk(
      variante((p) => {
        Object.assign(p.dons['veilleur-attentif'], { prerequis: 'Niveau 4+' });
      }),
    );
    expect(pack.dons[P('veilleur-attentif')]?.desc).toMatch(
      /^<p><em>Prérequis : Niveau 4\+<\/em><\/p><p>/,
    );
  });
});

describe('éléments montrés à l’utilisateur', () => {
  it('décrivent chaque élément du modèle, références résolues, texte brut gardé', () => {
    const { elements } = resumerPackPerso5e(lireOk(modele));
    const decrits = Object.fromEntries(elements.map((e) => [e.nom, [e.famille, ...e.details]]));
    expect(elements.map((e) => e.id)).toEqual(
      [
        'lumignon',
        'serment-de-la-lanterne',
        'gardien-de-phare',
        'veilleur-attentif',
        'main-sure',
        'lueur-du-veilleur',
        'eclat-protecteur',
        'eclat-vengeur',
        'pas-assure',
        'lueur-interieure',
        'lignee-de-l-aube',
        'lignee-du-crepuscule',
        'regard-des-brumes',
        'rayon-du-veilleur',
        'lanterne-de-veille',
        'baton-de-phare',
        'manteau-de-ressac',
      ].map(P),
    );
    expect(decrits).toEqual({
      Lumignon: [
        'Espèces',
        'Taille : petite ou moyenne',
        'Vitesse : 9 m',
        'Vision dans le noir : 18 m',
        'Traits : Lueur intérieure',
        "Lignée lumignonne : 1 parmi Lignée de l'aube, Lignée du crépuscule",
        'Sens aiguisés : 1 compétence(s) parmi Perception, Survie',
      ],
      'Serment de la Lanterne': [
        'Sous-classes',
        'Classe : Paladin',
        'Niveau 3 : Lueur du veilleur',
        'Niveau 7 : Pas assuré',
        'Sorts toujours préparés (niveau 3) : Bouclier de la foi, Détection de la magie',
        'Sorts toujours préparés (niveau 5) : Aide, Arme magique',
      ],
      'Gardien de phare': [
        'Historiques',
        'Caractéristiques : CON, SAG, INT',
        'Compétences : Perception, Survie',
        'Outil : au choix (artisan)',
        'Don d’origine : Veilleur attentif',
        'Équipement : Lanterne de veille, Livre, 12 po, ou 50 po',
      ],
      'Veilleur attentif': ['Dons', 'Don d’origine', '+2 à l’initiative'],
      'Main sûre': [
        'Dons',
        'Don général',
        'Prérequis : Niveau 4+',
        '+1 en Dextérité ou Sagesse (maximum 20)',
        'Maîtrise au choix : 1 parmi Escamotage, Médecine',
      ],
      'Lueur du veilleur': [
        'Aptitudes',
        'Utilisations : max(1, @abilities.cha.mod) par repos long',
        'Choix (niveau 3) : 1 parmi Éclat protecteur, Éclat vengeur',
        'Échelle @scale.lueur-du-veilleur.des : niveau 3 → 1d6, niveau 11 → 1d8',
      ],
      'Éclat protecteur': ['Aptitudes', '+1 à la CA (avec un bouclier)'],
      'Éclat vengeur': ['Aptitudes', '+1d4 aux dégâts au corps à corps'],
      'Pas assuré': ['Aptitudes', '+3 m de vitesse (sans armure lourde)'],
      'Lueur intérieure': [
        'Aptitudes',
        'Résistance : radiant',
        'Sorts toujours préparés : Lumière',
      ],
      "Lignée de l'aube": ['Aptitudes', '+1 en Perception'],
      'Lignée du crépuscule': ['Aptitudes', 'Maîtrise : Discrétion'],
      'Regard des brumes': ['Aptitudes', 'Option de : Manifestations occultes'],
      'Rayon du veilleur': [
        'Sorts',
        'Niveau 1 · Évocation',
        'Incantation : 1 action · Portée : 18 m',
        'Durée : Instantanée',
        'Composantes : V, S',
        'Classes : Paladin, Clerc',
      ],
      'Lanterne de veille': ['Objets', 'Équipement'],
      'Bâton de phare': [
        'Objets',
        'Arme courante de corps à corps',
        'Dégâts : 1d6 contondant',
        'Propriétés : polyvalente',
      ],
      'Manteau de ressac': ['Objets', 'Armure légère', 'CA : 11 + modificateur de Dextérité'],
    });
    expect(elements.find((e) => e.nom === 'Lueur du veilleur')!.texte).toContain(
      '\n\nUne ligne vide commence un nouveau paragraphe.',
    );
  });

  it('détaillent prérequis, rituel, concentration, matériel et niveaux supérieurs', () => {
    const pack = lireOk(
      variante((p) => {
        Object.assign(p.dons['veilleur-attentif'], {
          categorie: 'general',
          prerequis: 'Niveau 4+',
          utilisations: { max: 2, recuperation: 'repos-court' },
        });
        Object.assign(p.sorts['rayon-du-veilleur'], {
          niveau: 0,
          rituel: true,
          concentration: true,
          duree: '1 minute',
          composantes: { verbale: false, somatique: false, materielle: 'une perle' },
          niveauxSuperieurs: 'Un rayon de plus.',
        });
        delete (p.historiques[0] as { equipement?: unknown }).equipement;
      }),
    );
    const parNom = new Map(pack.elements.map((e) => [e.nom, e]));
    expect(parNom.get('Veilleur attentif')!.details).toEqual([
      'Don général',
      'Prérequis : Niveau 4+',
      'Utilisations : 2 par repos court',
      '+2 à l’initiative',
    ]);
    expect(parNom.get('Rayon du veilleur')!.details.slice(0, 4)).toEqual([
      'Sort mineur · Évocation (rituel)',
      'Incantation : 1 action · Portée : 18 m',
      'Durée : concentration, 1 minute',
      'Composantes : M (une perle)',
    ]);
    expect(parNom.get('Rayon du veilleur')!.texte).toMatch(
      /\n\nAux niveaux supérieurs\. Un rayon de plus\.$/,
    );
    expect(parNom.get('Gardien de phare')!.details.at(-1)).toBe('Équipement : 50 po');
  });

  it('ont une signature qui change avec l’élément, et seulement avec lui', () => {
    const avant = lireOk(modele).elements;
    const apres = lireOk(
      variante((p) => {
        p.aptitudes['pas-assure'].texte = 'Autre texte.';
        p._aide = 'un commentaire ne compte pas';
      }),
    ).elements;
    const changes = avant.filter((e, i) => e.signature !== apres[i]!.signature).map((e) => e.nom);
    expect(changes).toEqual(['Pas assuré']);
  });
});

describe('format 2', () => {
  it('convertit une espèce : tailles, mètres en pieds, traits et choix', () => {
    const [lumignon] = lireOk(modele).especes;
    expect(lumignon).toMatchObject({
      id: P('lumignon'),
      size: ['sm', 'med'],
      speed: 30,
      dark: 60,
      traits: [P('lueur-interieure')],
      sum: 'Petit peuple dont la peau luit doucement.',
      choices: [
        {
          from: P('lumignon--choix-1'),
          type: 'item',
          n: 1,
          pool: [P('lignee-de-l-aube'), P('lignee-du-crepuscule')],
          sub: 'lineage',
        },
        { from: P('lumignon--choix-2'), type: 'skill', n: 1, pool: ['prc', 'sur'] },
      ],
    });
    expect(lireOk(modele).aptitudes[P('lumignon--choix-1')]?.name).toBe('Lignée lumignonne');
    const toutes = lireOk(
      variante((p) => {
        p.especes[0]!.choix[1] = { nom: 'Polyvalence', competences: 'toutes' } as never;
        delete (p.especes[0] as { resume?: string }).resume;
        (p.especes[0] as { visionDansLeNoir?: number }).visionDansLeNoir = 0;
      }),
    ).especes[0]!;
    expect(toutes.choices[1]).toMatchObject({ type: 'skill', pool: ['*'] });
    expect(toutes.dark).toBe(0);
    expect(toutes.sum).toBe('Espèce inventée pour l’exemple.'.replace('’', "'"));
  });

  it('convertit apports, sorts accordés, choix et échelles d’une aptitude', () => {
    const pack = lireOk(
      variante((p) => {
        Object.assign(p.aptitudes['lueur-interieure'], {
          sorts: [
            {
              niveau: 3,
              sorts: ['Lumière'],
              gratuit: { nombre: 1, recuperation: 'repos-long' },
            },
          ],
        });
      }),
    );
    expect(pack.aptitudes[P('lueur-interieure')]).toMatchObject({
      apports: [{ t: 'resistance', degats: ['radiant'] }],
      grants: [{ lvl: 3, spells: ['phbsplLight00000'], free: '1', per: 'lr' }],
    });
    expect(pack.aptitudes[P('lueur-du-veilleur')]).toMatchObject({
      choices: [{ lvl: 3, n: 1, pool: [P('eclat-protecteur'), P('eclat-vengeur')], sub: '' }],
      scale: { id: 'lueur-du-veilleur', values: { des: { '3': '1d6', '11': '1d8' } } },
    });
    expect(pack.aptitudes[P('pas-assure')]?.apports).toEqual([
      { t: 'bonus', cible: 'vitesse', valeur: '10', si: 'sans-armure-lourde' },
    ]);
    expect(pack.aptitudes[P('lignee-du-crepuscule')]?.apports).toEqual([
      { t: 'maitrise', genre: 'competence', valeurs: ['ste'], parmi: [], nombre: 0 },
    ]);
    expect(pack.dons[P('main-sure')]?.apports).toEqual([
      { t: 'caracteristique', parmi: ['dex', 'wis'], valeur: 1, max: 20 },
      { t: 'maitrise', genre: 'competence', valeurs: [], parmi: ['slt', 'med'], nombre: 1 },
    ]);
  });

  it('traduit chaque genre de maîtrise et chaque cible de bonus', () => {
    const pack = lireOk(
      variante((p) => {
        p.aptitudes['regard-des-brumes'] = {
          nom: 'Tout',
          texte: '',
          apports: [
            { type: 'maitrise', genre: 'sauvegarde', valeurs: ['sag'] },
            { type: 'maitrise', genre: 'arme', valeurs: ['guerre'] },
            { type: 'maitrise', genre: 'armure', valeurs: ['Lourdes', 'boucliers'] },
            { type: 'maitrise', genre: 'outil', valeurs: ['Outils de forgeron'] },
            { type: 'maitrise', genre: 'expertise', parmi: ['athletisme', 'survie'], nombre: 2 },
            { type: 'bonus', cible: 'sauvegarde:con', valeur: '@prof' },
            { type: 'bonus', cible: 'competence:Discrétion', valeur: -1 },
            { type: 'bonus', cible: 'pv-par-niveau', valeur: 1 },
            { type: 'bonus', cible: 'degats:distance', valeur: 2 },
            { type: 'vision-dans-le-noir', portee: 36 },
          ],
        } as never;
      }),
    );
    const apports = pack.aptitudes[P('regard-des-brumes')]!.apports!;
    expect(apports.map((a) => (a.t === 'maitrise' ? [...a.valeurs, ...a.parmi] : a))).toEqual([
      ['wis'],
      ['mar'],
      ['hvy', 'shl'],
      ['Outils de forgeron'],
      ['ath', 'sur'],
      { t: 'bonus', cible: 'sauvegarde:con', valeur: '@prof' },
      { t: 'bonus', cible: 'competence:ste', valeur: '-1' },
      { t: 'bonus', cible: 'pv-par-niveau', valeur: '1' },
      { t: 'bonus', cible: 'degats:rw', valeur: '2' },
      { t: 'vision', pieds: 120 },
    ]);
    const element = pack.elements.find((e) => e.nom === 'Tout')!;
    expect(element.details).toEqual([
      'Maîtrise : sauvegardes de Sagesse',
      'Maîtrise : armes guerre',
      'Maîtrise : armures lourdes, armures boucliers',
      'Maîtrise : Outils de forgeron',
      'Expertise au choix : 2 parmi Athlétisme, Survie',
      '+@prof aux jets de sauvegarde de Constitution',
      '-1 en Discrétion',
      '+1 PV par niveau',
      '+2 aux dégâts à distance',
      'Vision dans le noir : 36 m',
      'Option de : Manifestations occultes',
    ]);
  });

  it('convertit objets et outil au choix d’un historique', () => {
    const pack = lireOk(
      variante((p) => {
        Object.assign(p.objets, {
          'ecu-de-brume': { type: 'armure', nom: 'Écu de brume', categorie: 'bouclier', ca: 2 },
          'cotte-de-ressac': {
            type: 'armure',
            nom: 'Cotte de ressac',
            categorie: 'intermediaire',
            ca: 14,
            dexMax: 2,
          },
          'outils-de-veille': { type: 'outil', nom: 'Outils de veille' },
        });
      }),
    );
    expect(pack.objets[P('manteau-de-ressac')]).toEqual({
      en: 'Manteau de ressac',
      name: 'Manteau de ressac',
      fr: true,
      k: 'armor',
      cat: 'light',
      ac: 11,
      dex: null,
    });
    expect(pack.objets[P('baton-de-phare')]).toMatchObject({
      k: 'weapon',
      cat: 'simpleM',
      dmg: '1d6',
      dt: 'bludgeoning',
      props: ['ver'],
    });
    expect(pack.objets[P('outils-de-veille')]).toMatchObject({ k: 'tool' });
    expect(pack.historiques[0]!.tool).toBe('choice:tool:art:*');
    const details = Object.fromEntries(pack.elements.map((e) => [e.nom, e.details]));
    expect(details['Écu de brume']).toEqual(['Bouclier', 'CA : +2']);
    expect(details['Cotte de ressac']).toEqual([
      'Armure intermédiaire',
      'CA : 14 + modificateur de Dextérité (maximum 2)',
    ]);
    expect(details['Outils de veille']).toEqual(['Outil']);
  });

  it('explique les erreurs propres au format 2, avec leur chemin', () => {
    const erreur = erreurDe(
      variante((p) => {
        p.aptitudes['pas-assure'].apports = [
          { type: 'bonus', cible: 'vitesse', valeur: 4 },
          { type: 'bonus', cible: 'degats:corps-a-corps', valeur: 'beaucoup' },
          { type: 'bonus', cible: 'ca', valeur: '@inconnu +' },
          { type: 'maitrise', genre: 'competence' },
          { type: 'maitrise', genre: 'competence', valeurs: ['cuisine'] },
          { type: 'maitrise', genre: 'outil', parmi: ['a'], nombre: 2 },
        ] as never;
        p.aptitudes['lueur-du-veilleur'].choix = [
          { niveau: 3, nombre: 3, parmi: ['eclat-vengeur'] },
        ];
        (p.dons as Record<string, unknown>)['lumignon'] = {
          nom: 'Doublon',
          categorie: 'general',
          texte: '',
        };
        p.optionsDeClasse = [{ aptitude: 'pas-assure', options: ['regard-des-brumes'] }];
      }),
    );
    expect(erreur.split('\n')).toEqual([
      'Pack perso invalide :',
      'dons.lumignon : « lumignon » est déjà utilisé (especes.0.id)',
      'aptitudes.lueur-du-veilleur.choix.0.nombre : 3 choix pour 1 option(s)',
      'aptitudes.pas-assure.apports.0.valeur : vitesse en mètres, multiple de 1,5 attendue',
      'aptitudes.pas-assure.apports.1.valeur : des dés (« 1d4 ») ou un nombre attendus',
      expect.stringMatching(/^aptitudes\.pas-assure\.apports\.2\.valeur : formule invalide/),
      'aptitudes.pas-assure.apports.3 : « valeurs » ou « parmi » attendu',
      expect.stringMatching(
        /^aptitudes\.pas-assure\.apports\.4\.valeurs\.0 : « cuisine » inconnu ; valeurs possibles : acrobaties/,
      ),
      'aptitudes.pas-assure.apports.5.nombre : 2 choix pour 1 option(s)',
      'optionsDeClasse.0.aptitude : « pas-assure » n’offre aucun choix d’option',
    ]);
  });

  it('refuse une forme invalide : mètres, taille, cible, propriété', () => {
    const erreur = erreurDe(
      variante((p) => {
        p.especes[0]!.vitesse = 10;
        p.especes[0]!.tailles = ['immense'];
        p.aptitudes['eclat-protecteur'].apports = [
          { type: 'bonus', cible: 'charme', valeur: 1 },
        ] as never;
        p.objets['baton-de-phare'].proprietes = ['tranchante'];
      }),
    );
    expect(erreur).toContain('especes.0.vitesse : multiple de 1,5 m attendu');
    expect(erreur).toContain('especes.0.tailles.0 : taille inconnue « immense »');
    expect(erreur).toContain(
      'aptitudes.eclat-protecteur.apports.0.cible : cible de bonus inconnue',
    );
    expect(erreur).toContain('objets.baton-de-phare.proprietes.0 : propriété d’arme inconnue');
  });

  it('s’intègre aux choix de l’assistant : option de sous-classe, option de classe', () => {
    const d = fusionnerPacksPerso(srd, [lireOk(modele)]);
    const paladin = {
      ...choixVides(),
      classe: 'paladin',
      niveau: 3,
      sousClasse: P('serment-de-la-lanterne'),
    };
    expect(choixDeClasse(paladin, d).map((c) => [c.cle, c.options])).toContainEqual([
      `${P('lueur-du-veilleur')}@3`,
      [P('eclat-protecteur'), P('eclat-vengeur')],
    ]);
    const occultiste = { ...choixVides(), classe: 'warlock', niveau: 2 };
    expect(
      choixDeClasse(occultiste, d).find((c) => c.aptitude === 'phbwlkEldritchIn')?.options,
    ).toEqual([P('regard-des-brumes')]);
  });

  it('lit toujours un fichier au format 1, et accepte la clé $schema', () => {
    const v1 = {
      format: 'compagnon-jdr/pack-perso',
      version: 1,
      systeme: '5e-srd',
      id: 'ancien',
      nom: 'Ancien',
      aptitudes: { a: { nom: 'A', texte: 'Texte.' } },
      dons: { d: { nom: 'D', categorie: 'origine', prerequis: '', texte: 'Texte.' } },
    };
    const pack = lireOk({ ...v1, $schema: './schema.json' });
    expect(pack.aptitudes[idPerso('ancien', 'a')]).toEqual({
      en: 'A',
      name: 'A',
      fr: true,
      desc: '<p>Texte.</p>',
    });
    expect(resumerPackPerso5e(pack).contenu).toEqual([
      { famille: 'Dons', nombre: 1 },
      { famille: 'Aptitudes', nombre: 1 },
    ]);
  });

  it('a un schéma JSON qui décrit la structure et propose les valeurs', () => {
    const schema = schemaJsonPackPerso5e() as {
      title: string;
      properties: Record<string, unknown>;
    };
    expect(schema.title).toMatch(/Pack perso 5e/);
    expect(Object.keys(schema.properties)).toEqual(
      expect.arrayContaining(['especes', 'aptitudes', 'objets', 'optionsDeClasse', '$schema']),
    );
    const texte = JSON.stringify(schema);
    expect(texte).toContain('"athletisme"');
    expect(texte).toContain('"competence:perception"');
    expect(texte).toContain('"sans-armure-lourde"');
    expect(systeme5e.packsPerso?.schemaJson).toEqual(schema);
  });
});

describe('textes collés dans l’appli', () => {
  it('vont dans la description ou le texte de chaque famille, sans toucher au fichier', () => {
    const avant = copier(modele);
    const avecTextes = appliquerTextes5e(modele, {
      [P('serment-de-la-lanterne')]: 'Texte de la sous-classe.',
      [P('gardien-de-phare')]: 'Texte de l’historique.',
      [P('veilleur-attentif')]: 'Texte du don.',
      [P('pas-assure')]: 'Texte de l’aptitude.',
      [P('rayon-du-veilleur')]: 'Texte du sort.',
      [P('inconnu')]: 'ignoré',
      'perso:autre-pack:pas-assure': 'ignoré aussi',
    });
    expect(modele).toEqual(avant);
    const textes = new Map(lireOk(avecTextes).elements.map((e) => [e.nom, e.texte]));
    expect(Object.fromEntries(textes)).toMatchObject({
      'Serment de la Lanterne': 'Texte de la sous-classe.',
      'Gardien de phare': 'Texte de l’historique.',
      'Veilleur attentif': 'Texte du don.',
      'Lueur du veilleur': modele.aptitudes['lueur-du-veilleur'].texte,
      'Pas assuré': 'Texte de l’aptitude.',
      'Rayon du veilleur': 'Texte du sort.',
    });
  });

  it('rendent tel quel un fichier qui n’a pas la forme attendue', () => {
    expect(appliquerTextes5e(null, { a: 'b' })).toBeNull();
    expect(appliquerTextes5e([1], { a: 'b' })).toEqual([1]);
    expect(appliquerTextes5e({ nom: 'sans id' }, { a: 'b' })).toEqual({ nom: 'sans id' });
    const bizarre = { id: 'p', sousClasses: 'pas une liste', dons: { x: 'pas un objet' } };
    expect(appliquerTextes5e(bizarre, { 'perso:p:x': 'texte' })).toEqual(bizarre);
  });

  it('sont proposés par le système 5e', () => {
    expect(systeme5e.packsPerso?.appliquerTextes).toBe(appliquerTextes5e);
  });
});

describe('erreurs expliquées avec leur chemin', () => {
  it('forme : type, valeur inconnue, clé en trop', () => {
    const erreur = erreurDe(
      variante((p) => {
        Object.assign(p.sousClasses[0]!.aptitudes[1]!, { niveau: 'sept' });
        p.historiques[0]!.competences = ['perception', 'cuisine'];
        Object.assign(p.sorts['rayon-du-veilleur'], { ecole: 'pyromancie', degats: '1d6' });
      }),
    );
    expect(erreur).toContain('sousClasses.0.aptitudes.1.niveau : Entrée invalide : nombre attendu');
    expect(erreur).toContain('historiques.0.competences.1 : compétence inconnue « cuisine »');
    expect(erreur).toContain('sorts.rayon-du-veilleur.ecole : école inconnue « pyromancie »');
    expect(erreur).toContain('sorts.rayon-du-veilleur : Clé non reconnue : "degats"');
  });

  it('une formule de ressource invalide', () => {
    const erreur = erreurDe(
      variante((p) => {
        p.aptitudes['lueur-du-veilleur'].utilisations.max = 'max(1, ';
      }),
    );
    expect(erreur).toContain('aptitudes.lueur-du-veilleur.utilisations.max : formule invalide');
  });

  it('références introuvables ou ambiguës', () => {
    const erreur = erreurDe(
      variante((p) => {
        p.sousClasses[0]!.classe = 'nécromancien';
        p.sousClasses[0]!.aptitudes[0]!.aptitude = 'aptitude-absente';
        p.historiques[0]!.don = 'Don imaginaire';
        p.historiques[0]!.equipement.objets[0]!.objet = 'Lanterne magique';
      }),
    );
    expect(erreur).toContain('sousClasses.0.classe : classe du SRD introuvable « nécromancien »');
    expect(erreur).toContain(
      'sousClasses.0.aptitudes.0.aptitude : aptitude introuvable « aptitude-absente »',
    );
    expect(erreur).toContain('historiques.0.don : don introuvable « Don imaginaire »');
    expect(erreur).toContain(
      'historiques.0.equipement.objets.0.objet : objet introuvable « Lanterne magique »',
    );
  });

  it('un nom porté par plusieurs aptitudes du SRD demande l’identifiant', () => {
    const noms = new Map<string, number>();
    for (const a of Object.values(srd.aptitudes)) noms.set(a.name, (noms.get(a.name) ?? 0) + 1);
    const ambigu = [...noms].find(([, n]) => n > 1)?.[0];
    expect(ambigu).toBeDefined();
    const erreur = erreurDe(
      variante((p) => {
        p.sousClasses[0]!.aptitudes[0]!.aptitude = ambigu!;
      }),
    );
    expect(erreur).toContain(`plusieurs aptitudes s'appellent « ${ambigu} »`);
  });

  it('deux sous-classes avec le même identifiant', () => {
    const erreur = erreurDe(
      variante((p) => {
        p.sousClasses.push(copier(p.sousClasses[0]!));
      }),
    );
    expect(erreur).toContain('sousClasses.1.id : « serment-de-la-lanterne » est déjà utilisé');
  });

  it('un autre système, une enveloppe absente', () => {
    expect(erreurDe(variante((p) => (p.systeme = 'fate')))).toContain(
      'prévu pour le système « fate »',
    );
    expect(erreurDe({ nom: 'Aldric' })).toContain('Pack perso invalide');
  });

  it('au-delà de 15 erreurs, compte les suivantes', () => {
    const erreur = erreurDe(
      variante((p) => {
        p.sorts = Object.fromEntries(
          Array.from({ length: 20 }, (_, i) => [`s${i}`, { nom: '' }]),
        ) as unknown as typeof p.sorts;
      }),
    );
    expect(erreur.split('\n')).toHaveLength(17);
    expect(erreur).toMatch(/… et \d+ autre\(s\) erreur\(s\)\.$/);
  });
});

describe('textes', () => {
  it('sont échappés : un pack ne peut pas injecter de HTML', () => {
    expect(texteEnHtml('<img src=x onerror="alert(1)"> & co')).toBe(
      '<p>&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; co</p>',
    );
  });

  it('une ligne vide fait un paragraphe, un retour simple un saut de ligne', () => {
    expect(texteEnHtml('a\nb\n\n  c  \n\n')).toBe('<p>a<br>b</p><p>c</p>');
    expect(texteEnHtml('')).toBe('');
  });
});

describe('fusion avec le SRD', () => {
  it('ajoute sans rien modifier, et l’élément perso se reconnaît', () => {
    const pack = lireOk(modele);
    const avant = JSON.stringify(srd);
    const tout = fusionnerPacksPerso(srd, [pack]);
    expect(JSON.stringify(srd)).toBe(avant);

    const paladin = tout.classes.find((c) => c.id === 'paladin')!;
    expect(paladin.subclasses.map((s) => s.id)).toEqual([
      'phbpdnOathOfDevo',
      P('serment-de-la-lanterne'),
    ]);
    expect(tout.classes.find((c) => c.id === 'fighter')).toBe(
      srd.classes.find((c) => c.id === 'fighter'),
    );
    expect(tout.historiques).toHaveLength(srd.historiques.length + 1);
    expect(tout.sorts[P('rayon-du-veilleur')]?.name).toBe('Rayon du veilleur');
    expect(tout.dons.phbftAlert000000).toBe(srd.dons.phbftAlert000000);
    // 8 aptitudes écrites, plus celle des sorts du serment et les 2 des choix de l'espèce
    expect(Object.keys(tout.aptitudes)).toHaveLength(Object.keys(srd.aptitudes).length + 11);
    expect(tout.especes.map((e) => e.id)).toEqual([...srd.especes.map((e) => e.id), P('lumignon')]);
    expect(tout.objets[P('baton-de-phare')]).toMatchObject({ k: 'weapon', dmg: '1d6' });
    expect(Object.keys(tout.objets)).toHaveLength(Object.keys(srd.objets).length + 3);
    // Les options de classe rejoignent chaque choix de l'aptitude visée.
    const manifestations = tout.aptitudes.phbwlkEldritchIn!;
    expect(manifestations.choices!.every((c) => c.pool.includes(P('regard-des-brumes')))).toBe(
      true,
    );
    expect(srd.aptitudes.phbwlkEldritchIn!.choices!.every((c) => c.pool.length === 0)).toBe(true);

    expect(estPerso(P('rayon-du-veilleur'))).toBe(true);
    expect(estPerso('phbsplAid0000000')).toBe(false);
  });

  it('garde le nom de chaque pack, pour le badge « perso »', () => {
    const tout = fusionnerPacksPerso(srd, [lireOk(modele)]);
    expect(tout.packs).toEqual({ 'exemple-invente': 'Exemple inventé' });
    expect(marquePerso(tout, P('lumignon'))).toEqual({ perso: true, pack: 'Exemple inventé' });
    expect(marquePerso(tout, 'perso:autre:x')).toEqual({ perso: true });
    expect(marquePerso(tout, 'phbsplAid0000000')).toEqual({});
    expect(marquePerso(srd, P('lumignon'))).toEqual({ perso: true });
  });

  it('sans pack perso, rend des données équivalentes au SRD', () => {
    expect(fusionnerPacksPerso(srd, [])).toEqual(srd);
  });
});

describe('le système 5e', () => {
  it('lit un pack perso et rend son résumé', async () => {
    const lu = await systeme5e.packsPerso!.lire(modele);
    expect(lu.ok && lu.valeur).toMatchObject({
      id: 'exemple-invente',
      systeme: '5e-srd',
      nom: 'Exemple inventé',
    });
  });

  it('rend l’erreur d’un pack invalide', async () => {
    const lu = await systeme5e.packsPerso!.lire({});
    expect(lu.ok).toBe(false);
  });
});

describe('résumé lisible d’un élément sans texte', () => {
  it('met les formules d’utilisations en clair', () => {
    expect(formuleEnClair('@prof')).toBe('ton bonus de maîtrise');
    expect(formuleEnClair('max(1, @abilities.wis.mod)')).toBe(
      'ton modificateur de Sagesse (1 au moins)',
    );
    expect(formuleEnClair('@abilities.cha.mod')).toBe('ton modificateur de Charisme');
    expect(formuleEnClair(2)).toBe('2');
    expect(formuleEnClair('@scale.soldat-des-dieux.des')).toBe('selon ton niveau');
  });
  it('un don sans texte décrit sa mécanique et rappelle de coller le texte', () => {
    const pack = lireOk(
      variante((p) => {
        const dons = p.dons as Record<string, Record<string, unknown>>;
        dons['chanceux'] = {
          nom: 'Chanceux',
          categorie: 'origine',
          texte: '',
          utilisations: { max: '@prof', recuperation: 'repos-long' },
        };
      }),
    );
    const desc = pack.dons[P('chanceux')]!.desc;
    expect(desc).toContain('Utilisations : ton bonus de maîtrise, récupérées après un repos long.');
    expect(desc).toContain('Pas encore de texte');
    expect(TEXTE_A_COLLER).toContain('Mes packs perso');
  });
});
