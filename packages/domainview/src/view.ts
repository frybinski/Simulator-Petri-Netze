import { applyBundle, type Bundle, type Header, type StreamEvent } from '@petri/engine';
import { type Marking, nonEmpty, tokenCount } from '@petri/kernel-api';
import type { Finding, Net } from '@petri/model';
import { analyzeStructure, fragmentLinks, IDIOMS, type Idiom, type StructureReport } from '@petri/structure';
import { type Decor, resolveDecor } from './decor.ts';
import { type Box, type ElementBox, type Layout, layout, SIZE } from './geometry.ts';
import type { JamCause } from './jams.ts';
import {
  type Language,
  type MappingEntry,
  objectType,
  resolveMapping,
  standardLanguage,
} from './language.ts';

/** Everything of the domain view that does not change during a run: structure, geometry, language, mapping. */
export interface Domain {
  report: StructureReport;
  layout: Layout;
  language: Language;
  /** The mapping that applies: one entry per element and fragment with a picture. */
  entries: Record<string, MappingEntry>;
  /** Per transition its input places in the case flow, in ascending order. */
  inputs: Record<string, string[]>;
  /** Per transition what it takes to fire: every input place, resources included, with the weight of its arc. */
  needs: Record<string, Record<string, number>>;
  /** The scenery of the mapping, and the area of plan and scenery together. */
  decor: Decor[];
  bounds: Box;
}

/**
 * The domain view of a net under a language and a mapping; without them the standard language and the
 * generic mapping (FA-80, FA-81). Without `domain` the net has no domain view; `findings` say why.
 * `initial` is the marking a run begins with, if it is to say how many there are of each capacity.
 */
export function domainView(
  net: Net,
  language: Language = standardLanguage,
  mapping?: unknown,
  initial?: Marking,
): { domain?: Domain; findings: Finding[] } {
  const { report: analysed, findings } = analyzeStructure(net);
  if (!analysed) return { findings };
  // There are as many of a capacity or carrier as the run begins with: a scenario may say another number
  // than the net. The report stays that of the net, so a mapping still belongs to it.
  const report: StructureReport =
    initial === undefined
      ? analysed
      : {
          ...analysed,
          elements: analysed.elements.map((element) =>
            element.initialTokens === undefined
              ? element
              : { ...element, initialTokens: tokenCount(initial[element.id]) },
          ),
        };
  const resolved = resolveMapping(report, language, mapping);
  const transitions = new Set(report.elements.filter((e) => e.type === 'transition').map((e) => e.id));
  const inputs: Record<string, string[]> = {};
  for (const [source, target] of fragmentLinks(report.fragments).sort())
    if (transitions.has(target)) inputs[target] = [...(inputs[target] ?? []), source];
  const needs: Record<string, Record<string, number>> = {};
  for (const arc of net.arcs)
    if (transitions.has(arc.target)) needs[arc.target] = { ...needs[arc.target], [arc.source]: arc.weight };
  // A picture of faces may rise above its footprint: the plan keeps that much room over it.
  const rise: Record<string, number> = {};
  for (const entry of Object.values(resolved.entries)) {
    const faces = language.types.find((type) => type.id === entry.type)?.faces;
    if (faces) rise[entry.key] = Math.max(0, -faces.top - SIZE.station[1] / 2);
  }
  const plan = layout(report, rise);
  const scenery = resolveDecor((mapping as { decor?: unknown } | undefined)?.decor, plan);
  return {
    domain: {
      report,
      layout: plan,
      language,
      entries: resolved.entries,
      inputs,
      needs,
      decor: scenery.decor,
      bounds: scenery.bounds,
    },
    findings: [...findings, ...resolved.findings, ...scenery.findings],
  };
}

/** As what the objects of a place appear: what its entry says, otherwise the object type of the language. */
const look = (domain: Domain, place: string | undefined): string =>
  (place === undefined ? undefined : domain.entries[place]?.shows) ??
  objectType(domain.language)?.id ??
  'object';

