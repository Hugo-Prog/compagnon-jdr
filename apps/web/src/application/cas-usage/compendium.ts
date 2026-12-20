/**
 * Cas d'usage du compendium : charger le recueil d'un système (avec les packs perso de
 * l'utilisateur), l'indexer, chercher et filtrer, retenir les filtres. Générique : le
 * système décrit ses familles, ses filtres et ses entrées.
 */
import {
  echec,
  succes,
  type Compendium,
  type EntreeCompendium,
  type Resultat,
} from '@compagnon/moteur';
import type { CatalogueSystemes } from '../ports/catalogue-systemes.ts';
import type { DepotPacksPerso } from '../ports/depot-packs-perso.ts';
import type { CreerIndexRecherche, DepotFiltresCompendium } from '../ports/recherche.ts';
import { contenusPacksPerso } from './contenus-packs-perso.ts';

/** Ce qu'on cherche : un texte (2 caractères au moins), une famille, des filtres. */
export interface RechercheCompendium {
  readonly texte: string;
  /** Famille choisie, ou null pour toutes. */
  readonly famille: string | null;
  /** Valeur choisie par clé de filtre ; seuls ceux de la famille choisie s'appliquent. */
  readonly filtres: Readonly<Record<string, string>>;
}

/** Un compendium chargé et indexé. */
export interface CompendiumOuvert {
  readonly compendium: Compendium;
  chercher(recherche: RechercheCompendium): readonly EntreeCompendium[];
  /** Une entrée par sa clé (`cleEntree`). */
  entree(cle: string): EntreeCompendium | undefined;
}

/**
 * La clé d'une entrée, unique dans le compendium : sa famille et son identifiant. Un même
 * identifiant peut servir dans deux familles (une aptitude et un don du même nom).
 */
export const cleEntree = (e: Pick<EntreeCompendium, 'famille' | 'id'>) => `${e.famille}:${e.id}`;

export interface ServicesCompendium {
  /** Vrai si le système a un compendium. */
  propose(systeme: string): boolean;
  ouvrir(systeme: string): Promise<Resultat<CompendiumOuvert>>;
  filtresRetenus(systeme: string): Readonly<Record<string, string>>;
  retenirFiltres(systeme: string, filtres: Readonly<Record<string, string>>): void;
}

/** Nombre de caractères à partir duquel la recherche plein texte s'active. */
export const CARACTERES_MIN_RECHERCHE = 2;

/** Le texte cherchable d'une entrée : son résumé, ses détails et son texte sans balises. */
function texteDe(e: EntreeCompendium): string {
  return [e.resume, ...e.details.map((d) => d.definition), e.html.replace(/<[^>]+>/g, ' ')].join(
    ' ',
  );
}

export function creerServicesCompendium(dependances: {
  catalogue: CatalogueSystemes;
  packsPerso: Pick<DepotPacksPerso, 'lister'>;
  creerIndex: CreerIndexRecherche;
  filtres: DepotFiltresCompendium;
}): ServicesCompendium {
  const { catalogue, packsPerso, creerIndex, filtres } = dependances;
  const compendiumDu = (systeme: string) =>
    catalogue.lister().find((s) => s.manifeste.id === systeme)?.compendium;

  return {
    propose: (systeme) => compendiumDu(systeme) !== undefined,

    async ouvrir(systeme) {
      const source = compendiumDu(systeme);
      if (!source) return echec('Cet univers n’a pas encore de compendium.');
      let compendium: Compendium;
      let index: ReturnType<CreerIndexRecherche>;
      try {
        compendium = await source.charger(
          contenusPacksPerso(await packsPerso.lister(), systeme, catalogue),
        );
        index = creerIndex(
          compendium.entrees.map((e) => ({
            id: cleEntree(e),
            nom: e.nom,
            autresNoms: e.autresNoms.join(' '),
            texte: texteDe(e),
          })),
        );
      } catch (erreur) {
        return echec(
          `Le compendium n’a pas pu être chargé : ${erreur instanceof Error ? erreur.message : String(erreur)}`,
        );
      }
      const parCle = new Map(compendium.entrees.map((e) => [cleEntree(e), e]));
      const filtresDe = new Map(compendium.filtres.map((f) => [f.cle, f]));
      return succes({
        compendium,
        entree: (cle) => parCle.get(cle),
        chercher({ texte, famille, filtres: choisis }) {
          const t = texte.trim();
          const trouvees =
            t.length >= CARACTERES_MIN_RECHERCHE
              ? index.chercher(t).flatMap((cle) => parCle.get(cle) ?? [])
              : compendium.entrees;
          // Un filtre ne vaut que pour sa famille, et seulement quand elle est choisie.
          const actifs = Object.entries(choisis).filter(
            ([cle, valeur]) => valeur && filtresDe.get(cle)?.famille === famille,
          );
          return trouvees.filter(
            (e) =>
              (famille === null || e.famille === famille) &&
              actifs.every(([cle, valeur]) => {
                const v = e.filtres[cle];
                return Array.isArray(v) ? v.includes(valeur) : v === valeur;
              }),
          );
        },
      });
    },

    filtresRetenus: (systeme) => filtres.lire(systeme),
    retenirFiltres: (systeme, choisis) => filtres.enregistrer(systeme, choisis),
  };
}
