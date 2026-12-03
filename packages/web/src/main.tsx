import '@fontsource-variable/atkinson-hyperlegible-next';
import '@fontsource-variable/atkinson-hyperlegible-mono';
import './styles/tokens.css';
import './styles/app.css';
import './domainview.tsx';
import './netview.tsx';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App, openExample } from './App.tsx';
import { offeredExamples } from './examples.ts';

// The page opens with the first example it offers (UI-02). A simple net is loaded before the first
// picture; a JSON net follows as soon as Jsonnet is there.
void openExample(offeredExamples()[0]);

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
