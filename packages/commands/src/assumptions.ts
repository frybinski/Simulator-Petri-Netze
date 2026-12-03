import type { Domain } from '@petri/domainview';
import { createRng, isTimed } from '@petri/engine';
import { type Marking, tokenCount } from '@petri/kernel-api';
import { analyzeRoles, isJsonNet, type Net } from '@petri/model';
import type { Scenario } from '@petri/scenario';
import { type AppState, domainOf } from './app.ts';
import { type Enrichment, isEnrichment } from './enrichment.ts';

/**
 * Something a run assumes that can be set from the domain view, without a look at the net: with how many
 * cases it begins, how many there are of a capacity or carrier, how long a step takes. The assumptions
 * are derived from the net; none is declared. A value that is set is part of the scenario.
 */
export interface Assumption {
  /**
   * Cases at the start, how many of a capacity or carrier, how long a step. And for the cases that
   * arrive during a run that counts time: how many (`arrivals`), until which time (`until`), and
   * whether their times are drawn at random (`random`, 1 or 0).
   */
  kind: 'cases' | 'arrivals' | 'until' | 'random' | 'count' | 'delay';
  /** The place or transition it is about, and its name as the domain view says it. */
  element: string;
  name: string;
  /** The elements it is shown at: the element itself, and for a capacity or carrier its stations. */
  at: string[];
  /** What the run assumes. Without a value the net computes it from its data. */
  value?: number;
  /** What the net says by itself. For cases what the enrichment said: the net says nothing about them. */
  own?: number;
  /** From the enrichment that was confirmed: the words of the interview, and whether the value is an estimate. */
  source?: string;
  estimated?: boolean;
  /** For `arrivals`: the time of each case that arrives, in ascending order. */
  times?: number[];
}

/** More cases than this do not arrive through an assumption: each of them gets a time of its own. */
export const ARRIVALS_LIMIT = 10_000;

/**
 * The times at which `count` cases arrive, the last one at `until`: at even distances, or with a seed
 * the others at times drawn from those before `until`. The same numbers give the same times (R-4).
 */
function arrivalTimes(count: number, until: number, seed?: number): number[] {
  if (count === 0) return [];
  if (seed === undefined || until < 2)
    return Array.from({ length: count }, (_, i) => Math.ceil(((i + 1) * until) / count));
  // Another sequence than the one the firing policy draws from with the same seed.
  const rng = createRng((seed ^ 0x9e3779b9) >>> 0);
  return [...Array.from({ length: count - 1 }, () => 1 + rng.int(until - 1)), until].sort((a, b) => a - b);
}

/** What the scenario says about the cases that arrive at a place during the run, each as a number. */
function arrivalsAt(scenario: Scenario, place: string) {
  const mine = (scenario.arrivals ?? []).filter((a) => a.place === place && a.count !== undefined);
  const count = mine.reduce((sum, a) => sum + (a.count as number), 0);
  const until = count > 0 ? Math.max(...mine.map((a) => a.atTime)) : undefined;
  const times =
    count <= ARRIVALS_LIMIT
      ? mine.flatMap((a) => Array<number>(a.count as number).fill(a.atTime)).sort((a, b) => a - b)
      : undefined;
  const same = (other: number[]) => times?.join() === other.join();
  // At random: the times are those the seed of the scenario gives, and not the even ones.
  // shortcut: the mode is read from the times, so a list written by hand that happens to equal the drawn
  // one counts as drawn; store the mode once arrivals are a provider of the scenario (field `providers`).
  const random =
    count > 1 &&
    until !== undefined &&
    !same(arrivalTimes(count, until)) &&
    same(arrivalTimes(count, until, scenario.seed));
  return { count, until, times, random };
}

/** The enrichment that was confirmed last: where the values of an interview come from. */
const givenOf = (state: AppState) =>
  state.changeSets.filter((c) => c.status === 'confirmed' && isEnrichment(c.content)).at(-1)?.content as
    | Enrichment
    | undefined;

