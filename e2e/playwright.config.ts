/**
 * Parcours de bout en bout (Playwright), sur l'appli construite comme en production
 * (`vite build` puis `vite preview`), service worker compris.
 *
 * En local : `npm run e2e`. En CI : après le build, dans le même job.
 */
import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

export default defineConfig({
  testDir: '.',
  // Un parcours raconte une histoire : ses étapes se suivent, il ne se découpe pas.
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}/`,
    locale: 'fr-FR',
    trace: 'off',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npm run build && npm run preview -w @compagnon/web -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
