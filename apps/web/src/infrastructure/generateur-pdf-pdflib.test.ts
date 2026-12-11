/**
 * Impression, en CI : la fiche officielle n'est pas dans le dépôt. Le test crée une fiche
 * vierge factice de 3 pages A4 avec pdf-lib, la remplit, puis relit le PDF obtenu pour
 * vérifier chaque texte et sa position (section « Tests de non-régression » de la v0.2).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  decalerPlan,
  POINTS_PAR_MM,
  type Personnage,
  type PlanImpression,
} from '@compagnon/moteur';
import {
  COMPTEURS_5E,
  FICHE_AIDEDD,
  migrerDepuisPrototype,
  systeme5e,
} from '@compagnon/pack-5e-srd';
import exportPrototype from '../../../../packages/packs/5e-srd/src/personnage/exemples/export-prototype.json';
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFRawStream, decodePDFRawStream } from 'pdf-lib';
import { creerGenerateurPdfLib, nettoyer } from './generateur-pdf-pdflib.ts';
import { policeCaveat } from './police-caveat.ts';

const A4 = [595.32, 841.92] as const;
const generateur = creerGenerateurPdfLib();
const impression = systeme5e.impression!;
let aldric: Personnage;

/** Une fiche vierge factice : 3 pages A4 vides. */
async function ficheFactice(pages = 3): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  for (let i = 0; i < pages; i++) pdf.addPage([...A4]);
  return pdf.save();
}

interface TexteLu {
  readonly page: number;
  readonly x: number;
  /** Depuis le haut de la page, comme dans le gabarit. */
  readonly y: number;
  readonly taille: number;
  readonly texte: string;
}

/** Relit les textes écrits par pdf-lib : position, taille et contenu. */
async function lireTextes(octets: Uint8Array): Promise<TexteLu[]> {
  const pdf = await PDFDocument.load(octets);
  const lus: TexteLu[] = [];
  pdf.getPages().forEach((page, numero) => {
    const contenus = page.node.Contents();
    const flux =
      contenus instanceof PDFArray
        ? contenus.asArray().map((r) => pdf.context.lookup(r))
        : [contenus];
    for (const f of flux) {
      if (!(f instanceof PDFRawStream)) continue;
      const source = Buffer.from(decodePDFRawStream(f).decode()).toString('latin1');
      const motif = /\/\S+ ([\d.]+) Tf[\s\S]*?1 0 0 1 (-?[\d.]+) (-?[\d.]+) Tm\s*<([0-9A-F]*)> Tj/g;
      for (const m of source.matchAll(motif))
        lus.push({
          page: numero,
          taille: Number(m[1]),
          x: Number(m[2]),
          y: page.getHeight() - Number(m[3]),
          texte: new TextDecoder('windows-1252').decode(Buffer.from(m[4]!, 'hex')),
        });
    }
  });
  return lus;
}

const trouver = (lus: TexteLu[], texte: string) => lus.filter((t) => t.texte === texte);

async function planOfficiel(personnage = aldric): Promise<PlanImpression> {
  const plan = await impression.planFicheOfficielle(personnage, FICHE_AIDEDD, { packsPerso: [] });
  if (!plan.ok) throw new Error(plan.erreur);
  return plan.valeur;
}

beforeAll(() => {
  const migre = migrerDepuisPrototype(exportPrototype[0], new Date('2026-12-11T10:00:00Z'));
  if (!migre.ok) throw new Error(migre.erreur);
  aldric = migre.valeur.personnage;
});

