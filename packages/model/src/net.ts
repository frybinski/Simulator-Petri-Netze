import Type, { type Static } from 'typebox';
import { canonicalJson, sha256 } from './hash.ts';
import type { Text } from './registry.ts';

const closed = { additionalProperties: false };
const Id = Type.String({ minLength: 1 });
const Label = Type.Optional(Type.String({ minLength: 1 }));

export const PlaceKind = Type.Union([
  Type.Literal('start'),
  Type.Literal('end'),
  Type.Literal('capacity'),
  Type.Literal('carrier'),
  Type.Literal('place'),
]);
export type PlaceKind = Static<typeof PlaceKind>;

export const Place = Type.Object(
  { id: Id, label: Label, kind: Type.Optional(PlaceKind), initialTokens: Type.Integer({ minimum: 0 }) },
  closed,
);
/**
 * The schema is that of a place of a simple net. In a JSON net (Fritsch 2025, Def. 8.5.1) a place also has
 * a schema (JSON Schema) and its initial marking, an array of JSON documents; `initialTokens` is then the
 * number of its tokens, the children of that array.
 */
export type Place = Static<typeof Place> & { schema?: unknown; marking?: unknown[] };

/**
 * A transition without a label is silent. `delay` is the time until what a firing produces is available.
 * Firing takes no time: the time is at the tokens, as in nets with data at tokens. A net with a delay
 * counts time (see the engine).
 */
export const Transition = Type.Object(
  { id: Id, label: Label, delay: Type.Optional(Type.Integer({ minimum: 0 })) },
  closed,
);
/**
 * What a transition of a JSON net is inscribed with, all in Jsonnet: helpers that end with `;`, an
 * expression per key or value variable of its output arcs, a guard, and a delay that depends on the
 * binding. The variables of the incident arcs are in scope.
 */
export interface Inscription {
  preface?: string;
  outputs?: Record<string, string>;
  guard?: string;
  delay?: string;
}
export type Transition = Static<typeof Transition> & { inscription?: Inscription };

export const Arc = Type.Object({ source: Id, target: Id, weight: Type.Integer({ minimum: 1 }) }, closed);
/**
 * The inscription of an arc of a JSON net (Def. 8.5.1 (4)): a filter expression (JSONPath) and the names
 * of the variables for the key, the value and the document around it. A variable that is not named is
 * not used.
 */
export interface FilterTuple {
  path: string;
  key?: string;
  value?: string;
  document?: string;
}
export type Arc = Static<typeof Arc> & { filter?: FilterTuple };

export const Net = Type.Object(
  { id: Id, places: Type.Array(Place), transitions: Type.Array(Transition), arcs: Type.Array(Arc) },
  closed,
);
export interface Net {
  id: string;
  places: Place[];
  transitions: Transition[];
  arcs: Arc[];
}

/** A net with an inscription of a JSON net at one of its elements. Its tokens are JSON documents. */
export const isJsonNet = (net: Net): boolean =>
  net.places.some((p) => p.marking !== undefined || p.schema !== undefined) ||
  net.arcs.some((a) => a.filter !== undefined) ||
  net.transitions.some((t) => t.inscription !== undefined);

const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** The same net with places, transitions and arcs in ascending order. The order in a file has no meaning. */
export function normalizeNet(net: Net): Net {
  return {
    id: net.id,
    places: [...net.places].sort((a, b) => cmp(a.id, b.id)),
    transitions: [...net.transitions].sort((a, b) => cmp(a.id, b.id)),
    arcs: [...net.arcs].sort((a, b) => cmp(a.source, b.source) || cmp(a.target, b.target)),
  };
}

/** Version of a net: SHA-256 over its normalized content. The net's id is a name and not part of the content. */
export function netHash(net: Net): string {
  const { places, transitions, arcs } = normalizeNet(net);
  return sha256(canonicalJson({ places, transitions, arcs }));
}

/** Preset and postset of every node. */
export function neighbours(net: Net): { pre: Map<string, string[]>; post: Map<string, string[]> } {
  const ids = [...net.places, ...net.transitions].map((n) => n.id);
  const pre = new Map(ids.map((id) => [id, [] as string[]]));
  const post = new Map(ids.map((id) => [id, [] as string[]]));
  for (const arc of net.arcs) {
    post.get(arc.source)?.push(arc.target);
    pre.get(arc.target)?.push(arc.source);
  }
  return { pre, post };
}

