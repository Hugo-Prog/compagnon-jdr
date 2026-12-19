import { describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router';
import {
  validerPersonnage,
  type EditeurPersonnage,
  type Personnage,
  type SystemeDeJeu,
} from '@compagnon/moteur';
import { creerServicesAccueil, CHOIX_VIDE } from '../application/cas-usage/accueil.ts';
import { creerServicesPacksPerso } from '../application/cas-usage/packs-perso.ts';
import { creerServicesPersonnages } from '../application/cas-usage/personnages.ts';
import { impressionFactice, stockageFactice } from './impression-factice.ts';
import { FournisseurServices } from './services.tsx';
import { routes } from './routes.tsx';

/**
 * Un éditeur factice dont la fiche de jeu utilise tous les nouveaux blocs : l'interface ne
 * connaît aucun pack. Compteurs : `pv` (sur 20), `sorts` (cases sur 3), `repos` (nombre).
 */
const editeur: EditeurPersonnage = {
  etapes: () => [],
  etape: () => ({ titre: '', blocs: [] }),
  resume: (p) => ({ titre: p.nom, blocs: [] }),
  jeu: (p) => ({
    titre: p.nom,
    intro: 'Fiche de jeu factice.',
    blocs: [
      {
        type: 'jauge',
        libelle: 'Points de vie',
        valeur: p.compteurs.pv ?? 20,
        max: 20,
        detail: 'PV temporaires : 0',
      },
      {
        type: 'saisie',
        libelle: 'Montant',
        min: 0,
        max: 99,
        boutons: [
          { cle: 'degats', libelle: 'Dégâts', ton: 'danger' },
          { cle: 'soins', libelle: 'Soins', ton: 'succes' },
        ],
        indication: 'Les dégâts entament d’abord les PV temporaires.',
      },
      {
        type: 'chiffres',
        elements: [
          { libelle: 'CA', valeur: '18' },
          { libelle: 'Vitesse', valeur: '9 m' },
        ],
      },
      {
        type: 'cases',
        cle: 'sorts',
        libelle: 'Emplacements',
        detail: 'repos long',
        valeur: p.compteurs.sorts ?? 0,
        max: 3,
      },
      {
        type: 'bouton',
        cle: 'repos',
        libelle: 'Repos long',
        principal: true,
        confirmation: 'Repos long : tout revient.',
      },
      { type: 'bouton', cle: 'cri', libelle: 'Cri', principal: true },
    ],
  }),
  appliquer: (p, { cle, valeur }) => {
    const pv = p.compteurs.pv ?? 20;
    const n = Number(valeur);
    const compteurs: Record<string, number> =
      cle === 'degats'
        ? { pv: Math.max(0, pv - n) }
        : cle === 'soins'
          ? { pv: Math.min(20, pv + n) }
          : cle === 'sorts'
            ? { sorts: n }
            : cle === 'repos'
              ? { pv: 20, sorts: 0, repos: (p.compteurs.repos ?? 0) + 1 }
              : {};
    return { ...p, compteurs: { ...p.compteurs, ...compteurs } };
  },
  terminer: (p) => p,
};

const manifeste = {
  version: '1.0.0',
  nom: 'Alpha',
  description: '',
  licence: { nom: 'MIT', url: '', attribution: '' },
  origine: 'livre-avec-appli' as const,
};
const nouveau = (id: string, maintenant: Date, nom = '', packId = 'alpha'): Personnage => ({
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
  majLe: maintenant.toISOString(),
});
const systeme: SystemeDeJeu = {
  manifeste: { ...manifeste, id: 'alpha' },
  personnages: { nouveau, valider: validerPersonnage, editeur: async () => editeur },
};
// Un système sans fiche de jeu.
const { jeu: _sansJeu, ...editeurSansJeu } = editeur;
void _sansJeu;
const beta: SystemeDeJeu = {
  manifeste: { ...manifeste, id: 'beta', nom: 'Bêta' },
  personnages: {
    nouveau: (id, m, nom) => nouveau(id, m, nom, 'beta'),
    valider: validerPersonnage,
    editeur: async () => editeurSansJeu,
  },
};

function monter(adresse: string, stockes: Personnage[]) {
  const contenu = new Map<string, unknown>(stockes.map((p) => [p.id, p]));
  const catalogue = { lister: () => [systeme, beta] };
  const personnages = creerServicesPersonnages({
    catalogue,
    depot: {
      listerBruts: async () => [...contenu.values()],
      lireBrut: async (id) => contenu.get(id),
      enregistrer: async (p) => void contenu.set(p.id, p),
      supprimer: async (id) => void contenu.delete(id),
    },
    horloge: { maintenant: () => new Date(Date.UTC(2026, 11, 19, 10)) },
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
      }}
    >
      <RouterProvider router={createMemoryRouter(routes, { initialEntries: [adresse] })} />
    </FournisseurServices>,
  );
  return { contenu, utilisateur: userEvent.setup() };
}

