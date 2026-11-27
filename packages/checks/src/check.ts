import { type Block, createRegistry, type Finding, type Net } from '@petri/model';
import type { Static, TSchema } from 'typebox';

export interface CheckBlock extends Block {
  /**
   * Findings with rule (prefixed with the id of the check), severity, elements and one sentence.
   * `options` match `optionsSchema`; `{}` asks for the defaults.
   */
  run(net: Net, options: never): Finding[];
}

/** Extension point for checks. */
export const checks = createRegistry<CheckBlock>('check');

export function registerCheck<S extends TSchema>(
  block: Omit<CheckBlock, 'run' | 'optionsSchema'> & {
    optionsSchema: S;
    run(net: Net, options: Static<S>): Finding[];
  },
): void {
  checks.register(block);
}
