import { registerCheck } from '@petri/checks';
import {
  checkJsonNet,
  concat,
  conflict,
  deepInsert,
  deepRemove,
  env,
  faults,
  filter,
  type Json,
  keyIn,
  order,
  parts,
  pathOf,
  select,
  variablesOf,
} from '@petri/json-data';
import { type Jsonnet, loadJsonnet } from '@petri/jsonnet';
import { type Firing, type Insertion, type Kernel, kernels, type Removal } from '@petri/kernel-api';
import {
  type Arc,
  checkWellFormed,
  type FilterTuple,
  type Finding,
  isJsonNet,
  type Net,
  type Transition,
} from '@petri/model';
import Type from 'typebox';

/**
 * Kernel for JSON nets after Fritsch, A.: Nachhaltiges Geschäftsprozessmanagement mit JSON-Netzen, 2025
 * (DOI 10.5445/IR/1000178542), chapter 8: enabling after Def. 8.5.2, firing after Def. 8.5.3, with the
 * readings of the order for stage B, section 12. The inscription of a transition has the form of section
 * 9.4.4: a preface, an expression per output variable, a guard.
 */

let jsonnet: Jsonnet | undefined;

/**
 * Loads Jsonnet from the bytes of `@petri/jsonnet/jsonnet.wasm`. Needed once before a kernel is created:
 * loading takes time, and a kernel answers at once.
 */
export async function prepareJsonKernel(wasm: ArrayBuffer | ArrayBufferView): Promise<void> {
  jsonnet = await loadJsonnet(wasm);
}

/** No more combinations of path expressions than this are tried per transition and marking (EB-6). */
export const BINDING_LIMIT = 10_000;

/** One way to fire: a path expression per arc of the transition, and what follows from them. */
export interface JsonBinding {
  /** The path expressions chosen for the arcs: input arcs by place, then output arcs by place. */
  paths: string[];
  /** The values of all variables of the arcs. */
  variables: Record<string, Json>;
  delay: number;
}

/** Why a combination of path expressions is no binding although it could be evaluated: for the count. */
export interface Failure {
  transition: string;
  count: number;
  /** The message of the last failure. */
  message: string;
}

export interface JsonKernel extends Kernel {
  /** Expressions that failed and searches that were cut off since the kernel was created (FB-21, FB-25). */
  failures(): Failure[];
}

interface Side {
  arc: Arc;
  place: string;
  tuple: FilterTuple;
}

const same = (a: Json, b: Json) => JSON.stringify(a) === JSON.stringify(b);
const literal = (value: Json) => JSON.stringify(value);

/**
 * The expressions of a transition as a Jsonnet function of the variables a binding gives, called once per
 * list of values in `calls`: the result is the list of what each call gives. Without calls the function
 * is only read, and the result is `true`.
 */
function program(transition: Transition, computed: string[], bound: string[], calls?: Json[][]): string {
  const { preface = '', outputs = {}, guard = 'true', delay } = transition.inscription ?? {};
  const names = [...computed].sort();
  // In one `local`, so that an expression may use the value of another output variable.
  const locals =
    names.length > 0 ? `local ${names.map((name) => `${name} = (${outputs[name]})`).join(', ')};\n` : '';
  const result = `{ enabled: true, outputs: { ${names.map((name) => `${name}: ${name}`).join(', ')} }, delay: (${delay ?? transition.delay ?? 0}) }`;
  const run = `local run(${bound.join(', ')}) =\n${preface}\n${locals}if (${guard}) then ${result} else { enabled: false };`;
  if (!calls) return `${run}\ntrue`;
  return `${run}\n[\n${calls.map((values) => `run(${values.map(literal).join(', ')})`).join(',\n')}\n]`;
}

/** What the inscription gives under one binding. */
interface Evaluated {
  enabled: boolean;
  outputs?: Record<string, Json>;
  delay?: Json;
}

