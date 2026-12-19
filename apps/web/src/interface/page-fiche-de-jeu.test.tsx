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
      { type: 'jet', libelle: 'Athlétisme +5', formule: '1d20+5', d20: true },
      { type: 'jet', libelle: 'Épée (dégâts)', formule: '1d8+3' },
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

describe('jets de dés', () => {
  const resultat = () => screen.getByRole('status');

  it('lance au hasard, en normal puis avec avantage, et garde l’historique', async () => {
    const { utilisateur } = monter('/univers/alpha/joueur/t/jouer', [thorin]);
    expect(await screen.findByText('Touche un jet ci-dessous pour le lancer.')).toBeInTheDocument();
    await utilisateur.click(screen.getByRole('button', { name: 'Athlétisme +5' }));
    expect(resultat()).toHaveTextContent(/^×Athlétisme \+5(\d+)d20 : \d+ \+ 5/);
    const total = Number(/\+5(\d+)d20/.exec(resultat().textContent!)![1]);
    expect(total).toBeGreaterThanOrEqual(6);
    expect(total).toBeLessThanOrEqual(25);

    await utilisateur.click(screen.getByRole('button', { name: 'avantage' }));
    expect(screen.getByRole('button', { name: 'avantage' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await utilisateur.click(screen.getByRole('button', { name: 'Athlétisme +5' }));
    expect(resultat()).toHaveTextContent('Athlétisme +5 · avantage');
    expect(resultat()).toHaveTextContent(/d20 : \d+ et \d+ \(garde \d+\) \+ 5/);
    // Les dégâts ne sont pas des jets de d20 : pas d'avantage.
    await utilisateur.click(screen.getByRole('button', { name: 'Épée (dégâts)' }));
    expect(resultat()).toHaveTextContent(/^×Épée \(dégâts\)\d+d8 : \d+ \+ 3$/);
    expect(screen.getByRole('list', { name: 'Jets précédents' }).children).toHaveLength(2);

    await utilisateur.click(screen.getByRole('button', { name: 'Fermer le résultat' }));
    expect(resultat()).toBeEmptyDOMElement();
    expect(screen.getByRole('list', { name: 'Jets précédents' }).children).toHaveLength(3);
  });

  it('avec ses propres dés : saisie, 20 naturel, erreur sur une valeur impossible', async () => {
    const { utilisateur } = monter('/univers/alpha/joueur/t/jouer', [thorin]);
    await utilisateur.click(
      await screen.findByRole('checkbox', { name: 'Je lance mes propres dés' }),
    );
    await utilisateur.click(screen.getByRole('button', { name: 'désavantage' }));
    await utilisateur.click(screen.getByRole('button', { name: 'Athlétisme +5' }));
    const saisie = screen.getByRole('group', {
      name: 'Résultat de tes dés pour : Athlétisme +5 · désavantage',
    });
    await utilisateur.type(
      within(saisie).getByRole('spinbutton', { name: 'Valeur du d20 n° 1' }),
      '20',
    );
    await utilisateur.type(
      within(saisie).getByRole('spinbutton', { name: 'Valeur du d20 n° 2' }),
      '25',
    );
    await utilisateur.click(within(saisie).getByRole('button', { name: 'Valider' }));
    expect(screen.getByRole('alert')).toHaveTextContent('La valeur 25 est impossible sur un d20.');
    await utilisateur.clear(within(saisie).getByRole('spinbutton', { name: 'Valeur du d20 n° 2' }));
    await utilisateur.type(
      within(saisie).getByRole('spinbutton', { name: 'Valeur du d20 n° 2' }),
      '20',
    );
    await utilisateur.click(within(saisie).getByRole('button', { name: 'Valider' }));
    expect(resultat()).toHaveTextContent('25');
    expect(resultat()).toHaveTextContent('20 naturel !');
    expect(screen.queryByRole('group', { name: /Résultat de tes dés/ })).not.toBeInTheDocument();

    // Annuler une saisie ; un 1 naturel est signalé aussi.
    await utilisateur.click(screen.getByRole('button', { name: 'Épée (dégâts)' }));
    await utilisateur.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(screen.queryByRole('group', { name: /Résultat de tes dés/ })).not.toBeInTheDocument();
    await utilisateur.click(screen.getByRole('button', { name: 'normal' }));
    await utilisateur.click(screen.getByRole('button', { name: 'Athlétisme +5' }));
    await utilisateur.type(screen.getByRole('spinbutton', { name: 'Valeur du d20 n° 1' }), '1');
    await utilisateur.click(screen.getByRole('button', { name: 'Valider' }));
    expect(resultat()).toHaveTextContent('1 naturel');
  });
});
