import { type Block, createRegistry } from '@petri/model';
import Type, { type Static, type TSchema } from 'typebox';

/** What fills an environment place ("Geber"): it is on or off over time and holds no state. */
export interface Provider {
  /** Whether the provider fills its place at this time. */
  on(time: number): boolean;
  /** The next time after `time` at which `on` changes; Infinity if never. */
  next(time: number): number;
  /** After this many units of time it repeats. */
  period: number;
}

export interface ProviderBlock extends Block {
  /** `options` match `optionsSchema`. */
  create(options: never): Provider;
}

/** Extension point for providers of environment places. A scenario names them in `providers`. */
export const providers = createRegistry<ProviderBlock>('provider');

function register<S extends TSchema>(
  block: Omit<ProviderBlock, 'create' | 'optionsSchema'> & {
    optionsSchema: S;
    create(options: Static<S>): Provider;
  },
): void {
  providers.register(block);
}

register({
  id: 'daylight',
  names: { de: 'Tageslauf', en: 'Daylight' },
  /** On from `from` (included) until `until` (excluded) of every `period`: 0 <= from < until <= period. */
  optionsSchema: Type.Object(
    {
      period: Type.Integer({ minimum: 1 }),
      from: Type.Integer({ minimum: 0 }),
      until: Type.Integer(),
    },
    { additionalProperties: false },
  ),
  create({ period, from, until }) {
    if (!(from < until && until <= period))
      throw new Error(
        `provider 'daylight': needs 0 <= from < until <= period, got ${from}, ${until}, ${period}`,
      );
    const at = (time: number) => ((time % period) + period) % period;
    return {
      period,
      on: (time) => from <= at(time) && at(time) < until,
      next(time) {
        // On for the whole period (sunrise 0, sunset at its end): it never changes.
        if (from === 0 && until === period) return Number.POSITIVE_INFINITY;
        const t = at(time);
        const start = time - t;
        // The edges inside one period, then the first edge of the next.
        return start + (t < from ? from : t < until ? until : period + from);
      },
    };
  },
});