/** A firing that takes time: when it started and when it will end. */
export interface Firing {
  from: number;
  until: number;
  /** The place of the environment behind which the work rests while it is empty (the stream says so). */
  rests?: string;
}

/** The state the view shows: the marking, and per transition the firings that have started and not ended. */
export interface ViewState {
  marking: Marking;
  busy: Record<string, number>;
  /** The run has ended although objects are still on their way: what holds them is stuck. */
  stuck?: boolean;
  /** Of the firings in `busy` those that take time, per transition in the order of their starts. */
  running?: Record<string, Firing[]>;
  /** The time of the last bundle shown; 0 before the first. */
  time?: number;
}

/** Counts the events of one bundle into `busy` and `running`. In the middle of a bundle nothing has ended yet. */
function tally(state: Required<Pick<ViewState, 'busy' | 'running'>>, bundle: Bundle, ends: boolean): void {
  const { busy, running } = state;
  for (const event of bundle.events) {
    if (event.type === 'start') {
      busy[event.transition] = (busy[event.transition] ?? 0) + 1;
      if (event.until !== undefined)
        running[event.transition] = [
          ...(running[event.transition] ?? []),
          { from: bundle.time, until: event.until, ...(event.rests !== undefined && { rests: event.rests }) },
        ];
    } else if (event.type === 'end' && ends) {
      if (busy[event.transition] > 1) busy[event.transition] -= 1;
      else delete busy[event.transition];
      // The firing that ends is the one that planned to end now; a stream names no other link.
      const firings = running[event.transition] ?? [];
      const at = Math.max(
        0,
        firings.findIndex((firing) => firing.until === bundle.time),
      );
      if (firings.length > 1) running[event.transition] = firings.filter((_, i) => i !== at);
      else delete running[event.transition];
    }
  }
}

/** The state after the first `count` bundles, rebuilt from the event stream alone (FA-44). */
export function stateAfter(
  stream: { header: Header; bundles: readonly Bundle[] },
  count = stream.bundles.length,
): ViewState {
  const marking = { ...stream.header.initialMarking };
  const state = { busy: {}, running: {} };
  for (const bundle of stream.bundles.slice(0, count)) {
    applyBundle(marking, bundle);
    tally(state, bundle, true);
  }
  return { marking: nonEmpty(marking), ...state, time: stream.bundles[count - 1]?.time ?? 0 };
}

/**
 * The state in the middle of a beat, for its animation (FA-92). A beat is the bundles after `from` up to
 * `count` (counted from 1): by default the one bundle `count`, in a run that counts time all bundles of
 * one point in time. Arrivals have come and firings have started, but nothing of them has come out. What
 * became available in the beat has left its station and is on its way: objects are then on their way or
 * in work at a station.
 */
export function stateWithin(
  stream: { header: Header; bundles: readonly Bundle[] },
  count: number,
  from = count - 1,
): ViewState {
  const { marking, busy, running = {} } = stateAfter(stream, from);
  const bundles = stream.bundles.slice(from, count);
  for (const bundle of bundles) {
    for (const event of bundle.events) {
      if (event.type === 'end') continue;
      const taking = event.type === 'start' || event.type === 'departure';
      const moved = taking ? event.consumed : event.produced;
      // What a firing takes may have become available in this beat: it is then not in its place yet.
      for (const [place, tokens] of Object.entries(moved))
        marking[place] = Math.max(0, tokenCount(marking[place]) + (taking ? -1 : 1) * tokenCount(tokens));
    }
    // A bundle that begins with an end makes tokens available: that firing is no longer in work.
    tally({ busy, running }, bundle, bundle.events[0]?.type === 'end');
  }
  return { marking: nonEmpty(marking), busy, running, time: bundles.at(-1)?.time ?? 0 };
}

/**
 * When the events of a beat move, one after the other (FA-92): first what becomes available (an arrival,
 * the end of an earlier firing), then what fires, then what a firing without delay produces. Gives the
 * slot of every event and the number of slots, at least two: a firing alone moves in the first half.
 */
