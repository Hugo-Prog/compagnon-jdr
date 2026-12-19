import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { echec, succes, validerPersonnage, type SystemeDeJeu } from '@compagnon/moteur';
import { creerServicesAccueil, CHOIX_VIDE } from '../application/cas-usage/accueil.ts';
import { creerServicesPacksPerso } from '../application/cas-usage/packs-perso.ts';
import { creerServicesPersonnages } from '../application/cas-usage/personnages.ts';
import { impressionFactice, stockageFactice } from './impression-factice.ts';
import { FournisseurServices } from './services.tsx';
import { routes } from './routes.tsx';

// Un système factice qui sait créer des personnages : l'interface ne connaît aucun pack.
const systeme: SystemeDeJeu = {
  manifeste: {
    id: 'alpha',
    version: '1.0.0',
    nom: 'Alpha',
    description: '',
    licence: { nom: 'MIT', url: '', attribution: '' },
    origine: 'livre-avec-appli',
  },
  personnages: {
    nouveau: (id, maintenant, nom) => ({
      schemaVersion: 2,
      id,
      packId: 'alpha',
      packVersion: '1.0.0',
      nom,
      choix: {},
      compteurs: {},
      effetsActifs: [],
      etats: [],
      inventaire: [],
      notes: '',
      majLe: maintenant.toISOString(),
    }),
    valider: validerPersonnage,
    importeurs: [
      {
        id: 'autre',
        libelle: 'Importer depuis l’autre appli',
        accepte: '.xml',
        importer: async (texte, contexte) =>
          texte.startsWith('<fiche>')
            ? succes({
                personnage: {
                  ...systeme.personnages!.nouveau(contexte.id, contexte.maintenant, 'Thorin'),
                },
                rapport: {
                  repris: ['Guerrier niveau 1'],
                  perso: ['Don « Bagarreur »'],
                  aVerifier: [],
                },
              })
            : echec('Ce fichier n’est pas un export de l’autre appli.'),
      },
    ],
  },
};
const sansPersonnages: SystemeDeJeu = {
  manifeste: { ...systeme.manifeste, id: 'beta', nom: 'Bêta' },
};

function monter(adresse: string, stockes: unknown[] = []) {
  const contenu = new Map(stockes.map((p, i) => [(p as { id?: string }).id ?? `s${i}`, p]));
  let n = 0;
  const catalogue = { lister: () => [systeme, sansPersonnages] };
  const accueil = creerServicesAccueil({
    catalogue,
    depot: { lire: () => CHOIX_VIDE, enregistrer: () => {} },
  });
  const personnages = creerServicesPersonnages({
    catalogue,
    depot: {
      listerBruts: async () => [...contenu.values()],
      lireBrut: async (id) => contenu.get(id),
      enregistrer: async (p) => void contenu.set(p.id, p),
      supprimer: async (id) => void contenu.delete(id),
    },
    horloge: { maintenant: () => new Date(Date.UTC(2026, 11, 10, 20, n)) },
    packsPerso: { lister: async () => [] },
    identifiants: { nouveau: () => `p${++n}` },
  });
  render(
    <FournisseurServices
      services={{
        accueil,
        personnages,
        packsPerso: sansPacksPerso(catalogue),
        impression: impressionFactice(catalogue, personnages),
      }}
    >
      <RouterProvider router={createMemoryRouter(routes, { initialEntries: [adresse] })} />
    </FournisseurServices>,
  );
  return { contenu, utilisateur: userEvent.setup() };
}

