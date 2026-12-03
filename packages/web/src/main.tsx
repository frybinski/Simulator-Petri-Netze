import '@fontsource-variable/atkinson-hyperlegible-next';
import '@fontsource-variable/atkinson-hyperlegible-mono';
import './styles/tokens.css';
import './styles/app.css';
import './domainview.tsx';
import './netview.tsx';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App, openExample } from './App.tsx';
import { EXAMPLES } from './examples.ts';

// The page opens with the first example (UI-02). It is a simple net: it is loaded before the first picture.
void openExample(EXAMPLES[0]);

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
