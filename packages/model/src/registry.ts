import type { Static, TSchema } from 'typebox';
import Value from 'typebox/value';

/** A text in both languages of the user interface. */
export interface Text {
  de: string;
  en: string;
}

/** A building block ("Baustein") that registers itself at an extension point. */
export interface Block {
  id: string;
  names: Text;
  /** JSON Schema of the block's options. */
  optionsSchema: TSchema;
}

export interface Registry<T extends Block> {
  register(block: T): void;
  get(id: string): T;
  /** All registered blocks in ascending order of their ids. */
  all(): T[];
}

/** An extension point. No package holds a fixed list of blocks; blocks register themselves here. */
export function createRegistry<T extends Block>(point: string): Registry<T> {
  const blocks = new Map<string, T>();
  const all = () => [...blocks.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
  return {
    register(block) {
      if (blocks.has(block.id)) throw new Error(`${point} '${block.id}' is already registered`);
      blocks.set(block.id, block);
    },
    get(id) {
      const block = blocks.get(id);
      if (!block)
        throw new Error(
          `unknown ${point} '${id}' (registered: ${
            all()
              .map((b) => b.id)
              .join(', ') || 'none'
          })`,
        );
      return block;
    },
    all,
  };
}

/** The first violation of `schema` by `value` in words, or undefined if there is none. */
export function violation(schema: TSchema, value: unknown): string | undefined {
  const errors = Value.Errors(schema, value);
  if (errors.length === 0) return undefined;
  const extra = errors.find((e) => e.keyword === 'additionalProperties');
  return extra?.keyword === 'additionalProperties'
    ? `unsupported field '${extra.params.additionalProperties[0]}' at ${extra.instancePath || '/'}`
    : `${errors[0].instancePath || '/'} ${errors[0].message}`;
}

/** Throws with the first violation if `value` does not match `schema`. */
export function assertValid<S extends TSchema>(
  schema: S,
  value: unknown,
  what: string,
): asserts value is Static<S> {
  const problem = violation(schema, value);
  if (problem !== undefined) throw new Error(`${what}: ${problem}`);
}
