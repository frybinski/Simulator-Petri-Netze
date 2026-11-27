import '@petri/kernel-pt';
import { checks } from '@petri/checks';
import { checkContract } from '@petri/checks/contract';
import { createRun, markingAfter, policies, runToEnd } from '@petri/engine';
import { policyContract } from '@petri/engine/contract';
import { formats } from '@petri/formats';
import { formatContract } from '@petri/formats/contract';
import { type Kernel, kernels, tokenCount } from '@petri/kernel-api';
import { kernelContract } from '@petri/kernel-api/contract';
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
for (const block of kernels.all()) kernelContract(block, marked);
for (const block of formats.all()) formatContract(block);
for (const block of policies.all()) policyContract(block);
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
  expect(kernels.all().map((b) => b.id)).toEqual(['pt', 'safe']);
  expect(formats.all().map((b) => b.id)).toEqual(['json', 'pnml', 'wfn']);
  expect(checks.all().map((b) => b.id)).toEqual(['boundedness', 'soundness', 'wellformed', 'workflow']);
  expect(policies.all().map((b) => b.id)).toEqual(['manual', 'priority', 'random', 'weighted']);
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
    "unknown kernel 'json-net' (registered: pt, safe)",
  );
});
