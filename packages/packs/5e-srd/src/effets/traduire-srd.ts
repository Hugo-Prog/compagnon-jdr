/**
 * Traduction des effets des données du SRD (`eff`, venus de Foundry) en changements du moteur.
 */
import type { Changement } from '@compagnon/moteur';
import type { Donnees5e } from '../donnees/schemas.ts';
import { estCleDeMode } from './cles-5e.ts';
import { IDS_ETATS, type IdEtat } from './etats-5e.ts';

type ModeSrd =
  'add' | 'upgrade' | 'downgrade' | 'override' | 'subtract' | 'multiply' | 'dnd5e.advantage';
type ChangementSrd = readonly [string, ModeSrd, number | string];

const MODES: Record<Exclude<ModeSrd, 'dnd5e.advantage'>, Changement['mode']> = {
  add: 'ajout',
  subtract: 'retrait',
  multiply: 'multiplie',
  upgrade: 'auMoins',
  downgrade: 'auPlus',
  override: 'remplace',
};

function signe(valeur: number | string): number {
  const n = typeof valeur === 'number' ? valeur : Number(String(valeur).replace(/\s/g, ''));
  return Number.isFinite(n) ? Math.sign(n) : String(valeur).trim().startsWith('-') ? -1 : 1;
}

/**
 * Un changement des données. Les clés de mode (`mode.*`, `vs`) arrivent en « add ±1 » ou en
 * « dnd5e.advantage » : elles deviennent un avantage ou un désavantage, jamais un bonus.
 */
export function changementSrd([cle, mode, valeur]: ChangementSrd): Changement {
  if (mode === 'dnd5e.advantage' || estCleDeMode(cle)) {
    return { cle, mode: signe(valeur) < 0 ? 'desavantage' : 'avantage', valeur: 1 };
  }
  return { cle, mode: MODES[mode], valeur };
}

export interface VarianteEffet {
  readonly nom: string;
  /** Durée en secondes, ou null. */
  readonly dureeSecondes: number | null;
  /** Effet permanent de l'aptitude (transféré au porteur, actif sans rien faire). */
  readonly passif: boolean;
  readonly changements: readonly Changement[];
  /** États de la 5e imposés par l'effet ; les autres statuts de Foundry sont ignorés. */
  readonly etats: readonly IdEtat[];
  /** Ressource consommée (id d'aptitude), ou chaîne vide. */
  readonly ressource: string;
}

const ETATS = new Set<string>(IDS_ETATS);

/** Les variantes d'effet d'un sort, d'une aptitude ou d'un don du SRD. */
export function variantesSrd(
  d: Pick<Donnees5e, 'sorts' | 'aptitudes' | 'dons'>,
  famille: 'sort' | 'aptitude' | 'don',
  id: string,
): VarianteEffet[] {
  const source =
    famille === 'sort' ? d.sorts[id] : famille === 'don' ? d.dons[id] : d.aptitudes[id];
  return (source?.eff ?? []).map((e) => ({
    nom: e.n,
    dureeSecondes: e.d,
    passif: e.tr && !e.dis && !e.lk,
    changements: e.ch.map(changementSrd),
    etats: e.st.filter((s): s is IdEtat => ETATS.has(s)),
    ressource: e.c,
  }));
}
