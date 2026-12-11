import { type AppState, countsTime, streamOf } from '@petri/commands';
import { emptySpans, environmentOf, type JamCause, jamsOf, type Span } from '@petri/domainview';
import type { Bundle } from '@petri/engine';
import type { CSSProperties, KeyboardEvent } from 'react';
import { useId, useMemo } from 'react';
import { type Progress, useRunningClock } from './bars.tsx';
import { domainShown } from './domainview.tsx';
import { Icon } from './icons.tsx';
import { firedOf, kindOf } from './tabs.tsx';
import type { Lang, Texts } from './texts.ts';
import { timeIn } from './time.ts';

/** The position that a time stands for: the number of bundles whose time is not after it. */
export function positionAt(bundles: readonly Pick<Bundle, 'time'>[], time: number): number {
  let [low, high] = [0, bundles.length];
  while (low < high) {
    const middle = (low + high) >> 1;
    if (bundles[middle].time <= time) low = middle + 1;
    else high = middle;
  }
  return low;
}

/** Times and lengths of time as the page says them: with the unit of the scenario, or as steps. */
function wording(state: AppState, lang: Lang, t: Texts) {
  const clock = timeIn(t, lang, state.scenario?.unit);
  const steps = !countsTime(state);
  return {
    point: (value: number) => (steps ? String(value) : clock.point(value)),
    length: (value: number) => (steps ? t.stepCount(value) : clock.duration(value)),
  };
}

/** The place as the domain view names it. */
const nameIn = (state: AppState) => {
  const entries = domainShown(state).domain?.entries;
  return (place: string) =>
    entries?.[place]?.name ?? state.net?.places.find((p) => p.id === place)?.label ?? place;
};

/**
 * The line under the views: what happened last, at which time, in the words of the tab of events.
 * It does not announce itself: the run would talk all the time (aria-live is off).
 */
export function LastEvent({ state, lang, t }: { state: AppState; lang: Lang; t: Texts }) {
  const bundle = streamOf(state)?.bundles[state.position - 1];
  const labels = new Map(state.net?.transitions.map((tr) => [tr.id, tr.label ?? tr.id]));
  const when = wording(state, lang, t).point;
  const fired = bundle ? firedOf(bundle, labels) : [];
  // A change of an influence and an arrival of cases are said with their names, not as "Zugang" and "Abgang".
  const stream = streamOf(state);
  const first = bundle?.events[0];
  const outside =
    stream && first && (first.type === 'arrival' || first.type === 'departure')
      ? environmentOf(
          stream,
          (state.scenario?.providers ?? []).map((p) => p.place),
        ).has(first.place)
        ? (first.type === 'arrival' ? t.lastBegins : t.lastEnds)(nameIn(state)(first.place))
        : first.type === 'arrival'
          ? t.lastArrived(nameIn(state)(first.place))
          : undefined
      : undefined;
  return (
    <p className="lastline" aria-live="off">
      {bundle
        ? `${countsTime(state) ? when(bundle.time) : `${t.step} ${state.position}`}: ${
            fired.length > 0 ? fired.join(', ') : (outside ?? kindOf(bundle, labels, t))
          }`
        : t.lastNone}
    </p>
  );
}

const CAUSES: JamCause[] = ['busy', 'shut', 'other'];

/**
 * The run over time (H182): a track to drag, a row for every place of the environment that says when it
 * is empty, and the rows "where it jams": per place of the case flow when objects wait, how many, and why.
 * It reads the event stream alone.
 */
