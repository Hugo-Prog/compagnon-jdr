/**
 * Applique le thème à la page : « auto » laisse le système décider (prefers-color-scheme),
 * « clair » et « sombre » forcent les jetons de `styles/global.css` via `data-theme`.
 */
import type { Theme } from '../application/ports/preferences.ts';

export function appliquerTheme(theme: Theme, racine: HTMLElement = document.documentElement) {
  if (theme === 'auto') delete racine.dataset.theme;
  else racine.dataset.theme = theme;
}
