import type { Domain } from '@petri/domainview';
import { createRng, createRun, isTimed } from '@petri/engine';
import { type Marking, tokenCount } from '@petri/kernel-api';
import { analyzeRoles, type ChangeSet, isJsonNet, type Net, netHash } from '@petri/model';
import type { Scenario } from '@petri/scenario';
import { type AppState, domainOf } from './app.ts';
import { type CaseData, numberCases } from './casedata.ts';
import { type Conversion, convert, isConversion, isReplacement } from './conversion.ts';
import { type Enrichment, enrichNet, enrichScenario, isEnrichment } from './enrichment.ts';

/**
 * Something a run assumes that can be set from the domain view, without a look at the net: with how many
 * cases it begins, how many there are of a capacity or carrier, how long a step takes. The assumptions
 * are derived from the net; none is declared. A value that is set is part of the scenario.
 */
export interface Assumption {
  /**
   * Cases at the start, how many of a capacity or carrier, how long a step. And for the cases that
   * arrive during a run that counts time, said as a rate: how many per period on average (`arrivals`),
   * how many units of time a period has (`period`), for how many periods they arrive (`periods`), and
   * whether their times are drawn at random (`random`, 1 or 0). For the provider `daylight` of a place of the
   * environment, when it is on in a period: `sunrise` and `sunset`. For the metric `energy`, the power
   * of a transition in watts: `power`.
   */
  kind:
    | 'cases'
    | 'arrivals'
    | 'period'
    | 'periods'
    | 'random'
    | 'count'
    | 'delay'
    | 'sunrise'
    | 'sunset'
    | 'power';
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
  /** For `sunrise` and `sunset`: the period of the provider, to tell a clock from a length. */
  span?: number;
}

/** The options of the provider `daylight`. */
type Daylight = { period: number; from: number; until: number };

/** More cases than this do not arrive through an assumption: each of them gets a time of its own. */
export const ARRIVALS_LIMIT = 10_000;

/**
 * The times at which `count` cases arrive, the last one at `until`: at even distances, or with a seed
 * the others at times drawn from those before `until`. The same numbers give the same times (R-4).
 */
export function arrivalTimes(count: number, until: number, seed?: number): number[] {
  if (count === 0) return [];
  if (seed === undefined || until < 2)
    return Array.from({ length: count }, (_, i) => Math.ceil(((i + 1) * until) / count));
  // Another sequence than the one the firing policy draws from with the same seed.
  const rng = createRng((seed ^ 0x9e3779b9) >>> 0);
  return [...Array.from({ length: count - 1 }, () => 1 + rng.int(until - 1)), until].sort((a, b) => a - b);
}

/**
 * The period a rate of arrivals was said per, for the scenario it was said in. A scenario says each
 * arrival with its time and no rate, so the period is kept beside it.
 * shortcut: a scenario that is loaded or changed as text says its arrivals per one period again;
 * store the period once arrivals are a provider of the scenario (field `providers`).
 */
const periodOf = new WeakMap<Scenario, number>();

/**
 * What the scenario says about the cases that arrive at a place during the run: how many, until when,
 * and read as a rate, how many per period of which length for how many periods.
 */
function arrivalsAt(scenario: Scenario, place: string) {
  const mine = (scenario.arrivals ?? []).filter((a) => a.place === place);
  const size = (a: (typeof mine)[number]) => a.count ?? a.documents?.length ?? 0;
  const count = mine.reduce((sum, a) => sum + size(a), 0);
  const until = count > 0 ? Math.max(...mine.map((a) => a.atTime)) : undefined;
  const times =
    count <= ARRIVALS_LIMIT
      ? mine.flatMap((a) => Array<number>(size(a)).fill(a.atTime)).sort((a, b) => a - b)
      : undefined;
  // The period that was said, if the arrivals still end with one; otherwise all of them are one period.
  const said = periodOf.get(scenario);
  const period = said && until && until % said === 0 ? said : until;
  const periods = period && until ? until / period : 1;
  const same = (other: number[]) => times?.join() === other.join();
  // At random: the times are those the seed of the scenario gives, and not the even ones.
  // shortcut: the mode is read from the times, so a list written by hand that happens to equal the drawn
  // one counts as drawn; store the mode once arrivals are a provider of the scenario (field `providers`).
  const random =
    count > 1 &&
    until !== undefined &&
    !same(arrivalTimes(count, until)) &&
    same(arrivalTimes(count, until, scenario.seed));
  return { count, until, times, random, period, periods };
}

