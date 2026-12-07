import type { Arc, Finding, Net, Transition } from '@petri/model';
import { faults, filter, type Json } from './data.ts';

/** A name that can stand as a variable in a Jsonnet expression. */
const NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
const RESERVED = new Set(
  'assert else error false for function if import importbin importstr in local null self std super tailstrict then true'.split(
    ' ',
  ),
);

/** Whether a text can stand as a variable, or as a field read as `case.<name>`, in a Jsonnet expression. */
export const isVariableName = (name: string) => NAME.test(name) && !RESERVED.has(name);

/** Whether an expression names `import`, `importstr` or `importbin`: Jsonnet would load a file or a text from outside (FC-42). */
export const loadsFromOutside = (expression: string) => /\bimport(?:str|bin)?\b/.test(expression);

/** The variables of the arcs of a transition (FB-12): those of its input arcs and those of its output arcs. */
export function variablesOf(net: Net, transition: string) {
  const [incoming, outgoing] = [
    net.arcs.filter((arc) => arc.target === transition),
    net.arcs.filter((arc) => arc.source === transition),
  ];
  const named = (arcs: Arc[], kinds: ('key' | 'value' | 'document')[]) =>
    arcs.flatMap((arc) => kinds.flatMap((kind) => arc.filter?.[kind] ?? []));
  // The binding gives these: what the input arcs select, and the documents the output arcs insert into.
  const bound = new Set([...named(incoming, ['key', 'value', 'document']), ...named(outgoing, ['document'])]);
  // The inscription gives these: keys and values of the output arcs that no input arc binds.
  const computed = new Set(named(outgoing, ['key', 'value']).filter((name) => !bound.has(name)));
  return { incoming, outgoing, bound, computed };
}

/**
 * What can be said about a JSON net without evaluating an inscription (order B, FB-14): schemas, initial
 * markings, filter expressions and the variables of the arcs. Whether the expressions of a transition can
 * be translated is for the kernel, which has Jsonnet.
 */
export function checkJsonNet(net: Net): Finding[] {
  const findings: Finding[] = [];
  const add = (rule: string, elements: string[], de: string, en: string) =>
    findings.push({ rule: `json-net/${rule}`, severity: 'error', elements, message: { de, en } });
  const places = new Map(net.places.map((place) => [place.id, place]));

  for (const { id, schema, marking } of net.places) {
    const isSchema = typeof schema === 'boolean' || (typeof schema === 'object' && schema !== null);
    if (!isSchema || Array.isArray(schema))
      add('schema', [id], `Die Stelle '${id}' hat kein Schema.`, `Place '${id}' has no schema.`);
    else if (!Array.isArray(marking))
      add(
        'marking',
        [id],
        `Die Anfangsmarkierung der Stelle '${id}' ist kein Array.`,
        `The initial marking of place '${id}' is not an array.`,
      );
    else {
      const [fault] = faults(marking as Json, schema as Json);
      if (fault)
        add(
          'marking',
          [id],
          `Die Anfangsmarkierung der Stelle '${id}' ist nicht gültig zu ihrem Schema (${fault}).`,
          `The initial marking of place '${id}' is not valid to its schema (${fault}).`,
        );
    }
  }

  for (const arc of net.arcs) {
    const ends = [arc.source, arc.target];
    const place = places.get(arc.source) ?? places.get(arc.target);
    const name = `'${arc.source}' → '${arc.target}'`;
    if (!arc.filter) {
      add('filter', ends, `Die Kante ${name} hat kein Filtertupel.`, `The arc ${name} has no filter tuple.`);
      continue;
    }
    try {
      // The expression is read on what it will meet first. An expression that fails later counts then.
      filter(arc.filter.path, (place?.marking ?? []) as Json);
    } catch (error) {
      const reason = (error as Error).message;
      add(
        'filter',
        ends,
        `Der Filterausdruck der Kante ${name} ist nicht lesbar (${reason}).`,
        `The filter expression of the arc ${name} cannot be read (${reason}).`,
      );
    }
    for (const variable of [arc.filter.key, arc.filter.value, arc.filter.document])
      if (variable !== undefined && !isVariableName(variable))
        add(
          'variable-name',
          ends,
          `'${variable}' an der Kante ${name} ist kein Name für eine Variable.`,
          `'${variable}' at the arc ${name} is no name for a variable.`,
        );
  }

  for (const transition of net.transitions) checkTransition(net, transition, add);
  return findings;
}

function checkTransition(
  net: Net,
  { id, delay, inscription = {} }: Transition,
  add: (rule: string, elements: string[], de: string, en: string) => void,
) {
  const { outgoing, bound, computed } = variablesOf(net, id);
  const outputs = inscription.outputs ?? {};
  for (const variable of computed)
    if (!Object.hasOwn(outputs, variable))
      add(
        'output-without-value',
        [id],
        `Die Variable '${variable}' im Nachbereich von '${id}' hat keinen Wert: Sie steht an keiner Kante im Vorbereich und hat keinen Ausdruck.`,
        `The variable '${variable}' in the postset of '${id}' has no value: it is at no input arc and has no expression.`,
      );
  for (const variable of Object.keys(outputs))
    if (!computed.has(variable))
      add(
        'unknown-output',
        [id],
        bound.has(variable)
          ? `'${id}' hat einen Ausdruck für '${variable}', aber die Belegung legt diese Variable schon fest.`
          : `'${id}' hat einen Ausdruck für '${variable}', aber keine Kante im Nachbereich nennt diese Variable.`,
        bound.has(variable)
          ? `'${id}' has an expression for '${variable}', but the binding already gives this variable.`
          : `'${id}' has an expression for '${variable}', but no output arc names this variable.`,
      );
  // What is produced with a delay comes later: until then the path chosen in a token may have moved (FB-45).
  const deep = outgoing.find((arc) => arc.filter && arc.filter.path !== '$');
  if (((delay ?? 0) > 0 || inscription.delay !== undefined) && deep)
    add(
      'delayed-insert',
      [id, deep.target],
      `'${id}' hat eine Verzögerung und fügt in '${deep.target}' in eine bestehende Marke ein. Mit Verzögerung sind nur ganze Marken erlaubt (Filterausdruck '$').`,
      `'${id}' has a delay and inserts into an existing token in '${deep.target}'. With a delay only whole tokens are allowed (filter expression '$').`,
    );
}
