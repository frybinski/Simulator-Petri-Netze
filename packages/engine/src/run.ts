import { addTokens, type Kernel, kernels, type Marking, nonEmpty, tokenCount } from '@petri/kernel-api';
import { analyzeRoles, assertValid, type Net, netHash } from '@petri/model';
import { type Scenario, scenarioHash } from '@petri/scenario';
import { policies } from './policies.ts';
import { createRng } from './rng.ts';
import type { Bundle, End, EndReason, EventStream, Header, StreamEvent } from './stream.ts';

/** The engine asks for the time of a bundle here and never computes with step numbers itself (FA-25). */
export interface Clock {
  timeOf(seq: number): number;
}

/** In this stage the time of a bundle is its sequence number. */
export const stepClock: Clock = { timeOf: (seq) => seq };

export interface RunOptions {
  clock?: Clock;
  /**
   * Seam for providers of a later stage: called after a firing and before the clock is asked for the time
   * of its bundle. A provider appends the events for whatever it changed in the kernel.
   */
  afterFiring?: (kernel: Kernel, events: StreamEvent[]) => void;
}

export interface Run {
  readonly header: Header;
  readonly bundles: readonly Bundle[];
  marking(): Marking;
  /** The enabled transitions in ascending order. */
  enabled(): string[];
  /** The end of the run if it has ended in the current state (FA-21). */
  end(): End | undefined;
  /**
   * The next bundle: a due arrival, otherwise a firing chosen by the policy (FA-20, FA-23). With `choice`
   * the caller fires that transition by hand instead. Returns undefined if the run has ended or the
   * policy leaves the choice to the caller.
   */
  step(choice?: string): Bundle | undefined;
  /** Puts tokens into a place from outside, as a bundle of its own (FA-23). */
  arrive(place: string, count: number): Bundle;
  /** Restores the state before the last bundle and returns that bundle (FA-26). */
  back(): Bundle | undefined;
}

export function createRun(net: Net, scenario: Scenario, options: RunOptions = {}): Run {
  const clock = options.clock ?? stepClock;
  const kernel = kernels.get(scenario.kernel).create(net);
  const roles = analyzeRoles(net);
  const places = kernel.places();

  if (scenario.initialMarking) {
    const unknown = Object.keys(scenario.initialMarking).find((p) => !places.includes(p));
    if (unknown !== undefined) throw new Error(`scenario: unknown place '${unknown}' in 'initialMarking'`);
    for (const p of places)
      kernel.setMarking(p, Object.hasOwn(scenario.initialMarking, p) ? scenario.initialMarking[p] : 0);
  } else {
    if (roles.start === undefined)
      throw new Error(
        "scenario: 'cases' needs a net with exactly one start place; use 'initialMarking' instead",
      );
    kernel.setMarking(roles.start, scenario.cases);
  }

  const { name, ...policyOptions } = scenario.policy;
  const policyBlock = policies.get(name);
  assertValid(policyBlock.optionsSchema, policyOptions, `policy '${name}'`);
  const choose = policyBlock.create(policyOptions as never, kernel.transitions());

  // A stable sort: arrivals of the same time keep the order of the scenario.
  const arrivals = [...(scenario.arrivals ?? [])].sort((a, b) => a.atTime - b.atTime);
  const stray = arrivals.find((a) => !places.includes(a.place));
  if (stray) throw new Error(`scenario: unknown place '${stray.place}' in 'arrivals'`);

  const header: Header = {
    record: 'header',
    format: 'event-stream',
    version: 1,
    net: { id: net.id, hash: netHash(net) },
    scenarioHash: scenarioHash(scenario),
    kernel: scenario.kernel,
    seed: scenario.seed,
    initialMarking: nonEmpty(kernel.marking()),
  };
  const rng = createRng(scenario.seed);
  const bundles: Bundle[] = [];
  const history: { kernel: unknown; rng: number; nextArrival: number; fired: number }[] = [];
  let nextArrival = 0;
  let fired = 0;

  const enabled = () => kernel.transitions().filter((t) => kernel.isEnabled(t));
  // `rngState` is the state before the policy drew, so that a step back repeats the same choice.
  const remember = (rngState = rng.state) =>
    history.push({ kernel: kernel.snapshot(), rng: rngState, nextArrival, fired });
  const emit = (events: StreamEvent[]) => {
    const seq = bundles.length + 1;
    const bundle: Bundle = { record: 'bundle', seq, time: clock.timeOf(seq), events };
    bundles.push(bundle);
    return bundle;
  };

  function arrive(place: string, count: number): Bundle {
    if (!places.includes(place)) throw new Error(`unknown place '${place}'`);
    if (!Number.isInteger(count) || count < 1)
      throw new Error(`an arrival needs at least one token, got ${count}`);
    remember();
    kernel.setMarking(place, addTokens(kernel.marking()[place], count));
    return emit([{ type: 'arrival', place, produced: { [place]: count } }]);
  }

  function fire(transition: string, rngState?: number): Bundle {
    // A kernel with several bindings per transition needs a rule for the choice; this stage takes the first.
    const bindings = kernel.bindings(transition);
    if (bindings.length === 0) throw new Error(`transition '${transition}' is not enabled`);
    remember(rngState);
    const { consumed, produced } = kernel.fire(transition, bindings[0]);
    fired++;
    const events: StreamEvent[] = [
      { type: 'start', transition, consumed },
      { type: 'end', transition, produced },
    ];
    options.afterFiring?.(kernel, events);
    return emit(events);
  }

  function endReason(): EndReason | undefined {
    if (enabled().length > 0) return fired >= scenario.end.maxSteps ? 'maxSteps' : undefined;
    if (nextArrival < arrivals.length) return undefined;
    const marking = kernel.marking();
    const isResource = (p: string) => roles.kinds[p] === 'capacity' || roles.kinds[p] === 'carrier';
    const completed =
      roles.isWorkflowNet &&
      places.every((p) => p === roles.end || isResource(p) || tokenCount(marking[p]) === 0);
    return completed ? 'completed' : 'dead';
  }

  return {
    header,
    bundles,
    marking: () => kernel.marking(),
    enabled,
    end() {
      const reason = endReason();
      return reason && { record: 'end', reason, bundles: bundles.length };
    },
    step(choice) {
      if (choice !== undefined) return fire(choice);
      if (endReason()) return undefined;
      const candidates = enabled();
      const arrival = arrivals[nextArrival];
      // An arrival comes at its time at the earliest, or next if nothing else can happen (FA-23).
      if (arrival && (arrival.atTime <= clock.timeOf(bundles.length + 1) || candidates.length === 0)) {
        const bundle = arrive(arrival.place, arrival.count);
        nextArrival++;
        return bundle;
      }
      const rngState = rng.state;
      const transition = choose(candidates, rng);
      return transition === undefined ? undefined : fire(transition, rngState);
    },
    arrive,
    back() {
      const state = history.pop();
      if (!state) return undefined;
      kernel.restore(state.kernel);
      rng.state = state.rng;
      nextArrival = state.nextArrival;
      fired = state.fired;
      return bundles.pop();
    },
  };
}

/** Steps until the run ends (FA-21) and returns the complete event stream. */
export function runToEnd(run: Run): EventStream {
  while (run.step()) {
    // every step is a bundle
  }
  const end = run.end();
  if (!end) throw new Error('the run did not end: the firing policy leaves the choice to the caller');
  return { header: run.header, bundles: run.bundles, end };
}
