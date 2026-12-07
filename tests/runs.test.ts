import '@petri/kernel-pt';
import { createApp, figuresOfRuns, figuresOfScenarios, meanFigures, summarize } from '@petri/commands';
import type { RunFigures } from '@petri/domainview';
import type { Scenario } from '@petri/scenario';
import { describe, expect, it } from 'vitest';
import { commandsFor } from '../packages/web/src/store.ts';
import { readExample } from './examples.ts';

/** The net and the scenario of an example, with the policy given. */
function opened(files: string[], policy?: string) {
  const app = createApp();
  for (const file of files) for (const command of commandsFor(file, readExample(file))) app.dispatch(command);
  const { net, scenario } = app.getState();
  return {
    net: net as NonNullable<typeof net>,
    scenario: (policy
      ? { ...scenario, policy: { name: policy }, end: { maxSteps: 150 } }
      : scenario) as Scenario,
    state: app.getState(),
  };
}

const fig = (time: number, extra: Partial<RunFigures> = {}): RunFigures => ({
  reason: 'completed',
  time,
  use: {},
  waiting: {},
  ...extra,
});

describe.each([
  { area: 'print shop', files: ['druckerei.json', 'druckerei.scenario.json'] },
  { area: 'sorting hall', files: ['sortierung.json', 'sortierung.scenario.json'] },
])('several runs of a scenario: $area', ({ files }) => {
  it('gives the same list on a second call, and the first run is the run of the scenario itself (R-4)', () => {
    const { net, scenario, state } = opened(files);
    const once = figuresOfRuns(net, scenario, 5);
    expect(once).toHaveLength(5);
    expect(figuresOfRuns(net, scenario, 5)).toEqual(once);
    expect(once[0]).toEqual(figuresOfScenarios(state)[0].figures);
    // Consecutive seeds give runs that differ under the random policy.
    expect(new Set(once.map((f) => f.time)).size).toBeGreaterThan(1);
    // The seeds wrap at 2^32, as in `batch`.
    const wrapped = figuresOfRuns(net, { ...scenario, seed: 0xffffffff }, 2);
    expect(wrapped[1]).toEqual(figuresOfRuns(net, { ...scenario, seed: 0 }, 1)[0]);
  });

  it('counts the runs as they go, and the summary of runs under the fixed order has no span', () => {
    const { net, scenario } = opened(files, 'priority');
    let done = 0;
    const list = figuresOfRuns(net, scenario, 3, () => done++);
    expect(done).toBe(3);
    const summary = summarize(list);
    expect(summary?.runs).toBe(3);
    // All runs are equal: span = mean.
    expect(summary?.time).toEqual({ mean: list[0].time, low: list[0].time, high: list[0].time, of: 3 });
    expect(summarize(list.slice(0, 1))?.time.low).toBe(summary?.time.mean);
    expect(meanFigures(summary as NonNullable<typeof summary>)).toEqual(list[0]);
  });
});

describe('the summary of figures', () => {
  it('takes the smallest and the largest value with fewer than 10 runs', () => {
    // Times 30, 10, 20: mean 20, smallest 10, largest 30.
    const s = summarize([fig(30), fig(10), fig(20)]);
    expect(s?.time).toEqual({ mean: 20, low: 10, high: 30, of: 3 });
    expect(s?.reasons).toEqual({ completed: 3, dead: 0, maxSteps: 0 });
  });

  it('takes the 10th and 90th percentile by nearest rank from 10 runs on', () => {
    // 1 to 10: mean 5.5; rank ceil(10 * 10 / 100) = 1 gives 1, rank ceil(90 * 10 / 100) = 9 gives 9.
    const ten = summarize([7, 3, 10, 1, 5, 9, 2, 8, 4, 6].map((t) => fig(t)));
    expect(ten?.time).toEqual({ mean: 5.5, low: 1, high: 9, of: 10 });
    // 1 to 30: ranks 3 and 27 (not 4 and 28, which 0.1 * 30 in floating point would give).
    const thirty = summarize(Array.from({ length: 30 }, (_, i) => fig(i + 1)));
    expect(thirty?.time).toEqual({ mean: 15.5, low: 3, high: 27, of: 30 });
  });

  it('is the one value for one run, and has nothing for none', () => {
    expect(summarize([fig(4, { left: 2, entered: 2 })])?.left).toEqual({ mean: 2, low: 2, high: 2, of: 1 });
    expect(summarize([])).toBeUndefined();
  });

  it('counts a figure that some runs do not have over the others, and says over how many', () => {
    // Cycle times 4 and 8 (the middle run has none): mean 6 over 2 of 3 runs; the use of a place likewise.
    const s = summarize([
      fig(10, { left: 2, entered: 2, cycle: 4, use: { r: 0.5 } }),
      fig(12, { left: 1, entered: 2, reason: 'maxSteps' }),
      fig(14, { left: 2, entered: 2, cycle: 8, use: { r: 1 } }),
    ]);
    expect(s?.cycle).toEqual({ mean: 6, low: 4, high: 8, of: 2 });
    expect(s?.use.r).toEqual({ mean: 0.75, low: 0.5, high: 1, of: 2 });
    expect(s?.left).toEqual({ mean: 5 / 3, low: 1, high: 2, of: 3 });
    expect(s?.reasons).toEqual({ completed: 2, dead: 0, maxSteps: 1 });
    // Per run 2 / 10, 1 / 12 and 2 / 14.
    expect(s?.throughput?.of).toBe(3);
    expect(s?.throughput?.high).toBeCloseTo(0.2);
    expect(s?.energy).toBeUndefined();
  });
});