describe('générateur PDF (pdf-lib)', () => {
  it('compte les pages d’une fiche, refuse ce qui n’est pas un PDF', async () => {
    expect(await generateur.compterPages(await ficheFactice(2))).toEqual({ ok: true, valeur: 2 });
    expect(await generateur.compterPages(new TextEncoder().encode('pas un pdf'))).toEqual({
      ok: false,
      erreur: 'Ce fichier n’est pas un PDF lisible.',
    });
  });

  it('remplit la fiche fournie : chaque champ reçoit le bon texte, à la bonne position', async () => {
    const plan = await planOfficiel();
    const pdf = await generateur.dessiner(plan, { fond: await ficheFactice(), titre: 'Fiche' });
    const lus = await lireTextes(pdf);
    expect(await generateur.compterPages(pdf)).toEqual({ ok: true, valeur: 3 });

    // Chaque texte d'une ligne du plan se retrouve dans le PDF, sur sa page et sa ligne.
    for (const i of plan.instructions) {
      if (i.type !== 'texte') continue;
      const attendu = nettoyer(i.texte);
      const ecrits = lus.filter((t) => t.page === i.page && Math.abs(t.y - i.y) < 0.01);
      expect(
        ecrits.some((t) => t.texte === attendu || t.texte.endsWith('…')),
        `${i.texte} en page ${i.page}, y ${i.y}`,
      ).toBe(true);
    }
    // Quelques positions exactes du gabarit mesuré.
    expect(trouver(lus, 'Sire Aldric')).toEqual([
      { page: 0, x: 36.4, y: expect.closeTo(33, 5), taille: 14, texte: 'Sire Aldric' },
    ]);
    const ca = trouver(lus, '19')[0]!;
    expect(ca.page).toBe(0);
    expect(ca.y).toBeCloseTo(65.2, 5);
    expect(ca.x).toBeLessThan(334.9); // centré sur 334,9
    expect(trouver(lus, 'Charisme')[0]).toMatchObject({ page: 1, x: 28.9 });
    // Le signe moins devient un tiret : la police standard ne connaît pas « − ».
    expect(lus.some((t) => t.texte === '-1')).toBe(true);
    // Les cases cochées et les textes longs (aptitudes en colonnes) sont écrits.
    expect(trouver(lus, 'X').length).toBeGreaterThan(5);
    expect(lus.some((t) => t.texte.startsWith('Imposition des mains'))).toBe(true);
  });

  it('le décalage déplace bien tout', async () => {
    const fond = await ficheFactice();
    const sans = await lireTextes(
      await generateur.dessiner(await planOfficiel(), { fond, titre: 'F' }),
    );
    const decale = await lireTextes(
      await generateur.dessiner(decalerPlan(await planOfficiel(), { x: 5, y: -3 }), {
        fond,
        titre: 'F',
      }),
    );
    expect(decale).toHaveLength(sans.length);
    decale.forEach((t, i) => {
      expect(t.texte).toBe(sans[i]!.texte);
      expect(t.x - sans[i]!.x).toBeCloseTo(5 * POINTS_PAR_MM, 3);
      expect(t.y - sans[i]!.y).toBeCloseTo(-3 * POINTS_PAR_MM, 3);
    });
  });

  it('les PV actuels restent vides', async () => {
    const blesse = { ...aldric, compteurs: { ...aldric.compteurs, [COMPTEURS_5E.pv]: 37 } };
    const officielle = await lireTextes(
      await generateur.dessiner(await planOfficiel(blesse), {
        fond: await ficheFactice(),
        titre: 'F',
      }),
    );
    expect(trouver(officielle, '37')).toEqual([]);
    const maison = await impression.planFicheMaison(blesse, { packsPerso: [] });
    if (!maison.ok) throw new Error(maison.erreur);
    expect(
      trouver(await lireTextes(await generateur.dessiner(maison.valeur, { titre: 'F' })), '37'),
    ).toEqual([]);
  });

  it('dessine la fiche maison sur 3 pages A4 neuves', async () => {
    const plan = await impression.planFicheMaison(aldric, { packsPerso: [] });
    if (!plan.ok) throw new Error(plan.erreur);
    const octets = await generateur.dessiner(plan.valeur, { titre: 'Fiche de Sire Aldric' });
    const pdf = await PDFDocument.load(octets);
    expect(pdf.getPageCount()).toBe(3);
    expect(pdf.getPage(0).getSize().width).toBeCloseTo(595.28, 1);
    expect(pdf.getTitle()).toBe('Fiche de Sire Aldric');
    const lus = await lireTextes(octets);
    expect(trouver(lus, 'Sire Aldric')[0]?.page).toBe(0);
    expect(trouver(lus, 'FORCE')[0]?.page).toBe(0);
    expect(lus.some((t) => t.page === 1 && t.texte === 'Châtiment divin')).toBe(true);
    expect(lus.some((t) => t.page === 2 && t.texte.includes('SRD 5.2.1'))).toBe(true);
  });

  it('coupe un texte trop long avec « … » et fait couler les zones', async () => {
    const plan: PlanImpression = {
      pages: 1,
      format: { largeur: A4[0], hauteur: A4[1] },
      instructions: [
        {
          type: 'texte',
          page: 0,
          x: 10,
          y: 20,
          texte: 'Un nom beaucoup trop long pour sa case',
          taille: 10,
          alignement: 'gauche',
          largeurMax: 40,
        },
        {
          type: 'zone',
          page: 0,
          colonnes: [
            { x: 10, y: 100, largeur: 60 },
            { x: 100, y: 100, largeur: 60 },
          ],
          basY: 110,
          texte: 'un deux trois quatre cinq six sept huit neuf dix onze douze\nfin',
          taille: 7,
          tailleMin: 5,
        },
        { type: 'zone', page: 0, colonnes: [], basY: 0, texte: 'rien', taille: 7, tailleMin: 5 },
        { type: 'texte', page: 5, x: 0, y: 0, texte: 'hors page', taille: 7, alignement: 'gauche' },
        { type: 'texte', page: 0, x: 0, y: 0, texte: '   ', taille: 7, alignement: 'gauche' },
      ],
    };
    const lus = await lireTextes(await generateur.dessiner(plan, { titre: 'T' }));
    const nom = lus.find((t) => t.y === 20)!;
    expect(nom.texte.endsWith('…')).toBe(true);
    expect(nom.taille).toBeLessThan(10);
    const zone = lus.filter((t) => t.y >= 100);
    expect(zone.some((t) => t.x === 100)).toBe(true); // deuxième colonne utilisée
    expect(zone.map((t) => t.texte).join(' ')).toContain('un deux');
    expect(lus.some((t) => t.texte === 'hors page')).toBe(false);
  });
});

