import type { Language } from '@petri/domainview';
import { analyzeRoles, assertValid, isJsonNet, type Net, netHash } from '@petri/model';
import { Change, type Scenario } from '@petri/scenario';
import Type, { type Static } from 'typebox';
import type { AppState } from './app.ts';
import { ARRIVALS_LIMIT, arrivalTimes, assumptionId, assumptionsAfter } from './assumptions.ts';
import type { Enrichment } from './enrichment.ts';

const closed = { additionalProperties: false };
const Name = Type.String({ minLength: 1 });

/** One answer. Which fields a question uses is told by its `kind`; every field may stay empty. */
export const Answer = Type.Object(
  {
    /** The words of a text question; for a resource its name; for 3.1 the "other" text. */
    text: Type.Optional(Type.String()),
    /** A number, a yes/no, the id of an option, or the ids of several options. */
    value: Type.Optional(
      Type.Union([Type.Number(), Type.Boolean(), Type.String(), Type.Array(Type.String())]),
    ),
    /** For a resource: how many of it there are. */
    count: Type.Optional(Type.Integer({ minimum: 0 })),
    /** For a duration: the number is an estimate. */
    estimated: Type.Optional(Type.Boolean()),
    /** The words of the person, which become the source of a value proposed from the answer. */
    note: Type.Optional(Type.String()),
    /** For a scenario (3.4a): the assumptions it changes, each with its new value. `text` is its name. */
    changes: Type.Optional(Type.Array(Change)),
  },
  closed,
);
export type Answer = Static<typeof Answer>;

/**
 * The answers of an interview with the guide of `docs/INTERVIEW.md` (version 1), bound to the net they
 * were given for, like a mapping. The key of an answer is the id of its question, and for a question
 * about an element `"<id>:<element>"`, for example `"2.4:t_druck"`.
 */
export const Interview = Type.Object(
  {
    format: Type.Literal('interview'),
    version: Type.Literal(1),
    net: Type.Object({ id: Name, hash: Name }, closed),
    answers: Type.Record(Type.String(), Answer),
  },
  closed,
);
export type Interview = Static<typeof Interview>;

/** Whether a file is an interview. Its form is checked when it is set. */
export const isInterview = (x: unknown): x is Interview =>
  (x as { format?: unknown } | null)?.format === 'interview';

export type QuestionKind =
  | 'text'
  | 'number'
  | 'choice'
  | 'multi'
  | 'yesno'
  | 'resource'
  | 'duration'
  | 'rate'
  | 'influence'
  | 'scenarios';

export interface Question {
  id: string;
  part: 1 | 2 | 3;
  kind: QuestionKind;
  /** Asked once per element of this kind of the net; the answer key carries the element. */
  per?: 'transition' | 'casePlace' | 'branch';
  /** The yes/no question this one follows: it is shown only on yes. */
  gate?: string;
  /** The ids of the options of a choice. */
  options?: string[];
}

/** The parts of a rate (3.2): each is an answer of its own, `"3.2:<part>"`. */
export const RATE_PARTS = ['arrivals', 'period', 'periods', 'random'] as const;

/** The parts of an influence from outside (1.5a): each is an answer of its own, `"1.5a:<part>"`. */
export const INFLUENCE_PARTS = ['name', 'from', 'until', 'period', 'steps', 'rests'] as const;

export const QUESTIONS: readonly Question[] = [
  { id: '1.1', part: 1, kind: 'text' },
  { id: '1.2', part: 1, kind: 'text' },
  { id: '1.3', part: 1, kind: 'text' },
  { id: '1.4', part: 1, kind: 'choice', options: ['minutes', 'hours', 'days'] },
  { id: '1.5', part: 1, kind: 'yesno' },
  { id: '1.5a', part: 1, kind: 'influence', gate: '1.5' },
  { id: '2.1', part: 2, kind: 'yesno' },
  { id: '2.1a', part: 2, kind: 'text', gate: '2.1' },
  { id: '2.2', part: 2, kind: 'text', per: 'casePlace' },
  { id: '2.3', part: 2, kind: 'resource', per: 'transition' },
  { id: '2.4', part: 2, kind: 'duration', per: 'transition' },
  { id: '2.5', part: 2, kind: 'text', per: 'branch' },
  { id: '2.6', part: 2, kind: 'number' },
  {
    id: '3.1',
    part: 3,
    kind: 'multi',
    options: ['throughput', 'cycleTime', 'waiting', 'utilisation', 'energy'],
  },
  { id: '3.2', part: 3, kind: 'rate' },
  { id: '3.3', part: 3, kind: 'yesno' },
  { id: '3.3a', part: 3, kind: 'number', per: 'transition', gate: '3.3' },
  { id: '3.4', part: 3, kind: 'yesno' },
  { id: '3.4a', part: 3, kind: 'scenarios', gate: '3.4' },
  { id: '3.5', part: 3, kind: 'text' },
];

