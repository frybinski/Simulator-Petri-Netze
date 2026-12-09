import { isJsonNet } from '@petri/model';
import { type AppState, endOf } from './app.ts';
import { isReplacement } from './conversion.ts';

/**
 * Where the user is on the path of the tool: 1 load a net, 2 interview, 3 form the JSON net (a proposal that
 * replaces the net waits), 4 simulate and compare. Derived from the state, nothing is stored.
 */
export function pathOf(state: AppState): { step: 1 | 2 | 3 | 4; ended: boolean } {
  const ended = endOf(state) !== undefined;
  if (!state.net) return { step: 1, ended };
  if (state.changeSets.some((c) => c.status === 'proposed' && isReplacement(c.content)))
    return { step: 3, ended };
  return { step: isJsonNet(state.net) ? 4 : 2, ended };
}
