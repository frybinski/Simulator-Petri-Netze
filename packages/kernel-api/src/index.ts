import { type Block, createRegistry, type Net } from '@petri/model';

/**
 * The tokens at one place. What a token is belongs to the kernel (FA-11): no other package looks inside,
 * except through `tokenCount`, `addTokens` and `removeTokens` below. These are the single place that
 * knows the representation used in markings and in the event stream.
 *
 * Version 1 knows one representation: a non-negative integer, the number of indistinguishable tokens.
 * A later kernel with data at tokens adds its representation there.
 */
export type Tokens = unknown;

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
}

export interface KernelBlock extends Block {
  /** A kernel for the net, in the net's own initial marking. */
  create(net: Net): Kernel;
}

/** Extension point for net kernels. A scenario selects the kernel by id. */
export const kernels = createRegistry<KernelBlock>('kernel');

export function tokenCount(tokens: Tokens): number {
  if (tokens === undefined) return 0;
  if (typeof tokens === 'number' && Number.isInteger(tokens) && tokens >= 0) return tokens;
  throw new Error(`unsupported token representation: ${JSON.stringify(tokens)}`);
}

export const addTokens = (a: Tokens, b: Tokens): Tokens => tokenCount(a) + tokenCount(b);

export function removeTokens(a: Tokens, b: Tokens): Tokens {
  const rest = tokenCount(a) - tokenCount(b);
  if (rest < 0) throw new Error(`cannot remove ${tokenCount(b)} tokens from ${tokenCount(a)}`);
  return rest;
}

/** The marking without empty places, in ascending order of the places. */
export function nonEmpty(marking: Marking): Marking {
  return Object.fromEntries(
    Object.entries(marking)
      .filter(([, tokens]) => tokenCount(tokens) > 0)
      .sort(([a], [b]) => (a < b ? -1 : 1)),
  );
}
