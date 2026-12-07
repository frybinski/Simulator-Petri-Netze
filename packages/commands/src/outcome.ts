import { type RunFigures, runFigures } from '@petri/domainview';
import { createRun, type EndReason, type Run } from '@petri/engine';
import type { Net } from '@petri/model';
import type { Scenario } from '@petri/scenario';
import type { AppState } from './app.ts';
import { type Assumption, scenariosOf } from './assumptions.ts';

/** A run is computed ahead for its figures up to this many bundles, whatever its scenario allows. */
export const OUTCOME_LIMIT = 20_000;

/**
 * The figures of the run that is shown, counted from its own event stream once that has an end: a live
 * run's own firings and cases put in by hand count, as do those of a loaded stream. None before the run
 * has ended, and none where the policy leaves the choice to the caller: such a run has no end by itself.
 */
export function outcomeOf(state: AppState): RunFigures | undefined {
  const stream = state.replay ?? state.run;
  const end = state.replay ? state.replay.end : state.run?.end();
  if (!state.net || !stream || !end) return undefined;
  const { scenario } = state;
  return runFigures(
    { header: stream.header, bundles: stream.bundles, end },
    state.net,
    state.replay ? [] : (scenario?.providers ?? []).map((p) => p.place),
    state.replay ? undefined : scenario?.metrics?.[0],
  );
}

/** A scenario of the state, run to its end: the base has no name. Without figures where the run has no end. */
export interface ScenarioFigures {
  name?: string;
  scenario: Scenario;
  assumptions: Assumption[];
  figures?: RunFigures;
}

/**
 * The figures of a scenario run `runs` times to its end, with consecutive seeds starting at the seed of the
 * scenario and wrapping at 2^32 (as `batch` does, FA-62). Counted like `outcomeOf`; a run that does not end
 * within `OUTCOME_LIMIT` bundles, or where the policy leaves the choice to a person, has no figures and is
 * left out. `onRun` is called with each run when it is done, for a progress display or to read what the run counted. Pure: the same inputs, the same list.
 */
export function figuresOfRuns(
  net: Net,
  scenario: Scenario,
  runs: number,
  onRun?: (run: Run) => void,
): RunFigures[] {
  const list: RunFigures[] = [];
  for (let i = 0; i < runs; i++) {
    const own = { ...scenario, seed: (scenario.seed + i) % 0x100000000 };
    const run = createRun(net, own);
    for (let n = 0; n < OUTCOME_LIMIT && run.step(); n++);
    const end = run.end();
    if (end)
      list.push(
        runFigures(
          { header: run.header, bundles: run.bundles, end },
          net,
          (own.providers ?? []).map((p) => p.place),
          own.metrics?.[0],
        ),
      );
    onRun?.(run);
  }
  return list;
}

/** One number over several runs: the mean, the span in which 8 of 10 runs lie, and over how many runs. */
export interface Stat {
  mean: number;
  low: number;
  high: number;
  /** The runs that have this number; a cycle time needs all cases done, so it can be fewer than all runs. */
  of: number;
}

/** The figures of several runs of one scenario, each number summarised over the runs that have it. */
export interface Summary {
  runs: number;
  /** How many runs ended for each reason. */
  reasons: Record<EndReason, number>;
  time: Stat;
  entered?: Stat;
  left?: Stat;
  cycle?: Stat;
  energy?: Stat;
  grid?: Stat;
  /** Cases done per unit of time, taken per run. */
  throughput?: Stat;
  use: Record<string, Stat>;
  waiting: Record<string, { mean: Stat; most: Stat }>;
}

/**
 * The mean and the span of numbers. The span is the 10th and the 90th percentile by nearest rank: of the
 * sorted values the one at rank ceil(p * n / 100), counted from 1. With fewer than 10 values the percentiles
 * are not told apart from the ends, so the span is the smallest and the largest. One value: all three equal.
 */
export function statOf(values: number[]): Stat | undefined {
  if (values.length === 0) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const rank = (p: number) => sorted[Math.ceil((p * n) / 100) - 1];
  return {
    // Equal values have exactly that value as their mean, not what the rounding of a sum leaves of it.
    mean: sorted[0] === sorted[n - 1] ? sorted[0] : values.reduce((sum, v) => sum + v, 0) / n,
    low: n < 10 ? sorted[0] : rank(10),
    high: n < 10 ? sorted[n - 1] : rank(90),
    of: n,
  };
}

/** The summary of the figures of runs; none for an empty list. */
export function summarize(list: RunFigures[]): Summary | undefined {
  if (list.length === 0) return undefined;
  const some = <T>(pick: (f: RunFigures) => T | undefined): T[] =>
    list.flatMap((f) => {
      const value = pick(f);
      return value === undefined ? [] : [value];
    });
  const stat = (pick: (f: RunFigures) => number | undefined) => statOf(some(pick));
  const keys = (pick: (f: RunFigures) => Record<string, unknown>) => [
    ...new Set(list.flatMap((f) => Object.keys(pick(f)))),
  ];
  const reasons: Summary['reasons'] = { completed: 0, dead: 0, maxSteps: 0 };
  for (const f of list) reasons[f.reason]++;
  return {
    runs: list.length,
    reasons,
    time: statOf(list.map((f) => f.time)) as Stat,
    entered: stat((f) => f.entered),
    left: stat((f) => f.left),
    cycle: stat((f) => f.cycle),
    energy: stat((f) => f.energy?.total),
    grid: stat((f) => f.energy?.grid),
    throughput: stat((f) => (f.left !== undefined && f.time > 0 ? f.left / f.time : undefined)),
    use: Object.fromEntries(keys((f) => f.use).map((p) => [p, stat((f) => f.use[p]) as Stat])),
    waiting: Object.fromEntries(
      keys((f) => f.waiting).map((p) => [
        p,
        { mean: stat((f) => f.waiting[p]?.mean) as Stat, most: stat((f) => f.waiting[p]?.most) as Stat },
      ]),
    ),
  };
}

/** The means of a summary as figures of one run, to be shown like one: the reason is the most frequent one. */
export function meanFigures(summary: Summary): RunFigures {
  const m = (s?: Stat) => s?.mean;
  const reason = (['completed', 'dead', 'maxSteps'] as const).reduce((a, b) =>
    summary.reasons[b] > summary.reasons[a] ? b : a,
  );
  return {
    reason,
    time: summary.time.mean,
    ...(summary.entered && { entered: m(summary.entered) }),
    ...(summary.left && { left: m(summary.left) }),
    ...(summary.cycle && { cycle: m(summary.cycle) }),
    use: Object.fromEntries(Object.entries(summary.use).map(([p, s]) => [p, s.mean])),
    waiting: Object.fromEntries(
      Object.entries(summary.waiting).map(([p, w]) => [p, { mean: w.mean.mean, most: w.most.mean }]),
    ),
    ...(summary.energy && {
      energy: { total: summary.energy.mean, ...(summary.grid && { grid: summary.grid.mean }) },
    }),
  };
}

/**
 * The figures of the base and of every variant of the state, each run to its end on a run of its own, so
 * that the run shown stays as it is. One run each (`figuresOfRuns` with 1); a run that does not end has no
 * figures. Pure.
 */
export function figuresOfScenarios(state: AppState): ScenarioFigures[] {
  const net = state.net as NonNullable<AppState['net']>;
  return scenariosOf(state).map((applied) => ({
    ...applied,
    figures: figuresOfRuns(net, applied.scenario, 1)[0],
  }));
}
