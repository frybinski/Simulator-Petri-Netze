import { defineConfig } from 'vite';

// One self-contained file for Node: the workspace packages and their dependencies are bundled.
export default defineConfig({
  build: {
    ssr: 'src/bin.ts',
    outDir: 'dist',
    target: 'node22',
    rolldownOptions: { output: { entryFileNames: 'petri.js' } },
  },
  ssr: { noExternal: true },
});
