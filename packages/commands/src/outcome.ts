import { type RunFigures, runFigures } from '@petri/domainview';
import type { AppState } from './app.ts';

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
