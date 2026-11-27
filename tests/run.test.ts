import '@petri/kernel-pt';
import { createRun, markingAfter, parseStream, runToEnd, serializeStream } from '@petri/engine';
import { nonEmpty } from '@petri/kernel-api';
import { analyzeRoles } from '@petri/model';
import { checkScenario, defaultScenario } from '@petri/scenario';
import { describe, expect, it } from 'vitest';
import { loadExample, readExample } from './examples.ts';

const b1 = loadExample('druckfertigung.wfn');
const b2 = loadExample('folge.wfn');
const scenarioOf = (net = b1, changes = {}) => ({ ...defaultScenario(net), ...changes });
const withArrival = () => checkScenario(JSON.parse(readExample('druckfertigung.scenario.json')));

describe('roles of the places in the examples', () => {
  it('B1: start, end and the places of the case flow', () => {
    expect(analyzeRoles(b1)).toMatchObject({ start: 'p_eingang', end: 'p_gut', isWorkflowNet: true });
  });

  it('B7: the pallets are a carrier, the machine is a capacity', () => {
    const roles = analyzeRoles(loadExample('ressourcen.pnml'));
    expect(roles.kinds).toEqual({
      p_1: 'place',
      p_2: 'place',
      p_i: 'start',
      p_o: 'end',
      r_m: 'capacity',
      r_pal: 'carrier',
    });
    expect(roles.isWorkflowNet).toBe(true);
  });
});

describe('a run (FA-20 to FA-27)', () => {
  it('ends completed when all tokens of the case flow are in the end place', () => {
    const stream = runToEnd(createRun(b2, scenarioOf(b2)));
    expect(stream.end).toEqual({ record: 'end', reason: 'completed', bundles: 2 });
    expect(markingAfter(stream)).toEqual({ p_c: 1 });
  });

  it('ends completed with the resources back in place (B7)', () => {
    const net = loadExample('ressourcen.pnml');
    const stream = runToEnd(createRun(net, scenarioOf(net, { cases: 5 })));
    expect(stream.end.reason).toBe('completed');
    expect(markingAfter(stream)).toEqual({ p_o: 5, r_m: 1, r_pal: 2 });
  });

  it('ends dead in a deadlock (B5)', () => {
    const net = loadExample('verklemmung.wfn');
    expect(runToEnd(createRun(net, scenarioOf(net))).end.reason).toBe('dead');
  });

  it('ends at the maximum number of steps', () => {
    // In ascending order t_fehl comes before t_gut, so the fixed order never leaves the loop.
    const stream = runToEnd(
      createRun(b1, scenarioOf(b1, { policy: { name: 'priority' }, end: { maxSteps: 25 } })),
    );
    expect(stream.end).toEqual({ record: 'end', reason: 'maxSteps', bundles: 25 });
    const order = ['t_eingang', 't_druck', 't_entnahme', 't_gut'];
    const ranked = runToEnd(createRun(b1, scenarioOf(b1, { policy: { name: 'priority', order } })));
    expect(ranked.end).toEqual({ record: 'end', reason: 'completed', bundles: 4 });
  });

  it('writes start and end of a firing as two events of one bundle (FA-24)', () => {
    const [bundle] = runToEnd(createRun(b2, scenarioOf(b2))).bundles;
    expect(bundle).toEqual({
      record: 'bundle',
      seq: 1,
      time: 1,
      events: [
        { type: 'start', transition: 't_1', consumed: { p_a: 1 } },
        { type: 'end', transition: 't_1', produced: { p_b: 1 } },
      ],
    });
  });

  it('brings an arrival as a bundle of its own, at its time at the earliest (FA-23)', () => {
    const stream = runToEnd(createRun(b1, withArrival()));
    const arrivals = stream.bundles.filter((b) => b.events.some((e) => e.type === 'arrival'));
    expect(arrivals).toEqual([
      {
        record: 'bundle',
        seq: 5,
        time: 5,
        events: [{ type: 'arrival', place: 'p_eingang', produced: { p_eingang: 2 } }],
      },
    ]);
    expect(stream.end.reason).toBe('completed');
    expect(markingAfter(stream)).toEqual({ p_gut: 5 });
  });

  it('brings a pending arrival next when no transition is enabled, and does not end before', () => {
    const arrivals = [{ atTime: 100, place: 'p_a', count: 1 }];
    const run = createRun(b2, scenarioOf(b2, { cases: 0, arrivals }));
    expect(run.end()).toBeUndefined();
    expect(run.step()?.events).toEqual([{ type: 'arrival', place: 'p_a', produced: { p_a: 1 } }]);
    expect(runToEnd(run).end).toEqual({ record: 'end', reason: 'completed', bundles: 3 });
  });

  it('takes a case put in by hand and continues after the end', () => {
    const run = createRun(b2, scenarioOf(b2));
    runToEnd(run);
    expect(run.arrive('p_a', 1).events[0].type).toBe('arrival');
    expect(run.end()).toBeUndefined();
    expect(runToEnd(run).end.bundles).toBe(5);
    expect(() => run.arrive('p_nowhere', 1)).toThrow("unknown place 'p_nowhere'");
  });

  it('steps back any number of times and then repeats the same run (FA-26)', () => {
    const run = createRun(b1, withArrival());
    const expected = serializeStream(runToEnd(createRun(b1, withArrival())));
    for (let i = 0; i < 9; i++) run.step();
    const markingAt6 = markingAfter(run, 6);
    for (let i = 0; i < 3; i++) run.back();
    expect(run.bundles).toHaveLength(6);
    expect(nonEmpty(run.marking())).toEqual(markingAt6);
    expect(serializeStream(runToEnd(run))).toBe(expected);
    while (run.back());
    expect(run.bundles).toHaveLength(0);
    expect(nonEmpty(run.marking())).toEqual(run.header.initialMarking);
    expect(serializeStream(runToEnd(run))).toBe(expected);
  });

  it('fires by hand whatever the policy says, and waits for the caller under the policy manual', () => {
    const run = createRun(b1, scenarioOf(b1, { policy: { name: 'manual' } }));
    expect(run.step()).toBeUndefined();
    expect(() => runToEnd(run)).toThrow('leaves the choice to the caller');
    expect(() => run.step('t_druck')).toThrow("transition 't_druck' is not enabled");
    expect(run.bundles).toHaveLength(0);
    expect(run.step('t_eingang')?.seq).toBe(1);
    expect(run.enabled()).toEqual(['t_druck']);
  });

  it('gives the same stream for the same seed and another for another seed', () => {
    const stream = (seed: number) =>
      serializeStream(runToEnd(createRun(b1, scenarioOf(b1, { cases: 5, seed }))));
    expect(stream(7)).toBe(stream(7));
    expect(stream(7)).not.toBe(stream(8));
  });
});

