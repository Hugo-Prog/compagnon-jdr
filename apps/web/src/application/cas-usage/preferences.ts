/** Cas d'usage : les préférences d'affichage de l'appli sur cet appareil. */
import { THEMES, type DepotPreferences, type Theme } from '../ports/preferences.ts';

export interface ServicesPreferences {
  /** Le thème retenu ; « auto » suit le réglage du système. */
  theme(): Theme;
  choisirTheme(theme: Theme): void;
}

export function creerServicesPreferences(deps: { depot: DepotPreferences }): ServicesPreferences {
  return {
    theme: () => deps.depot.lireTheme(),
    choisirTheme(theme) {
      if (THEMES.includes(theme)) deps.depot.enregistrerTheme(theme);
    },
  };
}
