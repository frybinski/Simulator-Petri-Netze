import { countsTime, streamOf } from '@petri/commands';
import { placeFigures, transitionFigures } from '@petri/domainview';
import { useMemo } from 'react';
import { IconButton } from './icons.tsx';
import type { ViewProps } from './views.ts';

/** The first document of a binding in a few words: its fields that are texts or numbers. */
function inShort(binding: Record<string, unknown> | undefined): string {
  const document = Object.values(binding ?? {}).find(
    (value) => typeof value === 'object' && value !== null && !Array.isArray(value),
  ) as Record<string, unknown> | undefined;
  return Object.entries(document ?? {})
    .filter(([, value]) => typeof value === 'string' || typeof value === 'number')
    .map(([name, value]) => `${name} ${value}`)
    .join(', ');
}

/**
 * The column to the right of the views (UI-07): what happened at the selected element in the run, up to
 * the position shown. For a transition its firings, for a place its tokens over the run. At the end of
 * the run these are the figures of the whole run. Not shown while nothing is selected.
 */
export function Side({ state, lang, t, send }: ViewProps) {
  const stream = streamOf(state);
  const chosen = state.selection[0];
  const place = state.net?.places.find((p) => p.id === chosen);
  const transition = state.net?.transitions.find((tr) => tr.id === chosen);
  const figures = useMemo(() => {
    if (!stream || !chosen) return undefined;
    return {
      place: place && placeFigures(stream, state.position, place.id),
      transition: transition && transitionFigures(stream, state.position, transition.id),
    };
  }, [stream, state.position, chosen, place, transition]);
  const node = place ?? transition;
  if (!figures || !node) return null;

  const timed = countsTime(state);
  const number = (value: number) => new Intl.NumberFormat(lang, { maximumFractionDigits: 2 }).format(value);
  const { firings = [], busy = 0, most = 0 } = figures.transition ?? {};
  const time = (figures.place ?? figures.transition)?.time ?? 0;
  const delays = firings.flatMap((firing) =>
    firing.until === undefined ? [] : [firing.until - firing.from],
  );
  const rows: [string, string][] = figures.place
    ? [
        [t.tokensNow, number(figures.place.now)],
        [t.tokensMost, number(figures.place.most)],
        [timed ? t.tokensMeanTime : t.tokensMeanSteps, number(figures.place.mean)],
      ]
    : [
        [t.firings, number(firings.length)],
        ...(timed && delays.length > 0
          ? ([
              [t.busy, number(busy)],
              [t.meanBusy, number(time > 0 ? busy / time : 0)],
              [t.mostAtOnce, number(most)],
              [t.meanDelay, number(delays.reduce((sum, delay) => sum + delay, 0) / delays.length)],
            ] as [string, string][])
          : []),
      ];
  return (
    <aside className="side" aria-label={t.side}>
      <div className="side-head">
        <h2>
          <span className="kind">{place ? t.place : t.transition}</span> {node.label ?? node.id}
        </h2>
        <IconButton icon="close" label={t.closeSide} onClick={() => send('select', { elements: [] })} />
      </div>
      <dl className="figures">
        {rows.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {figures.transition && (
        <ol className="rows">
          {firings.map((firing) => (
            <li key={firing.seq}>
              <button
                type="button"
                className="row"
                aria-current={state.position === firing.seq}
                title={t.toFiring}
                onClick={() => send('run.goto', { position: firing.seq })}
              >
                <span className="seq">{firing.seq}</span>
                <span>
                  {timed ? `${firing.from}–${firing.until ?? firing.from}` : ''}
                  {firing.waiting && <span className="kind"> {t.atWork}</span>}
                </span>
                <span className="moved">{inShort(firing.binding)}</span>
              </button>
            </li>
          ))}
        </ol>
      )}
      <p className="hint">{timed ? t.upToTime(state.position, time) : t.upToStep(state.position)}</p>
    </aside>
  );
}
