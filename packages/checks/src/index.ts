import { checkWellFormed, checkWorkflow } from '@petri/model';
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
