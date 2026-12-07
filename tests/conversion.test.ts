import '@petri/kernel-pt';
import {
  type AppState,
  assumptionId,
  assumptionsOf,
  convert,
  createApp,
  enrichmentFromInterview,
  figuresOfScenarios,
  isConversion,
  outcomeOf,
} from '@petri/commands';
import { checkJsonNet } from '@petri/json-data';
import { prepareJsonKernel } from '@petri/kernel-json';
import { isJsonNet, type Net } from '@petri/model';
import type { Scenario } from '@petri/scenario';
import { describe, expect, it } from 'vitest';
import { commandsFor } from '../packages/web/src/store.ts';
import { jsonnetWasm, readExample } from './examples.ts';

await prepareJsonKernel(jsonnetWasm());

const B1 = [
  'druckfertigung.wfn',
  'druckfertigung.scenario.json',
  'druckfertigung.language.json',
  'druckfertigung.mapping.json',
  'druckfertigung.interview.json',
];
const B7 = ['ressourcen.pnml'];

function opened(files: string[], policy = 'random') {
  const app = createApp();
  const run = (name: string, args?: unknown) => app.dispatch({ name, args });
  for (const file of files) for (const command of commandsFor(file, readExample(file))) app.dispatch(command);
  const scenario = app.getState().scenario as Scenario;
  // A fixed order may never end: a short budget keeps the comparison of its runs quick.
  run('scenario.set', {
    scenario: {
      ...scenario,
      cases: 3,
      policy: { name: policy },
      ...(policy === 'random' ? {} : { end: { maxSteps: 150 } }),
    },
  });
  return { app, run, state: (): AppState => app.getState() };
}

/** What the interview page proposes: the enrichment of the answers, if there are any. */
function enrichmentOf(state: AppState) {
  const { net, scenario, interview } = state;
  return interview ? enrichmentFromInterview(interview, net as Net, scenario as Scenario, state) : undefined;
}

/** The net as it is with the enrichment alone (the simple net) or as a conversion of it (the JSON net). */
function confirmed(files: string[], conversion: boolean, policy?: string) {
  const x = opened(files, policy);
  const enrichment = enrichmentOf(x.state());
  const content = conversion
    ? { format: 'conversion', to: 'json-net', ...(enrichment ? { enrichment } : {}) }
    : enrichment;
  if (content) {
    x.run('change.propose', { target: 'net', content });
    x.run('change.confirm', { id: 'c1' });
  }
  return x;
}

const ended = (state: AppState) => figuresOfScenarios(state).map(({ name, figures }) => [name, figures]);

