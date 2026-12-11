import { formats } from '@petri/formats';
import { analyzeRoles, assertValid, checkWellFormed, isJsonNet, type Net } from '@petri/model';
import { Change, type Scenario } from '@petri/scenario';
import Type, { type Static } from 'typebox';

const closed = { additionalProperties: false };
const Name = Type.String({ minLength: 1 });
/** Where a value comes from: the words of the interview, and whether its number is an estimate. */
const origin = { source: Type.Optional(Name), estimated: Type.Optional(Type.Boolean()) };

/**
 * What an interview adds to a simple net so that its runs say something (version 1): the resources with
 * their number, how long the steps take, and the load. A simple net has none of this. The file is
 * proposed as a change to the net and confirmed as a whole: resources become places with tokens,
 * durations the delays of the net, the load the cases and arrivals of the scenario. An influence from
 * outside is a provider and the place it fills, which its steps read; the power of steps is a metric.
 * A JSON net is not the input the method expects, but takes resources, durations and metrics as well.
 */
export const Enrichment = Type.Object(
  {
    format: Type.Literal('enrichment'),
    version: Type.Literal(1),
    /** File name of the net it was made for. */
    net: Name,
    resources: Type.Optional(
      Type.Array(
        Type.Object(
          {
            /** Id of the place that holds one token per resource; it must be new in the net. */
            id: Name,
            name: Name,
            count: Type.Integer({ minimum: 1 }),
            /** The transitions that need one of it to fire. */
            takenAt: Type.Array(Name, { minItems: 1 }),
            /** The transitions that free it again; without the field those that take it. */
            returnedAt: Type.Optional(Type.Array(Name, { minItems: 1 })),
            ...origin,
          },
          closed,
        ),
      ),
    ),
    /** How long a transition takes, in units of time. */
    durations: Type.Optional(
      Type.Array(Type.Object({ transition: Name, value: Type.Integer({ minimum: 0 }), ...origin }, closed)),
    ),
    /** What a unit of time is called; display only, goes to the scenario (H164). */
    unit: Type.Optional(
      Type.Object(
        {
          value: Type.Union([Type.Literal('minutes'), Type.Literal('hours'), Type.Literal('days')]),
          ...origin,
        },
        closed,
      ),
    ),
    /** The cases at the start, and those that arrive later, all at the start place. */
    cases: Type.Optional(Type.Object({ value: Type.Integer({ minimum: 0 }), ...origin }, closed)),
    arrivals: Type.Optional(
      Type.Array(
        Type.Object(
          { atTime: Type.Integer({ minimum: 0 }), count: Type.Integer({ minimum: 1 }), ...origin },
          closed,
        ),
      ),
    ),
    /** Environment places a provider fills, which the transitions named in `takenAt` read (a self-loop). */
    providers: Type.Optional(
      Type.Array(
        Type.Object(
          {
            name: Type.Literal('daylight'),
            /** Id of the new place; it holds one token while the provider is on. */
            id: Name,
            label: Name,
            period: Type.Integer({ minimum: 1 }),
            from: Type.Integer({ minimum: 0 }),
            until: Type.Integer({ minimum: 1 }),
            takenAt: Type.Array(Name, { minItems: 1 }),
            /** The work of those transitions rests while the provider is off (scenario: `rests`). */
            rests: Type.Optional(Type.Boolean()),
            ...origin,
          },
          closed,
        ),
      ),
    ),
    /**
     * Scenarios with a name that differ from the scenario in some assumptions (M-3), as the scenario says
     * them (`variants`), each with where it comes from. The ids of the assumptions are those the net has
     * once the enrichment is confirmed. They go to the scenario by name: a variant of the same name is
     * replaced, the others stay.
     */
    variants: Type.Optional(
      Type.Array(
        Type.Object(
          {
            name: Name,
            note: Type.Optional(Type.String()),
            changes: Type.Array(Change),
            source: origin.source,
          },
          closed,
        ),
      ),
    ),
    /** The metric `energy`: the power in watts of a transition while it fires, and the cheap supply. */
    metrics: Type.Optional(
      Type.Array(
        Type.Object(
          {
            name: Type.Literal('energy'),
            power: Type.Record(Name, Type.Integer({ minimum: 0 })),
            supply: Type.Optional(Name),
            ...origin,
          },
          closed,
        ),
      ),
    ),
  },
  closed,
);
export type Enrichment = Static<typeof Enrichment>;

