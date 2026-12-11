// Configuration ESLint : qualité du code, et frontières de la clean architecture.
// Une importation qui traverse une frontière interdite fait échouer la CI.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

const PACKS = {
  group: ['@compagnon/pack-*'],
  message: 'Seuls la racine de composition et l’infrastructure connaissent un pack précis.',
};
const REACT = {
  group: ['react', 'react-dom', 'react-dom/*', 'react-router', 'zustand'],
  message: 'Cette couche ne dépend pas de l’interface : pas de React ici.',
};
const OUTILS = {
  group: ['dexie', 'pdf-lib'],
  message: 'Stockage et PDF passent par un port de l’application, branché dans l’infrastructure.',
};
const INFRASTRUCTURE = {
  group: ['**/infrastructure/**'],
  message: 'Passer par un port de l’application, pas par l’infrastructure.',
};
const INTERFACE = {
  group: ['**/interface/**'],
  message: 'Seule la racine de composition importe l’interface.',
};
const APPLI = {
  group: ['@compagnon/web', '**/apps/**'],
  message: 'Le domaine ne dépend jamais de l’appli.',
};

const interdire = (...patterns) => ({
  'no-restricted-imports': ['error', { patterns }],
});

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/dev-dist/**',
      'coverage/**',
      'prototype/**',
      'scripts/**',
      // Sources du SRD téléchargées pour scripts/build_srd.py (dossier ignoré par Git).
      'srcdata/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
  },
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: reactHooks.configs.recommended.rules,
  },

  // Domaine générique : ne dépend de rien d'autre du dépôt.
  {
    files: ['packages/moteur/src/**'],
    rules: interdire(
      {
        group: ['@compagnon/*'],
        message: 'Le moteur est le cœur : il ne dépend d’aucun autre paquet.',
      },
      REACT,
      OUTILS,
      APPLI,
    ),
  },
  // Journal d'événements : domaine partagé, peut utiliser le moteur.
  {
    files: ['packages/evenements/src/**'],
    rules: interdire(PACKS, REACT, OUTILS, APPLI),
  },
  // Domaine d'un système : dépend du moteur seulement, jamais d'un autre pack.
  {
    files: ['packages/packs/*/src/**'],
    rules: interdire(
      {
        group: ['@compagnon/pack-*', '@compagnon/evenements'],
        message: 'Un pack ne dépend que du moteur.',
      },
      REACT,
      OUTILS,
      APPLI,
    ),
  },
  // Application : cas d'usage génériques et ports.
  {
    files: ['apps/web/src/application/**'],
    rules: interdire(PACKS, REACT, OUTILS, INFRASTRUCTURE, INTERFACE),
  },
  // Infrastructure : adaptateurs qui remplissent les ports.
  {
    files: ['apps/web/src/infrastructure/**'],
    rules: interdire(REACT, INTERFACE),
  },
  // Interface : écrans React, qui appellent les cas d'usage.
  {
    files: ['apps/web/src/interface/**'],
    rules: interdire(PACKS, OUTILS, INFRASTRUCTURE),
  },
);
