/**
 * Police d'écriture des fiches imprimées : Caveat (SIL Open Font License 1.1, voir
 * `public/polices/caveat/OFL.txt`), choisie par Hugo le 11 décembre 2026.
 *
 * Les fichiers sont des instances statiques (graisses 400 et 700) de la police variable,
 * réduites aux caractères latins. Ils sont servis par l'appli et gardés hors ligne par le
 * service worker ; ils ne sont téléchargés qu'à la première impression.
 */
import type { PoliceEcriture } from './generateur-pdf-pdflib.ts';

/** Caveat paraît petite à taille égale : on l'agrandit de 30 %. */
const ECHELLE_CAVEAT = 1.3;

export function policeCaveat(
  base: string,
  telecharger: typeof fetch = (...args) => globalThis.fetch(...args),
): PoliceEcriture {
  const charger = (fichier: string) => async () => {
    const reponse = await telecharger(`${base}polices/caveat/${fichier}`);
    if (!reponse.ok) throw new Error(`Police introuvable : ${fichier}`);
    return new Uint8Array(await reponse.arrayBuffer());
  };
  return {
    normale: charger('Caveat-Regular.ttf'),
    grasse: charger('Caveat-Bold.ttf'),
    echelle: ECHELLE_CAVEAT,
  };
}
