import '@fontsource-variable/atkinson-hyperlegible-next';
import '@fontsource-variable/atkinson-hyperlegible-mono';
import './styles/tokens.css';
import './styles/app.css';
import './domainview.tsx';
import './netview.tsx';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App, openExample } from './App.tsx';
import { offeredExamples, opensWithExample } from './examples.ts';

// The page opens on the start page. Only with `?examples` in the address it opens with the first example it
// offers, as the tests and the acceptance expect (UI-02, H176).
const booting = opensWithExample() ? openExample(offeredExamples()[0]) : undefined;

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App booting={booting} />
  </StrictMode>,
);
