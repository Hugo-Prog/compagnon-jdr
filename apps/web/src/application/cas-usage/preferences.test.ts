import { describe, expect, it } from 'vitest';
import type { DepotPreferences, Theme } from '../ports/preferences.ts';
import { creerServicesPreferences } from './preferences.ts';

function depotMemoire(): DepotPreferences {
  let theme: Theme = 'auto';
  return { lireTheme: () => theme, enregistrerTheme: (t) => (theme = t) };
}

describe('préférences', () => {
  it('retient le thème choisi et refuse une valeur inconnue', () => {
    const services = creerServicesPreferences({ depot: depotMemoire() });
    expect(services.theme()).toBe('auto');
    services.choisirTheme('sombre');
    expect(services.theme()).toBe('sombre');
    services.choisirTheme('rose' as Theme);
    expect(services.theme()).toBe('sombre');
  });
});
