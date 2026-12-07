import { analyzeRoles, assertValid, canonicalJson, isJsonNet, type Net, sha256 } from '@petri/model';
import Type, { type Static } from 'typebox';

const closed = { additionalProperties: false };
/** Present in the schema for later stages. Must be empty in this stage (FA-31). */
const reserved = () => Type.Optional(Type.Array(Type.Unknown(), { maxItems: 0 }));

/** Everything that determines a run and is not part of the net (FA-30), version 1. */
export const Scenario = Type.Object(
  {
    format: Type.Literal('scenario'),
    version: Type.Literal(1),
    /** File name of the net, relative to the scenario file. */
    net: Type.String({ minLength: 1 }),
    /** Id of a registered kernel. */
    kernel: Type.String({ minLength: 1 }),
    /**
     * Number of tokens in the start place; the other places keep the initial tokens of the net. For
     * simple nets only: the tokens of a JSON net are documents.
     */
    cases: Type.Optional(Type.Integer({ minimum: 0 })),
    /**
     * The complete initial marking instead of `cases`; a place that is not named is empty. Per place a
     * number of tokens, or for a JSON net the array of its documents. Without `cases` and without this
     * field the net starts in its own initial marking.
     */
    initialMarking: Type.Optional(Type.Record(Type.String(), Type.Unknown())),
    /** Id of a registered firing policy, with the policy's own options next to it. */
    policy: Type.Object({ name: Type.String({ minLength: 1 }) }, { additionalProperties: true }),
    seed: Type.Integer({ minimum: 0, maximum: 0xffffffff }),
    /**
     * What one unit of time is called, for display only (H164): time 0 is day 1, 0:00. It changes
     * nothing in a run and is left out of `scenarioHash`.
     */
    unit: Type.Optional(Type.Union([Type.Literal('minutes'), Type.Literal('hours'), Type.Literal('days')])),
    end: Type.Object({ maxSteps: Type.Integer({ minimum: 0 }) }, closed),
    arrivals: Type.Optional(
      Type.Array(
        Type.Object(
          {
            atTime: Type.Integer({ minimum: 0 }),
            place: Type.String({ minLength: 1 }),
            /** The number of tokens that arrive, or for a JSON net the documents. One of the two. */
            count: Type.Optional(Type.Integer({ minimum: 1 })),
            documents: Type.Optional(Type.Array(Type.Unknown(), { minItems: 1 })),
          },
          { ...closed, oneOf: [{ required: ['count'] }, { required: ['documents'] }] },
        ),
      ),
    ),
    /**
     * Delays that replace those of the net for this scenario, per transition, in units of time. A
     * transition that is not named keeps the delay the net gives it. With this field the run counts time,
     * also on a net without delays.
     */
    delays: Type.Optional(Type.Record(Type.String(), Type.Integer({ minimum: 0 }))),
    /** Environment places filled by a registered provider ("Geber"), with the provider's own options next to it. */
    providers: Type.Optional(
      Type.Array(
        Type.Object(
          { name: Type.String({ minLength: 1 }), place: Type.String({ minLength: 1 }) },
          { additionalProperties: true },
        ),
      ),
    ),
    /**
     * What to measure besides the figures every run has. Only `energy` is known: `power` is the power of
     * a transition in watts while it fires, `supply` the place of the environment that stands for the
     * cheap source; what is used while it holds no tokens counts as grid power.
     * shortcut: the name is resolved here, by the schema; add a registry like `providers` once a second
     * metric comes.
     */
    metrics: Type.Optional(
      Type.Array(
        Type.Object(
          {
            name: Type.Literal('energy'),
            power: Type.Record(Type.String(), Type.Integer({ minimum: 0 })),
            supply: Type.Optional(Type.String({ minLength: 1 })),
          },
          closed,
        ),
      ),
    ),
    variants: reserved(),
  },
  { ...closed, not: { required: ['cases', 'initialMarking'] } },
);
export type Scenario = Static<typeof Scenario>;

const hasField = (value: unknown, field: string) =>
  typeof value === 'object' && value !== null && Object.hasOwn(value, field);

/** Checks a parsed scenario file. Throws with the reason if it is rejected. */
export function checkScenario(value: unknown): Scenario {
  for (const field of ['variants']) {
    const content = (value as Record<string, unknown> | null)?.[field];
    if (Array.isArray(content) && content.length > 0)
      throw new Error(
        `scenario: the field '${field}' must be empty, ${field} are not supported in this version`,
      );
  }
  if (hasField(value, 'cases') && hasField(value, 'initialMarking'))
    throw new Error("scenario: 'cases' and 'initialMarking' cannot both be given");
  // Said here in plain words; the schema says the same.
  const arrivals = (value as { arrivals?: unknown } | null)?.arrivals;
  const unclear = Array.isArray(arrivals)
    ? arrivals.findIndex((a) => hasField(a, 'count') === hasField(a, 'documents'))
    : -1;
  if (unclear >= 0)
    throw new Error(`scenario: exactly one of 'count' and 'documents' is required at /arrivals/${unclear}`);
  assertValid(Scenario, value, 'scenario');
  return value;
}

/** The scenario that applies when none is given (FA-32). */
export function defaultScenario(net: Net, netFile = net.id): Scenario {
  const marking = Object.fromEntries(
    net.places.filter((p) => p.initialTokens > 0).map((p) => [p.id, p.initialTokens]),
  );
  return {
    format: 'scenario',
    version: 1,
    net: netFile,
    kernel: isJsonNet(net) ? 'json' : 'pt',
    // Without a unique start place there is no place for a case; the net's own marking applies. So it
    // does for a JSON net, whose tokens are documents: a scenario without both fields says that.
    ...(isJsonNet(net)
      ? {}
      : analyzeRoles(net).start === undefined
        ? { initialMarking: marking }
        : { cases: 1 }),
    policy: { name: 'random' },
    seed: 1,
    end: { maxSteps: 10_000 },
  };
}

/**
 * Version of a scenario: SHA-256 over its content, without `unit`. The unit is display only; leaving it
 * out keeps the stream header, and with it the expected runs, the same when a unit is added (H164).
 */
export const scenarioHash = (scenario: Scenario): string => {
  const { unit: _, ...rest } = scenario;
  return sha256(canonicalJson(rest));
};
