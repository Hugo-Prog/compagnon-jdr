import { useParams } from 'react-router';
import type { ManifesteSysteme } from '@compagnon/moteur';
import { useServices } from './services.tsx';

/** L'univers désigné par l'adresse (`/univers/:universId/…`), s'il est installé. */
export function useUniversCourant(): ManifesteSysteme | undefined {
  const { universId } = useParams();
  return useServices().accueil.univers.find((u) => u.id === universId);
}
