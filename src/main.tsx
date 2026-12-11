import '@fontsource/vt323/400.css';
import './ui/app.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './ui/App.tsx';
import { applyTheme } from './ui/themes/themes.ts';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

applyTheme('rev0');

// Offline support. When a new deploy is found, the new service worker takes
// over and the page reloads at once, so players never stay on a cached old
// version. The check runs as the page opens, so it never interrupts play;
// saved progress is in localStorage and survives the reload.
registerSW({ immediate: true });

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
