/**
 * Plan de remplissage d'une fiche 5e : où écrire chaque valeur, selon un gabarit.
 *
 * C'est la partie « positions » de `fillSheet()` du prototype. Le dessin lui-même (police,
 * rapetissement, retour à la ligne, colonnes) est fait par l'appli, qui exécute le plan
 * avec pdf-lib. Le même code sert à la fiche officielle fournie et à la fiche maison.
 */
import type { InstructionImpression, InstructionTexte } from '@compagnon/moteur';
import { CODES_CARACS, type CodeCompetence } from '../fiche/calculer-fiche.ts';
import { CHAMPS_TEXTE, type GabaritFiche5e, type Zone } from './gabarit.ts';
import { PIECES, type ValeursFiche5e } from './donnees-fiche.ts';

/** Taille de départ des zones de texte long (elles rapetissent jusqu'à 5 pt). */
const TAILLE_ZONE: Readonly<Record<Zone, number>> = {
  features: 7,
  spTraits: 6.5,
  feats: 6.5,
  weapons: 6.5,
  tools: 6.5,
  aspect: 6.5,
  story: 6.5,
  langs: 6.5,
  equip: 6.5,
  notes: 6.5,
};
const TAILLE_MIN_ZONE = 5;

/** Ordre des zones : celui du prototype, page 1 puis pages suivantes. */
const ORDRE_ZONES: readonly Zone[] = [
  'features',
  'spTraits',
  'feats',
  'weapons',
  'tools',
  'aspect',
  'story',
  'langs',
  'equip',
  'notes',
];

/** Lettres des cases d'un sort : concentration, rituel, matériel. */
const LETTRES_MARQUES = ['C', 'R', 'M'] as const;
/** Demi-diagonale d'une case en losange, en points. */
const DEMI_LOSANGE = 3;

/** Un losange vide centré en (x, y), fait de quatre traits. */
function losange(page: number, x: number, y: number): InstructionImpression[] {
  const d = DEMI_LOSANGE;
  const sommets = [
    [x, y - d],
    [x + d, y],
    [x, y + d],
    [x - d, y],
  ] as const;
  return sommets.map(([x1, y1], i) => {
    const [x2, y2] = sommets[(i + 1) % 4]!;
    return { type: 'trait', page, x1, y1, x2, y2, epaisseur: 0.6 };
  });
}

/**
 * Lit les composantes écrites par `donneesFiche` (« C · R · V,S,M ») :
 * [concentration, rituel, composante matérielle].
 */
export function lireComposantes(texte: string): [boolean, boolean, boolean] {
  const parties = texte.split(' · ');
  const vsm = parties.find((p) => p !== 'C' && p !== 'R') ?? '';
  return [parties.includes('C'), parties.includes('R'), vsm.split(',').includes('M')];
}

/** Les valeurs d'une ligne : celles de `ValeursFiche5e` qui sont du texte. */
type TexteDe = Pick<ValeursFiche5e, (typeof CHAMPS_TEXTE)[number]>;

