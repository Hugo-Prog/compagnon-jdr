import { describe, expect, it } from 'vitest';
import type { Compendium, EntreeCompendium, SystemeDeJeu } from '@compagnon/moteur';
import type { CreerIndexRecherche } from '../ports/recherche.ts';
import { creerServicesCompendium } from './compendium.ts';

const entree = (id: string, famille: string, nom: string, filtres = {}): EntreeCompendium => ({
  id,
  famille,
  nom,
  autresNoms: [],
  resume: '',
  details: [],
  html: `<p>Texte de ${nom}</p>`,
  filtres,
});

const recueil: Compendium = {
  familles: [
    { id: 'sorts', libelle: 'Sorts' },
    { id: 'dons', libelle: 'Dons' },
  ],
  filtres: [
    { cle: 'niveau', libelle: 'Niveau', famille: 'sorts', options: [] },
    { cle: 'classes', libelle: 'Classe', famille: 'sorts', options: [] },
  ],
  entrees: [
    entree('b', 'sorts', 'Bouclier', { niveau: '1', classes: ['wizard'] }),
    entree('f', 'sorts', 'Bouclier de la foi', { niveau: '1', classes: ['cleric', 'paladin'] }),
    entree('v', 'dons', 'Vigilant'),
  ],
};

let packsRecus: readonly unknown[] = [];
const systeme: SystemeDeJeu = {
  manifeste: {
    id: 'essai',
    version: '1',
    nom: 'Essai',
    description: '',
    licence: { nom: '', url: '', attribution: '' },
    origine: 'livre-avec-appli',
  },
  compendium: {
    charger: async (packs) => {
      packsRecus = packs;
      return recueil;
    },
  },
};
const sans: SystemeDeJeu = { manifeste: { ...systeme.manifeste, id: 'autre' } };

/** Un index factice : cherche le texte dans le nom, sans accents ni majuscules. */
const indexFactice: CreerIndexRecherche = (documents) => ({
  chercher: (texte) =>
    documents.filter((d) => d.nom.toLowerCase().includes(texte.toLowerCase())).map((d) => d.id),
});

function services() {
  const memoire: Record<string, Record<string, string>> = {};
  return creerServicesCompendium({
    catalogue: { lister: () => [systeme, sans] },
    packsPerso: { lister: async () => [{ systeme: 'essai', contenu: { id: 'p' } }] },
    creerIndex: indexFactice,
    filtres: {
      lire: (s) => memoire[s] ?? {},
      enregistrer: (s, f) => void (memoire[s] = { ...f }),
    },
  });
}

describe('compendium', () => {
  it('charge le recueil du système avec les packs perso, et le refuse sans compendium', async () => {
    const s = services();
    expect(s.propose('essai')).toBe(true);
    expect(s.propose('autre')).toBe(false);
    const ouvert = await s.ouvrir('essai');
    expect(ouvert.ok).toBe(true);
    expect(packsRecus).toEqual([{ id: 'p' }]);
    expect(await s.ouvrir('autre')).toEqual({
      ok: false,
      erreur: 'Cet univers n’a pas encore de compendium.',
    });
  });

  it('cherche dès 2 caractères, filtre par famille, et applique les filtres de la famille', async () => {
    const ouvert = await services().ouvrir('essai');
    if (!ouvert.ok) throw new Error(ouvert.erreur);
    const { chercher, entree: lire } = ouvert.valeur;
    const noms = (texte: string, famille: string | null, filtres = {}) =>
      chercher({ texte, famille, filtres }).map((e) => e.nom);
    expect(noms('', null)).toEqual(['Bouclier', 'Bouclier de la foi', 'Vigilant']);
    expect(noms('b', null)).toHaveLength(3);
    expect(noms('bouc', null)).toEqual(['Bouclier', 'Bouclier de la foi']);
    expect(noms('', 'dons')).toEqual(['Vigilant']);
    expect(noms('', 'sorts', { classes: 'paladin' })).toEqual(['Bouclier de la foi']);
    expect(noms('', 'sorts', { niveau: '1', classes: '' })).toEqual([
      'Bouclier',
      'Bouclier de la foi',
    ]);
    expect(noms('', 'sorts', { niveau: '3' })).toEqual([]);
    // Un filtre des sorts ne s'applique pas quand on regarde toutes les familles.
    expect(noms('', null, { classes: 'paladin' })).toHaveLength(3);
    expect(lire('dons:v')?.nom).toBe('Vigilant');
    expect(lire('absent')).toBeUndefined();
  });

  it('accepte un même identifiant dans deux familles, et dit si le chargement échoue', async () => {
    const doublon = {
      ...recueil,
      entrees: [...recueil.entrees, entree('v', 'aptitudes', 'Vigilant (aptitude)')],
    };
    const ids = new Set<string>();
    const s = creerServicesCompendium({
      catalogue: { lister: () => [{ ...systeme, compendium: { charger: async () => doublon } }] },
      packsPerso: { lister: async () => [] },
      // Comme MiniSearch, cet index refuse deux fois le même identifiant.
      creerIndex: (docs) => {
        for (const d of docs) {
          if (ids.has(d.id)) throw new Error(`identifiant en double : ${d.id}`);
          ids.add(d.id);
        }
        return { chercher: () => [] };
      },
      filtres: { lire: () => ({}), enregistrer: () => {} },
    });
    const ouvert = await s.ouvrir('essai');
    expect(ouvert.ok && ouvert.valeur.entree('aptitudes:v')?.nom).toBe('Vigilant (aptitude)');
    const casse = creerServicesCompendium({
      catalogue: {
        lister: () => [
          {
            ...systeme,
            compendium: { charger: () => Promise.reject(new Error('données abîmées')) },
          },
        ],
      },
      packsPerso: { lister: async () => [] },
      creerIndex: indexFactice,
      filtres: { lire: () => ({}), enregistrer: () => {} },
    });
    expect(await casse.ouvrir('essai')).toEqual({
      ok: false,
      erreur: 'Le compendium n’a pas pu être chargé : données abîmées',
    });
  });

  it('retient les filtres par système', () => {
    const s = services();
    expect(s.filtresRetenus('essai')).toEqual({});
    s.retenirFiltres('essai', { niveau: '1' });
    expect(s.filtresRetenus('essai')).toEqual({ niveau: '1' });
  });
});
