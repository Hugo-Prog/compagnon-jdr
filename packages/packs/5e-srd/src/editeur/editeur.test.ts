import type { Action, BlocVue, EditeurPersonnage, VuePage } from '@compagnon/moteur';
import { beforeAll, describe, expect, it } from 'vitest';
import xmlGuerrier from '../../../../../docs/exemples/aide-dd-guerrier-niveau1.xml?raw';
import { chargerDonnees5e } from '../donnees/chargement.ts';
import type { Donnees5e } from '../donnees/schemas.ts';
import { calculerFiche } from '../fiche/calculer-fiche.ts';
import { importerAideDD } from '../import-aidedd/importer-aidedd.ts';
import modelePackPerso from '../pack-perso/modele-pack-perso.json';
import { fusionnerPacksPerso, idPerso, lirePackPerso5e } from '../pack-perso/pack-perso-5e.ts';
import {
  nouveauPersonnage5e,
  PERSO,
  validerPersonnage5e,
  type Personnage5e,
} from '../personnage/personnage-5e.ts';
import { creerEditeur5e } from './editeur.ts';

const maintenant = new Date('2026-12-11T10:00:00.000Z');
let srd: Donnees5e;
let editeur: EditeurPersonnage;
let guerrier: Personnage5e;

beforeAll(async () => {
  srd = await chargerDonnees5e();
  editeur = creerEditeur5e(srd);
  const importe = importerAideDD(xmlGuerrier, srd, { id: 'g', maintenant });
  if (!importe.ok) throw new Error(importe.erreur);
  guerrier = importe.valeur.personnage;
});

/** Applique des actions à la suite, comme l'interface le ferait. */
const faire = (p: Personnage5e, ...actions: [string, Action['valeur']][]): Personnage5e =>
  actions.reduce(
    (courant, [cle, valeur]) => editeur.appliquer(courant, { cle, valeur }) as Personnage5e,
    p,
  );

const manques = (p: Personnage5e) =>
  Object.fromEntries(editeur.etapes(p).map((e) => [e.id, e.manque]));

/** Tous les blocs d'une page, groupes et cellules de tableau compris. */
function blocs(page: VuePage): BlocVue[] {
  const tous: BlocVue[] = [];
  const parcourir = (b: BlocVue) => {
    tous.push(b);
    if (b.type === 'groupe') b.blocs.forEach(parcourir);
    if (b.type === 'colonnes') b.colonnes.flat().forEach(parcourir);
    if (b.type === 'sorts') b.sorts.flatMap((s) => s.actions ?? []).forEach(parcourir);
    if (b.type === 'tableau')
      b.lignes.flat().forEach((cellule) => typeof cellule !== 'string' && parcourir(cellule));
  };
  page.blocs.forEach(parcourir);
  page.onglets?.forEach((o) => o.blocs.forEach(parcourir));
  return tous;
}
const bloc = (page: VuePage, cle: string) =>
  blocs(page).find((b) => 'cle' in b && b.cle === cle) as BlocVue & { type: string };

/** Le paladin d'Hugo, créé avec l'assistant : niveau 6, serment et historique perso. */
function paladin(): Personnage5e {
  return faire(
    nouveauPersonnage5e('p', maintenant),
    ['niveau', 6],
    ['classe', 'paladin'],
    ['sousClasse', PERSO],
    ['sousClassePerso.nom', 'Serment de vengeance'],
    ['sousClassePerso.ajouterAptitude', true],
    ['sousClassePerso.aptitude-0.nom', 'Vœu d’inimitié'],
    ['sousClassePerso.aptitude-0.texte', 'Texte recopié <b>du livre</b>.'],
    ['sousClassePerso.ajouterSort', 'phbsplBane000000'],
    ['historique', PERSO],
    ['historiquePerso.nom', 'Artisan'],
    ['historiquePerso.caracteristiques', ['str', 'dex', 'int']],
    ['historiquePerso.competence.0', 'inv'],
    ['historiquePerso.competence.1', 'per'],
    ['historiquePerso.don', 'phbftAlert000000'],
    ['historiquePerso.outil', 'Outils de forgeron'],
    ['espece', 'phbspHuman000000'],
    ['taille', 'med'],
    ['choixEspece.phbsptSkillful00', 'ath'],
    ['choixEspece.phbsptVersatile0', 'phbftSkilled0000'],
    ['suggestion', true],
    ['bonusHistorique.2', 'str'],
    ['bonusHistorique.1', 'dex'],
    ['amelioration.4.0', 'str'],
    ['competences', ['ins', 'rel']],
    ['choixAptitudes.phbpdnFightingSt@2', 'phbfstDefense000'],
    ['equipementClasse', '0'],
    ['equipementHistorique', 'or'],
    [
      'sortsPrepares.1',
      ['phbsplBless00000', 'phbsplCommand000', 'phbsplCureWounds', 'phbsplHeroism000'],
    ],
    ['sortsPrepares.2', ['phbsplAid0000000', 'phbsplLesserRest']],
    ['nom', 'Aldric'],
  );
}

