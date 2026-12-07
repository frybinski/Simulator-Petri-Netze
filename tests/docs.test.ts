import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Enrichment, Interview } from '@petri/commands';
import { ProposalFile } from '@petri/copilot';
import { LanguageFile, MappingFile } from '@petri/domainview';
import { StreamRecord } from '@petri/engine';
import { JsonNetFile, NetFile } from '@petri/formats';
import { Scenario } from '@petri/scenario';
import { expect, it } from 'vitest';

const root = join(import.meta.dirname, '..');

it.each([
  ['net', NetFile],
  ['json-net', JsonNetFile],
  ['scenario', Scenario],
  ['event-stream-record', StreamRecord],
  ['language', LanguageFile],
  ['mapping', MappingFile],
  ['enrichment', Enrichment],
  ['interview', Interview],
  ['copilot-proposal', ProposalFile],
])('docs/schemas/%s.schema.json is the schema the code checks against', async (name, schema) => {
  const text = `${JSON.stringify({ $schema: 'https://json-schema.org/draft/2020-12/schema', ...schema }, null, 2)}\n`;
  await expect(text).toMatchFileSnapshot(`../docs/schemas/${name}.schema.json`);
});

it('the core packages take chance only from the seeded generator (R-4)', () => {
  // Clock, DOM and Node are kept out by the linter and by tsconfig.core.json; Math.random needs this test.
  const packages = readdirSync(join(root, 'packages')).filter((name) => name !== 'cli' && name !== 'web');
  const sources = packages.flatMap((name) =>
    readdirSync(join(root, 'packages', name, 'src'), { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
      .map((file) => join(root, 'packages', name, 'src', file)),
  );
  expect(sources.length).toBeGreaterThan(10);
  for (const file of sources) expect(readFileSync(file, 'utf8'), file).not.toContain('Math.random');
});
