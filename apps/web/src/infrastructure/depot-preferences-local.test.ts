import { describe, expect, it } from 'vitest';
import { CLE_THEME, creerDepotPreferencesLocal } from './depot-preferences-local.ts';

/** Un stockage en mémoire, avec l'interface de `localStorage`. */
function stockageMemoire(): Storage {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, v),
  };
}

describe('préférences dans le stockage local', () => {
  it('lit « auto » par défaut, puis le thème enregistré', () => {
    const stockage = stockageMemoire();
    const depot = creerDepotPreferencesLocal(stockage);
    expect(depot.lireTheme()).toBe('auto');
    depot.enregistrerTheme('clair');
    expect(stockage.getItem(CLE_THEME)).toBe('clair');
    expect(creerDepotPreferencesLocal(stockage).lireTheme()).toBe('clair');
  });
  it('ignore une valeur inconnue et survit sans stockage', () => {
    const stockage = stockageMemoire();
    stockage.setItem(CLE_THEME, 'rose');
    expect(creerDepotPreferencesLocal(stockage).lireTheme()).toBe('auto');
    const sans = creerDepotPreferencesLocal(undefined);
    sans.enregistrerTheme('sombre');
    expect(sans.lireTheme()).toBe('sombre');
  });
});