describe('étapes de l’assistant', () => {
  it('un personnage neuf : 7 étapes, et ce qui manque à chacune', () => {
    const p = nouveauPersonnage5e('n', maintenant);
    expect(editeur.etapes(p).map((e) => e.id)).toEqual([
      'classe',
      'historique',
      'espece',
      'caracteristiques',
      'finaliser',
    ]);
    expect(manques(p)).toEqual({
      classe: 'Choisis une classe.',
      historique: 'Choisis un historique.',
      espece: 'Choisis une espèce.',
      caracteristiques: 'Attribue les 6 valeurs du tableau standard.',
      finaliser: 'Donne un nom à ton personnage.',
    });
  });

  it('la classe fait apparaître compétences, équipement, sorts et, au bon niveau, la sous-classe', () => {
    const p = faire(nouveauPersonnage5e('n', maintenant), ['classe', 'paladin']);
    expect(editeur.etapes(p).map((e) => e.id)).toEqual([
      'classe',
      'historique',
      'espece',
      'caracteristiques',
      'competences',
      'equipement',
      'sorts',
      'finaliser',
    ]);
    expect(manques(p)['competences']).toBe('Choisis 2 compétences de classe (0 pour l’instant).');
    const niveau3 = faire(p, ['niveau', 3]);
    expect(editeur.etapes(niveau3).map((e) => e.id)).toEqual(
      expect.arrayContaining(['sous-classe', 'options']),
    );
    expect(manques(niveau3)['sous-classe']).toBe('Choisis une sous-classe.');
  });

  it('le paladin d’Hugo, complet : aucune étape ne manque, et il reste valide', () => {
    const p = paladin();
    expect(Object.values(manques(p)).filter(Boolean)).toEqual([]);
    expect(validerPersonnage5e(p).ok).toBe(true);
    const f = calculerFiche(p, srd);
    expect(f.caracteristiques.str.score).toBe(19);
    expect(f.ca).toBe(19);
    expect(f.sortsToujoursPrepares.map((s) => s.id)).toContain('phbsplBane000000');
    expect(f.aptitudes.some((a) => a.nom === 'Vœu d’inimitié' && a.perso)).toBe(true);
  });

  it('le guerrier importé : l’assistant s’ouvre sur l’espèce, sans étape d’équipement', () => {
    const etapes = editeur.etapes(guerrier);
    expect(etapes.map((e) => e.id)).not.toContain('equipement');
    expect(etapes.find((e) => e.manque)).toEqual({
      id: 'espece',
      titre: 'Espèce',
      manque: 'Fais le choix : Talentueux.',
    });
  });

  it('chaque étape explique ce qui manque', () => {
    const p = paladin();
    expect(manques(faire(p, ['sousClassePerso.nom', ' ']))['sous-classe']).toBe(
      'Donne un nom à ta sous-classe.',
    );
    expect(manques(faire(p, ['historiquePerso.nom', '']))['historique']).toBe(
      'Donne un nom à ton historique.',
    );
    expect(manques(faire(p, ['historiquePerso.caracteristiques', ['str']]))['historique']).toBe(
      'Coche 3 caractéristiques (1 pour l’instant).',
    );
    expect(manques(faire(p, ['historiquePerso.competence.1', 'inv']))['historique']).toBe(
      'Choisis 2 compétences différentes.',
    );
    expect(manques(faire(p, ['historiquePerso.don', '']))['historique']).toBe(
      'Choisis le don d’origine.',
    );
    expect(manques(faire(p, ['taille', '']))['espece']).toBe('Choisis ta taille.');
    expect(manques(faire(p, ['bonusHistorique.1', 'str']))['caracteristiques']).toBe(
      'Répartis le bonus de ton historique : +2 et +1.',
    );
    expect(manques(faire(p, ['amelioration.4.0', '']))['caracteristiques']).toBe(
      'Niveau 4 : répartis ton amélioration (+2).',
    );
    expect(manques(faire(p, ['choixAptitudes.phbpdnFightingSt@2', []]))['options']).toBe(
      'Fais le choix : Style de combat.',
    );
    expect(manques(faire(p, ['sortsPrepares.2', []]))['sorts']).toBe(
      'Prépare 6 sorts (4 pour l’instant).',
    );
    expect(manques(faire(p, ['nom', '  ']))['finaliser']).toBe('Donne un nom à ton personnage.');
  });

  it('achat de points : au-delà de 27, l’étape le signale', () => {
    let p = faire(paladin(), ['methodeCaracs', 'point']);
    expect(p.choix.base).toEqual({ str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 });
    p = faire(p, ['base.str', 15], ['base.dex', 15], ['base.con', 15], ['base.cha', 14]);
    expect(manques(p)['caracteristiques']).toBe('Tu dépasses les 27 points (34).');
    expect(faire(p, ['base.str', 99]).choix.base.str).toBe(15);
  });

  it('options de classe : Guerrier béni demande 2 sorts mineurs de clerc', () => {
    const p = faire(paladin(), ['choixAptitudes.phbpdnFightingSt@2', 'phbfstBlessedWar']);
    expect(manques(p)['options']).toBe('Choisis les 2 sorts mineurs de Guerrier béni.');
    const page = editeur.etape(p, 'options');
    const choix = bloc(page, 'sortsAuChoix.phbfstBlessedWar');
    expect(choix.type).toBe('choixMultiple');
    const complet = faire(p, [
      'sortsAuChoix.phbfstBlessedWar',
      ['phbsplGuidance0', 'phbsplThaumaturg', 'x'],
    ]);
    expect(complet.choix.sortsAuChoix['phbfstBlessedWar']).toHaveLength(2);
    expect(manques(complet)['options']).toBe('');
    // Changer de style efface les sorts mineurs de l'ancien.
    const autre = faire(complet, ['choixAptitudes.phbpdnFightingSt@2', 'phbfstDefense000']);
    expect(autre.choix.sortsAuChoix['phbfstBlessedWar']).toBeUndefined();
  });
});