const thorin = nouveau('t', new Date(Date.UTC(2026, 11, 1)), 'Thorin');
const compteurs = (contenu: Map<string, unknown>) => (contenu.get('t') as Personnage).compteurs;

describe('fiche de jeu', () => {
  it('s’ouvre depuis la liste des personnages et depuis « Mon personnage »', async () => {
    const { utilisateur } = monter('/univers/alpha/joueur', [thorin]);
    await utilisateur.click(await screen.findByRole('link', { name: 'Jouer Thorin' }));
    expect(await screen.findByText('Fiche de jeu factice.')).toBeInTheDocument();
    await utilisateur.click(screen.getByRole('link', { name: 'Mon personnage' }));
    await utilisateur.click(await screen.findByRole('link', { name: 'Jouer (fiche de jeu)' }));
    expect(await screen.findByText('Fiche de jeu factice.')).toBeInTheDocument();
  });

  it('jauge, saisie, chiffres et cases : chaque geste s’affiche et s’enregistre', async () => {
    const { contenu, utilisateur } = monter('/univers/alpha/joueur/t/jouer', [thorin]);
    expect(await screen.findByLabelText('Points de vie : 20 sur 20')).toBeInTheDocument();
    expect(screen.getByText('PV temporaires : 0')).toBeInTheDocument();
    expect(screen.getByText('18').closest('div')).toHaveTextContent('18CA');

    const degats = screen.getByRole('button', { name: 'Dégâts' });
    expect(degats).toBeDisabled();
    await utilisateur.type(screen.getByRole('spinbutton', { name: 'Montant' }), '7');
    await utilisateur.click(degats);
    expect(await screen.findByLabelText('Points de vie : 13 sur 20')).toBeInTheDocument();
    expect(screen.getByRole('spinbutton', { name: 'Montant' })).toHaveValue(null);
    await utilisateur.type(screen.getByRole('spinbutton', { name: 'Montant' }), '150');
    expect(screen.getByRole('button', { name: 'Soins' })).toBeDisabled();
    await utilisateur.clear(screen.getByRole('spinbutton', { name: 'Montant' }));
    await utilisateur.type(screen.getByRole('spinbutton', { name: 'Montant' }), '3');
    await utilisateur.click(screen.getByRole('button', { name: 'Soins' }));
    expect(await screen.findByLabelText('Points de vie : 16 sur 20')).toBeInTheDocument();

    const cases = within(screen.getByRole('group', { name: 'Emplacements' }));
    await utilisateur.click(cases.getByRole('checkbox', { name: 'Emplacements : case 2 sur 3' }));
    expect(cases.getAllByRole('checkbox').map((c) => (c as HTMLInputElement).checked)).toEqual([
      true,
      true,
      false,
    ]);
    // Recliquer la dernière case cochée la décoche.
    await utilisateur.click(cases.getByRole('checkbox', { name: 'Emplacements : case 2 sur 3' }));
    expect(cases.getAllByRole('checkbox').map((c) => (c as HTMLInputElement).checked)).toEqual([
      true,
      false,
      false,
    ]);
    await waitFor(() => expect(compteurs(contenu)).toMatchObject({ pv: 16, sorts: 1 }));
  });

  it('un bouton à confirmer montre ce qui va changer, puis agit ou s’annule', async () => {
    const { contenu, utilisateur } = monter('/univers/alpha/joueur/t/jouer', [thorin]);
    await utilisateur.click(await screen.findByRole('button', { name: 'Repos long' }));
    const dialogue = screen.getByRole('alertdialog', { name: 'Repos long' });
    expect(dialogue).toHaveTextContent('Repos long : tout revient.');
    await utilisateur.click(within(dialogue).getByRole('button', { name: 'Annuler' }));
    expect(compteurs(contenu).repos).toBeUndefined();

    await utilisateur.click(screen.getByRole('button', { name: 'Repos long' }));
    await utilisateur.click(screen.getByRole('button', { name: 'Confirmer : repos long' }));
    await waitFor(() => expect(compteurs(contenu).repos).toBe(1));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    // Un bouton sans confirmation agit aussitôt.
    await utilisateur.click(screen.getByRole('button', { name: 'Cri' }));
  });

  it('le dit si le système n’a pas de fiche de jeu, ou si le personnage manque', async () => {
    monter('/univers/beta/joueur/b/jouer', [nouveau('b', new Date(0), 'Bob', 'beta')]);
    expect(
      await screen.findByText('Ce système n’a pas encore de fiche de jeu.'),
    ).toBeInTheDocument();
  });

  it('un personnage introuvable affiche l’erreur', async () => {
    monter('/univers/alpha/joueur/absent/jouer', []);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});
