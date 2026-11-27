import { type Net, netHash, normalizeNet } from '@petri/model';
import type { Scenario } from '@petri/scenario';
import { createRun, runToEnd } from './run.ts';
import type { EndReason } from './stream.ts';

export interface BatchResult {
  format: 'batch-result';
  version: 1;
  net: { id: string; hash: string };
  runs: number;
  firstSeed: number;
  /** Number of firings per transition over all runs. */
  firings: Record<string, number>;
  /** Share of the runs per reason of the end. */
  endReasons: Record<EndReason, number>;
  /** Number of steps (firings) per run. */
  steps: { min: number; mean: number; max: number };
}

/** Many runs with consecutive seeds, starting at the seed of the scenario (FA-62). */
export function batch(net: Net, scenario: Scenario, runs: number): BatchResult {
  if (!Number.isInteger(runs) || runs < 1) throw new Error(`a batch needs at least one run, got ${runs}`);
  const firings = Object.fromEntries(normalizeNet(net).transitions.map((t) => [t.id, 0]));
  const ended: Record<EndReason, number> = { completed: 0, dead: 0, maxSteps: 0 };
  let min = Number.POSITIVE_INFINITY;
  let max = 0;
  let total = 0;
  for (let i = 0; i < runs; i++) {
    const stream = runToEnd(createRun(net, { ...scenario, seed: (scenario.seed + i) % 0x100000000 }));
    ended[stream.end.reason]++;
    let steps = 0;
    for (const bundle of stream.bundles)
      for (const event of bundle.events)
        if (event.type === 'start') {
          firings[event.transition]++;
          steps++;
        }
    min = Math.min(min, steps);
    max = Math.max(max, steps);
    total += steps;
  }
  return {
    format: 'batch-result',
    version: 1,
    net: { id: net.id, hash: netHash(net) },
    runs,
    firstSeed: scenario.seed,
    firings,
    endReasons: {
      completed: ended.completed / runs,
      dead: ended.dead / runs,
      maxSteps: ended.maxSteps / runs,
    },
    steps: { min, mean: total / runs, max },
  };
}
