import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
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
      // `dons` : nombre de dons, nommés « Don 1 », « Don 2 »… ; `textes` en remplace le texte.
      const pack = brut as {
        id: string;
        nom: string;
        description?: string;
        dons?: number;
        sorts?: number;
        textes?: Record<number, string>;
      };
      const elements = Array.from({ length: Number(pack.dons) || 0 }, (_, i) => {
        const texte = pack.textes?.[i + 1] ?? `Texte du don ${i + 1}.\n\nDeuxième paragraphe.`;
        return {
          famille: 'Dons',
          id: `perso:${pack.id}:don-${i + 1}`,
          nom: `Don ${i + 1}`,
          details: [`Détail ${i + 1}`],
          texte,
          signature: texte,
        };
      });
      const sorts = Array.from({ length: Number(pack.sorts) || 0 }, (_, i) => ({
        famille: 'Sorts',
        id: `perso:${pack.id}:sort-${i + 1}`,
        nom: `Sort ${i + 1}`,
        details: [],
        texte: 'Un sort.',
        signature: 'sort',
      }));
      elements.push(...sorts);
      return Promise.resolve(
        typeof pack.dons === 'number'
          ? succes({
              id: pack.id,
              systeme: 'alpha',
              nom: pack.nom,
              description: pack.description ?? '',
              contenu: pack.dons ? [{ famille: 'Dons', nombre: pack.dons }] : [],
              elements,
            })
          : echec('Pack perso invalide :\ndons : nombre attendu'),
      );
    },
    /** Un texte collé pour `perso:<pack>:don-N` va dans `textes[N]`. */
    appliquerTextes(brut, textes) {
      const pack = structuredClone(brut) as { id: string; textes?: Record<number, string> };
      for (const [cle, texte] of Object.entries(textes)) {
        const n = /^perso:[^:]+:don-(\d+)$/.exec(cle)?.[1];
        if (n) pack.textes = { ...pack.textes, [Number(n)]: texte };
      }
      return pack;
    },
    modele: { format: 'compagnon-jdr/pack-perso', nom: 'Modèle' },
    schemaJson: { type: 'object', title: 'Schéma du pack' },
  },
};
const sansPacksPerso: SystemeDeJeu = {
  manifeste: { ...systeme.manifeste, id: 'beta', nom: 'Bêta' },
  personnages: systeme.personnages!,
};

