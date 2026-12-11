import { applyBundle, type Bundle, type End, type Header } from '@petri/engine';
import { tokenCount } from '@petri/kernel-api';
import { analyzeRoles, type Net } from '@petri/model';
import { stateAfter } from './view.ts';

/**
 * What happened at one element of the net in a run, up to a position: figures for the reader of a run,
 * computed from the event stream alone, as the markings are (FA-44). They look back from the position
 * shown; at the end of the run they are those of the whole run.
 */
type Stream = { header: Header; bundles: readonly Bundle[] };

/** One firing of a transition: the bundle and time of its start and, in a run that counts time, its delay. */
export interface FiringFigures {
  seq: number;
  from: number;
  /** The time from which what it produced is available, if that is later than `from`. */
  until?: number;
  /** What it produced is not available yet at the position. */
  waiting: boolean;
  /** The values of the variables under which it fired, in a JSON net. */
  binding?: Record<string, unknown>;
}

export interface TransitionFigures {
  /** The firings in the order of their starts. */
  firings: FiringFigures[];
  /** The sum of the delays that have passed: the time the transition was at work. */
  busy: number;
  /** The most firings that were at work at once. */
  most: number;
  /** The time at the position. */
  time: number;
}

export function transitionFigures(stream: Stream, count: number, transition: string): TransitionFigures {
  const bundles = stream.bundles.slice(0, count);
  const time = bundles.at(-1)?.time ?? 0;
  // The firings whose tokens still wait, as the views show them: each marks one firing of its times.
  const open = [...(stateAfter(stream, count).running?.[transition] ?? [])];
  const firings = bundles.flatMap((bundle) =>
    bundle.events.flatMap((event): FiringFigures[] => {
      if (event.type !== 'start' || event.transition !== transition) return [];
      const at = open.findIndex((firing) => firing.from === bundle.time && firing.until === event.until);
      if (at >= 0) open.splice(at, 1);
      const { until, binding } = event;
      return [
        { seq: bundle.seq, from: bundle.time, until, waiting: at >= 0, ...(binding ? { binding } : {}) },
      ];
    }),
  );
  const timed = firings.filter((firing) => firing.until !== undefined);
  // At one point in time what ends comes before what begins: a server that is free again is not two. A
  // firing whose tokens still wait has not ended.
  const changes = timed
    .flatMap((firing) => [[firing.from, 1], ...(firing.waiting ? [] : [[firing.until as number, -1]])])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let [now, most] = [0, 0];
  for (const [, change] of changes) {
    now += change;
    most = Math.max(most, now);
  }
  const busy = timed.reduce((sum, firing) => sum + Math.min(firing.until as number, time) - firing.from, 0);
  return { firings, busy, most, time };
}

export interface PlaceFigures {
  /** The tokens of the place at the position. */
  now: number;
  /** The most tokens it held up to the position. */
  most: number;
  /** The tokens it held on average over the time up to the position; over the steps if time is not counted. */
  mean: number;
  time: number;
}

export function placeFigures(stream: Stream, count: number, place: string): PlaceFigures {
  const marking = { ...stream.header.initialMarking };
  let now = tokenCount(marking[place]);
  let [most, held, time] = [now, 0, 0];
  for (const bundle of stream.bundles.slice(0, count)) {
    // The marking before the bundle held from the time of the bundle before it.
    held += now * (bundle.time - time);
    time = bundle.time;
    applyBundle(marking, bundle);
    now = tokenCount(marking[place]);
    most = Math.max(most, now);
  }
  return { now, most, mean: time > 0 ? held / time : now, time };
}

/**
 * The figures of a whole run, from its first bundle to its end: what a change of an assumption is
 * measured by. Computed from the event stream alone. Tokens have no identity, so nothing is said about
 * a single case; the mean over all cases needs none.
 */