export type Severity = 'error' | 'warning' | 'note';

export interface Finding {
  rule: string;
  severity: Severity;
  elements: string[];
  message: Text;
}

/** Well-formedness (FA-50). Kernels refuse nets with errors; the check block reports all findings. */
export function checkWellFormed(net: Net): Finding[] {
  const findings: Finding[] = [];
  const add = (rule: string, severity: Severity, elements: string[], de: string, en: string) =>
    findings.push({ rule: `wellformed/${rule}`, severity, elements, message: { de, en } });
  const quote = (ids: string[]) => ids.map((id) => `'${id}'`).join(', ');

  const places = new Set(net.places.map((p) => p.id));
  const transitions = new Set(net.transitions.map((t) => t.id));
  const seen = new Set<string>();
  for (const { id } of [...net.places, ...net.transitions]) {
    if (seen.has(id))
      add(
        'unique-ids',
        'error',
        [id],
        `Die Kennung '${id}' ist mehrfach vergeben.`,
        `The id '${id}' is used more than once.`,
      );
    seen.add(id);
    // Markings are JSON objects keyed by id, so an id must not shadow a built-in property name.
    if (id in {})
      add('reserved-id', 'error', [id], `Die Kennung '${id}' ist reserviert.`, `The id '${id}' is reserved.`);
  }
  for (const p of net.places)
    if (!Number.isInteger(p.initialTokens) || p.initialTokens < 0)
      add(
        'initial-tokens',
        'error',
        [p.id],
        `Die Anfangsmarken der Stelle '${p.id}' sind keine ganze Zahl ab 0.`,
        `The initial tokens of place '${p.id}' are not an integer of at least 0.`,
      );

  const connected = new Set<string>();
  const pairs = new Set<string>();
  for (const arc of net.arcs) {
    const ends = [arc.source, arc.target];
    const fromPlace = places.has(arc.source) && transitions.has(arc.target);
    const fromTransition = transitions.has(arc.source) && places.has(arc.target);
    if (!fromPlace && !fromTransition)
      add(
        'arc-ends',
        'error',
        ends,
        `Die Kante von ${quote([arc.source])} nach ${quote([arc.target])} verbindet nicht eine Stelle mit einer Transition.`,
        `The arc from ${quote([arc.source])} to ${quote([arc.target])} does not connect a place with a transition.`,
      );
    else for (const id of ends) connected.add(id);
    if (!Number.isInteger(arc.weight) || arc.weight < 1)
      add(
        'arc-weight',
        'error',
        ends,
        `Das Gewicht der Kante von ${quote([arc.source])} nach ${quote([arc.target])} ist keine ganze Zahl ab 1.`,
        `The weight of the arc from ${quote([arc.source])} to ${quote([arc.target])} is not an integer of at least 1.`,
      );
    const pair = JSON.stringify(ends);
    if (pairs.has(pair))
      add(
        'parallel-arcs',
        'error',
        ends,
        `Zwischen ${quote([arc.source])} und ${quote([arc.target])} gibt es mehrere Kanten derselben Richtung.`,
        `There are several arcs in the same direction between ${quote([arc.source])} and ${quote([arc.target])}.`,
      );
    pairs.add(pair);
  }
  for (const id of seen)
    if (!connected.has(id))
      add('isolated', 'warning', [id], `Der Knoten '${id}' hat keine Kante.`, `The node '${id}' has no arc.`);
  return findings;
}

export interface Roles {
  /** Kind of every place: the explicit kind of the net if given, otherwise derived from the structure. */
  kinds: Record<string, PlaceKind>;
  starts: string[];
  ends: string[];
  /** The start and end place, if there is exactly one of each kind. */
  start?: string;
  end?: string;
  /** Nodes of the case flow that are not on a path from start to end. Empty unless start and end are unique. */
  offPath: string[];
  /** Exactly one start place without preset, one end place without postset, every node of the case flow on a path. */
  isWorkflowNet: boolean;
}

/**
 * Kinds of the places, case flow and workflow-net property.
 *
 * A place without explicit kind is a resource place if it carries initial tokens, has the shape of a capacity
 * (preset = postset, not empty) or of a carrier (preset and postset disjoint, not empty) and every transition
 * around it keeps an input and an output place in the case flow.
 */
