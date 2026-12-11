import type { Firing } from '@petri/domainview';
import { openBetween, type Provider, providers } from '@petri/engine';
import type { Scenario } from '@petri/scenario';
import { type CSSProperties, useEffect, useState } from 'react';

/**
 * How the bars of firings run: the time that is shown, the time they fill towards while the run plays,
 * how long that takes on the screen, and the step, with which they start anew.
 */
export interface Progress {
  from: number;
  to: number;
  ms: number;
  step: number;
}

/** How much of a firing is done at a time, from 0 to 1. */
export type Done = (firing: Firing, time: number) => number;

const unit = (x: number) => Math.min(1, Math.max(0, x));
const byClock: Done = (firing, time) => unit((time - firing.from) / (firing.until - firing.from));

const create = ({ name, place: _, rests: __, ...options }: NonNullable<Scenario['providers']>[number]) =>
  providers.get(name).create(options as never);

/** More changes of the light than this before a time are not walked: the sky then stays where it is. */
const CHANGES = 10_000;

/**
 * The stretch of day or night a time lies in, by the providers of the scenario: it is dark while one of
 * them is off. Undefined without providers, or where the light never changes again.
 */
export function lightAt(
  entries: Scenario['providers'],
  time: number,
): { dark: boolean; from: number; until: number } | undefined {
  const list = (entries ?? []).map(create);
  if (list.length === 0) return undefined;
  const darkAt = (at: number) => list.some((p) => !p.on(at));
  const next = (at: number) => Math.min(...list.map((p) => p.next(at)));
  let [from, dark] = [0, darkAt(0)];
  // A change of one provider is not always a change of the light: only those begin a new stretch.
  for (let at = next(0), i = 0; ; at = next(at), i++) {
    if (i > CHANGES || at === Number.POSITIVE_INFINITY) return undefined;
    const turns = darkAt(at) !== dark;
    if (at > time && turns) return { dark, from, until: at };
    if (turns) [from, dark] = [at, !dark];
  }
}

/**
 * How far a firing has come (FA-93). By the clock, except for work that rests behind a provider of the
 * scenario: there it is the share of the work done, which stands still while the provider is off. Without
 * a known provider (a replayed stream) the clock is all there is.
 */
export function doneBy(entries: Scenario['providers']): Done {
  const made = new Map<string, Provider>();
  const find = (place: string) => {
    const entry = entries?.find((e) => e.place === place);
    if (!entry) return undefined;
    if (!made.has(place)) made.set(place, create(entry));
    return made.get(place);
  };
  return (firing, time) => {
    const provider = firing.rests === undefined ? undefined : find(firing.rests);
    const work = provider && openBetween(provider, firing.from, firing.until);
    if (!provider || !work) return byClock(firing, time);
    return unit(
      openBetween(provider, firing.from, Math.min(Math.max(time, firing.from), firing.until)) / work,
    );
  };
}

/** More firings than this at one transition are in work, but not drawn as bars of their own. */
const MOST = 4;

/**
 * One bar per firing that takes time, side by side in a box: how much of it is done. Lying bars fill from
 * the left, upright ones from below. The filling is a matter of display (FA-93): it follows the state.
 */
export function Bars({
  firings = [],
  x,
  y,
  w,
  h,
  upright = false,
  progress,
  done = byClock,
}: {
  firings?: Firing[];
  x: number;
  y: number;
  w: number;
  h: number;
  upright?: boolean;
  progress: Progress;
  done?: Done;
}) {
  const shown = firings.slice(0, MOST);
  if (shown.length === 0) return null;
  const gap = upright ? 1.5 : 3;
  const size = (w - gap * (shown.length - 1)) / shown.length;
  return (
    <g className="bars">
      {shown.map((firing, i) => {
        const box = { x: x + i * (size + gap), y, width: size, height: h, rx: Math.min(size, h) / 3 };
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: firings of one transition are alike; their place is their identity
          <g key={i}>
            <rect className="bar-track" {...box} />
            <rect
              // A new step starts the filling anew, from where the bar stands.
              key={progress.step}
              className={`bar-fill${upright ? ' up' : ''}`}
              {...box}
              style={
                {
                  '--from': done(firing, progress.from),
                  '--to': done(firing, progress.to),
                  '--ms': `${progress.ms}ms`,
                } as CSSProperties
              }
            />
          </g>
        );
      })}
    </g>
  );
}

/**
 * The time shown while the run plays: it runs on from the time shown to the time of the next beat over
 * the wait, a matter of display only. Undefined where the time shown stands.
 */
export function useRunningClock({ from, to, ms, step }: Progress, running: boolean): number | undefined {
  const [now, setNow] = useState<number>();
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new step starts the clock anew
  useEffect(() => {
    if (!running || ms <= 0 || to <= from) return setNow(undefined);
    const began = performance.now();
    let frame = 0;
    const tick = (at: number) => {
      const done = Math.min(1, (at - began) / ms);
      setNow(from + (to - from) * done);
      if (done < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running, from, to, ms, step]);
  return running ? now : undefined;
}
