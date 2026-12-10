import type { SystemeDeJeu } from '@compagnon/moteur';
import { manifeste5e } from './manifeste.ts';

export { manifeste5e } from './manifeste.ts';
export * from './regles/attaques.ts';
export * from './regles/caracteristiques.ts';
export * from './regles/classe-armure.ts';
export * from './regles/points-de-vie.ts';
export * from './regles/tests-d20.ts';

/** Le système 5e tel que les briques génériques le voient. */
export const systeme5e: SystemeDeJeu = {
  manifeste: manifeste5e,
};
