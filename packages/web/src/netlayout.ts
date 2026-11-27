import { Graph, layout } from '@dagrejs/dagre';
import type { Net } from '@petri/model';

export type Point = [x: number, y: number];

/** The arrangement of a net (UI-05): places and transitions by their middle, arcs as lines between their edges. */
export interface NetLayout {
  width: number;
  height: number;
  nodes: Record<string, Point>;
  arcs: { source: string; target: string; weight: number; points: Point[] }[];
}

/** Radius of a place; half width and half height of a transition. */
export const SHAPE = { place: 15, transition: [7, 19] } as const;

const cache = new WeakMap<Net, NetLayout>();

/**
 * Lays a net out from left to right, in layers. The same net gives the same arrangement: nodes and arcs
 * go in in ascending order, and the layout has no random part.
 */
export function layoutNet(net: Net): NetLayout {
  const known = cache.get(net);
  if (known) return known;
  const places = new Set(net.places.map((p) => p.id));
  const graph = new Graph();
  // Labels stand below places and above transitions, so neighbouring layers can stand close.
  // `align` keeps a node on the line of what follows it: a sequence runs straight instead of in steps.
  graph.setGraph({ rankdir: 'LR', align: 'UR', nodesep: 12, ranksep: 28, marginx: 56, marginy: 16 });
  graph.setDefaultEdgeLabel(() => ({}));
  for (const id of [...net.places, ...net.transitions].map((node) => node.id).sort())
    graph.setNode(id, { width: 36, height: 84 });
  const arcs = [...net.arcs].sort((a, b) => (`${a.source} ${a.target}` < `${b.source} ${b.target}` ? -1 : 1));
  for (const arc of arcs) graph.setEdge(arc.source, arc.target);
  layout(graph);

  const nodes: Record<string, Point> = {};
  for (const id of graph.nodes()) nodes[id] = [graph.node(id).x, graph.node(id).y];
  /** Where the line from the middle of a node towards a point leaves its shape. */
  const edge = (id: string, [tx, ty]: Point): Point => {
    const [x, y] = nodes[id];
    const [dx, dy] = [tx - x, ty - y];
    const length = Math.hypot(dx, dy) || 1;
    const [w, h] = SHAPE.transition;
    const reach = places.has(id)
      ? SHAPE.place / length
      : Math.min(w / Math.abs(dx || 1e-9), h / Math.abs(dy || 1e-9));
    return [x + dx * reach, y + dy * reach];
  };
  const back = new Set(net.arcs.map((arc) => `${arc.target} ${arc.source}`));
  const result: NetLayout = {
    width: graph.graph().width ?? 0,
    height: graph.graph().height ?? 0,
    nodes,
    arcs: arcs.map((arc) => {
      // The layout gives the bends; its first and last point lie on the box of the node, not on its shape.
      let bends: Point[] = (graph.edge(arc.source, arc.target).points ?? [])
        .slice(1, -1)
        .map((p: { x: number; y: number }) => [p.x, p.y]);
      const [from, to] = [nodes[arc.source], nodes[arc.target]];
      // Two arcs between the same nodes in opposite directions would lie on each other: each bows to its right.
      if (back.has(`${arc.source} ${arc.target}`)) {
        const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
        bends = [
          [
            (from[0] + to[0]) / 2 - ((to[1] - from[1]) / length) * 14,
            (from[1] + to[1]) / 2 + ((to[0] - from[0]) / length) * 14,
          ],
        ];
      }
      // A bend on the straight line between the two nodes adds nothing.
      if (
        bends.length === 1 &&
        !back.has(`${arc.source} ${arc.target}`) &&
        from[1] === to[1] &&
        bends[0][1] === from[1]
      )
        bends = [];
      return {
        ...arc,
        points: [edge(arc.source, bends[0] ?? to), ...bends, edge(arc.target, bends.at(-1) ?? from)],
      };
    }),
  };
  cache.set(net, result);
  return result;
}