/**
 * The assumptions of the live run: cases, then numbers, then durations. None for a loaded event
 * stream, which is not run here, and none without a domain view. Durations only where the run counts time.
 */
export function assumptionsOf(
  state: AppState,
  domain: Domain | undefined = domainOf(state).domain,
): Assumption[] {
  const { net, scenario, run } = state;
  if (!net || !scenario || !run || state.replay || !domain) return [];
  const initial = run.header.initialMarking;
  const named = (id: string) => domain.entries[id]?.name ?? id;
  const start = isJsonNet(net) ? undefined : analyzeRoles(net).start;
  const timed = isTimed(net, scenario);
  // What the enrichment that was confirmed last says about a value: its source, and whether it is an estimate.
  const given = givenOf(state);
  const from = (entry?: { source?: string; estimated?: boolean }) => ({
    ...(entry?.source ? { source: entry.source } : {}),
    ...(entry?.estimated ? { estimated: true } : {}),
  });
  // Numbers and durations in the order of the picture, from left to right; a capacity where its station is.
  const x = ({ at }: Assumption) => domain.layout.elements[at[1] ?? at[0]]?.x ?? 0;
  const byPlace = (a: Assumption, b: Assumption) => x(a) - x(b);
  return [
    ...(start === undefined
      ? []
      : [
          {
            kind: 'cases' as const,
            element: start,
            name: named(start),
            at: [start],
            value: tokenCount(initial[start]),
            own: given?.cases?.value,
            ...from(given?.cases),
          },
        ]),
    ...(start === undefined || !timed
      ? []
      : arriving(scenario, start, named(start), given?.arrivals?.length ? given.arrivals : undefined, from)),
    ...domain.report.elements
      .filter((element) => element.initialTokens !== undefined)
      .map((element) => ({
        kind: 'count' as const,
        element: element.id,
        name: named(element.id),
        at: [
          element.id,
          ...(element.transitions ?? []),
          ...(element.takenAt ?? []),
          ...(element.returnedAt ?? []),
        ],
        value: tokenCount(initial[element.id]),
        own: net.places.find((place) => place.id === element.id)?.initialTokens,
        ...from(given?.resources?.find((resource) => resource.id === element.id)),
      }))
      .sort(byPlace),
    ...net.transitions
      .filter((transition) => timed && domain.entries[transition.id] !== undefined)
      .map((transition) => {
        // A delay the net computes from the data of a firing is no number that could be shown.
        const own = transition.delay ?? (transition.inscription?.delay === undefined ? 0 : undefined);
        return {
          kind: 'delay' as const,
          element: transition.id,
          name: named(transition.id),
          at: [transition.id],
          value: scenario.delays?.[transition.id] ?? own,
          own,
          ...from(given?.durations?.find((duration) => duration.transition === transition.id)),
        };
      })
      .sort(byPlace),
  ];
}

/**
 * The assumptions about the cases that arrive at the start place during the run: how many, and where
 * there are some, until when and whether at random. What the enrichment said is where they go back to.
 */
function arriving(
  scenario: Scenario,
  start: string,
  name: string,
  said: Enrichment['arrivals'],
  from: (entry?: { source?: string; estimated?: boolean }) => object,
): Assumption[] {
  const { count, until, times, random } = arrivalsAt(scenario, start);
  const about = { element: start, name, at: [start] };
  return [
    {
      kind: 'arrivals',
      ...about,
      value: count,
      own: said?.reduce((sum, a) => sum + a.count, 0),
      times,
      ...from({
        source: said?.flatMap((a) => a.source ?? []).join(' '),
        estimated: said?.some((a) => a.estimated),
      }),
    },
    ...(count === 0
      ? []
      : [
          {
            kind: 'until' as const,
            ...about,
            value: until,
            own: said && Math.max(...said.map((a) => a.atTime)),
          },
          { kind: 'random' as const, ...about, value: random ? 1 : 0 },
        ]),
  ];
}

