import { echec, succes, type SystemeDeJeu } from '@compagnon/moteur';
import { describe, expect, it } from 'vitest';
import type { DepotPacksPerso, LignePackPerso } from '../ports/depot-packs-perso.ts';
import { creerServicesPacksPerso, TAILLE_MAX_PACK_PERSO } from './packs-perso.ts';

/**
 * Un système factice : accepte un pack si `contenu.valide` est vrai. Ses éléments sont
 * des dons, `dons: { id: texte }` ; l'identifiant complet est `perso:<pack>:<id>`.
 */
const systeme: SystemeDeJeu = {
  manifeste: {
    id: 'essai',
    version: '1.0.0',
    nom: 'Essai',
    description: '',
    licence: { nom: 'CC-BY-4.0', url: '', attribution: '' },
    origine: 'livre-avec-appli',
  },
  packsPerso: {
    lire(brut) {
      const pack = brut as {
        id: string;
        nom: string;
        valide?: boolean;
        dons?: Record<string, string>;
      };
      const dons = Object.entries(pack.dons ?? {});
      return Promise.resolve(
        pack.valide
          ? succes({
              id: pack.id,
              systeme: 'essai',
              nom: pack.nom,
              description: '',
              contenu: [{ famille: 'Dons', nombre: dons.length }],
              elements: dons.map(([id, texte]) => ({
                famille: 'Dons',
                id: `perso:${pack.id}:${id}`,
                nom: id.toUpperCase(),
                details: [],
                texte,
                signature: texte,
              })),
            })
          : echec('Pack perso invalide :\ndons.x.nom : texte attendu'),
      );
    },
    /** Un texte collé remplace celui du don désigné par `perso:<pack>:<id>`. */
    appliquerTextes(brut, textes) {
      const pack = structuredClone(brut) as { id: string; dons?: Record<string, string> };
      for (const [cle, texte] of Object.entries(textes)) {
        const id = cle.replace(`perso:${pack.id}:`, '');
        if (pack.dons && id in pack.dons) pack.dons[id] = texte;
      }
      return pack;
    },
    modele: { format: 'compagnon-jdr/pack-perso', nom: 'Modèle' },
    schemaJson: { type: 'object', title: 'Schéma' },
  },
};

const sansPack: SystemeDeJeu = { manifeste: { ...systeme.manifeste, id: 'autre' } };

function preparer(personnages: unknown[] = []) {
  const lignes = new Map<string, unknown>();
  let protege = false;
  const demandes: string[] = [];
  const depot: DepotPacksPerso = {
    lister: () => Promise.resolve([...lignes.values()]),
    lire: (cle) => Promise.resolve(lignes.get(cle)),
    enregistrer: (ligne: LignePackPerso) => {
      lignes.set(ligne.cle, ligne);
      return Promise.resolve();
    },
    supprimer: (cle) => {
      lignes.delete(cle);
      return Promise.resolve();
    },
  };
  let heure = Date.parse('2026-12-11T10:00:00.000Z');
  const services = creerServicesPacksPerso({
    catalogue: { lister: () => [systeme, sansPack] },
    depot,
    personnages: { listerBruts: () => Promise.resolve(personnages) },
    stockage: {
      estProtege: () => Promise.resolve(protege),
      demanderProtection: () => {
        demandes.push('protection');
        protege = true;
        return Promise.resolve(true);
      },
    },
    horloge: { maintenant: () => new Date((heure += 60_000)) },
  });
  return { services, lignes, demandes };
}

const fichier = (champs: Record<string, unknown> = {}) =>
  JSON.stringify({
    format: 'compagnon-jdr/pack-perso',
    version: 1,
    systeme: 'essai',
    id: 'mes-livres',
    nom: 'Mes livres',
    valide: true,
    ...champs,
  });