/**
 * Impression, en local : avec la vraie fiche vierge d'Hugo (jamais versionnée), si elle est
 * là, le test produit `fiche-remplie-test.pdf` (ignoré par Git) pour un contrôle à l'œil.
 * C'est l'équivalent de `prototype/tests/check8.py`.
 */
const VRAIE_FICHE = resolve(__dirname, '../../../../fiches-vierges/fiche-dnd2024.pdf');

describe.skipIf(!existsSync(VRAIE_FICHE))('impression sur la vraie fiche vierge', () => {
  it('produit fiche-remplie-test.pdf', async () => {
    // Comme dans l'appli : les valeurs en Caveat.
    const octets = await creerGenerateurPdfLib(policeCaveat('/', servir)).dessiner(
      await planOfficiel(),
      {
        fond: new Uint8Array(readFileSync(VRAIE_FICHE)),
        titre: 'Fiche de Sire Aldric',
      },
    );
    writeFileSync(resolve(__dirname, '../../../../fiche-remplie-test.pdf'), octets);
    expect(await generateur.compterPages(octets)).toEqual({ ok: true, valeur: 3 });
  });
});

describe('nettoyer', () => {
  it('garde ce que la police sait écrire', () => {
    expect(nettoyer('−1 – Épée 15 200 🎲')).toBe('-1 - Épée 15 200 ');
  });
});

const dossier = resolve(__dirname, '../../public/');
/** Simule le serveur : lit les fichiers de `public/`. */
const servir: typeof fetch = async (url) => {
  const chemin = resolve(dossier, String(url).replace(/^\//, ''));
  if (!existsSync(chemin)) return new Response(null, { status: 404 });
  return new Response(readFileSync(chemin));
};

describe('police d’écriture Caveat', () => {
  it('écrit les valeurs en Caveat, et garde Helvetica pour les croix', async () => {
    const octets = await creerGenerateurPdfLib(policeCaveat('/', servir)).dessiner(
      await planOfficiel(),
      { fond: await ficheFactice(3), titre: 'Fiche de Sire Aldric' },
    );
    const pdf = await PDFDocument.load(octets);
    const polices = pdf.context
      .enumerateIndirectObjects()
      .map(([, objet]) => objet)
      .filter((objet): objet is PDFDict => objet instanceof PDFDict)
      .filter((d) => d.get(PDFName.of('Type')) === PDFName.of('Font'))
      .map((d) => String(d.get(PDFName.of('BaseFont'))));
    expect(polices.some((n) => n.includes('Caveat-Regular'))).toBe(true);
    expect(polices.some((n) => n.includes('Caveat-Bold'))).toBe(true);
    expect(polices).toContain('/Helvetica-Bold');
  });

  it('imprime quand même en Helvetica si la police manque', async () => {
    const generateur404 = creerGenerateurPdfLib(
      policeCaveat('/', async () => new Response(null, { status: 404 })),
    );
    const octets = await generateur404.dessiner(await planOfficiel(), {
      fond: await ficheFactice(3),
      titre: 'Fiche de Sire Aldric',
    });
    expect(trouver(await lireTextes(octets), 'Sire Aldric')).toHaveLength(1);
  });
});