describe('filtrage : un choix en amont efface ce qu’il rend invalide (US-17)', () => {
  it('une autre classe efface sous-classe, compétences, options, sorts et équipement', () => {
    const p = faire(paladin(), ['classe', 'fighter']);
    expect(p.choix).toMatchObject({
      classe: 'fighter',
      sousClasse: null,
      competences: [],
      choixAptitudes: {},
      sortsPrepares: [],
      ameliorations: {},
      equipementClasse: null,
    });
    expect(p.inventaire.map((o) => o.nom)).not.toContain('Cotte de mailles');
    // La même classe ne change rien.
    expect(faire(paladin(), ['classe', 'paladin'])).toEqual(paladin());
    expect(faire(paladin(), ['classe', 'inconnue'])).toEqual(paladin());
  });

  it('un niveau plus bas efface la sous-classe, les améliorations et les sorts trop hauts', () => {
    const p = faire(paladin(), ['niveau', 2]);
    expect(p.choix.sousClasse).toBeNull();
    expect(p.choix.ameliorations).toEqual({});
    expect(p.choix.sortsPrepares).not.toContain('phbsplAid0000000');
    expect(p.choix.choixAptitudes).toEqual({ 'phbpdnFightingSt@2': ['phbfstDefense000'] });
    expect(faire(p, ['niveau', 1]).choix.choixAptitudes).toEqual({});
    expect(faire(p, ['niveau', 40]).choix.niveau).toBe(20);
  });

  it('un historique qui donne une compétence de classe la retire de la classe', () => {
    const p = faire(paladin(), ['historiquePerso.competence.0', 'ins']);
    expect(p.choix.competences).toEqual(['rel']);
    const srd1 = faire(paladin(), ['historique', 'phbbgAcolyte0000']);
    expect(srd1.choix.competences).toEqual([]);
    expect(srd1.choix.bonusHistorique).toEqual({});
  });

  it('une autre espèce efface ses choix et fixe la taille quand elle est unique', () => {
    const p = faire(paladin(), ['espece', 'phbspDwarf000000']);
    expect(p.choix.choixEspece).toEqual({});
    expect(p.choix.taille).toBe('med');
    expect(faire(p, ['espece', 'phbspTiefling000']).choix.taille).toBe('');
  });

  it('le tableau standard n’attribue chaque valeur qu’une fois', () => {
    const p = faire(paladin(), ['tableauStandard.int', '15']);
    expect(p.choix.tableauStandard.int).toBe(15);
    expect(p.choix.tableauStandard.str).toBeUndefined();
    expect(faire(p, ['tableauStandard.int', '']).choix.tableauStandard.int).toBeUndefined();
  });

  it('amélioration : +2 à une caractéristique, ou +1 à deux', () => {
    const p = faire(paladin(), ['amelioration.4.1', 'cha']);
    expect(p.choix.ameliorations['4']).toEqual({ str: 1, cha: 1 });
    expect(faire(p, ['amelioration.4.1', '']).choix.ameliorations['4']).toEqual({ str: 2 });
    expect(faire(p, ['amelioration.4.0', '']).choix.ameliorations['4']).toEqual({ cha: 2 });
  });
});