describe.each([
  { area: 'print shop with its interview', files: B1, entered: 6 },
  { area: 'pnml net without an interview', files: B7, entered: 3 },
])('a JSON net from a simple net: $area', ({ files, entered }) => {
  it('is a JSON net that passes the check and runs to its end with all cases done', () => {
    const x = confirmed(files, true);
    const net = x.state().net as Net;
    expect(isJsonNet(net)).toBe(true);
    expect(checkJsonNet(net)).toEqual([]);
    expect(x.state().scenario?.kernel).toBe('json');
    expect(x.state().scenario?.cases).toBeUndefined();
    expect(x.state().run?.header.version).toBe(2);
    x.run('run.finish');
    const figures = outcomeOf(x.state());
    expect(figures?.reason).toBe('completed');
    expect(figures?.left).toBe(figures?.entered);
    expect(figures?.entered).toBe(entered);
  });

  it('runs like the simple net where no random draw is made', () => {
    // Under a fixed order both nets fire the same transitions; only the random policy draws differently.
    const simple = ended(confirmed(files, false, 'priority').state());
    const json = ended(confirmed(files, true, 'priority').state());
    expect(json).toEqual(simple);
    expect(json.length).toBeGreaterThan(0);
  });

  it('keeps the ids, and the interview and mapping follow the net', () => {
    const x = opened(files);
    const before = x.state();
    x.run('change.propose', {
      target: 'net',
      content: {
        format: 'conversion',
        to: 'json-net',
        ...(enrichmentOf(before) ? { enrichment: enrichmentOf(before) } : {}),
      },
    });
    expect(x.state().net).toBe(before.net);
    x.run('change.confirm', { id: 'c1' });
    const ids = (net: Net | undefined) =>
      [...(net?.places ?? []), ...(net?.transitions ?? [])].map((n) => n.id);
    expect(ids(x.state().net)).toEqual(expect.arrayContaining(ids(before.net)));
    expect(x.state().changeSets.map((c) => c.status)).toEqual(['confirmed']);
    if (before.interview) expect(x.state().interview?.net.hash).not.toBe(before.interview.net.hash);
  });

  it('is undone to the simple net and its scenario', () => {
    const x = opened(files);
    const { net, scenario } = x.state();
    x.run('change.propose', { target: 'net', content: { format: 'conversion', to: 'json-net' } });
    x.run('change.confirm', { id: 'c1' });
    expect(isJsonNet(x.state().net as Net)).toBe(true);
    x.run('undo');
    expect(x.state().net).toEqual(net);
    expect(x.state().scenario).toEqual(scenario);
    expect(x.state().changeSets.map((c) => c.status)).toEqual(['proposed']);
  });

  it('is refused for a JSON net', () => {
    const x = confirmed(files, true);
    expect(() =>
      x.run('change.propose', { target: 'net', content: { format: 'conversion', to: 'json-net' } }),
    ).toThrow('the net is a JSON net already');
  });

  it('cannot be confirmed while a variant is shown', () => {
    const x = opened(files);
    const start = assumptionsOf(x.state()).find((a) => a.kind === 'cases')?.element;
    const scenario = x.state().scenario as Scenario;
    x.run('scenario.set', {
      scenario: {
        ...scenario,
        variants: [{ name: 'Mehr', changes: [{ assumption: `cases:${start}`, value: 6 }] }],
      },
    });
    x.run('change.propose', { target: 'net', content: { format: 'conversion', to: 'json-net' } });
    x.run('scenario.variant', { name: 'Mehr' });
    expect(() => x.run('change.confirm', { id: 'c1' })).toThrow('return to the base first');
    expect(isJsonNet(x.state().net as Net)).toBe(false);
  });
});

describe('the conversion of the print shop with its interview', () => {
  it('carries the provider, the energy and the assumptions, and every scenario computes', () => {
    const x = confirmed(B1, true);
    const scenario = x.state().scenario as Scenario;
    expect(scenario.providers).toEqual([expect.objectContaining({ name: 'daylight', place: 'u_sonne' })]);
    expect(scenario.metrics?.[0]?.name).toBe('energy');
    const ids = assumptionsOf(x.state()).map(assumptionId);
    for (const id of [
      'cases:p_eingang',
      'count:r_drucker',
      'sunrise:u_sonne',
      'sunset:u_sonne',
      'power:t_druck',
    ])
      expect(ids).toContain(id);
    expect(ids.some((id) => id.startsWith('arrivals:'))).toBe(true);
    expect(ids.some((id) => id.startsWith('delay:'))).toBe(true);
    const all = figuresOfScenarios(x.state());
    expect(all.map((s) => s.name)).toEqual([undefined, 'Dritter Drucker', 'Doppelte Last']);
    expect(all.every((s) => s.figures?.reason === 'completed')).toBe(true);
    expect(all[2].figures).toMatchObject({ entered: 10, left: 10 });
    // The provider works on the converted place: the energy used while no sun shines is counted.
    expect(all[0].figures?.energy?.grid).toBeGreaterThan(0);
  });
});

describe('a refused conversion', () => {
  it('names the arc with a weight above 1', () => {
    const { state } = opened(B7);
    const net = state().net as Net;
    const heavy = { ...net, arcs: net.arcs.map((a, i) => (i === 0 ? { ...a, weight: 2 } : a)) };
    expect(() =>
      convert(heavy, state().scenario as Scenario, { format: 'conversion', to: 'json-net' }),
    ).toThrow(/conversion: a JSON net cannot carry this net: the arc from '\w+' to '\w+' has weight 2/);
  });

  it('is told apart from other content', () => {
    expect(isConversion({ format: 'conversion', to: 'json-net' })).toBe(true);
    expect(isConversion('ADD x')).toBe(false);
  });
});