/** Whether the content of a change set is an enrichment. Its form is checked when it is applied. */
export const isEnrichment = (content: unknown): content is Enrichment =>
  (content as { format?: unknown } | null)?.format === 'enrichment';

type Resource = NonNullable<Enrichment['resources']>[number];
/** The tokens of a resource: their number in a simple net, a document with a name each in a JSON net. */
const tokensOf = (json: boolean, { name, count }: Resource) =>
  json ? Array.from({ length: count }, (_, i) => ({ name: `${name} ${i + 1}` })) : count;
const NAMED = {
  type: 'array',
  items: { type: 'object', required: ['name'], properties: { name: { type: 'string' } } },
};

/**
 * The JSON net with resources and durations, built on its file and read like one, so it is checked like
 * one. A transition takes the document of a resource under the id of its place and puts it back.
 */
function enrichJsonNet(net: Net, resources: Resource[], delays: Map<string, number>): Net {
  const held = resources.find((r) => r.returnedAt);
  if (held)
    throw new Error(
      `enrichment: '${held.id}' has 'returnedAt'; in a JSON net a resource is freed where it is taken, its document would have to travel with the case`,
    );
  const format = formats.get('json-net');
  const file = JSON.parse(format.write(net)) as Record<string, Record<string, unknown>[]>;
  for (const r of resources) {
    // The id is the variable of the new arcs: a name the transition uses already would bind to it.
    const used = r.takenAt.find((t) =>
      JSON.stringify([
        file.transitions.find((x) => x.id === t),
        file.arcs.filter((a) => a.source === t || a.target === t),
      ])
        .split(/[^A-Za-z0-9_]+/)
        .includes(r.id),
    );
    if (used)
      throw new Error(
        `enrichment: '${r.id}' is a name that '${used}' uses already; give the resource another id`,
      );
    file.places.push({ id: r.id, label: r.name, schema: NAMED, marking: tokensOf(true, r) });
    for (const t of r.takenAt)
      file.arcs.push(
        { source: r.id, target: t, filter: '$.*', value: r.id },
        { source: t, target: r.id, filter: '$', value: r.id },
      );
  }
  for (const t of file.transitions) if (delays.has(t.id as string)) t.delay = delays.get(t.id as string);
  try {
    return format.read(JSON.stringify(file), net.id);
  } catch (error) {
    throw new Error(`enrichment: ${(error as Error).message}`);
  }
}

/**
 * The net with the resources and durations of an enrichment. Throws with the reason, and without any
 * effect, if the file is not valid, names what the net does not have, or adds a place that is no resource.
 */