describe('mes personnages', () => {
  it('dit qu’il n’y a encore aucun personnage', async () => {
    monter('/univers/alpha/joueur');
    expect(await screen.findByText('Aucun personnage pour l’instant.')).toBeInTheDocument();
  });

  it('crée un personnage, l’affiche et le garde', async () => {
    const { contenu, utilisateur } = monter('/univers/alpha/joueur');
    await screen.findByText('Aucun personnage pour l’instant.');
    await utilisateur.type(screen.getByLabelText('Nom du nouveau personnage'), 'Brenna');
    await utilisateur.click(screen.getByRole('button', { name: 'Créer' }));
    const liste = await screen.findByRole('list', { name: 'Mes personnages' });
    expect(within(liste).getByText('Brenna')).toBeInTheDocument();
    expect(within(liste).getByText(/^Modifié le/)).toBeInTheDocument();
    expect(contenu.size).toBe(1);
    expect(screen.getByLabelText('Nom du nouveau personnage')).toHaveValue('');
  });

  it('supprime après confirmation seulement', async () => {
    const stocke = systeme.personnages!.nouveau('x', new Date(0), '');
    const { contenu, utilisateur } = monter('/univers/alpha/joueur', [stocke]);
    await utilisateur.click(
      await screen.findByRole('button', { name: 'Supprimer Personnage sans nom' }),
    );
    await utilisateur.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(contenu.size).toBe(1);
    await utilisateur.click(screen.getByRole('button', { name: 'Supprimer Personnage sans nom' }));
    await utilisateur.click(
      screen.getByRole('button', { name: 'Supprimer définitivement Personnage sans nom' }),
    );
    expect(await screen.findByText('Aucun personnage pour l’instant.')).toBeInTheDocument();
    expect(contenu.size).toBe(0);
  });

  it('signale les personnages illisibles, dit pourquoi, garde leurs données, les supprime', async () => {
    const avant = { createObjectURL: URL.createObjectURL, revokeObjectURL: URL.revokeObjectURL };
    const creerUrl = vi.fn<(blob: Blob) => string>(() => 'blob:brut');
    Object.assign(URL, { createObjectURL: creerUrl, revokeObjectURL: vi.fn() });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    try {
      const { contenu, utilisateur } = monter('/univers/alpha/joueur', [
        { id: 'abime', packId: 'alpha', nom: 'Brenna' },
        { id: 'beta-abime', packId: 'beta' },
      ]);
      expect(
        await screen.findByText('1 personnage enregistré est illisible : il n’est pas affiché.'),
      ).toBeInTheDocument();
      await utilisateur.click(screen.getByText('Voir pourquoi, et récupérer ses données'));
      expect(screen.getByText('Brenna')).toBeVisible();
      await utilisateur.click(
        screen.getByRole('button', { name: 'Télécharger ses données (JSON)' }),
      );
      expect(JSON.parse(await creerUrl.mock.calls[0]![0].text())).toMatchObject({ nom: 'Brenna' });
      await utilisateur.click(screen.getByRole('button', { name: 'Supprimer Brenna' }));
      await utilisateur.click(screen.getByRole('button', { name: 'Annuler' }));
      await utilisateur.click(screen.getByRole('button', { name: 'Supprimer Brenna' }));
      await utilisateur.click(
        screen.getByRole('button', { name: 'Supprimer définitivement Brenna' }),
      );
      await waitFor(() => expect(contenu.has('abime')).toBe(false));
      expect(screen.queryByText(/est illisible/)).not.toBeInTheDocument();
      // Celui d'un autre système installé reste dans son univers.
      expect(contenu.has('beta-abime')).toBe(true);
    } finally {
      Object.assign(URL, avant);
      vi.restoreAllMocks();
    }
  });

  it('explique pourquoi un système ne permet pas encore de créer', async () => {
    const { utilisateur } = monter('/univers/beta/joueur');
    await screen.findByText('Aucun personnage pour l’instant.');
    await utilisateur.click(screen.getByRole('button', { name: 'Créer' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('pas encore de personnages');
  });
});

/** Les packs perso, sans aucun pack stocké. */
function sansPacksPerso(catalogue: { lister: () => readonly SystemeDeJeu[] }) {
  return creerServicesPacksPerso({
    catalogue,
    personnages: { listerBruts: () => Promise.resolve([]) },
    stockage: stockageFactice,
    depot: {
      lister: async () => [],
      lire: async () => undefined,
      enregistrer: async () => {},
      supprimer: async () => {},
    },
    horloge: { maintenant: () => new Date() },
  });
}

describe('import d’un personnage d’une autre appli', () => {
  const fichier = (texte: string) => new File([texte], 'perso.xml', { type: 'text/xml' });

  it('importe, montre le rapport et ajoute le personnage à la liste', async () => {
    const { contenu, utilisateur } = monter('/univers/alpha/joueur');
    await screen.findByText('Aucun personnage pour l’instant.');
    await utilisateur.upload(
      screen.getByLabelText('Importer depuis l’autre appli'),
      fichier('<fiche>Thorin</fiche>'),
    );
    const rapport = await screen.findByRole('region', { name: 'Import réussi : Thorin.' });
    expect(within(rapport).getByRole('heading', { name: 'Repris' })).toBeInTheDocument();
    expect(rapport).toHaveTextContent('Guerrier niveau 1');
    expect(
      within(rapport).getByRole('heading', { name: 'Devenu du contenu perso (hors SRD)' }),
    ).toBeInTheDocument();
    expect(within(rapport).queryByRole('heading', { name: 'À vérifier' })).not.toBeInTheDocument();
    expect(await screen.findByRole('list', { name: 'Mes personnages' })).toHaveTextContent(
      'Thorin',
    );
    expect(contenu.size).toBe(1);

    await utilisateur.click(screen.getByRole('button', { name: 'Fermer le rapport' }));
    expect(
      screen.queryByRole('region', { name: 'Import réussi : Thorin.' }),
    ).not.toBeInTheDocument();
  });

  it('explique un refus et n’enregistre rien', async () => {
    const { contenu, utilisateur } = monter('/univers/alpha/joueur');
    await screen.findByText('Aucun personnage pour l’instant.');
    await utilisateur.upload(
      screen.getByLabelText('Importer depuis l’autre appli'),
      fichier('%PDF-1.7'),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ce fichier n’est pas un export de l’autre appli.',
    );
    expect(contenu.size).toBe(0);
  });

  it('ne propose aucun import pour un système qui n’en a pas', async () => {
    monter('/univers/beta/joueur');
    await screen.findByText('Aucun personnage pour l’instant.');
    expect(screen.queryByRole('group', { name: 'Importer un personnage' })).not.toBeInTheDocument();
  });
});

describe('export et import JSON d’un personnage', () => {
  it('exporte un personnage en fichier JSON, puis le réimporte sans écraser l’original', async () => {
    const stocke = systeme.personnages!.nouveau('x', new Date(0), 'Brenna');
    const telecharges: Blob[] = [];
    const creerUrl = URL.createObjectURL;
    const revoquerUrl = URL.revokeObjectURL;
    URL.createObjectURL = (blob: Blob) => {
      telecharges.push(blob);
      return 'blob:test';
    };
    URL.revokeObjectURL = () => {};
    try {
      const { contenu, utilisateur } = monter('/univers/alpha/joueur', [stocke]);
      await utilisateur.click(await screen.findByRole('button', { name: 'Exporter Brenna' }));
      expect(await screen.findByRole('status')).toHaveTextContent(
        '« Personnage Brenna.json » est téléchargé.',
      );
      expect(telecharges).toHaveLength(1);
      const texte = await telecharges[0]!.text();
      expect(JSON.parse(texte)).toMatchObject({ id: 'x', nom: 'Brenna', schemaVersion: 2 });

      await utilisateur.upload(
        screen.getByLabelText('Fichier JSON (exporté par l’appli ou par le prototype)'),
        new File([texte], 'Personnage Brenna.json', { type: 'application/json' }),
      );
      const rapport = await screen.findByRole('region', { name: 'Import réussi : Brenna.' });
      expect(rapport).toHaveTextContent('existait déjà sur cet appareil');
      expect(contenu.size).toBe(2);
    } finally {
      URL.createObjectURL = creerUrl;
      URL.revokeObjectURL = revoquerUrl;
    }
  });

  it('refuse un fichier qui n’est pas du JSON, sans rien enregistrer', async () => {
    const { contenu, utilisateur } = monter('/univers/alpha/joueur');
    await screen.findByText('Aucun personnage pour l’instant.');
    await utilisateur.upload(
      screen.getByLabelText('Fichier JSON (exporté par l’appli ou par le prototype)'),
      new File(['pas du json'], 'x.json', { type: 'application/json' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('n’est pas du JSON');
    expect(contenu.size).toBe(0);
  });
});