export interface RunFigures {
  reason: End['reason'];
  /** The time of the last bundle; where time is not counted, the number of bundles. */
  time: number;
  /**
   * The cases that entered at the start place, at the beginning and by arrival, and the tokens that
   * reached the end place. Not known for a net without exactly one start and one end place, nor where
   * the end place holds tokens from the beginning: what a firing writes into those is no case that left.
   */
  entered?: number;
  left?: number;
  /** The mean time from entering to leaving. Only if every case that entered has left. */
  cycle?: number;
  /**
   * Per resource place the share of its tokens that was in use, over the time of the run. A resource that can
   * only work while a place of the environment holds a token (`gatesOf`) is measured over that time alone.
   */
  use: Record<string, number>;
  /** Per place of the case flow before the end the tokens it held on average and at most: what waits there. */
  waiting: Record<string, { mean: number; most: number }>;
  /**
   * With the metric `energy` of the scenario: the energy of all firings, in watt hours if the unit of
   * time is read as hours, and the part of it used while the supply place held no tokens. Without a
   * supply place there is no `grid`; a run that does not count time has no delays and uses 0.
   */
  energy?: { total: number; grid?: number };
}

type Span = [from: number, until: number];
const length = (spans: Span[]) => spans.reduce((n, [a, b]) => n + (b - a), 0);
/** The parts of the spans that lie within `[a, b)`. */
const within = (spans: Span[], [a, b]: Span): Span[] =>
  spans.flatMap(([x, y]): Span[] =>
    Math.min(y, b) > Math.max(x, a) ? [[Math.max(x, a), Math.min(y, b)]] : [],
  );
/** What is left of `[a, b)` outside the holes, which are in order and apart. */
function without([a, b]: Span, holes: Span[]): Span[] {
  const left: Span[] = [];
  let at = a;
  for (const [x, y] of holes) {
    if (y <= at || x >= b) continue;
    if (x > at) left.push([at, x]);
    at = Math.max(at, y);
  }
  if (at < b) left.push([at, b]);
  return left;
}

/** The metric `energy` of a scenario: the watts of a transition while it fires, and the place of the cheap supply. */
export interface EnergyMetric {
  power: Record<string, number>;
  supply?: string;
}

/**
 * The resources that can only work while a place of the environment holds a token, each with that place:
 * every step that takes the resource reads the place too (working hours, daylight). Outside that time the
 * resource stands still by rule, so its use over the whole clock says little about how busy it is.
 */
export function gatesOf(net: Net, environment: Iterable<string>): Record<string, string> {
  const { kinds } = analyzeRoles(net);
  const reads = (place: string) => net.arcs.filter((a) => a.source === place).map((a) => a.target);
  const gates = [...environment].map((place) => [place, new Set(reads(place))] as const);
  return Object.fromEntries(
    net.places.flatMap(({ id }) => {
      if (kinds[id] !== 'capacity' && kinds[id] !== 'carrier') return [];
      const steps = reads(id);
      const gate =
        steps.length > 0 && gates.find(([place, at]) => place !== id && steps.every((t) => at.has(t)));
      return gate ? [[id, gate[0]]] : [];
    }),
  );
}

/**
 * `provided` are the places of the environment that a provider fills, if the scenario is known: they are
 * neither a resource that is used nor a place where cases wait. A place with a departure is one as well.
 */
