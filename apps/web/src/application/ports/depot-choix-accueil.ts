import type { ChoixAccueil } from '../cas-usage/accueil.ts';

/**
 * Port : où l'on retient le dernier univers et le rôle choisi pour chaque univers.
 * L'infrastructure décide du support (stockage local du navigateur aujourd'hui).
 */
export interface DepotChoixAccueil {
  lire(): ChoixAccueil;
  enregistrer(choix: ChoixAccueil): void;
}