/** The documents a case of a JSON net is copied from: those of the start place in the net, else those that arrive. */
function templates(net: Net, scenario: Scenario, start: string): unknown[] {
  const own = (net.places.find((p) => p.id === start) as { marking?: unknown[] } | undefined)?.marking ?? [];
  return own.length > 0
    ? own
    : (scenario.arrivals ?? []).flatMap((a) => (a.place === start ? (a.documents ?? []) : []));
}

/** The enrichment that was confirmed last, alone or inside a conversion: where the values of an interview come from. */
const givenOf = (state: AppState) =>
  state.changeSets
    .filter((c) => c.status === 'confirmed')
    .flatMap((c) =>
      isEnrichment(c.content)
        ? [c.content]
        : isConversion(c.content) && c.content.enrichment
          ? [c.content.enrichment]
          : [],
    )
    .at(-1);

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
  // The cases of a JSON net are documents: more of them are copies, so there has to be one to copy.
  const entry = analyzeRoles(net).start;
  const json = isJsonNet(net);
  const start =
    entry !== undefined && json && templates(net, scenario, entry).length === 0 ? undefined : entry;
  const timed = isTimed(net, scenario);
  // The places a provider fills have no number of tokens to set: the provider puts them in and takes them out.
  const provided = new Set((scenario.providers ?? []).map((p) => p.place));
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
            // A simple net says nothing about its cases; a JSON net says them as documents.
            own: json ? net.places.find((place) => place.id === start)?.initialTokens : given?.cases?.value,
            ...from(given?.cases),
          },
        ]),
    ...(start === undefined || !timed
      ? []
      : arriving(scenario, start, named(start), given?.arrivals?.length ? given.arrivals : undefined, from)),
    ...domain.report.elements
      .filter((element) => element.initialTokens !== undefined && !provided.has(element.id))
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
    ...(scenario.providers ?? [])
      .filter((entry) => entry.name === 'daylight')
      .flatMap((entry) => {
        const element = domain.report.elements.find((e) => e.id === entry.place);
        const at = [entry.place, ...(element?.transitions ?? [])];
        return (['sunrise', 'sunset'] as const).map((kind) => {
          const day = entry as typeof entry & Daylight;
          const value = kind === 'sunrise' ? day.from : day.until;
          return {
            kind,
            element: entry.place,
            name: named(entry.place),
            at,
            value,
            own: value,
            span: day.period,
          };
        });
      }),
    ...Object.entries(scenario.metrics?.[0]?.power ?? {})
      .filter(([transition]) => domain.entries[transition] !== undefined)
      .map(([transition, watts]) => ({
        kind: 'power' as const,
        element: transition,
        name: named(transition),
        at: [transition],
        value: watts,
        own: watts,
      })),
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
 * The assumptions about the cases that arrive at the start place during the run: how many per period,
 * and where there are some, how long a period is, how many periods there are and whether the times are
 * drawn at random. What the enrichment said is where they go back to, as one period.
 */
