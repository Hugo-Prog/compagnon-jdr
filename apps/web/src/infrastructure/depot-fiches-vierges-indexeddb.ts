/**
 * Adaptateur : la fiche vierge de chaque système dans IndexedDB (table `fichesVierges`).
 *
 * La fiche reste sur l'appareil de l'utilisateur : elle n'est jamais envoyée ni livrée
 * avec l'appli. Ce qui est relu n'est pas digne de confiance : une ligne abîmée est ignorée.
 */
import type { DepotFichesVierges, FicheVierge } from '../application/ports/impression.ts';
import type { BaseLocale } from './base-locale.ts';

/** Les octets relus, quelle que soit leur forme (vue ou tampon, d'un autre contexte JS). */
function octetsDe(brut: unknown): Uint8Array | undefined {
  if (ArrayBuffer.isView(brut))
    return new Uint8Array(brut.buffer, brut.byteOffset, brut.byteLength);
  if (Object.prototype.toString.call(brut) === '[object ArrayBuffer]')
    return new Uint8Array(brut as ArrayBuffer);
}

function relire(brut: unknown): FicheVierge | undefined {
  if (typeof brut !== 'object' || brut === null) return;
  const { systeme, nom, octets, empreinte, ajouteeLe } = brut as Record<string, unknown>;
  if (
    typeof systeme !== 'string' ||
    typeof nom !== 'string' ||
    typeof empreinte !== 'string' ||
    typeof ajouteeLe !== 'string'
  )
    return;
  const lus = octetsDe(octets);
  return lus && { systeme, nom, octets: lus, empreinte, ajouteeLe };
}

export function creerDepotFichesViergesIndexedDB(base: BaseLocale): DepotFichesVierges {
  return {
    lire: async (systeme) => relire(await base.fichesVierges.get(systeme)),
    enregistrer: async (fiche) => {
      await base.fichesVierges.put({ ...fiche, octets: new Uint8Array(fiche.octets) });
    },
    supprimer: (systeme) => base.fichesVierges.delete(systeme),
  };
}
