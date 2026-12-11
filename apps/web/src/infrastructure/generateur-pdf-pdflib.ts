/**
 * Adaptateur : exécute un plan d'impression avec pdf-lib.
 *
 * C'est la partie « dessin » de `fillSheet()` du prototype : valeurs dans une police
 * d'écriture intégrée (Caveat dans l'appli, Helvetica à défaut), encre bleu stylo, croix dans les cases, textes qui rapetissent puis se coupent
 * avec « … », textes longs qui reviennent à la ligne et passent de colonne en colonne.
 *
 * pdf-lib n'est chargé qu'à la première impression (`import()`), pour ne pas alourdir
 * l'ouverture de l'appli ; le service worker le garde ensuite pour le hors ligne.
 */
import { echec, succes, type InstructionImpression, type PlanImpression } from '@compagnon/moteur';
import type { PDFDocument, PDFFont, PDFPage, RGB } from 'pdf-lib';
import type { GenerateurPdf } from '../application/ports/impression.ts';

const chargerPdfLib = () => import('pdf-lib');

/**
 * Garde les caractères que la police standard sait écrire (WinAnsi) : le signe moins et
 * les espaces fines deviennent leurs équivalents simples, le reste disparaît.
 */
export function nettoyer(texte: string): string {
  return texte
    .replace(/[\u2212\u2013]/g, '-')
    .replace(/[\u00a0\u202f\u2009]/g, ' ')
    .replace(/[^\n\x20-\x7E\xA0-\xFF€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•—˜™š›œžŸ]/g, '');
}

/** Coupe le texte avec « … » jusqu'à ce qu'il tienne dans la largeur. */
function couper(texte: string, police: PDFFont, taille: number, largeur: number): string {
  let t = texte;
  while (t.length > 1 && police.widthOfTextAtSize(t, taille) > largeur) t = `${t.slice(0, -2)}…`;
  return t;
}

/** Découpe un texte en lignes qui tiennent dans la largeur ; les \n sont respectés. */
export function decouperLignes(
  texte: string,
  police: PDFFont,
  taille: number,
  largeur: number,
): string[] {
  const lignes: string[] = [];
  for (const paragraphe of texte.split('\n')) {
    let ligne = '';
    for (const mot of paragraphe.split(/\s+/).filter(Boolean)) {
      const essai = ligne ? `${ligne} ${mot}` : mot;
      if (police.widthOfTextAtSize(essai, taille) <= largeur) ligne = essai;
      else {
        if (ligne) lignes.push(ligne);
        ligne = couper(mot, police, taille, largeur);
      }
    }
    if (ligne) lignes.push(ligne);
  }
  return lignes;
}

/**
 * Police d'écriture intégrée au PDF (fichier TrueType), à la place d'Helvetica. `echelle`
 * corrige la taille : une police manuscrite paraît plus petite à taille égale.
 */
export interface PoliceEcriture {
  readonly normale: () => Promise<Uint8Array>;
  readonly grasse?: () => Promise<Uint8Array>;
  readonly echelle?: number;
}

/**
 * Sans sous-ensemble ni substitutions contextuelles : pdf-lib perd sinon des lettres ou laisse
 * des trous dans les mots avec les polices manuscrites (variantes de lettres « calt »).
 */
const OPTIONS_POLICE = {
  subset: false,
  features: { liga: false, clig: false, dlig: false, calt: false, rlig: false },
};

export function creerGenerateurPdfLib(police?: PoliceEcriture): GenerateurPdf {
  return {
    async compterPages(octets) {
      const { PDFDocument } = await chargerPdfLib();
      try {
        const pdf = await PDFDocument.load(octets, { ignoreEncryption: true });
        return succes(pdf.getPageCount());
      } catch {
        return echec('Ce fichier n’est pas un PDF lisible.');
      }
    },

    async dessiner(plan, options) {
      const { PDFDocument, StandardFonts, rgb } = await chargerPdfLib();
      const pdf = options.fond
        ? await PDFDocument.load(options.fond, { ignoreEncryption: true })
        : await PDFDocument.create();
      if (!options.fond)
        for (let i = 0; i < plan.pages; i++)
          pdf.addPage([plan.format.largeur, plan.format.hauteur]);
      pdf.setTitle(options.titre);
      pdf.setProducer('Compagnon JdR');
      pdf.setCreator('Compagnon JdR');

      // Helvetica reste la police « imprimée » (intitulés de la fiche maison, lettres C, R, M,
      // croix) ; la police d'écriture sert à l'encre stylo, c'est-à-dire aux valeurs.
      const imprimee = {
        imprimee: await pdf.embedFont(StandardFonts.Helvetica),
        imprimeeGrasse: await pdf.embedFont(StandardFonts.HelveticaBold),
      };
      const integree = police ? await integrerPolice(pdf, police) : null;
      const polices: Outils['polices'] = integree
        ? { ...integree, ...imprimee }
        : {
            normale: imprimee.imprimee,
            grasse: imprimee.imprimeeGrasse,
            echelle: 1,
            ...imprimee,
          };
      const encres: Record<string, RGB> = {
        stylo: rgb(0.07, 0.15, 0.55),
        impression: rgb(0.1, 0.1, 0.12),
        discret: rgb(0.45, 0.45, 0.5),
      };
      const blanc = rgb(1, 1, 1);
      const fond = rgb(0.92, 0.93, 0.96);
      dessinerPlan(pdf.getPages(), plan, { polices, encres, blanc, fond });
      return pdf.save();
    },
  };
}

/**
 * Intègre la police d'écriture. Si elle ne se charge pas (hors ligne avant la première mise
 * en cache, fichier abîmé), l'impression continue en Helvetica plutôt que d'échouer.
 */
