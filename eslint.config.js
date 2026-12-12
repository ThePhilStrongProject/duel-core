import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

/**
 * src/core is the deterministic game engine. It will run on a server
 * unchanged, so it may not touch React, the DOM, the UI, the worker,
 * wall-clock time, or unseeded randomness (see CLAUDE.md).
 */
const coreGuards = {
  files: ['src/core/**/*.ts'],
  languageOptions: { globals: { ...globals.es2024 } },
  rules: {
    'no-restricted-imports': [
      'error',
      {
        paths: [
          { name: 'react', message: 'src/core must not import React.' },
          { name: 'react-dom', message: 'src/core must not import React DOM.' },
        ],
        patterns: [
          { group: ['react/*', 'react-dom/*'], message: 'src/core must not import React.' },
          { group: ['**/ui', '**/ui/**', '**/src/ui/**'], message: 'src/core must not import from src/ui.' },
          { group: ['**/worker', '**/worker/**', '**/src/worker/**'], message: 'src/core must not import from src/worker.' },
        ],
      },
    ],
    'no-restricted-globals': [
      'error',
      { name: 'Date', message: 'Core is deterministic: no wall-clock time.' },
      { name: 'performance', message: 'Core is deterministic: no wall-clock time.' },
      { name: 'crypto', message: 'Core is deterministic: use the seeded RNG in src/core/rng.ts.' },
      { name: 'window', message: 'src/core must not use the DOM.' },
      { name: 'document', message: 'src/core must not use the DOM.' },
      { name: 'self', message: 'src/core must not use worker or DOM globals.' },
    ],
    'no-restricted-properties': [
      'error',
      { object: 'Math', property: 'random', message: 'Core is deterministic: use the seeded RNG in src/core/rng.ts.' },
      { object: 'globalThis', property: 'Date', message: 'Core is deterministic: no wall-clock time.' },
    ],
  },
};

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'docs/reference'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx,js}'],
    languageOptions: {
      ecmaVersion: 2024,
      globals: { ...globals.browser },
    },
  },
  {
    files: ['src/ui/**/*.{ts,tsx}', 'src/main.tsx'],
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
  },
  {
    files: ['*.config.{js,ts}', 'scripts/**/*.ts', 'tests/**/*.ts', 'server/**/*.ts'],
    languageOptions: { globals: { ...globals.node } },
  },
  coreGuards,
);