export function enrichNet(net: Net, content: unknown): Net {
  assertValid(Enrichment, content, 'enrichment');
  const { resources = [], durations = [], providers = [], metrics = [] } = content;
  if (providers.length && isJsonNet(net))
    throw new Error(
      "enrichment: 'providers' are for a simple net; a JSON net says the influence in its own places and its scenario",
    );
  const ids = new Set([...net.places, ...net.transitions].map((node) => node.id));
  const known = (transition: string) => {
    if (!net.transitions.some((t) => t.id === transition))
      throw new Error(`enrichment: unknown transition '${transition}'`);
    return transition;
  };
  for (const { id } of [...resources, ...providers]) {
    if (ids.has(id)) throw new Error(`enrichment: '${id}' exists already`);
    ids.add(id);
  }
  const delays = new Map(durations.map(({ transition, value }) => [known(transition), value]));
  for (const r of resources) r.takenAt.concat(r.returnedAt ?? []).forEach(known);
  for (const p of providers) {
    p.takenAt.forEach(known);
    if (!(p.from < p.until && p.until <= p.period))
      throw new Error(`enrichment: '${p.id}' needs 0 <= from < until <= period`);
  }
  for (const m of metrics) {
    Object.keys(m.power).forEach(known);
    if (m.supply !== undefined && !ids.has(m.supply))
      throw new Error(`enrichment: unknown supply place '${m.supply}'`);
  }
  const enriched: Net = isJsonNet(net)
    ? enrichJsonNet(net, resources, delays)
    : {
        ...net,
        places: [
          ...net.places,
          ...resources.map((r) => ({ id: r.id, label: r.name, initialTokens: r.count })),
          // One token: the provider sets the real marking during the run (the place is read, never emptied).
          ...providers.map((p) => ({ id: p.id, label: p.label, initialTokens: 1 })),
        ],
        transitions: net.transitions.map((t) => (delays.has(t.id) ? { ...t, delay: delays.get(t.id) } : t)),
        arcs: [
          ...net.arcs,
          ...resources.flatMap((r) => [
            ...r.takenAt.map((t) => ({ source: r.id, target: known(t), weight: 1 })),
            ...(r.returnedAt ?? r.takenAt).map((t) => ({ source: known(t), target: r.id, weight: 1 })),
          ]),
          // A step that reads the place of an influence: a self-loop, so that the place lies on the structure.
          ...providers.flatMap((p) =>
            p.takenAt.flatMap((t) => [
              { source: p.id, target: t, weight: 1 },
              { source: t, target: p.id, weight: 1 },
            ]),
          ),
        ],
      };
  const error = checkWellFormed(enriched).find((finding) => finding.severity === 'error');
  if (error) throw new Error(`enrichment: ${error.message.en}`);
  // A place that the structure does not take for a resource would lie in the way of the cases.
  const { kinds } = analyzeRoles(enriched);
  const stray = [...resources, ...providers].find(
    (r) => kinds[r.id] !== 'capacity' && kinds[r.id] !== 'carrier',
  );
  if (stray)
    throw new Error(
      `enrichment: '${stray.id}' is no resource: it must be freed where it is taken, or at other transitions only`,
    );
  return enriched;
}

/**
 * The scenario with the load of an enrichment, for the net before it. A scenario that names the complete
 * marking gets the tokens of the new places there; otherwise the net says them.
 */
export function enrichScenario(net: Net, scenario: Scenario, content: Enrichment): Scenario {
  const { cases, arrivals, unit, resources = [], providers = [], metrics = [], variants = [] } = content;
  const json = isJsonNet(net);
  if (json && providers.length) throw new Error("enrichment: 'providers' are for a simple net");
  if ((providers.length && scenario.providers?.length) || (metrics.length && scenario.metrics?.length))
    throw new Error('enrichment: the scenario has a provider or a metric already');
  if (json && (cases || arrivals))
    throw new Error(
      "enrichment: 'cases' and 'arrivals' say a number; the cases of a JSON net are documents and come with its scenario",
    );
  const start = analyzeRoles(net).start;
  if ((cases || arrivals) && start === undefined)
    throw new Error("enrichment: 'cases' and 'arrivals' need a net with exactly one start place");
  const place = start as string;
  return {
    ...scenario,
    ...(unit && !scenario.unit ? { unit: unit.value } : {}),
    ...(scenario.initialMarking
      ? {
          initialMarking: {
            ...scenario.initialMarking,
            ...Object.fromEntries(resources.map((r) => [r.id, tokensOf(json, r)])),
            ...Object.fromEntries(providers.map((p) => [p.id, 1])),
            ...(cases ? { [place]: cases.value } : {}),
          },
        }
      : cases
        ? { cases: cases.value }
        : {}),
    ...(arrivals ? { arrivals: arrivals.map(({ atTime, count }) => ({ atTime, place, count })) } : {}),
    ...(providers.length
      ? {
          providers: providers.map(({ id, period, from, until, rests }) => ({
            name: 'daylight',
            place: id,
            period,
            from,
            until,
            ...(rests ? { rests: true } : {}),
          })),
        }
      : {}),
    ...(metrics.length
      ? {
          metrics: metrics.map(({ power, supply }) => ({
            name: 'energy' as const,
            power,
            ...(supply === undefined ? {} : { supply }),
          })),
        }
      : {}),
    ...(variants.length
      ? {
          variants: [
            ...(scenario.variants ?? []).filter((own) => !variants.some((v) => v.name === own.name)),
            ...variants.map(({ source: _, ...variant }) => variant),
          ],
        }
      : {}),
  };
}