describe('équipement de départ', () => {
  it('l’option de classe remplit l’inventaire, l’or va dans les pièces', () => {
    const p = paladin();
    expect(p.inventaire.map((o) => [o.nom, o.qte, o.equipe])).toEqual([
      ['Cotte de mailles', 1, true],
      ['Bouclier', 1, true],
      ['Épée longue', 1, true],
      ['Javeline', 6, false],
      ['Symbole sacré', 1, undefined],
      ["Sac d'ecclésiastique", 1, undefined],
    ]);
    expect(p.compteurs['pieces.po']).toBe(9 + 50);
  });

  it('changer d’option remplace le lot, sans toucher au reste', () => {
    const p = faire(paladin(), ['inventaire.ajouterLibre', 'Marteau de forgeron']);
    const or = faire(p, ['equipementClasse', 'or']);
    expect(or.inventaire.map((o) => o.nom)).toEqual(['Marteau de forgeron']);
    expect(or.compteurs['pieces.po']).toBe(150 + 50);
    const retour = faire(or, ['equipementClasse', '0']);
    expect(retour.inventaire).toHaveLength(7);
    expect(retour.compteurs['pieces.po']).toBe(9 + 50);
  });
});

describe('vues', () => {
  it('chaque étape visible se décrit, et une étape masquée renvoie à la classe', () => {
    const p = paladin();
    for (const etape of editeur.etapes(p)) expect(editeur.etape(p, etape.id).titre).toBeTruthy();
    expect(editeur.etape(nouveauPersonnage5e('n', maintenant), 'sorts').titre).toBe(
      'Quelle classe ?',
    );
  });

  it('les cartes reflètent les choix, et le contenu perso porte son badge', () => {
    const p = paladin();
    const classe = bloc(editeur.etape(p, 'classe'), 'classe');
    expect(classe).toMatchObject({ type: 'choixUnique', valeur: 'paladin' });
    const sousClasse = bloc(editeur.etape(p, 'sous-classe'), 'sousClasse');
    expect(sousClasse.type === 'choixUnique' && sousClasse.options.at(-1)).toMatchObject({
      valeur: PERSO,
      libelle: 'Mon propre serment',
      perso: true,
    });
    const competences = bloc(editeur.etape(p, 'competences'), 'competences');
    expect(competences.type === 'choixMultiple' && competences.options).toContainEqual({
      valeur: 'per',
      libelle: 'Persuasion',
      detail: 'déjà acquise (historique)',
      desactivee: true,
    });
  });

  it('un sort du pack perso apparaît dans l’assistant avec le badge « perso »', () => {
    const pack = lirePackPerso5e(modelePackPerso, srd);
    if (!pack.ok) throw new Error(pack.erreur);
    const avecPack = creerEditeur5e(fusionnerPacksPerso(srd, [pack.valeur]));
    const p = faire(nouveauPersonnage5e('n', maintenant), ['niveau', 3], ['classe', 'paladin']);
    const page = avecPack.etape(p, 'sous-classe');
    const options = bloc(page, 'sousClasse');
    expect(
      options.type === 'choixUnique' && options.options.some((o) => o.perso && o.valeur !== PERSO),
    ).toBe(true);
  });

  it('le résumé montre la fiche calculée et ses champs modifiables', () => {
    const p = editeur.terminer(paladin()) as Personnage5e;
    const page = editeur.resume(p);
    expect(page.titre).toBe('Aldric');
    // Trois pages, comme la feuille papier ; le paladin a des sorts.
    expect(page.onglets?.map((o) => o.titre)).toEqual(['Feuille', 'Sorts', 'Équipement et notes']);
    const identite = blocs(page).find((b) => b.type === 'identite');
    expect(identite?.type === 'identite' && identite.champs.map((c) => c.valeur)).toEqual([
      'Paladin',
      'Serment de vengeance',
      'Humain',
      'Artisan',
      '6',
      '',
    ]);
    const combat = blocs(page).find((b) => b.type === 'encadres');
    expect(combat?.type === 'encadres' && combat.elements.slice(0, 4)).toMatchObject([
      { libelle: 'Classe d’armure', valeur: '19' },
      { libelle: 'Initiative' },
      { libelle: 'Vitesse', valeur: '9 m' },
      { libelle: 'Points de vie', valeur: '46', sur: '46', large: true },
    ]);
    const force = blocs(page).find((b) => b.type === 'caracteristique' && b.nom === 'Force');
    expect(force?.type === 'caracteristique' && force.lignes.map((l) => l.libelle)).toEqual([
      'Sauvegarde',
      'Athlétisme',
    ]);
    for (const cle of [
      'xp',
      'desDeVieDepenses',
      'inspiration',
      'pieces.po',
      'notes',
      'inventaire.0.qte',
    ])
      expect(bloc(page, cle)).toBeDefined();
    const aptitude = blocs(page)
      .flatMap((b) => (b.type === 'elements' ? b.elements : []))
      .find((e) => e.nom === 'Vœu d’inimitié');
    expect(aptitude?.html).toBe('<p>Texte recopié &lt;b&gt;du livre&lt;/b&gt;.</p>');
  });

  it('la page Sorts : tableau dépliable, lien du compendium, « Lancer » coche un emplacement', () => {
    let p = editeur.terminer(paladin()) as Personnage5e;
    const tableau = () => {
      const t = editeur
        .resume(p)
        .onglets?.find((o) => o.id === 'sorts')
        ?.blocs.find((b) => b.type === 'sorts');
      if (t?.type !== 'sorts') throw new Error('pas de tableau des sorts');
      return t;
    };
    const benediction = () => tableau().sorts.find((s) => s.nom === 'Bénédiction')!;
    expect(benediction()).toMatchObject({
      niveau: '1',
      concentration: true,
      materiel: true,
      entreeCompendium: 'phbsplBless00000',
    });
    expect(benediction().details?.map((l) => l.terme)).toEqual(['École', 'Durée', 'Composantes']);
    // Le sort du serment est toujours préparé, avec sa source.
    expect(tableau().sorts.find((s) => s.nom === 'Fléau')?.notes).toContain('toujours préparé');

    // Les 4 emplacements de niveau 1 se dépensent, puis « Lancer » passe au niveau 2.
    for (let i = 1; i <= 4; i++) {
      const lancer = benediction().actions?.[0];
      expect(lancer).toMatchObject({ cle: 'jeu.compteur.emplacements.1', valeur: i });
      if (lancer?.type !== 'bouton') throw new Error('pas de bouton');
      p = faire(p, [lancer.cle, lancer.valeur!]);
    }
    expect(benediction().actions?.[0]).toMatchObject({ cle: 'jeu.compteur.emplacements.2' });
    p = faire(p, ['jeu.compteur.emplacements.2', 2]);
    expect(benediction().actions?.[0]).toMatchObject({ type: 'paragraphe', ton: 'note' });
    expect(bloc(editeur.resume(p), 'jeu.compteur.emplacements.1')).toMatchObject({
      detail: '0 restant sur 4, repos long',
      valeur: 4,
    });
  });

  it('le résumé signale un niveau disponible', () => {
    const p = faire(editeur.terminer(paladin()) as Personnage5e, ['xp', 23_000]);
    expect(editeur.resume(p).blocs[0]).toMatchObject({ ton: 'alerte' });
  });
});

