import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages serves the site from /duel-core/; the deploy workflow sets BASE_PATH.
const base = process.env.BASE_PATH ?? '/';

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // Registered from src/main.tsx so the page can reload onto a new version.
      injectRegister: false,
      manifest: {
        name: 'Duel Core',
        short_name: 'Duel Core',
        description: 'Write assembly for a tiny CPU and beat par on procedurally generated puzzles.',
        lang: 'en-GB',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'landscape',
        background_color: '#050806',
        theme_color: '#050806',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // A new deploy takes over at once instead of waiting until every tab is closed. The plugin
        // only sets these itself when it injects the registration script, which this app does not.
        skipWaiting: true,
        clientsClaim: true,
        // Everything the game needs, including the submission worker and the font files, works offline.
        globPatterns: ['**/*.{js,css,html,png,woff,woff2}'],
        // Sign-in is a full-page trip through /api/auth/…: the server must answer it, not the cached page.
        navigateFallbackDenylist: [/\/api\//],
      },
    }),
  ],
  worker: { format: 'es' },
  // The game server (pnpm server) answers /api; in development Vite forwards to it.
  server: { proxy: { '/api': 'http://localhost:8787' } },
  test: {
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts', 'server/**/*.test.ts'],
    environment: 'node',
  },
});
