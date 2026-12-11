import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Configuration de la PWA : React, puis le service worker qui rend l'appli disponible hors ligne.
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icone.svg'],
      // Les polices des fiches imprimées sont gardées pour imprimer hors ligne.
      workbox: { globPatterns: ['**/*.{js,css,html,svg,ttf}'] },
      manifest: {
        name: 'Compagnon JdR',
        short_name: 'Compagnon',
        description: 'Compagnon de jeu de rôle multi-univers, gratuit et hors ligne.',
        lang: 'fr',
        theme_color: '#1c2340',
        background_color: '#1c2340',
        display: 'standalone',
        icons: [{ src: 'icone.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
    }),
  ],
});
