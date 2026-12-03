import '@petri/kernel-pt';
import { createRun, markingAfter, parseStream, runToEnd, serializeStream } from '@petri/engine';
import { kernels, nonEmpty } from '@petri/kernel-api';
import { prepareJsonKernel } from '@petri/kernel-json';
import { analyzeRoles } from '@petri/model';
import { checkScenario, defaultScenario } from '@petri/scenario';
import { describe, expect, it } from 'vitest';
import { jsonnetWasm, loadExample, readExample } from './examples.ts';

// The runs of JSON nets below need Jsonnet before their kernel is created.
await prepareJsonKernel(jsonnetWasm());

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
    [{ metrics: [{ name: 'energy', power: { t_nope: 1 } }] }, "unknown transition 't_nope' in 'metrics'"],
    [{ metrics: [{ name: 'energy', power: {}, supply: 'p_nope' }] }, "unknown place 'p_nope' in 'metrics'"],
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

describe('a run that counts time (delays in the net or in the scenario)', () => {
  const timed = (net = b2, changes = {}) => checkScenario({ ...scenarioOf(net), delays: {}, ...changes });
  const lines = (run: ReturnType<typeof createRun>) =>
    run.bundles.map(
      (b) =>
        `${b.time} ${b.events.map((e) => `${e.type} ${'transition' in e ? e.transition : e.place}`).join(', ')}`,
    );

  it('makes what a firing produces available after its delay, and passes the time until then', () => {
    const run = createRun(b2, timed(b2, { delays: { t_1: 3, t_2: 2 } }));
    const stream = runToEnd(run);
    expect(lines(run)).toEqual(['0 start t_1', '3 end t_1', '3 start t_2', '5 end t_2']);
    expect(stream.bundles[0].events).toEqual([
      { type: 'start', transition: 't_1', consumed: { p_a: 1 }, until: 3 },
    ]);
    expect(stream.end).toEqual({ record: 'end', reason: 'completed', bundles: 4 });
    // Until then the token is not available: it is in no place.
    expect(markingAfter(stream, 1)).toEqual({});
    expect(markingAfter(stream)).toEqual({ p_c: 1 });
    expect(nonEmpty(run.marking())).toEqual({ p_c: 1 });
  });

  it('lets firings overlap: two cases are in the same transition at once and end in the order of their starts', () => {
    const run = createRun(b2, timed(b2, { cases: 2, delays: { t_1: 3 } }));
    runToEnd(run);
    expect(lines(run)).toEqual([
      '0 start t_1',
      '0 start t_1',
      '3 end t_1',
      '3 end t_1',
      // Without a duration a firing starts and ends in one bundle, at the time it happens.
      '3 start t_2, end t_2',
      '3 start t_2, end t_2',
    ]);
  });

  it('brings what is due first: the end of a firing, then an arrival, then a new start', () => {
    const arrivals = [
      { atTime: 2, place: 'p_a', count: 1 },
      { atTime: 3, place: 'p_a', count: 1 },
    ];
    const run = createRun(b2, timed(b2, { delays: { t_1: 3, t_2: 4 }, arrivals }));
    runToEnd(run);
    expect(lines(run)).toEqual([
      '0 start t_1',
      '2 arrival p_a',
      '2 start t_1',
      '3 end t_1',
      '3 arrival p_a',
      // Both are enabled now; the policy takes one after the other, here by its seed.
      '3 start t_2',
      '3 start t_1',
      '5 end t_1',
      '5 start t_2',
      '6 end t_1',
      '6 start t_2',
      '7 end t_2',
      '9 end t_2',
      '10 end t_2',
    ]);
  });

  it('takes back the time with a step back, and repeats the same bundle', () => {
    const run = createRun(b2, timed(b2, { delays: { t_1: 3 } }));
    run.step();
    const end = run.step();
    expect(end).toMatchObject({ seq: 2, time: 3 });
    expect(run.back()).toBe(end);
    expect(nonEmpty(run.marking())).toEqual({});
    expect(run.step()).toEqual(end);
    // Back over the start: the token is in its place again, and nothing is on its way.
    run.back();
    run.back();
    expect(nonEmpty(run.marking())).toEqual({ p_a: 1 });
    expect(run.step()).toMatchObject({ seq: 1, time: 0 });
  });

  it('is deterministic, and its stream survives writing and reading with the planned ends', () => {
    const scenario = checkScenario({
      ...withArrival(),
      delays: { t_eingang: 2, t_druck: 8, t_entnahme: 3, t_gut: 2, t_fehl: 1 },
    });
    const text = serializeStream(runToEnd(createRun(b1, scenario)));
    expect(serializeStream(runToEnd(createRun(b1, scenario)))).toBe(text);
    const stream = parseStream(text);
    expect(serializeStream(stream)).toBe(text);
    expect(text).toMatch(/"type":"start","transition":"t_druck","consumed":\{"p_wartet":1\},"until":\d+\}/);
    // The times never go back, and every firing ends at the time its start has planned.
    const times = stream.bundles.map((b) => b.time);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    const planned = stream.bundles
      .flatMap((b) =>
        b.events.flatMap((e) =>
          e.type === 'start' && e.until !== undefined ? [`${e.transition} ${e.until}`] : [],
        ),
      )
      .sort();
    const ended = stream.bundles
      .flatMap((b) =>
        b.events.length === 1 && b.events[0].type === 'end' ? [`${b.events[0].transition} ${b.time}`] : [],
      )
      .sort();
    expect(ended).toEqual(planned);
    expect(stream.end.reason).toBe('completed');
  });

  it('ends what has started even when the number of steps is used up', () => {
    const run = createRun(b2, timed(b2, { cases: 2, delays: { t_1: 3 }, end: { maxSteps: 1 } }));
    const stream = runToEnd(run);
    expect(lines(run)).toEqual(['0 start t_1', '3 end t_1']);
    expect(stream.end.reason).toBe('maxSteps');
  });

  it('takes back an arrival with its step: looking ahead changes nothing', () => {
    const arrivals = [{ atTime: 2, place: 'p_a', count: 1 }];
    const scenario = timed(b2, { delays: { t_1: 3 }, arrivals });
    const straight = runToEnd(createRun(b2, scenario));
    expect(straight.bundles.some((b) => b.events[0].type === 'arrival')).toBe(true);
    // Every step is taken, taken back and taken again.
    const run = createRun(b2, scenario);
    while (run.step()) {
      run.back();
      run.step();
    }
    expect(run.bundles).toEqual(straight.bundles);
  });

  it('rejects a delay for a transition the net does not have', () => {
    expect(() => createRun(b2, timed(b2, { delays: { t_9: 1 } }))).toThrow(
      "unknown transition 't_9' in 'delays'",
    );
    expect(() => checkScenario({ ...scenarioOf(b2), delays: { t_1: -1 } })).toThrow('scenario');
    expect(() => checkScenario({ ...scenarioOf(b2), delays: { t_1: 1.5 } })).toThrow('scenario');
  });

  it('takes the delay from the net through the kernel, and lets the scenario replace it', () => {
    const net = { ...b2, transitions: b2.transitions.map((t) => ({ ...t, delay: 3 })) };
    const kernel = kernels.get('pt').create(net);
    kernel.setMarking('p_a', 1);
    expect(kernel.fire('t_1', null)).toEqual({ consumed: { p_a: 1 }, produced: { p_b: 1 }, delay: 3 });
    // The net alone makes the run count time.
    const own = createRun(net, scenarioOf(net));
    runToEnd(own);
    expect(lines(own)).toEqual(['0 start t_1', '3 end t_1', '3 start t_2', '6 end t_2']);
    const replaced = createRun(net, scenarioOf(net, { delays: { t_2: 0 } }));
    runToEnd(replaced);
    expect(lines(replaced)).toEqual(['0 start t_1', '3 end t_1', '3 start t_2, end t_2']);
    // The header names the net as it stands in its file; the scenario carries what it replaces.
    expect(replaced.header.net.hash).toBe(own.header.net.hash);
    expect(replaced.header.scenarioHash).not.toBe(own.header.scenarioHash);
  });

  it('leaves a run without delays as it was: one step per bundle, start and end together', () => {
    const run = createRun(b2, scenarioOf(b2));
    runToEnd(run);
    expect(lines(run)).toEqual(['1 start t_1, end t_1', '2 start t_2, end t_2']);
  });
});