export function runFigures(
  stream: Stream & { end: End },
  net: Net,
  provided: readonly string[] = [],
  metric?: EnergyMetric,
): RunFigures {
  const { kinds, start, end, ends } = analyzeRoles(net);
  const marking = { ...stream.header.initialMarking };
  const places = net.places.map((place) => place.id);
  const environment = new Set([
    ...provided,
    ...stream.bundles.flatMap((b) => b.events.flatMap((e) => (e.type === 'departure' ? [e.place] : []))),
  ]);
  const initial = Object.fromEntries(places.map((place) => [place, tokenCount(marking[place])]));
  const held = Object.fromEntries(places.map((place) => [place, 0]));
  // For a resource behind a gate: the time the gate was open, and the tokens it held in that time.
  const gates = Object.entries(gatesOf(net, environment));
  const open = Object.fromEntries(gates.map(([place]) => [place, { time: 0, held: 0 }]));
  const most = { ...initial };
  // The sum of the times at which cases entered and left: their difference is the time all cases spent.
  let [time, arrived, enteredAt, leftAt] = [0, 0, 0, 0];
  // The firings that use power, and the spans of time in which the supply place holds no tokens. A firing
  // whose work rests behind a place uses power only while that place holds tokens: its spans are kept too.
  const prints: { power: number; from: number; until: number; rests?: string }[] = [];
  const empty: Span[] = [];
  const shut: Record<string, Span[]> = {};
  const shutSince: Record<string, number | undefined> = {};
  const supply = metric?.supply;
  let emptySince = supply !== undefined && tokenCount(marking[supply]) === 0 ? 0 : undefined;
  for (const place of environment) if (tokenCount(marking[place]) === 0) shutSince[place] = 0;
  for (const bundle of stream.bundles) {
    for (const place of places) held[place] += tokenCount(marking[place]) * (bundle.time - time);
    for (const [place, gate] of gates)
      if (tokenCount(marking[gate]) > 0) {
        open[place].time += bundle.time - time;
        open[place].held += tokenCount(marking[place]) * (bundle.time - time);
      }
    time = bundle.time;
    for (const event of bundle.events) {
      if (event.type === 'start' && event.until !== undefined && metric && event.transition in metric.power)
        prints.push({
          power: metric.power[event.transition],
          from: bundle.time,
          until: event.until,
          rests: event.rests,
        });
      if (event.type === 'start' || event.type === 'departure') continue;
      const produced = event.produced as Record<string, unknown>;
      if (event.type === 'arrival' && start !== undefined) {
        arrived += tokenCount(produced[start]);
        enteredAt += tokenCount(produced[start]) * time;
      }
      if (event.type === 'end' && end !== undefined) leftAt += tokenCount(produced[end]) * time;
    }
    applyBundle(marking, bundle);
    for (const place of places) most[place] = Math.max(most[place], tokenCount(marking[place]));
    for (const place of environment) {
      const none = tokenCount(marking[place]) === 0;
      if (none && shutSince[place] === undefined) shutSince[place] = bundle.time;
      if (!none && shutSince[place] !== undefined) {
        shut[place] = [...(shut[place] ?? []), [shutSince[place] as number, bundle.time]];
        shutSince[place] = undefined;
      }
    }
    if (supply !== undefined) {
      const none = tokenCount(marking[supply]) === 0;
      if (none && emptySince === undefined) emptySince = bundle.time;
      if (!none && emptySince !== undefined) {
        empty.push([emptySince, bundle.time]);
        emptySince = undefined;
      }
    }
  }
  if (emptySince !== undefined) empty.push([emptySince, Infinity]);
  for (const [place, since] of Object.entries(shutSince))
    if (since !== undefined) shut[place] = [...(shut[place] ?? []), [since, Infinity]];
  const sum = (part: (p: (typeof prints)[number]) => number) => prints.reduce((n, p) => n + part(p), 0);
  /** The spans in which a firing works: all of it, or what is left of it outside the spans its place is shut. */
  const working = (p: (typeof prints)[number]): Span[] =>
    p.rests === undefined ? [[p.from, p.until]] : without([p.from, p.until], shut[p.rests] ?? []);
  const energy = metric && {
    total: sum((p) => p.power * length(working(p))),
    ...(supply === undefined
      ? {}
      : { grid: sum((p) => p.power * working(p).reduce((n, span) => n + length(within(empty, span)), 0)) }),
  };
  const mean = (place: string) => (time > 0 ? held[place] / time : initial[place]);
  const resource = (place: string) => kinds[place] === 'capacity' || kinds[place] === 'carrier';
  const own = (place: string) => !environment.has(place);
  const counted = start !== undefined && end !== undefined && initial[end] === 0;
  const entered = counted ? initial[start] + arrived : undefined;
  const left = counted ? tokenCount(marking[end]) : undefined;
  return {
    reason: stream.end.reason,
    time,
    entered,
    left,
    energy,
    cycle: left !== undefined && left > 0 && left === entered ? (leftAt - enteredAt) / left : undefined,
    use: Object.fromEntries(
      places
        .filter((place) => own(place) && resource(place) && initial[place] > 0)
        .map((place) => [
          place,
          1 -
            (place in open
              ? open[place].time > 0
                ? open[place].held / open[place].time
                : initial[place]
              : mean(place)) /
              initial[place],
        ]),
    ),
    waiting: Object.fromEntries(
      places
        .filter((place) => own(place) && !resource(place) && !ends.includes(place))
        .map((place) => [place, { mean: mean(place), most: most[place] }]),
    ),
  };
}
