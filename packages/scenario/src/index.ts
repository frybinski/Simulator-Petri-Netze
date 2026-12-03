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
    /** Number of tokens in the start place; the other places keep the initial tokens of the net. */
    cases: Type.Optional(Type.Integer({ minimum: 0 })),
    /** The complete initial marking instead of `cases`; a place that is not named is empty. */
    initialMarking: Type.Optional(Type.Record(Type.String(), Type.Unknown())),
    /** Id of a registered firing policy, with the policy's own options next to it. */
    policy: Type.Object({ name: Type.String({ minLength: 1 }) }, { additionalProperties: true }),
    seed: Type.Integer({ minimum: 0, maximum: 0xffffffff }),
    end: Type.Object({ maxSteps: Type.Integer({ minimum: 0 }) }, closed),
    arrivals: Type.Optional(
      Type.Array(
        Type.Object(
          {
            atTime: Type.Integer({ minimum: 0 }),
            place: Type.String({ minLength: 1 }),
            count: Type.Integer({ minimum: 1 }),
          },
          closed,
        ),
      ),
    ),
    /**
     * Delays that replace those of the net for this scenario, per transition, in units of time. A
     * transition that is not named keeps the delay the net gives it. With this field the run counts time,
     * also on a net without delays.
     */
    delays: Type.Optional(Type.Record(Type.String(), Type.Integer({ minimum: 0 }))),
    providers: reserved(),
    metrics: reserved(),
    variants: reserved(),
  },
  { ...closed, oneOf: [{ required: ['cases'] }, { required: ['initialMarking'] }] },
);
export type Scenario = Static<typeof Scenario>;

const hasField = (value: unknown, field: string) =>
  typeof value === 'object' && value !== null && Object.hasOwn(value, field);

/** Checks a parsed scenario file. Throws with the reason if it is rejected. */
export function checkScenario(value: unknown): Scenario {
  for (const field of ['providers', 'metrics', 'variants']) {
    const content = (value as Record<string, unknown> | null)?.[field];
    if (Array.isArray(content) && content.length > 0)
      throw new Error(
        `scenario: the field '${field}' must be empty, ${field} are not supported in this version`,
      );
  }
  if (hasField(value, 'cases') === hasField(value, 'initialMarking'))
    throw new Error("scenario: exactly one of 'cases' and 'initialMarking' is required");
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
    // Without a unique start place there is no place for a case; the net's own marking applies.
    ...(analyzeRoles(net).start === undefined ? { initialMarking: marking } : { cases: 1 }),
    policy: { name: 'random' },
    seed: 1,
    end: { maxSteps: 10_000 },
  };
}

/** Version of a scenario: SHA-256 over its content. */
export const scenarioHash = (scenario: Scenario): string => sha256(canonicalJson(scenario));