describe('a run of a JSON net (order B, FB-30 to FB-53)', () => {
  const delivery = loadExample('lieferung.json');
  const shop = loadExample('druckerei-daten.json');
  const scenarioOn = (net: typeof shop, changes = {}) =>
    checkScenario({ ...defaultScenario(net), ...changes });
  const part = (auftrag: string) => ({ auftrag, teil: 'Halter', fehldrucke: 0, druckzeit: 3, drucke: 0 });
  /** The order a firing worked on, from the binding in its start event. */
  const orderOf = (bundle: ReturnType<ReturnType<typeof createRun>['step']>) => {
    const event = bundle?.events[0];
    const binding = event?.type === 'start' ? event.binding : undefined;
    return ((binding?.auftrag ?? binding?.teil) as { auftrag: string } | undefined)?.auftrag;
  };

  it('starts in the marking of the net, names the binding of a firing, and is version 2 as text and back', () => {
    const stream = runToEnd(createRun(delivery, scenarioOn(delivery)));
    expect(stream.header).toMatchObject({ version: 2, kernel: 'json' });
    expect(stream.header.initialMarking.s2).toEqual(['PC Mouse', 'PC Mouse', 'USB Cable']);
    expect(stream.bundles.map((b) => b.events.map((e) => e.type))).toEqual([
      ['start', 'end'],
      ['start', 'end'],
    ]);
    expect(stream.bundles[0].events[0]).toMatchObject({
      transition: 't',
      consumed: { s2: { remove: [{ path: '/2', value: 'USB Cable' }] } },
      binding: { packageItem: 'USB Cable', orderPos: 0, packagePos: '-' },
    });
    expect(stream.end).toEqual({ record: 'end', reason: 'dead', bundles: 2 });
    // The marking follows from the stream alone, and the text reads back to the same stream.
    expect(markingAfter(stream)).toMatchObject({
      s2: ['PC Mouse'],
      s3: [{ package: ['USB Cable', 'PC Mouse'] }],
    });
    const text = serializeStream(stream);
    expect(parseStream(text)).toEqual(stream);
    expect(serializeStream(parseStream(text))).toBe(text);
    // A simple net stays version 1 and names no binding.
    const simple = runToEnd(createRun(b2, scenarioOf(b2)));
    expect(simple.header.version).toBe(1);
    expect(serializeStream(simple)).not.toContain('binding');
  });

  it('chooses among the bindings: the generator under random, the first under priority, the caller by hand', () => {
    const order = ['t_eingang', 't_druck', 't_entnahme', 't_gut', 't_fehl'];
    const first = (changes: object) => orderOf(createRun(shop, scenarioOn(shop, changes)).step());
    // Four orders wait at the desk: four bindings of one transition.
    expect(first({ policy: { name: 'priority', order } })).toBe('A-1');
    const drawn = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => first({ seed })));
    expect(drawn.size).toBeGreaterThan(1);
    expect(first({ seed: 3 })).toBe(first({ seed: 3 }));
    const run = createRun(shop, scenarioOn(shop, { policy: { name: 'manual' } }));
    expect(run.bindings('t_eingang')).toHaveLength(4);
    expect(run.bindings('t_druck')).toEqual([]);
    expect(() => run.step('t_eingang', 9)).toThrow("transition 't_eingang' has no binding with the index 9");
    expect(orderOf(run.step('t_eingang', 2))).toBe('A-3');
    // The desk is taken now: no further order can be accepted.
    expect(run.bindings('t_eingang')).toEqual([]);
  });

  it('takes documents as the initial marking and as arrivals, and no number of cases', () => {
    expect(() => createRun(shop, scenarioOn(shop, { cases: 2 }))).toThrow("'cases' is for simple nets");
    // A place that is not named is empty: here the desk too, so nothing can happen.
    const marked = createRun(shop, scenarioOn(shop, { initialMarking: { p_eingang: [part('X-1')] } }));
    expect(nonEmpty(marked.marking())).toEqual({ p_eingang: [part('X-1')] });
    expect(marked.end()?.reason).toBe('dead');

    const run = createRun(
      shop,
      scenarioOn(shop, { arrivals: [{ atTime: 0, place: 'p_eingang', documents: [part('X-2')] }] }),
    );
    expect(run.step()?.events).toEqual([
      {
        type: 'arrival',
        place: 'p_eingang',
        produced: { p_eingang: { insert: [{ path: '', key: '-', value: part('X-2') }] } },
      },
    ]);
    expect((run.marking().p_eingang as unknown[]).at(-1)).toEqual(part('X-2'));
    // What the place does not take is refused, and the run is as it was.
    expect(() => run.arrive('p_eingang', [{ auftrag: 7 }])).toThrow('not valid to its schema');
    expect(run.bundles).toHaveLength(1);
    expect(run.arrive('p_eingang', [part('X-3')]).seq).toBe(2);
    run.back();
    run.back();
    expect(run.marking()).toEqual(createRun(shop, scenarioOn(shop)).marking());
  });

  it('holds what a firing produced until its delay has passed, and steps back over it', () => {
    const run = createRun(
      shop,
      scenarioOn(shop, { policy: { name: 'priority', order: ['t_druck', 't_eingang'] } }),
    );
    // Accepted at time 0 for 2 units: the order is in no place until then.
    expect(run.step()).toMatchObject({
      time: 0,
      events: [{ type: 'start', transition: 't_eingang', until: 2 }],
    });
    expect(run.marking().p_wartet).toEqual([]);
    expect(run.step()).toMatchObject({ time: 2, events: [{ type: 'end', transition: 't_eingang' }] });
    expect(run.marking().p_wartet).toMatchObject([{ auftrag: 'A-1' }]);
    // Printing takes the time the order names.
    const before = run.marking();
    const printing = run.step();
    expect(printing).toMatchObject({ time: 2, events: [{ transition: 't_druck', until: 10 }] });
    expect(run.back()).toEqual(printing);
    expect(run.marking()).toEqual(before);
    expect(run.step()).toEqual(printing);
  });

  it('lets a delay of the scenario replace an expression of the net', () => {
    const run = createRun(
      shop,
      scenarioOn(shop, {
        delays: { t_druck: 1, t_eingang: 0 },
        policy: { name: 'priority', order: ['t_druck', 't_eingang'] },
      }),
    );
    expect(run.step()?.events.map((e) => e.type)).toEqual(['start', 'end']);
    expect(run.step()).toMatchObject({ time: 0, events: [{ transition: 't_druck', until: 1 }] });
  });
});

