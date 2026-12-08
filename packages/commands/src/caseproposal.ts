import type { EndReason } from '@petri/engine';
import { analyzeRoles, isJsonNet, type Net, netHash } from '@petri/model';
import type { Scenario } from '@petri/scenario';
import { type AppState, domainOf } from './app.ts';
import { assumptionId, assumptionsAfter } from './assumptions.ts';
import { type CaseData, capacitiesOf } from './casedata.ts';
import { type Conversion, convert, isReplacement } from './conversion.ts';
import type { Enrichment } from './enrichment.ts';
import { elementsOf, enrichmentFromInterview } from './interview.ts';
import { figuresOfRuns } from './outcome.ts';

/** Whether an enrichment says nothing: no resource, duration, load, influence, power, unit or scenario. */
export const enrichmentIsEmpty = (enrichment: Enrichment | undefined): boolean =>
  !enrichment ||
  !(
    enrichment.resources?.length ||
    enrichment.durations?.length ||
    enrichment.unit ||
    enrichment.cases ||
    enrichment.arrivals?.length ||
    enrichment.providers?.length ||
    enrichment.metrics?.length ||
    enrichment.variants?.length
  );

/**
 * What "JSON-Netz bilden" proposes for a simple net: the conversion with the enrichment of the answers of the
 * interview, or a plain conversion where they say nothing that can be used.
 */
export function interviewConversion(state: AppState): Conversion {
  const { net, interview } = state;
  const base = state.variant?.base ?? state.scenario;
  let enrichment: Enrichment | undefined;
  try {
    enrichment =
      net && base && interview?.net.hash === netHash(net)
        ? enrichmentFromInterview(interview, net, base, state)
        : undefined;
  } catch {
    enrichment = undefined;
  }
  return { format: 'conversion', to: 'json-net', ...(enrichmentIsEmpty(enrichment) ? {} : { enrichment }) };
}

/** The JSON net the data is for, with its scenario: the net itself, or what "JSON-Netz bilden" gives for a simple one. */
function jsonOf(state: AppState): { net: Net; scenario: Scenario } {
  const net = state.net as Net;
  const base = (state.variant?.base ?? state.scenario) as Scenario;
  return isJsonNet(net) ? { net, scenario: base } : convert(net, base, interviewConversion(state));
}

/** What the template `case-data` is told of the state, as plain data. */
export interface CaseDataContext {
  unit?: string;
  /** `resources`: the capacities the step uses, by the id under which a rule of that step reads them. */
  steps: {
    id: string;
    name: string;
    reads: string[];
    writes: string[];
    duration?: string;
    resources: string[];
  }[];
  branches: { place: string; name: string; steps: string[] }[];
  cases: { start: number; arriving: number };
  scenarios: { name: string; changes: string[] }[];
  /** The words of the interview, one entry per text or note. */
  interview: { question: string; element?: string; text: string }[];
  net: { id: string; labels: string[] };
}

/**
 * What the copilot is told for the data of the cases (the template `case-data`): the steps and branches of the
 * JSON net that would result, the load, the scenarios and the words of the interview. For a simple net that is
 * the net after `convert` with the enrichment of the interview, exactly what "JSON-Netz bilden" gives.
 */
