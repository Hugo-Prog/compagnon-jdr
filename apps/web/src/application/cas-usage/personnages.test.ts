import {
  echec,
  succes,
  validerPersonnage,
  type EditeurPersonnage,
  type SystemeDeJeu,
} from '@compagnon/moteur';
import { beforeEach, describe, expect, it } from 'vitest';
import type { DepotPersonnages } from '../ports/depot-personnages.ts';
import { creerServicesPersonnages } from './personnages.ts';

/** Un système factice : ses choix doivent contenir un niveau entre 1 et 20. */
const systeme: SystemeDeJeu = {
  manifeste: {
    id: 'test',
    version: '1.0.0',
    nom: 'Système de test',
    description: '',
    licence: { nom: 'MIT', url: '', attribution: '' },
    origine: 'livre-avec-appli',
  },
  personnages: {
    nouveau: (id, maintenant, nom) => ({
      schemaVersion: 2,
      id,
      packId: 'test',
      packVersion: '1.0.0',
      nom,
      choix: { niveau: 1 },
      compteurs: {},
      effetsActifs: [],
      etats: [],
      inventaire: [],
      notes: '',
      majLe: maintenant.toISOString(),
    }),
    valider: (brut) => {
      const enveloppe = validerPersonnage(brut);
      if (!enveloppe.ok) return enveloppe;
      const niveau = enveloppe.valeur.choix['niveau'];
      return typeof niveau === 'number' && niveau >= 1 && niveau <= 20
        ? succes(enveloppe.valeur)
        : echec('choix.niveau : entre 1 et 20');
    },
  },
};
const sansPersonnages: SystemeDeJeu = { manifeste: { ...systeme.manifeste, id: 'vide' } };

/** Dépôt en mémoire : il copie ce qu'il range, comme IndexedDB. */
function depotEnMemoire(): DepotPersonnages & { contenu: Map<string, unknown> } {
  const contenu = new Map<string, unknown>();
  return {
    contenu,
    listerBruts: async () => [...contenu.values()].map((p) => structuredClone(p)),
    lireBrut: async (id) => structuredClone(contenu.get(id)),
    enregistrer: async (p) => void contenu.set(p.id, structuredClone(p)),
    supprimer: async (id) => void contenu.delete(id),
  };
}

let depot: ReturnType<typeof depotEnMemoire>;
let heure: number;
let compteur: number;
const services = () =>
  creerServicesPersonnages({
    catalogue: { lister: () => [systeme, sansPersonnages] },
    depot,
    horloge: { maintenant: () => new Date(Date.UTC(2026, 11, 10, 20, 0, heure++)) },
    packsPerso: { lister: async () => [] },
    identifiants: { nouveau: () => `id-${++compteur}` },
  });

const ok = <T>(r: { ok: true; valeur: T } | { ok: false; erreur: string }): T => {
  if (!r.ok) throw new Error(r.erreur);
  return r.valeur;
};

beforeEach(() => {
  depot = depotEnMemoire();
  heure = 0;
  compteur = 0;
});

