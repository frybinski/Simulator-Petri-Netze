import { type Block, createRegistry } from '@petri/model';
import Type, { type Static, type TSchema } from 'typebox';
import type { Rng } from './rng.ts';

/** Chooses one of the enabled transitions (ascending ids, not empty), or none if the caller has to choose. */
export type Policy = (enabled: readonly string[], rng: Rng) => string | undefined;

export interface PolicyBlock extends Block {
  /** `options` match `optionsSchema`. `transitions` are all transitions of the net. */
  create(options: never, transitions: readonly string[]): Policy;
}

/** Extension point for firing policies. A scenario selects the policy by id. */
export const policies = createRegistry<PolicyBlock>('policy');

function register<S extends TSchema>(
  block: Omit<PolicyBlock, 'create' | 'optionsSchema'> & {
    optionsSchema: S;
    create(options: Static<S>, transitions: readonly string[]): Policy;
  },
): void {
  policies.register(block);
}

function known(policy: string, ids: string[], transitions: readonly string[]): void {
  const unknown = ids.find((id) => !transitions.includes(id));
  if (unknown !== undefined) throw new Error(`policy '${policy}': unknown transition '${unknown}'`);
}

const closed = { additionalProperties: false };

register({
  id: 'priority',
  names: { de: 'Feste Rangfolge', en: 'Fixed order' },
  /** Transitions in `order` come first, the others follow in ascending order of their ids. */
  optionsSchema: Type.Object({ order: Type.Optional(Type.Array(Type.String())) }, closed),
  create({ order = [] }, transitions) {
    known('priority', order, transitions);
    const ranking = [...order, ...transitions.filter((t) => !order.includes(t))];
    return (enabled) => ranking.find((t) => enabled.includes(t));
  },
});

register({
  id: 'random',
  names: { de: 'Zufall, gleich wahrscheinlich', en: 'Random, equally likely' },
  optionsSchema: Type.Object({}, closed),
  create: () => (enabled, rng) => (enabled.length > 0 ? enabled[rng.int(enabled.length)] : undefined),
});

register({
  id: 'weighted',
  names: { de: 'Zufall mit Gewichten', en: 'Random with weights' },
  /** Whole-number weight per transition; a transition that is not named has weight 1. */
  optionsSchema: Type.Object(
    { weights: Type.Optional(Type.Record(Type.String(), Type.Integer({ minimum: 1, maximum: 1_000_000 }))) },
    closed,
  ),
  create({ weights = {} }, transitions) {
    known('weighted', Object.keys(weights), transitions);
    const weight = (t: string) => (Object.hasOwn(weights, t) ? weights[t] : 1);
    return (enabled, rng) => {
      if (enabled.length === 0) return undefined;
      let rest = rng.int(enabled.reduce((sum, t) => sum + weight(t), 0));
      return enabled.find((t) => {
        rest -= weight(t);
        return rest < 0;
      });
    };
  },
});

register({
  id: 'manual',
  names: { de: 'Auswahl von Hand', en: 'Chosen by hand' },
  optionsSchema: Type.Object({}, closed),
  create: () => () => undefined,
});
