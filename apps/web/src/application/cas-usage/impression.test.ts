import {
  echec,
  succes,
  validerPersonnage,
  type Decalage,
  type Personnage,
  type PlanImpression,
  type SystemeDeJeu,
} from '@compagnon/moteur';
import { beforeEach, describe, expect, it } from 'vitest';
import type { DepotFichesVierges, FicheVierge, GenerateurPdf } from '../ports/impression.ts';
import { creerServicesImpression, nomFichierFiche } from './impression.ts';

const manifeste = {
  id: 'test',
  version: '1.0.0',
  nom: 'Système de test',
  description: '',
  licence: { nom: 'MIT', url: '', attribution: '' },
  origine: 'livre-avec-appli' as const,
};

/** Un plan d'une instruction, qui dit pour qui et sur quelle fiche il a été fait. */
const planPour = (texte: string): PlanImpression => ({
  pages: 3,
  format: { largeur: 100, hauteur: 100 },
  instructions: [{ type: 'texte', page: 0, x: 10, y: 20, texte, taille: 8, alignement: 'gauche' }],
});

const contextesRecus: unknown[] = [];
const systeme: SystemeDeJeu = {
  manifeste,
  impression: {
    fichesOfficielles: [
      { id: 'officielle', nom: 'fiche officielle A4', pages: 3, empreintes: ['abc'] },
      { id: 'autre', nom: 'autre fiche', pages: 3, empreintes: ['def'] },
    ],
    async planFicheOfficielle(p, ficheId, contexte) {
      contextesRecus.push(contexte);
      return p.nom === 'Cassé' ? echec('plan impossible') : succes(planPour(`${p.nom}/${ficheId}`));
    },
    async planFicheMaison(p) {
      return p.nom === 'Cassé' ? echec('plan impossible') : succes(planPour(`${p.nom}/maison`));
    },
  },
};
const sansImpression: SystemeDeJeu = { manifeste: { ...manifeste, id: 'muet' } };
const maisonSeule: SystemeDeJeu = {
  manifeste: { ...manifeste, id: 'maison' },
  impression: { ...systeme.impression!, fichesOfficielles: [] },
};

const personnage = (id: string, nom: string, packId = 'test'): Personnage => {
  const p = validerPersonnage({
    schemaVersion: 2,
    id,
    packId,
    packVersion: '1.0.0',
    nom,
    choix: {},
    compteurs: {},
    effetsActifs: [],
    etats: [],
    inventaire: [],
    notes: '',
    majLe: '2026-12-11T10:00:00.000Z',
  });
  if (!p.ok) throw new Error(p.erreur);
  return p.valeur;
};
const personnages = new Map(
  [
    personnage('aldric', 'Sire Aldric'),
    personnage('casse', 'Cassé'),
    personnage('muet', 'Muet', 'muet'),
  ].map((p) => [p.id, p]),
);

/** PDF factice : le « PDF » d'une fiche vierge est le texte « pdf:<pages> ». */
const dessins: { plan: PlanImpression; fond?: Uint8Array; titre: string }[] = [];
const pdf: GenerateurPdf = {
  async compterPages(octets) {
    const texte = new TextDecoder().decode(octets);
    const pages = /^pdf:(\d+)$/.exec(texte)?.[1];
    return pages ? succes(Number(pages)) : echec('Ce fichier n’est pas un PDF lisible.');
  },
  async dessiner(plan, options) {
    if (options.fond && new TextDecoder().decode(options.fond) === 'pdf:abime')
      throw new Error('abîmé');
    dessins.push({ plan, ...options });
    return new TextEncoder().encode('rempli');
  },
};
const fichier = (texte: string) => new TextEncoder().encode(texte);

