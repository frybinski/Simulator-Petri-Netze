import '@petri/kernel-pt';
import { createHash } from 'node:crypto';
import {
  type AppState,
  applyCaseData,
  type CaseData,
  caseDataContext,
  caseDataFrom,
  caseDataProposal,
  convert,
  createApp,
  elementsOf,
  emptyInterview,
  figuresOfScenarios,
  interviewConversion,
  outcomeOf,
  proposalReport,
  scenariosOf,
  withAnswer,
} from '@petri/commands';
import {
  askCaseData,
  type CaseDataAnswer,
  type CaseDataInput,
  caseDataRequest,
  checkCaseData,
  type FetchLike,
  llms,
  ProposalFile,
  TEMPLATE_DATA,
} from '@petri/copilot';
import { createRun } from '@petri/engine';
import { checkJsonNet } from '@petri/json-data';
import { prepareJsonKernel } from '@petri/kernel-json';
import { analyzeRoles, isJsonNet, type Net, netHash, violation } from '@petri/model';
import type { Scenario } from '@petri/scenario';
import { describe, expect, it } from 'vitest';
import { commandsFor } from '../packages/web/src/store.ts';
import { HALL_ANSWER, PRINT_SHOP, RECLAIM, RECLAIM_STEPS } from './data-answers.ts';
import { jsonnetWasm, readExample, readFixture } from './examples.ts';

await prepareJsonKernel(jsonnetWasm());

// Every answer below is written by hand after the template `case-data`, version 1. No call to a real language
// model was made: these tests show that the tool checks and applies such an answer, not that a model gives one.
const B1 = [
  'druckfertigung.wfn',
  'druckfertigung.scenario.json',
  'druckfertigung.language.json',
  'druckfertigung.mapping.json',
  'druckfertigung.interview.json',
];
const HALL = ['sortierung.json', 'sortierung.scenario.json'];

function opened(files: string[]) {
  const app = createApp();
  const run = (name: string, args?: unknown) => app.dispatch({ name, args });
  for (const file of files) for (const command of commandsFor(file, readExample(file))) app.dispatch(command);
  return { app, run, state: (): AppState => app.getState() };
}

/** The sorting hall with a short interview, as a person would have typed it. */
function hall() {
  const x = opened(HALL);
  const net = x.state().net as Net;
  let interview = emptyInterview(net);
  interview = withAnswer(interview, '2.2:p_ein', { text: 'Pakete mit Ziel und Gewicht.' });
  interview = withAnswer(interview, '2.5:p_sortiert', {
    text: 'Expresspakete gehen an das Expresstor, alle anderen je nach Ziel an Tor 1 oder Tor 2.',
  });
  x.run('interview.set', { interview });
  return x;
}

const EXAMPLES = [
  { area: 'print shop with its interview', open: () => opened(B1), answer: PRINT_SHOP },
  { area: 'sorting hall with a short interview', open: hall, answer: HALL_ANSWER },
];

const noFetch: FetchLike = () => Promise.reject(new Error('no call must be made'));

/** The input of the template for a state, as the page builds it. */
const inputOf = (state: AppState): CaseDataInput => ({
  ...caseDataContext(state),
  language: 'de',
  model: 'm',
});

/** What the page does with an answer: the request from the state, the call through `recorded`, the check. */
const answered = (state: AppState, text: string) =>
  askCaseData(
    inputOf(state),
    llms.get('recorded'),
    { address: '', fetch: noFetch, timeoutMs: 1000, answers: [text] },
    'recorded',
  );

/** The content to propose from a reply that was kept. */
async function contentOf(state: AppState, answer: CaseDataAnswer) {
  const reply = await answered(state, JSON.stringify(answer));
  if (!reply.ok) throw new Error(`reply failed: ${reply.reason} ${reply.detail ?? ''}`);
  return { reply, content: caseDataProposal(state, caseDataFrom(reply.kept)) };
}

/** The JSON net and scenario that "JSON-Netz bilden" gives, for a state of a simple net. */
const jsonOf = (state: AppState) =>
  convert(state.net as Net, state.scenario as Scenario, interviewConversion(state));

describe.each(EXAMPLES)('data and rules for the cases: $area', ({ open, answer }) => {
  it('keeps every entry of a good answer, with its quote as the source', async () => {
    const { state } = open();
    const { reply, content } = await contentOf(state(), answer);
    expect(reply.discarded).toEqual([]);
    expect(reply.missing).toEqual(answer.missing);
    const data = 'data' in content ? content.data : (content as CaseData);
    expect(data?.fields.map((f) => f.name)).toEqual(answer.fields.map((f) => f.name));
    // The words go to `source`; a value that is no estimate has no `estimated`.
    expect(data?.fields[0]).toMatchObject({ source: answer.fields[0].quote });
    expect(data?.guards.find((g) => g.estimated)).toBeUndefined();
  });

  it('is proposed as a conversion with the data, and the run ends with every case at the end', async () => {
    const x = open();
    const { content } = await contentOf(x.state(), answer);
    expect(content).toMatchObject({ format: 'conversion', to: 'json-net', data: { format: 'case-data' } });
    const id = x.run('change.propose', { target: 'net', content, note: 'Daten' });
    x.run('change.confirm', { id });
    const net = x.state().net as Net;
    expect(isJsonNet(net)).toBe(true);
    expect(checkJsonNet(net)).toEqual([]);
    x.run('run.finish');
    const figures = outcomeOf(x.state());
    expect(figures?.reason).toBe('completed');
    expect(figures?.left).toBe(figures?.entered);
    expect(x.state().run?.failures()).toEqual([]);
    // Undo brings the simple net back (FC-46).
    x.run('undo');
    expect(isJsonNet(x.state().net as Net)).toBe(false);
  });

  it('describes the net after "JSON-Netz bilden" for a simple net, and says what it reads and writes', () => {
    const x = open();
    const context = caseDataContext(x.state());
    const { net } = jsonOf(x.state());
    expect(context.steps.map((s) => s.id)).toEqual(net.transitions.map((t) => t.id));
    expect(context.net.id).toBe(net.id);
    // A step reads and writes the places of the case, not its resources.
    for (const step of context.steps) expect(step.reads.length + step.writes.length).toBeGreaterThan(0);
    expect(context.branches.every((b) => b.steps.length > 1)).toBe(true);
  });
});

