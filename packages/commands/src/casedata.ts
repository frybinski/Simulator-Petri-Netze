import { checkJsonNet, isVariableName, loadsFromOutside } from '@petri/json-data';
import { analyzeRoles, assertValid, isJsonNet, type Net } from '@petri/model';
import type { Scenario } from '@petri/scenario';
import Type, { type Static } from 'typebox';

const closed = { additionalProperties: false };
const Name = Type.String({ minLength: 1 });
/** Where an entry comes from: the words it rests on, and whether its value is an estimate (as for an enrichment). */
const origin = { source: Type.Optional(Name), estimated: Type.Optional(Type.Boolean()) };

/**
 * The data every case of a JSON net carries and the rules that use it (version 1). A language model
 * proposes this small list; the tool builds the net from it (`applyCaseData`), so that the model never
 * writes a net. Expressions are Jsonnet, the case is `case` and its fields are `case.<name>`.
 */
export const CaseData = Type.Object(
  {
    format: Type.Literal('case-data'),
    version: Type.Literal(1),
    /** A field of every case. The cases get the values in turn: the first the first value, and so on. */
    fields: Type.Array(
      Type.Object(
        {
          name: Name,
          type: Type.Union([
            Type.Literal('integer'),
            Type.Literal('number'),
            Type.Literal('string'),
            Type.Literal('boolean'),
          ]),
          values: Type.Array(Type.Unknown(), { minItems: 1 }),
          ...origin,
        },
        closed,
      ),
    ),
    /** The condition under which a case takes this step: a branch has one per step after it. */
    guards: Type.Array(Type.Object({ transition: Name, expression: Name, ...origin }, closed)),
    /** A step sets a field of the case to the value of the expression. */
    updates: Type.Array(Type.Object({ transition: Name, field: Name, expression: Name, ...origin }, closed)),
    /** How long a step takes, as an expression over the case. It replaces a fixed duration. */
    delays: Type.Array(Type.Object({ transition: Name, expression: Name, ...origin }, closed)),
  },
  closed,
);
export type CaseData = Static<typeof CaseData>;

/** Whether the content of a change set is case data. Its form is checked when it is applied. */
export const isCaseData = (content: unknown): content is CaseData =>
  (content as { format?: unknown } | null)?.format === 'case-data';

const matches: Record<CaseData['fields'][number]['type'], (value: unknown) => boolean> = {
  integer: Number.isInteger,
  number: (value) => typeof value === 'number' && Number.isFinite(value),
  string: (value) => typeof value === 'string',
  boolean: (value) => typeof value === 'boolean',
};

/** Whether a value reads as the type of a field. */
export const isOfType = (type: CaseData['fields'][number]['type'], value: unknown) => matches[type](value);

/**
 * A JSON net given the data of its cases and the rules that use it, with the scenario that goes with it.
 * Deterministic: the same inputs give the same net.
 *
 * - Every place of the case flow (not a capacity or carrier, the end place included) gets one schema for
 *   a case with all fields. Every document at such a place, in the net, in the initial marking of the
 *   scenario and in its arrivals, gets the fields it lacks: the i-th document of the scenario (initial
 *   marking first, then the arrivals in the order listed) gets `values[i % values.length]` of every
 *   field; the markings of the net are counted on their own, from 0.
 * - At a transition the first input arc from a case place binds `case`, further ones `case2`, `case3`.
 *   Output arcs to case places insert `case`, or `next` where the transition has updates: `next` is
 *   `case + { field: (expression), ... }`. Arcs to and from resources stay as they are.
 * - A guard is the guard of the transition. A delay is the delay of the transition and replaces a fixed
 *   delay of the net and of the scenario.
 *
 * shortcut: at a join the first case document goes on and the others are consumed; cases are not matched
 * by an id. Upgrade when a net needs the documents of one case to meet.
 *
 * Throws `Error('case-data: …')` with the reason, and builds nothing, if the data cannot be applied.
 */
