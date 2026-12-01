import { Validator } from '@cfworker/json-schema';
import { JSONPath } from 'jsonpath-plus';

/**
 * JSON data and the operations on it that JSON nets need, as the source defines them: Fritsch, A.:
 * Nachhaltiges Geschäftsprozessmanagement mit JSON-Netzen, 2025, DOI 10.5445/IR/1000178542, chapter 8.
 * The numbers of definitions below are those of the source. Nothing here changes a document it is given.
 */
export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

const isArray = (value: Json | undefined): value is Json[] => Array.isArray(value);
const isObject = (value: Json | undefined): value is { [key: string]: Json } =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * The parts of a path expression (a JSON Pointer, 8.4.1): the names of the edges from the root. The empty
 * path expression has none and selects the whole document. `~1` stands for `/` and `~0` for `~`.
 */
export function parts(path: string): string[] {
  if (path === '') return [];
  if (!path.startsWith('/')) throw new Error(`a path expression starts with '/', found '${path}'`);
  return path
    .slice(1)
    .split('/')
    .map((part) => part.replace(/~1/g, '/').replace(/~0/g, '~'));
}

/** The path expression of the given parts. */
export const pathOf = (names: readonly (string | number)[]): string =>
  names.map((name) => `/${String(name).replace(/~/g, '~0').replace(/\//g, '~1')}`).join('');

/** A part as the index of an array, or undefined: digits without a leading zero, as JSON Pointer has it. */
const index = (part: string): number | undefined =>
  /^(0|[1-9][0-9]*)$/.test(part) ? Number(part) : undefined;

/**
 * `w(d)`: the value a path expression selects in a document, or undefined if the path is not in it
 * (`d ⊭ w`). `-` names the element after the last of an array, which does not exist.
 */
export function select(path: string, document: Json): Json | undefined {
  let value: Json | undefined = document;
  for (const part of parts(path)) {
    if (isArray(value)) value = value[index(part) ?? -1];
    else if (isObject(value)) value = Object.hasOwn(value, part) ? value[part] : undefined;
    else return undefined;
    if (value === undefined) return undefined;
  }
  return value;
}

/** `parent(w)`: the path expression without its last part; of the empty one, the empty one. */
export const parent = (path: string): string => pathOf(parts(path).slice(0, -1));
/** `key(w)`: the last part; of the empty path expression, the empty text. */
export const key = (path: string): string => parts(path).at(-1) ?? '';
/** `env(w)`: the first part as a path expression: in the marking of a place, the token around the value. */
export const env = (path: string): string => pathOf(parts(path).slice(0, 1));
/** `w.v`: the concatenation of two path expressions. */
export const concat = (path: string, other: string): string => path + other;

/**
 * `key(w)` as the document reads it: the index, a number, if the parent of the value is an array, else
 * the key, a text (8.4.1).
 */
export function keyIn(path: string, document: Json): string | number {
  const last = key(path);
  return isArray(select(parent(path), document)) ? (index(last) ?? last) : last;
}

/**
 * Def. 8.4.1: two path expressions are in conflict if one is a part of the path of the other. Equal path
 * expressions are not in conflict here; the kernel says where that matters.
 */
export function conflict(path: string, other: string): boolean {
  const [a, b] = [parts(path), parts(other)].sort((x, y) => x.length - y.length);
  return a.length < b.length && a.every((part, i) => part === b[i]);
}

/**
 * Def. 8.4.2: the order of two path expressions on a document. 1 if `path` is of higher order, -1 if
 * `other` is, 0 if they are of the same order.
 */
export function order(path: string, other: string, document: Json): -1 | 0 | 1 {
  if (path === other) return 0;
  const [a, b] = [parts(path), parts(other)];
  if (a.length !== b.length) return a.length > b.length ? 1 : -1;
  if (parent(path) !== parent(other)) return 0;
  // The same parent: in an array the higher index is of higher order, in an object there is none.
  if (!isArray(select(parent(path), document))) return 0;
  const [i, j] = [index(key(path)), index(key(other))];
  if (i === undefined || j === undefined || i === j) return 0;
  return i > j ? 1 : -1;
}

