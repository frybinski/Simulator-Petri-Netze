import { checkJsonNet } from '@petri/json-data';
import { checkWellFormed, checkWorkflow, isJsonNet } from '@petri/model';
import Type from 'typebox';
import { registerCheck } from './check.ts';
import './behaviour.ts';

export * from './check.ts';
export * from './reachability.ts';

const noOptions = Type.Object({}, { additionalProperties: false });

registerCheck({
  id: 'wellformed',
  names: { de: 'Wohlgeformtheit', en: 'Well-formedness' },
  optionsSchema: noOptions,
  run: checkWellFormed,
});

registerCheck({
  id: 'workflow',
  names: { de: 'Workflow-Netz', en: 'Workflow net' },
  optionsSchema: noOptions,
  run: checkWorkflow,
});

registerCheck({
  id: 'json-net',
  names: { de: 'JSON-Netz', en: 'JSON net' },
  optionsSchema: noOptions,
  // What can be said without evaluating an inscription (order B, FB-60). A simple net has nothing to say.
  run: (net) => (isJsonNet(net) ? checkJsonNet(net) : []),
});