describe('what a scenario can ask for', () => {
  it.each([
    [{ kernel: 'colored' }, "unknown kernel 'colored'"],
    [{ policy: { name: 'fair' } }, "unknown policy 'fair' (registered: manual, priority, random, weighted)"],
    [
      { policy: { name: 'weighted', weights: { t_nope: 2 } } },
      "policy 'weighted': unknown transition 't_nope'",
    ],
    [{ policy: { name: 'weighted', weights: { t_gut: 0.5 } } }, "policy 'weighted': /weights/t_gut"],
    [{ policy: { name: 'random', bias: 1 } }, "policy 'random': unsupported field 'bias'"],
    [{ arrivals: [{ atTime: 1, place: 'p_nope', count: 1 }] }, "unknown place 'p_nope' in 'arrivals'"],
    [{ cases: undefined, initialMarking: { p_nope: 1 } }, "unknown place 'p_nope' in 'initialMarking'"],
    [{ cases: undefined, initialMarking: { p_wartet: -1 } }, "at least 0 for place 'p_wartet'"],
  ])('rejects %j', (changes, message) => {
    expect(() => createRun(b1, scenarioOf(b1, changes))).toThrow(message);
  });

  it('takes a complete initial marking instead of a number of cases', () => {
    const run = createRun(b1, scenarioOf(b1, { cases: undefined, initialMarking: { p_gedruckt: 2 } }));
    expect(run.header.initialMarking).toEqual({ p_gedruckt: 2 });
  });
});

describe('a stored event stream (FA-40 to FA-45)', () => {
  const stream = runToEnd(createRun(b1, withArrival()));
  const text = serializeStream(stream);

  it('is read back as written', () => {
    expect(parseStream(text)).toEqual(stream);
    expect(serializeStream(parseStream(text))).toBe(text);
  });

  it('names kernel, seed, versions and the initial marking in the header', () => {
    expect(JSON.parse(text.split('\n')[0])).toEqual({
      record: 'header',
      format: 'event-stream',
      version: 1,
      net: { id: 'druckfertigung', hash: stream.header.net.hash },
      scenarioHash: stream.header.scenarioHash,
      kernel: 'pt',
      seed: 1,
      initialMarking: { p_eingang: 3 },
    });
    expect(stream.header.net.hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it.each([
    ['a missing end', (lines: string[]) => lines.slice(0, -1), 'the last record must be the end'],
    [
      'a missing bundle',
      (lines: string[]) => [lines[0], ...lines.slice(2)],
      'expected the bundle with seq 1',
    ],
    ['a wrong count', (lines: string[]) => [...lines.slice(0, -2), lines.at(-1)], 'the end names'],
    [
      'an unknown event',
      (lines: string[]) => [lines[0], lines[1].replace('"start"', '"pause"'), ...lines.slice(2)],
      'line 2',
    ],
    ['text that is not JSON', (lines: string[]) => [lines[0], 'oops', ...lines.slice(2)], 'line 2'],
  ])('is rejected with %s', (_what, change, message) => {
    const lines = text.trimEnd().split('\n');
    expect(() => parseStream(`${change(lines).join('\n')}\n`)).toThrow(message);
  });
});
