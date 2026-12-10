/**
 * Résultat d'une opération qui peut échouer pour une raison attendue (saisie invalide…).
 * Plutôt qu'une exception, l'appelant reçoit un message clair à afficher.
 */
export type Resultat<T> =
  { readonly ok: true; readonly valeur: T } | { readonly ok: false; readonly erreur: string };

export const succes = <T>(valeur: T): Resultat<T> => ({ ok: true, valeur });
export const echec = <T = never>(erreur: string): Resultat<T> => ({ ok: false, erreur });