export function Timeline({
  state,
  lang,
  t,
  time: shownTime,
  progress,
  smooth,
  folded,
  setFolded,
  onSeek,
}: {
  state: AppState;
  lang: Lang;
  t: Texts;
  /** The time shown. */
  time: number;
  /** While the run plays the mark runs on to the time of the next beat, as the clock does. */
  progress: Progress;
  /** Whether it runs on smoothly: not with reduced motion. */
  smooth: boolean;
  folded: boolean;
  setFolded: (folded: boolean) => void;
  onSeek: (position: number) => void;
}) {
  const id = useId();
  const time = useRunningClock(progress, smooth && state.playing) ?? shownTime;
  const stream = streamOf(state);
  const bundles = stream?.bundles ?? [];
  const total = bundles.length;
  const provided = (state.scenario?.providers ?? []).map((p) => p.place);
  const key = provided.join(' ');
  // biome-ignore lint/correctness/useExhaustiveDependencies: the figures grow with the stream, not with each render
  const data = useMemo(() => {
    if (!stream || !state.net || total === 0) return undefined;
    return {
      jams: jamsOf(stream, state.net, provided),
      empty: emptySpans(stream, environmentOf(stream, provided)),
    };
  }, [stream, total, state.net, key]);

  const { point, length } = wording(state, lang, t);
  const name = nameIn(state);
  const until = data?.jams.until ?? 0;
  const share = (value: number) => `${until > 0 ? (value / until) * 100 : 0}%`;
  const now = { left: share(time) } as CSSProperties;
  const at = (span: Span) => ({ left: share(span.from), width: share(span.until - span.from) });

  const waited = (data?.jams.places.filter((p) => p.wait > 0) ?? []).sort((a, b) => b.wait - a.wait);
  const longest = waited.reduce((a, b) => (b.wait > a.wait ? b : a), waited[0]);
  const most = Math.max(1, ...waited.map((p) => p.most));
  const environment = Object.entries(data?.empty ?? {});

  /** The keys of a range move by a bundle, as the buttons of the run do, not by a fraction of the time. */
  const keys = (event: KeyboardEvent<HTMLInputElement>) => {
    const to: Record<string, number> = {
      ArrowLeft: state.position - 1,
      ArrowDown: state.position - 1,
      ArrowRight: state.position + 1,
      ArrowUp: state.position + 1,
      PageDown: state.position - 10,
      PageUp: state.position + 10,
      Home: 0,
      End: total,
    };
    if (!(event.key in to)) return;
    event.preventDefault();
    const position = Math.min(total, Math.max(0, to[event.key]));
    if (position !== state.position) onSeek(position);
  };

  return (
    <section className={`timeline${folded ? ' folded' : ''}`} aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="timeline-head">
        <button
          type="button"
          className="tl-fold"
          aria-expanded={!folded}
          aria-controls={`${id}-body`}
          onClick={() => setFolded(!folded)}
        >
          <span className="tl-chevron">
            <Icon name="down" />
          </span>
          {t.timeline}
        </button>
      </h2>
      <div id={`${id}-body`} className="timeline-body" hidden={folded}>
        {!data ? (
          <p className="hint">{t.timelineNone}</p>
        ) : (
          <>
            <div className="tl-row">
              <span className="tl-label">{t.timelineRun}</span>
              <div className="tl-strip tl-track">
                <div className="tl-done" style={{ width: share(time) }} />
                <input
                  type="range"
                  className="tl-seek"
                  min={0}
                  max={until}
                  step="any"
                  value={time}
                  disabled={until === 0}
                  aria-label={t.timelineSeek}
                  aria-valuetext={point(time)}
                  onKeyDown={keys}
                  onChange={(event) => {
                    const position = positionAt(bundles, Number(event.target.value));
                    if (position !== state.position) onSeek(position);
                  }}
                />
              </div>
              <span className="tl-total" />
            </div>
            <div className="tl-row tl-axis">
              <span />
              <div className="tl-ticks">
                <span>{point(0)}</span>
                <span>{point(until)}</span>
              </div>
              <span />
            </div>
            {environment.map(([place, spans]) => (
              <div className="tl-row" key={place}>
                <span className="tl-label">{name(place)}</span>
                <div className="tl-strip">
                  {spans.map((span) => (
                    <div
                      key={span.from}
                      className="tl-cell unfilled"
                      style={at(span)}
                      title={t.timelineEmptyTitle(name(place), point(span.from), point(span.until))}
                    />
                  ))}
                  <div className="tl-now" style={now} />
                </div>
                <span className="tl-total">
                  {t.timelineEmpty(length(spans.reduce((sum, s) => sum + s.until - s.from, 0)))}
                </span>
              </div>
            ))}
            <details className="tl-jams">
              <summary className="tl-jams-head">
                <span className="tl-chevron">
                  <Icon name="down" />
                </span>
                <span className="tl-sub">{t.jams}</span>
                <span className="tl-sentence">
                  {longest
                    ? t.jamsLongest(
                        name(longest.place),
                        length(longest.wait),
                        longest.shut > 0 ? length(longest.shut) : undefined,
                      )
                    : t.jamsNone}
                </span>
              </summary>
              {waited.map((jam) => (
                <div className="tl-row" key={jam.place}>
                  <span className="tl-label">{name(jam.place)}</span>
                  <div className="tl-strip">
                    {jam.spans.map((span) => (
                      <div
                        key={span.from}
                        className={`tl-cell ${span.cause}`}
                        style={{ ...at(span), opacity: 0.3 + 0.7 * (span.count / most) }}
                        title={t.jamCell(
                          name(jam.place),
                          point(span.from),
                          point(span.until),
                          span.count,
                          t.jamCauses[span.cause],
                        )}
                      />
                    ))}
                    <div className="tl-now" style={now} />
                  </div>
                  <span className="tl-total">
                    {length(jam.wait)}
                    {jam.shut > 0 && `, ${t.jamShut(length(jam.shut))}`}
                    {data.jams.worst === jam.place && <span className="tl-chip">{t.jamChip}</span>}
                  </span>
                </div>
              ))}
              <p className="tl-legend">
                {CAUSES.filter((cause) => waited.some((jam) => jam[cause] > 0)).map((cause) => (
                  <span key={cause}>
                    <i className={`tl-swatch ${cause}`} /> {t.jamLegend[cause]}
                  </span>
                ))}
                {environment.length > 0 && (
                  <span>
                    <i className="tl-swatch unfilled" /> {t.jamLegend.empty}
                  </span>
                )}
                {waited.length > 0 && <span>{t.jamLegend.more}</span>}
              </p>
            </details>
          </>
        )}
      </div>
    </section>
  );
}