describe('résumé : les champs qui se mettent à jour directement', () => {
  it('XP, inspiration, dés de vie, pièces et notes', () => {
    const p = faire(
      paladin(),
      ['xp', -5],
      ['inspiration', true],
      ['desDeVieDepenses', 9],
      ['pieces.pa', '12'],
      ['pieces.zz', 3],
      ['notes', 'Dette envers la guilde'],
    );
    expect(p.compteurs).toMatchObject({
      xp: 0,
      inspiration: 1,
      desDeVieDepenses: 6,
      'pieces.pa': 12,
    });
    expect(p.compteurs['pieces.zz']).toBeUndefined();
    expect(p.notes).toBe('Dette envers la guilde');
    expect(faire(p, ['inspiration', false]).compteurs['inspiration']).toBe(0);
  });

  it('inventaire : ajouter, changer la quantité, équiper, retirer', () => {
    let p = faire(
      paladin(),
      ['inventaire.ajouterObjet', 'phbarmPlateArmor'],
      ['inventaire.ajouterObjet', 'inconnu'],
      ['inventaire.ajouterLibre', '   '],
    );
    expect(p.inventaire).toHaveLength(7);
    expect(p.inventaire[6]).toEqual({
      elementId: 'phbarmPlateArmor',
      nom: 'Harnois',
      qte: 1,
      equipe: false,
    });
    p = faire(p, ['inventaire.6.equipe', true]);
    // Une seule armure portée : la cotte de mailles est retirée, le bouclier reste.
    expect(p.inventaire.filter((o) => o.equipe).map((o) => o.nom)).toEqual([
      'Bouclier',
      'Épée longue',
      'Harnois',
    ]);
    expect(calculerFiche(p, srd).ca).toBe(21);
    p = faire(p, ['inventaire.3.qte', 4], ['inventaire.0.retirer', true], ['inventaire.99.qte', 1]);
    expect(p.inventaire.map((o) => [o.nom, o.qte])).toContainEqual(['Javeline', 4]);
    expect(p.inventaire).toHaveLength(6);
  });

  it('une action inconnue ne change rien, et le personnage reçu n’est jamais modifié', () => {
    const p = paladin();
    const copie = JSON.parse(JSON.stringify(p)) as Personnage5e;
    expect(faire(p, ['inconnue', 1])).toEqual(copie);
    faire(p, ['classe', 'fighter'], ['inventaire.0.retirer', true]);
    expect(p).toEqual(copie);
  });

  it('terminer : PV au maximum pour un nouveau, bornés sinon ; XP au seuil du niveau', () => {
    const neuf = editeur.terminer(paladin());
    expect(neuf.compteurs).toMatchObject({ pv: 46, xp: 14_000 });
    const blesse = editeur.terminer({ ...neuf, compteurs: { ...neuf.compteurs, pv: 80 } });
    expect(blesse.compteurs['pv']).toBe(46);
  });
});

