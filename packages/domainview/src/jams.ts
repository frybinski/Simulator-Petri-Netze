import { applyBundle, type Bundle, type Header } from '@petri/engine';
import { type Marking, tokenCount } from '@petri/kernel-api';
import { analyzeRoles, type Net } from '@petri/model';

type Stream = { header: Header; bundles: readonly Bundle[] };

/**
 * Why objects wait at a place of the case flow: the resource their next step needs is taken (`busy`), a
 * place of the environment that the step reads is empty, so that it may not begin (`shut`: a pause, the
 * night), or something else holds them (`other`: a partner that is not there yet, a rule over data).
 */
export type JamCause = 'busy' | 'shut' | 'other';

/** A stretch of time in which the same number of objects waited at a place for the same reason. */
export interface JamSpan {
  from: number;
  until: number;
  count: number;
  cause: JamCause;
}

export interface PlaceJam {
  place: string;
  spans: JamSpan[];
  /** The time objects waited there, summed over the objects: all of it, and its parts by cause. */
  wait: number;
  busy: number;
  shut: number;
  other: number;
  /** The most objects that waited there at once. */
  most: number;
}

export interface Jams {
  /** The time the spans reach to: that of the last bundle looked at. */
  until: number;
  /** One entry per place of the case flow before the end, in the order of the net. */
  places: PlaceJam[];
  /** The place with the longest wait for a resource: the bottleneck. None where nothing waits for one. */
  worst?: string;
}

const RANK: Record<JamCause, number> = { other: 0, busy: 1, shut: 2 };

/** The places of the environment: those a provider fills, and every place with a departure in the stream. */
export const environmentOf = (stream: Stream, provided: Iterable<string>) =>
  new Set([
    ...provided,
    ...stream.bundles.flatMap((b) => b.events.flatMap((e) => (e.type === 'departure' ? [e.place] : []))),
  ]);

/**
 * Per place of the case flow that holds objects in `marking`, why they wait. A step is shut if a place of
 * the environment it reads is empty, whether or not its resource is free: a free resource would not let it
 * begin. Among several steps behind a place the mildest reason counts: the objects wait for whichever
 * comes first.
 */
export function waitCauses(net: Net, marking: Marking, provided: Iterable<string>): Record<string, JamCause> {
  const { kinds } = analyzeRoles(net);
  const environment = new Set(provided);
  const isResource = (place: string) => kinds[place] === 'capacity' || kinds[place] === 'carrier';
  const causes: Record<string, JamCause> = {};
  for (const { id } of net.places) {
    if (kinds[id] === 'end' || isResource(id) || environment.has(id) || tokenCount(marking[id]) === 0)
      continue;
    let mildest: JamCause | undefined;
    for (const step of net.arcs.filter((a) => a.source === id).map((a) => a.target)) {
      const missing = net.arcs
        .filter(
          (a) => a.target === step && a.source !== id && tokenCount(marking[a.source]) < (a.weight ?? 1),
        )
        .map((a) => a.source);
      const cause: JamCause = missing.some((p) => environment.has(p))
        ? 'shut'
        : missing.some(isResource)
          ? 'busy'
          : 'other';
      if (mildest === undefined || RANK[cause] < RANK[mildest]) mildest = cause;
    }
    causes[id] = mildest ?? 'other';
  }
  return causes;
}

/**
 * Where objects waited in a run, when, how many and why, up to the position `count`: from the event
 * stream alone, like every figure (FA-44). Objects that lie in a place of the case flow while time passes
 * wait: what could fire has fired. `provided` are the places a provider fills, if the scenario is known.
 * In a run that does not count time a step is the unit.
 */
export function jamsOf(
  stream: Stream,
  net: Net,
  provided: Iterable<string> = [],
  count = stream.bundles.length,
): Jams {
  const environment = environmentOf(stream, provided);
  const marking: Marking = { ...stream.header.initialMarking };
  const places: Record<string, PlaceJam> = {};
  let time = 0;
  const passed = (until: number) => {
    for (const [place, cause] of Object.entries(waitCauses(net, marking, environment))) {
      const n = tokenCount(marking[place]);
      places[place] ??= { place, spans: [], wait: 0, busy: 0, shut: 0, other: 0, most: 0 };
      const at = places[place];
      const last = at.spans.at(-1);
      if (last && last.until === time && last.count === n && last.cause === cause) last.until = until;
      else at.spans.push({ from: time, until, count: n, cause });
      at.wait += n * (until - time);
      at[cause] += n * (until - time);
      at.most = Math.max(at.most, n);
    }
  };
  for (const bundle of stream.bundles.slice(0, count)) {
    if (bundle.time > time) {
      passed(bundle.time);
      time = bundle.time;
    }
    applyBundle(marking, bundle);
  }
  const { kinds } = analyzeRoles(net);
  const listed = net.places.flatMap(({ id }) =>
    kinds[id] === 'end' || kinds[id] === 'capacity' || kinds[id] === 'carrier' || environment.has(id)
      ? []
      : [places[id] ?? { place: id, spans: [], wait: 0, busy: 0, shut: 0, other: 0, most: 0 }],
  );
  const worst = listed.reduce<PlaceJam | undefined>((a, b) => (b.busy > (a?.busy ?? 0) ? b : a), undefined);
  return { until: time, places: listed, ...(worst && { worst: worst.place }) };
}

/** A stretch of time. */
export interface Span {
  from: number;
  until: number;
}

/**
 * When each of these places of the environment held no token, up to the position `count`: from the
 * `departure` and `arrival` events of the stream alone. A provider that is off leaves its place empty.
 */
export function emptySpans(
  stream: Stream,
  places: Iterable<string>,
  count = stream.bundles.length,
): Record<string, Span[]> {
  const marking: Marking = { ...stream.header.initialMarking };
  const spans: Record<string, Span[]> = {};
  const since: Record<string, number | undefined> = {};
  const watched = [...places];
  for (const place of watched) {
    spans[place] = [];
    since[place] = tokenCount(marking[place]) === 0 ? 0 : undefined;
  }
  let time = 0;
  for (const bundle of stream.bundles.slice(0, count)) {
    applyBundle(marking, bundle);
    time = bundle.time;
    for (const place of watched) {
      const empty = tokenCount(marking[place]) === 0;
      const from = since[place];
      if (empty && from === undefined) since[place] = time;
      else if (!empty && from !== undefined) {
        if (time > from) spans[place].push({ from, until: time });
        since[place] = undefined;
      }
    }
  }
  for (const place of watched) {
    const from = since[place];
    if (from !== undefined && time > from) spans[place].push({ from, until: time });
  }
  return spans;
}
