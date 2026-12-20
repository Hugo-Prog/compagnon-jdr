import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { validerPersonnage, type Compendium, type SystemeDeJeu } from '@compagnon/moteur';
import { creerServicesAccueil, CHOIX_VIDE } from '../application/cas-usage/accueil.ts';
import { creerServicesCompendium } from '../application/cas-usage/compendium.ts';
import { creerServicesPacksPerso } from '../application/cas-usage/packs-perso.ts';
import { creerServicesPersonnages } from '../application/cas-usage/personnages.ts';
import { impressionFactice, stockageFactice } from './impression-factice.ts';
import { FournisseurServices } from './services.tsx';
import { routes } from './routes.tsx';

const recueil: Compendium = {
  familles: [
    { id: 'sorts', libelle: 'Sorts' },
    { id: 'dons', libelle: 'Dons' },
  ],
  filtres: [
    {
      cle: 'niveau',
      libelle: 'Niveau',
      famille: 'sorts',
      options: [
        { valeur: '1', libelle: 'Niveau 1' },
        { valeur: '3', libelle: 'Niveau 3' },
      ],
    },
  ],
  entrees: [
    {
      id: 'f',
      famille: 'sorts',
      nom: 'Bouclier de la foi',
      autresNoms: ['Shield of Faith'],
      resume: 'Niveau 1 · Abjuration',
      details: [{ terme: 'Portée', definition: '18 m' }],
      html: '<p>Un champ chatoyant.</p>',
      filtres: { niveau: '1' },
    },
    {
      id: 'r',
      famille: 'sorts',
      nom: 'Rayon du veilleur',
      autresNoms: [],
      resume: 'Niveau 1 · Évocation',
      details: [],
      html: '',
      filtres: { niveau: '1' },
      perso: true,
      pack: 'Mes livres',
    },
    {
      id: 'v',
      famille: 'dons',
      nom: 'Vigilant',
      autresNoms: [],
      resume: 'Don d’origine',
      details: [],
      html: '<p>Toujours aux aguets.</p>',
      filtres: {},
      vo: true,
    },
  ],
};

const manifeste = {
  version: '1.0.0',
  nom: 'Alpha',
  description: '',
  licence: { nom: 'MIT', url: '', attribution: '' },
  origine: 'livre-avec-appli' as const,
};
const systeme: SystemeDeJeu = {
  manifeste: { ...manifeste, id: 'alpha' },
  personnages: {
    nouveau: () => {
      throw new Error('inutile ici');
    },
    valider: validerPersonnage,
  },
  compendium: { charger: async () => recueil },
};
const beta: SystemeDeJeu = { manifeste: { ...manifeste, id: 'beta', nom: 'Bêta' } };

function monter(adresse: string) {
  const catalogue = { lister: () => [systeme, beta] };
  const memoire: Record<string, Record<string, string>> = {};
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
    identifiants: { nouveau: () => 'n' },
  });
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
          personnages: { listerBruts: async () => [] },
          stockage: stockageFactice,
          depot: {
            lister: async () => [],
            lire: async () => undefined,
            enregistrer: async () => {},
            supprimer: async () => {},
          },
          horloge: { maintenant: () => new Date(0) },
        }),
        impression: impressionFactice(catalogue, personnages),
        compendium: creerServicesCompendium({
          catalogue,
          packsPerso: { lister: async () => [] },
          creerIndex: (docs) => ({
            chercher: (t) =>
              docs
                .filter((d) =>
                  `${d.nom} ${d.autresNoms} ${d.texte}`.toLowerCase().includes(t.toLowerCase()),
                )
                .map((d) => d.id),
          }),
          filtres: {
            lire: (s) => memoire[s] ?? {},
            enregistrer: (s, f) => void (memoire[s] = { ...f }),
          },
        }),
      }}
    >
      <RouterProvider router={createMemoryRouter(routes, { initialEntries: [adresse] })} />
    </FournisseurServices>,
  );
  return { memoire, utilisateur: userEvent.setup() };
}

describe('compendium', () => {
  it('s’ouvre depuis la liste des personnages, cherche et montre une fiche', async () => {
    const { utilisateur } = monter('/univers/alpha/joueur');
    await utilisateur.click(await screen.findByRole('link', { name: 'Compendium' }));
    expect(await screen.findByRole('status')).toHaveTextContent('3 résultats');
    expect(screen.getByText('Choisis un résultat pour lire sa fiche.')).toBeInTheDocument();

    await utilisateur.type(
      screen.getByRole('searchbox', { name: 'Rechercher dans le compendium' }),
      'shield',
    );
    expect(screen.getByRole('status')).toHaveTextContent('1 résultat');
    await utilisateur.click(screen.getByRole('button', { name: /Bouclier de la foi/ }));
    const fiche = screen.getByRole('article', { name: 'Bouclier de la foi' });
    expect(fiche).toHaveTextContent('Niveau 1 · Abjuration');
    expect(fiche).toHaveTextContent('Portée18 m');
    expect(fiche).toHaveTextContent('Un champ chatoyant.');
    await utilisateur.click(within(fiche).getByRole('button', { name: '‹ Résultats' }));
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
  });

  it('filtre par famille et par filtre de la famille, badges compris, et retient ses choix', async () => {
    const { memoire, utilisateur } = monter('/univers/alpha/compendium');
    await screen.findByRole('status');
    await utilisateur.click(screen.getByRole('button', { name: 'Dons' }));
    expect(screen.getByRole('status')).toHaveTextContent('1 résultat');
    expect(screen.getByRole('button', { name: /Vigilant/ })).toHaveTextContent('VO');
    expect(screen.queryByRole('combobox', { name: 'Niveau' })).not.toBeInTheDocument();

    await utilisateur.click(screen.getByRole('button', { name: 'Sorts' }));
    expect(screen.getByRole('button', { name: /Rayon du veilleur/ })).toHaveTextContent(
      'perso : Mes livres',
    );
    await utilisateur.selectOptions(screen.getByRole('combobox', { name: 'Niveau' }), '3');
    expect(screen.getByRole('status')).toHaveTextContent('0 résultat');
    expect(
      screen.getByText('Aucun résultat : essaie un autre mot ou retire un filtre.'),
    ).toBeInTheDocument();
    expect(memoire.alpha).toEqual({ _famille: 'sorts', niveau: '3' });

    // Une fiche sans texte le dit.
    await utilisateur.selectOptions(screen.getByRole('combobox', { name: 'Niveau' }), '');
    await utilisateur.click(screen.getByRole('button', { name: /Rayon du veilleur/ }));
    expect(screen.getByText('Pas de texte de règles pour cet élément.')).toBeInTheDocument();
  });

  it('ouvre directement une fiche par son adresse', async () => {
    monter('/univers/alpha/compendium?entree=dons:v');
    expect(await screen.findByRole('article', { name: /Vigilant/ })).toHaveTextContent(
      'Toujours aux aguets.',
    );
  });

  it('le dit si l’univers n’a pas de compendium', async () => {
    monter('/univers/beta/compendium');
    expect(
      await screen.findByText('Cet univers n’a pas encore de compendium.'),
    ).toBeInTheDocument();
  });
});