const container = (value: Json | undefined, what: string): Json[] | { [key: string]: Json } => {
  if (isArray(value) || isObject(value)) return value;
  throw new Error(`${what} needs an object or an array, found ${JSON.stringify(value)}`);
};

/** `k` as an index from 0 to `end`, or undefined. */
const at = (k: string | number, end: number): number | undefined => {
  const i = typeof k === 'number' ? k : index(k);
  return i !== undefined && Number.isInteger(i) && i >= 0 && i <= end ? i : undefined;
};

/**
 * Def. 8.4.3: removes the value under the key or index `k` from an object or array. From an array, where
 * `k` is not an index in it, the last element is removed.
 */
export function remove(k: string | number, y: Json): Json {
  const from = container(y, 'remove');
  if (isArray(from)) {
    const i = at(k, from.length - 1) ?? from.length - 1;
    return from.filter((_value, j) => j !== i);
  }
  return Object.fromEntries(Object.entries(from).filter(([name]) => name !== String(k)));
}

/**
 * Def. 8.4.4: inserts the value `x` under the key or index `k`. Into an array, where `k` is not an index
 * in it or the one after its last, `x` is appended. In an object a pair with the key is replaced. A value
 * of a simple type is replaced by `x`.
 */
export function insert(x: Json, k: string | number, y: Json): Json {
  if (isArray(y)) {
    const i = at(k, y.length) ?? y.length;
    return [...y.slice(0, i), x, ...y.slice(i)];
  }
  if (isObject(y)) return { ...(remove(k, y) as { [key: string]: Json }), [String(k)]: x };
  return x;
}

/** The document with the value at `path` replaced by `value`; the path is in the document. */
function replace(path: readonly string[], document: Json, value: Json): Json {
  if (path.length === 0) return value;
  const [first, ...rest] = path;
  if (isArray(document))
    return document.map((child, i) => (i === index(first) ? replace(rest, child, value) : child));
  const object = document as { [key: string]: Json };
  return { ...object, [first]: replace(rest, object[first], value) };
}

/**
 * Def. 8.4.5: removes from a document the value the path expression `w` selects: the value under
 * `key(w)` is removed from `parent(w)(j)`.
 */
export function deepRemove(w: string, j: Json): Json {
  const from = select(parent(w), j);
  if (select(w, j) === undefined || from === undefined)
    throw new Error(`deepRemove: the document has no value at '${w}'`);
  return replace(parts(parent(w)), j, remove(key(w), from));
}

/**
 * Def. 8.4.6: inserts the value `v` under the key or index `k` at the node the path expression `w`
 * selects.
 */
export function deepInsert(v: Json, w: string, k: string | number, j: Json): Json {
  const into = select(w, j);
  if (into === undefined) throw new Error(`deepInsert: the document has no value at '${w}'`);
  return replace(parts(w), j, insert(v, k, into));
}

/**
 * A filter expression (JSONPath, 8.4.1) applied to a document: the path expressions of the values it
 * selects, `p(d)`, in the order the library gives them (the order of the document; for a union, the order
 * of the union). The document is valid to the expression, `d ⊨ p`, if the result is not empty. Filters are
 * evaluated by the evaluator of the library, never as code of the page.
 */
export function filter(expression: string, document: Json): string[] {
  return JSONPath({ path: expression, json: document, resultType: 'pointer', eval: 'safe' }) as string[];
}

/** `d ⊨ p` for a schema (JSON Schema, draft 2020-12; 8.4.3): the faults, none if the document is valid. */
export function faults(document: Json, schema: Json): string[] {
  const { valid, errors } = new Validator(schema as object, '2020-12').validate(document);
  return valid ? [] : errors.map((error) => `${error.instanceLocation}: ${error.error}`);
}
