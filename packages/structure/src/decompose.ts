/** Pattern of a fragment (FA-72). `loop` is a branch that leads back to an earlier merge. */
export type Pattern = 'sequence' | 'conflict' | 'split' | 'loop' | 'rest';

/**
 * A part of the case flow with one entry and one exit. Entry and exit are elements of the fragment around
 * it; `content` holds what lies between them.
 */
export interface Fragment {
  id: string;
  pattern: Pattern;
  /** Sequences and branches are a `sequence`, a loop is a `return-path`, a rest is an `area`. A conflict or split has no picture of its own: its entry, its exit and its branches make it up. */
  idiom?: 'sequence' | 'return-path' | 'area';
  entry: string;
  exit: string;
  /**
   * Sequence and loop: elements and fragments in the order of the flow. Conflict and split: the branches,
   * return paths last. Rest: its inner elements and its fragments.
   */
  content: (string | Fragment)[];
  /** Only a rest: its arcs that are in no fragment inside it. */
  arcs?: [source: string, target: string][];
}

/** An edge of the graph under reduction: an arc of the net, or everything already reduced between two nodes. */
interface Edge {
  from: string;
  to: string;
  /** Empty for an arc of the net. */
  items: (string | Fragment)[];
}

export interface CaseFlow {
  places: Set<string>;
  transitions: Set<string>;
  arcs: [source: string, target: string][];
  start: string;
  end: string;
}

const draft = (pattern: Pattern, entry: string, exit: string, content: Fragment['content']): Fragment => ({
  id: '',
  pattern,
  ...(pattern === 'sequence' ? { idiom: 'sequence' } : pattern === 'loop' ? { idiom: 'return-path' } : {}),
  ...(pattern === 'rest' ? { idiom: 'area' } : {}),
  entry,
  exit,
  content,
});

const firstElement = (item: string | Fragment): string =>
  typeof item === 'string' ? item : (item.content.map(firstElement).find((id) => id !== '') ?? '');

/**
 * Decomposes the case flow into fragments by complete reduction (FA-72): a node with one way in and one way
 * out joins a sequence; several ways between the same two nodes become a conflict (between places), a split
 * (between transitions) or a loop (ways back between places). Whatever cannot be reduced becomes a rest.
 *
 * shortcut: a remainder that cannot be reduced becomes one rest between the outermost nodes it has, also if
 * only a part of it is irreducible; find the smallest regions with one entry and one exit (dominators) when
 * nets with small irreducible parts inside larger structures show up.
 */
