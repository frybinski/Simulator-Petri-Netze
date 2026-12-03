import { analyzeRoles, assertValid, checkWellFormed, isJsonNet, type Net } from '@petri/model';
import type { Scenario } from '@petri/scenario';
import Type, { type Static } from 'typebox';

const closed = { additionalProperties: false };
const Name = Type.String({ minLength: 1 });
/** Where a value comes from: the words of the interview, and whether its number is an estimate. */
const origin = { source: Type.Optional(Name), estimated: Type.Optional(Type.Boolean()) };

/**
 * What an interview adds to a simple net so that its runs say something (version 1): the resources with
 * their number, how long the steps take, and the load. A simple net has none of this. The file is
 * proposed as a change to the net and confirmed as a whole: resources become places with tokens,
 * durations the delays of the net, the load the cases and arrivals of the scenario.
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
  },
  closed,
);
export type Enrichment = Static<typeof Enrichment>;

/** Whether the content of a change set is an enrichment. Its form is checked when it is applied. */
export const isEnrichment = (content: unknown): content is Enrichment =>
  (content as { format?: unknown } | null)?.format === 'enrichment';

/**
 * The net with the resources and durations of an enrichment. Throws with the reason, and without any
 * effect, if the file is not valid, names what the net does not have, or adds a place that is no resource.
 */
export function enrichNet(net: Net, content: unknown): Net {
  assertValid(Enrichment, content, 'enrichment');
  if (isJsonNet(net))
    throw new Error('enrichment: for simple nets; the tokens of a JSON net are documents of its file');
  const { resources = [], durations = [] } = content;
  const ids = new Set([...net.places, ...net.transitions].map((node) => node.id));
  const known = (transition: string) => {
    if (!net.transitions.some((t) => t.id === transition))
      throw new Error(`enrichment: unknown transition '${transition}'`);
    return transition;
  };
  for (const { id } of resources) {
    if (ids.has(id)) throw new Error(`enrichment: '${id}' exists already`);
    ids.add(id);
  }
  const delays = new Map(durations.map(({ transition, value }) => [known(transition), value]));
  const enriched: Net = {
    ...net,
    places: [...net.places, ...resources.map((r) => ({ id: r.id, label: r.name, initialTokens: r.count }))],
    transitions: net.transitions.map((t) => (delays.has(t.id) ? { ...t, delay: delays.get(t.id) } : t)),
    arcs: [
      ...net.arcs,
      ...resources.flatMap((r) => [
        ...r.takenAt.map((t) => ({ source: r.id, target: known(t), weight: 1 })),
        ...(r.returnedAt ?? r.takenAt).map((t) => ({ source: known(t), target: r.id, weight: 1 })),
      ]),
    ],
  };
  const error = checkWellFormed(enriched).find((finding) => finding.severity === 'error');
  if (error) throw new Error(`enrichment: ${error.message.en}`);
  // A place that the structure does not take for a resource would lie in the way of the cases.
  const { kinds } = analyzeRoles(enriched);
  const stray = resources.find((r) => kinds[r.id] !== 'capacity' && kinds[r.id] !== 'carrier');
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
  const { cases, arrivals, resources = [] } = content;
  const start = analyzeRoles(net).start;
  if ((cases || arrivals) && start === undefined)
    throw new Error("enrichment: 'cases' and 'arrivals' need a net with exactly one start place");
  const place = start as string;
  return {
    ...scenario,
    ...(scenario.initialMarking
      ? {
          initialMarking: {
            ...scenario.initialMarking,
            ...Object.fromEntries(resources.map((r) => [r.id, r.count])),
            ...(cases ? { [place]: cases.value } : {}),
          },
        }
      : cases
        ? { cases: cases.value }
        : {}),
    ...(arrivals ? { arrivals: arrivals.map(({ atTime, count }) => ({ atTime, place, count })) } : {}),
  };
}
