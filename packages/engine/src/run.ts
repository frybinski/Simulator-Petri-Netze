import {
  addTokens,
  type Insertion,
  type Kernel,
  kernels,
  type Marking,
  nonEmpty,
  noTokens,
  removeTokens,
  tokenCount,
} from '@petri/kernel-api';
import { analyzeRoles, assertValid, isJsonNet, type Net, netHash } from '@petri/model';
import { type Scenario, scenarioHash } from '@petri/scenario';
import { policies } from './policies.ts';
import { doneAfter, providers } from './providers.ts';
import { createRng } from './rng.ts';
import type { Bundle, End, EndReason, EventStream, Header, StreamEvent } from './stream.ts';

/** The engine asks for the time of a bundle here and never computes with step numbers itself (FA-25). */
export interface Clock {
  timeOf(seq: number): number;
}

/** In a run that does not count time, the time of a bundle is its sequence number. */
export const stepClock: Clock = { timeOf: (seq) => seq };

/**
 * A run counts time if a transition of its net has a delay or its scenario sets delays.
 * shortcut: read from the net, ask the kernel instead once one computes delays the net does not name.
 */
export const isTimed = (net: Net, scenario: Scenario): boolean =>
  scenario.delays !== undefined ||
  net.transitions.some((t) => t.delay !== undefined || t.inscription?.delay !== undefined);

export interface RunOptions {
  clock?: Clock;
  /**
   * Seam for steps after a firing: called after a firing and before the clock is asked for the time
   * of its bundle. It appends the events for whatever it changed in the kernel. The providers of the
   * scenario do not use it: they react to time and change their place when it is due.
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
  /** The ways to fire a transition in the current state, as its kernel lists them; none if not enabled. */
  bindings(transition: string): unknown[];
  /** The expressions of the kernel that failed so far (FB-25); none for a kernel without expressions. */
  failures(): { transition: string; count: number; message: string }[];
  /**
   * The next bundle: a due arrival, otherwise a firing chosen by the policy (FA-20, FA-23). With `choice`
   * the caller fires that transition by hand instead, under the binding with the index `binding` in
   * `bindings(choice)`, the first if not given. Returns undefined if the run has ended or the policy
   * leaves the choice to the caller.
   *
   * In a run that counts time, what is due comes first: tokens that become available, then a change of
   * an environment place by its provider, then an arrival.
   * Then the policy fires what is enabled; if nothing can happen now, time passes to the next of the two.
   */
  step(choice?: string, binding?: number): Bundle | undefined;
  /**
   * Puts tokens into a place from outside, as a bundle of its own (FA-23): a number of tokens, or for a
   * JSON net the documents.
   */
  arrive(place: string, tokens: number | unknown[]): Bundle;
  /** Restores the state before the last bundle and returns that bundle (FA-26). */
  back(): Bundle | undefined;
}

