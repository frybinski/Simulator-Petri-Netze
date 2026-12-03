import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';
import { build } from 'vite';
import { describe, expect, it } from 'vitest';
import { EXAMPLES, exampleFiles, jsonnetWasm, SCENARIOS } from '../examples.ts';
import type { allStreams } from '../streams.ts';

const golden = join(import.meta.dirname, '../golden/streams');
const sha = (content: string | Buffer) => createHash('sha256').update(content).digest('hex');

/** The engine with kernel, formats and policies as one script for a page, built in memory. */
async function bundle(): Promise<string> {
  const result = await build({
    configFile: false,
    logLevel: 'silent',
    build: {
      write: false,
      minify: false,
      lib: { entry: join(import.meta.dirname, 'entry.ts'), formats: ['iife'], name: 'petriTest' },
    },
  });
  const [first] = [result].flat();
  if (!('output' in first)) throw new Error('the build returned no output');
  return first.output[0].code;
}

/**
 * Acceptance of AP1: the same input gives the same bytes under Node and in the browser. Every engine
 * that Playwright has installed is tested (`npx playwright install` adds Firefox and WebKit).
 */
describe.each([chromium, firefox, webkit].map((engine) => ({ name: engine.name(), engine })))(
  '$name',
  ({ engine }) => {
    it.skipIf(!existsSync(engine.executablePath()))(
      'computes the expected event streams byte for byte',
      async () => {
        const browser = await engine.launch();
        try {
          const page = await browser.newPage();
          await page.addScriptTag({ content: await bundle() });
          // The scenarios on JSON nets need Jsonnet: the page gets the same file as Node (order B, RB-3).
          await page.evaluate(
            (wasm) => (globalThis as unknown as { prepare(base64: string): Promise<void> }).prepare(wasm),
            jsonnetWasm().toString('base64'),
          );
          const run = () =>
            page.evaluate(
              ([nets, scenarios, files]) =>
                (globalThis as unknown as { allStreams: typeof allStreams }).allStreams(
                  nets,
                  scenarios,
                  files,
                ),
              [EXAMPLES, SCENARIOS, exampleFiles()] as const,
            );
          const streams = await run();
          expect(Object.keys(streams).sort()).toEqual(readdirSync(golden).sort());
          for (const [file, text] of Object.entries(streams))
            expect(sha(text), file).toBe(sha(readFileSync(join(golden, file))));
          // A second run in the same page gives the same bytes again.
          expect(await run()).toEqual(streams);
        } finally {
          await browser.close();
        }
      },
      60_000,
    );
  },
);
