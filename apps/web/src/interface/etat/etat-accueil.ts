import { createStore } from 'zustand/vanilla';
import type { ChoixAccueil, Role, ServicesAccueil } from '../../application/cas-usage/accueil.ts';

/** État d'écran de l'accueil : les choix en cours, et les actions qui passent par les cas d'usage. */
export interface EtatAccueil {
  readonly choix: ChoixAccueil;
  choisirUnivers(universId: string): void;
  choisirRole(universId: string, role: Role): void;
}

export function creerEtatAccueil(services: ServicesAccueil) {
  return createStore<EtatAccueil>()((set) => ({
    choix: services.lireChoix(),
    choisirUnivers: (universId) => set({ choix: services.choisirUnivers(universId) }),
    choisirRole: (universId, role) => set({ choix: services.choisirRole(universId, role) }),
  }));
}