export function analyzeRoles(net: Net): Roles {
  const { pre, post } = neighbours(net);
  const before = (id: string) => pre.get(id) ?? [];
  const after = (id: string) => post.get(id) ?? [];

  const shape = (p: Place): 'capacity' | 'carrier' | undefined => {
    const i = before(p.id);
    const o = after(p.id);
    if (p.initialTokens === 0 || i.length === 0 || o.length === 0) return undefined;
    if (i.length === o.length && i.every((t) => o.includes(t))) return 'capacity';
    return i.some((t) => o.includes(t)) ? undefined : 'carrier';
  };
  const candidates = new Set(
    net.places
      .filter((p) => (p.kind ? p.kind === 'capacity' || p.kind === 'carrier' : shape(p)))
      .map((p) => p.id),
  );
  const inCaseFlow = (t: string) =>
    before(t).some((p) => !candidates.has(p)) && after(t).some((p) => !candidates.has(p));

  const kinds: Record<string, PlaceKind> = {};
  for (const p of net.places) {
    const i = before(p.id);
    const o = after(p.id);
    if (p.kind) kinds[p.id] = p.kind;
    else if (i.length === 0 && o.length > 0) kinds[p.id] = 'start';
    else if (o.length === 0 && i.length > 0) kinds[p.id] = 'end';
    else kinds[p.id] = (candidates.has(p.id) && [...i, ...o].every(inCaseFlow) && shape(p)) || 'place';
  }

  const ofKind = (kind: PlaceKind) => net.places.filter((p) => kinds[p.id] === kind).map((p) => p.id);
  const starts = ofKind('start');
  const ends = ofKind('end');
  const start = starts.length === 1 ? starts[0] : undefined;
  const end = ends.length === 1 ? ends[0] : undefined;

  const offPath: string[] = [];
  if (start !== undefined && end !== undefined) {
    const isResource = (id: string) => kinds[id] === 'capacity' || kinds[id] === 'carrier';
    const reach = (from: string, next: (id: string) => string[]) => {
      const found = new Set([from]);
      const todo = [from];
      for (let id = todo.pop(); id !== undefined; id = todo.pop())
        for (const n of next(id))
          if (!found.has(n) && !isResource(n)) {
            found.add(n);
            todo.push(n);
          }
      return found;
    };
    const forward = reach(start, after);
    const backward = reach(end, before);
    for (const { id } of [...net.places, ...net.transitions])
      if (!isResource(id) && !(forward.has(id) && backward.has(id))) offPath.push(id);
  }
  const isWorkflowNet =
    start !== undefined &&
    end !== undefined &&
    before(start).length === 0 &&
    after(end).length === 0 &&
    offPath.length === 0;
  return { kinds, starts, ends, start, end, offPath, isWorkflowNet };
}

/** Workflow net (FA-51): exactly one start place, exactly one end place, every node of the case flow on a path. */
export function checkWorkflow(net: Net): Finding[] {
  const { starts, ends, start, end, offPath } = analyzeRoles(net);
  const { pre, post } = neighbours(net);
  const findings: Finding[] = [];
  const add = (rule: string, elements: string[], de: string, en: string) =>
    findings.push({ rule: `workflow/${rule}`, severity: 'error', elements, message: { de, en } });

  if (starts.length !== 1)
    add(
      'start',
      starts,
      `Ein Workflow-Netz hat genau eine Startstelle, dieses Netz hat ${starts.length}.`,
      `A workflow net has exactly one start place, this net has ${starts.length}.`,
    );
  if (ends.length !== 1)
    add(
      'end',
      ends,
      `Ein Workflow-Netz hat genau eine Endstelle, dieses Netz hat ${ends.length}.`,
      `A workflow net has exactly one end place, this net has ${ends.length}.`,
    );
  if (start !== undefined && pre.get(start)?.length)
    add(
      'start-preset',
      [start],
      `Die Startstelle '${start}' hat einen Vorbereich.`,
      `The start place '${start}' has a preset.`,
    );
  if (end !== undefined && post.get(end)?.length)
    add(
      'end-postset',
      [end],
      `Die Endstelle '${end}' hat einen Nachbereich.`,
      `The end place '${end}' has a postset.`,
    );
  if (offPath.length > 0)
    add(
      'path',
      offPath,
      `Nicht jeder Knoten liegt auf einem Weg von der Startstelle zur Endstelle: ${offPath.join(', ')}.`,
      `Not every node lies on a path from the start place to the end place: ${offPath.join(', ')}.`,
    );
  return findings;
}