describe('toutes les classes, espèces et historiques du SRD', () => {
  it('chaque étape et le résumé se décrivent, à tous les paliers, sans erreur', () => {
    for (const classe of srd.classes)
      for (const niveau of [1, 3, 6, 11, 20]) {
        let p = faire(
          nouveauPersonnage5e('n', maintenant),
          ['classe', classe.id],
          ['niveau', niveau],
          ['sousClasse', classe.subclasses[0]?.id ?? PERSO],
          ['historique', srd.historiques[niveau % srd.historiques.length]!.id],
          ['espece', srd.especes[niveau % srd.especes.length]!.id],
          ['methodeCaracs', niveau % 2 ? 'manual' : 'standard'],
          ['modeBonus', '111'],
          ['equipementClasse', '0'],
          ['equipementHistorique', '0'],
        );
        // Chaque choix d'options reçoit sa première option.
        for (const etape of editeur.etapes(p))
          for (const b of blocs(editeur.etape(p, etape.id)))
            if (b.type === 'choixUnique' && b.valeur === null && b.options[0])
              p = faire(p, [b.cle, b.options[0].valeur]);
        for (const etape of editeur.etapes(p)) {
          const page = editeur.etape(p, etape.id);
          expect(page.blocs.length, `${classe.id} ${niveau} ${etape.id}`).toBeGreaterThan(0);
        }
        expect(editeur.resume(editeur.terminer(p)).titre).toBe('Personnage sans nom');
        expect(validerPersonnage5e(p).ok, `${classe.id} ${niveau}`).toBe(true);
      }
  });

  it('les sorts : sorts mineurs et sorts préparés d’un magicien, pacte de l’occultiste', () => {
    const magicien = faire(
      nouveauPersonnage5e('m', maintenant),
      ['classe', 'wizard'],
      ['niveau', 3],
    );
    const page = editeur.etape(magicien, 'sorts');
    expect(bloc(page, 'sortsMineurs')).toMatchObject({ type: 'choixMultiple', max: 3 });
    expect(bloc(page, 'sortsPrepares.2')).toMatchObject({ type: 'choixMultiple', max: 6 });
    expect(manques(magicien)['sorts']).toBe('Choisis 3 sorts mineurs (0 pour l’instant).');
    const occultiste = faire(
      nouveauPersonnage5e('o', maintenant),
      ['classe', 'warlock'],
      ['niveau', 5],
    );
    const resume = editeur.resume(occultiste);
    expect(bloc(resume, 'jeu.compteur.emplacements.3')).toMatchObject({
      type: 'cases',
      libelle: 'Niveau 3',
      detail: '2 restants sur 2, pacte, repos court',
      max: 2,
    });
  });

  it('caractéristiques : saisie libre reprise du tableau standard, et bonus +1/+1/+1', () => {
    let p = faire(paladin(), ['methodeCaracs', 'manual']);
    expect(p.choix.base.str).toBe(15);
    p = faire(p, ['base.str', 18], ['modeBonus', '111']);
    expect(calculerFiche(p, srd).caracteristiques.str.score).toBe(20);
    expect(manques(p)['caracteristiques']).toBe('');
    expect(bloc(editeur.etape(p, 'caracteristiques'), 'base.str')).toMatchObject({ max: 20 });
  });
});

