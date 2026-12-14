import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router';
import {
  succes,
  validerPersonnage,
  type PlanImpression,
  type SystemeDeJeu,
} from '@compagnon/moteur';
import { creerServicesAccueil, CHOIX_VIDE } from '../application/cas-usage/accueil.ts';
import { creerServicesPacksPerso } from '../application/cas-usage/packs-perso.ts';
import { creerServicesPersonnages } from '../application/cas-usage/personnages.ts';
import { impressionFactice, stockageFactice } from './impression-factice.ts';
import { FournisseurServices } from './services.tsx';
import { routes } from './routes.tsx';

const plan: PlanImpression = { pages: 3, format: { largeur: 1, hauteur: 1 }, instructions: [] };

// Un système factice qui sait imprimer : l'interface ne connaît aucun pack.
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
  },
  impression: {
    fichesOfficielles: [
      { id: 'officielle', nom: 'fiche officielle A4', pages: 3, empreintes: ['empreinte-5'] },
    ],
    planFicheOfficielle: async () => succes(plan),
    planFicheMaison: async () => succes(plan),
  },
};
const sansImpression: SystemeDeJeu = {
  manifeste: { ...systeme.manifeste, id: 'beta', nom: 'Bêta' },
  personnages: systeme.personnages!,
};

function monter(adresse: string) {
  const brenna = systeme.personnages!.nouveau('brenna', new Date(0), 'Brenna');
  const contenu = new Map<string, unknown>([['brenna', brenna]]);
  const catalogue = { lister: () => [systeme, sansImpression] };
  const personnages = creerServicesPersonnages({
    catalogue,
    depot: {
      listerBruts: async () => [...contenu.values()],
      lireBrut: async (id) => contenu.get(id),
      enregistrer: async (p) => void contenu.set(p.id, p),
      supprimer: async (id) => void contenu.delete(id),
    },
    horloge: { maintenant: () => new Date(0) },
    packsPerso: { lister: async () => [] },
    identifiants: { nouveau: () => 'id' },
  });
  const impression = impressionFactice(catalogue, personnages);
  render(
    <FournisseurServices
      services={{
        accueil: creerServicesAccueil({
          catalogue,
          depot: { lire: () => CHOIX_VIDE, enregistrer: () => {} },
        }),
        personnages,
        packsPerso: creerServicesPacksPerso({
          catalogue,
          personnages: { listerBruts: () => Promise.resolve([]) },
          stockage: stockageFactice,
          depot: {
            lister: async () => [],
            lire: async () => undefined,
            enregistrer: async () => {},
            supprimer: async () => {},
          },
          horloge: { maintenant: () => new Date(0) },
        }),
        impression,
      }}
    >
      <RouterProvider router={createMemoryRouter(routes, { initialEntries: [adresse] })} />
    </FournisseurServices>,
  );
  return { impression, utilisateur: userEvent.setup() };
}

const pdf = (texte: string, nom = 'fiche.pdf') =>
  new File([texte], nom, { type: 'application/pdf' });

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:fiche');
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('imprimer ma fiche', () => {
  it('s’ouvre depuis la liste des personnages', async () => {
    const { utilisateur } = monter('/univers/alpha/joueur');
    await utilisateur.click(await screen.findByRole('link', { name: 'Imprimer Brenna' }));
    expect(
      await screen.findByRole('heading', { name: 'Imprimer la fiche de Brenna' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Placement calibré sur la fiche officielle A4.')).toBeInTheDocument();
  });

  it('imprime la fiche maison et propose le PDF', async () => {
    const { utilisateur } = monter('/univers/alpha/joueur/brenna/imprimer');
    await utilisateur.click(
      await screen.findByRole('button', { name: 'Imprimer la fiche maison' }),
    );
    expect(await screen.findByText(/PDF prêt : Fiche maison Brenna\.pdf/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Télécharger le PDF' })).toHaveAttribute(
      'download',
      'Fiche maison Brenna.pdf',
    );
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalled();
  });

  it('fiche officielle : refuse une fiche trop courte, garde une fiche reconnue, l’oublie', async () => {
    const { utilisateur, impression } = monter('/univers/alpha/joueur/brenna/imprimer');
    const imprimer = await screen.findByRole('button', { name: 'Imprimer ma fiche officielle' });
    expect(imprimer).toBeDisabled();
    expect(screen.getByText('Aucune fiche vierge enregistrée pour l’instant.')).toBeInTheDocument();

    await utilisateur.upload(screen.getByLabelText('Choisir ma fiche vierge (PDF)'), pdf('pdf:2'));
    expect(await screen.findByRole('alert')).toHaveTextContent('il en faut 3');
    expect(impression.fiches.size).toBe(0);

    await utilisateur.upload(screen.getByLabelText('Choisir ma fiche vierge (PDF)'), pdf('pdf:3'));
    expect(await screen.findByText('Fiche reconnue : fiche officielle A4.')).toBeInTheDocument();
    expect(screen.getByText(/^Fiche vierge enregistrée : fiche\.pdf/)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    await utilisateur.click(screen.getByRole('button', { name: 'Imprimer ma fiche officielle' }));
    expect(await screen.findByText(/PDF prêt : Fiche Brenna\.pdf/)).toBeInTheDocument();

    await utilisateur.click(screen.getByRole('button', { name: 'Oublier cette fiche' }));
    expect(
      await screen.findByText('Aucune fiche vierge enregistrée pour l’instant.'),
    ).toBeInTheDocument();
  });

  it('une fiche inconnue est imprimable, avec un avertissement et son empreinte', async () => {
    const { utilisateur } = monter('/univers/alpha/joueur/brenna/imprimer');
    await utilisateur.upload(
      await screen.findByLabelText('Choisir ma fiche vierge (PDF)'),
      pdf('pdf:10', 'autre.pdf'),
    );
    expect(await screen.findByRole('note')).toHaveTextContent('n’est pas reconnue');
    expect(screen.getByText('Empreinte du fichier : empreinte-6')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Imprimer ma fiche officielle' })).toBeEnabled();
    expect(screen.getByLabelText('Remplacer ma fiche vierge (PDF)')).toBeInTheDocument();
  });

  it('règle le décalage en mm, et refuse une valeur hors limites', async () => {
    const { utilisateur } = monter('/univers/alpha/joueur/brenna/imprimer');
    await utilisateur.click(await screen.findByText('Ajuster le placement'));
    const droite = screen.getByLabelText('Vers la droite (mm)');
    await utilisateur.clear(droite);
    await utilisateur.type(droite, '40');
    expect(await screen.findByRole('alert')).toHaveTextContent('entre −30 et 30 mm');
    await utilisateur.clear(droite);
    await utilisateur.type(droite, '2');
    await utilisateur.type(screen.getByLabelText('Vers le bas (mm)'), '{backspace}1');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('signale un univers qui ne sait pas imprimer, ou un personnage inconnu', async () => {
    monter('/univers/beta/joueur/brenna/imprimer');
    expect(
      await screen.findByText('Cet univers ne sait pas encore imprimer de fiche.'),
    ).toBeInTheDocument();
  });

  it('personnage inconnu : page introuvable', async () => {
    monter('/univers/alpha/joueur/absent/imprimer');
    expect(await screen.findByRole('heading', { name: 'Page introuvable' })).toBeInTheDocument();
  });
});
