import { defineConfig } from 'vitest/config';

// The comparison in real browsers needs Playwright's browsers and is kept out of the default run.
export default defineConfig({
  test: { include: ['tests/browser/*.test.ts'] },
});
