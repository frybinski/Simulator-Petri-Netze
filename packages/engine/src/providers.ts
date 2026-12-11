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

/**
 * When work of `work` units of time that begins at `time` is done, if it rests while the provider is off
 * (working hours: what was begun at 16:00 and needs four hours is done at 11:00 of the next day). Infinity if
 * the provider never comes on again.
 */
export function doneAfter(provider: Provider, time: number, work: number): number {
  let [at, left] = [time, work];
  while (left > 0) {
    const edge = provider.next(at);
    if (provider.on(at)) {
      const span = Math.min(left, edge - at);
      left -= span;
      at += span;
    } else {
      if (edge === Number.POSITIVE_INFINITY) return edge;
      at = edge;
    }
  }
  return at;
}

/**
 * How much of the time from `from` to `until` the provider is on: the work that is done in it where work
 * rests while the provider is off. A view shows with it how far a resting firing has come.
 */
export function openBetween(provider: Provider, from: number, until: number): number {
  let [at, open] = [from, 0];
  while (at < until) {
    const edge = Math.min(until, provider.next(at));
    if (provider.on(at)) open += edge - at;
    at = edge;
  }
  return open;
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