/**
 * The scenarios of 3.4a are answers of their own, `"3.4a:1"` to `"3.4a:5"`: the name is the `text`, the
 * words of the person the `note`, the changes the `changes`.
 * shortcut: five at most, so that the page and the table stay readable; raise it when someone needs more.
 */
export const SCENARIOS_MAX = 5;
export const scenarioKeys = Array.from({ length: SCENARIOS_MAX }, (_, i) => `3.4a:${i + 1}`);

/** The key of an answer: the question, and the element it is about. */
export const keyOf = (id: string, element?: string): string =>
  element === undefined ? id : `${id}:${element}`;

/** An interview without answers, for a net. */
export const emptyInterview = (net: Net): Interview => ({
  format: 'interview',
  version: 1,
  net: { id: net.id, hash: netHash(net) },
  answers: {},
});

/** The interview with one answer set; fields left empty are dropped, and an answer without a field is removed. */
export function withAnswer(interview: Interview, key: string, answer: Answer): Interview {
  const { [key]: _, ...others } = interview.answers;
  const kept = Object.fromEntries(
    Object.entries(answer).filter(
      ([k, v]) =>
        v !== undefined &&
        v !== '' &&
        !(k === 'estimated' && v === false) &&
        !(Array.isArray(v) && v.length === 0),
    ),
  );
  return { ...interview, answers: Object.keys(kept).length === 0 ? others : { ...others, [key]: kept } };
}

/** What the net already says about a transition, so that the interview does not ask it. */
export interface Known {
  /** The capacity or carrier place the transition reads: its name and how many there are. */
  resource?: { place: string; name: string; count: number };
  /** The delay of the net; `'data'` if the net computes it from the data of a firing. */
  delay?: number | 'data';
}

/** The elements the questions of part 2 are asked about, and what the net says of them already. */
export function elementsOf(net: Net): {
  casePlaces: string[];
  branches: string[];
  transitions: string[];
  known: Record<string, Known>;
} {
  const { kinds } = analyzeRoles(net);
  const isResource = (id: string) => kinds[id] === 'capacity' || kinds[id] === 'carrier';
  const caseFlow = net.places.filter((p) => !isResource(p.id));
  const known: Record<string, Known> = {};
  for (const t of net.transitions) {
    const place = net.places.find(
      (p) => isResource(p.id) && net.arcs.some((a) => a.source === p.id && a.target === t.id),
    );
    const delay = t.delay ?? (t.inscription?.delay === undefined ? undefined : 'data');
    if (place || delay !== undefined)
      known[t.id] = {
        ...(place
          ? { resource: { place: place.id, name: place.label ?? place.id, count: place.initialTokens } }
          : {}),
        ...(delay !== undefined ? { delay } : {}),
      };
  }
  return {
    casePlaces: caseFlow.filter((p) => kinds[p.id] !== 'end').map((p) => p.id),
    branches: caseFlow.filter((p) => net.arcs.filter((a) => a.source === p.id).length > 1).map((p) => p.id),
    // A silent step (no label, such as the `tau` of a discovered net) does no work to ask about. A net
    // without any label is asked about all of its steps.
    transitions: (net.transitions.some((t) => t.label)
      ? net.transitions.filter((t) => t.label)
      : net.transitions
    ).map((t) => t.id),
    known,
  };
}

/** A place id for a name: ASCII, lower case, `r_` (a resource) or `u_` (an influence) in front. */
const slug = (name: string, prefix = 'r_') =>
  `${prefix}${name
    .toLowerCase()
    .replace(/[äöüß]/g, (c) => ({ ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' })[c] as string)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')}`;

