import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { echec, succes, validerPersonnage, type SystemeDeJeu } from '@compagnon/moteur';
import { creerServicesAccueil, CHOIX_VIDE } from '../application/cas-usage/accueil.ts';
import { creerServicesPacksPerso } from '../application/cas-usage/packs-perso.ts';
import { creerServicesPersonnages } from '../application/cas-usage/personnages.ts';
import type { LignePackPerso } from '../application/ports/depot-packs-perso.ts';
import { impressionFactice } from './impression-factice.ts';
import { FournisseurServices } from './services.tsx';
import { routes } from './routes.tsx';

// Un système factice qui accepte des packs perso : l'interface ne connaît aucun pack.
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
    nouveau: () => {
      throw new Error('inutile ici');
    },
    valider: validerPersonnage,
  },
  packsPerso: {
    lire(brut) {
      const pack = brut as { id: string; nom: string; dons?: number };
      return Promise.resolve(
        typeof pack.dons === 'number'
          ? succes({
              id: pack.id,
              systeme: 'alpha',
              nom: pack.nom,
              description: '',
              contenu: pack.dons ? [{ famille: 'Dons', nombre: pack.dons }] : [],
            })
          : echec('Pack perso invalide :\ndons : nombre attendu'),
      );
    },
    modele: { format: 'compagnon-jdr/pack-perso', nom: 'Modèle' },
  },
};
const sansPacksPerso: SystemeDeJeu = {
  manifeste: { ...systeme.manifeste, id: 'beta', nom: 'Bêta' },
  personnages: systeme.personnages!,
};

function monter(adresse: string, stockes: LignePackPerso[] = []) {
  const contenu = new Map<string, unknown>(stockes.map((l) => [l.cle, l]));
  const catalogue = { lister: () => [systeme, sansPacksPerso] };
  const vide = {
    listerBruts: async () => [],
    lireBrut: async () => undefined,
    enregistrer: async () => {},
    supprimer: async () => {},
  };
  const personnages = creerServicesPersonnages({
    catalogue,
    depot: vide,
    horloge: { maintenant: () => new Date(0) },
    packsPerso: { lister: async () => [] },
    identifiants: { nouveau: () => 'id' },
  });
  const services = {
    accueil: creerServicesAccueil({
      catalogue,
      depot: { lire: () => CHOIX_VIDE, enregistrer: () => {} },
    }),
    personnages,
    impression: impressionFactice(catalogue, personnages),
    packsPerso: creerServicesPacksPerso({
      catalogue,
      depot: {
        lister: async () => [...contenu.values()],
        lire: async (cle) => contenu.get(cle),
        enregistrer: async (l) => void contenu.set(l.cle, l),
        supprimer: async (cle) => void contenu.delete(cle),
      },
      horloge: { maintenant: () => new Date(Date.UTC(2026, 11, 11, 10, 0)) },
    }),
  };
  render(
    <FournisseurServices services={services}>
      <RouterProvider router={createMemoryRouter(routes, { initialEntries: [adresse] })} />
    </FournisseurServices>,
  );
  return { contenu, utilisateur: userEvent.setup() };
}

const fichier = (champs: Record<string, unknown>, nom = 'pack.json') =>
  new File(
    [
      JSON.stringify({
        format: 'compagnon-jdr/pack-perso',
        version: 1,
        systeme: 'alpha',
        id: 'mes-livres',
        nom: 'Mes livres',
        ...champs,
      }),
    ],
    nom,
    { type: 'application/json' },
  );

const champFichier = () => screen.getByLabelText('Importer un pack perso (fichier JSON)');

afterEach(() => {
  vi.restoreAllMocks();
});

