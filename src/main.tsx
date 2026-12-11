import '@fontsource/vt323/400.css';
import './ui/app.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App.tsx';
import { applyTheme } from './ui/themes/themes.ts';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

applyTheme('rev0');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