/** A token like `template` for the given position: a number at the end of a text counts on ("Drucker 2"). */
const numbered = (template: unknown, position: number): unknown =>
  typeof template !== 'object' || template === null || Array.isArray(template)
    ? template
    : Object.fromEntries(
        Object.entries(template).map(([field, value]) => [
          field,
          typeof value === 'string' ? value.replace(/\d+$/, String(position)) : value,
        ]),
      );

/**
 * The scenario with an assumption set to `value`; without a value back to what the net says. A duration
 * goes to `delays`. A number of tokens needs the complete `initialMarking`: `cases` are written there
 * then, as the tokens of the start place.
 *
 * The tokens of a JSON net are documents. Fewer of them are the first ones; more are those the run has,
 * then those of the net, then copies of the last one, numbered on.
 */
export function withAssumption(
  state: AppState,
  { kind, element }: Pick<Assumption, 'kind' | 'element'>,
  value?: number,
): Scenario {
  const scenario = state.scenario as Scenario;
  if (kind === 'delay') {
    const { [element]: _, ...others } = scenario.delays ?? {};
    return { ...scenario, delays: value === undefined ? others : { ...others, [element]: value } };
  }
  if (kind === 'cases' && scenario.initialMarking === undefined) return { ...scenario, cases: value };
  if (kind === 'arrivals' || kind === 'until' || kind === 'random') {
    const now = arrivalsAt(scenario, element);
    // Without a value back to what the enrichment said, time by time. Other arrivals stay as they are.
    let mine = (givenOf(state)?.arrivals ?? []).map(({ atTime, count }) => ({
      atTime,
      place: element,
      count,
    }));
    if (value !== undefined) {
      const count = Math.min(kind === 'arrivals' ? value : now.count, ARRIVALS_LIMIT);
      // Without a time yet, one case per unit of time.
      const until = Math.max(1, kind === 'until' ? value : (now.until ?? count));
      const random = kind === 'random' ? value > 0 : now.random;
      const counts = new Map<number, number>();
      for (const time of arrivalTimes(count, until, random ? scenario.seed : undefined))
        counts.set(time, (counts.get(time) ?? 0) + 1);
      mine = [...counts].map(([atTime, count]) => ({ atTime, place: element, count }));
    }
    const { arrivals = [], ...rest } = scenario;
    const all = [...arrivals.filter((a) => a.place !== element || a.count === undefined), ...mine];
    return all.length > 0 ? { ...rest, arrivals: all } : rest;
  }

  const place = (state.net as Net).places.find((p) => p.id === element);
  const initial = (state.run?.header.initialMarking ?? {}) as Marking;
  const own = (place as { marking?: unknown[] } | undefined)?.marking;
  const count = value ?? place?.initialTokens ?? 0;
  let tokens: number | unknown[] = count;
  if (own !== undefined) {
    const has = (initial[element] as unknown[] | undefined) ?? [];
    const template = own.at(-1) ?? has.at(-1) ?? {};
    tokens =
      value === undefined
        ? own
        : Array.from({ length: count }, (_, i) => has[i] ?? own[i] ?? numbered(template, i + 1));
  }
  const { cases: _, ...rest } = scenario;
  return { ...rest, initialMarking: { ...initial, [element]: tokens } as Scenario['initialMarking'] };
}

/**
 * The scenario with another seed. Arrivals that were drawn at random are drawn anew with it, so a seed
 * stands for one run as a whole: its arrivals and the choices of its policy.
 */
export function withSeed(state: AppState, seed: number): Scenario {
  const scenario = { ...(state.scenario as Scenario), seed };
  const random = assumptionsOf(state).find((a) => a.kind === 'random' && a.value === 1);
  return random ? withAssumption({ ...state, scenario }, random, 1) : scenario;
}
