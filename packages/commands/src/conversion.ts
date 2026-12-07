import { formats } from '@petri/formats';
import { analyzeRoles, assertValid, isJsonNet, type Net } from '@petri/model';
import type { Scenario } from '@petri/scenario';
import Type, { type Static } from 'typebox';
import { Enrichment, enrichNet, enrichScenario } from './enrichment.ts';

/**
 * A simple net written as a JSON net (version 1): every token becomes an empty document, every arc moves
 * a whole document, every guard is open (FB-15, `formats.get('json-net').write`). With the answers of an
 * interview the enrichment is applied to the simple net first, exactly as it is for an enrichment alone.
 * Net and scenario change together: the cases and numbers of the scenario become documents.
 */
export const Conversion = Type.Object(
  {
    format: Type.Literal('conversion'),
    to: Type.Literal('json-net'),
    enrichment: Type.Optional(Enrichment),
  },
  { additionalProperties: false },
);
export type Conversion = Static<typeof Conversion>;

/** Whether the content of a change set is a conversion. Its form is checked when it is applied. */
export const isConversion = (content: unknown): content is Conversion =>
  (content as { format?: unknown } | null)?.format === 'conversion';

/** The simple net and scenario after the enrichment of a conversion, if it has one. */
function enriched(net: Net, scenario: Scenario | undefined, content: unknown) {
  assertValid(Conversion, content, 'conversion');
  if (isJsonNet(net)) throw new Error('conversion: the net is a JSON net already');
  const { enrichment } = content;
  return {
    net: enrichment ? enrichNet(net, enrichment) : net,
    scenario: scenario && enrichment ? enrichScenario(net, scenario, enrichment) : scenario,
  };
}

/** The simple net as a JSON net, through the file format so that there is one source for the rule. */
function toJsonNet(simple: Net): Net {
  const format = formats.get('json-net');
  try {
    return format.read(format.write(simple), simple.id);
  } catch (error) {
    throw new Error(`conversion: ${(error as Error).message}`);
  }
}

/** The JSON net of a conversion, for a simple net. Throws with the reason if there is none. */
export const convertNet = (net: Net, content: unknown): Net =>
  toJsonNet(enriched(net, undefined, content).net);

/**
 * The net and the scenario of a conversion: the kernel is `json`, the numbers of tokens (the cases, the
 * `initialMarking`, the marking of the net) become one complete `initialMarking` of empty documents, an
 * arrival of `count` cases arrives as that many documents. All else stays: delays, providers, metrics,
 * unit, variants, policy, seed and end.
 */
export function convert(net: Net, scenario: Scenario, content: unknown): { net: Net; scenario: Scenario } {
  const { net: simple, scenario: base } = enriched(net, scenario, content);
  const given = base as Scenario;
  const start = analyzeRoles(simple).start;
  if (given.cases !== undefined && start === undefined)
    throw new Error("conversion: 'cases' needs a net with exactly one start place");
  const { cases, initialMarking, arrivals, ...rest } = given;
  const tokens = (id: string, own: number): number =>
    initialMarking
      ? ((initialMarking[id] as number | undefined) ?? 0)
      : id === start && cases !== undefined
        ? cases
        : own;
  return {
    net: toJsonNet(simple),
    scenario: {
      ...rest,
      kernel: 'json',
      initialMarking: Object.fromEntries(
        simple.places
          .map((p) => [p.id, tokens(p.id, p.initialTokens)] as const)
          .filter(([, count]) => count > 0)
          .map(([id, count]) => [id, Array.from({ length: count }, () => ({}))]),
      ),
      ...(arrivals
        ? {
            arrivals: arrivals.map(({ count, ...arrival }) =>
              count === undefined
                ? arrival
                : { ...arrival, documents: Array.from({ length: count }, () => ({})) },
            ),
          }
        : {}),
    },
  };
}
