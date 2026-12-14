import type { StockageAppareil } from '../application/ports/stockage-appareil.ts';

/** Ce que l'adaptateur utilise de `navigator.storage` (absent de certains navigateurs). */
type GestionnaireStockage = Partial<Pick<StorageManager, 'persisted' | 'persist'>>;

/** Adaptateur : l'API Storage du navigateur (`navigator.storage.persist`). */
export function creerStockageAppareilNavigateur(
  stockage: GestionnaireStockage | undefined = globalThis.navigator?.storage,
): StockageAppareil {
  const essayer = async (appel: (() => Promise<boolean>) | undefined) => {
    if (!appel) return undefined;
    try {
      return await appel();
    } catch {
      // Navigation privée, contexte non sécurisé… : l'état reste inconnu.
      return undefined;
    }
  };
  return {
    estProtege: () => essayer(stockage?.persisted?.bind(stockage)),
    demanderProtection: () => essayer(stockage?.persist?.bind(stockage)),
  };
}
