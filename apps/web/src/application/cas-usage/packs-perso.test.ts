import { echec, succes, type SystemeDeJeu } from '@compagnon/moteur';
import { describe, expect, it } from 'vitest';
import type { DepotPacksPerso, LignePackPerso } from '../ports/depot-packs-perso.ts';
import { creerServicesPacksPerso, TAILLE_MAX_PACK_PERSO } from './packs-perso.ts';

/** Un système factice : accepte un pack si `contenu.valide` est vrai. */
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
      const pack = brut as { id: string; nom: string; valide?: boolean };
      return Promise.resolve(
        pack.valide
          ? succes({
              id: pack.id,
              systeme: 'essai',
              nom: pack.nom,
              description: '',
              contenu: [{ famille: 'Dons', nombre: 1 }],
            })
          : echec('Pack perso invalide :\ndons.x.nom : texte attendu'),
      );
    },
    modele: { format: 'compagnon-jdr/pack-perso', nom: 'Modèle' },
  },
};

const sansPack: SystemeDeJeu = { manifeste: { ...systeme.manifeste, id: 'autre' } };

function preparer() {
  const lignes = new Map<string, unknown>();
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
    horloge: { maintenant: () => new Date((heure += 60_000)) },
  });
  return { services, lignes };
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

  it('donne le modèle du système, et sait quels systèmes acceptent un pack perso', () => {
    const { services } = preparer();
    expect(JSON.parse(services.modele('essai')!)).toEqual(systeme.packsPerso!.modele);
    expect(services.modele('autre')).toBeUndefined();
    expect(services.accepte('essai')).toBe(true);
    expect(services.accepte('autre')).toBe(false);
  });
});