function arriving(
  scenario: Scenario,
  start: string,
  name: string,
  said: Enrichment['arrivals'],
  from: (entry?: { source?: string; estimated?: boolean }) => object,
): Assumption[] {
  const { count, times, random, period, periods } = arrivalsAt(scenario, start);
  const about = { element: start, name, at: [start] };
  return [
    {
      kind: 'arrivals',
      ...about,
      value: count / periods,
      own: said?.reduce((sum, a) => sum + a.count, 0),
      times,
      ...from({
        // Arrivals of one answer carry the same words: said once.
        source: said && [...new Set(said.flatMap((a) => a.source ?? []))].join(' '),
        estimated: said?.some((a) => a.estimated),
      }),
    },
    ...(count === 0
      ? []
      : [
          {
            kind: 'period' as const,
            ...about,
            value: period,
            own: said && Math.max(...said.map((a) => a.atTime)),
          },
          { kind: 'periods' as const, ...about, value: periods, own: said && 1 },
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
 * then those of the net, then copies, numbered on: of a resource copies of the last one, of the cases
 * copies of those of the net in turn, so that more cases are the same mix of cases.
 */
export function withAssumption(
  state: AppState,
  assumption: Pick<Assumption, 'kind' | 'element'>,
  value?: number,
): Scenario {
  const before = state.scenario as Scenario;
  // Copies of cases would share the running number of their template (`case_id`).
  const after = numberCases(state.net as Net, changed(state, assumption, value));
  // The period arrivals were said per stays with the scenario; a new length of the period replaces it.
  const period = assumption.kind === 'period' ? value && Math.max(1, value) : periodOf.get(before);
  if (period !== undefined && (value !== undefined || !ARRIVING.includes(assumption.kind)))
    periodOf.set(after, period);
  return after;
}

/** The scenario with another unit of time, or without one. Display only: the run stays what it is (H164). */
export function withUnit(state: AppState, unit?: Scenario['unit']): Scenario {
  const { unit: _, ...rest } = state.scenario as Scenario;
  const scenario = unit ? { ...rest, unit } : rest;
  const period = periodOf.get(state.scenario as Scenario);
  if (period !== undefined) periodOf.set(scenario, period);
  return scenario;
}

/**
 * The scenario with several assumptions set, one after the other. Each step starts from the run of the
 * step before, so that a number of tokens set first is not lost when the next is written out.
 */
export function withAssumptions(
  state: AppState,
  changes: (Pick<Assumption, 'kind' | 'element'> & { value: number })[],
): Scenario {
  let now = state;
  for (const { value, ...which } of changes) {
    const scenario = withAssumption(now, which, value);
    now = { ...now, scenario, run: createRun(now.net as Net, scenario) };
  }
  return now.scenario as Scenario;
}

const ARRIVING: Assumption['kind'][] = ['arrivals', 'period', 'periods', 'random'];

function changed(
  state: AppState,
  { kind, element }: Pick<Assumption, 'kind' | 'element'>,
  value?: number,
): Scenario {
  const scenario = state.scenario as Scenario;
  const net = state.net as Net;
  // The header shows the state at time 0: the place of a provider that is off then is empty in it, and is
  // not to start empty in a scenario that writes the marking out.
  const initial = {
    ...(state.run?.header.initialMarking ?? {}),
    ...Object.fromEntries(
      (scenario.providers ?? []).map(({ place }) => {
        const own = net.places.find((p) => p.id === place) as { marking?: unknown[]; initialTokens: number };
        return [place, scenario.initialMarking?.[place] ?? own.marking ?? own.initialTokens];
      }),
    ),
  } as Marking;
  if (kind === 'sunrise' || kind === 'sunset') {
    if (value === undefined) return scenario;
    // Kept as the provider needs it: 0 <= from < until <= period.
    const providers = (scenario.providers ?? []).map((entry) => {
      if (entry.place !== element || entry.name !== 'daylight') return entry;
      const { from, until, period } = entry as typeof entry & Daylight;
      return kind === 'sunrise'
        ? { ...entry, from: Math.min(Math.max(0, value), until - 1) }
        : { ...entry, until: Math.min(Math.max(value, from + 1), period) };
    });
    return { ...scenario, providers };
  }
  if (kind === 'power') {
    if (value === undefined) return scenario;
    const metrics = (scenario.metrics ?? []).map((metric) => ({
      ...metric,
      power: { ...metric.power, [element]: Math.max(0, Math.round(value)) },
    }));
    return { ...scenario, metrics };
  }
  if (kind === 'delay') {
    const { [element]: _, ...others } = scenario.delays ?? {};
    return { ...scenario, delays: value === undefined ? others : { ...others, [element]: value } };
  }
  const place = net.places.find((p) => p.id === element);
  const own = (place as { marking?: unknown[] } | undefined)?.marking;
  if (kind === 'cases' && scenario.initialMarking === undefined && own === undefined)
    return { ...scenario, cases: value };
  if (ARRIVING.includes(kind)) {
    const now = arrivalsAt(scenario, element);
    // Without a value back to what the enrichment said, time by time. Other arrivals stay as they are.
    let mine: NonNullable<Scenario['arrivals']> = (givenOf(state)?.arrivals ?? []).map(
      ({ atTime, count }) => ({ atTime, place: element, count }),
    );
    if (value !== undefined) {
      const periods = Math.max(1, kind === 'periods' ? value : now.periods);
      const rate = kind === 'arrivals' ? value : now.count / now.periods;
      const count = Math.min(Math.round(rate * periods), ARRIVALS_LIMIT);
      // Without a time yet, one case per unit of time.
      const period = Math.max(1, kind === 'period' ? value : (now.period ?? periodOf.get(scenario) ?? count));
      const random = kind === 'random' ? value > 0 : now.random;
      const times = arrivalTimes(count, period * periods, random ? scenario.seed : undefined);
      // The cases of a JSON net arrive as documents: those that arrive already, then copies of those of
      // the net in turn, numbered on after the cases at the start.
      const has = (scenario.arrivals ?? []).flatMap((a) => (a.place === element ? (a.documents ?? []) : []));
      const pool = isJsonNet(net) ? templates(net, scenario, element) : [];
      const first = tokenCount(initial[element]) + 1;
      const at = new Map<number, number[]>();
      for (const [i, time] of times.entries()) at.set(time, [...(at.get(time) ?? []), i]);
      mine = [...at].map(([atTime, cases]) =>
        pool.length > 0
          ? {
              atTime,
              place: element,
              documents: cases.map((i) => has[i] ?? numbered(pool[i % pool.length], first + i)),
            }
          : { atTime, place: element, count: cases.length },
      );
    }
    const { arrivals = [], ...rest } = scenario;
    const all = [...arrivals.filter((a) => a.place !== element), ...mine];
    return all.length > 0 ? { ...rest, arrivals: all } : rest;
  }

  const count = value ?? place?.initialTokens ?? 0;
  let tokens: number | unknown[] = count;
  if (own !== undefined) {
    const has = (initial[element] as unknown[] | undefined) ?? [];
    const pool = own.length > 0 ? own : has;
    const like = (i: number) => (kind === 'cases' ? pool[i % pool.length] : pool.at(-1)) ?? {};
    tokens =
      value === undefined
        ? own
        : Array.from({ length: count }, (_, i) => has[i] ?? own[i] ?? numbered(like(i), i + 1));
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
  const period = periodOf.get(state.scenario as Scenario);
  if (period !== undefined) periodOf.set(scenario, period);
  const random = assumptionsOf(state).find((a) => a.kind === 'random' && a.value === 1);
  return random ? withAssumption({ ...state, scenario }, random, 1) : scenario;
}

/** The id of an assumption as scenarios and the copilot name it: `<kind>:<element>`. */
export const assumptionId = ({ kind, element }: Pick<Assumption, 'kind' | 'element'>) => `${kind}:${element}`;

/**
 * The assumptions the net will have once an enrichment is confirmed, with the values it will give them:
 * what the column shows after "Bestätigen", before the change is made. Pure; throws like the enrichment
 * does if it cannot be applied. The base is what is meant if a variant is shown.
 */
export function assumptionsAfter(
  state: AppState,
  enrichment: Enrichment | Conversion | CaseData,
): Assumption[] {
  const { net, scenario } = state;
  if (!net || !scenario) return [];
  const base = state.variant?.base ?? scenario;
  const { net: next, scenario: after } = isReplacement(enrichment)
    ? convert(net, base, enrichment)
    : { net: enrichNet(net, enrichment), scenario: enrichScenario(net, base, enrichment) };
  // As `change.confirm` does: a mapping made for the net before its enrichment follows the net.
  const made = (state.mapping as { net?: { hash?: string } } | undefined)?.net?.hash;
  const mapping =
    made === netHash(net)
      ? { ...(state.mapping as object), net: { id: next.id, hash: netHash(next) } }
      : state.mapping;
  const confirmed: ChangeSet = {
    id: 'proposal',
    target: 'net',
    content: enrichment,
    origin: 'user',
    status: 'confirmed',
    note: '',
  };
  return assumptionsOf({
    ...state,
    net: next,
    scenario: after,
    mapping,
    run: createRun(next, after),
    replay: undefined,
    variant: undefined,
    changeSets: [...state.changeSets, confirmed],
  });
}

/** A scenario of the file, applied: the base as it is, or a variant with its values set, and the assumptions it has. */
export interface Applied {
  /** The name of the variant; none for the base. */
  name?: string;
  scenario: Scenario;
  assumptions: Assumption[];
}

/** The state with `scenario` as the one that runs. */
const under = (state: AppState, scenario: Scenario): AppState => ({
  ...state,
  scenario,
  run: createRun(state.net as Net, scenario),
  replay: undefined,
});

/**
 * The scenario of the variant `name` of the base: the base with the values of its changes set, through the
 * same code as the assumptions are set in the column (`withAssumptions`). The variants stay in the scenario.
 * Throws, naming it, if a change names an assumption the net does not have, or if there is no such variant.
 */
export function withVariant(state: AppState, base: Scenario, name: string): Scenario {
  const variant = base.variants?.find((v) => v.name === name);
  if (!variant) throw new Error(`the scenario has no variant called '${name}'`);
  const known = assumptionsOf(under(state, base));
  // shortcut: one kind of change today (an assumption). A change to the net would be applied to the net
  // here, before the assumptions are set; see `Change` in the package scenario.
  const changes = variant.changes.map(({ assumption, value }) => {
    const found = known.find((a) => assumptionId(a) === assumption);
    if (!found)
      throw new Error(
        `variant '${name}': the net has no assumption '${assumption}' (the assumptions are: ${known.map(assumptionId).join(', ')})`,
      );
    return { kind: found.kind, element: found.element, value };
  });
  return withAssumptions(under(state, base), changes);
}

/** The base of the state and each of its variants, applied. None for a loaded event stream. */
export function scenariosOf(state: AppState): Applied[] {
  const base = state.variant?.base ?? state.scenario;
  if (!state.net || !base || state.replay) return [];
  const domain = domainOf(state).domain;
  const withAssumptionsOf = (name: string | undefined, scenario: Scenario): Applied => ({
    ...(name === undefined ? {} : { name }),
    scenario,
    assumptions: assumptionsOf(under(state, scenario), domain),
  });
  return [
    withAssumptionsOf(undefined, base),
    ...(base.variants ?? []).map((v) => withAssumptionsOf(v.name, withVariant(state, base, v.name))),
  ];
}

/**
 * What the copilot is told of the state, as plain data (EC-7): the assumptions with the id
 * `<kind>:<element>` and their names in the domain view, the labels of the net, and the words of the interview.
 */
export function copilotContext(state: AppState) {
  const net = state.net as Net;
  const words = Object.values(state.interview?.answers ?? {})
    .flatMap((answer) => [answer.text, answer.note])
    .filter((text): text is string => !!text)
    .join('\n');
  return {
    assumptions: assumptionsOf(state).map((a) => ({
      id: `${a.kind}:${a.element}`,
      name: a.name,
      value: a.value,
    })),
    net: { id: net.id, labels: [...net.places, ...net.transitions].map((node) => node.label || node.id) },
    interview: words || undefined,
  };
}
