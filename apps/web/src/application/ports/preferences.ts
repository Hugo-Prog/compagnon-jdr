/** Port : préférences de l'appli sur cet appareil (thème…). */

/** Le thème choisi : suivre le système, ou forcer le clair ou le sombre. */
export type Theme = 'auto' | 'clair' | 'sombre';

export const THEMES: readonly Theme[] = ['auto', 'clair', 'sombre'];

export interface DepotPreferences {
  lireTheme(): Theme;
  enregistrerTheme(theme: Theme): void;
}