let fiches: Map<string, FicheVierge>;
let decalages: Map<string, Decalage>;
const services = () => {
  const depot: DepotFichesVierges = {
    lire: async (s) => fiches.get(s),
    enregistrer: async (f) => void fiches.set(f.systeme, f),
    supprimer: async (s) => void fiches.delete(s),
  };
  return creerServicesImpression({
    catalogue: { lister: () => [systeme, sansImpression, maisonSeule] },
    lirePersonnage: async (id) => {
      const p = personnages.get(id);
      return p ? succes(p) : echec('Ce personnage n’existe plus.');
    },
    packsPerso: {
      lister: async () => [
        { systeme: 'test', contenu: { nom: 'mes livres' } },
        { systeme: 'autre', contenu: { nom: 'pas pour moi' } },
      ],
    },
    fichesVierges: depot,
    decalages: {
      lire: (s) => decalages.get(s) ?? { x: 0, y: 0 },
      enregistrer: (s, d) => void decalages.set(s, d),
    },
    pdf,
    empreinte: { sha256: async (o) => (new TextDecoder().decode(o) === 'pdf:3' ? 'abc' : 'zzz') },
    horloge: { maintenant: () => new Date('2026-12-11T12:00:00.000Z') },
  });
};

beforeEach(() => {
  fiches = new Map();
  decalages = new Map();
  dessins.length = 0;
  contextesRecus.length = 0;
});

describe('impression : état et fiche vierge', () => {
  it('dit quels systèmes savent imprimer', () => {
    const s = services();
    expect(s.proposee('test')).toBe(true);
    expect(s.proposee('muet')).toBe(false);
  });

  it('sans fiche fournie : calibrage annoncé, pas de fiche, pas de décalage', async () => {
    expect(await services().etat('test')).toEqual({
      ficheOfficielle: true,
      calibrage: 'fiche officielle A4',
      ficheVierge: null,
      decalage: { x: 0, y: 0 },
    });
    expect((await services().etat('maison')).ficheOfficielle).toBe(false);
  });

  it('enregistre une fiche de 3 pages et la reconnaît par son empreinte', async () => {
    const s = services();
    const fournie = await s.fournirFicheVierge('test', 'fiche.pdf', fichier('pdf:3'));
    expect(fournie).toEqual({
      ok: true,
      valeur: {
        nom: 'fiche.pdf',
        empreinte: 'abc',
        ajouteeLe: '2026-12-11T12:00:00.000Z',
        reconnue: 'fiche officielle A4',
      },
    });
    expect((await s.etat('test')).ficheVierge?.reconnue).toBe('fiche officielle A4');
  });

  it('une fiche inconnue est gardée, sans être reconnue', async () => {
    const fournie = await services().fournirFicheVierge('test', 'autre.pdf', fichier('pdf:4'));
    expect(fournie.ok && fournie.valeur.reconnue).toBeNull();
  });

  it('refuse une fiche trop courte ou illisible, sans écraser l’ancienne', async () => {
    const s = services();
    await s.fournirFicheVierge('test', 'bonne.pdf', fichier('pdf:3'));
    expect(await s.fournirFicheVierge('test', 'courte.pdf', fichier('pdf:2'))).toEqual({
      ok: false,
      erreur: 'Cette fiche a 2 pages : il en faut 3. Ta fiche précédente est gardée.',
    });
    expect(await s.fournirFicheVierge('test', 'une.pdf', fichier('pdf:1'))).toMatchObject({
      erreur: expect.stringMatching(/^Cette fiche a 1 page :/),
    });
    expect((await s.fournirFicheVierge('test', 'x.txt', fichier('bonjour'))).ok).toBe(false);
    expect((await s.etat('test')).ficheVierge?.nom).toBe('bonne.pdf');
  });

  it('refuse un fichier trop gros, ou un système sans fiche officielle', async () => {
    const s = services();
    const gros = await s.fournirFicheVierge('test', 'gros.pdf', new Uint8Array(20_000_001));
    expect(gros).toMatchObject({ ok: false, erreur: expect.stringContaining('20 Mo') });
    expect((await s.fournirFicheVierge('maison', 'f.pdf', fichier('pdf:3'))).ok).toBe(false);
  });

  it('oublie la fiche fournie', async () => {
    const s = services();
    await s.fournirFicheVierge('test', 'fiche.pdf', fichier('pdf:3'));
    await s.oublierFicheVierge('test');
    expect((await s.etat('test')).ficheVierge).toBeNull();
  });

  it('mémorise un décalage raisonnable, refuse le reste', () => {
    const s = services();
    expect(s.reglerDecalage('test', { x: 2.5, y: -1 })).toEqual({
      ok: true,
      valeur: { x: 2.5, y: -1 },
    });
    expect(decalages.get('test')).toEqual({ x: 2.5, y: -1 });
    expect(s.reglerDecalage('test', { x: 31, y: 0 }).ok).toBe(false);
    expect(s.reglerDecalage('test', { x: Number.NaN, y: 0 }).ok).toBe(false);
    expect(decalages.get('test')).toEqual({ x: 2.5, y: -1 });
  });
});

