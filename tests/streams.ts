import '@petri/kernel-pt';
import { createRun, type EventStream, policies, runToEnd, serializeStream } from '@petri/engine';
import { formats } from '@petri/formats';
import { type Marking, nonEmpty } from '@petri/kernel-api';
import type { Net } from '@petri/model';
import { checkScenario, defaultScenario } from '@petri/scenario';

/**
 * The runs behind the expected event streams under golden/streams. This module uses neither Node nor
 * the DOM: the same code produces the streams under Node and in the browser.
 */

export function readNet(file: string, text: string): Net {
  const extension = file.slice(file.lastIndexOf('.'));
  const format = formats.all().find((f) => f.extensions.includes(extension));
  if (!format) throw new Error(`no format for ${file}`);
  return format.read(text, file.slice(0, file.lastIndexOf('.')));
}

/** One run per registered firing policy: two cases, at most 40 steps. */
export function policyRuns(
  file: string,
  text: string,
): { policy: string; stream: EventStream; markings: Marking[] }[] {
  const net = readNet(file, text);
  const options: Record<string, object> = {
    weighted: { weights: { [net.transitions.at(-1)?.id ?? '']: 3 } },
  };
  return policies.all().map(({ id: policy }) => {
    const scenario = {
      ...defaultScenario(net, file),
      cases: 2,
      policy: { name: policy, ...options[policy] },
      end: { maxSteps: 40 },
    };
    const run = createRun(net, scenario);
    const markings: Marking[] = [];
    // The caller of the policy 'manual' fires the last enabled transition.
    while (policy === 'manual' && !run.end() ? run.step(run.enabled().at(-1)) : run.step())
      markings.push(nonEmpty(run.marking()));
    return { policy, stream: runToEnd(run), markings };
  });
}

/** The run of a scenario file. `files` maps file names to their text. */
export function scenarioRun(scenarioFile: string, files: Record<string, string>): EventStream {
  const scenario = checkScenario(JSON.parse(files[scenarioFile]));
  return runToEnd(createRun(readNet(scenario.net, files[scenario.net]), scenario));
}

/** All expected streams as text, by the name of their file under golden/streams. */
export function allStreams(
  nets: string[],
  scenarios: string[],
  files: Record<string, string>,
): Record<string, string> {
  const name = (file: string) => file.slice(0, file.lastIndexOf('.'));
  return Object.fromEntries([
    ...nets.flatMap((file) =>
      policyRuns(file, files[file]).map((run) => [
        `${name(file)}.${run.policy}.jsonl`,
        serializeStream(run.stream),
      ]),
    ),
    ...scenarios.map((file) => [`${name(file)}.jsonl`, serializeStream(scenarioRun(file, files))]),
  ]);
}
