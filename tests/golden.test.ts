import { markingAfter, serializeStream } from '@petri/engine';
import { describe, expect, it } from 'vitest';
import { EXAMPLES, exampleFiles, readExample, SCENARIOS } from './examples.ts';
import { policyRuns, scenarioRun } from './streams.ts';

/**
 * Expected event streams: every example with every registered firing policy (acceptance of AP1).
 * The files under golden/ change only as a deliberate step: `npx vitest run -u`, recorded in HANDOVER.md.
 */
describe.each(EXAMPLES)('%s', (file) => {
  it.each(policyRuns(file, readExample(file)))(
    'with the policy $policy',
    async ({ policy, stream, markings }) => {
      await expect(serializeStream(stream)).toMatchFileSnapshot(
        `golden/streams/${file.split('.')[0]}.${policy}.jsonl`,
      );
      // Every marking of the run is rebuilt from the stream alone and equals that of the kernel (FA-44).
      expect(markings).toHaveLength(stream.bundles.length);
      for (const [index, marking] of markings.entries())
        expect(markingAfter(stream, index + 1)).toEqual(marking);
    },
  );
});

it.each(SCENARIOS)('%s', async (file) => {
  const stream = scenarioRun(file, exampleFiles());
  await expect(serializeStream(stream)).toMatchFileSnapshot(
    `golden/streams/${file.replace('.json', '.jsonl')}`,
  );
});