describe('impression : imprimer', () => {
  it('fiche maison : sur des pages blanches, avec les packs perso du système', async () => {
    const imprime = await services().imprimer('aldric', 'maison');
    expect(imprime).toEqual({
      ok: true,
      valeur: { octets: fichier('rempli'), nomFichier: 'Fiche maison Sire Aldric.pdf' },
    });
    expect(dessins[0]).toMatchObject({ titre: 'Fiche de Sire Aldric' });
    expect(dessins[0]?.fond).toBeUndefined();
  });

  it('fiche officielle : remplit la fiche fournie, avec le décalage mémorisé', async () => {
    const s = services();
    await s.fournirFicheVierge('test', 'fiche.pdf', fichier('pdf:3'));
    s.reglerDecalage('test', { x: 10, y: 0 });
    const imprime = await s.imprimer('aldric', 'officielle');
    expect(imprime.ok && imprime.valeur.nomFichier).toBe('Fiche Sire Aldric.pdf');
    const dessin = dessins[0]!;
    expect(new TextDecoder().decode(dessin.fond)).toBe('pdf:3');
    expect(dessin.plan.instructions[0]).toMatchObject({ texte: 'Sire Aldric/officielle' });
    expect(dessin.plan.instructions[0]).toMatchObject({ x: expect.closeTo(10 + 28.35, 1) });
    expect(contextesRecus).toEqual([{ packsPerso: [{ nom: 'mes livres' }] }]);
  });

  it('fiche inconnue : suit le premier gabarit', async () => {
    const s = services();
    await s.fournirFicheVierge('test', 'autre.pdf', fichier('pdf:4'));
    await s.imprimer('aldric', 'officielle');
    expect(dessins[0]?.plan.instructions[0]).toMatchObject({ texte: 'Sire Aldric/officielle' });
  });

  it('sans fiche fournie, propose la fiche maison', async () => {
    expect(await services().imprimer('aldric', 'officielle')).toEqual({
      ok: false,
      erreur: 'Fournis d’abord ta fiche vierge (PDF), ou imprime la fiche maison.',
    });
  });

  it('une fiche vierge devenue illisible donne un message clair', async () => {
    fiches.set('test', {
      systeme: 'test',
      nom: 'f.pdf',
      octets: fichier('pdf:abime'),
      empreinte: 'abc',
      ajouteeLe: '',
    });
    const imprime = await services().imprimer('aldric', 'officielle');
    expect(imprime).toMatchObject({ ok: false, erreur: expect.stringContaining('à nouveau') });
  });

  it('transmet les erreurs : personnage absent, système muet, plan impossible', async () => {
    const s = services();
    expect((await s.imprimer('absent', 'maison')).ok).toBe(false);
    expect(await s.imprimer('muet', 'maison')).toMatchObject({
      erreur: 'Cet univers ne sait pas encore imprimer de fiche.',
    });
    expect(await s.imprimer('casse', 'maison')).toMatchObject({ erreur: 'plan impossible' });
    await s.fournirFicheVierge('test', 'fiche.pdf', fichier('pdf:3'));
    expect(await s.imprimer('casse', 'officielle')).toMatchObject({ erreur: 'plan impossible' });
  });
});

describe('nomFichierFiche', () => {
  it('garde les lettres sans accents, chiffres et espaces', () => {
    expect(nomFichierFiche('Élise l’Intrépide', 'officielle')).toBe('Fiche Elise lIntrepide.pdf');
    expect(nomFichierFiche('Sire Aldric / « le Juste »', 'officielle')).toBe(
      'Fiche Sire Aldric le Juste.pdf',
    );
    expect(nomFichierFiche('', 'maison')).toBe('Fiche maison personnage.pdf');
  });
});
