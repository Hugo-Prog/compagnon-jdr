import { createContext, useContext, useState, type ReactNode } from 'react';
import { useStore } from 'zustand';
import type { ServicesAccueil } from '../application/cas-usage/accueil.ts';
import type { ServicesCompendium } from '../application/cas-usage/compendium.ts';
import type { ServicesImpression } from '../application/cas-usage/impression.ts';
import type { ServicesPacksPerso } from '../application/cas-usage/packs-perso.ts';
import type { ServicesPersonnages } from '../application/cas-usage/personnages.ts';
import type { ServicesPreferences } from '../application/cas-usage/preferences.ts';
import { creerEtatAccueil, type EtatAccueil } from './etat/etat-accueil.ts';

/** Tout ce que l'interface reçoit de la racine de composition. */
export interface Services {
  readonly accueil: ServicesAccueil;
  readonly personnages: ServicesPersonnages;
  readonly packsPerso: ServicesPacksPerso;
  readonly impression: ServicesImpression;
  /** Facultatif : sans lui (tests anciens), le compendium n'est pas proposé. */
  readonly compendium?: ServicesCompendium;
  /** Facultatif : sans lui (tests anciens), le choix du thème n'est pas proposé. */
  readonly preferences?: ServicesPreferences;
}

interface Contexte {
  readonly services: Services;
  readonly etatAccueil: ReturnType<typeof creerEtatAccueil>;
}

const ContexteServices = createContext<Contexte | null>(null);

/** Met les services et l'état d'écran à disposition de tous les composants. */
export function FournisseurServices({
  services,
  children,
}: {
  services: Services;
  children: ReactNode;
}) {
  const [contexte] = useState<Contexte>(() => ({
    services,
    etatAccueil: creerEtatAccueil(services.accueil),
  }));
  return <ContexteServices.Provider value={contexte}>{children}</ContexteServices.Provider>;
}

function useContexte(): Contexte {
  const contexte = useContext(ContexteServices);
  if (!contexte) throw new Error('FournisseurServices manquant autour de l’interface.');
  return contexte;
}

export function useServices(): Services {
  return useContexte().services;
}

/** Lit une partie de l'état de l'accueil ; le composant se met à jour quand elle change. */
export function useEtatAccueil<T>(selection: (etat: EtatAccueil) => T): T {
  return useStore(useContexte().etatAccueil, selection);
}