describe('B1 with C1: the proposal of the print shop (row C4)', () => {
  /** The print shop with the data confirmed. */
  async function confirmed() {
    const x = opened(B1);
    const { content } = await contentOf(x.state(), PRINT_SHOP);
    const id = x.run('change.propose', { target: 'net', content });
    x.run('change.confirm', { id });
    x.run('run.finish');
    return x;
  }
  const starts = (state: AppState, transition: string) =>
    (state.run?.bundles ?? []).flatMap((bundle) =>
      bundle.events.flatMap((e) =>
        e.type === 'start' && e.transition === transition ? [{ bundle, e }] : [],
      ),
    );

  it('ends with all six cases in the end place and no failed expression', async () => {
    const x = await confirmed();
    const state = x.state();
    expect(state.run?.failures()).toEqual([]);
    const marking = state.run?.marking() as Record<string, { fehldrucke: number }[]>;
    expect(marking.p_gut).toHaveLength(6);
    for (const place of ['p_eingang', 'p_wartet', 'p_gedruckt', 'p_entnommen'])
      expect(marking[place]).toHaveLength(0);
  });

  it('sends back as many parts as the cases say, and prints as long as the data says', async () => {
    const x = await confirmed();
    const state = x.state();
    const marking = state.run?.marking() as Record<string, { fehldrucke: number; drucke: number }[]>;
    // The cases get the values in turn: of six, the fifth is the one with a repeat.
    const repeats = marking.p_gut.reduce((sum, c) => sum + c.fehldrucke, 0);
    expect(repeats).toBe(1);
    expect(starts(state, 't_fehl')).toHaveLength(repeats);
    expect(starts(state, 't_druck')).toHaveLength(6 + repeats);
    for (const { bundle, e } of starts(state, 't_druck')) {
      const duration = (e as { until?: number }).until;
      const { case: c } = (e as { binding?: { case: { druckzeit: number } } }).binding ?? {
        case: { druckzeit: Number.NaN },
      };
      expect((duration as number) - bundle.time).toBe(c.druckzeit);
    }
  });

  it('still computes the scenarios of C1, and their copied cases carry data', async () => {
    const x = await confirmed();
    const figures = figuresOfScenarios(x.state());
    expect(figures.map((f) => f.name)).toEqual([undefined, 'Dritter Drucker', 'Doppelte Last']);
    expect(figures.map((f) => f.figures?.reason)).toEqual(['completed', 'completed', 'completed']);
    expect(figures.map((f) => [f.figures?.left, f.figures?.entered])).toEqual([
      [6, 6],
      [6, 6],
      [10, 10],
    ]);
    const doubled = scenariosOf(x.state())[2].scenario.initialMarking?.p_eingang as Record<string, unknown>[];
    expect(doubled).toHaveLength(8);
    for (const document of doubled)
      expect(Object.keys(document).sort()).toEqual(['case_id', 'drucke', 'druckzeit', 'fehldrucke']);
    // The copies do not share the number of the case they are copied from, nor one of an arrival.
    const arriving = (scenariosOf(x.state())[2].scenario.arrivals ?? []).flatMap(
      (a) => a.documents as Record<string, unknown>[],
    );
    expect([...doubled, ...arriving].map((d) => d.case_id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it('gives the values to the documents in turn: initial marking first, then the arrivals in the order listed', () => {
    const { net, scenario } = jsonOf(opened(B1).state());
    const data = caseDataFrom({
      fields: [{ name: 'zeit', type: 'integer', values: [10, 20, 30], quote: 'q', estimated: false }],
      guards: [],
      updates: [],
      delays: [],
    });
    const after = applyCaseData(net, scenario, data).scenario;
    const zeit = (documents: unknown) => (documents as { zeit: number }[]).map((d) => d.zeit);
    expect(zeit(after.initialMarking?.p_eingang)).toEqual([10, 20, 30, 10]);
    // C1 says two cases arriving, one at time 3 and one at time 6: the fifth and the sixth case.
    expect(after.arrivals?.map((a) => zeit(a.documents))).toEqual([[20], [30]]);
    // The input is not touched.
    expect(scenario.initialMarking?.p_eingang).toEqual([{}, {}, {}, {}]);
  });

  it('reports a trial run, and the figures that the data does not change are the same without it', async () => {
    const x = opened(B1);
    const { content } = await contentOf(x.state(), PRINT_SHOP);
    expect(proposalReport(x.state(), content)).toMatchObject({
      reason: 'completed',
      entered: 6,
      left: 6,
      failed: 0,
      lost: [],
      branches: [{ place: 'p_entnommen', steps: ['t_fehl', 't_gut'] }],
    });
    // A change that does not replace the net has no report.
    expect(proposalReport(x.state(), { format: 'enrichment' })).toBeUndefined();
  });

  it('says which scenario loses a change once a duration is an expression (FC-43)', async () => {
    const x = opened(B1);
    const scenario = x.state().scenario as Scenario;
    x.run('scenario.set', {
      scenario: {
        ...scenario,
        variants: [
          ...(scenario.variants ?? []),
          { name: 'Kurzer Druck', changes: [{ assumption: 'delay:t_druck', value: 4 }] },
        ],
      },
    });
    const { reply, content } = await contentOf(x.state(), PRINT_SHOP);
    const id = x.run('change.propose', { target: 'net', content });
    expect(proposalReport(x.state(), id)?.lost).toEqual([
      { variant: 'Kurzer Druck', assumption: 'delay:t_druck' },
    ]);
    // Without the delay the scenario keeps its change.
    const without = caseDataProposal(x.state(), caseDataFrom({ ...reply.kept, delays: [] }));
    expect(proposalReport(x.state(), without)?.lost).toEqual([]);
  });
});

describe('sorting hall: every parcel leaves through the gate its data names', () => {
  it('sorts by destination and express, and ends with all parcels loaded', async () => {
    const x = hall();
    const { content } = await contentOf(x.state(), HALL_ANSWER);
    const id = x.run('change.propose', { target: 'net', content });
    x.run('change.confirm', { id });
    x.run('run.finish');
    const state = x.state();
    expect(outcomeOf(state)).toMatchObject({ reason: 'completed', left: 8, entered: 8 });
    expect(state.run?.failures()).toEqual([]);
    const loaded = state.run?.marking().p_verladen as { ziel: string; express: boolean }[];
    expect(loaded).toHaveLength(8);
    const gate = (transition: string) =>
      (state.run?.bundles ?? []).flatMap((b) =>
        b.events.flatMap((e) =>
          e.type === 'start' && e.transition === transition
            ? [(e as unknown as { binding: { case: { ziel: string; express: boolean } } }).binding.case]
            : [],
        ),
      );
    // The eight parcels: the fourth and the eighth are express, the destination alternates.
    expect(gate('t_tor_x').map((c) => c.express)).toEqual([true, true]);
    expect(gate('t_tor_a').every((c) => !c.express && c.ziel === 'A')).toBe(true);
    expect(gate('t_tor_b').every((c) => !c.express && c.ziel === 'B')).toBe(true);
    expect([gate('t_tor_a').length, gate('t_tor_b').length, gate('t_tor_x').length]).toEqual([4, 2, 2]);
  });

  it('proposes the data alone for a net that is a JSON net already, and undo returns the JSON net', async () => {
    const x = hall();
    x.run('change.propose', { target: 'net', content: interviewConversion(x.state()) });
    x.run('change.confirm', { id: 'c1' });
    const json = x.state();
    expect(isJsonNet(json.net as Net)).toBe(true);
    const { content } = await contentOf(json, HALL_ANSWER);
    expect(content).toMatchObject({ format: 'case-data' });
    const id = x.run('change.propose', { target: 'net', content });
    expect(proposalReport(x.state(), id)).toMatchObject({
      reason: 'completed',
      left: 8,
      entered: 8,
      failed: 0,
    });
    x.run('change.confirm', { id });
    x.run('run.finish');
    expect(outcomeOf(x.state())).toMatchObject({ reason: 'completed', left: 8 });
    x.run('undo');
    expect(x.state().net?.places.find((p) => p.id === 'p_ein')?.schema).toEqual({ type: 'array' });
  });
});

describe('the check of an answer (FC-11, FC-12)', () => {
  const setup = (open: () => { state: () => AppState }, answer: CaseDataAnswer) => ({
    input: inputOf(open().state()),
    answer,
  });
  const examples = [
    { area: 'print shop', ...setup(() => opened(B1), PRINT_SHOP) },
    { area: 'sorting hall', ...setup(hall, HALL_ANSWER) },
  ];

  it.each(examples)(
    'rejects the whole answer for a step that is not in the net: $area',
    ({ input, answer }) => {
      const bad = {
        ...answer,
        guards: [...answer.guards, { ...answer.guards[0], transition: 't_nirgends' }],
      };
      expect(checkCaseData(bad, input)).toEqual({ unknown: 't_nirgends' });
    },
  );

  it.each(examples)(
    'discards an entry whose quote is not in its source, and what rests on it: $area',
    ({ input, answer }) => {
      const name = answer.fields[0].name;
      const bad = {
        ...answer,
        fields: [{ ...answer.fields[0], quote: 'steht nirgends' }, ...answer.fields.slice(1)],
      };
      const checked = checkCaseData(bad, input);
      if ('unknown' in checked) throw new Error('unexpected');
      expect(checked.discarded[0]).toMatchObject({ part: 'fields', reason: 'quote' });
      expect(checked.kept.fields.map((f) => f.name)).not.toContain(name);
      // A rule that reads the discarded field goes with it.
      const uses = [...answer.guards, ...answer.updates, ...answer.delays].filter(
        (e) => e.expression.includes(`case.${name}`) || ('field' in e && e.field === name),
      ).length;
      expect(checked.discarded.filter((d) => d.reason === 'field')).toHaveLength(uses);
      expect(uses).toBeGreaterThan(0);
    },
  );

  it.each(examples)(
    'discards a value that does not read as its type, a bad name and a name twice: $area',
    ({ input, answer }) => {
      const [first] = answer.fields;
      const named = (name: string, values = first.values, type = first.type) => ({
        ...first,
        name,
        values,
        type,
      });
      const checked = checkCaseData(
        {
          ...answer,
          guards: [],
          updates: [],
          delays: [],
          fields: [
            named('gut', ['1.5'], 'integer'),
            named('1abc'),
            named('if'),
            named('ok'),
            named('ok'),
            named('flag', ['yes'], 'boolean'),
            named('nichts', []),
          ],
        },
        input,
      );
      if ('unknown' in checked) throw new Error('unexpected');
      expect(checked.discarded.map((d) => d.reason)).toEqual([
        'value',
        'name',
        'name',
        'name',
        'value',
        'value',
      ]);
      expect(checked.kept.fields.map((f) => f.name)).toEqual(['ok']);
    },
  );

  it.each(examples)('reads the values by the type of the field: $area', ({ input }) => {
    const [part] = [{ ...PRINT_SHOP.fields[0], quote: PRINT_SHOP.fields[0].quote }];
    const read = (type: 'integer' | 'number' | 'string' | 'boolean', values: string[]) => {
      const checked = checkCaseData(
        {
          ...PRINT_SHOP,
          fields: [{ ...part, name: 'x', type, values, quote: input.net.id, from: 'net' }],
          guards: [],
          updates: [],
          delays: [],
        },
        input,
      );
      if ('unknown' in checked) throw new Error('unexpected');
      return checked.kept.fields[0]?.values;
    };
    expect(read('integer', ['3', '-2'])).toEqual([3, -2]);
    expect(read('number', ['2.5'])).toEqual([2.5]);
    expect(read('boolean', ['true', 'false'])).toEqual([true, false]);
    expect(read('string', ['blau', '7'])).toEqual(['blau', '7']);
  });

  it.each(examples)(
    'discards an expression that loads something, and a rule twice for one step: $area',
    ({ input, answer }) => {
      const rule = answer.guards[0];
      const checked = checkCaseData(
        {
          ...answer,
          guards: [
            { ...rule, expression: 'import "x.libsonnet"' },
            { ...rule, expression: 'importstr "a"' },
            rule,
            rule,
          ],
          updates: [],
          delays: [],
        },
        input,
      );
      if ('unknown' in checked) throw new Error('unexpected');
      expect(checked.discarded.map((d) => d.reason)).toEqual(['expression', 'expression', 'name']);
      expect(checked.kept.guards).toHaveLength(1);
    },
  );

  it('reads quotes from the net as well, and not across two answers of the interview', () => {
    const { input } = examples[0];
    const across = checkCaseData(
      {
        ...PRINT_SHOP,
        guards: [],
        updates: [],
        delays: [],
        fields: [{ ...PRINT_SHOP.fields[2], name: 'x', quote: 'Prüfung. Wir haben', from: 'interview' }],
      },
      input,
    );
    if ('unknown' in across) throw new Error('unexpected');
    expect(across.discarded.map((d) => d.reason)).toEqual(['quote']);
    expect(checkCaseData({ ...PRINT_SHOP, guards: [], updates: [], delays: [] }, input)).toMatchObject({
      discarded: [],
    });
  });

  it('fails the call for an answer that is no JSON, does not follow the schema or names a step that is not there', async () => {
    const { state } = opened(B1);
    expect(await answered(state(), 'kein JSON')).toMatchObject({ ok: false, reason: 'badResponse' });
    expect(await answered(state(), '{"note":"x"}')).toMatchObject({ ok: false, reason: 'badResponse' });
    const unknown = { ...PRINT_SHOP, delays: [{ ...PRINT_SHOP.delays[0], transition: 't_x' }] };
    expect(await answered(state(), JSON.stringify(unknown))).toMatchObject({
      ok: false,
      reason: 'unknownAssumption',
      detail: "'t_x'",
    });
    // The answer may stand in a fence, as a model without a schema writes it.
    const fenced = `Hier:\n\`\`\`json\n${JSON.stringify(PRINT_SHOP)}\n\`\`\``;
    expect(await answered(state(), fenced)).toMatchObject({ ok: true });
  });
});

describe('what the tool refuses to build (FC-42)', () => {
  /** The JSON net and scenario of each example, and a rule that fits it, to be broken in one place. */
  const bases = [
    {
      area: 'print shop',
      simple: () => opened(B1).state().net as Net,
      made: () => jsonOf(opened(B1).state()),
      data: caseDataFrom({
        fields: [{ name: 'n', type: 'integer', values: [1], quote: 'q', estimated: false }],
        guards: [],
        updates: [],
        delays: [],
      }),
      step: 't_gut',
      entry: 'p_wartet',
      slow: 't_druck',
      first: 'p_eingang',
      beginning: 't_eingang',
    },
    {
      area: 'sorting hall',
      simple: () => hall().state().net as Net,
      made: () => jsonOf(hall().state()),
      data: caseDataFrom({
        fields: [{ name: 'n', type: 'integer', values: [1], quote: 'q', estimated: false }],
        guards: [],
        updates: [],
        delays: [],
      }),
      step: 't_zu_a',
      entry: 'p_gescannt',
      slow: 't_scan',
      first: 'p_ein',
      beginning: 't_scan',
    },
  ];

  it.each(bases)(
    'puts the case on the arcs and the duration in the expression: $area',
    ({ made, slow, first, beginning }) => {
      const { net, scenario } = made();
      const data = caseDataFrom({
        fields: [{ name: 'w', type: 'integer', values: [3, 5], quote: 'q', estimated: false }],
        guards: [],
        updates: [
          { transition: beginning, field: 'w', expression: 'case.w + 1', quote: 'q', estimated: false },
        ],
        delays: [{ transition: slow, expression: 'case.w', quote: 'q', estimated: false }],
      });
      const after = applyCaseData(net, scenario, data);
      const arcsOf = (n: Net, transition: string) =>
        n.arcs.filter((a) => a.source === transition || a.target === transition);
      // The case input binds `case`; the output carries the updated case as `next`. The resource the step
      // takes and gives back goes through it under the id of its place, and each of its documents has a name.
      const values = arcsOf(after.net, beginning).map((a) => [a.source, a.target, a.filter?.value]);
      expect(values).toContainEqual([first, beginning, 'case']);
      expect(values.filter(([, , value]) => value === 'next')).toHaveLength(1);
      const resource = arcsOf(net, beginning).find((a) => a.source.startsWith('r_'))?.source as string;
      expect(values).toContainEqual([resource, beginning, resource]);
      expect(values).toContainEqual([beginning, resource, resource]);
      const label = net.places.find((p) => p.id === resource)?.label;
      const tokens = after.scenario.initialMarking?.[resource] as { name: string }[];
      expect(tokens.map((t) => t.name)).toEqual(tokens.map((_, i) => `${label} ${i + 1}`));
      expect(after.net.transitions.find((t) => t.id === beginning)?.inscription?.outputs).toEqual({
        next: 'case + { w: (case.w + 1) }',
      });
      // The expression decides: neither the delay of the net nor the one of the scenario is left for that step.
      const slowed = after.net.transitions.find((t) => t.id === slow);
      expect(slowed?.delay).toBeUndefined();
      expect(slowed?.inscription?.delay).toBe('case.w');
      expect(after.scenario.delays?.[slow]).toBeUndefined();
      // The run takes as long as the case says.
      const run = createRun(after.net, after.scenario);
      for (let i = 0; i < 2000 && run.step(); i++);
      const durations = run.bundles.flatMap((b) =>
        b.events.flatMap((e) =>
          e.type === 'start' && e.transition === slow
            ? [[(e.until as number) - b.time, (e.binding as { case: { w: number } }).case.w]]
            : [],
        ),
      );
      expect(durations.length).toBeGreaterThan(0);
      for (const [took, said] of durations) expect(took).toBe(said);
      expect(run.end()?.reason).toBe('completed');
    },
  );

  it('counts the documents of the net on their own, from 0, and leaves a field a document has', () => {
    const { net, scenario } = jsonOf(hall().state());
    const own = {
      ...net,
      places: net.places.map((p) =>
        p.id === 'p_ein' ? { ...p, marking: [{ ziel: 'X' }, {}], initialTokens: 2 } : p,
      ),
    };
    const { initialMarking: _, ...rest } = scenario;
    const data = caseDataFrom({
      fields: [{ name: 'ziel', type: 'string', values: ['A', 'B'], quote: 'q', estimated: false }],
      guards: [],
      updates: [],
      delays: [],
    });
    const after = applyCaseData(own, rest, data);
    expect(after.net.places.find((p) => p.id === 'p_ein')?.marking).toEqual([
      { case_id: 1, ziel: 'X' },
      { case_id: 2, ziel: 'B' },
    ]);
    // The values of the arrivals are counted from 0 again: the documents of the net are no part of the
    // scenario. Their numbers go on after those of the net, which start the run here.
    const arriving = (after.scenario.arrivals ?? []).flatMap(
      (a) => a.documents as { ziel: string; case_id: number }[],
    );
    expect(arriving[0].ziel).toBe('A');
    expect(arriving.map((d) => d.case_id)).toEqual(arriving.map((_, i) => i + 3));
  });

  it.each(bases)('refuses what cannot be built, and says why: $area', ({ made, data, step }) => {
    const { net, scenario } = made();
    const apply = (patch: Partial<CaseData>) => () => applyCaseData(net, scenario, { ...data, ...patch });
    const field = data.fields[0];
    const rule = { transition: step, expression: 'case.n > 0' };
    expect(apply({})).not.toThrow();
    expect(apply({ guards: [{ ...rule, transition: 't_nirgends' }] })).toThrow(
      /unknown transition 't_nirgends'/,
    );
    expect(apply({ fields: [{ ...field, name: 'if' }] })).toThrow(/'if' is no name for a field/);
    expect(apply({ fields: [{ ...field, name: 'a b' }] })).toThrow(/no name for a field/);
    expect(apply({ fields: [field, field] })).toThrow(/field 'n' is there twice/);
    expect(apply({ fields: [{ ...field, values: [1.5] }] })).toThrow(/1.5 is no integer/);
    expect(apply({ fields: [{ ...field, type: 'boolean', values: ['x'] }] })).toThrow(/is no boolean/);
    expect(apply({ updates: [{ transition: step, field: 'm', expression: '1' }] })).toThrow(
      /unknown field 'm'/,
    );
    expect(apply({ guards: [rule, rule] })).toThrow(/two guards for/);
    expect(apply({ delays: [rule, rule] })).toThrow(/two delays for/);
    for (const word of ['import', 'importstr', 'importbin'])
      expect(apply({ guards: [{ ...rule, expression: `${word} "x"` }] })).toThrow(
        /loads something from outside/,
      );
    expect(() => applyCaseData(net, scenario, { format: 'case-data', version: 1 })).toThrow(/^case-data: /);
  });

  it.each(bases)(
    'refuses a net that is no JSON net, and a step that would create cases: $area',
    ({ made, simple, data, entry }) => {
      const { net, scenario } = made();
      expect(() => applyCaseData(simple(), scenario, data)).toThrow(/the net is no JSON net/);
      // A step with an output into the case and no input from it creates cases.
      const withoutInput = {
        ...net,
        transitions: [...net.transitions, { id: 't_neu', inscription: {} }],
        arcs: [...net.arcs, { source: 't_neu', target: entry, weight: 1, filter: { path: '$' } }],
      };
      expect(() => applyCaseData(withoutInput, scenario, data)).toThrow(/creating cases is not supported/);
    },
  );

  it('refuses a syntactically wrong expression at change.propose, with the reason (FB-60)', async () => {
    const x = opened(B1);
    const { reply } = await contentOf(x.state(), PRINT_SHOP);
    const bad = { ...reply.kept, guards: [{ ...reply.kept.guards[0], expression: 'case.drucke <=' }] };
    const content = caseDataProposal(x.state(), caseDataFrom(bad));
    expect(() => x.run('change.propose', { target: 'net', content })).toThrow(/cannot be translated/);
    expect(x.state().changeSets).toEqual([]);
  });

  it('refuses an expression that loads something at change.propose as well', async () => {
    const x = opened(B1);
    const { reply } = await contentOf(x.state(), PRINT_SHOP);
    const bad = { ...reply.kept, delays: [{ ...reply.kept.delays[0], expression: 'import "a.libsonnet"' }] };
    const content = caseDataProposal(x.state(), caseDataFrom(bad));
    expect(() => x.run('change.propose', { target: 'net', content })).toThrow(/loads something from outside/);
  });
});

describe('a net that has rules of its own', () => {
  it('is refused with the reason, and applying data twice is not: the names of the tool stay', () => {
    // J3 reads its documents as `auftrag` and `teil`; renaming the arcs would break its expressions.
    const j3 = opened(['druckerei-daten.json', 'druckerei-daten.scenario.json']).state();
    const data = caseDataFrom({
      fields: [{ name: 'n', type: 'integer', values: [1], quote: 'q', estimated: false }],
      guards: [],
      updates: [],
      delays: [],
    });
    expect(() => applyCaseData(j3.net as Net, j3.scenario as Scenario, data)).toThrow(
      /names its documents already \('auftrag'\)/,
    );
    for (const open of [() => opened(B1), hall]) {
      const { net, scenario } = jsonOf(open().state());
      const once = applyCaseData(net, scenario, data);
      expect(applyCaseData(once.net, once.scenario, data)).toEqual(once);
    }
  });
});

// Two areas with a split and a join: an order that is packed and invoiced (B4), and a patient who is sent
// to the laboratory and to the X-ray, written here.
const CLINIC = `start p_auf "Patient aufgenommen"
place p_l "Labor offen"
place p_r "Röntgen offen"
place p_lf "Labor fertig"
place p_rf "Röntgen fertig"
end p_b "Befund fertig"

t_teilen "Untersuchungen anordnen" : p_auf -> p_l, p_r
t_labor "Labor" : p_l -> p_lf
t_roentgen "Röntgen" : p_r -> p_rf
t_befund "Befund schreiben" : p_lf, p_rf -> p_b
`;
const JOINS = [
  {
    area: 'order (B4)',
    open: () => opened(['nebenlaeufigkeit.wfn']),
    split: 't_s',
    one: 't_x',
    other: 't_y',
    join: 't_j',
    end: 'p_6',
  },
  {
    area: 'clinic',
    open: () => {
      const app = createApp();
      for (const command of commandsFor('klinik.wfn', CLINIC)) app.dispatch(command);
      return { state: (): AppState => app.getState() };
    },
    split: 't_teilen',
    one: 't_labor',
    other: 't_roentgen',
    join: 't_befund',
    end: 'p_b',
  },
];

describe.each(JOINS)('a join brings the parts of one case together: $area', (net) => {
  const said = { quote: 'q', estimated: false };
  const field = (
    name: string,
    type: 'integer' | 'boolean' | 'string',
    values: (number | boolean | string)[],
  ) => ({
    name,
    type,
    values,
    ...said,
  });
  const update = (transition: string, name: string, expression: string) => ({
    transition,
    field: name,
    expression,
    ...said,
  });
  /** Five cases under the random policy, with the data applied to the JSON net. */
  const built = (data: CaseData, seed = 1) => {
    const state = net.open().state();
    return convert(
      state.net as Net,
      { ...(state.scenario as Scenario), cases: 5, seed, policy: { name: 'random' } },
      { format: 'conversion', to: 'json-net', data },
    );
  };
  const ended = ({ net: made, scenario }: { net: Net; scenario: Scenario }) => {
    const run = createRun(made, scenario);
    for (let i = 0; i < 500 && run.step(); i++);
    expect(run.end()?.reason).toBe('completed');
    expect(run.failures()).toEqual([]);
    return run.marking()[net.end] as Record<string, unknown>[];
  };
  const inscription = (made: Net) => made.transitions.find((t) => t.id === net.join)?.inscription;

  it('takes each field from the branch that changes it, and never mixes two cases', () => {
    const data = caseDataFrom({
      fields: [
        field('nr', 'integer', [10, 20, 30, 40, 50]),
        field('eins', 'boolean', [false]),
        field('zwei', 'boolean', [false]),
        field('stand', 'string', ['neu']),
      ],
      guards: [],
      updates: [
        update(net.split, 'stand', '"geteilt"'),
        update(net.one, 'eins', 'true'),
        update(net.other, 'zwei', 'true'),
      ],
      delays: [],
    });
    expect(inscription(built(data).net)).toEqual({
      // `eins` is with the first part already; `stand` was set before the split and is the same in both.
      preface: 'local case = part1 + { zwei: part2.zwei };',
      outputs: { next: 'case' },
      guard: 'part1.case_id == part2.case_id',
    });
    for (const seed of [1, 2, 3]) {
      const done = ended(built(data, seed));
      expect(done.map((d) => d.case_id).sort()).toEqual([1, 2, 3, 4, 5]);
      for (const d of done)
        expect(d).toEqual({
          case_id: d.case_id,
          nr: (d.case_id as number) * 10,
          eins: true,
          zwei: true,
          stand: 'geteilt',
        });
    }
  });

  it('lets the first branch win where both change a field, and keeps a rule said for the join', () => {
    const data = caseDataFrom({
      fields: [field('stand', 'string', ['neu']), field('nr', 'integer', [1])],
      guards: [{ transition: net.join, expression: 'case.nr > 0', ...said }],
      updates: [
        update(net.one, 'stand', '"eins"'),
        update(net.other, 'stand', '"zwei"'),
        update(net.join, 'nr', 'case.nr + 1'),
      ],
      delays: [],
    });
    const made = built(data);
    expect(inscription(made.net)).toEqual({
      preface: 'local case = part1;',
      outputs: { next: 'case + { nr: (case.nr + 1) }' },
      guard: 'part1.case_id == part2.case_id && (case.nr > 0)',
    });
    expect(ended(made).map((d) => [d.stand, d.nr])).toEqual(Array.from({ length: 5 }, () => ['eins', 2]));
  });

  it('applies the same data twice to the same net', () => {
    const data = caseDataFrom({
      fields: [field('zwei', 'boolean', [false])],
      guards: [],
      updates: [update(net.other, 'zwei', 'true')],
      delays: [],
    });
    const once = built(data);
    expect(applyCaseData(once.net, once.scenario, data)).toEqual(once);
  });
});

describe.each([
  {
    area: 'print shop',
    open: () => opened(B1),
    step: 't_druck',
    place: 'r_drucker',
    elsewhere: 't_entnahme',
    third: 1,
  },
  { area: 'sorting hall', open: hall, step: 't_scan', place: 'r_scanner', elsewhere: 't_sort', third: 1 },
])('resources have names a rule can read (FC-41): $area', ({ open, step, place, elsewhere, third }) => {
  // The quote is the name of the net: it stands in what the template is told of the net.
  const said = { quote: (open().state().net as Net).id, from: 'net' as const, estimated: false };
  const answer = (at: string): CaseDataAnswer => ({
    note: '',
    fields: [{ name: 'wer', type: 'string', values: ['?'], ...said }],
    guards: [],
    updates: [{ transition: at, field: 'wer', expression: `${place}.name`, ...said }],
    delays: [],
    missing: [],
  });

  it('notes at the step which one did the work, and a third one counts on', async () => {
    const x = open();
    const { reply, content } = await contentOf(x.state(), answer(step));
    expect(reply.discarded).toEqual([]);
    const id = x.run('change.propose', { target: 'net', content });
    x.run('change.confirm', { id });
    x.run('run.finish');
    const state = x.state();
    expect(state.run?.failures()).toEqual([]);
    const label = (state.net as Net).places.find((p) => p.id === place)?.label;
    const end = analyzeRoles(state.net as Net).ends[0];
    const done = state.run?.marking()[end] as { wer: string }[];
    expect(done.length).toBeGreaterThan(0);
    const names = [`${label} 1`, `${label} 2`];
    for (const d of done) expect(names).toContain(d.wer);
    // The scenario with a third one: the copy an assumption makes counts the name on.
    const more = scenariosOf(state)[third].scenario.initialMarking?.[place] as { name: string }[];
    expect(more.map((t) => t.name)).toEqual([...names, `${label} 3`]);
  });

  it('discards a rule that reads a resource at a step that does not use it', async () => {
    const { reply } = await contentOf(open().state(), answer(elsewhere));
    expect(reply.discarded.map((d) => [d.part, d.reason])).toEqual([['updates', 'field']]);
  });
});

describe('the running number of a case belongs to the tool', () => {
  it.each(EXAMPLES)('is no field to propose, but a rule may read it: $area', ({ open, answer }) => {
    const state = open().state();
    const own = {
      name: 'case_id',
      type: 'integer' as const,
      values: ['1'],
      quote: answer.fields[0].quote,
      from: answer.fields[0].from,
      estimated: false,
    };
    const step = inputOf(state).steps[0].id;
    const reads = {
      transition: step,
      expression: 'case.case_id > 0',
      quote: answer.fields[0].quote,
      from: answer.fields[0].from,
      estimated: false,
    };
    const checked = checkCaseData(
      { ...answer, fields: [...answer.fields, own], guards: [reads] },
      inputOf(state),
    );
    if ('unknown' in checked) throw new Error('rejected');
    expect(checked.discarded.map((d) => [d.part, d.reason])).toEqual([['fields', 'name']]);
    expect(checked.kept.guards).toEqual([reads]);
    const { net, scenario } = jsonOf(state);
    const data = caseDataFrom({ fields: [{ ...own, values: [1] }], guards: [], updates: [], delays: [] });
    expect(() => applyCaseData(net, scenario, data)).toThrow(/'case_id' is the running number of a case/);
  });
});

describe('the whole path from a PNML file in the form pm4py writes', () => {
  /** The file loaded and the interview answered, as a person would on the page. */
  function complaints() {
    const app = createApp();
    const run = (name: string, args?: unknown) => app.dispatch({ name, args });
    for (const command of commandsFor('reklamation.pnml', readFixture('reklamation.pnml')))
      app.dispatch(command);
    const net = app.getState().net as Net;
    const step = (label: string) => net.transitions.find((t) => t.label === label)?.id as string;
    let interview = emptyInterview(net);
    const say = (key: string, answer: Parameters<typeof withAnswer>[2]) => {
      interview = withAnswer(interview, key, answer);
    };
    say('1.4', { value: 'hours' });
    say('2.2:source', { text: 'Reklamationen mit Warenwert und Grund.' });
    for (const [label, who, count, hours] of [
      ['Reklamation erfassen', 'Sachbearbeitung', 2, 1],
      ['Ware prüfen', 'Lager', 1, 4],
      ['Kulanz prüfen', 'Sachbearbeitung', 2, 2],
      ['Entscheiden', 'Teamleitung', 1, 1],
    ] as const) {
      say(`2.3:${step(label)}`, { text: who, count });
      say(`2.4:${step(label)}`, { value: hours });
    }
    say(`2.4:${step('Erstatten')}`, { value: 1, estimated: true });
    say(`2.4:${step('Ablehnen')}`, { value: 1, estimated: true });
    say(`2.4:${step('Rückfrage an Kunden')}`, { value: 8 });
    say('2.5:p_6', {
      text: 'Bei einem Warenwert unter 50 Euro wird immer erstattet. Sonst wird etwa jede dritte Reklamation abgelehnt, und bei jeder zehnten fragen wir einmal beim Kunden nach.',
    });
    say('2.6', { value: 5 });
    say('3.2:arrivals', { value: 10 });
    say('3.2:period', { value: 8 });
    say('3.2:periods', { value: 1 });
    say('3.4', { value: true });
    say('3.4a:1', { text: 'Zweite Teamleitung', changes: [{ assumption: 'count:r_teamleitung', value: 2 }] });
    run('interview.set', { interview });
    return { run, state: (): AppState => app.getState() };
  }

  it('asks about the steps that do work, not about a silent one', () => {
    const net = complaints().state().net as Net;
    // The silent step of the discovered net has no label; the routing steps of the sorting hall have none either.
    expect(elementsOf(net).transitions).toHaveLength(7);
    expect(elementsOf(net).transitions).not.toContain('tau_split');
    expect(elementsOf(hall().state().net as Net).transitions).toEqual([
      't_scan',
      't_sort',
      't_tor_a',
      't_tor_b',
      't_tor_x',
    ]);
    // A net that names none of its steps is asked about all of them.
    const bare = createApp();
    const places = [
      { id: 'p_a', kind: 'start', initialTokens: 0 },
      { id: 'p_b', initialTokens: 0 },
      { id: 'p_c', kind: 'end', initialTokens: 0 },
    ];
    const arcs = [
      ['p_a', 't_1'],
      ['t_1', 'p_b'],
      ['p_b', 't_2'],
      ['t_2', 'p_c'],
    ].map(([source, target]) => ({ source, target, weight: 1 }));
    const file = {
      format: 'net',
      version: 1,
      id: 'bare',
      places,
      transitions: [{ id: 't_1' }, { id: 't_2' }],
      arcs,
    };
    for (const command of commandsFor('bare.json', JSON.stringify(file))) bare.dispatch(command);
    expect(elementsOf(bare.getState().net as Net).transitions).toEqual(['t_1', 't_2']);
  });

  it('becomes a JSON net from the answers alone, and its scenarios compute', () => {
    const x = complaints();
    const id = x.run('change.propose', { target: 'net', content: interviewConversion(x.state()) });
    x.run('change.confirm', { id });
    expect(isJsonNet(x.state().net as Net)).toBe(true);
    const figures = figuresOfScenarios(x.state());
    expect(figures.map((f) => [f.name, f.figures?.reason, f.figures?.left, f.figures?.entered])).toEqual([
      [undefined, 'completed', 15, 15],
      ['Zweite Teamleitung', 'completed', 15, 15],
    ]);
  });

  it('takes data and rules with the ids of a discovered net, a join, a way back and a named resource', async () => {
    const x = complaints();
    const { reply, content } = await contentOf(x.state(), RECLAIM);
    expect(reply.discarded).toEqual([]);
    expect(proposalReport(x.state(), content)).toMatchObject({
      reason: 'completed',
      left: 15,
      entered: 15,
      failed: 0,
      lost: [],
    });
    const id = x.run('change.propose', { target: 'net', content });
    x.run('change.confirm', { id });
    x.run('run.finish');
    const state = x.state();
    expect(outcomeOf(state)).toMatchObject({ reason: 'completed', left: 15, entered: 15 });
    expect(state.run?.failures()).toEqual([]);
    type Complaint = {
      case_id: number;
      warenwert: number;
      ablehnen: boolean;
      rueckfragen: number;
      gefragt: number;
      entschieden_von: string;
    };
    const done = state.run?.marking().sink as Complaint[];
    expect(done.map((d) => d.case_id).sort((a, b) => a - b)).toEqual(
      Array.from({ length: 15 }, (_, i) => i + 1),
    );
    // Both branches meet again as one case, asked as often as its data says, decided by the one team lead.
    for (const d of done) {
      expect(d.gefragt).toBe(d.rueckfragen);
      expect(d.entschieden_von).toBe('Teamleitung 1');
    }
    const fired = (transition: string) =>
      (state.run?.bundles ?? []).flatMap((b) =>
        b.events.flatMap((e) =>
          e.type === 'start' && e.transition === transition
            ? [(e as unknown as { binding: { case: Complaint } }).binding.case]
            : [],
        ),
      );
    expect(fired(RECLAIM_STEPS.ask)).toHaveLength(1);
    expect(fired(RECLAIM_STEPS.reject).every((c) => c.warenwert >= 50 && c.ablehnen)).toBe(true);
    expect(fired(RECLAIM_STEPS.refund).every((c) => c.warenwert < 50 || !c.ablehnen)).toBe(true);
    expect(fired(RECLAIM_STEPS.reject).length + fired(RECLAIM_STEPS.refund).length).toBe(15);
    // The scenario with a second team lead still computes on the net with data.
    expect(figuresOfScenarios(state).map((f) => [f.name, f.figures?.left])).toEqual([
      [undefined, 15],
      ['Zweite Teamleitung', 15],
    ]);
  });
});

describe('the request of the template (a change of it must be seen)', () => {
  const sha = (text: string) => createHash('sha256').update(text).digest('hex');

  it('is version 2, and its system text and schema are fixed', () => {
    expect(TEMPLATE_DATA).toEqual({ id: 'case-data', version: 2 });
    const request = caseDataRequest({ ...inputOf(hall().state()), language: 'en' });
    expect(request.system.split('\n')).toHaveLength(10);
    expect(request.system).toContain('in English');
    expect(sha(request.system)).toBe('f0c9f376db5840608970b83a6a412c5db55099ba511fed6bc9a2645737077e82');
    expect(sha(JSON.stringify(request.schema))).toBe(
      'c397e47195826a3e0767bd3e0adb4243d079343452db5b4c8b61ca366569c55c',
    );
  });

  it('lists steps, branches, cases, scenarios and the words of the interview for the sorting hall', () => {
    const request = caseDataRequest({ ...inputOf(hall().state()), language: 'de' });
    expect(request.user.split('\n')).toEqual([
      'Unit of time: not given',
      'Steps (id | name | reads | writes | duration | resources):',
      't_scan | Scanner | Eingangspuffer | Gescannt | 4 | r_scanner',
      't_sort | Sortierer | Gescannt | Sortiert | 2 | -',
      't_tor_a | Tor 1 | Puffer A | Verladen | 5 | -',
      't_tor_b | Tor 2 | Puffer B | Verladen | 5 | -',
      't_tor_x | Tor Express | Puffer Express | Verladen | 3 | -',
      't_zu_a | t_zu_a | Sortiert | Puffer A | - | -',
      't_zu_b | t_zu_b | Sortiert | Puffer B | - | -',
      't_zu_x | t_zu_x | Sortiert | Puffer Express | - | -',
      'Branches (place (name): steps after it):',
      'p_sortiert (Sortiert): t_zu_a, t_zu_b, t_zu_x',
      'Cases at the start: 1. Cases arriving later: 7.',
      'Scenarios to compare:',
      '- Dritter Scanplatz: count:r_scanner = 3',
      'Net: sortierung',
      'Interview:',
      '- 2.2 p_ein: Pakete mit Ziel und Gewicht.',
      '- 2.5 p_sortiert: Expresspakete gehen an das Expresstor, alle anderen je nach Ziel an Tor 1 oder Tor 2.',
    ]);
    expect(request.model).toBe('m');
    expect(request.schema).toMatchObject({
      required: ['note', 'fields', 'guards', 'updates', 'delays', 'missing'],
    });
  });

  it('lists the print shop with the words of C1, one line per text or note', () => {
    const lines = caseDataRequest(inputOf(opened(B1).state())).user.split('\n');
    expect(lines.slice(0, 2)).toEqual([
      'Unit of time: hours',
      'Steps (id | name | reads | writes | duration | resources):',
    ]);
    // The printer is a resource of the step; the sun is not: a provider fills it.
    expect(lines).toContain(
      't_druck | Drucker | Auftrag wartet auf Druck | Ablage am Drucker | 8 | r_drucker',
    );
    expect(lines).toContain('Cases at the start: 4. Cases arriving later: 2.');
    expect(lines).toContain('p_entnommen (Teil entnommen): t_fehl, t_gut');
    expect(lines).toContain('- Dritter Drucker: count:r_drucker = 3');
    expect(lines).toContain(
      '- 2.5 p_entnommen: Etwa jedes fünfte Teil ist ein Fehldruck und wird neu gedruckt.',
    );
    expect(lines).toContain('- 2.4 t_druck: Ein Druck läuft im Schnitt acht Stunden.');
    // A bare number without words is no line: it can carry no quote.
    expect(lines.some((l) => l.startsWith('- 2.6'))).toBe(true);
    expect(lines.some((l) => l.startsWith('- 1.4'))).toBe(false);
  });
});

describe('a saved proposal replays without a call (FC-15)', () => {
  it.each([
    { area: 'print shop', open: () => opened(B1), answer: PRINT_SHOP },
    { area: 'sorting hall', open: hall, answer: HALL_ANSWER },
  ])('gives the same content from the file as from the call: $area', async ({ open, answer }) => {
    const x = open();
    const first = await contentOf(x.state(), answer);
    const net = x.state().net as Net;
    const file: ProposalFile = {
      format: 'copilot-proposal',
      version: 1,
      net: { id: net.id, hash: netHash(net) },
      sentence: '',
      llm: { ...first.reply.llm, at: '2026-12-07T10:00:00.000Z' },
    };
    expect(violation(ProposalFile, JSON.parse(JSON.stringify(file)))).toBeUndefined();
    expect(file.llm.template).toEqual(TEMPLATE_DATA);
    // No call: the saved answer goes through `recorded`, and `fetch` fails if it is used.
    const again = await askCaseData(
      inputOf(x.state()),
      llms.get('recorded'),
      { address: '', fetch: noFetch, timeoutMs: 1000, answers: [file.llm.answer] },
      file.llm.route,
    );
    if (!again.ok) throw new Error('replay failed');
    expect(caseDataProposal(x.state(), caseDataFrom(again.kept))).toEqual(first.content);
    expect(again.llm.request).toEqual(first.reply.llm.request);
  });
});
