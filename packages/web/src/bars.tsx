import type { Firing } from '@petri/domainview';
import { openBetween, type Provider, providers } from '@petri/engine';
import type { Scenario } from '@petri/scenario';
import type { CSSProperties } from 'react';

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
    if (!made.has(place)) {
      const { name, place: _, rests: __, ...options } = entry;
      made.set(place, providers.get(name).create(options as never));
    }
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
