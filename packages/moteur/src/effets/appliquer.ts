/**
 * Cumul des changements d'une même clé. Générique : le moteur ne sait pas ce que veut dire
 * « ca » ou « save.dex », il regroupe par clé, applique les modes et compte les sources.
 *
 * Ordre d'application (celui de Foundry, dont viennent les données de la 5e) :
 * 1. `multiplie` (produit) ;
 * 2. `ajout` puis `retrait` (les dés restent à part, jamais ajoutés au fixe) ;
 * 3. `auPlus` : on garde le plus petit (plafond) ;
 * 4. `auMoins` : on garde le plus grand (plancher) ;
 * 5. `remplace` : le dernier l'emporte.
 * `avantage` et `desavantage` ajoutent une source nommée, sans toucher à la valeur.
 */
import type { Changement } from '../contrats/personnage.ts';
import { lireValeur } from './valeur.ts';

/** Un changement et le nom de ce qui le produit (« Bouclier de la foi »). */
export interface ChangementSource {
  readonly changement: Changement;
  readonly source: string;
}

/** Des dés à lancer en plus du fixe : « +1d4 » de Bénédiction, « -1d4 » de Fléau. */
export interface DesEnPlus {
  readonly signe: 1 | -1;
  readonly des: string;
  readonly type?: string;
  readonly source: string;
}

export interface Combinaison {
  /** Valeur finale, base comprise. */
  readonly valeur: number;
  readonly des: readonly DesEnPlus[];
  readonly avantage: readonly string[];
  readonly desavantage: readonly string[];
  /** Mots portés par la clé (types de résistance…), avec leurs sources. */
  readonly mots: ReadonlyMap<string, readonly string[]>;
  /** Sources qui ont changé la valeur numérique. */
  readonly sources: readonly string[];
}

/** Évalue une formule ; le pack fournit le contexte (« @prof », « @abilities.cha.mod »…). */
export type Evaluateur = (formule: string) => number;

const ignorerFormule: Evaluateur = () => 0;

/** Regroupe les changements par clé, dans l'ordre reçu. */
export function regrouper(
  changements: readonly ChangementSource[],
): Map<string, ChangementSource[]> {
  const paniers = new Map<string, ChangementSource[]>();
  for (const c of changements) {
    const panier = paniers.get(c.changement.cle);
    if (panier) panier.push(c);
    else paniers.set(c.changement.cle, [c]);
  }
  return paniers;
}

/** Applique les changements d'une clé à une valeur de base. */
export function combiner(
  base: number,
  changements: readonly ChangementSource[],
  evaluer: Evaluateur = ignorerFormule,
): Combinaison {
  const des: DesEnPlus[] = [];
  const avantage: string[] = [];
  const desavantage: string[] = [];
  const mots = new Map<string, string[]>();
  const sources = new Set<string>();
  const nombres: Record<
    'multiplie' | 'ajout' | 'retrait' | 'auPlus' | 'auMoins' | 'remplace',
    Array<[number, string]>
  > = {
    multiplie: [],
    ajout: [],
    retrait: [],
    auPlus: [],
    auMoins: [],
    remplace: [],
  };

  for (const { changement, source } of changements) {
    if (changement.mode === 'avantage') {
      avantage.push(source);
      continue;
    }
    if (changement.mode === 'desavantage') {
      desavantage.push(source);
      continue;
    }
    const lu = lireValeur(changement.valeur);
    if (lu.genre === 'mot') {
      const liste = mots.get(lu.mot) ?? [];
      liste.push(source);
      mots.set(lu.mot, liste);
      continue;
    }
    if (lu.genre === 'des') {
      if (changement.mode === 'ajout' || changement.mode === 'retrait') {
        const signe = (changement.mode === 'retrait' ? -lu.signe : lu.signe) as 1 | -1;
        des.push(
          lu.type ? { signe, des: lu.des, type: lu.type, source } : { signe, des: lu.des, source },
        );
      }
      continue;
    }
    const n = lu.genre === 'nombre' ? lu.n : evaluer(lu.formule);
    if (Number.isFinite(n)) nombres[changement.mode].push([n, source]);
  }

  let valeur = base;
  const appliquer = (nouvelle: number, source: string) => {
    if (nouvelle !== valeur) sources.add(source);
    valeur = nouvelle;
  };
  for (const [n, s] of nombres.multiplie) appliquer(valeur * n, s);
  for (const [n, s] of nombres.ajout) appliquer(valeur + n, s);
  for (const [n, s] of nombres.retrait) appliquer(valeur - n, s);
  for (const [n, s] of nombres.auPlus) if (n < valeur) appliquer(n, s);
  for (const [n, s] of nombres.auMoins) if (n > valeur) appliquer(n, s);
  for (const [n, s] of nombres.remplace) appliquer(n, s);

  return { valeur, des, avantage, desavantage, mots, sources: [...sources] };
}