describe('personnages', () => {
  it('crée un personnage et le range tout de suite', async () => {
    const s = services();
    const cree = ok(await s.creer('test', '  Brenna  '));
    expect(cree).toMatchObject({ id: 'id-1', nom: 'Brenna', packId: 'test' });
    expect(depot.contenu.has('id-1')).toBe(true);
  });

  it('refuse de créer pour un système sans personnages', async () => {
    const resultat = await services().creer('vide', 'Brenna');
    expect(resultat.ok).toBe(false);
  });

  it('liste les personnages d’un univers, le plus récent en premier', async () => {
    const s = services();
    await s.creer('test', 'Ancien');
    await s.creer('test', 'Récent');
    const liste = await s.lister('test');
    expect(liste.personnages.map((p) => p.nom)).toEqual(['Récent', 'Ancien']);
    expect(liste.illisibles).toBe(0);
    expect((await s.lister('autre')).personnages).toEqual([]);
  });

  it('compte les personnages illisibles sans planter', async () => {
    const s = services();
    await s.creer('test', 'Brenna');
    depot.contenu.set('abime', { id: 'abime', packId: 'test', nom: 42 });
    depot.contenu.set('inconnu', { id: 'inconnu', packId: 'fate' });
    depot.contenu.set('rien', 'texte');
    const liste = await s.lister('test');
    expect(liste.personnages).toHaveLength(1);
    expect(liste.illisibles).toBe(3);
    expect(liste.detailsIllisibles.map((p) => [p.id, p.nom])).toEqual([
      ['abime', 'abime'],
      ['inconnu', 'inconnu'],
      [null, '(sans nom)'],
    ]);
    expect(liste.detailsIllisibles[0]!.erreur).toMatch(/nom/);
    expect(liste.detailsIllisibles[1]!.erreur).toBe('Le système « fate » n’est pas installé.');
    // Ses données restent lisibles telles quelles, pour être gardées.
    expect(JSON.parse((await s.donneesBrutes('abime'))!)).toEqual({
      id: 'abime',
      packId: 'test',
      nom: 42,
    });
    expect(await s.donneesBrutes('absent')).toBeUndefined();
  });

  it('modifie, date la modification et enregistre (sauvegarde automatique)', async () => {
    const s = services();
    const cree = ok(await s.creer('test', 'Brenna'));
    const modifie = ok(
      await s.modifier(cree.id, (p) => ({ ...p, choix: { ...p.choix, niveau: 6 } })),
    );
    expect(modifie.choix['niveau']).toBe(6);
    expect(modifie.majLe > cree.majLe).toBe(true);
    const relu = ok(await s.lire(cree.id));
    expect(relu.choix['niveau']).toBe(6);
  });

  it('n’écrit rien si la modification rend le personnage invalide', async () => {
    const s = services();
    const cree = ok(await s.creer('test', 'Brenna'));
    const resultat = await s.modifier(cree.id, (p) => ({ ...p, choix: { niveau: 25 } }));
    expect(resultat.ok).toBe(false);
    expect(ok(await s.lire(cree.id)).choix['niveau']).toBe(1);
  });

  it('garde l’identifiant même si la modification essaie de le changer', async () => {
    const s = services();
    const cree = ok(await s.creer('test', 'Brenna'));
    ok(await s.modifier(cree.id, (p) => ({ ...p, id: 'autre' })));
    expect([...depot.contenu.keys()]).toEqual([cree.id]);
  });

  it('signale un personnage disparu', async () => {
    const resultat = await services().modifier('absent', (p) => p);
    expect(resultat.ok).toBe(false);
    if (!resultat.ok) expect(resultat.erreur).toContain('n’existe plus');
  });

  it('supprime un personnage', async () => {
    const s = services();
    const cree = ok(await s.creer('test', 'Brenna'));
    await s.supprimer(cree.id);
    expect((await s.lister('test')).personnages).toEqual([]);
  });
});