describe('choix des apports d’un pack perso', () => {
  const P = (id: string) => idPerso('exemple-invente', id);

  /** Un éditeur avec le modèle, dont la Lueur intérieure demande deux choix. */
  function editeurPerso() {
    const copie = JSON.parse(JSON.stringify(modelePackPerso)) as typeof modelePackPerso;
    copie.aptitudes['lueur-interieure'].apports = [
      { type: 'caracteristique', parmi: ['sag', 'cha'], valeur: 1 },
      {
        type: 'maitrise',
        genre: 'competence',
        parmi: ['histoire', 'nature', 'religion'],
        nombre: 2,
      },
      { type: 'maitrise', genre: 'arme', parmi: ['simples', 'guerre'], nombre: 1 },
      { type: 'maitrise', genre: 'armure', parmi: ['lourdes', 'boucliers'], nombre: 1 },
      { type: 'maitrise', genre: 'sauvegarde', parmi: ['sag', 'cha'], nombre: 1 },
      { type: 'maitrise', genre: 'expertise', parmi: ['athletisme', 'survie'], nombre: 1 },
      { type: 'maitrise', genre: 'outil', parmi: ['Outils de veille', 'Lanterne'], nombre: 1 },
    ] as never;
    const pack = lirePackPerso5e(copie, srd);
    if (!pack.ok) throw new Error(pack.erreur);
    return creerEditeur5e(fusionnerPacksPerso(srd, [pack.valeur]));
  }

  it('l’étape des options les propose, dit ce qui manque, et les garde', () => {
    const e = editeurPerso();
    const agir = (p: Personnage5e, cle: string, valeur: Action['valeur']) =>
      e.appliquer(p, { cle, valeur }) as Personnage5e;
    let p = agir(
      agir(nouveauPersonnage5e('l', maintenant), 'classe', 'barbarian'),
      'espece',
      P('lumignon'),
    );
    const etape = (q: Personnage5e) => e.etapes(q).find((x) => x.id === 'options');
    expect(etape(p)?.manque).toBe('Fais le choix : Lueur intérieure.');

    const page = e.etape(p, 'options');
    const groupes = page.blocs.filter((b) => b.type === 'groupe').map((b) => b.titre);
    expect(groupes).toEqual(
      expect.arrayContaining([
        'Lueur intérieure : choisis +1 à une caractéristique',
        'Lueur intérieure : choisis 2 maîtrises',
        'Lueur intérieure : choisis 1 expertise',
      ]),
    );
    const cle = (rang: number) => `choixAptitudes.apport:${P('lueur-interieure')}:${rang}`;
    const libelles = (rang: number) =>
      (bloc(page, cle(rang)) as unknown as { options: { libelle: string }[] }).options.map(
        (o) => o.libelle,
      );
    expect(libelles(0)).toEqual(['Sagesse', 'Charisme']);
    expect(libelles(1)).toEqual(['Histoire', 'Nature', 'Religion']);
    expect(libelles(2)).toEqual(['Armes courantes', 'Armes de guerre']);
    expect(libelles(3)).toEqual(['Armures lourdes', 'Boucliers']);
    expect(libelles(4)).toEqual(['Sauvegardes de Sagesse', 'Sauvegardes de Charisme']);
    expect(libelles(6)).toEqual(['Outils de veille', 'Lanterne']);

    for (const [rang, valeur] of [
      [0, 'wis'],
      [1, ['his', 'rel']],
      [2, 'mar'],
      [3, 'shl'],
      [4, 'cha'],
      [5, 'ath'],
      [6, 'Lanterne'],
    ] as const)
      p = agir(p, cle(rang), valeur as Action['valeur']);
    expect(etape(p)?.manque).toBe('');
    expect(calculerFiche(p, fusionnerPacksPerso(srd, [])).competences.his.maitrise).toBeNull();

    // Un autre niveau ou une autre classe ne les efface pas.
    p = agir(p, 'niveau', 3);
    p = agir(p, 'classe', 'paladin');
    expect(p.choix.choixAptitudes[`apport:${P('lueur-interieure')}:0`]).toEqual(['wis']);
    expect(p.choix.choixAptitudes[`apport:${P('lueur-interieure')}:1`]).toEqual(['his', 'rel']);
  });

  it('« Mon personnage » montre vision dans le noir, outils et expertise', () => {
    const e = editeurPerso();
    const agir = (p: Personnage5e, cle: string, valeur: Action['valeur']) =>
      e.appliquer(p, { cle, valeur }) as Personnage5e;
    let p = agir(nouveauPersonnage5e('l', maintenant), 'classe', 'barbarian');
    p = agir(p, 'espece', P('lumignon'));
    p = agir(p, `choixAptitudes.apport:${P('lueur-interieure')}:5`, 'ath');
    p = agir(p, `choixAptitudes.apport:${P('lueur-interieure')}:6`, 'Lanterne');
    const texte = JSON.stringify(e.resume(p));
    expect(texte).toContain('{"terme":"Vision dans le noir","definition":"18 m"}');
    expect(texte).toContain('{"terme":"Outils","definition":"Lanterne"}');
    expect(texte).toContain('{"libelle":"Athlétisme","bonus":"+3","maitrise":"expertise"}');
  });
});