export function slots(events: readonly StreamEvent[]): { of: number[]; count: number } {
  const phases = events.map((event, index) => {
    if (event.type === 'start') return 1;
    const before = events[index - 1];
    const own = event.type === 'end' && before?.type === 'start' && before.transition === event.transition;
    return own ? 2 : 0;
  });
  const used = [...new Set(phases)].sort();
  return { of: phases.map((phase) => used.indexOf(phase)), count: Math.max(2, used.length) };
}

/** From this number of objects on, a belt or a station shows one object and the number (FA-91). */
export const OVERFLOW = { belt: 6, station: 4 } as const;

/** One picture of the state picture (FA-91). */
export interface Picture {
  key: string;
  idiom: Idiom;
  /** Id of the type of the language, or the name of the idiom for its standard type. */
  type: string;
  name: string;
  box: ElementBox;
  /** Entry, waiting area, branch, merge: the objects that wait here. Their number equals the tokens of the place. */
  objects?: number;
  /** Exit: the objects that have left. */
  count?: number;
  /** Station, join, split: the firings in work. */
  busy?: number;
  /**
   * As what the objects here appear: the id of a type over the idiom `object`, or `object`. An object in
   * work at a station still looks as at the place it came from; its look changes at the end of the firing.
   */
  shows?: string;
  /** Occupancy: free fields of `total`. Circulation: carriers in the stock of `total`. */
  available?: number;
  total?: number;
  /**
   * What the picture says beyond its numbers. A station is `working` while a firing is in work and
   * `waiting` while objects wait in front of it but not everything it needs is there (a resource, or the
   * other ways into a join). A belt is `crowded` from the number of objects on that it no longer shows
   * one by one. `stuck`: the run has ended, and this is where objects remain or what they wait for.
   * `resting`: a station whose work rests because the influence behind it is off. `shut`: objects wait
   * in a place whose next step is closed by an influence (night, pause).
   */
  state?: 'working' | 'waiting' | 'crowded' | 'stuck' | 'resting' | 'shut';
  /** A place where objects wait: why they wait (see `waitCauses`), if the caller says. */
  cause?: JamCause;
}

const PICTURED = new Set<string>(IDIOMS.filter((idiom) => idiom.picture).map((idiom) => idiom.id));

/**
 * The view (FA-90): a pure function of language, mapping and state. It keeps no state of its own; the same
 * arguments give the same pictures.
 */
export function view(
  domain: Domain,
  state: ViewState,
  causes: Readonly<Record<string, JamCause>> = {},
): Picture[] {
  return domain.report.elements.flatMap((element): Picture[] => {
    const entry = domain.entries[element.id];
    const station = domain.layout.fields[element.id]?.[0]?.station ?? element.takenAt?.[0];
    // A resource has no place on the line: its picture sits at the station it belongs to.
    const box =
      domain.layout.elements[element.id] ??
      (station === undefined ? undefined : domain.layout.elements[station]);
    if (!entry || !box) return [];
    const tokens = tokenCount(state.marking[element.id]);
    const picture = { key: element.id, idiom: element.idiom, type: entry.type, name: entry.name, box };
    if (element.type === 'transition') {
      const busy = state.busy[element.id] ?? 0;
      const has = ([place, weight]: [string, number]) => tokenCount(state.marking[place]) >= weight;
      const needs = Object.entries(domain.needs[element.id] ?? {});
      const fromFlow = needs.filter(([place]) => domain.inputs[element.id]?.includes(place));
      const waits = fromFlow.some(has) && !needs.every(has);
      // What waits before it is shut out by an influence: the station is shut, not held up by a resource.
      const held = fromFlow.filter(has).map(([place]) => place);
      const shutOut = held.length > 0 && held.every((place) => causes[place] === 'shut');
      // Work that rests: every firing in work waits for a place of the environment that is empty now.
      const firings = state.running?.[element.id] ?? [];
      const resting =
        busy > 0 &&
        firings.length === busy &&
        firings.every(({ rests }) => rests !== undefined && tokenCount(state.marking[rests]) === 0);
      return [
        {
          ...picture,
          busy,
          shows: look(domain, domain.inputs[element.id]?.[0]),
          ...(busy > 0
            ? { state: resting ? 'resting' : 'working' }
            : waits
              ? { state: state.stuck ? 'stuck' : shutOut ? 'shut' : 'waiting' }
              : {}),
        },
      ];
    }
    if (element.idiom === 'exit') return [{ ...picture, count: tokens, shows: look(domain, element.id) }];
    if (element.idiom === 'occupancy' || element.idiom === 'circulation')
      return [{ ...picture, available: tokens, total: element.initialTokens ?? 0 }];
    const cause = tokens > 0 ? causes[element.id] : undefined;
    return [
      {
        ...picture,
        objects: tokens,
        shows: look(domain, element.id),
        ...(cause && { cause }),
        ...(state.stuck && tokens > 0
          ? { state: 'stuck' }
          : cause === 'shut'
            ? { state: 'shut' }
            : tokens >= OVERFLOW.belt
              ? { state: 'crowded' }
              : {}),
      },
    ];
  });
}