export function applyCaseData(
  net: Net,
  scenario: Scenario,
  content: unknown,
): { net: Net; scenario: Scenario } {
  assertValid(CaseData, content, 'case-data');
  const fail = (reason: string): never => {
    throw new Error(`case-data: ${reason}`);
  };
  if (!isJsonNet(net)) fail('the net is no JSON net');
  const { fields, guards, updates, delays } = content;
  const ids = new Set(net.transitions.map((t) => t.id));
  const names = new Set<string>();
  for (const { name, type, values } of fields) {
    if (!isVariableName(name)) fail(`'${name}' is no name for a field`);
    if (names.has(name)) fail(`the field '${name}' is there twice`);
    names.add(name);
    const bad = values.find((value) => !isOfType(type, value));
    if (bad !== undefined) fail(`${JSON.stringify(bad)} is no ${type} (field '${name}')`);
  }
  const once = (list: { transition: string }[], what: string) => {
    const seen = new Set<string>();
    for (const { transition } of list) {
      if (!ids.has(transition)) fail(`unknown transition '${transition}' in ${what}`);
      if (seen.has(transition)) fail(`two ${what} for '${transition}'`);
      seen.add(transition);
    }
  };
  once(guards, 'guards');
  once(delays, 'delays');
  for (const { transition } of updates)
    if (!ids.has(transition)) fail(`unknown transition '${transition}' in updates`);
  const set = new Set<string>();
  for (const { transition, field } of updates) {
    if (!names.has(field)) fail(`'${transition}' updates the unknown field '${field}'`);
    if (set.has(`${transition}/${field}`)) fail(`'${transition}' updates '${field}' twice`);
    set.add(`${transition}/${field}`);
  }
  for (const { expression } of [...guards, ...updates, ...delays])
    if (loadsFromOutside(expression)) fail(`the expression '${expression}' loads something from outside`);

  const { kinds } = analyzeRoles(net);
  const isCase = (id: string) => kinds[id] !== 'capacity' && kinds[id] !== 'carrier';
  const casePlaces = new Set(net.places.filter((p) => isCase(p.id)).map((p) => p.id));
  const schema = {
    type: 'array',
    items: {
      type: 'object',
      required: fields.map((f) => f.name),
      properties: Object.fromEntries(fields.map((f) => [f.name, { type: f.type }])),
    },
  };
  /** The document with the fields it lacks, from the values of the i-th case. */
  const given = (document: unknown, i: number) => ({
    ...Object.fromEntries(fields.map((f) => [f.name, f.values[i % f.values.length]])),
    ...(document as object),
  });
  const listed = (documents: unknown[], from: number) => documents.map((d, i) => given(d, from + i));

  let counted = 0;
  const initialMarking = scenario.initialMarking && {
    ...scenario.initialMarking,
    ...Object.fromEntries(
      net.places.flatMap((p) => {
        const own = scenario.initialMarking?.[p.id];
        if (!casePlaces.has(p.id) || !Array.isArray(own)) return [];
        const made = listed(own, counted);
        counted += own.length;
        return [[p.id, made]];
      }),
    ),
  };
  const arrivals = scenario.arrivals?.map((arrival) => {
    if (!casePlaces.has(arrival.place)) return arrival;
    const { count, documents, ...rest } = arrival;
    const own = documents ?? Array.from({ length: count ?? 0 }, () => ({}));
    const made = listed(own, counted);
    counted += own.length;
    return { ...rest, documents: made };
  });

  const guardOf = new Map(guards.map((g) => [g.transition, g.expression]));
  const delayOf = new Map(delays.map((d) => [d.transition, d.expression]));
  let marked = 0;
  const places = net.places.map((place) => {
    if (!casePlaces.has(place.id)) return place;
    const own = (place.marking ?? []) as unknown[];
    const made = { ...place, schema, marking: listed(own, marked) };
    marked += own.length;
    return made;
  });
  const arcs = net.arcs.map((arc) => ({ ...arc }));
  const transitions = net.transitions.map((transition) => {
    const { id } = transition;
    const into = arcs.filter((a) => a.target === id && casePlaces.has(a.source));
    const out = arcs.filter((a) => a.source === id && casePlaces.has(a.target));
    if (out.length > 0 && into.length === 0)
      fail(`'${id}' puts a case into a place without taking one: creating cases is not supported`);
    // Expressions the net has already read their documents under other names; renaming the arcs would break them.
    const named = [...into, ...out].find((a) => a.filter?.value && !/^(case\d*|next)$/.test(a.filter.value));
    if (named)
      fail(`'${id}' names its documents already ('${named.filter?.value}'): the net has rules of its own`);
    const changes = updates.filter((u) => u.transition === id);
    if (changes.length > 0 && out.length === 0)
      fail(`'${id}' updates a field but has no output to a case place`);
    into.forEach((arc, i) => {
      arc.filter = {
        ...arc.filter,
        path: arc.filter?.path ?? '$.*',
        value: i === 0 ? 'case' : `case${i + 1}`,
      };
    });
    for (const arc of out)
      arc.filter = {
        ...arc.filter,
        path: arc.filter?.path ?? '$',
        value: changes.length > 0 ? 'next' : 'case',
      };
    const { delay: _, ...rest } = transition;
    const inscription = {
      ...transition.inscription,
      ...(changes.length > 0
        ? {
            outputs: {
              ...transition.inscription?.outputs,
              next: `case + { ${changes.map((u) => `${u.field}: (${u.expression})`).join(', ')} }`,
            },
          }
        : {}),
      ...(guardOf.has(id) ? { guard: guardOf.get(id) } : {}),
      ...(delayOf.has(id) ? { delay: delayOf.get(id) } : {}),
    };
    // The fixed delay goes: the expression decides (the kernel reads the inscription first, and the delays
    // of the scenario replace it, so those go too).
    return delayOf.has(id) ? { ...rest, inscription } : { ...transition, inscription };
  });

  const result = { ...net, places, arcs, transitions };
  const fault = checkJsonNet(result).find((f) => f.severity === 'error');
  if (fault) fail(fault.message.en);
  const { delays: fixed, ...others } = scenario;
  const remaining = Object.fromEntries(Object.entries(fixed ?? {}).filter(([id]) => !delayOf.has(id)));
  return {
    net: result,
    scenario: {
      ...others,
      ...(initialMarking ? { initialMarking } : {}),
      ...(arrivals ? { arrivals } : {}),
      ...(fixed && Object.keys(remaining).length > 0 ? { delays: remaining } : {}),
    } as Scenario,
  };
}

/** An entry of a proposal as the copilot keeps it: with the words it rests on and whether its value is an estimate. */
type Said<T> = T & { quote: string; from?: string; estimated: boolean };

/**
 * The case data of what the copilot kept: the quote of an entry becomes its `source`, `estimated` stays only
 * where it is true. Plain data in, so that the interface needs no knowledge of the format.
 */
export function caseDataFrom(kept: {
  fields: Said<CaseData['fields'][number]>[];
  guards: Said<CaseData['guards'][number]>[];
  updates: Said<CaseData['updates'][number]>[];
  delays: Said<CaseData['delays'][number]>[];
}): CaseData {
  const entries = <T extends Said<object>>(list: T[]) =>
    list.map(({ quote, from: _, estimated, ...entry }) => ({
      ...entry,
      source: quote,
      ...(estimated ? { estimated: true } : {}),
    }));
  return {
    format: 'case-data',
    version: 1,
    fields: entries(kept.fields),
    guards: entries(kept.guards),
    updates: entries(kept.updates),
    delays: entries(kept.delays),
  } as CaseData;
}