describe('packs perso', () => {
  it('importe un pack valide et garde le fichier tel quel', async () => {
    const { services, lignes } = preparer();
    const resultat = await services.importer('essai', fichier({ _aide: 'commentaire' }));
    expect(resultat.ok && resultat.valeur).toMatchObject({
      remplace: false,
      stockageProtege: true,
      pack: { cle: 'essai:mes-livres', nom: 'Mes livres', importeLe: '2026-12-11T10:01:00.000Z' },
    });
    expect(lignes.get('essai:mes-livres')).toMatchObject({
      systeme: 'essai',
      id: 'mes-livres',
      contenu: { _aide: 'commentaire', valide: true },
    });
  });

  it('réimporter le même identifiant remplace le pack', async () => {
    const { services } = preparer();
    await services.importer('essai', fichier());
    const resultat = await services.importer('essai', fichier({ nom: 'Mes livres v2' }));
    expect(resultat.ok && resultat.valeur.remplace).toBe(true);
    const { packs } = await services.lister('essai');
    expect(packs.map((p) => p.nom)).toEqual(['Mes livres v2']);
  });

  it('refuse sans rien écrire : JSON abîmé, autre fichier, autre système, contenu invalide', async () => {
    const { services, lignes } = preparer();
    const erreurs = await Promise.all([
      services.importer('essai', '{ "format": '),
      services.importer('essai', JSON.stringify({ nom: 'Aldric', schemaVersion: 2 })),
      services.importer('essai', fichier({ systeme: '5e-srd' })),
      services.importer('essai', fichier({ valide: false })),
      services.importer('autre', fichier()),
      services.importer('essai', ' '.repeat(TAILLE_MAX_PACK_PERSO + 1)),
    ]);
    expect(erreurs.map((e) => (e.ok ? 'accepté' : e.erreur.split('\n')[0]))).toEqual([
      expect.stringContaining('Ce fichier n’est pas un JSON valide'),
      'Pack perso invalide :',
      'Ce pack perso est prévu pour le système « 5e-srd », pas pour celui-ci.',
      'Pack perso invalide :',
      'Cet univers n’accepte pas de pack perso.',
      'Ce fichier est trop gros pour un pack perso (5 Mo au plus).',
    ]);
    expect(lignes.size).toBe(0);
  });

  it('liste les packs du système, par nom, et compte les illisibles', async () => {
    const { services, lignes } = preparer();
    await services.importer('essai', fichier({ id: 'b', nom: 'Zénith' }));
    await services.importer('essai', fichier({ id: 'a', nom: 'Écume' }));
    lignes.set('abime', { cle: 'abime', systeme: 'essai', contenu: { valide: false } });
    lignes.set('inconnu', { cle: 'inconnu', systeme: 'disparu', contenu: {} });
    lignes.set('vide', null);

    const liste = await services.lister('essai');
    expect(liste.packs.map((p) => p.nom)).toEqual(['Écume', 'Zénith']);
    expect(liste.illisibles).toBe(3);
  });

  it('supprime un pack', async () => {
    const { services } = preparer();
    await services.importer('essai', fichier());
    await services.supprimer('essai:mes-livres');
    expect((await services.lister('essai')).packs).toEqual([]);
  });

  it('demande la protection du stockage à chaque import, et dit où elle en est', async () => {
    const { services, demandes } = preparer();
    expect(await services.stockageProtege()).toBe(false);
    await services.importer('essai', fichier());
    expect(demandes).toEqual(['protection']);
    expect(await services.stockageProtege()).toBe(true);
  });

  it('rend le fichier importé tel quel, commentaires compris', async () => {
    const { services } = preparer();
    await services.importer('essai', fichier({ _aide: 'à garder' }));
    const texte = await services.fichier('essai:mes-livres');
    expect(JSON.parse(texte!)).toMatchObject({ id: 'mes-livres', _aide: 'à garder' });
    expect(texte!.endsWith('}\n')).toBe(true);
    expect(await services.fichier('essai:absent')).toBeUndefined();
  });

  it('dit quels personnages du système utilisent des éléments d’un pack', async () => {
    const { services } = preparer([
      { id: 'p1', packId: 'essai', nom: 'Sire Aldric', choix: { dons: ['perso:mes-livres:b'] } },
      { id: 'p2', packId: 'essai', nom: '', inventaire: [{ id: 'perso:mes-livres:a' }] },
      { id: 'p3', packId: 'essai', nom: 'Sans pack', choix: { dons: ['srd-alerte'] } },
      { id: 'p4', packId: 'autre', nom: 'Autre système', choix: ['perso:mes-livres:a'] },
      { nom: 'Abîmé' },
      null,
    ]);
    await services.importer('essai', fichier({ dons: { a: 'A', b: 'B' } }));
    expect(await services.utilisations('essai:mes-livres')).toEqual([
      { personnageId: 'p2', nom: 'p2', elements: ['A'] },
      { personnageId: 'p1', nom: 'Sire Aldric', elements: ['B'] },
    ]);
    expect(await services.utilisations('essai:absent')).toEqual([]);
  });

  describe('textes collés dans l’appli', () => {
    const textes = async (services: ReturnType<typeof preparer>['services']) =>
      Object.fromEntries(
        (await services.lister('essai')).packs[0]!.elements.map((e) => [e.nom, e.texte]),
      );

    it('remplacent le texte du fichier, survivent au réimport, partent dans le fichier', async () => {
      const { services, lignes } = preparer();
      await services.importer('essai', fichier({ dons: { a: '', b: 'B' } }));
      expect(services.accepteTextes('essai')).toBe(true);
      expect(services.accepteTextes('autre')).toBe(false);

      expect(
        await services.enregistrerTexte('essai:mes-livres', 'perso:mes-livres:a', 'Collé\r\nici'),
      ).toEqual({
        ok: true,
        valeur: undefined,
      });
      expect(await textes(services)).toEqual({ A: 'Collé\nici', B: 'B' });
      expect((await services.lister('essai')).packs[0]!.textesColles).toEqual([
        'perso:mes-livres:a',
      ]);

      // Le fichier stocké ne change pas ; le fichier téléchargé contient le texte collé.
      expect(lignes.get('essai:mes-livres')).toMatchObject({ contenu: { dons: { a: '' } } });
      expect(JSON.parse((await services.fichier('essai:mes-livres'))!)).toMatchObject({
        dons: { a: 'Collé\nici', b: 'B' },
      });

      // Réimporter le squelette : le texte collé reste, et l'aperçu ne voit aucun changement.
      const apercu = await services.previsualiser('essai', fichier({ dons: { a: '', b: 'B' } }));
      expect(apercu.ok && apercu.valeur.modifies).toEqual([]);
      await services.importer('essai', fichier({ dons: { a: '', b: 'B' } }));
      expect(await textes(services)).toEqual({ A: 'Collé\nici', B: 'B' });

      // Un texte vide revient au texte du fichier.
      await services.enregistrerTexte('essai:mes-livres', 'perso:mes-livres:a', '  ');
      expect(await textes(services)).toEqual({ A: '', B: 'B' });
      expect((await services.lister('essai')).packs[0]!.textesColles).toEqual([]);
    });

    it('refuse un pack absent ou un élément inconnu', async () => {
      const { services } = preparer();
      await services.importer('essai', fichier({ dons: { a: 'A' } }));
      const refus = await Promise.all([
        services.enregistrerTexte('essai:absent', 'perso:absent:a', 'x'),
        services.enregistrerTexte('essai:mes-livres', 'perso:mes-livres:z', 'x'),
      ]);
      expect(refus.map((r) => (r.ok ? 'accepté' : r.erreur))).toEqual([
        'Ce pack perso n’est pas installé sur cet appareil.',
        'Cet élément n’existe pas dans le pack.',
      ]);
    });
  });

  describe('aperçu avant import', () => {
    it('premier import : tout est ajouté, rien n’est enregistré', async () => {
      const { services, lignes } = preparer();
      const apercu = await services.previsualiser('essai', fichier({ dons: { a: 'A' } }));
      expect(apercu.ok && apercu.valeur).toMatchObject({
        pack: { id: 'mes-livres', nom: 'Mes livres' },
        remplace: false,
        modifies: [],
        retires: [],
        personnagesTouches: [],
      });
      expect(apercu.ok && apercu.valeur.ajoutes.map((e) => e.nom)).toEqual(['A']);
      expect(lignes.size).toBe(0);
    });

    it('remplacement : ajoutés, modifiés, retirés, et les personnages touchés', async () => {
      const { services } = preparer([
        { id: 'p1', packId: 'essai', nom: 'Sire Aldric', choix: ['perso:mes-livres:c'] },
        { id: 'p2', packId: 'essai', nom: 'Brune', choix: ['perso:mes-livres:a'] },
      ]);
      await services.importer('essai', fichier({ dons: { a: 'A', b: 'B', c: 'C' } }));
      const apercu = await services.previsualiser(
        'essai',
        fichier({ dons: { a: 'A', b: 'B modifié', d: 'D' } }),
      );
      if (!apercu.ok) throw new Error(apercu.erreur);
      const noms = (liste: readonly { nom: string }[]) => liste.map((e) => e.nom);
      expect(apercu.valeur.remplace).toBe(true);
      expect(noms(apercu.valeur.ajoutes)).toEqual(['D']);
      expect(noms(apercu.valeur.modifies)).toEqual(['B']);
      expect(noms(apercu.valeur.retires)).toEqual(['C']);
      expect(apercu.valeur.personnagesTouches).toEqual([
        { personnageId: 'p1', nom: 'Sire Aldric', elements: ['C'] },
      ]);
    });

    it('une version installée illisible : remplacée, tout compte comme ajouté', async () => {
      const { services, lignes } = preparer();
      lignes.set('essai:mes-livres', {
        cle: 'essai:mes-livres',
        systeme: 'essai',
        contenu: { valide: false },
      });
      const apercu = await services.previsualiser('essai', fichier({ dons: { a: 'A' } }));
      expect(apercu.ok && apercu.valeur.remplace).toBe(true);
      expect(apercu.ok && apercu.valeur.ajoutes.length).toBe(1);
    });

    it('refuse un fichier invalide comme l’import', async () => {
      const { services } = preparer();
      const apercu = await services.previsualiser('essai', fichier({ valide: false }));
      expect(apercu.ok ? 'accepté' : apercu.erreur.split('\n')[0]).toBe('Pack perso invalide :');
    });
  });

  it('donne le modèle du système, et sait quels systèmes acceptent un pack perso', () => {
    const { services } = preparer();
    expect(JSON.parse(services.modele('essai')!)).toEqual(systeme.packsPerso!.modele);
    expect(services.modele('autre')).toBeUndefined();
    expect(JSON.parse(services.schemaJson('essai')!)).toEqual({ type: 'object', title: 'Schéma' });
    expect(services.schemaJson('autre')).toBeUndefined();
    expect(services.accepte('essai')).toBe(true);
    expect(services.accepte('autre')).toBe(false);
  });
});