describe('export et import JSON', () => {
  /** Le système de test, qui sait migrer un ancien format `{ v: 1, nom }` et signale « perso ». */
  const migrable: SystemeDeJeu = {
    ...systeme,
    personnages: {
      ...systeme.personnages!,
      migrer: (brut, maintenant) => {
        const ancien = brut as { v?: unknown; nom?: unknown; id?: unknown };
        if (ancien.v !== 1 || typeof ancien.nom !== 'string') {
          return echec('Ce n’est pas un personnage du prototype.');
        }
        const p = systeme.personnages!.nouveau(
          String(ancien.id ?? 'ancien'),
          maintenant,
          ancien.nom,
        );
        return succes({ personnage: p, remarques: ['effets gardés de côté'] });
      },
      contenuPerso: (p) => (p.notes.includes('perso') ? ['Sous-classe « Inventée »'] : []),
    },
  };
  const avecMigration = () =>
    creerServicesPersonnages({
      catalogue: { lister: () => [migrable, sansPersonnages] },
      depot,
      horloge: { maintenant: () => new Date(Date.UTC(2026, 11, 11, 20, 0, heure++)) },
      packsPerso: { lister: async () => [] },
      identifiants: { nouveau: () => `id-${++compteur}` },
    });

  it('exporte le personnage tel quel, avec son schemaVersion et un nom de fichier sûr', async () => {
    const s = avecMigration();
    const cree = ok(await s.creer('test', 'Sire Aldric'));
    const exporte = ok(await s.exporter(cree.id));
    expect(exporte.nomFichier).toBe('Personnage Sire Aldric.json');
    expect(JSON.parse(exporte.texte)).toEqual(cree);
    expect(JSON.parse(exporte.texte).schemaVersion).toBe(2);
    expect(exporte.contenuPerso).toEqual([]);
  });

  it('signale le contenu perso qui part dans le fichier', async () => {
    const s = avecMigration();
    const cree = ok(await s.creer('test', 'Élise'));
    ok(await s.modifier(cree.id, (p) => ({ ...p, notes: 'contenu perso' })));
    const exporte = ok(await s.exporter(cree.id));
    expect(exporte.contenuPerso).toEqual(['Sous-classe « Inventée »']);
    expect(exporte.nomFichier).toBe('Personnage Elise.json');
  });

  it('refuse d’exporter un personnage disparu', async () => {
    expect((await avecMigration().exporter('absent')).ok).toBe(false);
  });

  it('réimporte un export sur un autre appareil, avec le même identifiant', async () => {
    const s = avecMigration();
    const cree = ok(await s.creer('test', 'Brenna'));
    const { texte } = ok(await s.exporter(cree.id));
    depot.contenu.clear();
    const importe = ok(await s.importerJson('test', texte));
    expect(importe.personnages.map((p) => [p.id, p.nom])).toEqual([[cree.id, 'Brenna']]);
    expect(importe.remarques).toEqual([]);
    expect(depot.contenu.has(cree.id)).toBe(true);
  });

  it('n’écrase jamais un personnage déjà présent : la copie est ajoutée à côté', async () => {
    const s = avecMigration();
    const cree = ok(await s.creer('test', 'Brenna'));
    const { texte } = ok(await s.exporter(cree.id));
    ok(await s.modifier(cree.id, (p) => ({ ...p, choix: { niveau: 6 } })));
    const importe = ok(await s.importerJson('test', texte));
    expect(importe.personnages[0]!.id).not.toBe(cree.id);
    expect(importe.remarques[0]).toContain('existait déjà');
    expect(depot.contenu.size).toBe(2);
    expect(ok(await s.lire(cree.id)).choix['niveau']).toBe(6);
  });

  it('migre un ancien format et rend ses remarques', async () => {
    const s = avecMigration();
    const texte = JSON.stringify([
      { v: 1, id: 'a', nom: 'Aldric' },
      { v: 1, id: 'b', nom: 'Brenna' },
    ]);
    const importe = ok(await s.importerJson('test', texte));
    expect(importe.personnages.map((p) => p.nom)).toEqual(['Aldric', 'Brenna']);
    expect(importe.remarques).toContain('« Aldric » : effets gardés de côté');
    expect(depot.contenu.size).toBe(2);
  });

  it('refuse tout le fichier si une entrée est invalide, sans rien enregistrer', async () => {
    const s = avecMigration();
    const bon = systeme.personnages!.nouveau('a', new Date(0), 'A');
    const resultat = await s.importerJson(
      'test',
      JSON.stringify([bon, { ...bon, id: 'b', choix: { niveau: 0 } }]),
    );
    expect(resultat.ok).toBe(false);
    if (!resultat.ok) {
      expect(resultat.erreur).toContain('Personnage 2');
      expect(resultat.erreur).toContain('Rien n’a été importé');
    }
    expect(depot.contenu.size).toBe(0);
  });

  it.each([
    ['du texte', 'pas du JSON', 'n’est pas du JSON'],
    ['une liste vide', '[]', 'aucun personnage'],
    ['un autre univers', JSON.stringify({ schemaVersion: 2, packId: 'fate' }), 'autre univers'],
    ['un schéma futur', JSON.stringify({ schemaVersion: 3, packId: 'test' }), 'plus récente'],
    ['un objet inconnu', JSON.stringify({ couleur: 'bleu' }), 'prototype'],
  ])('refuse %s avec un message clair', async (_cas, texte, attendu) => {
    const resultat = await avecMigration().importerJson('test', texte);
    expect(resultat.ok).toBe(false);
    if (!resultat.ok) expect(resultat.erreur).toContain(attendu);
    expect(depot.contenu.size).toBe(0);
  });

  it('sans migration, un ancien format est refusé', async () => {
    const resultat = await services().importerJson('test', JSON.stringify({ v: 1, nom: 'A' }));
    expect(resultat.ok).toBe(false);
    if (!resultat.ok) expect(resultat.erreur).toContain('pas un personnage exporté');
    expect((await services().importerJson('vide', '{}')).ok).toBe(false);
  });
});

