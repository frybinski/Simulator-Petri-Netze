// What the design draft draws: the real geometry and state pictures of the example nets, computed by the
// packages of the tool. Runs under Node; shoot.mjs serves the result to the pages of the draft.
import '@petri/kernel-pt';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { domainView, OVERFLOW, readLanguage, stateAfter, view } from '@petri/domainview';
import { createRun, runToEnd } from '@petri/engine';
import { formats } from '@petri/formats';
import { tokenCount } from '@petri/kernel-api';
import { checkScenario, defaultScenario } from '@petri/scenario';

const examples = join(import.meta.dirname, '../../../examples');
const read = (file) => readFileSync(join(examples, file), 'utf8');
const json = (file) => JSON.parse(read(file));

/**
 * The domain view of an example after `at` bundles of a run. `scenario`: a scenario file, or fields that
 * differ from the default scenario. `working`: the picture in the middle of the next bundle, when its
 * firing has started and not ended.
 */
function scene({ net: file, scenario = {}, language, mapping, at = 0, working = false }) {
  const format = formats.all().find((f) => f.extensions.includes(file.slice(file.lastIndexOf('.'))));
  const net = format.read(read(file), file.slice(0, file.lastIndexOf('.')));
  const { domain, findings } = domainView(
    net,
    language ? readLanguage(json(language)).language : undefined,
    mapping ? json(mapping) : undefined,
  );
  if (!domain || findings.some((f) => f.severity === 'error')) throw new Error(JSON.stringify(findings));
  const stream = runToEnd(
    createRun(
      net,
      checkScenario(
        typeof scenario === 'string' ? json(scenario) : { ...defaultScenario(net, file), ...scenario },
      ),
    ),
  );
  const state = stateAfter(stream, at);
  if (working)
    for (const event of stream.bundles[at].events)
      if (event.type === 'start') {
        for (const [place, tokens] of Object.entries(event.consumed))
          state.marking[place] = tokenCount(state.marking[place]) - tokenCount(tokens);
        state.busy[event.transition] = (state.busy[event.transition] ?? 0) + 1;
      }
  return {
    id: net.id,
    layout: domain.layout,
    pictures: view(domain, state),
    entries: domain.entries,
    types: domain.language.types.map(({ id, idiom, picture }) => ({ id, idiom, picture })),
    overflow: OVERFLOW,
    marking: state.marking,
    busy: state.busy,
    step: at + (working ? 1 : 0),
    running: working,
  };
}

const b1 = { net: 'druckfertigung.wfn', scenario: 'druckfertigung.scenario.json' };
const typed = { language: 'druckfertigung.language.json', mapping: 'druckfertigung.mapping.json' };

export const scenes = () => ({
  default: scene(b1),
  both: scene({ ...b1, at: 12, working: true }),
  tab: scene({ ...b1, at: 12 }),
  language: scene({ ...b1, ...typed, at: 12, working: true }),
  sorting: scene({
    net: 'sortierung.json',
    mapping: 'sortierung.mapping.json',
    scenario: { cases: 24, seed: 4, end: { maxSteps: 200 } },
    at: 47,
    working: true,
  }),
  resources: scene({ net: 'ressourcen.pnml', scenario: { cases: 4 }, at: 4, working: true }),
  area: scene({ net: 'verklemmung.wfn', scenario: { cases: 2 }, at: 1 }),
  // For the sheet with the standard picture of each idiom.
  sequence: scene({ net: 'folge.wfn', scenario: { cases: 3 }, at: 3 }),
  work: scene({ net: 'folge.wfn', scenario: { cases: 3 }, at: 2, working: true }),
  choice: scene({ net: 'verzweigung.wfn', scenario: { cases: 3 }, at: 3 }),
  split: scene({ net: 'nebenlaeufigkeit.wfn', scenario: { cases: 2 }, at: 5 }),
});
