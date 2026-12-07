import '@petri/kernel-pt';
import {
  type AppState,
  assumptionId,
  assumptionsAfter,
  assumptionsOf,
  createApp,
  type Enrichment,
  emptyInterview,
  enrichmentFromInterview,
  figuresOfScenarios,
  markingOf,
  outcomeOf,
  scenariosOf,
  withAnswer,
} from '@petri/commands';
import { prepareJsonKernel } from '@petri/kernel-json';
import type { Scenario } from '@petri/scenario';
import { describe, expect, it } from 'vitest';
import { commandsFor } from '../packages/web/src/store.ts';
import { jsonnetWasm, readExample } from './examples.ts';

await prepareJsonKernel(jsonnetWasm());

const SHOP = [
  'druckerei.json',
  'druckerei.scenario.json',
  'druckfertigung.language.json',
  'druckerei.mapping.json',
];
const HALL = [
  'sortierung.json',
  'sortierung.scenario.json',
  'sortierung.language.json',
  'sortierung.mapping.json',
];
const DATA = [
  'druckerei-daten.json',
  'druckerei-daten.scenario.json',
  'druckfertigung.language.json',
  'druckerei-daten.mapping.json',
];
const B1 = [
  'druckfertigung.wfn',
  'druckfertigung.scenario.json',
  'druckfertigung.language.json',
  'druckfertigung.mapping.json',
];

function opened(files: string[]) {
  const app = createApp();
  const run = (name: string, args?: unknown) => app.dispatch({ name, args });
  for (const file of files) for (const command of commandsFor(file, readExample(file))) app.dispatch(command);
  return { app, run, state: (): AppState => app.getState() };
}

const value = (state: AppState, id: string) =>
  assumptionsOf(state).find((a) => assumptionId(a) === id)?.value;
const figuresOf = (state: AppState) =>
  figuresOfScenarios(state).map(({ name, figures }) => [name, figures] as const);

/** The print shop gets its variants through the scenario, the sorting hall has one in its file. */
const withVariants = (state: () => AppState, run: (name: string, args?: unknown) => unknown) => {
  const scenario = state().scenario as Scenario;
  if (scenario.variants) return;
  run('scenario.set', {
    scenario: {
      ...scenario,
      variants: [
        { name: 'Dritter Drucker', changes: [{ assumption: 'count:r_drucker', value: 3 }] },
        { name: 'Mehr Fälle', changes: [{ assumption: 'cases:p_eingang', value: 8 }] },
      ],
    },
  });
};