/**
 * What the structured answers of an interview add to the net, as an enrichment to be proposed and confirmed
 * as a whole. Pure. Answers of text and choice questions are not turned into values here.
 *
 * - resources from 2.3, transitions of the same name grouped into one resource;
 * - durations from 2.4;
 * - an influence from outside from 1.5a (a provider `daylight` and the place it fills, which the steps it is
 *   named for read) and the power of steps from 3.3a (the metric `energy`, supplied by that place);
 *   nothing of either if the scenario has a provider or a metric already; the influence for a simple net only;
 * - the unit of time from 1.4, if the scenario has none;
 * - cases from 2.6 and arrivals from 3.2 (a rate per period, spread as the assumptions spread it), for a
 *   simple net only: the cases of a JSON net are documents, which the assumptions set;
 * - the scenarios from 3.4a, if 3.4 is yes: a name and changes of assumptions. An assumption is one the net
 *   will have after the rest of the enrichment is confirmed (`assumptionsAfter`; the names and the picture
 *   of `view` do not change which there are). A change to one that does not exist is left out, and a
 *   scenario without a change, without a name or with the name of an earlier one with it.
 *
 * A transition that reads a capacity or carrier already gets no resource, one that has a delay in the net
 * no duration. The source of a value is the `note` of its answer, else `Interview <question>`.
 */
