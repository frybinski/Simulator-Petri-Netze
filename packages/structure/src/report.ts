import {
  analyzeRoles,
  checkWellFormed,
  checkWorkflow,
  type Finding,
  type Net,
  neighbours,
  netHash,
  normalizeNet,
  type PlaceKind,
} from '@petri/model';
import { decompose, type Fragment, fragmentsOf } from './decompose.ts';
import type { Idiom } from './idioms.ts';

export interface ElementReport {
  id: string;
  type: 'place' | 'transition';
  label?: string;
  /** Kind of the node: of a place as in the model, of a transition `silent` or `transition`. */
  kind: PlaceKind | 'silent' | 'transition';
  idiom: Idiom;
  /** Occupancy: the transitions that occupy the capacity. */
  transitions?: string[];
  /** Circulation: the transitions that take a carrier and those that return one. */
  takenAt?: string[];
  returnedAt?: string[];
  /** Occupancy and circulation: the initial tokens of the place, the number of fields or carriers. */
  initialTokens?: number;
}

/** An arc with an idiom: a `group` has a weight above 1, a `path` lies directly inside a rest. */
export interface ArcReport {
  source: string;
  target: string;
  weight: number;
  idiom: 'group' | 'path';
}

/** The result of the structure analysis (FA-74). No names of a language, no pictures, no geometry. */
export interface StructureReport {
  format: 'structure-report';
  version: 1;
  net: { id: string; hash: string };
  /** Findings of the entry rule and notes on the kinds of nodes. */
  notes: Finding[];
  elements: ElementReport[];
  arcs: ArcReport[];
  /** The tree of fragments of the case flow. */
  fragments: Fragment;
  /** How often each idiom occurs. Tokens (`object`) are not part of the structure and are not counted. */
  frequencies: Partial<Record<Idiom, number>>;
}

/**
 * The structure analysis (FA-70 to FA-74): entry rule, kinds of nodes, decomposition, idioms.
 * Without `report` the net is rejected for the domain view; `findings` then say why.
 */