/** One change of the picture, caused by one event of a bundle (FA-92). */
export interface Motion {
  /** Index of the event in its bundle. */
  event: number;
  /**
   * `appear`: objects arrive at a place. `move`: objects go from a waiting picture to a station or from a
   * station to a waiting picture, a group together. `occupy` and `release`: a field of an occupancy.
   * `take` and `return`: a carrier of a circulation.
   */
  kind: 'appear' | 'move' | 'occupy' | 'release' | 'take' | 'return';
  from?: string;
  to?: string;
  count: number;
  /** `appear` and `move`: as what the objects appear, see `Picture.shows`. */
  shows?: string;
}

/** The record of one handled event (FA-94): its bundle and the picture it shows at. */
export interface ProtocolEntry {
  seq: number;
  event: number;
  type: StreamEvent['type'];
  picture: string;
}

/**
 * The animation of one bundle (FA-92): the difference between the state pictures before and after it, as
 * motions, one group per event. Start and end of a firing need not be in the same bundle.
 */
export function animate(domain: Domain, bundle: Bundle): { motions: Motion[]; protocol: ProtocolEntry[] } {
  const idioms = new Map(domain.report.elements.map((e) => [e.id, e.idiom]));
  const motions: Motion[] = [];
  const protocol: ProtocolEntry[] = [];
  const start = domain.report.fragments.entry;

  bundle.events.forEach((event, index) => {
    // A departure only takes tokens out of a place of the environment: nothing moves in the picture.
    const moved = Object.entries(
      event.type === 'start' || event.type === 'departure' ? event.consumed : event.produced,
    ).map(([place, tokens]): [string, number] => [place, tokenCount(tokens)]);
    const transition = event.type === 'arrival' || event.type === 'departure' ? undefined : event.transition;
    // A pass-through and the transition removed by the entry rule have no picture: their events show at the place.
    const station =
      transition !== undefined && PICTURED.has(idioms.get(transition) ?? '') ? transition : undefined;
    const known = transition === undefined || idioms.has(transition);
    for (const [place, count] of event.type === 'departure' ? [] : moved) {
      const idiom = idioms.get(place);
      if (idiom === undefined) continue;
      const taking = event.type === 'start';
      const resource =
        idiom === 'occupancy'
          ? (['occupy', 'release'] as const)
          : idiom === 'circulation'
            ? (['take', 'return'] as const)
            : undefined;
      const kind = resource
        ? resource[taking ? 0 : 1]
        : known && transition !== undefined
          ? 'move'
          : 'appear';
      motions.push({
        event: index,
        kind,
        count,
        ...(taking ? { from: place, to: transition } : { from: known ? transition : undefined, to: place }),
        // The objects of a motion look as the place says they leave or reach.
        ...(resource ? {} : { shows: look(domain, place) }),
      });
    }
    const places = moved.map(([place]) => place).filter((place) => PICTURED.has(idioms.get(place) ?? ''));
    protocol.push({
      seq: bundle.seq,
      event: index,
      type: event.type,
      picture: station ?? places[0] ?? start,
    });
  });
  return { motions, protocol };
}