export function createJsonKernel(net: Net): JsonKernel {
  if (!jsonnet) throw new Error("the kernel 'json' needs Jsonnet: call prepareJsonKernel first");
  const evaluate = jsonnet;
  const fault =
    checkWellFormed(net).find((f) => f.severity === 'error') ??
    checkJsonNet(net).find((f) => f.severity === 'error') ??
    checkInscriptions(net).find((f) => f.severity === 'error');
  if (fault) throw new Error(`net '${net.id}' cannot be run: ${fault.message.en}`);

  const places = net.places.map((p) => p.id).sort();
  const schemas = new Map(net.places.map((p) => [p.id, p.schema as Json]));
  let marking: Record<string, Json[]> = Object.fromEntries(
    net.places.map((p) => [p.id, p.marking as Json[]]),
  );

  const sides = (arcs: Arc[], end: 'source' | 'target'): Side[] =>
    arcs
      .map((arc) => ({ arc, place: arc[end], tuple: arc.filter as FilterTuple }))
      .sort((a, b) => (a.place < b.place ? -1 : 1));
  const shape = new Map(
    net.transitions.map((transition) => {
      const { incoming, outgoing, bound, computed } = variablesOf(net, transition.id);
      const [inputs, outputs] = [sides(incoming, 'source'), sides(outgoing, 'target')];
      return [
        transition.id,
        { transition, inputs, outputs, bound: [...bound].sort(), computed: [...computed] },
      ];
    }),
  );
  const known = (transition: string) => {
    const found = shape.get(transition);
    if (!found) throw new Error(`unknown transition '${transition}'`);
    return found;
  };

  const failed = new Map<string, Failure>();
  const note = (transition: string, message: string) =>
    failed.set(transition, { transition, count: (failed.get(transition)?.count ?? 0) + 1, message });

  /**
   * Def. 8.5.2 (3) to (5): the values of the variables under the given path expressions, or undefined if
   * a name that stands at several arcs would get two values (8.5.1: the same name, the same value).
   */
  function valuesOf(id: string, paths: string[]): Record<string, Json> | undefined {
    const { inputs, outputs } = known(id);
    const variables: Record<string, Json> = {};
    const assign = (name: string | undefined, value: Json | undefined) => {
      if (name === undefined) return true;
      if (value === undefined) return false;
      if (Object.hasOwn(variables, name)) return same(variables[name], value);
      variables[name] = value;
      return true;
    };
    for (const [i, { place, tuple }] of [...inputs, ...outputs].entries()) {
      const [path, array] = [paths[i], marking[place]];
      // Value and key of an input arc, and the document of every arc.
      const isInput = i < inputs.length;
      if (isInput && !assign(tuple.value, select(path, array))) return undefined;
      if (isInput && !assign(tuple.key, keyIn(path, array))) return undefined;
      if (!assign(tuple.document, select(env(path), array))) return undefined;
    }
    return variables;
  }

  /**
   * Def. 8.5.2 (6): the inscription under each of the given bindings. All are evaluated in one call; if
   * that fails, one by one, so that a binding that fails counts for itself (FB-25).
   */
  function inscribed(id: string, all: Record<string, Json>[]): (Evaluated | undefined)[] {
    const { transition, bound, computed } = known(id);
    const run = (some: Record<string, Json>[]) =>
      evaluate(
        program(
          transition,
          computed,
          bound,
          some.map((variables) => bound.map((name) => variables[name])),
        ),
      ) as Evaluated[];
    try {
      return all.length === 0 ? [] : run(all);
    } catch (error) {
      if (all.length > 1) return all.map((variables) => inscribed(id, [variables])[0]);
      note(id, (error as Error).message.split('\n')[0]);
      return [undefined];
    }
  }

  /**
   * What firing under a binding does, or undefined if the transition is not enabled under it: the keys
   * and values of the output arcs, and Def. 8.5.2 (7) with the markings of Def. 8.5.3.
   */
  function effect(id: string, paths: string[], given: Record<string, Json>, result: Evaluated | undefined) {
    if (!result?.enabled) return undefined;
    const { inputs, outputs } = known(id);
    const variables = { ...given, ...result.outputs };
    const delay = result.delay;
    if (typeof delay !== 'number' || !Number.isInteger(delay) || delay < 0) {
      note(id, `the delay is no whole number of at least 0: ${literal(delay ?? null)}`);
      return undefined;
    }

    const removals = new Map(inputs.map(({ place }, i) => [place, paths[i]]));
    const next: Record<string, Json[]> = {};
    const consumed: Record<string, Removal> = {};
    const produced: Record<string, Insertion> = {};
    for (const [place, path] of removals)
      consumed[place] = { remove: [{ path, value: select(path, marking[place]) as Json }] };
    try {
      for (const [o, { place, tuple }] of outputs.entries()) {
        const node = paths[inputs.length + o];
        // An arc that names no variable inserts the presets of the source (9.4.4): `{}` at the end.
        const value = tuple.value === undefined ? {} : variables[tuple.value];
        const key = tuple.key === undefined ? '-' : variables[tuple.key];
        if (typeof key !== 'string' && typeof key !== 'number') {
          note(id, `the key for '${place}' is neither a text nor a number: ${literal(key)}`);
          return undefined;
        }
        const removed = removals.get(place);
        let at = node;
        if (removed === undefined) next[place] = deepInsert(value, node, key, marking[place]) as Json[];
        else {
          // A place in the preset and the postset. Reading L-7: the value removed and the value inserted
          // must not lie in one another; the same position is no conflict.
          if (conflict(removed, concat(node, pathOf([key])))) return undefined;
          if (order(node, removed, marking[place]) === 1) {
            next[place] = deepRemove(removed, deepInsert(value, node, key, marking[place])) as Json[];
            // Recorded as it holds once the value is removed: an index behind it has moved down by one.
            // The event stream removes first and inserts then, and must come to the same marking.
            at = afterRemoval(removed, node, marking[place]);
            if (!same(deepInsert(value, at, key, deepRemove(removed, marking[place])), next[place]))
              throw new Error(
                `removing '${removed}' and inserting at '${node}' cannot be recorded in '${place}'`,
              );
          } else next[place] = deepInsert(value, node, key, deepRemove(removed, marking[place])) as Json[];
        }
        produced[place] = { insert: [{ path: at, key, value }] };
      }
      for (const [place, path] of removals) next[place] ??= deepRemove(path, marking[place]) as Json[];
    } catch (error) {
      note(id, (error as Error).message);
      return undefined;
    }
    // (7): the markings that follow are valid to the schemas of their places.
    for (const [place, array] of Object.entries(next))
      if (faults(array, schemas.get(place) as Json).length > 0) return undefined;
    return { binding: { paths, variables, delay } satisfies JsonBinding, next, consumed, produced };
  }

  // The bindings of a transition hold until the marking of one of its places changes.
  const cache = new Map<string, JsonBinding[]>();
  const around = new Map(places.map((place): [string, string[]] => [place, []]));
  for (const arc of net.arcs)
    around.get(arc.source)?.push(arc.target) ?? around.get(arc.target)?.push(arc.source);
  const changed = (place: string) => {
    for (const transition of around.get(place) ?? []) cache.delete(transition);
  };

  function bindings(id: string): JsonBinding[] {
    const cached = cache.get(id);
    if (cached) return cached;
    const { inputs, outputs } = known(id);
    let candidates: string[][];
    try {
      // (1), (2): every filter expression selects at least one node in the marking of its place.
      candidates = [...inputs, ...outputs].map(({ place, tuple }) => filter(tuple.path, marking[place]));
    } catch (error) {
      note(id, (error as Error).message);
      candidates = [[]];
    }
    const tried: { paths: string[]; variables: Record<string, Json> }[] = [];
    if (candidates.every((paths) => paths.length > 0)) {
      // All combinations, the last arc turning fastest. Without arcs there is one, the empty one.
      const choice = candidates.map(() => 0);
      for (let count = 0; ; count++) {
        if (count === BINDING_LIMIT) {
          note(id, `the search for bindings stopped after ${BINDING_LIMIT} combinations`);
          break;
        }
        const paths = choice.map((c, i) => candidates[i][c]);
        const variables = valuesOf(id, paths);
        if (variables) tried.push({ paths, variables });
        let i = choice.length - 1;
        while (i >= 0 && ++choice[i] === candidates[i].length) choice[i--] = 0;
        if (i < 0) break;
      }
    }
    const results = inscribed(
      id,
      tried.map(({ variables }) => variables),
    );
    const found = tried.flatMap(
      ({ paths, variables }, i) => effect(id, paths, variables, results[i])?.binding ?? [],
    );
    cache.set(id, found);
    return found;
  }

  return {
    places: () => places,
    transitions: () => [...shape.keys()].sort(),
    marking: () => ({ ...marking }),
    setMarking(place, tokens) {
      if (!Object.hasOwn(marking, place)) throw new Error(`unknown place '${place}'`);
      if (!Array.isArray(tokens))
        throw new Error(`kernel 'json' needs an array as the marking of place '${place}'`);
      const [invalid] = faults(tokens as Json, schemas.get(place) as Json);
      if (invalid) throw new Error(`the marking of place '${place}' is not valid to its schema (${invalid})`);
      marking = { ...marking, [place]: tokens as Json[] };
      changed(place);
    },
    isEnabled: (transition) => bindings(transition).length > 0,
    bindings,
    fire(transition, binding): Firing {
      const { inputs, outputs } = known(transition);
      const paths = (binding as JsonBinding | undefined)?.paths;
      const variables =
        paths?.length === inputs.length + outputs.length ? valuesOf(transition, paths) : undefined;
      const result =
        paths && variables && effect(transition, paths, variables, inscribed(transition, [variables])[0]);
      if (!result) throw new Error(`transition '${transition}' is not enabled under this binding`);
      marking = { ...marking, ...result.next };
      for (const place of Object.keys(result.next)) changed(place);
      return {
        consumed: result.consumed,
        produced: result.produced,
        ...(result.binding.delay > 0 ? { delay: result.binding.delay } : {}),
        binding: result.binding.variables,
      };
    },
    wakeTimes: () => [],
    snapshot: () => marking,
    restore(snapshot) {
      marking = snapshot as Record<string, Json[]>;
      cache.clear();
    },
    failures: () => [...failed.values()],
  };
}