describe('import depuis une autre appli', () => {
  let packsVus: readonly unknown[] = [];
  /** Le système de test, avec un importeur : le texte du fichier devient le nom. */
  const avecImport: SystemeDeJeu = {
    ...systeme,
    personnages: {
      ...systeme.personnages!,
      importeurs: [
        {
          id: 'autre-appli',
          libelle: 'Importer depuis une autre appli',
          accepte: '.xml',
          importer: async (texte, contexte) => {
            packsVus = contexte.packsPerso;
            if (texte === 'abîmé') return echec('Ce fichier n’est pas un export.');
            const personnage = systeme.personnages!.nouveau(
              contexte.id,
              contexte.maintenant,
              texte,
            );
            return succes({
              personnage:
                texte === 'niveau 99' ? { ...personnage, choix: { niveau: 99 } } : personnage,
              rapport: { repris: ['Classe'], perso: [], aVerifier: ['Sorts'] },
            });
          },
        },
      ],
    },
  };
  const servicesImport = () =>
    creerServicesPersonnages({
      catalogue: { lister: () => [avecImport, sansPersonnages] },
      depot,
      packsPerso: {
        lister: async () => [
          { cle: 'test:a', systeme: 'test', contenu: { id: 'a' } },
          { cle: 'autre:b', systeme: 'autre', contenu: { id: 'b' } },
          null,
        ],
      },
      horloge: { maintenant: () => new Date(Date.UTC(2026, 11, 11, 9)) },
      identifiants: { nouveau: () => `id-${++compteur}` },
    });

  it('liste les formats du système, aucun pour un système qui n’en a pas', () => {
    expect(servicesImport().formatsImport('test')).toEqual([
      { id: 'autre-appli', libelle: 'Importer depuis une autre appli', accepte: '.xml' },
    ]);
    expect(servicesImport().formatsImport('vide')).toEqual([]);
    expect(services().formatsImport('test')).toEqual([]);
  });

  it('importe, enregistre sous un nouvel identifiant et rend le rapport', async () => {
    const { personnage, rapport } = ok(
      await servicesImport().importer('test', 'autre-appli', 'Brenna'),
    );
    expect(personnage).toMatchObject({ id: 'id-1', nom: 'Brenna' });
    expect(rapport).toEqual({ repris: ['Classe'], perso: [], aVerifier: ['Sorts'] });
    expect(depot.contenu.get('id-1')).toMatchObject({ nom: 'Brenna' });
    // seuls les packs perso de ce système sont transmis
    expect(packsVus).toEqual([{ id: 'a' }]);
  });

  it('n’enregistre rien si le fichier est refusé ou le personnage invalide', async () => {
    const s = servicesImport();
    expect(await s.importer('test', 'autre-appli', 'abîmé')).toEqual(
      echec('Ce fichier n’est pas un export.'),
    );
    expect(await s.importer('test', 'autre-appli', 'niveau 99')).toEqual(
      echec('choix.niveau : entre 1 et 20'),
    );
    expect(await s.importer('test', 'inconnu', 'Brenna')).toEqual(
      echec('Ce format d’import n’est pas proposé pour cet univers.'),
    );
    expect(depot.contenu.size).toBe(0);
  });
});

describe('ouvrir un personnage dans l’assistant', () => {
  let packsVus: readonly unknown[] = [];
  /** Le système de test, avec un éditeur qui ne fait que monter le niveau. */
  const editeur: EditeurPersonnage = {
    etapes: () => [{ id: 'niveau', titre: 'Niveau', manque: '' }],
    etape: () => ({ titre: 'Niveau', blocs: [] }),
    resume: (p) => ({ titre: p.nom, blocs: [] }),
    appliquer: (p) => ({ ...p, choix: { niveau: Number(p.choix['niveau']) + 1 } }),
    terminer: (p) => p,
  };
  const avecEditeur: SystemeDeJeu = {
    ...systeme,
    personnages: {
      ...systeme.personnages!,
      editeur: async (packsPerso) => {
        packsVus = packsPerso;
        return editeur;
      },
    },
  };
  const servicesEditeur = () =>
    creerServicesPersonnages({
      catalogue: { lister: () => [avecEditeur] },
      depot,
      packsPerso: {
        lister: async () => [
          { cle: 'test:a', systeme: 'test', contenu: { id: 'a' } },
          { cle: 'autre:b', systeme: 'autre', contenu: { id: 'b' } },
        ],
      },
      horloge: { maintenant: () => new Date(Date.UTC(2026, 11, 11, 9)) },
      identifiants: { nouveau: () => `id-${++compteur}` },
    });

  it('rend le personnage et l’éditeur de son système, avec ses packs perso', async () => {
    const s = servicesEditeur();
    const cree = ok(await s.creer('test', 'Brenna'));
    const ouvert = ok(await s.ouvrir(cree.id));
    expect(ouvert.personnage).toEqual(cree);
    expect(ouvert.editeur).toBe(editeur);
    expect(packsVus).toEqual([{ id: 'a' }]);
    expect(s.proposeAssistant('test')).toBe(true);
    expect(services().proposeAssistant('test')).toBe(false);
  });

  it('signale un personnage disparu, ou un système sans assistant', async () => {
    expect(await servicesEditeur().ouvrir('absent')).toEqual(echec('Ce personnage n’existe plus.'));
    const cree = ok(await services().creer('test', 'Brenna'));
    expect(await services().ouvrir(cree.id)).toEqual(
      echec('Ce système ne propose pas encore d’assistant.'),
    );
  });
});
