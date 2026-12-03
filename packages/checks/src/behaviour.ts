import {
  analyzeRoles,
  checkWellFormed,
  type Finding,
  isJsonNet,
  type Net,
  type Roles,
  type Severity,
} from '@petri/model';
import Type from 'typebox';
import { registerCheck } from './check.ts';
import { type Exploration, explore, type Limits, markingOf, pathTo } from './reachability.ts';

/** Limits of the reachability graph (FA-53). */
const LimitOptions = Type.Object(
  {
    maxStates: Type.Optional(Type.Integer({ minimum: 1, default: 100_000 })),
    maxTokens: Type.Optional(Type.Integer({ minimum: 1, default: 64 })),
  },
  { additionalProperties: false },
);

const wellFormed = (net: Net) => !checkWellFormed(net).some((f) => f.severity === 'error');

/**
 * The checks of behaviour explore markings of indistinguishable tokens. For a JSON net that says nothing:
 * its firings depend on data (order B, FB-61; Fritsch 2025, 12.4.2 names its formal properties as open).
 */
const notOffered = (check: string, de: string, en: string): Finding => ({
  rule: `${check}/json-net`,
  severity: 'note',
  elements: [],
  message: {
    de: `${de} wird für ein JSON-Netz nicht geprüft: Ob eine Transition schaltet, hängt von den Daten der Marken ab.`,
    en: `${en} is not checked for a JSON net: whether a transition fires depends on the data of the tokens.`,
  },
});

/** One case in the start place, every other place with the initial tokens of the net: what `cases: 1` runs. */
const initialMarking = (net: Net, roles: Roles) =>
  Object.fromEntries(net.places.map((p) => [p.id, p.id === roles.start ? 1 : p.initialTokens]));

const show = (marking: Record<string, number>) =>
  `{${Object.entries(marking)
    .map(([place, tokens]) => `${place}: ${tokens}`)
    .join(', ')}}`;

/** A marking with the way to it, as the evidence of a finding. */
function evidence(graph: Exploration, marking: ArrayLike<number>, path: string[]) {
  const record = markingOf(graph, marking);
  return {
    elements: Object.keys(record),
    marking: show(record),
    de: path.length > 0 ? `Weg dorthin: ${path.join(', ')}.` : 'Das ist die Anfangsmarkierung.',
    en: path.length > 0 ? `Path to it: ${path.join(', ')}.` : 'This is the initial marking.',
  };
}

function limitReached(stopped: NonNullable<Exploration['stopped']>, limits: Limits) {
  return stopped.limit === 'maxStates'
    ? {
        de: `Es gibt mehr als ${limits.maxStates} erreichbare Markierungen`,
        en: `there are more than ${limits.maxStates} reachable markings`,
      }
    : {
        de: `in der Stelle '${stopped.place}' liegen mehr als ${limits.maxTokens} Marken`,
        en: `there are more than ${limits.maxTokens} tokens in the place '${stopped.place}'`,
      };
}

const firedIn = (graph: Exploration) => new Set(graph.edges.flatMap((firings) => firings.map(([t]) => t)));
const neverFired = (graph: Exploration) => {
  const fired = firedIn(graph);
  return graph.transitions.filter((_t, index) => !fired.has(index));
};

/**
 * Soundness of a workflow net over its reachability graph (FA-52), from one token in the start place.
 * An end marking has exactly one token in the end place and none in the other places of the case flow.
 */