/**
 * The path expression `path` as it holds once the value at `removed` is gone from the document: where
 * both pass through the same array and `path` lies behind, its index there is one lower.
 */
function afterRemoval(removed: string, path: string, document: Json): string {
  const [gone, names] = [parts(removed), parts(path)];
  const depth = gone.length - 1;
  const container = select(pathOf(gone.slice(0, depth)), document);
  const sameArray = Array.isArray(container) && gone.slice(0, depth).every((part, i) => part === names[i]);
  if (!sameArray || names.length <= depth || Number(names[depth]) <= Number(gone[depth])) return path;
  return pathOf([...names.slice(0, depth), Number(names[depth]) - 1, ...names.slice(depth + 1)]);
}

/**
 * Whether the expressions of the transitions can be translated (FB-14): they are read by Jsonnet with
 * every variable of the arcs in scope, and not evaluated. While Jsonnet is not loaded the check says so.
 */
export function checkInscriptions(net: Net): Finding[] {
  const evaluate = jsonnet;
  if (!evaluate)
    return [
      {
        rule: 'json-net/inscription-unchecked',
        severity: 'note',
        elements: [],
        message: {
          de: 'Die Beschriftungen der Transitionen sind nicht geprüft: Jsonnet ist nicht geladen.',
          en: 'The inscriptions of the transitions are not checked: Jsonnet is not loaded.',
        },
      },
    ];
  return net.transitions.flatMap((transition) => {
    const { bound, computed } = variablesOf(net, transition.id);
    try {
      evaluate(program(transition, [...computed], [...bound].sort()));
      return [];
    } catch (error) {
      const reason = (error as Error).message.split('\n')[0];
      return [
        {
          rule: 'json-net/inscription',
          severity: 'error',
          elements: [transition.id],
          message: {
            de: `Die Beschriftung von '${transition.id}' lässt sich nicht übersetzen (${reason}).`,
            en: `The inscription of '${transition.id}' cannot be translated (${reason}).`,
          },
        },
      ];
    }
  });
}

registerCheck({
  id: 'json-inscriptions',
  names: { de: 'Beschriftungen eines JSON-Netzes', en: 'Inscriptions of a JSON net' },
  optionsSchema: Type.Object({}, { additionalProperties: false }),
  run: (net) => (isJsonNet(net) ? checkInscriptions(net) : []),
});

kernels.register({
  id: 'json',
  names: { de: 'JSON-Netz', en: 'JSON net' },
  optionsSchema: Type.Object({}, { additionalProperties: false }),
  create: createJsonKernel,
});