export function createRun(net: Net, scenario: Scenario, options: RunOptions = {}): Run {
  const clock = options.clock ?? stepClock;
  // The delays of the scenario replace those of the net: the kernel gets the net it runs.
  const delays = scenario.delays ?? {};
  const lost = Object.keys(delays).find((t) => !net.transitions.some((transition) => transition.id === t));
  if (lost !== undefined) throw new Error(`scenario: unknown transition '${lost}' in 'delays'`);
  for (const { power, supply } of scenario.metrics ?? []) {
    const gone = Object.keys(power).find((t) => !net.transitions.some((transition) => transition.id === t));
    if (gone !== undefined) throw new Error(`scenario: unknown transition '${gone}' in 'metrics'`);
    if (supply !== undefined && !net.places.some((place) => place.id === supply))
      throw new Error(`scenario: unknown place '${supply}' in 'metrics'`);
  }
  const kernel = kernels.get(scenario.kernel).create({
    ...net,
    transitions: net.transitions.map((t) =>
      Object.hasOwn(delays, t.id)
        ? // The number of the scenario also replaces an expression for the delay.
          {
            ...t,
            delay: delays[t.id],
            ...(t.inscription ? { inscription: { ...t.inscription, delay: undefined } } : {}),
          }
        : t,
    ),
  });
  const roles = analyzeRoles(net);
  const places = kernel.places();

  if (scenario.initialMarking) {
    const unknown = Object.keys(scenario.initialMarking).find((p) => !places.includes(p));
    if (unknown !== undefined) throw new Error(`scenario: unknown place '${unknown}' in 'initialMarking'`);
    const own = kernel.marking();
    for (const p of places)
      kernel.setMarking(
        p,
        Object.hasOwn(scenario.initialMarking, p) ? scenario.initialMarking[p] : noTokens(own[p]),
      );
  } else if (scenario.cases !== undefined) {
    if (isJsonNet(net))
      throw new Error(
        "scenario: 'cases' is for simple nets; a JSON net takes its documents from 'initialMarking'",
      );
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

  // The time is at the tokens: a transition fires at once, and what it produces is available after the
  // delay the kernel names. The engine keeps those tokens until then; the kernel holds what is available.
  const timed = isTimed(net, scenario);
  let now = 0;
  /** The tokens that are not yet available, in the order of their times, then of their firings. */
  let pending: { until: number; transition: string; produced: Marking }[] = [];

  // An environment place is filled by a provider: it holds what the initial marking gives it while the
  // provider is on, and nothing while it is off. Firings only read it (see `fire`).
  const entries = scenario.providers ?? [];
  if (entries.length > 0 && !timed) throw new Error("scenario: 'providers' needs a run that counts time");
  const provided = entries.map(({ name, place, rests, ...options }) => {
    const block = providers.get(name);
    assertValid(block.optionsSchema, options, `provider '${name}'`);
    if (!places.includes(place)) throw new Error(`scenario: unknown place '${place}' in 'providers'`);
    const full = kernel.marking()[place];
    if (tokenCount(full) === 0)
      throw new Error(`scenario: the place '${place}' of a provider needs tokens in the initial marking`);
    const provider = block.create(options as never);
    // The header shows the state at time 0.
    if (!provider.on(0)) kernel.setMarking(place, noTokens(full));
    return { place, provider, full, rests: rests === true };
  });
  /** The provider behind which the work of a transition rests while it is off: the transition reads its place. */
  const restsBehind = (transition: string) =>
    provided.find(
      (p) => p.rests && net.arcs.some((arc) => arc.source === p.place && arc.target === transition),
    );
  const isProvided = (place: string) => provided.some((p) => p.place === place);
  const holds = (place: string) => tokenCount(kernel.marking()[place]) > 0;
  /** The first provider whose place is not as it is at the current time. */
  const changing = () => provided.find((p) => p.provider.on(now) !== holds(p.place));
  const period = Math.max(0, ...provided.map((p) => p.provider.period));
  /** When a provider changes its place next: now if a change is due. */
  const nextChange = () =>
    changing() ? now : Math.min(Infinity, ...provided.map((p) => p.provider.next(now)));

  const header: Header = {
    record: 'header',
    format: 'event-stream',
    // Version 2 says that tokens are the documents and values of a JSON net, not numbers (order B, FB-50).
    version: isJsonNet(net) ? 2 : 1,
    net: { id: net.id, hash: netHash(net) },
    scenarioHash: scenarioHash(scenario),
    kernel: scenario.kernel,
    seed: scenario.seed,
    initialMarking: nonEmpty(kernel.marking()),
  };
  const rng = createRng(scenario.seed);
  const bundles: Bundle[] = [];
  const history: {
    kernel: unknown;
    rng: number;
    nextArrival: number;
    fired: number;
    now: number;
    pending: typeof pending;
    lastWork: number;
  }[] = [];
  let nextArrival = 0;
  let fired = 0;
  /** The time of the last bundle that was not a change of a provider. */
  let lastWork = 0;

  const enabled = () => kernel.transitions().filter((t) => kernel.isEnabled(t));
  // `rngState` is the state before the policy drew, so that a step back repeats the same choice. `from`
  // is the time before the bundle, so that a step back also takes back the time that passed to reach it.
  const remember = (rngState = rng.state, from = now) =>
    history.push({
      kernel: kernel.snapshot(),
      rng: rngState,
      nextArrival,
      fired,
      now: from,
      pending,
      lastWork,
    });
  const emit = (events: StreamEvent[], work = true) => {
    if (work) lastWork = now;
    const seq = bundles.length + 1;
    const bundle: Bundle = { record: 'bundle', seq, time: timed ? now : clock.timeOf(seq), events };
    bundles.push(bundle);
    return bundle;
  };

  function arrive(place: string, tokens: number | unknown[], from = now): Bundle {
    if (!places.includes(place)) throw new Error(`unknown place '${place}'`);
    const count = Array.isArray(tokens) ? tokens.length : tokens;
    if (!Number.isInteger(count) || count < 1)
      throw new Error(`an arrival needs at least one token, got ${count}`);
    // Documents arrive as new tokens at the end of the array of the place.
    const arriving = Array.isArray(tokens)
      ? ({ insert: tokens.map((value) => ({ path: '', key: '-', value })) } as Insertion)
      : tokens;
    const after = addTokens(kernel.marking()[place], arriving);
    remember(undefined, from);
    try {
      kernel.setMarking(place, after);
    } catch (error) {
      // The kernel refused the tokens, as a JSON net does with documents its place does not take.
      history.pop();
      throw error;
    }
    return emit([{ type: 'arrival', place, produced: { [place]: arriving } }]);
  }

  /** The provider puts its tokens in (sunrise, an arrival from outside) or takes them out (sunset, a departure). */
  function change({ place, provider, full }: (typeof provided)[number], from: number): Bundle {
    const held = kernel.marking()[place];
    remember(undefined, from);
    if (provider.on(now)) {
      kernel.setMarking(place, full);
      const produced = Array.isArray(full)
        ? { insert: full.map((value) => ({ path: '', key: '-', value })) }
        : full;
      return emit([{ type: 'arrival', place, produced: { [place]: produced } }], false);
    }
    kernel.setMarking(place, noTokens(held));
    // Last token first, so that every index is still valid when it is removed.
    const consumed = Array.isArray(held)
      ? { remove: held.map((value, i) => ({ path: `/${i}`, value })).reverse() }
      : held;
    return emit([{ type: 'departure', place, consumed: { [place]: consumed } }], false);
  }

  /** The tokens that are due first become available: they come into the net. */
  function finish(from: number): Bundle {
    remember(undefined, from);
    const [{ transition, produced }, ...rest] = pending;
    pending = rest;
    for (const [place, tokens] of Object.entries(produced))
      kernel.setMarking(place, addTokens(kernel.marking()[place], tokens));
    return emit([{ type: 'end', transition, produced }]);
  }

  /**
   * Fires under the binding with the given index. Without one the policy has chosen the transition, and
   * among several bindings the generator draws where the policy draws, and the first is taken otherwise
   * (order B, FB-31). A transition with one binding takes no number from the generator.
   */
  function fire(transition: string, rngState?: number, index?: number): Bundle {
    const bindings = kernel.bindings(transition);
    if (bindings.length === 0) throw new Error(`transition '${transition}' is not enabled`);
    if (index !== undefined && !(Number.isInteger(index) && index >= 0 && index < bindings.length))
      throw new Error(`transition '${transition}' has no binding with the index ${index}`);
    remember(rngState);
    // A provider place is read-only: a firing needs its tokens but neither holds nor changes them.
    const held = provided.map((p) => kernel.marking()[p.place]);
    const drawn =
      (name === 'random' || name === 'weighted') && bindings.length > 1 ? rng.int(bindings.length) : 0;
    const { consumed, produced, delay = 0, binding } = kernel.fire(transition, bindings[index ?? drawn]);
    provided.forEach(({ place }, i) => {
      kernel.setMarking(place, held[i]);
      delete consumed[place];
      delete produced[place];
    });
    const start = { type: 'start' as const, transition, consumed, ...(binding ? { binding } : {}) };
    fired++;
    if (timed && delay > 0) {
      // The kernel fires at once. What the firing produces is taken out again until it is available.
      for (const [place, tokens] of Object.entries(produced))
        kernel.setMarking(place, removeTokens(kernel.marking()[place], tokens));
      // Behind a provider that makes work rest, the delay is work: it is done only while the provider is on.
      const gate = restsBehind(transition);
      const until = gate ? doneAfter(gate.provider, now, delay) : now + delay;
      if (!Number.isFinite(until))
        throw new Error(`the work of '${transition}' never ends: the provider of '${gate?.place}' stays off`);
      // A stable sort: tokens that are available at the same time come in the order of their firings.
      pending = [...pending, { until, transition, produced }].sort((a, b) => a.until - b.until);
      return emit([{ ...start, until, ...(gate ? { rests: gate.place } : {}) }]);
    }
    const events: StreamEvent[] = [start, { type: 'end', transition, produced }];
    options.afterFiring?.(kernel, events);
    return emit(events);
  }

  function endReason(): EndReason | undefined {
    // Tokens that wait become available, whatever else holds.
    if (pending.length > 0) return undefined;
    if (enabled().length > 0) return fired >= scenario.end.maxSteps ? 'maxSteps' : undefined;
    if (nextArrival < arrivals.length) return undefined;
    const marking = kernel.marking();
    const isResource = (p: string) =>
      roles.kinds[p] === 'capacity' || roles.kinds[p] === 'carrier' || isProvided(p);
    const open = places.some((p) => p !== roles.end && !isResource(p) && tokenCount(marking[p]) > 0);
    // Cases wait for a change of a provider if one comes within a period of the last work; one that is
    // stuck for another reason would wait for ever.
    if (open && nextChange() <= lastWork + period) return undefined;
    return roles.isWorkflowNet && !open ? 'completed' : 'dead';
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
    bindings: (transition) => kernel.bindings(transition),
    failures: () => kernel.failures?.() ?? [],
    step(choice, binding) {
      if (choice !== undefined) return fire(choice, undefined, binding);
      if (endReason()) return undefined;
      const candidates = enabled();
      const arrival = arrivals[nextArrival];
      if (timed) {
        const due = (from: number) => {
          if (pending[0]?.until <= now) return finish(from);
          const provider = changing();
          if (provider) return change(provider, from);
          if (!arrival || arrival.atTime > now) return undefined;
          // Counted after the bundle, so that a step back brings the arrival back with it.
          const bundle = arrive(arrival.place, arrival.documents ?? (arrival.count as number), from);
          nextArrival++;
          return bundle;
        };
        const rngState = rng.state;
        const transition =
          pending[0]?.until <= now ||
          changing() ||
          (arrival && arrival.atTime <= now) ||
          fired >= scenario.end.maxSteps
            ? undefined
            : candidates.length > 0
              ? choose(candidates, rng)
              : undefined;
        if (transition !== undefined) return fire(transition, rngState);
        const from = now;
        // Nothing fires now: time passes to the next tokens, change of a provider or arrival, if there is one.
        now = Math.max(
          now,
          Math.min(pending[0]?.until ?? Infinity, arrival?.atTime ?? Infinity, nextChange()),
        );
        if (now === Infinity) now = from;
        return due(from);
      }
      // An arrival comes at its time at the earliest, or next if nothing else can happen (FA-23).
      if (arrival && (arrival.atTime <= clock.timeOf(bundles.length + 1) || candidates.length === 0)) {
        const bundle = arrive(arrival.place, arrival.documents ?? (arrival.count as number));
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
      now = state.now;
      pending = state.pending;
      lastWork = state.lastWork;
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
