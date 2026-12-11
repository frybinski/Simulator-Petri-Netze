import '@petri/kernel-pt';
import { domainView, itemsAt, stateAfter } from '@petri/domainview';
import { createRun } from '@petri/engine';
import { tokenCount } from '@petri/kernel-api';
import { prepareJsonKernel } from '@petri/kernel-json';
import { checkScenario, defaultScenario, type Scenario } from '@petri/scenario';
import { describe, expect, it } from 'vitest';
import { jsonnetWasm, loadExample, readExample } from './examples.ts';

await prepareJsonKernel(jsonnetWasm());

/** A whole run of an example and its domain view. */
function runOf(file: string, scenarioFile?: string) {
  const net = loadExample(file);
  const scenario: Scenario = scenarioFile
    ? checkScenario(JSON.parse(readExample(scenarioFile)))
    : defaultScenario(net);
  const { domain } = domainView(net);
  if (!domain) throw new Error(`${file} has no domain view`);
  const run = createRun(net, scenario);
  for (let i = 0; i < 2000 && run.step(); i++);
  return { domain, stream: { header: run.header, bundles: run.bundles } };
}

const examples = {
  'print shop': () => runOf('druckfertigung.wfn', 'druckfertigung.scenario.json'),
  complaints: () => runOf('reklamation.pnml'),
  'print shop with data (JSON net)': () => runOf('druckerei-daten.json', 'druckerei-daten.scenario.json'),
};

describe('the objects of the case flow one by one (H184)', () => {
  for (const [name, build] of Object.entries(examples))
    it(`${name}: at every position as many objects as tokens and firings, and each one where it was before`, () => {
      const { domain, stream } = build();
      const transitions = new Set(
        domain.report.elements.filter((e) => e.type === 'transition').map((e) => e.id),
      );
      let previous = itemsAt(stream, domain, 0);
      for (let n = 1; n <= stream.bundles.length; n++) {
        const items = itemsAt(stream, domain, n, n - 1);
        const state = stateAfter(stream, n);
        const at: Record<string, number> = {};
        for (const item of items.filter((i) => !i.gone)) at[item.at] = (at[item.at] ?? 0) + 1;
        for (const [key, count] of Object.entries(at))
          expect(count, `${key} after ${n}`).toBe(
            transitions.has(key) ? (state.busy[key] ?? 0) : tokenCount(state.marking[key]),
          );
        // An object keeps its number: where it was is where the step before left it.
        for (const item of items.filter((i) => i.was)) {
          const before = previous.find((p) => p.id === item.id);
          expect(item.was, `${item.id} after ${n}`).toEqual(before && { at: before.at, index: before.index });
        }
        previous = items.filter((i) => !i.gone);
      }
      expect(previous.length).toBeGreaterThan(0);
    });

  it('print shop: a queue is first in, first out; an object passes a station without delay on its way', () => {
    const { domain, stream } = examples['print shop']();
    const moved = itemsAt(stream, domain, 6, 5).filter(
      (i) => i.via.length > 0 || i.was?.at !== i.at || i.was?.index !== i.index,
    );
    expect(moved).toEqual([
      { id: 2, at: 'p_gedruckt', index: 1, via: ['t_druck'], was: { at: 'p_wartet', index: 0 } },
      { id: 3, at: 'p_wartet', index: 0, via: [], was: { at: 'p_wartet', index: 1 } },
    ]);
  });

  it('print shop with data: the objects follow the tokens the events name, not the order of the queue', () => {
    const { domain, stream } = examples['print shop with data (JSON net)']();
    // The desk takes the token at index 1 first (order A-2): that is the second object of the queue.
    const first = stream.bundles[0].events[0];
    expect(first).toMatchObject({ type: 'start', consumed: { p_eingang: { remove: [{ path: '/1' }] } } });
    const taken = itemsAt(stream, domain, 1, 0).filter((i) => i.at === 't_eingang');
    expect(taken).toEqual([
      { id: 2, at: 't_eingang', index: 0, via: [], was: { at: 'p_eingang', index: 1 } },
    ]);
    // Each order keeps its number to the end: six orders, six objects at the exit.
    const end = itemsAt(stream, domain, stream.bundles.length);
    expect(end.map((i) => i.id).sort()).toEqual([1, 2, 3, 4, 5, 6]);
    expect(new Set(end.map((i) => i.at))).toEqual(new Set(['p_gut']));
  });

  it('complaints: an object that goes back passes the station of the inquiry and keeps its number', () => {
    const { domain, stream } = examples.complaints();
    const back = stream.bundles.findIndex((b) =>
      b.events.some((e) => e.type === 'start' && e.transition === 't_rueckfrage'),
    );
    expect(back).toBeGreaterThanOrEqual(0);
    const [item] = itemsAt(stream, domain, back + 1, back).filter((i) => i.via.includes('t_rueckfrage'));
    expect(item).toMatchObject({ id: 1, at: 'p_erfasst', was: { at: 'p_entscheidung' } });
  });
});
