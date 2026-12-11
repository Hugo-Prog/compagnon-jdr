/**
 * Fiche maison de la 5e : 3 pages A4 dessinées par l'appli, quand l'utilisateur n'a pas
 * fourni de fiche officielle (section 8 du périmètre v0.2).
 *
 * - page 1 : identité, caractéristiques et combat ;
 * - page 2 : sorts ;
 * - page 3 : équipement et histoire.
 *
 * Le dessin est entièrement le nôtre (cadres, intitulés en français) : rien n'est repris
 * du dessin de la fiche officielle. Les positions des valeurs suivent le même format de
 * gabarit que la fiche officielle, si bien que les deux se remplissent avec `planFiche`.
 */
import { A4, type InstructionImpression, type PlanImpression } from '@compagnon/moteur';
import { CARAC_DE_COMPETENCE, type CodeCarac } from '../fiche/calculer-fiche.ts';
import { manifeste5e } from '../manifeste.ts';
import type { GabaritFiche5e } from './gabarit.ts';
import type { ValeursFiche5e } from './donnees-fiche.ts';
import { NOM_CARAC, NOM_COMPETENCE } from './libelles.ts';
import { planFiche } from './plan-fiche.ts';

const MARGE = 28;
const DROITE = A4.largeur - MARGE;
const BAS = 810;
/** La page 3 s'arrête plus haut : la mention d'attribution du SRD tient en dessous. */
const BAS_PAGE_3 = 792;
const TAILLE_INTITULE = 5.5;

/** Hauteur d'une ligne de sauvegarde ou de compétence. */
const PAS_LIGNE = 13;
/** Hauteur de l'en-tête d'une caractéristique (nom, modificateur, score). */
const ENTETE_CARAC = 34;

// --- Page 1 : en-tête ------------------------------------------------------------------
/** Cases de la rangée de combat : intitulé et valeur (vide pour les PV actuels). */
const RANGEE_COMBAT = [
  ['Maîtrise', 'prof', 12],
  ['Initiative', 'init', 12],
  ['Vitesse', 'speed', 9],
  ['Taille', 'size', 8],
  ['Perc. passive', 'passive', 12],
  ['PV max', 'hpMax', 12],
  ['PV actuels', null, 12],
  ['PV temporaires', 'hpTemp', 12],
  ['Dés de vie', 'hdMax', 9],
  ['DV dépensés', 'hdSpent', 12],
] as const;
const Y_COMBAT = 100;
const H_COMBAT = 40;
const L_COMBAT = 50;
const PAS_COMBAT = 54;

// --- Page 1 : caractéristiques, en deux colonnes --------------------------------------------
const COLONNES_CARACS: readonly (readonly CodeCarac[])[] = [
  ['str', 'dex', 'con'],
  ['int', 'wis', 'cha'],
];
const X_COLONNE = [MARGE, 200] as const;
const L_COLONNE = 168;
const Y_CARACS = 146;

/** Compétences d'une caractéristique, dans l'ordre alphabétique français. */
const competencesDe = (k: CodeCarac) =>
  (Object.keys(CARAC_DE_COMPETENCE) as (keyof typeof CARAC_DE_COMPETENCE)[])
    .filter((c) => CARAC_DE_COMPETENCE[c] === k)
    .sort((a, b) => NOM_COMPETENCE[a].localeCompare(NOM_COMPETENCE[b], 'fr'));

/** Positions des caractéristiques, sauvegardes et compétences, colonne par colonne. */
function positionsCaracs() {
  const abil = {} as Record<CodeCarac, [number, number]>;
  const saves = {} as Record<CodeCarac, [number, number]>;
  const skills: Partial<Record<keyof typeof CARAC_DE_COMPETENCE, [number, number]>> = {};
  const blocs: { k: CodeCarac; colonne: number; haut: number; bas: number }[] = [];
  COLONNES_CARACS.forEach((caracs, colonne) => {
    let y = Y_CARACS;
    for (const k of caracs) {
      const x0 = X_COLONNE[colonne]!;
      abil[k] = [x0 + 40, y + 23];
      let ligne = y + ENTETE_CARAC + 8;
      saves[k] = [colonne, ligne];
      for (const c of competencesDe(k)) {
        ligne += PAS_LIGNE;
        skills[c] = [colonne, ligne];
      }
      const bas = ligne + 10;
      blocs.push({ k, colonne, haut: y, bas });
      y = bas + 6;
    }
  });
  return { abil, saves, skills, blocs };
}

