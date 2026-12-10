import { defineProject } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Tests de l'appli : composants React dans un DOM simulé (jsdom).
export default defineProject({
  plugins: [react()],
  test: {
    name: 'web',
    environment: 'jsdom',
    setupFiles: ['./src/preparation-tests.ts'],
  },
});
