import type { Net } from '@petri/model';

/** Limits of an exploration (FA-53). */
export interface Limits {
  maxStates: number;
  maxTokens: number;
}

/** The reachability graph of a place/transition net, complete unless `stopped` is set. */
export interface Exploration {
  places: string[];
  transitions: string[];
  /** The reachable markings in breadth-first order, each aligned with `places`. Index 0 is the initial marking. */
  markings: Int32Array[];
  /** Per marking its firings: [index of the transition, index of the next marking]. */
  edges: [number, number][][];
  /** Per marking how it was reached first: [index of the previous marking, index of the transition]. */
  parent: ([number, number] | undefined)[];
  /** The limit that stopped the exploration, with the marking beyond it and the marking it came from. */
  stopped?: { limit: keyof Limits; place?: string; marking: Int32Array; from?: number; path: string[] };
}

/** Explores the markings reachable from `initial`, breadth first, transitions in ascending order. */
export function explore(net: Net, initial: Record<string, number>, limits: Limits): Exploration {
  const places = net.places.map((p) => p.id).sort();
  const transitions = net.transitions.map((t) => t.id).sort();
  const placeIndex = new Map(places.map((p, i) => [p, i]));
  const transitionIndex = new Map(transitions.map((t, i) => [t, i]));
  const pre = transitions.map(() => [] as [number, number][]);
  const post = transitions.map(() => [] as [number, number][]);
  for (const arc of net.arcs) {
    const t = transitionIndex.get(arc.target);
    if (t !== undefined) pre[t].push([placeIndex.get(arc.source) ?? 0, arc.weight]);
    else post[transitionIndex.get(arc.source) ?? 0].push([placeIndex.get(arc.target) ?? 0, arc.weight]);
  }

  const start = Int32Array.from(places, (p) => initial[p] ?? 0);
  const graph: Exploration = { places, transitions, markings: [start], edges: [[]], parent: [undefined] };
  const tooMany = start.findIndex((n) => n > limits.maxTokens);
  if (tooMany >= 0)
    return { ...graph, stopped: { limit: 'maxTokens', place: places[tooMany], marking: start, path: [] } };

  const seen = new Map([[start.join(), 0]]);
  for (let s = 0; s < graph.markings.length; s++) {
    const marking = graph.markings[s];
    for (let t = 0; t < transitions.length; t++) {
      if (!pre[t].every(([p, weight]) => marking[p] >= weight)) continue;
      const next = marking.slice();
      for (const [p, weight] of pre[t]) next[p] -= weight;
      for (const [p, weight] of post[t]) next[p] += weight;
      const key = next.join();
      let target = seen.get(key);
      if (target === undefined) {
        const over = post[t].find(([p]) => next[p] > limits.maxTokens);
        if (over || graph.markings.length >= limits.maxStates) {
          const path = [...pathTo(graph, s), transitions[t]];
          const limit = over ? 'maxTokens' : 'maxStates';
          return {
            ...graph,
            stopped: { limit, place: over && places[over[0]], marking: next, from: s, path },
          };
        }
        target = graph.markings.length;
        seen.set(key, target);
        graph.markings.push(next);
        graph.edges.push([]);
        graph.parent.push([s, t]);
      }
      graph.edges[s].push([t, target]);
    }
  }
  return graph;
}

/** The transitions that lead from the initial marking to a marking, a shortest way. */
export function pathTo(graph: Exploration, state: number): string[] {
  const path: string[] = [];
  for (let step = graph.parent[state]; step; step = graph.parent[step[0]])
    path.unshift(graph.transitions[step[1]]);
  return path;
}

/** The marking as a record of the places with tokens. */
export function markingOf(graph: Exploration, marking: ArrayLike<number>): Record<string, number> {
  return Object.fromEntries(graph.places.flatMap((p, i) => (marking[i] > 0 ? [[p, marking[i]]] : [])));
}