export function planFiche(
  valeurs: ValeursFiche5e,
  gabarit: GabaritFiche5e,
): InstructionImpression[] {
  const plan: InstructionImpression[] = [];
  const texte = (
    page: number,
    x: number,
    y: number,
    contenu: string,
    taille: number,
    alignement: 'l' | 'c',
    largeurMax?: number,
    gras?: boolean,
  ) => {
    if (!contenu) return;
    const t: InstructionTexte = {
      type: 'texte',
      page,
      x,
      y,
      texte: contenu,
      taille,
      alignement: alignement === 'c' ? 'centre' : 'gauche',
      ...(largeurMax ? { largeurMax } : {}),
      ...(gras ? { gras } : {}),
    };
    plan.push(t);
  };
  const croix = (page: number, x: number, y: number) => plan.push({ type: 'croix', page, x, y });

  // Masques blancs d'abord : les valeurs s'écrivent par-dessus.
  for (const [page, x, y, largeur, hauteur] of gabarit.blank)
    plan.push({ type: 'masque', page, x, y, largeur, hauteur });

  for (const cle of CHAMPS_TEXTE) {
    const champ = gabarit.txt[cle];
    if (!champ) continue;
    const [page, x, y, taille, alignement, largeurMax] = champ;
    texte(page, x, y, (valeurs as TexteDe)[cle], taille, alignement, largeurMax, cle === 'name');
  }
  if (valeurs.shield) croix(0, ...gabarit.shield);
  if (valeurs.insp) croix(0, ...gabarit.insp);

  // Caractéristiques : le modificateur en grand, le score en dessous.
  for (const k of CODES_CARACS) {
    const [cx, cy] = gabarit.abil[k];
    texte(0, cx, cy + 5, valeurs.abil[k].mod, 14, 'c', undefined, true);
    const xScore = gabarit.scoreX[String(cx)];
    if (xScore !== undefined) texte(0, xScore, cy + gabarit.scoreDy, valeurs.abil[k].score, 9, 'c');
  }

  // Sauvegardes et compétences : la case de maîtrise, puis le bonus.
  const ligne = (colonne: number, haut: number, v: { p: boolean; v: string }) => {
    const xCase = gabarit.colBox[colonne];
    const xValeur = gabarit.colVal[colonne];
    if (v.p && xCase !== undefined) croix(0, xCase, haut + 2);
    if (xValeur !== undefined) texte(0, xValeur, haut + 4.5, v.v, 7, 'c');
  };
  for (const k of CODES_CARACS) ligne(...gabarit.saves[k], valeurs.saves[k]);
  for (const [k, position] of Object.entries(gabarit.skills))
    if (position) ligne(...position, valeurs.skills[k as CodeCompetence]);

  // Attaques : nom, bonus (centré), dégâts, notes.
  const at = gabarit.attacks;
  valeurs.attacks.forEach((attaque, i) => {
    const y = at.rows[i];
    if (y === undefined) return;
    attaque.forEach((t, j) => texte(0, at.x[j]!, y, t, at.size, j === 1 ? 'c' : 'l', at.w[j]));
  });

  for (const [k, vrai] of Object.entries(valeurs.armor))
    if (vrai) croix(0, ...gabarit.armor[k as keyof typeof gabarit.armor]);

  // Emplacements de sorts : 3 colonnes de 3 niveaux.
  valeurs.slots.forEach((n, i) => {
    const x = gabarit.slots.x[Math.floor(i / 3)];
    const y = gabarit.slots.y[i % 3];
    if (n && x !== undefined && y !== undefined) texte(gabarit.slots.p, x, y, String(n), 7, 'c');
  });

  // Tableau des sorts : une ligne sous chaque trait horizontal, sur une ou plusieurs pages.
  const lignes = gabarit.spells.flatMap((t) => t.lines.slice(1).map((y) => [t.p, y] as const));
  const cols = gabarit.spellCols;
  const marques = gabarit.spellMarques;
  if (marques?.dessiner)
    for (const [page, trait] of lignes)
      marques.x.forEach((x, j) => {
        const y = trait + marques.dy;
        plan.push(...losange(page, x, y));
        plan.push({
          type: 'texte',
          page,
          x: x + 4.2,
          y: y + 2,
          texte: LETTRES_MARQUES[j]!,
          taille: 5.5,
          alignement: 'gauche',
          encre: 'discret',
        });
      });
  valeurs.spells.slice(0, lignes.length).forEach((sort, i) => {
    const [page, trait] = lignes[i]!;
    sort.forEach((t, j) => {
      const x = cols.x[j];
      if (x !== null && x !== undefined)
        texte(page, x, trait - 4.5, t, cols.size, j === 0 ? 'c' : 'l', cols.w[j]);
    });
    if (marques)
      lireComposantes(sort[4]).forEach((coche, j) => {
        if (coche) croix(page, marques.x[j]!, trait + marques.dy);
      });
  });

  // Textes longs, en colonnes.
  for (const k of ORDRE_ZONES) {
    const contenu = valeurs[k];
    if (!contenu) continue;
    const [page, colonnes, basY] = gabarit.boxes[k];
    plan.push({
      type: 'zone',
      page,
      colonnes: colonnes.map(([x, y, largeur]) => ({ x, y, largeur })),
      basY,
      texte: contenu,
      taille: TAILLE_ZONE[k],
      tailleMin: TAILLE_MIN_ZONE,
      // Les capacités de classe sont aérées : une ligne par capacité, plus facile à relire.
      ...(k === 'features' ? { interligne: 1.7 } : {}),
    });
  }

  for (const p of PIECES)
    texte(gabarit.coins.p, gabarit.coins[p], gabarit.coins.y, valeurs.coins[p], 8, 'c');

  return plan;
}
