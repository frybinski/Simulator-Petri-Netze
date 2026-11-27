import {
  analyzeRoles,
  type Block,
  checkWellFormed,
  createRegistry,
  type Finding,
  type Net,
  neighbours,
} from '@petri/model';
import Type from 'typebox';

export interface CheckBlock extends Block {
  /** Findings with rule (prefixed with the id of the check), severity, elements and one sentence. */
  run(net: Net, options: never): Finding[];
}

/** Extension point for checks. */
export const checks = createRegistry<CheckBlock>('check');

const noOptions = Type.Object({}, { additionalProperties: false });

/** FA-51: exactly one start place, exactly one end place, every node of the case flow on a path between them. */
function checkWorkflow(net: Net): Finding[] {
  const { starts, ends, start, end, offPath } = analyzeRoles(net);
  const { pre, post } = neighbours(net);
  const findings: Finding[] = [];
  const add = (rule: string, elements: string[], de: string, en: string) =>
    findings.push({ rule: `workflow/${rule}`, severity: 'error', elements, message: { de, en } });

  if (starts.length !== 1)
    add(
      'start',
      starts,
      `Ein Workflow-Netz hat genau eine Startstelle, dieses Netz hat ${starts.length}.`,
      `A workflow net has exactly one start place, this net has ${starts.length}.`,
    );
  if (ends.length !== 1)
    add(
      'end',
      ends,
      `Ein Workflow-Netz hat genau eine Endstelle, dieses Netz hat ${ends.length}.`,
      `A workflow net has exactly one end place, this net has ${ends.length}.`,
    );
  if (start !== undefined && pre.get(start)?.length)
    add(
      'start-preset',
      [start],
      `Die Startstelle '${start}' hat einen Vorbereich.`,
      `The start place '${start}' has a preset.`,
    );
  if (end !== undefined && post.get(end)?.length)
    add(
      'end-postset',
      [end],
      `Die Endstelle '${end}' hat einen Nachbereich.`,
      `The end place '${end}' has a postset.`,
    );
  if (offPath.length > 0)
    add(
      'path',
      offPath,
      `Nicht jeder Knoten liegt auf einem Weg von der Startstelle zur Endstelle: ${offPath.join(', ')}.`,
      `Not every node lies on a path from the start place to the end place: ${offPath.join(', ')}.`,
    );
  return findings;
}

checks.register({
  id: 'wellformed',
  names: { de: 'Wohlgeformtheit', en: 'Well-formedness' },
  optionsSchema: noOptions,
  run: checkWellFormed,
});

checks.register({
  id: 'workflow',
  names: { de: 'Workflow-Netz', en: 'Workflow net' },
  optionsSchema: noOptions,
  run: checkWorkflow,
});
