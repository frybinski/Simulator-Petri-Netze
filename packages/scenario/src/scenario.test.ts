import { expect, it } from 'vitest';
import { checkScenario, defaultScenario, scenarioHash } from './index.ts';

/** The example of the order (section 5.4). */
const example = {
  format: 'scenario',
  version: 1,
  net: 'druckfertigung.wfn',
  kernel: 'pt',
  cases: 3,
  policy: { name: 'random' },
  seed: 1,
  end: { maxSteps: 1000 },
  arrivals: [{ atTime: 5, place: 'p_eingang', count: 2 }],
  providers: [],
  metrics: [],
  variants: [],
};

it('accepts the example scenario and options of the policy', () => {
  expect(checkScenario(example)).toBe(example);
  expect(() =>
    checkScenario({ ...example, policy: { name: 'weighted', weights: { t_gut: 3 } } }),
  ).not.toThrow();
});

it('accepts variants with named changes of assumptions (FA-31), refuses empty and doubled names', () => {
  const variants = [
    {
      name: 'Dritter Drucker',
      note: 'wenn einer dazukommt',
      changes: [{ assumption: 'count:r_drucker', value: 3 }],
    },
    { name: 'Nur Wörter', changes: [] },
  ];
  expect(checkScenario({ ...example, variants }).variants).toEqual(variants);
  expect(() => checkScenario({ ...example, variants: [{ name: '', changes: [] }] })).toThrow(
    '/variants/0/name',
  );
  expect(() => checkScenario({ ...example, variants: [{ name: ' ', changes: [] }] })).toThrow('needs a name');
  expect(() => checkScenario({ ...example, variants: [variants[0], variants[0]] })).toThrow(
    "two variants are called 'Dritter Drucker'",
  );
  // A change that is not an assumption is not built (yet): the union has one member.
  expect(() => checkScenario({ ...example, variants: [{ name: 'x', changes: [{ net: 'ADD …' }] }] })).toThrow(
    '/variants/0/changes/0',
  );
  expect(() =>
    checkScenario({
      ...example,
      variants: [{ name: 'x', changes: [{ assumption: 'count:r', value: 'a' }] }],
    }),
  ).toThrow('/variants/0/changes/0');
});

it('leaves the variants out of the hash: a run is the same whether or not they are listed', () => {
  const variants = [{ name: 'Dritter Drucker', changes: [{ assumption: 'count:r_drucker', value: 3 }] }];
  const { variants: _, ...without } = example;
  expect(scenarioHash({ ...without, variants } as never)).toBe(scenarioHash(without as never));
  expect(scenarioHash({ ...without, seed: 2 } as never)).not.toBe(scenarioHash(without as never));
});

it('accepts the metric energy and rejects any other', () => {
  const energy = { name: 'energy', power: { t_druck: 250 }, supply: 'p_sun' };
  expect(checkScenario({ ...example, metrics: [energy] }).metrics).toEqual([energy]);
  expect(() => checkScenario({ ...example, metrics: [{ name: 'clock' }] })).toThrow('/metrics/0');
  expect(() => checkScenario({ ...example, metrics: [{ ...energy, power: { t_druck: -1 } }] })).toThrow(
    '/metrics/0/power',
  );
});

it('accepts providers with their own options', () => {
  const providers = [{ name: 'daylight', place: 'p_sun', period: 24, from: 6, until: 20 }];
  expect(checkScenario({ ...example, providers }).providers).toEqual(providers);
  expect(() => checkScenario({ ...example, providers: [{ name: 'daylight' }] })).toThrow('place');
});

it('rejects unknown fields, wrong values and an unclear initial marking', () => {
  expect(() => checkScenario({ ...example, speed: 2 })).toThrow("unsupported field 'speed'");
  expect(() => checkScenario({ ...example, seed: 1.5 })).toThrow('/seed');
  expect(() => checkScenario({ ...example, version: 2 })).toThrow('/version');
  expect(() => checkScenario({ ...example, initialMarking: { p_eingang: 1 } })).toThrow(
    "'cases' and 'initialMarking' cannot both be given",
  );
  // Without both the net starts in its own initial marking (order B, FB-32).
  const { cases: _cases, ...neither } = example;
  expect(checkScenario(neither)).toEqual(neither);
  // An arrival brings a number of tokens or, for a JSON net, documents: one of the two.
  const arrival = { atTime: 1, place: 'p_eingang' };
  expect(
    checkScenario({ ...example, arrivals: [{ ...arrival, documents: [{ id: 'A-1' }] }] }).arrivals,
  ).toHaveLength(1);
  expect(() => checkScenario({ ...example, arrivals: [arrival] })).toThrow(
    "exactly one of 'count' and 'documents' is required at /arrivals/0",
  );
  expect(() => checkScenario({ ...example, arrivals: [{ ...arrival, count: 1, documents: [1] }] })).toThrow(
    '/arrivals/0',
  );
});

it('has a default: one case, policy random, seed 1, at most 10000 steps (FA-32)', () => {
  const arcs = [
    { source: 'a', target: 't', weight: 1 },
    { source: 't', target: 'b', weight: 1 },
  ];
  const places = [
    { id: 'a', initialTokens: 0 },
    { id: 'b', initialTokens: 0 },
  ];
  const net = { id: 'n', places, transitions: [{ id: 't' }], arcs };
  const scenario = defaultScenario(net, 'n.wfn');
  expect(scenario).toEqual({
    format: 'scenario',
    version: 1,
    net: 'n.wfn',
    kernel: 'pt',
    cases: 1,
    policy: { name: 'random' },
    seed: 1,
    end: { maxSteps: 10000 },
  });
  expect(checkScenario(scenario)).toBe(scenario);
  expect(scenarioHash(scenario)).toBe(scenarioHash({ ...scenario }));
  expect(scenarioHash({ ...scenario, seed: 2 })).not.toBe(scenarioHash(scenario));

  // Without a unique start place the net's own marking applies.
  const cycle = {
    ...net,
    places: [{ id: 'a', initialTokens: 2 }, places[1]],
    arcs: [...arcs, { source: 'b', target: 't', weight: 1 }],
  };
  expect(
    defaultScenario({ ...cycle, arcs: [...cycle.arcs, { source: 't', target: 'a', weight: 1 }] }),
  ).toMatchObject({
    initialMarking: { a: 2 },
  });
});

it('takes a unit of time that does not change the version, and rejects another (H164)', () => {
  const net = { id: 'n', places: [{ id: 'a', initialTokens: 1 }], transitions: [], arcs: [] };
  const plain = defaultScenario(net as never, 'n.wfn');
  for (const unit of ['minutes', 'hours', 'days'])
    expect(scenarioHash(checkScenario({ ...plain, unit }))).toBe(scenarioHash(plain));
  expect(() => checkScenario({ ...plain, unit: 'weeks' })).toThrow('scenario');
});
