import type { Domain } from '@petri/domainview';
import { isTimed } from '@petri/engine';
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
  kind: 'cases' | 'count' | 'delay';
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
}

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
  const given = state.changeSets.filter((c) => c.status === 'confirmed' && isEnrichment(c.content)).at(-1)
    ?.content as Enrichment | undefined;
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