describe('mes packs perso', () => {
  it('s’ouvre depuis la page des personnages', async () => {
    const { utilisateur } = monter('/univers/alpha/joueur');
    await utilisateur.click(await screen.findByRole('link', { name: 'Mes packs perso' }));
    expect(await screen.findByRole('heading', { name: 'Mes packs perso' })).toBeInTheDocument();
    expect(await screen.findByText('Aucun pack perso pour l’instant.')).toBeInTheDocument();
  });

  it('n’est pas proposé dans un univers qui n’accepte pas de pack perso', async () => {
    monter('/univers/beta/joueur');
    await screen.findByText('Aucun personnage pour l’instant.');
    expect(screen.queryByRole('link', { name: 'Mes packs perso' })).not.toBeInTheDocument();
  });

  it('le dit si on y arrive quand même', async () => {
    monter('/univers/beta/packs-perso');
    expect(
      await screen.findByText('Cet univers n’accepte pas encore de pack perso.'),
    ).toBeInTheDocument();
  });

  it('importe un fichier, l’affiche avec le badge « perso », puis le remplace', async () => {
    const { contenu, utilisateur } = monter('/univers/alpha/packs-perso');
    await screen.findByText('Aucun pack perso pour l’instant.');

    await utilisateur.upload(champFichier(), fichier({ dons: 2 }));
    expect(await screen.findByRole('status')).toHaveTextContent('« Mes livres » est importé.');
    const ligne = within(await screen.findByRole('list', { name: 'Mes packs perso' })).getByRole(
      'listitem',
    );
    expect(ligne).toHaveTextContent('Mes livres');
    expect(within(ligne).getByText('perso')).toBeInTheDocument();
    expect(ligne).toHaveTextContent('Dons : 2');
    expect(ligne).toHaveTextContent('Importé le 11 décembre 2026');
    expect(contenu.size).toBe(1);

    await utilisateur.upload(champFichier(), fichier({ dons: 3, nom: 'Mes livres v2' }));
    expect(await screen.findByText(/il remplace l’ancienne version/)).toBeInTheDocument();
    expect(await screen.findByText('Dons : 3')).toBeInTheDocument();
    expect(contenu.size).toBe(1);
  });

  it('explique ce qui ne va pas, ligne par ligne, sans rien enregistrer', async () => {
    const { contenu, utilisateur } = monter('/univers/alpha/packs-perso');
    await screen.findByText('Aucun pack perso pour l’instant.');

    await utilisateur.upload(champFichier(), fichier({ dons: 'deux' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('dons : nombre attendu');

    await utilisateur.upload(
      champFichier(),
      new File(['pas du JSON'], 'pack.json', { type: 'application/json' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('n’est pas un JSON valide');
    expect(contenu.size).toBe(0);
  });

  it('supprime un pack après confirmation', async () => {
    const { contenu, utilisateur } = monter('/univers/alpha/packs-perso', [
      {
        cle: 'alpha:mes-livres',
        systeme: 'alpha',
        id: 'mes-livres',
        importeLe: '2026-12-10T10:00:00.000Z',
        contenu: { id: 'mes-livres', nom: 'Mes livres', dons: 0 },
      },
    ]);
    expect(await screen.findByText('Vide')).toBeInTheDocument();
    await utilisateur.click(screen.getByRole('button', { name: 'Supprimer Mes livres' }));
    await utilisateur.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(contenu.size).toBe(1);

    await utilisateur.click(screen.getByRole('button', { name: 'Supprimer Mes livres' }));
    await utilisateur.click(
      screen.getByRole('button', { name: 'Supprimer définitivement Mes livres' }),
    );
    expect(await screen.findByText('Aucun pack perso pour l’instant.')).toBeInTheDocument();
    expect(contenu.size).toBe(0);
  });

  it('signale les packs stockés devenus illisibles', async () => {
    monter('/univers/alpha/packs-perso', [
      {
        cle: 'alpha:abime',
        systeme: 'alpha',
        id: 'abime',
        importeLe: '2026-12-10T10:00:00.000Z',
        contenu: { id: 'abime', nom: 'Abîmé' },
      },
    ]);
    expect(await screen.findByRole('status')).toHaveTextContent(
      '1 pack perso enregistré est illisible',
    );
  });

  it('propose le modèle au téléchargement, sans passer par le réseau', async () => {
    // jsdom ne fournit pas ces deux fonctions : on les remplace le temps du test.
    const avant = { createObjectURL: URL.createObjectURL, revokeObjectURL: URL.revokeObjectURL };
    const creerUrl = vi.fn<(blob: Blob) => string>(() => 'blob:modele');
    Object.assign(URL, { createObjectURL: creerUrl, revokeObjectURL: vi.fn() });
    const clic = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    try {
      const { utilisateur } = monter('/univers/alpha/packs-perso');
      await utilisateur.click(await screen.findByRole('button', { name: 'Télécharger le modèle' }));
      expect(clic).toHaveBeenCalledOnce();
      const blob = creerUrl.mock.calls[0]![0];
      expect(JSON.parse(await blob.text())).toEqual(systeme.packsPerso!.modele);
    } finally {
      Object.assign(URL, avant);
    }
  });
});