export function caseDataContext(state: AppState): CaseDataContext {
  const { net, scenario } = jsonOf(state);
  const domain = domainOf(state).domain;
  const node = (id: string) => [...net.places, ...net.transitions].find((n) => n.id === id);
  const named = (id: string) => domain?.entries[id]?.name ?? node(id)?.label ?? id;
  const { branches, casePlaces } = elementsOf(net);
  // What a provider fills is no resource to name: it comes and goes with the provider.
  const provided = new Set((scenario.providers ?? []).map((p) => p.place));
  const capacities = new Set([...capacitiesOf(net)].filter((id) => !provided.has(id)));
  // The end place is a place of the case too, but `elementsOf` leaves it out of the places a question is asked about.
  const flow = new Set([...casePlaces, ...analyzeRoles(net).ends]);
  const documents = (place: string) =>
    scenario.initialMarking
      ? ((scenario.initialMarking[place] as unknown[] | undefined)?.length ?? 0)
      : (net.places.find((p) => p.id === place)?.initialTokens ?? 0);
  const arriving = (scenario.arrivals ?? []).reduce(
    (sum, a) => sum + (a.documents?.length ?? a.count ?? 0),
    0,
  );
  return {
    ...(scenario.unit ? { unit: scenario.unit } : {}),
    steps: net.transitions.map((t) => {
      const duration = scenario.delays?.[t.id] ?? t.inscription?.delay ?? t.delay;
      return {
        id: t.id,
        name: named(t.id),
        reads: net.arcs.filter((a) => a.target === t.id && flow.has(a.source)).map((a) => named(a.source)),
        writes: net.arcs.filter((a) => a.source === t.id && flow.has(a.target)).map((a) => named(a.target)),
        resources: net.arcs.filter((a) => a.target === t.id && capacities.has(a.source)).map((a) => a.source),
        ...(duration === undefined ? {} : { duration: String(duration) }),
      };
    }),
    branches: branches.map((place) => ({
      place,
      name: named(place),
      steps: net.arcs.filter((a) => a.source === place).map((a) => a.target),
    })),
    cases: { start: [...flow].reduce((sum, p) => sum + documents(p), 0), arriving },
    scenarios: (scenario.variants ?? []).map((v) => ({
      name: v.name,
      changes: v.changes.map((c) => `${c.assumption} = ${c.value}`),
    })),
    interview: Object.entries(state.interview?.answers ?? {}).flatMap(([key, answer]) => {
      const [question, element] = key.split(':');
      return [answer.text, answer.note].flatMap((text) =>
        text?.trim() ? [{ question, ...(element ? { element } : {}), text: text.trim() }] : [],
      );
    }),
    net: { id: net.id, labels: [...net.places, ...net.transitions].map((n) => n.label || n.id) },
  };
}

/** The change set to propose for case data: the conversion with it for a simple net, the data alone for a JSON net. */
export function caseDataProposal(state: AppState, data: CaseData): CaseData | Conversion {
  return isJsonNet(state.net as Net) ? data : { ...interviewConversion(state), data };
}

/** What the preview of a proposal that replaces the net says about the net that would result (FC-43). */
export interface ProposalReport {
  /** How the trial run ended; none if it did not end (the policy leaves the choice to a person, or the limit was reached). */
  reason?: EndReason;
  /** The cases that entered, and the cases at the end place when the run ended. */
  entered?: number;
  left?: number;
  /** Expressions that failed under a binding during the trial run (FB-25). */
  failed: number;
  /** The changes of scenarios that the new net does not offer as a number any more: `{ variant, assumption }`. */
  lost: { variant: string; assumption: string }[];
  /** The branches of the new net: the place and the steps after it (the preview says which of them have a rule). */
  branches: { place: string; name: string; steps: string[] }[];
}

/**
 * A trial run of the net and scenario a conversion or case data would give, with the seed of the scenario, and
 * the scenarios that lose a change (for example `delay:t_druck` once the duration is an expression). A trial run
 * rejects nothing. None for a change that does not replace the net. Throws like the change does if it cannot be applied.
 */
export function proposalReport(state: AppState, which: string | unknown): ProposalReport | undefined {
  const content =
    typeof which === 'string' ? (state.changeSets.find((c) => c.id === which)?.content ?? which) : which;
  if (!isReplacement(content) || !state.net || !state.scenario) return undefined;
  const base = state.variant?.base ?? state.scenario;
  const { net, scenario } = convert(state.net, base, content);
  let failed = 0;
  const [figures] = figuresOfRuns(net, scenario, 1, (run) => {
    failed = run.failures().reduce((sum, f) => sum + f.count, 0);
  });
  const after = assumptionsAfter(state, content);
  const domain = domainOf(state).domain;
  return {
    branches: elementsOf(net).branches.map((place) => ({
      place,
      name: domain?.entries[place]?.name ?? net.places.find((p) => p.id === place)?.label ?? place,
      steps: net.arcs.filter((a) => a.source === place).map((a) => a.target),
    })),
    ...(figures ? { reason: figures.reason, entered: figures.entered, left: figures.left } : {}),
    failed,
    lost: (base.variants ?? []).flatMap((variant) =>
      variant.changes
        .filter((c) => after.find((a) => assumptionId(a) === c.assumption)?.value === undefined)
        .map((c) => ({ variant: variant.name, assumption: c.assumption })),
    ),
  };
}
