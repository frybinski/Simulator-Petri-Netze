import { type RunFigures, runFigures } from '@petri/domainview';
import { createRun } from '@petri/engine';
import type { Net } from '@petri/model';
import type { Scenario } from '@petri/scenario';
import type { AppState } from './app.ts';

/** A run is computed ahead for its figures up to this many bundles, whatever its scenario allows. */
export const OUTCOME_LIMIT = 20_000;

const known = new WeakMap<Scenario, { net: Net; figures?: RunFigures }>();

/**
 * The figures of the whole run of a net under a scenario, computed ahead to its end, whatever position
 * is shown. Two scenarios of one net can be compared by them: what a run assumed before a change and
 * after it. None where the firing policy leaves the choice to the caller: such a run has no end by itself.
 */
export function outcomeFor(net: Net, scenario: Scenario): RunFigures | undefined {
  const found = known.get(scenario);
  if (found?.net === net) return found.figures;
  const maxSteps = Math.min(scenario.end.maxSteps, OUTCOME_LIMIT);
  const run = createRun(net, { ...scenario, end: { ...scenario.end, maxSteps } });
  while (run.step()) {
    // every step is a bundle
  }
  const end = run.end();
  const figures =
    end &&
    runFigures(
      { header: run.header, bundles: run.bundles, end },
      net,
      (scenario.providers ?? []).map((p) => p.place),
      scenario.metrics?.[0],
    );
  known.set(scenario, { net, figures });
  return figures;
}

/** The figures of the run that is shown: of a loaded event stream its own, of a live run those of its scenario. */
export function outcomeOf(state: AppState): RunFigures | undefined {
  if (!state.net) return undefined;
  if (state.replay) return runFigures(state.replay, state.net);
  return state.scenario && state.run ? outcomeFor(state.net, state.scenario) : undefined;
}