describe.each([
  {
    area: 'print shop',
    files: SHOP,
    variant: 'Dritter Drucker',
    id: 'count:r_drucker',
    own: 2,
    now: 3,
    time: [55, 49],
  },
  {
    area: 'sorting hall',
    files: HALL,
    variant: 'Dritter Scanplatz',
    id: 'count:r_scanner',
    own: 2,
    now: 3,
    time: [25, 23],
  },
])('a scenario with a name on the $area (M-5)', ({ files, variant, id, own, now, time }) => {
  it('applies the values of the variant, and the run uses them', () => {
    const { state, run } = opened(files);
    withVariants(state, run);
    const base = state().scenario as Scenario;
    expect(value(state(), id)).toBe(own);
    run('scenario.variant', { name: variant });
    expect(state().variant).toEqual({ name: variant, base });
    expect(value(state(), id)).toBe(now);
    expect(state().position).toBe(0);
    // The variants stay in the scenario that runs, and its run starts with the new value.
    expect(state().scenario?.variants).toBe(base.variants);
    expect(state().run?.header.scenarioHash).not.toBe(opened(files).state().run?.header.scenarioHash);
    expect(markingOf(state()) && assumptionsOf(state()).find((a) => assumptionId(a) === id)?.value).toBe(now);
    run('run.finish');
    expect(outcomeOf(state())?.reason).toBe('completed');
    expect(outcomeOf(state())?.time).toBe(time[1]);
  });

  it('returns to the base exactly, and undo and redo follow', () => {
    const { state, run } = opened(files);
    withVariants(state, run);
    const base = state().scenario as Scenario;
    const hash = state().run?.header.scenarioHash;
    run('scenario.variant', { name: variant });
    run('scenario.variant');
    expect(state().scenario).toBe(base);
    expect(state().variant).toBeUndefined();
    expect(state().run?.header.scenarioHash).toBe(hash);
    run('scenario.variant', { name: variant });
    run('undo');
    expect(state().variant).toBeUndefined();
    expect(state().scenario).toBe(base);
    run('redo');
    expect(state().variant?.name).toBe(variant);
    expect(value(state(), id)).toBe(now);
    // Three variant commands are done now; undone one by one, the first leaves the base again.
    run('undo');
    run('undo');
    expect(state().variant?.name).toBe(variant);
    run('undo');
    expect(state().variant).toBeUndefined();
    expect(state().scenario).toEqual(base);
  });

  it('refuses to set the scenario or confirm a change while a variant is shown, and says why', () => {
    const { state, run } = opened(files);
    withVariants(state, run);
    const base = state().scenario as Scenario;
    const proposed = run('change.propose', { target: 'scenario', content: { ...base, seed: 7 } });
    run('scenario.variant', { name: variant });
    const shown = state();
    for (const refused of [
      () => run('scenario.set', { scenario: { ...base, seed: 7 } }),
      () => run('change.confirm', { id: proposed }),
    ])
      expect(refused).toThrow(`'${variant}' is shown, its values belong to it; return to the base first`);
    expect(state().scenario).toBe(shown.scenario);
    run('scenario.variant');
    run('change.confirm', { id: proposed });
    expect(state().scenario?.seed).toBe(7);
  });

  it('refuses a variant that names an assumption the net does not have, with its name', () => {
    const { state, run } = opened(files);
    const base = state().scenario as Scenario;
    run('scenario.set', {
      scenario: {
        ...base,
        variants: [{ name: 'Kaputt', changes: [{ assumption: 'count:r_gibt_es_nicht', value: 1 }] }],
      },
    });
    expect(() => run('scenario.variant', { name: 'Kaputt' })).toThrow('count:r_gibt_es_nicht');
    expect(() => run('scenario.variant', { name: 'Gibt es nicht' })).toThrow(
      "no variant called 'Gibt es nicht'",
    );
    expect(state().variant).toBeUndefined();
    expect(() => scenariosOf(state())).toThrow('count:r_gibt_es_nicht');
  });

  it('forgets the variant when another net is loaded', () => {
    const { state, run } = opened(files);
    withVariants(state, run);
    run('scenario.variant', { name: variant });
    run('net.load', { name: 'folge', format: 'wfn', text: readExample('folge.wfn') });
    expect(state().variant).toBeUndefined();
    expect(state().scenario?.variants).toBeUndefined();
  });

  it('gives the figures of all scenarios without touching the run that is shown', () => {
    const { state, run } = opened(files);
    withVariants(state, run);
    run('run.step');
    run('run.step');
    const before = state();
    const length = before.run?.bundles.length;
    const all = figuresOfScenarios(state());
    expect(all.map((x) => x.name)).toEqual([
      undefined,
      ...((before.scenario as Scenario).variants ?? []).map((v) => v.name),
    ]);
    expect(state().run?.bundles.length).toBe(length);
    expect(state().position).toBe(before.position);
    expect(state().run).toBe(before.run);
    const [base, shown] = [all[0], all.find((x) => x.name === variant)];
    expect(base.figures?.reason).toBe('completed');
    expect(shown?.figures?.reason).toBe('completed');
    expect(base.figures?.time).toBe(time[0]);
    expect(shown?.figures?.time).toBe(time[1]);
    // The same figures as the run shown has at its end, base and variant alike.
    run('run.finish');
    expect(outcomeOf(state())).toEqual(base.figures);
    run('scenario.variant', { name: variant });
    run('run.finish');
    expect(outcomeOf(state())).toEqual(shown?.figures);
    // From the variant shown the base is the same, the list does not change.
    expect(figuresOf(state()).map(([name]) => name)).toEqual(all.map((x) => x.name));
  });

  it('has no figures where a person chooses what fires, and none for a loaded stream', () => {
    const { state, run } = opened(files);
    withVariants(state, run);
    const scenario = state().scenario as Scenario;
    run('scenario.set', { scenario: { ...scenario, policy: { name: 'manual' } } });
    expect(figuresOf(state()).every(([, figures]) => figures === undefined)).toBe(true);
  });
});

