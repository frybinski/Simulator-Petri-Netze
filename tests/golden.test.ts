import { createRun, markingAfter, serializeStream } from '@petri/engine';
import { nonEmpty } from '@petri/kernel-api';
import { prepareJsonKernel } from '@petri/kernel-json';
import { checkScenario } from '@petri/scenario';
import { describe, expect, it } from 'vitest';
import { EXAMPLES, exampleFiles, jsonnetWasm, readExample, SCENARIOS } from './examples.ts';
import { policyRuns, readNet, scenarioRun } from './streams.ts';

// The scenarios on JSON nets need Jsonnet before their kernel is created.
await prepareJsonKernel(jsonnetWasm());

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
  // Step by step: the marking the stream gives is the marking of the kernel, also for the documents of a
  // JSON net and while tokens wait for their delay (FA-44; order B, FB-52).
  const scenario = checkScenario(JSON.parse(readExample(file)));
  const run = createRun(readNet(scenario.net, readExample(scenario.net)), scenario);
  while (run.step()) expect(markingAfter(run, run.bundles.length)).toEqual(nonEmpty(run.marking()));
  expect(run.bundles).toEqual(stream.bundles);
});