function monter(
  adresse: string,
  stockes: LignePackPerso[] = [],
  options: { personnages?: unknown[]; protege?: boolean } = {},
) {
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
      personnages: { listerBruts: async () => options.personnages ?? [] },
      stockage: {
        estProtege: async () => options.protege ?? true,
        demanderProtection: async () => options.protege ?? true,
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

/** Un pack déjà installé sur l'appareil. */
const ligneStockee = (champs: Record<string, unknown>): LignePackPerso => ({
  cle: 'alpha:mes-livres',
  systeme: 'alpha',
  id: 'mes-livres',
  importeLe: '2026-12-10T10:00:00.000Z',
  contenu: { id: 'mes-livres', nom: 'Mes livres', ...champs },
});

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

  it('montre un aperçu, importe après confirmation, puis remplace en listant les changements', async () => {
    const { contenu, utilisateur } = monter('/univers/alpha/packs-perso');
    await screen.findByText('Aucun pack perso pour l’instant.');

    await utilisateur.upload(champFichier(), fichier({ dons: 2 }));
    const apercu = await screen.findByRole('region', { name: 'Aperçu de « Mes livres »' });
    expect(apercu).toHaveTextContent('Nouveau pack : rien n’est encore enregistré.');
    expect(apercu).toHaveTextContent('Dons : 2');
    expect(contenu.size).toBe(0);

    await utilisateur.click(within(apercu).getByRole('button', { name: 'Importer' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      '« Mes livres » est importé. Stockage protégé',
    );
    expect(screen.queryByRole('region', { name: /Aperçu/ })).not.toBeInTheDocument();
    const ligne = within(await screen.findByRole('list', { name: 'Mes packs perso' })).getByRole(
      'listitem',
    );
    expect(ligne).toHaveTextContent('Mes livres');
    expect(within(ligne).getByText('perso')).toBeInTheDocument();
    expect(ligne).toHaveTextContent('Dons : 2');
    expect(ligne).toHaveTextContent('Importé le 11 décembre 2026');
    expect(contenu.size).toBe(1);

    await utilisateur.upload(
      champFichier(),
      fichier({ dons: 3, nom: 'Mes livres v2', textes: { 1: 'Corrigé.' } }),
    );
    const remplacement = await screen.findByRole('region', {
      name: 'Aperçu de « Mes livres v2 »',
    });
    expect(remplacement).toHaveTextContent('l’importer le remplacera');
    expect(remplacement).toHaveTextContent('Ajoutés (1)Dons : Don 3');
    expect(remplacement).toHaveTextContent('Modifiés (1)Dons : Don 1');
    expect(remplacement).not.toHaveTextContent('Retirés');
    await utilisateur.click(within(remplacement).getByRole('button', { name: 'Importer' }));
    expect(await screen.findByText(/il remplace l’ancienne version/)).toBeInTheDocument();
    expect(await screen.findByText('Dons : 3')).toBeInTheDocument();
    expect(contenu.size).toBe(1);
  });

  it('accepte un fichier glissé dans la zone d’import', async () => {
    const { contenu } = monter('/univers/alpha/packs-perso');
    const zone = await screen.findByTestId('zone-fichier');
    expect(zone).toHaveTextContent('Glisse ton fichier ici, ou choisis-le sur ton appareil.');
    fireEvent.dragEnter(zone);
    expect(zone.className).toMatch(/survol/);
    fireEvent.dragLeave(zone);
    expect(zone.className).not.toMatch(/survol/);
    fireEvent.drop(zone, { dataTransfer: { files: [] } });
    fireEvent.drop(zone, { dataTransfer: { files: [fichier({ dons: 1 })] } });
    expect(
      await screen.findByRole('region', { name: 'Aperçu de « Mes livres »' }),
    ).toBeInTheDocument();
    expect(contenu.size).toBe(0);
  });

  it('annule un import sans rien enregistrer, et dit quand rien ne change', async () => {
    const stocke = ligneStockee({ dons: 1 });
    const { contenu, utilisateur } = monter('/univers/alpha/packs-perso', [stocke]);
    await screen.findByText('Dons : 1');

    await utilisateur.upload(champFichier(), fichier({ dons: 1 }));
    const apercu = await screen.findByRole('region', { name: 'Aperçu de « Mes livres »' });
    expect(apercu).toHaveTextContent('Aucun changement par rapport à la version installée.');
    await utilisateur.click(within(apercu).getByRole('button', { name: 'Annuler l’import' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Import annulé : rien n’a été enregistré.',
    );
    expect(contenu.get('alpha:mes-livres')).toBe(stocke);
  });

  it('prévient quand le nouveau fichier retire un élément utilisé par un personnage', async () => {
    const { utilisateur } = monter('/univers/alpha/packs-perso', [ligneStockee({ dons: 2 })], {
      personnages: [
        { id: 'p1', packId: 'alpha', nom: 'Sire Aldric', choix: ['perso:mes-livres:don-2'] },
      ],
    });
    await screen.findByText('Dons : 2');
    await utilisateur.upload(champFichier(), fichier({ dons: 1 }));
    const apercu = await screen.findByRole('region', { name: 'Aperçu de « Mes livres »' });
    expect(apercu).toHaveTextContent('Retirés (1)Dons : Don 2');
    expect(within(apercu).getByRole('alert')).toHaveTextContent(
      'ces personnages utilisent des éléments que le nouveau fichier retire. Ils les perdront.Sire Aldric (Don 2)',
    );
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

  it('avant de supprimer, liste les personnages qui utilisent le pack', async () => {
    const { utilisateur } = monter('/univers/alpha/packs-perso', [ligneStockee({ dons: 2 })], {
      personnages: [
        { id: 'p1', packId: 'alpha', nom: 'Sire Aldric', choix: ['perso:mes-livres:don-1'] },
      ],
    });
    await utilisateur.click(await screen.findByRole('button', { name: 'Supprimer Mes livres' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ces personnages utilisent ce pack et perdront ses éléments :Sire Aldric (Don 1)',
    );
  });

  it('dit si le stockage n’est pas protégé', async () => {
    monter('/univers/alpha/packs-perso', [ligneStockee({ dons: 1 })], { protege: false });
    expect(
      await screen.findByText(/Ton navigateur peut effacer ces données s’il manque de place/),
    ).toBeInTheDocument();
  });

  it('rend le fichier importé au téléchargement', async () => {
    const avant = { createObjectURL: URL.createObjectURL, revokeObjectURL: URL.revokeObjectURL };
    const creerUrl = vi.fn<(blob: Blob) => string>(() => 'blob:pack');
    Object.assign(URL, { createObjectURL: creerUrl, revokeObjectURL: vi.fn() });
    const clic = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    try {
      const { utilisateur } = monter('/univers/alpha/packs-perso', [
        ligneStockee({ dons: 1, _aide: 'mon commentaire' }),
      ]);
      await utilisateur.click(
        await screen.findByRole('button', { name: 'Télécharger mon fichier : Mes livres' }),
      );
      expect(clic).toHaveBeenCalledOnce();
      const blob = creerUrl.mock.calls[0]![0];
      expect(JSON.parse(await blob.text())).toMatchObject({ dons: 1, _aide: 'mon commentaire' });
    } finally {
      Object.assign(URL, avant);
    }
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
      const blob = creerUrl.mock.calls[0]![0];
      expect(JSON.parse(await blob.text())).toEqual(systeme.packsPerso!.modele);

      await utilisateur.click(
        screen.getByRole('button', { name: 'Télécharger le schéma (pour ton éditeur)' }),
      );
      expect(JSON.parse(await creerUrl.mock.calls[1]![0].text())).toEqual({
        type: 'object',
        title: 'Schéma du pack',
      });
      expect(clic).toHaveBeenCalledTimes(2);
    } finally {
      Object.assign(URL, avant);
    }
  });
});

describe('contenu d’un pack perso', () => {
  it('s’ouvre depuis la liste et déplie chaque élément, texte brut compris', async () => {
    const { utilisateur } = monter('/univers/alpha/packs-perso', [
      ligneStockee({
        dons: 2,
        description: 'Mes ajouts.',
        textes: { 2: 'Ligne un\nligne deux\n\n<b>pas du HTML</b>' },
      }),
    ]);
    await utilisateur.click(
      await screen.findByRole('link', { name: 'Voir le contenu : Mes livres' }),
    );
    expect(
      await screen.findByRole('heading', { name: 'Contenu de « Mes livres » perso' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Mes ajouts.')).toBeInTheDocument();
    const dons = screen.getByRole('region', { name: 'Dons' });
    expect(within(dons).getByRole('heading', { name: 'Dons (2)' })).toBeInTheDocument();

    await utilisateur.click(within(dons).getByText('Don 2'));
    expect(within(dons).getByText('Détail 2')).toBeVisible();
    const html = within(dons).getByText('<b>pas du HTML</b>');
    expect(html.tagName).toBe('P');
    expect(dons.querySelector('b')).toBeNull();
    expect(within(dons).getByText(/Ligne un/).innerHTML).toBe('Ligne un<br>ligne deux');

    await utilisateur.click(screen.getByRole('link', { name: 'Revenir à mes packs perso' }));
    expect(await screen.findByRole('heading', { name: 'Mes packs perso' })).toBeInTheDocument();
  });

  it('cherche par nom, détail ou texte, sans accents, et filtre par famille', async () => {
    const { utilisateur } = monter('/univers/alpha/packs-perso/mes-livres', [
      ligneStockee({ dons: 3, textes: { 2: 'Une flèche ÉCLATANTE.', 3: '' } }),
    ]);
    expect(await screen.findByRole('status')).toHaveTextContent('3 éléments');
    const recherche = screen.getByRole('searchbox', { name: 'Rechercher' });

    await utilisateur.type(recherche, 'eclat');
    expect(screen.getByRole('status')).toHaveTextContent('1 élément sur 3');
    expect(screen.getByText('Don 2')).toBeInTheDocument();
    expect(screen.queryByText('Don 1')).not.toBeInTheDocument();

    await utilisateur.clear(recherche);
    await utilisateur.type(recherche, 'détail 1');
    expect(screen.getByRole('status')).toHaveTextContent('1 élément sur 3');
    expect(screen.getByText('Don 1')).toBeInTheDocument();

    await utilisateur.type(recherche, ' introuvable');
    expect(screen.getByText('Aucun élément ne correspond à ta recherche.')).toBeInTheDocument();

    await utilisateur.clear(recherche);
    await utilisateur.click(screen.getByRole('checkbox', { name: /sans texte/ }));
    expect(screen.getByRole('status')).toHaveTextContent('1 élément sur 3');
    const don3 = screen.getByText('Don 3').closest('summary')!;
    expect(don3).toHaveTextContent('texte à compléter');
  });

  it('filtre par famille quand le pack en a plusieurs', async () => {
    const { utilisateur } = monter('/univers/alpha/packs-perso/mes-livres', [
      ligneStockee({ dons: 2, sorts: 1 }),
    ]);
    const famille = await screen.findByRole('combobox', { name: 'Famille' });
    await utilisateur.selectOptions(famille, 'Sorts');
    expect(screen.getByRole('status')).toHaveTextContent('1 élément sur 3');
    expect(screen.queryByRole('region', { name: 'Dons' })).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Sorts' })).toHaveTextContent('Sort 1');
  });

  it('colle le texte d’un élément, le garde sur l’appareil, puis revient au fichier', async () => {
    const { contenu, utilisateur } = monter('/univers/alpha/packs-perso/mes-livres', [
      ligneStockee({ dons: 1, textes: { 1: '' } }),
    ]);
    await utilisateur.click(await screen.findByText('Don 1'));
    await utilisateur.click(screen.getByRole('button', { name: 'Coller le texte de mon livre' }));
    const champ = screen.getByRole('textbox', { name: 'Texte de « Don 1 »' });
    await utilisateur.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(champ).not.toBeInTheDocument();

    await utilisateur.click(screen.getByRole('button', { name: 'Coller le texte de mon livre' }));
    await utilisateur.type(
      screen.getByRole('textbox', { name: 'Texte de « Don 1 »' }),
      'Mon texte collé.',
    );
    await utilisateur.click(screen.getByRole('button', { name: 'Enregistrer le texte' }));
    expect(
      await screen.findByText('Texte de « Don 1 » enregistré sur cet appareil.'),
    ).toBeInTheDocument();
    expect(await screen.findByText('Mon texte collé.')).toBeInTheDocument();
    expect(screen.getByText('Don 1').closest('summary')).toHaveTextContent('texte collé');
    expect(contenu.get('alpha:mes-livres')).toMatchObject({
      textes: { 'perso:mes-livres:don-1': 'Mon texte collé.' },
    });

    await utilisateur.click(screen.getByRole('button', { name: 'Revenir au texte du fichier' }));
    expect(
      await screen.findByText('« Don 1 » reprend le texte de ton fichier.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Mon texte collé.')).not.toBeInTheDocument();
  });

  it('dit pourquoi un texte n’a pas pu être enregistré', async () => {
    const { contenu, utilisateur } = monter('/univers/alpha/packs-perso/mes-livres', [
      ligneStockee({ dons: 1 }),
    ]);
    await utilisateur.click(await screen.findByText('Don 1'));
    await utilisateur.click(screen.getByRole('button', { name: 'Modifier le texte' }));
    contenu.clear();
    await utilisateur.click(screen.getByRole('button', { name: 'Enregistrer le texte' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ce pack perso n’est pas installé sur cet appareil.',
    );
    expect(screen.getByRole('textbox', { name: 'Texte de « Don 1 »' })).toBeInTheDocument();
  });

  it('dit si le pack n’est pas installé, ou s’il est vide', async () => {
    monter('/univers/alpha/packs-perso/absent');
    expect(
      await screen.findByText('Ce pack perso n’est pas installé sur cet appareil.'),
    ).toBeInTheDocument();
  });

  it('montre un pack vide', async () => {
    monter('/univers/alpha/packs-perso/mes-livres', [ligneStockee({ dons: 0 })]);
    expect(await screen.findByText('Vide')).toBeInTheDocument();
  });
});