function soundness(net: Net, { maxStates = 100_000, maxTokens = 64 }: Partial<Limits>): Finding[] {
  if (isJsonNet(net)) return [notOffered('soundness', 'Soundness', 'Soundness')];
  const roles = analyzeRoles(net);
  if (!wellFormed(net) || !roles.isWorkflowNet || roles.end === undefined) return [];
  const findings: Finding[] = [];
  const add = (rule: string, severity: Severity, elements: string[], de: string, en: string) =>
    findings.push({ rule: `soundness/${rule}`, severity, elements, message: { de, en } });

  const graph = explore(net, initialMarking(net, roles), { maxStates, maxTokens });
  if (graph.stopped) {
    const reason = limitReached(graph.stopped, { maxStates, maxTokens });
    add(
      'undecided',
      'warning',
      [],
      `Soundness ist nicht entschieden: ${reason.de}.`,
      `Soundness is not decided: ${reason.en}.`,
    );
    return findings;
  }

  const end = graph.places.indexOf(roles.end);
  const flow = graph.places.flatMap((p, i) =>
    i === end || roles.kinds[p] === 'capacity' || roles.kinds[p] === 'carrier' ? [] : [i],
  );
  const isEnd = (m: Int32Array) => m[end] === 1 && flow.every((i) => m[i] === 0);

  // The markings from which an end marking is reachable: backwards from the end markings.
  const before = graph.markings.map(() => [] as number[]);
  graph.edges.forEach((firings, s) => {
    for (const [, target] of firings) before[target].push(s);
  });
  const completes = new Set(graph.markings.flatMap((m, s) => (isEnd(m) ? [s] : [])));
  const todo = [...completes];
  for (let s = todo.pop(); s !== undefined; s = todo.pop())
    for (const previous of before[s])
      if (!completes.has(previous)) {
        completes.add(previous);
        todo.push(previous);
      }

  const stuck = graph.markings.flatMap((_m, s) => (completes.has(s) ? [] : [s]));
  if (stuck.length > 0) {
    // A deadlock is the clearest evidence; without one, the first marking that cannot complete.
    const dead = stuck.find((s) => graph.edges[s].length === 0);
    const witness = evidence(graph, graph.markings[dead ?? stuck[0]], pathTo(graph, dead ?? stuck[0]));
    if (dead !== undefined)
      add(
        'option-to-complete',
        'error',
        witness.elements,
        `Verklemmung: In der Markierung ${witness.marking} ist keine Transition aktiviert, und sie ist keine Endmarkierung. ${witness.de}`,
        `Deadlock: no transition is enabled in the marking ${witness.marking}, and it is no end marking. ${witness.en}`,
      );
    else
      add(
        'option-to-complete',
        'error',
        witness.elements,
        `Von der Markierung ${witness.marking} aus ist keine Endmarkierung erreichbar. ${witness.de}`,
        `No end marking is reachable from the marking ${witness.marking}. ${witness.en}`,
      );
  }

  const improper = graph.markings.flatMap((m, s) => (m[end] > 0 && !isEnd(m) ? [s] : []));
  if (improper.length > 0) {
    const several = improper.find((s) => graph.markings[s][end] > 1);
    const state = several ?? improper[0];
    const witness = evidence(graph, graph.markings[state], pathTo(graph, state));
    if (several !== undefined)
      add(
        'proper-completion',
        'error',
        witness.elements,
        `In der Markierung ${witness.marking} liegen ${graph.markings[state][end]} Marken in der Endstelle. ${witness.de}`,
        `There are ${graph.markings[state][end]} tokens in the end place in the marking ${witness.marking}. ${witness.en}`,
      );
    else
      add(
        'proper-completion',
        'error',
        witness.elements,
        `In der Markierung ${witness.marking} liegt eine Marke in der Endstelle, obwohl der Fallfluss nicht leer ist. ${witness.de}`,
        `There is a token in the end place in the marking ${witness.marking} although the case flow is not empty. ${witness.en}`,
      );
  }

  const dead = neverFired(graph);
  if (dead.length > 0)
    add(
      'dead-transition',
      'error',
      dead,
      `Diese Transitionen schalten in keiner erreichbaren Markierung: ${dead.join(', ')}.`,
      `These transitions fire in no reachable marking: ${dead.join(', ')}.`,
    );

  if (findings.length === 0)
    add(
      'sound',
      'note',
      [],
      `Das Netz ist sound (${graph.markings.length} erreichbare Markierungen).`,
      `The net is sound (${graph.markings.length} reachable markings).`,
    );
  return findings;
}

/** For nets that are no workflow nets (FA-54): bounded within the limits, and dead transitions. */
function boundedness(net: Net, { maxStates = 100_000, maxTokens = 64 }: Partial<Limits>): Finding[] {
  if (isJsonNet(net)) return [notOffered('boundedness', 'Beschränktheit', 'Boundedness')];
  const roles = analyzeRoles(net);
  if (!wellFormed(net) || roles.isWorkflowNet) return [];
  const findings: Finding[] = [];
  const add = (rule: string, severity: Severity, elements: string[], de: string, en: string) =>
    findings.push({ rule: `boundedness/${rule}`, severity, elements, message: { de, en } });

  const graph = explore(net, initialMarking(net, roles), { maxStates, maxTokens });
  const { stopped } = graph;
  if (stopped) {
    // Unbounded for certain if the marking beyond the limit covers one on its own way and is larger.
    for (let s = stopped.from; s !== undefined; s = graph.parent[s]?.[0]) {
      const earlier = graph.markings[s];
      if (
        !stopped.marking.every((n, i) => n >= earlier[i]) ||
        stopped.marking.every((n, i) => n === earlier[i])
      )
        continue;
      const witness = evidence(graph, stopped.marking, stopped.path);
      const covered = show(markingOf(graph, earlier));
      add(
        'unbounded',
        'warning',
        witness.elements,
        `Das Netz ist nicht beschränkt: Die Markierung ${witness.marking} überdeckt die Markierung ${covered}, die auf dem Weg zu ihr liegt. ${witness.de}`,
        `The net is not bounded: the marking ${witness.marking} covers the marking ${covered} on the way to it. ${witness.en}`,
      );
      return findings;
    }
    const reason = limitReached(stopped, { maxStates, maxTokens });
    add(
      'undecided',
      'warning',
      [],
      `Beschränktheit und tote Transitionen sind nicht entschieden: ${reason.de}.`,
      `Boundedness and dead transitions are not decided: ${reason.en}.`,
    );
    return findings;
  }

  const most = Math.max(0, ...graph.markings.map((m) => Math.max(0, ...m)));
  add(
    'bounded',
    'note',
    [],
    `Das Netz ist beschränkt (${graph.markings.length} erreichbare Markierungen, höchstens ${most} Marken in einer Stelle).`,
    `The net is bounded (${graph.markings.length} reachable markings, at most ${most} tokens in a place).`,
  );
  const dead = neverFired(graph);
  if (dead.length > 0)
    add(
      'dead-transition',
      'warning',
      dead,
      `Diese Transitionen schalten in keiner erreichbaren Markierung: ${dead.join(', ')}.`,
      `These transitions fire in no reachable marking: ${dead.join(', ')}.`,
    );
  return findings;
}

registerCheck({
  id: 'soundness',
  names: { de: 'Soundness', en: 'Soundness' },
  optionsSchema: LimitOptions,
  run: soundness,
});

registerCheck({
  id: 'boundedness',
  names: { de: 'Beschränktheit', en: 'Boundedness' },
  optionsSchema: LimitOptions,
  run: boundedness,
});