async function integrerPolice(
  pdf: PDFDocument,
  police: PoliceEcriture,
): Promise<Pick<Outils['polices'], 'normale' | 'grasse' | 'echelle'> | null> {
  try {
    const { default: fontkit } = await import('@pdf-lib/fontkit');
    pdf.registerFontkit(fontkit);
    const normale = await pdf.embedFont(await police.normale(), OPTIONS_POLICE);
    const grasse = police.grasse
      ? await pdf.embedFont(await police.grasse(), OPTIONS_POLICE)
      : normale;
    return { normale, grasse, echelle: police.echelle ?? 1 };
  } catch {
    return null;
  }
}

interface Outils {
  readonly polices: {
    readonly normale: PDFFont;
    readonly grasse: PDFFont;
    /** Multiplie les tailles des textes à l'encre stylo (police intégrée). */
    readonly echelle: number;
    readonly imprimee: PDFFont;
    readonly imprimeeGrasse: PDFFont;
  };
  readonly encres: Readonly<Record<string, RGB>>;
  readonly blanc: RGB;
  readonly fond: RGB;
}

function dessinerPlan(pages: PDFPage[], plan: PlanImpression, outils: Outils): void {
  const { polices, encres } = outils;
  /** Les coordonnées du plan partent du haut de la page ; celles du PDF, du bas. */
  const versY = (page: PDFPage, y: number) => page.getHeight() - y;

  const ecrire = (
    page: PDFPage,
    x: number,
    y: number,
    brut: string,
    tailleDepart: number,
    options: {
      alignement?: 'gauche' | 'centre';
      largeurMax?: number;
      gras?: boolean;
      encre?: string;
    } = {},
  ) => {
    const stylo = (options.encre ?? 'stylo') === 'stylo';
    const police = stylo
      ? options.gras
        ? polices.grasse
        : polices.normale
      : options.gras
        ? polices.imprimeeGrasse
        : polices.imprimee;
    let texte = nettoyer(brut).replace(/\n/g, ' ').trim();
    if (!texte) return;
    let taille = tailleDepart * (stylo ? polices.echelle : 1);
    const { largeurMax } = options;
    if (largeurMax) {
      const tailleMin = Math.max(4.5, taille * 0.75);
      while (taille > tailleMin && police.widthOfTextAtSize(texte, taille) > largeurMax)
        taille -= 0.25;
      texte = couper(texte, police, taille, largeurMax);
    }
    const largeur = police.widthOfTextAtSize(texte, taille);
    page.drawText(texte, {
      x: options.alignement === 'centre' ? x - largeur / 2 : x,
      y: versY(page, y),
      size: taille,
      font: police,
      color: encres[options.encre ?? 'stylo'],
    });
  };

  const executer = (page: PDFPage, i: InstructionImpression) => {
    switch (i.type) {
      case 'masque':
        page.drawRectangle({
          x: i.x,
          y: versY(page, i.y + i.hauteur),
          width: i.largeur,
          height: i.hauteur,
          color: outils.blanc,
        });
        return;
      case 'texte':
        ecrire(page, i.x, i.y, i.texte, i.taille, i);
        return;
      case 'croix':
        // Comme le prototype : un « X » gras, centré sur la case.
        page.drawText('X', {
          x: i.x - 2.4,
          y: versY(page, i.y + 2.5),
          size: 7.5,
          font: polices.imprimeeGrasse,
          color: encres['stylo'],
        });
        return;
      case 'cadre':
        page.drawRectangle({
          x: i.x,
          y: versY(page, i.y + i.hauteur),
          width: i.largeur,
          height: i.hauteur,
          borderColor: encres['impression'],
          borderWidth: i.epaisseur ?? 0.8,
          ...(i.fond ? { color: outils.fond } : {}),
        });
        return;
      case 'trait':
        page.drawLine({
          start: { x: i.x1, y: versY(page, i.y1) },
          end: { x: i.x2, y: versY(page, i.y2) },
          thickness: i.epaisseur ?? 0.5,
          color: encres['discret'],
        });
        return;
      case 'zone': {
        const premiere = i.colonnes[0];
        if (!premiere || !i.texte.trim()) return;
        const texte = nettoyer(i.texte);
        // Rapetisse d'un demi-point à la fois jusqu'à ce que tout tienne.
        const stylo = (i.encre ?? 'stylo') === 'stylo';
        const police = stylo ? polices.normale : polices.imprimee;
        const echelle = stylo ? polices.echelle : 1;
        let taille = i.taille * echelle;
        const tailleMin = i.tailleMin * echelle;
        let lignes: string[];
        for (;;) {
          lignes = decouperLignes(texte, police, taille, premiere.largeur);
          const interligne = taille * (i.interligne ?? 1.3);
          const capacite = i.colonnes.reduce(
            (n, c) => n + Math.floor((i.basY - c.y) / interligne) + 1,
            0,
          );
          if (lignes.length <= capacite || taille <= tailleMin) break;
          taille = Math.max(tailleMin, taille - 0.5);
        }
        const interligne = taille * (i.interligne ?? 1.3);
        let colonne = 0;
        let y = premiere.y;
        for (const ligne of lignes) {
          if (y > i.basY + 0.01) {
            colonne++;
            const suivante = i.colonnes[colonne];
            if (!suivante) break;
            y = suivante.y;
          }
          const c = i.colonnes[colonne]!;
          ecrire(page, c.x, y, ligne, taille / echelle, { largeurMax: c.largeur, encre: i.encre });
          y += interligne;
        }
        return;
      }
    }
  };

  for (const instruction of plan.instructions) {
    const page = pages[instruction.page];
    if (page) executer(page, instruction);
  }
}