describe('éléments de pack perso introuvables', () => {
  it('l’assistant et « Mon personnage » disent quel pack réimporter', () => {
    const P = (id: string) => idPerso('exemple-invente', id);
    const pack = lirePackPerso5e(modelePackPerso, srd);
    if (!pack.ok) throw new Error(pack.erreur);
    const avecPack = creerEditeur5e(fusionnerPacksPerso(srd, [pack.valeur]));
    let p = nouveauPersonnage5e('x', maintenant);
    for (const [cle, valeur] of [
      ['niveau', 3],
      ['classe', 'paladin'],
      ['sousClasse', P('serment-de-la-lanterne')],
      ['historique', P('gardien-de-phare')],
      ['espece', P('lumignon')],
    ] as const)
      p = avecPack.appliquer(p, { cle, valeur }) as Personnage5e;
    expect(JSON.stringify(avecPack.resume(p))).not.toContain('introuvable');

    // Le pack a été supprimé : l'éditeur ne connaît plus que le SRD.
    const message =
      'Élément introuvable : réimporte ton pack perso « exemple-invente », ou choisis autre chose.';
    const etapes = Object.fromEntries(editeur.etapes(p).map((e) => [e.id, e.manque]));
    expect(etapes['sous-classe']).toBe(message);
    expect(etapes.historique).toBe(message);
    expect(etapes.espece).toBe(message);
    expect(JSON.stringify(editeur.resume(p))).toContain(
      '3 éléments de pack perso introuvables sur cet appareil : réimporte le pack « exemple-invente »',
    );
    // Un identifiant du SRD inconnu garde le message habituel.
    const srdInconnu = editeur.appliquer(p, { cle: 'historique', valeur: 'inconnu' });
    expect(editeur.etapes(srdInconnu).find((e) => e.id === 'historique')?.manque).toBe(
      'Choisis un historique.',
    );
  });
});

describe('outil au choix d’un historique', () => {
  it('se choisit dans une liste, se vérifie, s’efface avec l’historique, s’imprime', () => {
    let p = faire(nouveauPersonnage5e('o', maintenant), ['historique', 'phbbgSoldier0000']);
    const etape = () => editeur.etapes(p).find((e) => e.id === 'historique')?.manque;
    expect(etape()).toBe('Choisis ton outil.');
    const choixOutil = bloc(editeur.etape(p, 'historique'), 'outilHistorique') as unknown as {
      titre: string;
      options: { libelle: string }[];
    };
    expect(choixOutil.titre).toBe('Ton outil');
    expect(choixOutil.options.map((o) => o.libelle)).toEqual([
      'Cartes à jouer',
      'Dés',
      'Échecs draconiques',
      'Jeu des trois dragons',
    ]);

    p = faire(p, ['outilHistorique', 'Dés']);
    expect(etape()).toBe('');
    expect(JSON.stringify(editeur.resume(p))).toContain('{"terme":"Outils","definition":"Dés"}');

    // Un autre historique efface l'outil retenu ; un outil fixe n'en demande pas.
    p = faire(p, ['historique', 'phbbgCriminal000']);
    expect(p.choix.outilHistorique).toBe('');
    expect(etape()).toBe('');
    expect(bloc(editeur.etape(p, 'historique'), 'outilHistorique')).toBeUndefined();
    expect(JSON.stringify(editeur.resume(p))).toContain(
      '{"terme":"Outils","definition":"outils de voleur"}',
    );
  });

  it('un ancien personnage, sans outil retenu, reste valide', () => {
    const ancien = JSON.parse(JSON.stringify(nouveauPersonnage5e('a', maintenant)));
    delete ancien.choix.outilHistorique;
    const lu = validerPersonnage5e(ancien);
    expect(lu.ok && lu.valeur.choix.outilHistorique).toBe('');
  });
});

describe('nom du pack perso à côté du badge', () => {
  it('les options et éléments d’un pack portent son nom', () => {
    const pack = lirePackPerso5e(modelePackPerso, srd);
    if (!pack.ok) throw new Error(pack.erreur);
    const e = creerEditeur5e(fusionnerPacksPerso(srd, [pack.valeur]));
    let p = nouveauPersonnage5e('n', maintenant);
    for (const [cle, valeur] of [
      ['niveau', 3],
      ['classe', 'paladin'],
    ] as const)
      p = e.appliquer(p, { cle, valeur }) as Personnage5e;
    const sousClasses = bloc(e.etape(p, 'sous-classe'), 'sousClasse') as unknown as {
      options: { libelle: string; perso?: boolean; pack?: string }[];
    };
    expect(sousClasses.options.find((o) => o.libelle === 'Serment de la Lanterne')).toMatchObject({
      perso: true,
      pack: 'Exemple inventé',
    });
    // Le choix « Mon propre serment » reste perso, sans pack.
    expect(sousClasses.options.at(-1)).toMatchObject({ perso: true });
    expect(sousClasses.options.at(-1)?.pack).toBeUndefined();
  });
});
