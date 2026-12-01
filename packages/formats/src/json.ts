import { Arc, assertValid, type Net, normalizeNet, Place, Transition } from '@petri/model';
import Type from 'typebox';
import { FormatError, formats } from './format.ts';

/** The tool's own JSON format for nets, version 1 (FA-04). */
export const NetFile = Type.Object(
  {
    format: Type.Literal('net'),
    version: Type.Literal(1),
    id: Type.String({ minLength: 1 }),
    places: Type.Array(Place),
    transitions: Type.Array(Transition),
    arcs: Type.Array(Arc),
  },
  { additionalProperties: false },
);

function read(text: string): Net {
  try {
    const file: unknown = JSON.parse(text);
    assertValid(NetFile, file, 'net');
    return normalizeNet(file);
  } catch (error) {
    throw new FormatError((error as Error).message);
  }
}

function write(net: Net): string {
  const { id, places, transitions, arcs } = normalizeNet(net);
  const file = {
    format: 'net',
    version: 1,
    id,
    places: places.map((p) => ({ id: p.id, label: p.label, kind: p.kind, initialTokens: p.initialTokens })),
    transitions: transitions.map((t) => ({ id: t.id, label: t.label, delay: t.delay })),
    arcs: arcs.map((a) => ({ source: a.source, target: a.target, weight: a.weight })),
  };
  return `${JSON.stringify(file, null, 2)}\n`;
}

formats.register({
  id: 'json',
  names: { de: 'JSON-Netz des Werkzeugs', en: "The tool's JSON net" },
  optionsSchema: Type.Object({}, { additionalProperties: false }),
  extensions: ['.json'],
  read,
  write,
});