export function enrichmentFromInterview(
  interview: Interview,
  net: Net,
  scenario: Scenario,
  view?: { language?: Language; mapping?: unknown },
): Enrichment {
  assertValid(Interview, interview, 'interview');
  const { transitions, known } = elementsOf(net);
  const { answers } = interview;
  const source = (key: string, id: string) => answers[key]?.note?.trim() || `Interview ${id}`;

  const ids = new Set([...net.places, ...net.transitions].map((n) => n.id));
  const groups = new Map<string, { name: string; counts: number[]; takenAt: string[]; sources: string[] }>();
  for (const t of transitions) {
    const key = keyOf('2.3', t);
    const name = answers[key]?.text?.trim();
    if (!name || known[t]?.resource) continue;
    const group = groups.get(name) ?? { name, counts: [], takenAt: [], sources: [] };
    group.counts.push(Math.max(1, answers[key]?.count ?? 1));
    group.takenAt.push(t);
    group.sources.push(source(key, '2.3'));
    groups.set(name, group);
  }
  const resources = [...groups.values()].map(({ name, counts, takenAt, sources }) => {
    let id = slug(name);
    for (let n = 2; ids.has(id); n++) id = `${slug(name)}_${n}`;
    ids.add(id);
    // The counts of the transitions of one name may differ; it is one resource, so the largest count is
    // taken: fewer would starve a transition that was said to have more of it.
    return { id, name, count: Math.max(...counts), takenAt, source: [...new Set(sources)].join(' ') };
  });

  // shortcut: one influence only (the interview asks for one), a list of them once a guide asks for several.
  const said1 = (part: (typeof INFLUENCE_PARTS)[number]) => answers[keyOf('1.5a', part)]?.value;
  const name = answers[keyOf('1.5a', 'name')]?.text?.trim();
  const [from, until, period] = (['from', 'until', 'period'] as const).map(said1);
  const steps = (Array.isArray(said1('steps')) ? (said1('steps') as string[]) : []).filter((t) =>
    transitions.includes(t),
  );
  const daylight = (() => {
    if (answers['1.5']?.value !== true || isJsonNet(net) || scenario.providers?.length) return undefined;
    if (!name || steps.length === 0) return undefined;
    if (![from, until, period].every((n) => typeof n === 'number' && Number.isInteger(n))) return undefined;
    const [f, u, p] = [from, until, period] as number[];
    if (!(f >= 0 && f < u && u <= p)) return undefined;
    let id = slug(name, 'u_');
    for (let n = 2; ids.has(id); n++) id = `${slug(name, 'u_')}_${n}`;
    ids.add(id);
    return {
      name: 'daylight' as const,
      id,
      label: name,
      period: p,
      from: f,
      until: u,
      takenAt: steps,
      // Working hours: what was begun rests while the influence does not hold. Not said: it goes on.
      ...(said1('rests') === true ? { rests: true } : {}),
      source: source(keyOf('1.5a', 'name'), '1.5'),
    };
  })();

  const power = Object.fromEntries(
    answers['3.3']?.value === true && !scenario.metrics?.length
      ? transitions.flatMap((t) => {
          const value = answers[keyOf('3.3a', t)]?.value;
          return typeof value === 'number' ? [[t, Math.max(0, Math.round(value))]] : [];
        })
      : [],
  );
  const powered = Object.keys(power);

  const durations = transitions.flatMap((t) => {
    const answer = answers[keyOf('2.4', t)];
    if (typeof answer?.value !== 'number' || known[t]?.delay !== undefined) return [];
    return [
      {
        transition: t,
        value: Math.max(0, Math.round(answer.value)),
        ...(answer.estimated ? { estimated: true } : {}),
        source: source(keyOf('2.4', t), '2.4'),
      },
    ];
  });

  // The cases of a JSON net are documents; the assumptions set them (H143).
  const start = isJsonNet(net) ? undefined : analyzeRoles(net).start;
  const cases = answers['2.6']?.value;
  const part = (name: (typeof RATE_PARTS)[number]) => answers[keyOf('3.2', name)]?.value;
  const [rate, length, said, random] = RATE_PARTS.map(part);
  const periods = typeof said === 'number' ? Math.max(1, Math.round(said)) : 1;
  const arrivals = (() => {
    if (start === undefined || typeof rate !== 'number' || typeof length !== 'number') return [];
    const n = Math.min(Math.round(rate * periods), ARRIVALS_LIMIT);
    if (n < 1 || length < 1) return [];
    const times = arrivalTimes(n, Math.round(length) * periods, random === true ? scenario.seed : undefined);
    const by = new Map<number, number>();
    for (const time of times) by.set(time, (by.get(time) ?? 0) + 1);
    const from = source(keyOf('3.2', 'arrivals'), '3.2');
    return [...by].map(([atTime, count]) => ({ atTime, count, source: from }));
  })();

  // 1.4 is a choice: the unit is proposed when the scenario has none (H164).
  const said14 = answers['1.4']?.value;
  const unit = ['minutes', 'hours', 'days'].find((u) => u === said14) as
    | 'minutes'
    | 'hours'
    | 'days'
    | undefined;

  const enrichment: Enrichment = {
    format: 'enrichment',
    version: 1,
    net: interview.net.id,
    ...(unit && !scenario.unit ? { unit: { value: unit, source: source('1.4', '1.4') } } : {}),
    ...(resources.length ? { resources } : {}),
    ...(durations.length ? { durations } : {}),
    ...(start !== undefined && typeof cases === 'number'
      ? { cases: { value: Math.max(0, Math.round(cases)), source: source('2.6', '2.6') } }
      : {}),
    ...(arrivals.length ? { arrivals } : {}),
    ...(daylight ? { providers: [daylight] } : {}),
    ...(powered.length
      ? {
          metrics: [
            {
              name: 'energy' as const,
              power,
              ...(daylight ? { supply: daylight.id } : {}),
              source: [...new Set(powered.map((t) => source(keyOf('3.3a', t), '3.3')))].join(' '),
            },
          ],
        }
      : {}),
  };

  // The scenarios are chosen among the assumptions the net has once the rest is confirmed.
  const asked =
    answers['3.4']?.value === true
      ? scenarioKeys.flatMap((key) => {
          const name = answers[key]?.text?.trim();
          return name ? [{ key, name, answer: answers[key] as Answer }] : [];
        })
      : [];
  if (asked.length === 0) return enrichment;
  let offered: Set<string>;
  try {
    const state: AppState = {
      net,
      scenario,
      position: 0,
      playing: false,
      selection: [],
      changeSets: [],
      history: { undo: 0, redo: 0 },
      language: view?.language,
      mapping: view?.mapping,
    };
    offered = new Set(assumptionsAfter(state, enrichment).map(assumptionId));
  } catch {
    return enrichment;
  }
  const names = new Set<string>();
  const variants = asked.flatMap(({ key, name, answer }) => {
    const changes = (answer.changes ?? []).filter(
      (change) => offered.has(change.assumption) && Number.isFinite(change.value),
    );
    if (changes.length === 0 || names.has(name)) return [];
    names.add(name);
    const words = answer.note?.trim();
    return [{ name, ...(words ? { note: words } : {}), changes, source: source(key, '3.4') }];
  });
  return variants.length ? { ...enrichment, variants } : enrichment;
}