export function decompose(flow: CaseFlow): Fragment {
  const { start, end } = flow;
  const isPlace = (id: string) => flow.places.has(id);
  const nodes = [...flow.places, ...flow.transitions].sort();
  let edges: Edge[] = [...flow.arcs]
    .sort(([a, b], [c, d]) => (a < c ? -1 : a > c ? 1 : b < d ? -1 : 1))
    .map(([from, to]) => ({ from, to, items: [] }));
  /** Loops that start and end at the same node, shown right after it. */
  const attached = new Map<string, Fragment[]>();
  const withLoops = (id: string) => [id, ...(attached.get(id) ?? [])];

  // Distance from the start: of two nodes that are joined both ways, the nearer one is the entry.
  const distance = new Map([[start, 0]]);
  for (const queue = [start]; queue.length > 0; ) {
    const id = queue.shift() as string;
    for (const [source, target] of flow.arcs)
      if (source === id && !distance.has(target)) {
        distance.set(target, (distance.get(id) ?? 0) + 1);
        queue.push(target);
      }
  }
  const earlier = (a: string, b: string) => {
    const [da, db] = [distance.get(a) ?? 0, distance.get(b) ?? 0];
    return da < db || (da === db && a < b);
  };

  const reduceLoopsAt = (node: string): boolean => {
    const loops = edges.filter((e) => e.from === node && e.to === node);
    if (loops.length === 0) return false;
    edges = edges.filter((e) => !loops.includes(e));
    const branches = loops.map((e) => draft(isPlace(node) ? 'loop' : 'sequence', node, node, e.items));
    const pattern = isPlace(node) ? 'conflict' : 'rest';
    const list = attached.get(node) ?? [];
    const present = list.find((f) => f.pattern === pattern);
    if (present) present.content.push(...branches);
    else attached.set(node, [...list, draft(pattern, node, node, branches)]);
    return true;
  };

  const reduceSeriesAt = (node: string): boolean => {
    if (node === start || node === end) return false;
    const into = edges.filter((e) => e.to === node);
    const out = edges.filter((e) => e.from === node);
    if (into.length !== 1 || out.length !== 1) return false;
    const joined = {
      from: into[0].from,
      to: out[0].to,
      items: [...into[0].items, ...withLoops(node), ...out[0].items],
    };
    edges = [...edges.filter((e) => e !== into[0] && e !== out[0]), joined];
    return true;
  };

  const reduceBetween = (a: string, b: string): boolean => {
    const between = edges.filter((e) => (e.from === a && e.to === b) || (e.from === b && e.to === a));
    if (between.length < 2) return false;
    const oneWay = between.every((e) => e.from === between[0].from);
    const entry = oneWay ? between[0].from : earlier(a, b) ? a : b;
    const exit = entry === a ? b : a;
    const pattern: Pattern =
      isPlace(a) && isPlace(b) ? 'conflict' : !isPlace(a) && !isPlace(b) && oneWay ? 'split' : 'rest';
    const bond = draft(pattern, entry, exit, []);
    const arcs: [string, string][] = [];
    for (const edge of between) {
      const [only] = edge.items;
      const forward = edge.from === entry;
      const same =
        edge.items.length === 1 &&
        typeof only !== 'string' &&
        only.pattern === pattern &&
        only.entry === entry;
      if (same && forward && only.exit === exit) {
        // A fragment of the same kind between the same nodes: its branches join the new one.
        bond.content.push(...only.content);
        arcs.push(...(only.arcs ?? []));
      } else if (pattern === 'rest' && edge.items.length === 0) arcs.push([edge.from, edge.to]);
      else
        bond.content.push(
          draft(pattern === 'rest' || forward ? 'sequence' : 'loop', edge.from, edge.to, edge.items),
        );
    }
    const rank = (f: string | Fragment) => (typeof f !== 'string' && f.pattern === 'loop' ? 1 : 0);
    bond.content.sort((x, y) => rank(x) - rank(y) || (firstElement(x) < firstElement(y) ? -1 : 1));
    if (pattern === 'rest') bond.arcs = arcs.sort();
    edges = [...edges.filter((e) => !between.includes(e)), { from: entry, to: exit, items: [bond] }];
    return true;
  };

  for (let changed = true; changed; ) {
    changed = false;
    for (const node of nodes) changed = reduceLoopsAt(node) || changed;
    for (const node of nodes) changed = reduceSeriesAt(node) || changed;
    for (const edge of [...edges])
      if (edges.includes(edge) && edge.from !== edge.to)
        changed = reduceBetween(edge.from, edge.to) || changed;
  }

  let content: Fragment['content'];
  if (edges.length === 1 && edges[0].from === start && edges[0].to === end) {
    content = [...withLoops(start), ...edges[0].items, ...withLoops(end)];
  } else {
    // What is left cannot be reduced. A single way in at the start and a single way out at the end still
    // belong to the sequence around the rest.
    const before = withLoops(start);
    const after = withLoops(end);
    let entry = start;
    let exit = end;
    const first = edges.filter((e) => e.from === start);
    if (first.length === 1 && edges.filter((e) => e.to === first[0].to).length === 1 && first[0].to !== end) {
      entry = first[0].to;
      before.push(...first[0].items, ...withLoops(entry));
      edges = edges.filter((e) => e !== first[0]);
    }
    const last = edges.filter((e) => e.to === end);
    if (
      last.length === 1 &&
      edges.filter((e) => e.from === last[0].from).length === 1 &&
      last[0].from !== entry
    ) {
      exit = last[0].from;
      after.unshift(...withLoops(exit), ...last[0].items);
      edges = edges.filter((e) => e !== last[0]);
    }
    const inner = [...new Set(edges.flatMap((e) => [e.from, e.to]))]
      .filter((id) => id !== entry && id !== exit)
      .sort((x, y) => (earlier(x, y) ? -1 : 1));
    const rest = draft('rest', entry, exit, inner.flatMap(withLoops));
    const inside = edges.flatMap((edge): Fragment[] => {
      const [only] = edge.items;
      if (edge.items.length === 1 && typeof only !== 'string') return [only];
      return edge.items.length > 0 ? [draft('sequence', edge.from, edge.to, edge.items)] : [];
    });
    rest.content.push(...inside.sort((x, y) => (firstElement(x) < firstElement(y) ? -1 : 1)));
    rest.arcs = edges.filter((e) => e.items.length === 0).map((e): [string, string] => [e.from, e.to]);
    content = [...before, rest, ...after];
  }

  const root = draft('sequence', start, end, content);
  let count = 0;
  const number = (fragment: Fragment) => {
    fragment.id = `f${++count}`;
    for (const item of fragment.content) if (typeof item !== 'string') number(item);
  };
  number(root);
  return root;
}

/** All fragments of a tree, the root first. */
export function fragmentsOf(root: Fragment): Fragment[] {
  return [root, ...root.content.flatMap((item) => (typeof item === 'string' ? [] : fragmentsOf(item)))];
}

/**
 * The arcs that a tree of fragments stands for: what a picture built from the tree connects. It equals the
 * arcs of the case flow; that is the fidelity of the structure (FA-95).
 */
export function fragmentLinks(fragment: Fragment): [source: string, target: string][] {
  const { pattern, entry, exit, content } = fragment;
  if (pattern === 'conflict' || pattern === 'split')
    return content.flatMap((branch) => (typeof branch === 'string' ? [] : fragmentLinks(branch)));
  const inside = content.flatMap((item) => (typeof item === 'string' ? [] : fragmentLinks(item)));
  if (pattern === 'rest') return [...(fragment.arcs ?? []), ...inside];
  // Sequence and loop: a chain from the entry to the exit. A fragment in the chain links its own ends.
  const links: [string, string][] = [];
  let previous: string | undefined = entry;
  for (const item of content) {
    if (typeof item === 'string') {
      // The root names its own entry and exit in its content.
      if (previous !== undefined && previous !== item) links.push([previous, item]);
      previous = item;
    } else if (item.entry !== item.exit) previous = undefined;
  }
  if (previous !== undefined && previous !== exit) links.push([previous, exit]);
  return [...links, ...inside];
}
