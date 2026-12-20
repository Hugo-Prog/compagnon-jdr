import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router';
import {
  echec,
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
 * Un éditeur factice, qui décrit ses écrans avec tous les types de blocs : l'interface ne
 * connaît aucun pack. Ses choix : une classe, des compétences (2 au plus), un nom.
 */
const choix = (p: Personnage) =>
  p.choix as { classe?: string; competences?: readonly string[]; niveau: number };

const editeur: EditeurPersonnage = {
  etapes: (p) => [
    { id: 'classe', titre: 'Classe', manque: choix(p).classe ? '' : 'Choisis une classe.' },
    {
      id: 'competences',
      titre: 'Compétences',
      manque:
        (choix(p).competences ?? []).length === 2
          ? ''
          : `Choisis 2 compétences (${(choix(p).competences ?? []).length} pour l’instant).`,
    },
    { id: 'fin', titre: 'Finaliser', manque: p.nom ? '' : 'Donne un nom.' },
  ],
  etape(p, id) {
    if (id === 'competences')
      return {
        titre: 'Tes compétences',
        blocs: [
          {
            type: 'choixMultiple',
            cle: 'competences',
            titre: 'Compétences',
            valeurs: choix(p).competences ?? [],
            max: 2,
            options: [
              { valeur: 'ath', libelle: 'Athlétisme' },
              { valeur: 'prc', libelle: 'Perception', etiquettes: ['Sag'] },
              { valeur: 'ste', libelle: 'Discrétion', detail: 'déjà acquise', desactivee: true },
              { valeur: 'sur', libelle: 'Survie' },
            ],
          },
        ],
      };
    if (id === 'fin')
      return {
        titre: 'Dernière touche',
        blocs: [
          { type: 'texte', cle: 'nom', libelle: 'Nom du personnage', valeur: p.nom },
          {
            type: 'texte',
            cle: 'histoire',
            libelle: 'Histoire',
            valeur: String(p.choix['histoire'] ?? ''),
            multiligne: true,
          },
        ],
      };
    return {
      titre: 'Quelle classe ?',
      intro: 'Le premier choix.',
      blocs: [
        {
          type: 'nombre',
          cle: 'niveau',
          libelle: 'Niveau',
          valeur: choix(p).niveau,
          min: 1,
          max: 20,
          boutons: true,
        },
        {
          type: 'choixUnique',
          cle: 'classe',
          titre: 'Classes',
          valeur: choix(p).classe ?? null,
          options: [
            { valeur: 'barbare', libelle: 'Barbare', detail: 'Rage.', etiquettes: ['d12'] },
            { valeur: 'serment', libelle: 'Mon serment', perso: true },
            {
              valeur: 'lanterne',
              libelle: 'Serment de la Lanterne',
              perso: true,
              pack: 'Mes livres',
            },
          ],
        },
      ],
    };
  },
  resume: (p) => ({
    titre: p.nom || 'Sans nom',
    blocs: [
      { type: 'paragraphe', texte: `Niveau ${choix(p).niveau}` },
      { type: 'paragraphe', ton: 'alerte', texte: 'Niveau 2 disponible.' },
      { type: 'titre', texte: 'Combat' },
      { type: 'definitions', titre: 'Défense', lignes: [{ terme: 'CA', definition: '16' }] },
      {
        type: 'elements',
        titre: 'Aptitudes',
        elements: [
          { nom: 'Rage', precision: 'Niveau 1', html: '<p>Fureur sacrée.</p>' },
          { nom: 'Vœu', perso: true },
          { nom: 'Lueur', perso: true, pack: 'Mes livres' },
          { nom: 'Danger Sense', vo: true },
        ],
      },
      {
        type: 'groupe',
        titre: 'Suivi',
        enLigne: true,
        blocs: [
          {
            type: 'nombre',
            cle: 'xp',
            libelle: 'XP',
            valeur: p.compteurs['xp'] ?? 0,
            min: 0,
            max: 999,
          },
          {
            type: 'case',
            cle: 'inspiration',
            libelle: 'Inspiration',
            valeur: !!p.compteurs['inspiration'],
          },
        ],
      },
      {
        type: 'tableau',
        titre: 'Inventaire',
        entetes: ['Objet', 'Quantité', 'Équipé', ''],
        lignes: p.inventaire.map((o, i) => [
          o.nom,
          {
            type: 'nombre',
            cle: `inventaire.${i}.qte`,
            libelle: `Quantité de ${o.nom}`,
            valeur: o.qte,
            min: 0,
            max: 99,
            boutons: true,
          },
          {
            type: 'case',
            cle: `inventaire.${i}.equipe`,
            libelle: `${o.nom} équipé`,
            valeur: !!o.equipe,
          },
          {
            type: 'bouton',
            cle: `inventaire.${i}.retirer`,
            libelle: 'Retirer',
            libelleAccessible: `Retirer ${o.nom}`,
            danger: true,
          },
        ]),
      },
      {
        type: 'liste',
        cle: 'ajouterObjet',
        libelle: 'Ajouter un objet',
        valeur: '',
        options: [
          { valeur: 'Corde', libelle: 'Corde', groupe: 'Équipement' },
          { valeur: 'Hache', libelle: 'Hache', groupe: 'Armes', perso: true },
        ],
      },
      { type: 'ajout', cle: 'ajouterLibre', libelle: 'Objet libre', bouton: 'Ajouter' },
      { type: 'texte', cle: 'notes', libelle: 'Notes', valeur: p.notes, multiligne: true },
    ],
  }),
  appliquer(p, { cle, valeur }) {
    const [racine, i, champ] = cle.split('.');
    if (racine === 'nom') return { ...p, nom: String(valeur) };
    if (racine === 'notes') return { ...p, notes: String(valeur) };
    if (racine === 'xp') return { ...p, compteurs: { ...p.compteurs, xp: Number(valeur) } };
    if (racine === 'inspiration')
      return { ...p, compteurs: { ...p.compteurs, inspiration: valeur ? 1 : 0 } };
    if (racine === 'ajouterObjet' || racine === 'ajouterLibre')
      return { ...p, inventaire: [...p.inventaire, { nom: String(valeur), qte: 1 }] };
    if (racine === 'inventaire') {
      const inventaire = p.inventaire.flatMap((o, j) =>
        j !== Number(i)
          ? [o]
          : champ === 'retirer'
            ? []
            : champ === 'qte'
              ? [{ ...o, qte: Number(valeur) }]
              : [{ ...o, equipe: valeur === true }],
      );
      return { ...p, inventaire };
    }
    return { ...p, choix: { ...p.choix, [cle]: valeur } };
  },
  terminer: (p) => ({ ...p, compteurs: { ...p.compteurs, pv: 12 } }),
};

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
      choix: { niveau: 1 },
      compteurs: {},
      effetsActifs: [],
      etats: [],
      inventaire: [],
      notes: '',
      majLe: maintenant.toISOString(),
    }),
    valider: validerPersonnage,
    editeur: async () => editeur,
  },
  // Le système sait imprimer : « Mon personnage » propose alors « Imprimer ma fiche ».
  impression: {
    fichesOfficielles: [],
    planFicheOfficielle: async () => echec('Aucune fiche officielle.'),
    planFicheMaison: async () => echec('Pas de fiche maison dans ce test.'),
  },
};