export function analyzeStructure(input: Net): { report?: StructureReport; findings: Finding[] } {
  const malformed = checkWellFormed(input).filter((f) => f.severity === 'error');
  if (malformed.length > 0) return { findings: malformed };

  const notes: Finding[] = [];
  const note = (rule: string, elements: string[], de: string, en: string) =>
    notes.push({ rule: `structure/${rule}`, severity: 'note', elements, message: { de, en } });

  // Entry rule (FA-70): a transition without preset is removed, the place behind it becomes the start place.
  const all = neighbours(input);
  const generators = input.transitions.filter((t) => all.pre.get(t.id)?.length === 0).map((t) => t.id);
  for (const id of generators) {
    const behind = (all.post.get(id) ?? []).join(', ');
    note(
      'generator-removed',
      [id],
      `Die Transition '${id}' hat keinen Vorbereich und wurde entfernt. Dahinter: ${behind}.`,
      `The transition '${id}' has no preset and was removed. Behind it: ${behind}.`,
    );
  }
  const net = normalizeNet({
    ...input,
    transitions: input.transitions.filter((t) => !generators.includes(t.id)),
    arcs: input.arcs.filter((a) => !generators.includes(a.source)),
  });

  const problems = checkWorkflow(net);
  if (problems.length > 0) return { findings: [...notes, ...problems] };
  const roles = analyzeRoles(net);
  const { pre, post } = neighbours(net);
  const isResource = (id: string) => roles.kinds[id] === 'capacity' || roles.kinds[id] === 'carrier';

  // Notes on kinds (FA-71): an explicit kind that differs from the structure, and marked places of the case flow.
  const structural = analyzeRoles({
    ...net,
    places: net.places.map(({ kind: _kind, ...place }) => place),
  }).kinds;
  for (const place of net.places) {
    if (place.kind && place.kind !== structural[place.id])
      note(
        'kind-differs',
        [place.id],
        `Die Stelle '${place.id}' ist als '${place.kind}' angegeben, nach der Struktur wäre sie '${structural[place.id]}'. Die Angabe gilt.`,
        `The place '${place.id}' is given as '${place.kind}', by the structure it would be '${structural[place.id]}'. The given kind applies.`,
      );
    if (place.initialTokens > 0 && roles.kinds[place.id] === 'place')
      note(
        'marked-place',
        [place.id],
        `Die Stelle '${place.id}' hat Anfangsmarken und ist weder Kapazität noch Träger. Sie bleibt im Fallfluss.`,
        `The place '${place.id}' has initial tokens and is neither a capacity nor a carrier. It stays in the case flow.`,
      );
  }

  const flowArcs = net.arcs.filter((a) => !isResource(a.source) && !isResource(a.target));
  const fragments = decompose({
    places: new Set(net.places.filter((p) => !isResource(p.id)).map((p) => p.id)),
    transitions: new Set(net.transitions.map((t) => t.id)),
    arcs: flowArcs.map((a) => [a.source, a.target]),
    start: roles.start as string,
    end: roles.end as string,
  });

  // Idioms by table 1. The numbers of inputs and outputs count without the resource places.
  const inputs = (id: string) => (pre.get(id) ?? []).filter((n) => !isResource(n)).length;
  const outputs = (id: string) => (post.get(id) ?? []).filter((n) => !isResource(n)).length;
  const elements: ElementReport[] = [
    ...net.places.map((p): ElementReport => {
      const kind = roles.kinds[p.id];
      const base = { id: p.id, type: 'place' as const, label: p.label, kind };
      const around = (side: Map<string, string[]>) => [...(side.get(p.id) ?? [])].sort();
      if (kind === 'start') return { ...base, idiom: 'entry' };
      if (kind === 'end') return { ...base, idiom: 'exit' };
      if (kind === 'capacity')
        return {
          ...base,
          idiom: 'occupancy',
          transitions: [...new Set([...around(pre), ...around(post)])].sort(),
          initialTokens: p.initialTokens,
        };
      if (kind === 'carrier')
        return {
          ...base,
          idiom: 'circulation',
          takenAt: around(post),
          returnedAt: around(pre),
          initialTokens: p.initialTokens,
        };
      return { ...base, idiom: outputs(p.id) >= 2 ? 'branch' : inputs(p.id) >= 2 ? 'merge' : 'waiting-area' };
    }),
    ...net.transitions.map((t): ElementReport => {
      const silent = t.label === undefined;
      const idiom =
        inputs(t.id) >= 2
          ? 'join'
          : outputs(t.id) >= 2
            ? 'split'
            : silent && inputs(t.id) === 1
              ? 'pass-through'
              : 'station';
      return { id: t.id, type: 'transition', label: t.label, kind: silent ? 'silent' : 'transition', idiom };
    }),
  ];

  const inArea = new Set(fragmentsOf(fragments).flatMap((f) => (f.arcs ?? []).map((arc) => arc.join(' '))));
  const arcs = net.arcs.flatMap((a): ArcReport[] =>
    a.weight > 1
      ? [{ ...a, idiom: 'group' }]
      : inArea.has(`${a.source} ${a.target}`)
        ? [{ ...a, idiom: 'path' }]
        : [],
  );

  const frequencies: Partial<Record<Idiom, number>> = {};
  const idioms = [...elements, ...arcs, ...fragmentsOf(fragments)].flatMap((x) => (x.idiom ? [x.idiom] : []));
  for (const idiom of idioms.sort()) frequencies[idiom] = (frequencies[idiom] ?? 0) + 1;

  const report: StructureReport = {
    format: 'structure-report',
    version: 1,
    net: { id: input.id, hash: netHash(input) },
    notes,
    elements,
    arcs,
    fragments,
    frequencies,
  };
  return { report, findings: notes };
}
