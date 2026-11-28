import { defineConfig } from 'vite';

// The interface as a static package (R-3, E-7): relative paths, so that it runs from any folder of any server.
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    // Current browsers (NF-04) know OKLCH. A lower target would rewrite the colour tokens for older ones,
    // and what is mixed from the rewritten values comes out in another hue than what was designed.
    cssTarget: ['chrome125', 'firefox128', 'safari18'],
  },
  worker: { format: 'es' },
});
