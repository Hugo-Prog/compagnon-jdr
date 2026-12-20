/**
 * Adaptateur : les préférences d'affichage dans le stockage local du navigateur. Sans
 * stockage (navigation privée stricte), elles valent pour la visite seulement.
 */
import { THEMES, type DepotPreferences, type Theme } from '../application/ports/preferences.ts';

export const CLE_THEME = 'compagnon-jdr:theme';

export function creerDepotPreferencesLocal(stockage: Storage | undefined): DepotPreferences {
  let memoire: Theme | undefined;
  return {
    lireTheme() {
      if (memoire) return memoire;
      try {
        const lu = stockage?.getItem(CLE_THEME);
        return THEMES.includes(lu as Theme) ? (lu as Theme) : 'auto';
      } catch {
        return 'auto';
      }
    },
    enregistrerTheme(theme) {
      memoire = theme;
      try {
        stockage?.setItem(CLE_THEME, theme);
      } catch {
        // Stockage plein ou interdit : le thème vaut pour la visite.
      }
    },
  };
}
