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

/** The running number of a case, a field of the tool: by it the parts of one case meet again at a join. */
export const CASE_ID = 'case_id';

/** The names the tool gives the documents at the arcs of a transition. */
const TOOL_NAME = /^(case\d*|next|part\d+)$/;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The places a case moves through: all but capacities and carriers. */
const casePlacesOf = (net: Net): Set<string> => {
  const { kinds } = analyzeRoles(net);
  return new Set(
    net.places.filter((p) => kinds[p.id] !== 'capacity' && kinds[p.id] !== 'carrier').map((p) => p.id),
  );
};

/**
 * The capacities a rule can read by name: taken and given back by the same steps, with an id that can stand
 * as a variable and is none of the names of the tool.
 */
export const capacitiesOf = (net: Net): Set<string> => {
  const { kinds } = analyzeRoles(net);
  return new Set(
    net.places
      .filter((p) => kinds[p.id] === 'capacity' && isVariableName(p.id) && !TOOL_NAME.test(p.id))
      .map((p) => p.id),
  );
};

/**
 * The scenario with the cases numbered anew: 1, 2, ... over the initial marking (else the marking of the
 * net counts) and then the arrivals in the order listed. Only documents that carry the number get one, and
 * a scenario without such a document is returned as it is. Copies of cases made by an assumption would
 * share a number otherwise.
 */