function monter(adresse: string, stockes: Personnage[] = []) {
  const contenu = new Map<string, unknown>(stockes.map((p) => [p.id, p]));
  let n = 0;
  const catalogue = { lister: () => [systeme] };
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
    horloge: { maintenant: () => new Date(Date.UTC(2026, 11, 11, 10, n)) },
    packsPerso: { lister: async () => [] },
    identifiants: { nouveau: () => `p${++n}` },
  });
  const packsPerso = creerServicesPacksPerso({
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
  });
  const routeur = createMemoryRouter(routes, { initialEntries: [adresse] });
  render(
    <FournisseurServices
      services={{
        accueil,
        personnages,
        packsPerso,
        impression: impressionFactice(catalogue, personnages),
      }}
    >
      <RouterProvider router={routeur} />
    </FournisseurServices>,
  );
  return { contenu, routeur, utilisateur: userEvent.setup() };
}

const thorin = (modif: Partial<Personnage> = {}): Personnage => ({
  ...systeme.personnages!.nouveau('t', new Date(Date.UTC(2026, 11, 1)), 'Thorin'),
  ...modif,
});
const statut = () => screen.getByRole('status');

describe('assistant', () => {
  it('un nouveau personnage ouvre l’assistant, puis s’enregistre et montre son résumé', async () => {
    const { contenu, routeur, utilisateur } = monter('/univers/alpha/joueur');
    await screen.findByText('Aucun personnage pour l’instant.');
    await utilisateur.click(screen.getByRole('button', { name: 'Créer' }));

    // Première étape incomplète : la classe.
    expect(await screen.findByRole('heading', { name: 'Quelle classe ?' })).toBeInTheDocument();
    expect(routeur.state.location.pathname).toBe('/univers/alpha/joueur/p1/assistant');
    expect(statut()).toHaveTextContent('Choisis une classe.');
    const etapes = screen.getByRole('navigation', { name: 'Étapes' });
    expect(within(etapes).getByRole('button', { current: 'step' })).toHaveTextContent('Classe');

    await utilisateur.click(screen.getByRole('button', { name: 'Niveau : plus un' }));
    expect(screen.getByRole('group', { name: 'Niveau' })).toHaveTextContent('2');
    expect(screen.getByRole('button', { name: 'Niveau : moins un' })).toBeEnabled();
    const barbare = screen.getByRole('button', { name: /Barbare/ });
    expect(barbare).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: /Mon serment/ })).toHaveTextContent('perso');
    // Badge court ; le nom du pack reste lisible par les lecteurs d'écran.
    expect(screen.getByRole('button', { name: /Serment de la Lanterne/ })).toHaveTextContent(
      'perso : Mes livres',
    );
    await utilisateur.click(barbare);
    expect(barbare).toHaveAttribute('aria-pressed', 'true');
    expect(statut()).toHaveTextContent(
      'Étape complète. Encore à compléter : Compétences, Finaliser.',
    );

    await utilisateur.click(screen.getByRole('button', { name: 'Suivant' }));
    expect(screen.getByRole('heading', { name: 'Tes compétences' })).toBeInTheDocument();
    expect(statut()).toHaveTextContent('Choisis 2 compétences (0 pour l’instant).');
    expect(screen.getByRole('checkbox', { name: /Discrétion/ })).toBeDisabled();
    await utilisateur.click(screen.getByRole('checkbox', { name: /Athlétisme/ }));
    await utilisateur.click(screen.getByRole('checkbox', { name: /Perception/ }));
    expect(screen.getByRole('checkbox', { name: /Survie/ })).toBeDisabled();
    await utilisateur.click(screen.getByRole('checkbox', { name: /Perception/ }));
    expect(screen.getByRole('checkbox', { name: /Survie/ })).toBeEnabled();
    await utilisateur.click(screen.getByRole('checkbox', { name: /Survie/ }));
    expect(screen.getByText('2 / 2')).toBeInTheDocument();

    await utilisateur.click(within(etapes).getByRole('button', { name: /Finaliser/ }));
    await utilisateur.type(screen.getByLabelText('Nom du personnage'), 'Brenna');
    await utilisateur.type(screen.getByLabelText('Histoire'), 'Forgeronne.');
    expect(statut()).toHaveTextContent('Tout est prêt.');
    expect(contenu.get('p1')).toMatchObject({ nom: '' });

    await utilisateur.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Brenna' })).toBeInTheDocument();
    expect(routeur.state.location.pathname).toBe('/univers/alpha/joueur/p1');
    expect(contenu.get('p1')).toMatchObject({
      nom: 'Brenna',
      choix: { niveau: 2, classe: 'barbare', competences: ['ath', 'sur'], histoire: 'Forgeronne.' },
      compteurs: { pv: 12 },
    });
  });

  it('s’ouvre sur l’étape demandée ; « Précédent », puis « Annuler » sans rien enregistrer', async () => {
    const { contenu, routeur, utilisateur } = monter(
      '/univers/alpha/joueur/t/assistant?etape=competences',
      [thorin()],
    );
    expect(await screen.findByRole('heading', { name: 'Tes compétences' })).toBeInTheDocument();
    await utilisateur.click(screen.getByRole('checkbox', { name: /Athlétisme/ }));
    await utilisateur.click(screen.getByRole('button', { name: 'Précédent' }));
    await utilisateur.click(screen.getByRole('link', { name: 'Annuler' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Thorin' })).toBeInTheDocument();
    expect(routeur.state.location.pathname).toBe('/univers/alpha/joueur/t');
    expect(contenu.get('t')).toEqual(thorin());
  });

  it('signale un personnage introuvable', async () => {
    monter('/univers/alpha/joueur/absent/assistant');
    expect(await screen.findByRole('alert')).toHaveTextContent('Ce personnage n’existe plus.');
    expect(screen.getByRole('link', { name: 'Revenir à mes personnages' })).toBeInTheDocument();
  });
});

describe('mon personnage', () => {
  it('s’ouvre depuis la liste, montre le résumé et les étapes à compléter', async () => {
    const { routeur, utilisateur } = monter('/univers/alpha/joueur', [thorin()]);
    await utilisateur.click(await screen.findByRole('link', { name: 'Ouvrir Thorin' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Thorin' })).toBeInTheDocument();
    expect(screen.getByText('Niveau 1', { selector: 'p' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Imprimer ma fiche' })).toHaveAttribute(
      'href',
      '/univers/alpha/joueur/t/imprimer',
    );
    const aCompleter = screen.getByRole('region', { name: 'Étapes à compléter' });
    expect(
      within(aCompleter)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual([
      'Classe : Choisis une classe.',
      'Compétences : Choisis 2 compétences (0 pour l’instant).',
    ]);
    await utilisateur.click(within(aCompleter).getByRole('link', { name: 'Compétences' }));
    expect(await screen.findByRole('heading', { name: 'Tes compétences' })).toBeInTheDocument();
    expect(routeur.state.location.search).toBe('?etape=competences');
  });

  it('lit les aptitudes et met à jour XP, inspiration, inventaire et notes, enregistrés aussitôt', async () => {
    const { contenu, utilisateur } = monter('/univers/alpha/joueur/t', [
      thorin({ inventaire: [{ nom: 'Hache', qte: 1, equipe: false }] }),
    ]);
    await screen.findByRole('heading', { level: 1, name: 'Thorin' });
    expect(screen.getByRole('region', { name: 'Défense' })).toHaveTextContent('CA16');
    const aptitudes = screen.getByRole('region', { name: 'Aptitudes' });
    expect(within(aptitudes).getByText('Fureur sacrée.')).not.toBeVisible();
    await utilisateur.click(within(aptitudes).getByText('Rage'));
    expect(within(aptitudes).getByText('Fureur sacrée.')).toBeVisible();
    expect(within(aptitudes).getAllByText('perso')).toHaveLength(2);
    expect(within(aptitudes).getByTitle('Contenu perso, pack « Mes livres »')).toBeInTheDocument();
    expect(within(aptitudes).getByText('VO')).toBeInTheDocument();

    const xp = screen.getByLabelText('XP');
    await utilisateur.clear(xp);
    await utilisateur.type(xp, '300');
    await utilisateur.click(screen.getByRole('checkbox', { name: 'Inspiration' }));
    await utilisateur.click(screen.getByRole('button', { name: 'Quantité de Hache : plus un' }));
    await utilisateur.click(screen.getByRole('checkbox', { name: 'Hache équipé' }));
    await utilisateur.selectOptions(screen.getByLabelText('Ajouter un objet'), 'Corde');
    await utilisateur.type(screen.getByLabelText('Objet libre'), 'Lanterne');
    await utilisateur.click(screen.getByRole('button', { name: 'Ajouter' }));
    expect(screen.getByLabelText('Objet libre')).toHaveValue('');
    await utilisateur.click(screen.getByRole('button', { name: 'Retirer Corde' }));
    await utilisateur.type(screen.getByLabelText('Notes'), 'Dette');

    await waitFor(() =>
      expect(contenu.get('t')).toMatchObject({
        compteurs: { xp: 300, inspiration: 1 },
        inventaire: [
          { nom: 'Hache', qte: 2, equipe: true },
          { nom: 'Lanterne', qte: 1 },
        ],
        notes: 'Dette',
      }),
    );
  });

  it('fiche papier à onglets : pages, clavier, adresse, sorts dépliables et « Lancer »', async () => {
    const espion = vi.spyOn(editeur, 'resume').mockImplementation((p) => ({
      titre: p.nom,
      blocs: [],
      onglets: [
        {
          id: 'feuille',
          titre: 'Feuille',
          blocs: [
            { type: 'identite', champs: [{ libelle: 'Classe', valeur: 'Guerrier' }] },
            {
              type: 'colonnes',
              colonnes: [
                [
                  {
                    type: 'caracteristique',
                    nom: 'Force',
                    mod: '+3',
                    score: '16',
                    lignes: [
                      {
                        libelle: 'Sauvegarde',
                        bonus: '+5',
                        sauvegarde: true,
                        maitrise: 'maitrise',
                      },
                      { libelle: 'Athlétisme', bonus: '+7', maitrise: 'expertise' },
                    ],
                  },
                ],
                [
                  {
                    type: 'encadres',
                    elements: [
                      { libelle: 'CA', valeur: '18', detail: 'bouclier compris' },
                      {
                        libelle: 'PV',
                        valeur: '9',
                        sur: '12',
                        lignes: ['Dés de vie : 1'],
                        large: true,
                      },
                    ],
                  },
                ],
              ],
            },
          ],
        },
        {
          id: 'sorts',
          titre: 'Sorts',
          blocs: [
            {
              type: 'sorts',
              titre: 'Sorts préparés',
              detail: '1 préparé',
              sorts: [
                {
                  nom: 'Bouclier de feu',
                  niveau: '1',
                  temps: '1 action',
                  portee: '9 m',
                  concentration: true,
                  details: [{ terme: 'Durée', definition: '1 minute' }],
                  html: '<p>Des flammes t’entourent.</p>',
                  perso: true,
                  pack: 'Mes livres',
                  entreeCompendium: 'sorts:feu',
                  actions: [{ type: 'bouton', cle: 'xp', libelle: 'Lancer', valeur: 5 }],
                },
              ],
            },
          ],
        },
        { id: 'notes', titre: 'Notes', blocs: [{ type: 'paragraphe', texte: 'Rien à noter.' }] },
      ],
    }));
    try {
      const { contenu, routeur, utilisateur } = monter('/univers/alpha/joueur/t', [thorin()]);
      await screen.findByRole('heading', { level: 1, name: 'Thorin' });
      const onglets = screen.getByRole('tablist', { name: 'Pages de la fiche' });
      const feuille = within(onglets).getByRole('tab', { name: 'Feuille' });
      expect(feuille).toHaveAttribute('aria-selected', 'true');
      const page = screen.getByRole('tabpanel', { name: 'Feuille' });
      expect(within(page).getByText('Guerrier')).toBeInTheDocument();
      const force = within(page).getByRole('region', { name: /Force/ });
      expect(within(force).getByRole('img', { name: 'expertise' })).toBeInTheDocument();
      expect(within(page).getByText('bouclier compris')).toBeInTheDocument();
      expect(screen.queryByText('Bouclier de feu')).not.toBeInTheDocument();

      // Une seule page visible ; l'onglet ouvert va dans l'adresse.
      await utilisateur.click(within(onglets).getByRole('tab', { name: 'Sorts' }));
      expect(routeur.state.location.search).toBe('?page=sorts');
      const nom = screen.getByRole('button', { name: 'Bouclier de feu' });
      expect(nom).toHaveAttribute('aria-expanded', 'false');
      expect(screen.getByText('Des flammes t’entourent.')).not.toBeVisible();
      expect(screen.getByTitle('Concentration')).toHaveTextContent('C');
      await utilisateur.click(nom);
      expect(nom).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByText('Des flammes t’entourent.')).toBeVisible();
      expect(screen.getByText('Source : pack perso « Mes livres »')).toBeVisible();
      expect(screen.getByRole('link', { name: 'Ouvrir dans le compendium' })).toHaveAttribute(
        'href',
        '/univers/alpha/compendium?entree=sorts%3Afeu',
      );
      await utilisateur.click(screen.getByRole('button', { name: 'Lancer' }));
      await waitFor(() => expect(contenu.get('t')).toMatchObject({ compteurs: { xp: 5 } }));

      // Flèches, Début et Fin passent d'un onglet à l'autre.
      within(onglets).getByRole('tab', { name: 'Sorts' }).focus();
      await utilisateur.keyboard('{ArrowRight}');
      expect(within(onglets).getByRole('tab', { name: 'Notes' })).toHaveFocus();
      expect(screen.getByText('Rien à noter.')).toBeInTheDocument();
      await utilisateur.keyboard('{ArrowRight}');
      expect(within(onglets).getByRole('tab', { name: 'Feuille' })).toHaveFocus();
      await utilisateur.keyboard('{End}');
      expect(routeur.state.location.search).toBe('?page=notes');
      await utilisateur.keyboard('{Home}');
      expect(routeur.state.location.search).toBe('');
    } finally {
      espion.mockRestore();
    }
  });

  it('fiche à onglets : une adresse inconnue ouvre la première page', async () => {
    const espion = vi.spyOn(editeur, 'resume').mockImplementation((p) => ({
      titre: p.nom,
      blocs: [],
      onglets: [
        { id: 'a', titre: 'Première', blocs: [{ type: 'paragraphe', texte: 'Page A' }] },
        { id: 'b', titre: 'Seconde', blocs: [{ type: 'sorts', sorts: [] }] },
      ],
    }));
    try {
      const { utilisateur } = monter('/univers/alpha/joueur/t?page=inconnue', [thorin()]);
      expect(await screen.findByText('Page A')).toBeInTheDocument();
      await utilisateur.click(screen.getByRole('tab', { name: 'Seconde' }));
      expect(screen.getByText('Aucun sort préparé.')).toBeInTheDocument();
    } finally {
      espion.mockRestore();
    }
  });

  it('le champ nombre ignore une saisie vide ou invalide', async () => {
    const { contenu, utilisateur } = monter('/univers/alpha/joueur/t', [
      thorin({ compteurs: { xp: 50 } }),
    ]);
    const xp = await screen.findByLabelText('XP');
    await utilisateur.clear(xp);
    expect(xp).toHaveValue(null);
    await utilisateur.type(xp, '5000');
    await waitFor(() => expect(contenu.get('t')).toMatchObject({ compteurs: { xp: 999 } }));
    expect(xp).toHaveValue(999);
  });
});
