import { applyBundle, type Bundle, type Header } from '@petri/engine';
import { tokenCount } from '@petri/kernel-api';
import { stateAfter } from './view.ts';

/**
 * What happened at one element of the net in a run, up to a position: figures for the reader of a run,
 * computed from the event stream alone, as the markings are (FA-44). They look back from the position
 * shown; at the end of the run they are those of the whole run.
 */
type Stream = { header: Header; bundles: readonly Bundle[] };

/** One firing of a transition: the bundle and time of its start and, in a run that counts time, its delay. */
export interface FiringFigures {
  seq: number;
  from: number;
  /** The time from which what it produced is available, if that is later than `from`. */
  until?: number;
  /** What it produced is not available yet at the position. */
  waiting: boolean;
  /** The values of the variables under which it fired, in a JSON net. */
  binding?: Record<string, unknown>;
}

export interface TransitionFigures {
  /** The firings in the order of their starts. */
  firings: FiringFigures[];
  /** The sum of the delays that have passed: the time the transition was at work. */
  busy: number;
  /** The most firings that were at work at once. */
  most: number;
  /** The time at the position. */
  time: number;
}

export function transitionFigures(stream: Stream, count: number, transition: string): TransitionFigures {
  const bundles = stream.bundles.slice(0, count);
  const time = bundles.at(-1)?.time ?? 0;
  // The firings whose tokens still wait, as the views show them: each marks one firing of its times.
  const open = [...(stateAfter(stream, count).running?.[transition] ?? [])];
  const firings = bundles.flatMap((bundle) =>
    bundle.events.flatMap((event): FiringFigures[] => {
      if (event.type !== 'start' || event.transition !== transition) return [];
      const at = open.findIndex((firing) => firing.from === bundle.time && firing.until === event.until);
      if (at >= 0) open.splice(at, 1);
      const { until, binding } = event;
      return [
        { seq: bundle.seq, from: bundle.time, until, waiting: at >= 0, ...(binding ? { binding } : {}) },
      ];
    }),
  );
  const timed = firings.filter((firing) => firing.until !== undefined);
  // At one point in time what ends comes before what begins: a server that is free again is not two. A
  // firing whose tokens still wait has not ended.
  const changes = timed
    .flatMap((firing) => [[firing.from, 1], ...(firing.waiting ? [] : [[firing.until as number, -1]])])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let [now, most] = [0, 0];
  for (const [, change] of changes) {
    now += change;
    most = Math.max(most, now);
  }
  const busy = timed.reduce((sum, firing) => sum + Math.min(firing.until as number, time) - firing.from, 0);
  return { firings, busy, most, time };
}

export interface PlaceFigures {
  /** The tokens of the place at the position. */
  now: number;
  /** The most tokens it held up to the position. */
  most: number;
  /** The tokens it held on average over the time up to the position; over the steps if time is not counted. */
  mean: number;
  time: number;
}

export function placeFigures(stream: Stream, count: number, place: string): PlaceFigures {
  const marking = { ...stream.header.initialMarking };
  let now = tokenCount(marking[place]);
  let [most, held, time] = [now, 0, 0];
  for (const bundle of stream.bundles.slice(0, count)) {
    // The marking before the bundle held from the time of the bundle before it.
    held += now * (bundle.time - time);
    time = bundle.time;
    applyBundle(marking, bundle);
    now = tokenCount(marking[place]);
    most = Math.max(most, now);
  }
  return { now, most, mean: time > 0 ? held / time : now, time };
}