export function numberCases(net: Net, scenario: Scenario): Scenario {
  if (!isJsonNet(net)) return scenario;
  const cases = casePlacesOf(net);
  const numbered = (document: unknown) => isObject(document) && Object.hasOwn(document, CASE_ID);
  const starting = net.places.flatMap(({ id }) =>
    cases.has(id) && scenario.initialMarking?.[id] !== undefined
      ? [[id, scenario.initialMarking[id]] as const]
      : [],
  );
  const arriving = (scenario.arrivals ?? []).filter((a) => cases.has(a.place));
  const all = [...starting.map(([, d]) => d), ...arriving.map((a) => a.documents)];
  if (!all.some((documents) => Array.isArray(documents) && documents.some(numbered))) return scenario;
  let count = scenario.initialMarking
    ? 0
    : net.places.reduce((sum, p) => sum + (cases.has(p.id) ? ((p.marking as unknown[])?.length ?? 0) : 0), 0);
  const renumber = (documents: unknown) =>
    Array.isArray(documents)
      ? documents.map((d) => {
          count += 1;
          return numbered(d) ? { ...(d as object), [CASE_ID]: count } : d;
        })
      : documents;
  const initialMarking = scenario.initialMarking && {
    ...scenario.initialMarking,
    ...Object.fromEntries(starting.map(([id, documents]) => [id, renumber(documents)])),
  };
  const arrivals = scenario.arrivals?.map((a) =>
    cases.has(a.place) && a.documents ? { ...a, documents: renumber(a.documents) as typeof a.documents } : a,
  );
  return {
    ...scenario,
    ...(initialMarking ? { initialMarking } : {}),
    ...(arrivals ? { arrivals } : {}),
  } as Scenario;
}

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
 *   field; the markings of the net are counted on their own, from 0. Every case also gets its running
 *   number `case_id` (`numberCases`).
 * - At a transition the input arc from a case place binds `case`. Output arcs to case places insert
 *   `case`, or `next` where the transition has updates: `next` is `case + { field: (expression), ... }`.
 * - A join (several input arcs from case places) binds `part1`, `part2`, ... and fires only for parts
 *   with the same `case_id`. Its preface makes `case` of them: `part1`, and each field from the branch
 *   whose steps update it (a step that reaches every input of the join lies before the split and counts
 *   for none). If several branches update a field, the first of them in the order of the arcs wins.
 * - A capacity (taken and given back by the same steps) gets a name per document, "<label> <n>", and its
 *   arcs carry the document under the id of the place, so that a rule can read `<id>.name` (FC-41).
 * - A guard is the guard of the transition. A delay is the delay of the transition and replaces a fixed
 *   delay of the net and of the scenario.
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
    if (name === CASE_ID) fail(`'${CASE_ID}' is the running number of a case, which the tool gives`);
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

  const casePlaces = casePlacesOf(net);
  const capacities = capacitiesOf(net);
  const schema = {
    type: 'array',
    items: {
      type: 'object',
      required: [CASE_ID, ...fields.map((f) => f.name)],
      properties: {
        [CASE_ID]: { type: 'integer' },
        ...Object.fromEntries(fields.map((f) => [f.name, { type: f.type }])),
      },
    },
  };
  /** The document with its number and the fields it lacks, from the values of the i-th case. */
  const given = (document: unknown, i: number) =>
    Object.assign(
      { [CASE_ID]: i + 1 },
      Object.fromEntries(fields.map((f) => [f.name, f.values[i % f.values.length]])),
      document,
      { [CASE_ID]: i + 1 },
    );
  const listed = (documents: unknown[], from: number) => documents.map((d, i) => given(d, from + i));
  /** The documents of a capacity with a name each, counted on like the copies an assumption makes. */
  const called = (place: string, documents: unknown[]) => {
    const label = net.places.find((p) => p.id === place)?.label || place;
    return documents.map((d, i) =>
      isObject(d) && !Object.hasOwn(d, 'name') ? { name: `${label} ${i + 1}`, ...d } : d,
    );
  };

  let counted = 0;
  const initialMarking = scenario.initialMarking && {
    ...scenario.initialMarking,
    ...Object.fromEntries(
      net.places.flatMap((p) => {
        const own = scenario.initialMarking?.[p.id];
        if (!Array.isArray(own)) return [];
        if (capacities.has(p.id)) return [[p.id, called(p.id, own)]];
        if (!casePlaces.has(p.id)) return [];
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
    const own = (place.marking ?? []) as unknown[];
    if (capacities.has(place.id)) return { ...place, marking: called(place.id, own) };
    if (!casePlaces.has(place.id)) return place;
    const made = { ...place, schema, marking: listed(own, marked) };
    marked += own.length;
    return made;
  });
  const arcs = net.arcs.map((arc) => {
    const capacity = capacities.has(arc.source) ? arc.source : capacities.has(arc.target) ? arc.target : '';
    // The document taken is the document given back. An arc that names its document already stays.
    return capacity && arc.filter && !arc.filter.value
      ? { ...arc, filter: { ...arc.filter, value: capacity } }
      : { ...arc };
  });
  /** The transitions from which a place is reached along the places of the case, without passing `join`. */
  const before = (place: string, join: string) => {
    const steps = new Set<string>();
    const seen = new Set([place]);
    const open = [place];
    for (let at = open.pop(); at !== undefined; at = open.pop())
      for (const { source: step, target } of net.arcs) {
        if (target !== at || step === join || steps.has(step)) continue;
        steps.add(step);
        for (const { source, target: to } of net.arcs)
          if (to === step && casePlaces.has(source) && !seen.has(source)) {
            seen.add(source);
            open.push(source);
          }
      }
    return steps;
  };
  const transitions = net.transitions.map((transition) => {
    const { id } = transition;
    const into = arcs.filter((a) => a.target === id && casePlaces.has(a.source));
    const out = arcs.filter((a) => a.source === id && casePlaces.has(a.target));
    if (out.length > 0 && into.length === 0)
      fail(`'${id}' puts a case into a place without taking one: creating cases is not supported`);
    // Expressions the net has already read their documents under other names; renaming the arcs would break them.
    const named = [...into, ...out].find((a) => a.filter?.value && !TOOL_NAME.test(a.filter.value));
    if (named)
      fail(`'${id}' names its documents already ('${named.filter?.value}'): the net has rules of its own`);
    const changes = updates.filter((u) => u.transition === id);
    if (changes.length > 0 && out.length === 0)
      fail(`'${id}' updates a field but has no output to a case place`);
    const join = into.length > 1;
    into.forEach((arc, i) => {
      arc.filter = { ...arc.filter, path: arc.filter?.path ?? '$.*', value: join ? `part${i + 1}` : 'case' };
    });
    const earlier = transition.inscription?.outputs?.next;
    const next = changes.length > 0 || join || earlier !== undefined;
    for (const arc of out)
      arc.filter = { ...arc.filter, path: arc.filter?.path ?? '$', value: next ? 'next' : 'case' };
    // At a join `case` is made of the parts: each field from the branch that changes it, else from the first.
    const reach = join ? into.map((arc) => before(arc.source, id)) : [];
    const own = (i: number, step: string) => reach[i].has(step) && !reach.every((steps) => steps.has(step));
    // shortcut: only the updates of this data count; rules an earlier proposal put into the net are not
    // seen here. Upgrade when data is proposed for one net in several rounds.
    const taken = join
      ? fields.flatMap(({ name }) => {
          const from = reach.findIndex((_, i) =>
            updates.some((u) => u.field === name && own(i, u.transition)),
          );
          return from > 0 ? [`${name}: part${from + 1}.${name}`] : [];
        })
      : [];
    const same = into.slice(1).map((_, i) => `part1.${CASE_ID} == part${i + 2}.${CASE_ID}`);
    const said = guardOf.get(id);
    const { delay: _, ...rest } = transition;
    const inscription = {
      ...transition.inscription,
      ...(join
        ? { preface: `local case = part1${taken.length > 0 ? ` + { ${taken.join(', ')} }` : ''};` }
        : {}),
      ...(next
        ? {
            outputs: {
              ...transition.inscription?.outputs,
              next:
                changes.length > 0
                  ? `case + { ${changes.map((u) => `${u.field}: (${u.expression})`).join(', ')} }`
                  : (earlier ?? 'case'),
            },
          }
        : {}),
      ...(join
        ? { guard: [...same, ...(said === undefined ? [] : [`(${said})`])].join(' && ') }
        : said === undefined
          ? {}
          : { guard: said }),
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
    scenario: numberCases(result, {
      ...others,
      ...(initialMarking ? { initialMarking } : {}),
      ...(arrivals ? { arrivals } : {}),
      ...(fixed && Object.keys(remaining).length > 0 ? { delays: remaining } : {}),
    } as Scenario),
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
