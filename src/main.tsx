import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App.tsx';
import './ui/themes/rev0.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

document.documentElement.dataset.theme = 'rev0';

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
