import type { RouteObject } from 'react-router';
import { PageAssistant } from './pages/PageAssistant.tsx';
import { PageCampagnes } from './pages/PageCampagnes.tsx';
import { PageCompendium } from './pages/PageCompendium.tsx';
import { PageFicheDeJeu } from './pages/PageFicheDeJeu.tsx';
import { PageContenuPackPerso } from './pages/PageContenuPackPerso.tsx';
import { PageImpression } from './pages/PageImpression.tsx';
import { PageIntrouvable } from './pages/PageIntrouvable.tsx';
import { PageMonPersonnage } from './pages/PageMonPersonnage.tsx';
import { PagePacksPerso } from './pages/PagePacksPerso.tsx';
import { PagePersonnages } from './pages/PagePersonnages.tsx';
import { PageRole } from './pages/PageRole.tsx';
import { PageUnivers } from './pages/PageUnivers.tsx';

/** Les adresses de l'appli : d'abord l'univers, puis le rôle, puis l'espace du rôle. */
export const routes: RouteObject[] = [
  { path: '/', element: <PageUnivers /> },
  { path: '/univers/:universId', element: <PageRole /> },
  { path: '/univers/:universId/joueur', element: <PagePersonnages /> },
  { path: '/univers/:universId/joueur/:personnageId/imprimer', element: <PageImpression /> },
  { path: '/univers/:universId/joueur/:personnageId/jouer', element: <PageFicheDeJeu /> },
  { path: '/univers/:universId/joueur/:personnageId', element: <PageMonPersonnage /> },
  { path: '/univers/:universId/joueur/:personnageId/assistant', element: <PageAssistant /> },
  { path: '/univers/:universId/mj', element: <PageCampagnes /> },
  { path: '/univers/:universId/packs-perso', element: <PagePacksPerso /> },
  { path: '/univers/:universId/compendium', element: <PageCompendium /> },
  { path: '/univers/:universId/packs-perso/:packId', element: <PageContenuPackPerso /> },
  { path: '*', element: <PageIntrouvable /> },
];
