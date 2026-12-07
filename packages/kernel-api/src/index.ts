import { deepInsert, deepRemove, type Json, parent } from '@petri/json-data';
import { type Block, createRegistry, type Net } from '@petri/model';

/**
 * The tokens at one place. What a token is belongs to the kernel (FA-11): no other package looks inside,
 * except through `tokenCount`, `addTokens` and `removeTokens` below. These are the single place that
 * knows the representation used in markings and in the event stream.
 *
 * There are two representations. For a simple net: a non-negative integer, the number of
 * indistinguishable tokens, in a marking and in what a firing moves. For a JSON net (Fritsch 2025, Def.
 * 8.5.1): in a marking the array of the place, whose children are its tokens; in what a firing moves a
 * `Removal` or an `Insertion`, the values it took out of that array or put into it.
 */
export type Tokens = unknown;

/** What a firing of a JSON net removes from the marking of a place: values at their path expressions. */
export interface Removal {
  remove: { path: string; value: Json }[];
}
/** What a firing of a JSON net inserts: values under a key or index at the node of a path expression. */
export interface Insertion {
  insert: { path: string; key: string | number; value: Json }[];
}
const isRemoval = (tokens: Tokens): tokens is Removal =>
  typeof tokens === 'object' && tokens !== null && 'remove' in tokens;
const isInsertion = (tokens: Tokens): tokens is Insertion =>
  typeof tokens === 'object' && tokens !== null && 'insert' in tokens;

/** Tokens per place. A place that is not named is empty. */
export type Marking = Record<string, Tokens>;

/** One way to fire an enabled transition. Opaque outside the kernel. */
export type Binding = unknown;

export interface Firing {
  consumed: Marking;
  produced: Marking;
  /**
   * The time until `produced` is available; absent or 0: at once. The kernel names it and not the engine,
   * so that a kernel with data at tokens can compute it from the binding.
   */
  delay?: number;
  /** The values of the variables under which the transition fired, if the kernel has variables. */
  binding?: Record<string, unknown>;
}

/** The interface of a net kernel (FA-10). Ids are listed in ascending order. */
export interface Kernel {
  places(): readonly string[];
  transitions(): readonly string[];
  marking(): Marking;
  /** Replaces the tokens of one place from outside. */
  setMarking(place: string, tokens: Tokens): void;
  isEnabled(transition: string): boolean;
  /** The bindings of a transition; empty if it is not enabled. */
  bindings(transition: string): Binding[];
  /** Fires atomically under a binding and reports the moved tokens per place. Throws if not enabled. */
  fire(transition: string, binding: Binding): Firing;
  /** Points in time at which the kernel wants to be woken (seam for time, unused in this stage). */
  wakeTimes(): number[];
  snapshot(): unknown;
  restore(snapshot: unknown): void;
  /** Expressions that failed since the kernel was created and were counted as not enabled (FB-25); only a kernel that evaluates expressions has them. */
  failures?(): { transition: string; count: number; message: string }[];
}

export interface KernelBlock extends Block {
  /** A kernel for the net, in the net's own initial marking. */
  create(net: Net): Kernel;
}

/** Extension point for net kernels. A scenario selects the kernel by id. */
export const kernels = createRegistry<KernelBlock>('kernel');

/**
 * The number of tokens: in a marking those of the place, in what a firing moves the whole tokens among
 * it. A value taken out of a token or put into one is no token.
 */
export function tokenCount(tokens: Tokens): number {
  if (tokens === undefined) return 0;
  if (typeof tokens === 'number' && Number.isInteger(tokens) && tokens >= 0) return tokens;
  if (Array.isArray(tokens)) return tokens.length;
  if (isRemoval(tokens)) return tokens.remove.filter(({ path }) => path !== '' && parent(path) === '').length;
  if (isInsertion(tokens)) return tokens.insert.filter(({ path }) => path === '').length;
  throw new Error(`unsupported token representation: ${JSON.stringify(tokens)}`);
}

/** The tokens `a` of a place with `b` added: a number of tokens, or what a firing of a JSON net inserts. */
export function addTokens(a: Tokens, b: Tokens): Tokens {
  if (isInsertion(b))
    return b.insert.reduce<Json>(
      (array, { path, key, value }) => deepInsert(value, path, key, array),
      marked(a),
    );
  return tokenCount(a) + tokenCount(b);
}

/**
 * The tokens `a` of a place without `b`: a number of tokens, or what a firing of a JSON net removes. An
 * insertion is taken back: the engine holds what a firing with a delay produced until it is available.
 * That is defined for whole tokens only, which is all such a firing may insert.
 */
export function removeTokens(a: Tokens, b: Tokens): Tokens {
  if (isRemoval(b)) return b.remove.reduce<Json>((array, { path }) => deepRemove(path, array), marked(a));
  if (isInsertion(b))
    return b.insert.reduceRight<Json>((array, { path, key }) => {
      if (path !== '') throw new Error(`cannot take back a value inserted into a token at '${path}'`);
      // Where the key was no index the value was appended: it is the last.
      const length = (array as Json[]).length;
      const at = typeof key === 'number' || /^(0|[1-9][0-9]*)$/.test(key) ? Number(key) : -1;
      const index = Number.isInteger(at) && at >= 0 && at < length ? at : length - 1;
      return deepRemove(`/${index}`, array);
    }, marked(a));
  const rest = tokenCount(a) - tokenCount(b);
  if (rest < 0) throw new Error(`cannot remove ${tokenCount(b)} tokens from ${tokenCount(a)}`);
  return rest;
}

/** The marking of a place of a JSON net: its array, empty if the place is not named. */
function marked(tokens: Tokens): Json {
  if (tokens === undefined) return [];
  if (Array.isArray(tokens)) return tokens as Json[];
  throw new Error(`the marking of a place of a JSON net is an array, found ${JSON.stringify(tokens)}`);
}

/** A place without tokens, in the representation of the tokens given: no tokens, or an empty array. */
export const noTokens = (tokens: Tokens): Tokens => (Array.isArray(tokens) ? [] : 0);

/** The marking without empty places, in ascending order of the places. */
export function nonEmpty(marking: Marking): Marking {
  return Object.fromEntries(
    Object.entries(marking)
      .filter(([, tokens]) => tokenCount(tokens) > 0)
      .sort(([a], [b]) => (a < b ? -1 : 1)),
  );
}