describe('the scenarios of the interview (M-3)', () => {
  const c1 = () => {
    const x = opened([...B1, 'druckfertigung.interview.json']);
    const { interview, net, scenario } = x.state();
    return {
      ...x,
      interview: interview as NonNullable<typeof interview>,
      net: net as NonNullable<AppState['net']>,
      scenario: scenario as Scenario,
    };
  };

  it('puts both scenarios of C1 into the enrichment, with the ids of the assumptions and their source', () => {
    const { interview, net, scenario, state } = c1();
    const enrichment = enrichmentFromInterview(interview, net, scenario, state());
    expect(enrichment.variants).toEqual([
      {
        name: 'Dritter Drucker',
        note: 'Was wäre, wenn wir einen dritten Drucker anschaffen?',
        changes: [{ assumption: 'count:r_drucker', value: 3 }],
        source: 'Was wäre, wenn wir einen dritten Drucker anschaffen?',
      },
      {
        name: 'Doppelte Last',
        note: 'Und wenn morgens doppelt so viele Aufträge da liegen?',
        changes: [{ assumption: 'cases:p_eingang', value: 8 }],
        source: 'Und wenn morgens doppelt so viele Aufträge da liegen?',
      },
    ]);
    // The assumptions the net will have: the printers are there now, with the number the interview says.
    const offered = assumptionsAfter(state(), enrichment);
    expect(offered.find((a) => assumptionId(a) === 'count:r_drucker')).toMatchObject({
      value: 2,
      name: 'Drucker',
    });
    expect(offered.find((a) => assumptionId(a) === 'cases:p_eingang')).toMatchObject({ value: 4 });
    // Without a words of the person the source says where it comes from.
    const quiet = withAnswer(interview, '3.4a:2', {
      text: 'Doppelte Last',
      changes: [{ assumption: 'cases:p_eingang', value: 8 }],
    });
    expect(enrichmentFromInterview(quiet, net, scenario, state()).variants?.[1]).toMatchObject({
      source: 'Interview 3.4',
    });
  });

  it('writes them to the scenario when confirmed, and "Dritter Drucker" runs with three printers', () => {
    const { interview, net, scenario, state, run } = c1();
    const enrichment = enrichmentFromInterview(interview, net, scenario, state());
    const id = run('change.propose', { target: 'net', content: enrichment, note: 'Interview' });
    run('change.confirm', { id });
    expect(state().scenario?.variants?.map((v) => v.name)).toEqual(['Dritter Drucker', 'Doppelte Last']);
    expect(state().scenario?.variants?.[0]).not.toHaveProperty('source');
    expect(value(state(), 'count:r_drucker')).toBe(2);
    run('scenario.variant', { name: 'Dritter Drucker' });
    expect(value(state(), 'count:r_drucker')).toBe(3);
    expect(state().run?.header.initialMarking.r_drucker).toBe(3);
    run('scenario.variant', { name: 'Doppelte Last' });
    expect(state().run?.header.initialMarking.p_eingang).toBe(8);
    // Of the figures of the three the one with more cases takes longer, the one with a printer more not longer.
    const [base, printers, load] = figuresOfScenarios(state()).map((x) => x.figures);
    expect(printers?.time).toBeLessThanOrEqual(base?.time ?? 0);
    expect(load?.time).toBeGreaterThan(base?.time ?? 0);
    expect(load?.entered).toBe(10);
  });

  it('leaves a change out whose assumption is gone, a scenario without a change or a name, and a doubled name', () => {
    const { interview, net, scenario, state } = c1();
    // The printers are no resource any more once nobody says there are some: count:r_drucker is gone.
    const { '2.3:t_druck': _, ...answers } = interview.answers;
    const stale = { ...interview, answers };
    expect(enrichmentFromInterview(stale, net, scenario, state()).variants?.map((v) => v.name)).toEqual([
      'Doppelte Last',
    ]);
    let more = withAnswer(interview, '3.4a:3', {
      text: 'Doppelte Last',
      changes: [{ assumption: 'cases:p_eingang', value: 9 }],
    });
    more = withAnswer(more, '3.4a:4', {
      text: 'Leer',
      changes: [{ assumption: 'count:r_gibt_es_nicht', value: 9 }],
    });
    more = withAnswer(more, '3.4a:5', { changes: [{ assumption: 'cases:p_eingang', value: 9 }] });
    expect(enrichmentFromInterview(more, net, scenario, state()).variants?.map((v) => v.name)).toEqual([
      'Dritter Drucker',
      'Doppelte Last',
    ]);
    // Only on a yes at 3.4.
    const no = withAnswer(interview, '3.4', { value: false });
    expect(enrichmentFromInterview(no, net, scenario, state()).variants).toBeUndefined();
  });

  it('is a proposal of its own where it holds only scenarios: J3 and the sorting hall', () => {
    const cases: [string[], Record<string, unknown>[], string][] = [
      [
        DATA,
        [{ text: 'Dritter Drucker', changes: [{ assumption: 'count:r_drucker', value: 3 }] }],
        'count:r_drucker',
      ],
      [
        HALL,
        [
          { text: 'Dritter Scanplatz', changes: [{ assumption: 'count:r_scanner', value: 4 }] },
          { text: 'Mehr Ankünfte', changes: [{ assumption: 'arrivals:p_ein', value: 14 }] },
        ],
        'count:r_scanner',
      ],
    ];
    for (const [files, scenarios, id] of cases) {
      const { state, run } = opened(files);
      let interview = withAnswer(emptyInterview(state().net as never), '3.4', { value: true });
      scenarios.forEach((answer, i) => {
        interview = withAnswer(interview, `3.4a:${i + 1}`, answer);
      });
      const enrichment = enrichmentFromInterview(
        interview,
        state().net as never,
        state().scenario as Scenario,
        state(),
      );
      expect(Object.keys(enrichment).sort()).toEqual(['format', 'net', 'variants', 'version']);
      expect(enrichment.variants?.[0].source).toBe('Interview 3.4');
      const change = run('change.propose', { target: 'net', content: enrichment, note: 'Interview' });
      const net = state().net;
      run('change.confirm', { id: change });
      // The net is the same; the scenario has the variants, a variant of the same name is replaced.
      expect(state().net).toEqual(net);
      expect(state().scenario?.variants?.map((v) => v.name)).toEqual(scenarios.map((s) => s.text));
      run('scenario.variant', { name: scenarios[0].text as string });
      expect(value(state(), id)).toBe((scenarios[0].changes as { value: number }[])[0].value);
      if (files === DATA) expect(markingOf(state()).r_drucker).toHaveLength(3);
    }
  });

  it('leaves variants of other names in the scenario when an enrichment brings its own', () => {
    const { state, run } = opened(HALL);
    const enrichment: Enrichment = {
      format: 'enrichment',
      version: 1,
      net: 'sortierung',
      variants: [{ name: 'Vier Scanplätze', changes: [{ assumption: 'count:r_scanner', value: 4 }] }],
    };
    run('change.confirm', { id: run('change.propose', { target: 'net', content: enrichment, note: 'x' }) });
    expect(state().scenario?.variants?.map((v) => v.name)).toEqual(['Dritter Scanplatz', 'Vier Scanplätze']);
  });
});
