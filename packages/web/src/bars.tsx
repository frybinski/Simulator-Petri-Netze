import type { Firing } from '@petri/domainview';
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
}: {
  firings?: Firing[];
  x: number;
  y: number;
  w: number;
  h: number;
  upright?: boolean;
  progress: Progress;
}) {
  const shown = firings.slice(0, MOST);
  if (shown.length === 0) return null;
  const gap = upright ? 1.5 : 3;
  const size = (w - gap * (shown.length - 1)) / shown.length;
  return (
    <g className="bars">
      {shown.map((firing, i) => {
        const done = (time: number) =>
          Math.min(1, Math.max(0, (time - firing.from) / (firing.until - firing.from)));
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
                  '--from': done(progress.from),
                  '--to': done(progress.to),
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
