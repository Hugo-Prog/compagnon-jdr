import { defineConfig } from 'vitest/config';

// Un projet de test par paquet du monorepo ; la couverture se mesure ici, pour tous.
export default defineConfig({
  test: {
    projects: [
      'apps/web/vitest.config.ts',
      {
        test: { name: 'moteur', root: 'packages/moteur', environment: 'node' },
      },
      {
        test: { name: 'evenements', root: 'packages/evenements', environment: 'node' },
      },
      {
        test: { name: 'pack-5e-srd', root: 'packages/packs/5e-srd', environment: 'node' },
      },
    ],
    coverage: {
      provider: 'v8',
      include: ['packages/**/src/**/*.ts', 'apps/web/src/**/*.{ts,tsx}'],
      exclude: ['**/*.test.{ts,tsx}', '**/index.ts', 'apps/web/src/main.tsx'],
      // Exigence du cahier des charges : au moins 80 % sur le moteur et les règles des packs.
      thresholds: {
        'packages/moteur/src/**': { lines: 80, functions: 80, branches: 80, statements: 80 },
        'packages/packs/*/src/**': { lines: 80, functions: 80, branches: 80, statements: 80 },
      },
    },
  },
});
