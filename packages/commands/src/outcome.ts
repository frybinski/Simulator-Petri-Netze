import { type RunFigures, runFigures } from '@petri/domainview';
import { createRun } from '@petri/engine';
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
 * The figures of the base and of every variant of the state, each run to its end on a run of its own, so
 * that the run shown stays as it is. Counted like `outcomeOf`; a run that does not end within
 * `OUTCOME_LIMIT` bundles, or where the policy leaves the choice to a person, has no figures. Pure.
 */
export function figuresOfScenarios(state: AppState): ScenarioFigures[] {
  const net = state.net;
  return scenariosOf(state).map((applied) => {
    const run = createRun(net as NonNullable<typeof net>, applied.scenario);
    for (let i = 0; i < OUTCOME_LIMIT && run.step(); i++);
    const end = run.end();
    return {
      ...applied,
      figures: end
        ? runFigures(
            { header: run.header, bundles: run.bundles, end },
            net as NonNullable<typeof net>,
            (applied.scenario.providers ?? []).map((p) => p.place),
            applied.scenario.metrics?.[0],
          )
        : undefined,
    };
  });
}
