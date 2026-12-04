import '@petri/kernel-pt';
import { readFileSync } from 'node:fs';
import { checks } from '@petri/checks';
import { checkContract } from '@petri/checks/contract';
import { llms } from '@petri/copilot';
import { createRun, markingAfter, policies, providers, runToEnd } from '@petri/engine';
import { policyContract, providerContract } from '@petri/engine/contract';
import { formats } from '@petri/formats';
import { formatContract } from '@petri/formats/contract';
import { type Kernel, kernels, tokenCount } from '@petri/kernel-api';
import { kernelContract } from '@petri/kernel-api/contract';
import { prepareJsonKernel } from '@petri/kernel-json';
import type { Net } from '@petri/model';
import { defaultScenario } from '@petri/scenario';
import Type from 'typebox';
import { expect, it } from 'vitest';
import { loadExample } from './examples.ts';

/**
 * A second, simple kernel (section 8 of the order): a transition is enabled only if its output places
 * are empty. It is registered here, in a test, without a change to any package.
 */
function createSafeKernel(net: Net): Kernel {
  const pt = kernels.get('pt').create(net);
  const inputs = (t: string) => net.arcs.filter((a) => a.target === t).map((a) => a.source);
  const outputs = (t: string) => net.arcs.filter((a) => a.source === t).map((a) => a.target);
  const isEnabled = (t: string) =>
    pt.isEnabled(t) && outputs(t).every((p) => inputs(t).includes(p) || tokenCount(pt.marking()[p]) === 0);
  return {
    ...pt,
    isEnabled,
    bindings: (t) => (isEnabled(t) ? [null] : []),
    fire(t, binding) {
      if (!isEnabled(t)) throw new Error(`transition '${t}' is not enabled`);
      return pt.fire(t, binding);
    },
  };
}

kernels.register({
  id: 'safe',
  names: { de: 'Sicheres Netz', en: 'Safe net' },
  optionsSchema: Type.Object({}),
  create: createSafeKernel,
});

const net = loadExample('nebenlaeufigkeit.wfn');

const marked = {
  ...net,
  places: net.places.map((p) => ({ ...p, initialTokens: p.kind === 'start' ? 1 : 0 })),
};

// Every block of every extension point passes the contract test of its point.
// The kernel for JSON nets needs Jsonnet before it is created, runs a JSON net, and has arrays as markings.
await prepareJsonKernel(readFileSync(new URL('../packages/jsonnet/wasm/jsonnet.wasm', import.meta.url)));
for (const block of kernels.all())
  if (block.id === 'json') kernelContract(block, loadExample('lieferung.json'), []);
  else kernelContract(block, marked);
// The format for JSON nets carries no simple net unchanged: it passes the contract on a JSON net.
for (const block of formats.all())
  formatContract(block, block.id === 'json-net' ? loadExample('lieferung.json') : undefined);
for (const block of policies.all()) policyContract(block);
const providerOptions: Record<string, object> = { daylight: { period: 24, from: 6, until: 20 } };
for (const block of providers.all()) providerContract(block, providerOptions[block.id]);
// A day without night, as sunrise 0 and sunset 24 in the assumptions give it.
providerContract(providers.get('daylight'), { period: 24, from: 0, until: 24 });
for (const block of checks.all()) {
  checkContract(block, net);
  // A net with all kinds of defects: the contract holds for any net.
  checkContract(block, {
    ...net,
    id: 'broken',
    arcs: [...net.arcs, { source: 'p_1', target: 'gone', weight: 0 }],
  });
}

it('knows the blocks of this stage and the kernel of the test', () => {
  expect(kernels.all().map((b) => b.id)).toEqual(['json', 'pt', 'safe']);
  expect(formats.all().map((b) => b.id)).toEqual(['json', 'json-net', 'pnml', 'wfn']);
  expect(checks.all().map((b) => b.id)).toEqual([
    'boundedness',
    'json-inscriptions',
    'json-net',
    'soundness',
    'wellformed',
    'workflow',
  ]);
  expect(policies.all().map((b) => b.id)).toEqual(['manual', 'priority', 'random', 'weighted']);
  // `anthropic` joins them in the web package (tests/llm.test.ts), which brings the SDK.
  expect(llms.all().map((b) => b.id)).toEqual(['openai', 'recorded']);
});

it('checks a JSON net for what can be said without evaluating it, and offers no check of behaviour', () => {
  const delivery = loadExample('lieferung.json');
  const run = (id: string, checked: typeof net) => checks.get(id).run(checked, {} as never);
  expect(run('json-net', delivery)).toEqual([]);
  expect(run('json-net', net)).toEqual([]);
  // A net that came to be without the reader of the format: the check finds what the reader refuses.
  const broken = {
    ...delivery,
    places: delivery.places.map((p) => (p.id === 's2' ? { ...p, marking: [1, 2] } : p)),
    arcs: delivery.arcs.map((a) => (a.target === 's3' ? { ...a, filter: undefined } : a)),
  };
  expect(run('json-net', broken).map((f) => [f.rule, f.severity, f.elements])).toEqual([
    ['json-net/marking', 'error', ['s2']],
    ['json-net/filter', 'error', ['t', 's3']],
    // Without its filter tuple the arc names no variable: the expression for its key has none to give.
    ['json-net/unknown-output', 'error', ['t']],
  ]);
  // Soundness and boundedness explore indistinguishable tokens: for a JSON net they say only that.
  expect(run('soundness', delivery).map((f) => [f.rule, f.severity])).toEqual([
    ['soundness/json-net', 'note'],
  ]);
  expect(run('boundedness', delivery).map((f) => [f.rule, f.severity])).toEqual([
    ['boundedness/json-net', 'note'],
  ]);
  // Its default scenario asks for the kernel of JSON nets.
  expect(defaultScenario(delivery).kernel).toBe('json');
  expect(defaultScenario(net).kernel).toBe('pt');
});

it('runs a scenario on the second kernel, selected by its name', () => {
  const run = (kernel: string, cases: number) =>
    runToEnd(createRun(net, { ...defaultScenario(net), kernel, cases }));
  expect(run('safe', 1)).toMatchObject({ header: { kernel: 'safe' }, end: { reason: 'completed' } });
  // The kernels differ: the second case cannot enter the occupied end place.
  expect(markingAfter(run('pt', 2))).toEqual({ p_6: 2 });
  expect(markingAfter(run('safe', 2))).toEqual({ p_4: 1, p_5: 1, p_6: 1 });
  expect(run('safe', 2).end.reason).toBe('dead');
});

it('names the registered blocks when an unknown one is asked for', () => {
  expect(() => createRun(net, { ...defaultScenario(net), kernel: 'json-net' })).toThrow(
    "unknown kernel 'json-net' (registered: json, pt, safe)",
  );
});
