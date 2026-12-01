import { type Kernel, kernels } from '@petri/kernel-api';
import { checkWellFormed, type Net } from '@petri/model';
import Type from 'typebox';

/**
 * Kernel for place/transition nets (FA-12): a marking is a number per place, an enabled transition has
 * exactly one binding, and there are no wake-up times.
 */
export function createPtKernel(net: Net): Kernel {
  const error = checkWellFormed(net).find((f) => f.severity === 'error');
  if (error) throw new Error(`net '${net.id}' is not well-formed: ${error.message.en}`);

  const places = net.places.map((p) => p.id).sort();
  const transitions = net.transitions.map((t) => t.id).sort();
  const arcsOf = () => Object.fromEntries(transitions.map((t) => [t, [] as [string, number][]]));
  const pre = arcsOf();
  const post = arcsOf();
  for (const arc of net.arcs) {
    if (Object.hasOwn(pre, arc.target)) pre[arc.target].push([arc.source, arc.weight]);
    else post[arc.source].push([arc.target, arc.weight]);
  }
  for (const arcs of [...Object.values(pre), ...Object.values(post)])
    arcs.sort(([a], [b]) => (a < b ? -1 : 1));

  const delays = new Map(net.transitions.map((t) => [t.id, t.delay]));
  const initial = new Map(net.places.map((p) => [p.id, p.initialTokens]));
  let marking: Record<string, number> = Object.fromEntries(places.map((p) => [p, initial.get(p) ?? 0]));

  const isEnabled = (t: string) => {
    if (!Object.hasOwn(pre, t)) throw new Error(`unknown transition '${t}'`);
    return pre[t].every(([p, weight]) => marking[p] >= weight);
  };

  return {
    places: () => places,
    transitions: () => transitions,
    marking: () => ({ ...marking }),
    setMarking(place, tokens) {
      if (!Object.hasOwn(marking, place)) throw new Error(`unknown place '${place}'`);
      if (typeof tokens !== 'number' || !Number.isInteger(tokens) || tokens < 0)
        throw new Error(`kernel 'pt' needs a number of tokens of at least 0 for place '${place}'`);
      marking[place] = tokens;
    },
    isEnabled,
    bindings: (t) => (isEnabled(t) ? [null] : []),
    fire(t) {
      if (!isEnabled(t)) throw new Error(`transition '${t}' is not enabled`);
      for (const [p, weight] of pre[t]) marking[p] -= weight;
      for (const [p, weight] of post[t]) marking[p] += weight;
      const delay = delays.get(t);
      return {
        consumed: Object.fromEntries(pre[t]),
        produced: Object.fromEntries(post[t]),
        ...(delay ? { delay } : {}),
      };
    },
    wakeTimes: () => [],
    snapshot: () => ({ ...marking }),
    restore(snapshot) {
      marking = { ...(snapshot as Record<string, number>) };
    },
  };
}

kernels.register({
  id: 'pt',
  names: { de: 'Einfaches Petri-Netz', en: 'Place/transition net' },
  optionsSchema: Type.Object({}, { additionalProperties: false }),
  create: createPtKernel,
});