// --- Page 2 : tableau des sorts -------------------------------------------------------------
const Y_SORTS = 92;
const PREMIER_TRAIT_SORTS = 122;
const PAS_SORTS = 14;
const traitsSorts = Array.from(
  { length: Math.floor((BAS - 4 - PREMIER_TRAIT_SORTS) / PAS_SORTS) + 1 },
  (_, i) => PREMIER_TRAIT_SORTS + i * PAS_SORTS,
);
const COLONNES_SORTS = [
  ['Niv.', 40, 0],
  ['Nom', 54, 160],
  ['Temps', 220, 38],
  ['Portée', 262, 54],
  ['Composantes', 320, 76],
  ['Notes', 400, 160],
] as const;

// --- Page 1 : attaques -------------------------------------------------------------------
const Y_ATTAQUES = 526;
const LIGNES_ATTAQUES = [562, 576, 590, 604, 618, 632];
const COLONNES_ATTAQUES = [
  ['Attaque ou sort', 34, 190],
  ['Bonus', 246, 0],
  ['Dégâts et type', 274, 120],
  ['Notes', 400, 160],
] as const;

const positions = positionsCaracs();

/** Gabarit de la fiche maison : même format que la fiche officielle mesurée. */
export const gabaritFicheMaison: GabaritFiche5e = {
  format: 'gabarit-impression',
  version: 1,
  systeme: '5e-2024',
  description: 'fiche maison de Compagnon JdR (A4, 3 pages)',
  empreintes: [],
  blank: [],
  txt: {
    name: [0, MARGE + 6, 52, 13, 'l', 250],
    level: [0, 317, 54, 11, 'c'],
    xp: [0, 376, 52, 8, 'c', 58],
    ac: [0, 437, 55, 16, 'c'],
    bg: [0, MARGE + 6, 88, 8, 'l', 122],
    cls: [0, 170, 88, 8, 'l', 122],
    species: [0, 306, 88, 8, 'l', 122],
    sub: [0, 442, 88, 8, 'l', 119],
    ...Object.fromEntries(
      RANGEE_COMBAT.flatMap(([, cle, taille], i) =>
        cle
          ? [[cle, [0, MARGE + i * PAS_COMBAT + L_COMBAT / 2, Y_COMBAT + 30, taille, 'c', 46]]]
          : [],
      ),
    ),
    spAbility: [1, MARGE + 6, 66, 9, 'l', 138],
    spMod: [1, 217, 68, 12, 'c'],
    spDc: [1, 291, 68, 12, 'c'],
    spAtk: [1, 365, 68, 12, 'c'],
    align: [2, MARGE + 6, 52, 8, 'l', 250],
  },
  abil: positions.abil,
  scoreDy: 2,
  scoreX: {
    [String(X_COLONNE[0] + 40)]: X_COLONNE[0] + 140,
    [String(X_COLONNE[1] + 40)]: X_COLONNE[1] + 140,
  },
  saves: positions.saves,
  skills: positions.skills,
  colBox: X_COLONNE.map((x) => x + 10),
  colVal: X_COLONNE.map((x) => x + 24),
  attacks: {
    rows: LIGNES_ATTAQUES,
    x: [COLONNES_ATTAQUES[0][1], 250, COLONNES_ATTAQUES[2][1], COLONNES_ATTAQUES[3][1]],
    w: [COLONNES_ATTAQUES[0][2], 0, COLONNES_ATTAQUES[2][2], COLONNES_ATTAQUES[3][2]],
    size: 7,
  },
  boxes: {
    features: [0, [[378, 168, 183]], 514],
    spTraits: [0, [[34, 680, 170]], 804],
    feats: [0, [[220, 680, 170]], 804],
    weapons: [0, [[406, 708, 155]], 742],
    tools: [0, [[406, 764, 155]], 804],
    langs: [2, [[300, 50, 261]], 76],
    aspect: [2, [[34, 108, 250]], 244],
    equip: [2, [[34, 278, 250]], 724],
    story: [2, [[300, 108, 261]], 424],
    notes: [2, [[300, 458, 261]], 786],
  },
  armor: { lgt: [408, 680], med: [446, 680], hvy: [486, 680], shl: [526, 680] },
  shield: [489, 50],
  insp: [541.5, 50],
  slots: { p: 1, x: [446, 499, 552], y: [52, 64, 76] },
  coins: { p: 2, pc: 54, pa: 106, pe: 158, po: 210, pp: 262, y: 780 },
  spells: [{ p: 1, lines: traitsSorts }],
  spellCols: {
    x: COLONNES_SORTS.map(([, x]) => x),
    w: COLONNES_SORTS.map(([, , w]) => w),
    size: 7,
  },
};

