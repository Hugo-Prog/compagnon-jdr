import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { composerServices } from './composition.ts';
import { Application } from './interface/Application.tsx';

const racine = document.getElementById('racine');
if (!racine) throw new Error('Élément #racine introuvable dans index.html');

createRoot(racine).render(
  <StrictMode>
    <Application services={composerServices()} />
  </StrictMode>,
);
