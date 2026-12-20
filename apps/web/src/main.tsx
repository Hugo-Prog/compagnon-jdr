import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { composerServices } from './composition.ts';
import { Application } from './interface/Application.tsx';
import { appliquerTheme } from './interface/theme.ts';

const racine = document.getElementById('racine');
if (!racine) throw new Error('Élément #racine introuvable dans index.html');

const services = composerServices();
// Le thème choisi s'applique avant le premier affichage : pas d'éclair du mauvais thème.
if (services.preferences) appliquerTheme(services.preferences.theme());

createRoot(racine).render(
  <StrictMode>
    <Application services={services} />
  </StrictMode>,
);
