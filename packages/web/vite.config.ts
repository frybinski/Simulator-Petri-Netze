import { defineConfig } from 'vite';

// The interface as a static package (R-3, E-7): relative paths, so that it runs from any folder of any server.
export default defineConfig({
  base: './',
  build: { target: 'es2022' },
  worker: { format: 'es' },
});
