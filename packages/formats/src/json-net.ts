import { checkJsonNet } from '@petri/json-data';
import { assertValid, isJsonNet, type Net, normalizeNet, PlaceKind } from '@petri/model';
import Type from 'typebox';
import { FormatError, formats } from './format.ts';

const closed = { additionalProperties: false };
const Id = Type.String({ minLength: 1 });
const Label = Type.Optional(Type.String({ minLength: 1 }));
const Variable = Type.Optional(Type.String({ minLength: 1 }));

/**
 * The tool's format for JSON nets, version 1 (order B, FB-13): a net after Fritsch 2025, Def. 8.5.1, with
 * the inscription of a transition in the form that can be run (section 9.4.4 of the same source).
 */
export const JsonNetFile = Type.Object(
  {
    format: Type.Literal('json-net'),
    version: Type.Literal(1),
    id: Id,
    places: Type.Array(
      Type.Object(
        {
          id: Id,
          label: Label,
          kind: Type.Optional(PlaceKind),
          /** A JSON Schema for the marking of the place, an array. */
          schema: Type.Unknown(),
          /** The initial marking: the tokens of the place. Empty if not given. */
          marking: Type.Optional(Type.Array(Type.Unknown())),
        },
        closed,
      ),
    ),
    transitions: Type.Array(
      Type.Object(
        {
          id: Id,
          label: Label,
          /** Jsonnet: helpers for the expressions below, each ending with `;`. */
          preface: Type.Optional(Type.String()),
          /** Jsonnet: an expression per key or value variable of the output arcs. */
          outputs: Type.Optional(Type.Record(Type.String(), Type.String())),
          /** Jsonnet: the guard. `true` if not given. */
          guard: Type.Optional(Type.String()),
          /** Units of time until what a firing produces is available, or a Jsonnet expression for them. */
          delay: Type.Optional(Type.Union([Type.Integer({ minimum: 0 }), Type.String({ minLength: 1 })])),
        },
        closed,
      ),
    ),
    arcs: Type.Array(
      Type.Object(
        {
          source: Id,
          target: Id,
          /** JSONPath. If not given: `$.*` at an input arc, a whole token; `$` at an output arc, the root. */
          filter: Type.Optional(Type.String({ minLength: 1 })),
          key: Variable,
          value: Variable,
          document: Variable,
        },
        closed,
      ),
    ),
  },
  closed,
);

/** Without the fields that are not given, so that equal nets are equal objects. */
const given = <T extends object>(object: T): T =>
  Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined)) as T;

function read(text: string): Net {
  try {
    const file: unknown = JSON.parse(text);
    assertValid(JsonNetFile, file, 'json-net');
    const transitions = new Set(file.transitions.map((t) => t.id));
    const net = normalizeNet({
      id: file.id,
      places: file.places.map(({ marking = [], ...place }) =>
        given({ ...place, marking, initialTokens: marking.length }),
      ),
      transitions: file.transitions.map(({ id, label, delay, ...inscription }) =>
        given({
          id,
          label,
          delay: typeof delay === 'number' ? delay : undefined,
          inscription: given({ ...inscription, delay: typeof delay === 'string' ? delay : undefined }),
        }),
      ),
      arcs: file.arcs.map(({ source, target, filter, ...variables }) => ({
        source,
        target,
        weight: 1,
        filter: given({ path: filter ?? (transitions.has(target) ? '$.*' : '$'), ...variables }),
      })),
    });
    const fault = checkJsonNet(net)[0];
    if (fault) throw new FormatError(fault.message.en, undefined, fault.elements[0]);
    return net;
  } catch (error) {
    if (error instanceof FormatError) throw error;
    throw new FormatError((error as Error).message);
  }
}

/**
 * A simple net as a JSON net, the point from which it can be inscribed (FB-15): every place takes any
 * array, a token is an empty object, an arc moves a whole token.
 */
function fromSimple(net: Net): Net {
  const weighted = net.arcs.find((arc) => arc.weight > 1);
  if (weighted)
    throw new FormatError(
      `a JSON net cannot carry this net: the arc from '${weighted.source}' to '${weighted.target}' has weight ${weighted.weight}`,
    );
  const transitions = new Set(net.transitions.map((t) => t.id));
  return {
    ...net,
    places: net.places.map((place) => ({
      ...place,
      schema: { type: 'array' },
      marking: Array.from({ length: place.initialTokens }, () => ({})),
    })),
    transitions: net.transitions.map((transition) => ({ ...transition, inscription: {} })),
    arcs: net.arcs.map((arc) => ({ ...arc, filter: { path: transitions.has(arc.target) ? '$.*' : '$' } })),
  };
}

function write(input: Net): string {
  const { id, places, transitions, arcs } = normalizeNet(isJsonNet(input) ? input : fromSimple(input));
  const file = {
    format: 'json-net',
    version: 1,
    id,
    places: places.map((p) => ({
      id: p.id,
      label: p.label,
      kind: p.kind,
      schema: p.schema,
      marking: p.marking,
    })),
    transitions: transitions.map((t) => ({
      id: t.id,
      label: t.label,
      preface: t.inscription?.preface,
      outputs: t.inscription?.outputs,
      guard: t.inscription?.guard,
      delay: t.inscription?.delay ?? t.delay,
    })),
    arcs: arcs.map((a) => ({
      source: a.source,
      target: a.target,
      filter: a.filter?.path,
      key: a.filter?.key,
      value: a.filter?.value,
      document: a.filter?.document,
    })),
  };
  return `${JSON.stringify(file, null, 2)}\n`;
}

formats.register({
  id: 'json-net',
  names: { de: 'JSON-Netz', en: 'JSON net' },
  optionsSchema: Type.Object({}, { additionalProperties: false }),
  extensions: ['.json'],
  read,
  write,
});
