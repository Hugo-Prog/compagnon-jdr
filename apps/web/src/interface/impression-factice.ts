/**
 * Pour les tests de l'interface : le cas d'usage de l'impression, branché sur des
 * adaptateurs en mémoire (aucun PDF réel, aucune base de données).
 */
import { echec, succes } from '@compagnon/moteur';
import {
  creerServicesImpression,
  type ServicesImpression,
} from '../application/cas-usage/impression.ts';
import type { CatalogueSystemes } from '../application/ports/catalogue-systemes.ts';
import type { FicheVierge } from '../application/ports/impression.ts';
import type { StockageAppareil } from '../application/ports/stockage-appareil.ts';
import type { ServicesPersonnages } from '../application/cas-usage/personnages.ts';

/** Un « PDF » factice est le texte `pdf:<pages>`. */
export function impressionFactice(
  catalogue: CatalogueSystemes,
  personnages: Pick<ServicesPersonnages, 'lire'>,
): ServicesImpression & { readonly fiches: Map<string, FicheVierge> } {
  const fiches = new Map<string, FicheVierge>();
  const decalages = new Map<string, { x: number; y: number }>();
  const services = creerServicesImpression({
    catalogue,
    lirePersonnage: (id) => personnages.lire(id),
    packsPerso: { lister: async () => [] },
    fichesVierges: {
      lire: async (s) => fiches.get(s),
      enregistrer: async (f) => void fiches.set(f.systeme, f),
      supprimer: async (s) => void fiches.delete(s),
    },
    decalages: {
      lire: (s) => decalages.get(s) ?? { x: 0, y: 0 },
      enregistrer: (s, d) => void decalages.set(s, d),
    },
    pdf: {
      async compterPages(octets) {
        const pages = /^pdf:(\d+)$/.exec(new TextDecoder().decode(octets))?.[1];
        return pages ? succes(Number(pages)) : echec('Ce fichier n’est pas un PDF lisible.');
      },
      dessiner: async () => new TextEncoder().encode('%PDF rempli'),
    },
    empreinte: { sha256: async (o) => `empreinte-${o.length}` },
    horloge: { maintenant: () => new Date('2026-12-11T12:00:00.000Z') },
  });
  return { ...services, fiches };
}

/** Un stockage d'appareil factice, que le navigateur accepte toujours de protéger. */
export const stockageFactice: StockageAppareil = {
  estProtege: () => Promise.resolve(true),
  demanderProtection: () => Promise.resolve(true),
};