/** Le dessin de la fiche maison : cadres, intitulés, cases et traits. */
export function decorFicheMaison(): InstructionImpression[] {
  const d: InstructionImpression[] = [];
  const intitule = (
    page: number,
    x: number,
    y: number,
    texte: string,
    taille = TAILLE_INTITULE,
    largeurMax?: number,
  ) =>
    d.push({
      type: 'texte',
      page,
      x,
      y,
      texte,
      taille,
      ...(largeurMax ? { largeurMax } : {}),
      alignement: 'gauche',
      gras: true,
      encre: 'impression',
    });
  const libelle = (page: number, x: number, y: number, texte: string, taille = 6.5) =>
    d.push({ type: 'texte', page, x, y, texte, taille, alignement: 'gauche', encre: 'impression' });
  const centre = (
    page: number,
    x: number,
    y: number,
    texte: string,
    taille = TAILLE_INTITULE,
    largeurMax?: number,
  ) =>
    d.push({
      type: 'texte',
      page,
      x,
      y,
      texte,
      taille,
      ...(largeurMax ? { largeurMax } : {}),
      alignement: 'centre',
      gras: true,
      encre: 'impression',
    });
  const cadre = (page: number, x: number, y: number, largeur: number, hauteur: number) =>
    d.push({ type: 'cadre', page, x, y, largeur, hauteur });
  /** Une boîte avec son intitulé en haut à gauche. */
  const boite = (page: number, x: number, y: number, l: number, h: number, titre: string) => {
    cadre(page, x, y, l, h);
    intitule(page, x + 5, y + 9, titre.toUpperCase(), TAILLE_INTITULE, l - 10);
  };
  /** Une case à cocher centrée sur (x, y). */
  const caseACocher = (page: number, x: number, y: number) =>
    d.push({ type: 'cadre', page, x: x - 3.5, y: y - 3.5, largeur: 7, hauteur: 7, epaisseur: 0.6 });
  const trait = (page: number, x1: number, y1: number, x2: number, y2: number) =>
    d.push({ type: 'trait', page, x1, y1, x2, y2, epaisseur: 0.3 });
  const piedDePage = (page: number) =>
    d.push({
      type: 'texte',
      page,
      x: A4.largeur / 2,
      y: 824,
      texte: `Fiche maison de Compagnon JdR, compatible avec la 5e édition (règles 2024) · page ${page + 1} sur 3`,
      taille: 6,
      alignement: 'centre',
      encre: 'discret',
    });

  // --- Page 1 : identité ---------------------------------------------------------------------
  boite(0, MARGE, 28, 262, 34, 'Nom du personnage');
  boite(0, 294, 28, 46, 34, 'Niveau');
  boite(0, 344, 28, 64, 34, 'Expérience');
  boite(0, 412, 28, 50, 34, 'CA');
  boite(0, 466, 28, 46, 34, 'Bouclier');
  caseACocher(0, ...gabaritFicheMaison.shield);
  boite(0, 516, 28, DROITE - 516, 34, 'Inspiration');
  caseACocher(0, ...gabaritFicheMaison.insp);
  (
    [
      ['Historique', MARGE, 132],
      ['Classe', 164, 132],
      ['Espèce', 300, 132],
      ['Sous-classe', 436, DROITE - 436],
    ] as const
  ).forEach(([titre, x, l]) => boite(0, x, 66, l, 28, titre));

  // --- Page 1 : combat -----------------------------------------------------------------------
  RANGEE_COMBAT.forEach(([titre], i) => {
    const x = MARGE + i * PAS_COMBAT;
    cadre(0, x, Y_COMBAT, L_COMBAT, H_COMBAT);
    centre(0, x + L_COMBAT / 2, Y_COMBAT + 9, titre.toUpperCase(), 4.5, L_COMBAT - 4);
  });

  // --- Page 1 : caractéristiques, sauvegardes, compétences ----------------------------------
  for (const { k, colonne, haut, bas } of positions.blocs) {
    const x0 = X_COLONNE[colonne]!;
    cadre(0, x0, haut, L_COLONNE, bas - haut);
    d.push({
      type: 'cadre',
      page: 0,
      x: x0,
      y: haut,
      largeur: L_COLONNE,
      hauteur: ENTETE_CARAC,
      fond: true,
    });
    intitule(0, x0 + 5, haut + 9, NOM_CARAC[k].toUpperCase(), 6);
    intitule(0, x0 + 124, haut + 9, 'SCORE');
    cadre(0, x0 + 125, haut + 14, 30, 16);
    const ligne = (haut: number, nom: string) => {
      caseACocher(0, gabaritFicheMaison.colBox[colonne]!, haut + 2);
      libelle(0, x0 + 36, haut + 4.5, nom);
      trait(0, x0 + 16, haut + 6.5, x0 + 32, haut + 6.5);
    };
    ligne(gabaritFicheMaison.saves[k][1], 'Sauvegarde');
    for (const c of competencesDe(k)) ligne(gabaritFicheMaison.skills[c]![1], NOM_COMPETENCE[c]);
  }

  // --- Page 1 : aptitudes de classe --------------------------------------------------------
  boite(0, 372, Y_CARACS, DROITE - 372, 374, 'Aptitudes de classe');

  // --- Page 1 : attaques -------------------------------------------------------------------
  boite(0, MARGE, Y_ATTAQUES, DROITE - MARGE, 124, 'Attaques et sorts mineurs');
  for (const [titre, x] of COLONNES_ATTAQUES) {
    if (titre === 'Bonus') centre(0, 250, 548, titre);
    else intitule(0, x, 548, titre);
  }
  for (const y of [551, ...LIGNES_ATTAQUES.map((l) => l + 3)])
    trait(0, MARGE + 4, y, DROITE - 4, y);

  // --- Page 1 : traits, dons, maîtrises -----------------------------------------------------
  boite(0, MARGE, 656, 182, BAS - 656, 'Traits d’espèce');
  boite(0, 214, 656, 182, BAS - 656, 'Dons');
  boite(0, 400, 656, DROITE - 400, BAS - 656, 'Maîtrises');
  (
    [
      ['lgt', 'Légères'],
      ['med', 'Interm.'],
      ['hvy', 'Lourdes'],
      ['shl', 'Boucliers'],
    ] as const
  ).forEach(([k, nom]) => {
    const [x, y] = gabaritFicheMaison.armor[k];
    caseACocher(0, x, y);
    libelle(0, x + 6, y + 2.5, nom, 5.5);
  });
  intitule(0, 406, 698, 'ARMES');
  intitule(0, 406, 754, 'OUTILS');

  // --- Page 2 : incantation ----------------------------------------------------------------
  boite(1, MARGE, 28, 150, 56, 'Caractéristique d’incantation');
  boite(1, 182, 28, 70, 56, 'Modificateur');
  boite(1, 256, 28, 70, 56, 'DD des sorts');
  boite(1, 330, 28, 70, 56, 'Attaque de sort');
  boite(1, 404, 28, DROITE - 404, 56, 'Emplacements de sorts');
  gabaritFicheMaison.slots.x.forEach((x, colonne) =>
    gabaritFicheMaison.slots.y.forEach((y, rang) => {
      const niveau = colonne * 3 + rang + 1;
      libelle(1, x - 38, y, niveau === 1 ? '1er niv.' : `${niveau}e niv.`, 6);
      trait(1, x - 10, y + 2, x + 10, y + 2);
    }),
  );

  // --- Page 2 : sorts ------------------------------------------------------------------------
  boite(1, MARGE, Y_SORTS, DROITE - MARGE, BAS - Y_SORTS, 'Sorts mineurs et sorts préparés');
  for (const [titre, x] of COLONNES_SORTS) {
    if (titre === 'Niv.') centre(1, x, 116, titre);
    else intitule(1, x, 116, titre);
  }
  for (const y of traitsSorts) trait(1, MARGE + 4, y, DROITE - 4, y);

  // --- Page 3 : histoire et équipement -----------------------------------------------------
  boite(2, MARGE, 28, 262, 52, 'Alignement');
  boite(2, 294, 28, DROITE - 294, 52, 'Langues');
  boite(2, MARGE, 86, 262, 164, 'Apparence');
  boite(2, 294, 86, DROITE - 294, 344, 'Histoire et personnalité');
  boite(2, MARGE, 256, 262, 474, 'Équipement');
  boite(2, 294, 436, DROITE - 294, BAS_PAGE_3 - 436, 'Notes');
  boite(2, MARGE, 736, 262, BAS_PAGE_3 - 736, 'Pièces');
  const pieces = gabaritFicheMaison.coins;
  (['pc', 'pa', 'pe', 'po', 'pp'] as const).forEach((p) => {
    centre(2, pieces[p], 756, p.toUpperCase(), 6);
    trait(2, pieces[p] - 16, pieces.y + 3, pieces[p] + 16, pieces.y + 3);
  });

  for (const page of [0, 1, 2]) piedDePage(page);
  // Mention d'attribution du SRD 5.2.1 (CC-BY-4.0), pour les noms de règles imprimés.
  d.push({
    type: 'zone',
    page: 2,
    colonnes: [{ x: MARGE, y: 804, largeur: DROITE - MARGE }],
    basY: 816,
    texte: manifeste5e.licence.attribution,
    taille: 5,
    tailleMin: 4,
    encre: 'discret',
  });
  return d;
}

/** Le plan complet de la fiche maison : son dessin, puis les valeurs du personnage. */
export function planFicheMaison(valeurs: ValeursFiche5e): PlanImpression {
  return {
    pages: 3,
    format: A4,
    instructions: [...decorFicheMaison(), ...planFiche(valeurs, gabaritFicheMaison)],
  };
}
