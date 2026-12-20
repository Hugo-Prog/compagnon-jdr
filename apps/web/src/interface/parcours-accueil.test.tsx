import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router';
import type { ManifesteSysteme, SystemeDeJeu } from '@compagnon/moteur';
import {
  CHOIX_VIDE,
  creerServicesAccueil,
  type ChoixAccueil,
} from '../application/cas-usage/accueil.ts';
import { creerServicesPacksPerso } from '../application/cas-usage/packs-perso.ts';
import { creerServicesPersonnages } from '../application/cas-usage/personnages.ts';
import { creerServicesPreferences } from '../application/cas-usage/preferences.ts';
import type { Theme } from '../application/ports/preferences.ts';
import { impressionFactice, stockageFactice } from './impression-factice.ts';
import { FournisseurServices } from './services.tsx';
import { routes } from './routes.tsx';

// Des systèmes factices : l'interface ne connaît aucun pack précis.
const manifeste = (id: string, nom: string, attribution: string): ManifesteSysteme => ({
  id,
  version: '1.0.0',
  nom,
  description: `Description de ${nom}`,
  licence: { nom: 'CC-BY-4.0', url: 'https://example.org', attribution },
  origine: 'livre-avec-appli',
});
const ALPHA = manifeste('alpha', 'Alpha', 'Mention Alpha.');
const BETA = manifeste('beta', 'Bêta', 'Mention Bêta.');

/** Monte l'appli à une adresse donnée, avec un stockage en mémoire. */
function monter(adresse = '/', depart: ChoixAccueil = CHOIX_VIDE) {
  let stocke = depart;
  let theme: Theme = 'auto';
  const preferences = creerServicesPreferences({
    depot: { lireTheme: () => theme, enregistrerTheme: (t) => (theme = t) },
  });
  const catalogue = { lister: () => [{ manifeste: BETA }, { manifeste: ALPHA }] };
  const accueil = creerServicesAccueil({
    catalogue,
    depot: { lire: () => stocke, enregistrer: (c) => (stocke = c) },
  });
  const personnages = creerServicesPersonnages({
    catalogue,
    depot: {
      listerBruts: async () => [],
      lireBrut: async () => undefined,
      enregistrer: async () => {},
      supprimer: async () => {},
    },
    horloge: { maintenant: () => new Date(0) },
    packsPerso: { lister: async () => [] },
    identifiants: { nouveau: () => 'id' },
  });
  const routeur = createMemoryRouter(routes, { initialEntries: [adresse] });
  render(
    <FournisseurServices
      services={{
        accueil,
        personnages,
        packsPerso: sansPacksPerso(catalogue),
        impression: impressionFactice(catalogue, personnages),
        preferences,
      }}
    >
      <RouterProvider router={routeur} />
    </FournisseurServices>,
  );
  return { routeur, stocke: () => stocke, theme: () => theme, utilisateur: userEvent.setup() };
}

const carte = (nom: string) => screen.getByRole('button', { name: new RegExp(`^${nom}`) });

describe('thème', () => {
  it('suit le système par défaut, puis force le thème choisi et le retient', async () => {
    const { theme, utilisateur } = monter();
    const choix = screen.getByRole('combobox', { name: 'Thème' });
    expect(choix).toHaveValue('auto');
    expect(document.documentElement.dataset.theme).toBeUndefined();
    await utilisateur.selectOptions(choix, 'sombre');
    expect(document.documentElement.dataset.theme).toBe('sombre');
    expect(theme()).toBe('sombre');
    await utilisateur.selectOptions(choix, 'auto');
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });
});

describe('accueil : univers puis rôle', () => {
  it('liste les univers installés avec leur licence et leur mention', () => {
    monter();
    expect(screen.getByRole('heading', { name: 'Choisis ton univers' })).toBeInTheDocument();
    expect(within(carte('Alpha')).getByText('Licence : CC-BY-4.0')).toBeInTheDocument();
    expect(screen.getByText('Mention Alpha.')).toBeInTheDocument();
    expect(screen.getByText('Mention Bêta.')).toBeInTheDocument();
  });

  it('mène du choix de l’univers au rôle, puis à l’espace du joueur', async () => {
    const { routeur, stocke, utilisateur } = monter();
    await utilisateur.click(carte('Bêta'));
    expect(routeur.state.location.pathname).toBe('/univers/beta');
    expect(screen.getByRole('heading', { name: 'Quel est ton rôle ?' })).toBeInTheDocument();
    expect(screen.getByText('Univers : Bêta')).toBeInTheDocument();

    await utilisateur.click(carte('Joueur'));
    expect(routeur.state.location.pathname).toBe('/univers/beta/joueur');
    expect(screen.getByRole('heading', { name: 'Mes personnages' })).toBeInTheDocument();
    expect(stocke()).toEqual({ dernierUnivers: 'beta', roles: { beta: 'joueur' } });
    // En pied de page, seulement la mention de l'univers en cours.
    expect(screen.getByText('Mention Bêta.')).toBeInTheDocument();
    expect(screen.queryByText('Mention Alpha.')).not.toBeInTheDocument();
  });

  it('mène le maître du jeu à ses campagnes', async () => {
    const { routeur, utilisateur } = monter('/univers/alpha');
    await utilisateur.click(carte('Maître du jeu'));
    expect(routeur.state.location.pathname).toBe('/univers/alpha/mj');
    expect(screen.getByRole('heading', { name: 'Mes campagnes' })).toBeInTheDocument();
  });

  it('présélectionne le dernier univers et propose de reprendre d’un appui', async () => {
    const { routeur, utilisateur } = monter('/', {
      dernierUnivers: 'beta',
      roles: { beta: 'mj' },
    });
    const cartes = screen.getAllByRole('listitem');
    expect(cartes[0]).toHaveTextContent('Bêta');
    expect(within(carte('Bêta')).getByText('Dernier utilisé')).toBeInTheDocument();

    await utilisateur.click(
      screen.getByRole('button', { name: 'Reprendre : Bêta, Maître du jeu' }),
    );
    expect(routeur.state.location.pathname).toBe('/univers/beta/mj');
  });

  it('ne propose pas de reprendre tant que le rôle n’est pas choisi', () => {
    monter('/', { dernierUnivers: 'beta', roles: {} });
    expect(screen.queryByRole('button', { name: /^Reprendre/ })).not.toBeInTheDocument();
  });

  it('montre le rôle retenu pour l’univers et permet d’en changer', async () => {
    const { stocke, utilisateur } = monter('/univers/alpha', {
      dernierUnivers: 'alpha',
      roles: { alpha: 'joueur' },
    });
    expect(within(carte('Joueur')).getByText('Ton dernier choix')).toBeInTheDocument();
    await utilisateur.click(carte('Maître du jeu'));
    expect(stocke().roles).toEqual({ alpha: 'mj' });
  });

  it('revient au choix du rôle depuis le bandeau', async () => {
    const { routeur, utilisateur } = monter('/univers/alpha/joueur');
    expect(screen.getByText('Rôle : Joueur')).toBeInTheDocument();
    await utilisateur.click(screen.getByRole('link', { name: 'Changer' }));
    expect(routeur.state.location.pathname).toBe('/univers/alpha');
  });

  it.each(['/univers/inconnu', '/univers/inconnu/joueur', '/univers/inconnu/mj', '/nimporte'])(
    'affiche une page introuvable pour %s',
    (adresse) => {
      monter(adresse);
      expect(screen.getByRole('heading', { name: 'Page introuvable' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Revenir à l’accueil' })).toBeInTheDocument();
    },
  );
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