describe('a provider fills a place of the environment', () => {
  const shop = loadExample('druckerei-daten.json');
  const sun = { name: 'daylight', place: 'u_sonne', period: 24, from: 6, until: 20 };
  const scenarioOf = (changes = {}) =>
    checkScenario({
      ...JSON.parse(readExample('druckerei-daten.scenario.json')),
      ...changes,
    });
  const ended = (changes = {}) => runToEnd(createRun(shop, scenarioOf(changes)));
  const starts = (stream: ReturnType<typeof ended>, transition: string) =>
    stream.bundles.flatMap((b) =>
      b.events.flatMap((e) => (e.type === 'start' && e.transition === transition ? [b.time] : [])),
    );

  it('starts a print only while the sun shines, and two prints can run at once', () => {
    const stream = ended();
    const times = starts(stream, 't_druck');
    expect(times).toHaveLength(10);
    for (const time of times) expect(time % 24).toBeGreaterThanOrEqual(6);
    for (const time of times) expect(time % 24).toBeLessThan(20);
    expect(times.filter((time) => time === 6)).toHaveLength(2);
    // The sun comes and goes by events of its own, and the stream replays to the marking of the run.
    const sunEvents = stream.bundles.flatMap((b) =>
      b.events.flatMap((e) =>
        (e.type === 'arrival' || e.type === 'departure') && e.place === 'u_sonne'
          ? [`${b.time} ${e.type}`]
          : [],
      ),
    );
    expect(sunEvents.slice(0, 3)).toEqual(['6 arrival', '20 departure', '30 arrival']);
    expect(stream.header.initialMarking).not.toHaveProperty('u_sonne');
    const run = createRun(shop, scenarioOf());
    const replayed = runToEnd(run);
    expect(markingAfter(replayed)).toEqual(nonEmpty(run.marking()));
    expect(stream.end.reason).toBe('completed');
  });

  it('takes a step back over a sunset and over a sunrise', () => {
    const run = createRun(shop, scenarioOf());
    const seen: { marking: unknown; time: number }[] = [];
    const bundles = [];
    while (run.step()) {
      bundles.push(run.bundles.at(-1));
    }
    for (let i = bundles.length - 1; i >= 0; i--) {
      expect(run.back()).toEqual(bundles[i]);
      seen.push({ marking: run.marking(), time: run.bundles.at(-1)?.time ?? 0 });
    }
    expect(nonEmpty(run.marking())).toEqual(nonEmpty(createRun(shop, scenarioOf()).marking()));
    expect(run.bundles).toHaveLength(0);
    // Forward again after all steps back: the same stream.
    expect(runToEnd(run)).toEqual(ended());
  });

  it('ends dead after at most one period if the cases are stuck for another reason', () => {
    // No printer: the orders wait for ever, the sun goes on.
    const stream = ended({
      initialMarking: {
        p_eingang: [],
        p_wartet: [{ auftrag: 'A-1', teil: 'H', fehldrucke: 0, druckzeit: 3, drucke: 0 }],
        u_sonne: [{ name: 'Sonne' }],
      },
    });
    expect(stream.end.reason).toBe('dead');
    // The last work is the arrival at 6: the run ends within a period of it.
    expect(stream.bundles.at(-1)?.time).toBeLessThanOrEqual(6 + 24);
  });

  it('refuses an untimed run, an unknown place and a place without tokens', () => {
    const plain = loadExample('druckfertigung.wfn');
    expect(() =>
      createRun(plain, { ...defaultScenario(plain), providers: [{ ...sun, place: 'p_gut' }] }),
    ).toThrow("scenario: 'providers' needs a run that counts time");
    expect(() => createRun(shop, scenarioOf({ providers: [{ ...sun, place: 'x' }] }))).toThrow(
      "scenario: unknown place 'x' in 'providers'",
    );
    expect(() => createRun(shop, scenarioOf({ providers: [{ ...sun, place: 'p_gut' }] }))).toThrow(
      "scenario: the place 'p_gut' of a provider needs tokens in the initial marking",
    );
    expect(() => createRun(shop, scenarioOf({ providers: [{ ...sun, from: 20 }] }))).toThrow(
      '0 <= from < until',
    );
  });
});
