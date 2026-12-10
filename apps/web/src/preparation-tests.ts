// Préparation commune des tests de l'appli.
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
// Ajoute les vérifications DOM de Testing Library (toBeInTheDocument…) à Vitest.
import '@testing-library/jest-dom/vitest';

// Vide le DOM et le stockage local après chaque test, pour que les tests restent indépendants.
afterEach(() => {
  cleanup();
  localStorage.clear();
});
