import {
  type AppState,
  type Assumption,
  assumptionsOf,
  countsTime,
  endOf,
  outcomeOf,
  type ScenarioFigures,
  scenariosOf,
  streamOf,
} from '@petri/commands';
import type { RunFigures } from '@petri/domainview';
import type { Net } from '@petri/model';
import { scenarioHash } from '@petri/scenario';
import { Fragment, useId, useMemo, useState } from 'react';
import { domainShown } from './domainview.tsx';
import { Icon, type IconName } from './icons.tsx';
import { assumptionLabel } from './label.ts';
import type { Lang, Texts } from './texts.ts';
import { timeIn } from './time.ts';

/** What the interface remembers of a run that reached its end, for the comparison. */
export interface Finished {
  key: string;
  /** Its number among the runs of this net, from 1. */
  n: number;
  figures: RunFigures;
  assumptions: { id: string; kind: string; name: string; value?: number }[];
}

/**
 * Finished runs of one net are kept up to this many: the base and the five scenarios of an interview, and
 * some runs of their own. shortcut: the oldest goes; keep more once someone asks for it.
 */
const KEPT = 12;
/** Of the places where cases wait, the band names those with the most on average. */
const WAITING_SHOWN = 3;
/** The assumptions that tell two runs apart are named up to this many. */
const NAMED = 2;

export interface Kept {
  net?: Net;
  list: Finished[];
  count: number;
  /** The run that was shown at its end last, and the one before it. */
  current?: string;
  previous?: string;
}

export const nothingKept: Kept = { list: [], count: 0 };

/** A run is remembered by the pair of its net and its scenario, and its seed. */
const keyFor = (net: string, scenario: string, seed: number) => `${net}/${scenario}/${seed}`;
const keyOf = (state: AppState) =>
  state.scenario && state.run
    ? keyFor(state.run.header.net.hash, state.run.header.scenarioHash, state.scenario.seed)
    : undefined;

const assumptionsKept = (assumptions: Assumption[]): Finished['assumptions'] =>
  assumptions.map(({ kind, element, name, value }) => ({ id: kind + element, kind, name, value }));

/**
 * The runs remembered after the run shown: the run is added when it is at its end (`figures`), the same
 * scenario finished again replaces its entry, and a new net forgets them all. A loaded event stream is
 * not run here and is not remembered. Gives the same object where nothing changes.
 */
export function remember(
  kept: Kept,
  state: AppState,
  figures: RunFigures | undefined,
  assumptions: Assumption[],
): Kept {
  const mine = kept.net === state.net ? kept : { ...nothingKept, net: state.net };
  const key = keyOf(state);
  if (!figures || state.replay || !key) return mine;
  const at = mine.list.findIndex((run) => run.key === key);
  if (at >= 0 && mine.list[at].figures === figures) return mine;
  const run: Finished = {
    key,
    n: at < 0 ? mine.count + 1 : mine.list[at].n,
    figures,
    assumptions: assumptionsKept(assumptions),
  };
  return {
    net: state.net,
    list: at < 0 ? [...mine.list, run].slice(-KEPT) : mine.list.map((r, i) => (i === at ? run : r)),
    count: at < 0 ? mine.count + 1 : mine.count,
    current: key,
    previous: mine.current === key ? mine.previous : mine.current,
  };
}

/**
 * The runs of all scenarios, computed at once (`figuresOfScenarios`), remembered like runs that ended: each
 * under its own key, so that the table of scenarios finds them. The run shown and the one it is compared
 * with stay as they are, except that the base is what a variant is compared with first.
 */
export function rememberAll(kept: Kept, state: AppState, all: ScenarioFigures[]): Kept {
  const net = state.run?.header.net.hash;
  if (!net) return kept;
  let mine = kept.net === state.net ? kept : { ...nothingKept, net: state.net };
  for (const { scenario, figures, assumptions } of all) {
    if (!figures) continue;
    const key = keyFor(net, scenarioHash(scenario), scenario.seed);
    const at = mine.list.findIndex((run) => run.key === key);
    const run: Finished = {
      key,
      n: at < 0 ? mine.count + 1 : mine.list[at].n,
      figures,
      assumptions: assumptionsKept(assumptions),
    };
    mine = {
      ...mine,
      list: at < 0 ? [...mine.list, run] : mine.list.map((r, i) => (i === at ? run : r)),
      count: at < 0 ? mine.count + 1 : mine.count,
    };
  }
  const base = all[0]?.figures && keyFor(net, scenarioHash(all[0].scenario), all[0].scenario.seed);
  return { ...mine, list: mine.list.slice(-KEPT), current: mine.current ?? base };
}

/** What the band shows: the run shown, the runs remembered, and the one the run is compared with (`chosen`, else the one before). */
export function finishedOf(kept: Kept, state: AppState, figures: RunFigures | undefined, chosen?: string) {
  const key = keyOf(state);
  const now = figures && key ? kept.list.find((run) => run.key === key) : undefined;
  const other = [chosen, kept.previous].find(
    (k) => k !== undefined && k !== key && kept.list.some((run) => run.key === k),
  );
  return { figures, now, list: kept.list, compare: kept.list.find((run) => run.key === other) };
}

/** The remembered runs for the interface; they live as long as the page and are no part of the application state. */
export function useFinished(state: AppState) {
  const ended = endOf(state) !== undefined;
  const length = streamOf(state)?.bundles.length;
  // biome-ignore lint/correctness/useExhaustiveDependencies: the figures follow the run and its end, not the position
  const figures = useMemo(
    () => (ended ? outcomeOf(state) : undefined),
    [state.net, state.scenario, state.run, state.replay, ended, length],
  );
  const domain = state.net && domainShown(state).domain;
  // biome-ignore lint/correctness/useExhaustiveDependencies: the assumptions follow net, scenario and run
  const assumptions = useMemo(
    () => (figures && !state.replay ? assumptionsOf(state, domain) : []),
    [figures, state.scenario, domain],
  );
  const [kept, setKept] = useState(nothingKept);
  const [chosen, choose] = useState<string>();
  const next = remember(kept, state, figures, assumptions);
  if (next !== kept) setKept(next);
  return {
    ...finishedOf(next, state, figures, chosen),
    choose,
    /** Remembers the runs of all scenarios, computed by the caller. */
    add: (all: ScenarioFigures[]) => setKept((now) => rememberAll(now, state, all)),
  };
}

/** What distinguishes a run from the first remembered one: the assumptions that differ, or its number. */
function nameOf(run: Finished, first: Finished | undefined, t: Texts): string {
  const differs =
    first && first !== run
      ? run.assumptions.filter((a) => first.assumptions.find((b) => b.id === a.id)?.value !== a.value)
      : [];
  if (differs.length === 0) return t.runName(run.n);
  const label = (a: Finished['assumptions'][number]) => `${assumptionLabel(t, a)} ${a.value ?? ''}`;
  return [
    ...differs.slice(0, NAMED).map(label),
    ...(differs.length > NAMED ? [t.runMore(differs.length - NAMED)] : []),
  ].join(' · ');
}

/** A figure of the band: how it is shown, and which direction is the better one. */
interface Tile {
  key: string;
  label: string;
  icon: IconName;
  value: number;
  /** The value with its unit, as text. */
  show: (value: number) => string;
  /** More of it is better (1), less of it is better (-1), or neither (0). */
  better: 1 | -1 | 0;
  /** Small print after the value. */
  extra?: string;
  note?: string;
}

function tilesFor(
  f: RunFigures,
  { t, lang, unit, timed, names }: Ctx,
  waiting = Object.entries(f.waiting)
    .filter(([, { mean }]) => mean > 0)
    .sort((a, b) => b[1].mean - a[1].mean)
    .slice(0, WAITING_SHOWN)
    .map(([place]) => place),
): Tile[] {
  const tm = timeIn(t, lang, unit);
  const number = (value: number) => new Intl.NumberFormat(lang, { maximumFractionDigits: 2 }).format(value);
  const kilowattHours = (wattHours: number) =>
    `${new Intl.NumberFormat(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(wattHours / 1000)} kWh`;
  const percent = (value: number) =>
    `${new Intl.NumberFormat(lang, { maximumFractionDigits: 0 }).format(value * 100)} %`;
  const tiles: (Tile | false | undefined)[] = [
    f.left !== undefined && {
      key: 'cases',
      label: t.casesDone,
      icon: 'tokens',
      value: f.left,
      show: String,
      better: 1,
      extra: t.ofEntered(f.entered ?? 0),
    },
    {
      key: 'time',
      label: timed ? t.timeToEnd : t.stepsToEnd,
      icon: 'clock',
      value: f.time,
      show: timed ? tm.duration : number,
      better: -1,
    },
    timed &&
      f.cycle !== undefined && {
        key: 'cycle',
        label: t.cycleTime,
        icon: 'hourglass',
        value: f.cycle,
        show: tm.duration,
        better: -1,
      },
    timed &&
      f.energy && {
        key: 'energy',
        label: t.energy,
        icon: 'bolt',
        value: f.energy.total,
        show: kilowattHours,
        better: -1,
      },
    timed &&
      f.energy?.grid !== undefined && {
        key: 'grid',
        label: t.gridEnergy,
        icon: 'bolt',
        value: f.energy.grid,
        show: kilowattHours,
        better: -1,
      },
    timed &&
      f.left !== undefined &&
      f.time > 0 && {
        key: 'throughput',
        label: tm.word ? t.throughputPer(tm.word) : t.throughput,
        icon: 'bolt',
        value: f.left / f.time,
        show: number,
        better: 1,
      },
    ...(timed
      ? Object.entries(f.use).map(
          ([place, value]): Tile => ({
            key: `use:${place}`,
            label: `${t.utilisation} ${names(place)}`,
            icon: 'chart',
            value,
            show: percent,
            better: 0,
          }),
        )
      : []),
    ...(timed
      ? waiting.flatMap((place): Tile[] =>
          f.waiting[place]
            ? [
                {
                  key: `wait:${place}`,
                  label: `${t.waitingAt} ${names(place)}`,
                  icon: 'peak',
                  value: f.waiting[place].mean,
                  show: number,
                  better: -1,
                  note: t.atMost(f.waiting[place].most),
                },
              ]
            : [],
        )
      : []),
  ];
  return tiles.filter((tile): tile is Tile => !!tile);
}

interface Ctx {
  t: Texts;
  lang: Lang;
  unit?: Parameters<typeof timeIn>[2];
  timed: boolean;
  names: (element: string) => string;
}

/** The value as text, the letters and signs of its unit in small print. */
const Big = ({ text }: { text: string }) => (
  <>
    {text.split(/([\p{L}%]+)/u).map((part, i) =>
      // biome-ignore lint/suspicious/noArrayIndexKey: the parts of a text have no identity but their place
      i % 2 ? <small key={i}>{part}</small> : <Fragment key={i}>{part}</Fragment>,
    )}
  </>
);

const full = (tile: Tile, value = tile.value) => [tile.show(value), tile.extra].filter(Boolean).join(' ');

/** The change from the comparison: an arrow and the difference, coloured by better or worse, never by colour alone. */
function Chip({ tile, then, t }: { tile: Tile; then: Tile; t: Texts }) {
  if (tile.show(tile.value) === then.show(then.value)) return null;
  const delta = tile.value - then.value;
  const kind = tile.better === 0 ? 'neutral' : delta * tile.better > 0 ? 'better' : 'worse';
  const said = { better: t.better, worse: t.worse, neutral: delta > 0 ? t.higher : t.lower }[kind];
  return (
    <span className={`chip ${kind}`}>
      <span aria-hidden="true">{delta > 0 ? '↑' : '↓'}</span>
      {tile.show(Math.abs(delta))}
      <span className="sr-only"> {said}</span>
    </span>
  );
}

/** A scenario of the table: the base (no name) or a variant, with the key its run is remembered by. */
interface Row {
  name?: string;
  key: string;
}

/**
 * The outcome of the run shown, above the views (Fabian, H168): the key figures as tiles, and next to them
 * the change from a run finished before; below them, with two or more runs, the runs side by side. With
 * scenarios that have a name (H170) the band shows before the run is at its end too: then the table of
 * scenarios is all it holds, with a row for the base and one for each variant.
 */
export function Result({
  state,
  lang,
  t,
  finished,
  folded,
  setFolded,
  send,
  computeAll,
}: {
  state: AppState;
  lang: Lang;
  t: Texts;
  finished: ReturnType<typeof finishedOf> & { choose: (key: string) => void };
  folded: boolean;
  setFolded: (folded: boolean) => void;
  /** Sends a command; the buttons of the table show a variant or return to the base. */
  send: (name: string, args?: unknown) => unknown;
  /** Runs all scenarios and takes the run shown to its end. */
  computeAll: () => void;
}) {
  const id = useId();
  const { figures, now, list, compare, choose } = finished;
  const base = state.variant?.base ?? state.scenario;
  const hash = state.run?.header.net.hash;
  const domain = state.net && domainShown(state).domain;
  // The scenarios of the file, applied. A variant that cannot be applied has no row: showing it says why.
  // biome-ignore lint/correctness/useExhaustiveDependencies: they follow net, base scenario and domain, not the run
  const scenarios = useMemo(() => {
    if (!base?.variants?.length || state.replay) return [];
    try {
      return scenariosOf(state);
    } catch {
      return [
        { name: undefined, scenario: base },
        ...base.variants.map(({ name }) => ({ name, scenario: base })),
      ];
    }
  }, [state.net, base, domain, state.replay]);
  const rows: Row[] = scenarios.map(({ name, scenario }) => ({
    ...(name === undefined ? {} : { name }),
    key: keyFor(hash ?? '', scenarioHash(scenario), scenario.seed),
  }));
  if ((!figures && rows.length === 0) || !state.net) return null;
  const net = state.net;
  const ctx: Ctx = {
    t,
    lang,
    unit: state.scenario?.unit,
    timed: countsTime(state),
    names: (element) =>
      domain?.entries[element]?.name ?? net.places.find((p) => p.id === element)?.label ?? element,
  };
  // What the tiles say: the run shown, or before it has ended the figures of a scenario that was computed.
  const reference =
    figures ?? rows.map((row) => list.find((run) => run.key === row.key)).find(Boolean)?.figures;
  const tiles = figures ? tilesFor(figures, ctx) : [];
  const then =
    compare &&
    tilesFor(
      compare.figures,
      ctx,
      tiles.filter((x) => x.key.startsWith('wait:')).map((x) => x.key.slice(5)),
    );
  const everything = reference ? (figures ? tiles : tilesFor(reference, ctx)) : [];
  const columns = everything.filter((tile) => !/^(use|wait):/.test(tile.key));
  const details = tiles.filter((tile) => /^(use|wait):/.test(tile.key));
  const tileOf = (tile: Tile) => {
    const before = then?.find((x) => x.key === tile.key);
    return (
      <div key={tile.key} className="tile">
        <dt>
          <Icon name={tile.icon} />
          {tile.label}
        </dt>
        <dd>
          <span className="value">
            <Big text={tile.show(tile.value)} />
            {tile.extra && (
              <>
                {' '}
                <small>{tile.extra}</small>
              </>
            )}
          </span>
          {tile.note && <span className="note">{tile.note}</span>}
          {before && <Chip tile={tile} then={before} t={t} />}
          {before && <span className="was">{t.compared(full(before))}</span>}
        </dd>
      </div>
    );
  };
  // A run that is a scenario of the table is named by it; any other by what differs from the first one.
  const name = (run: Finished) => {
    const row = rows.find((r) => r.key === run.key);
    return row ? (row.name ?? t.baseScenario) : nameOf(run, list[0], t);
  };
  const named = rows.length > 1;
  const shownName = state.variant?.name;
  // The runs of the table: the scenarios first, then the runs of their own, as before.
  const lines: { run?: Finished; row?: Row }[] = named
    ? [
        ...rows.map((row) => ({ row, run: list.find((run) => run.key === row.key) })),
        ...list.filter((run) => !rows.some((row) => row.key === run.key)).map((run) => ({ run })),
      ]
    : list.map((run) => ({ run }));
  return (
    <section className={`result${folded ? ' folded' : ''}`} aria-labelledby={`${id}-h`}>
      <div className="result-head">
        <button
          type="button"
          className="icon-button fold"
          aria-expanded={!folded}
          aria-controls={`${id}-body`}
          aria-label={folded ? t.outcomeUnfold : t.outcomeFold}
          title={folded ? t.outcomeUnfold : t.outcomeFold}
          onClick={() => setFolded(!folded)}
        >
          <Icon name="down" />
        </button>
        <h2 id={`${id}-h`}>{t.outcome}</h2>
        {now && list.length > 1 && <span className="run-name">{name(now)}</span>}
        {named && (
          <button
            type="button"
            className="button outlined compute"
            title={t.computeAllHint}
            onClick={computeAll}
          >
            <Icon name="toEnd" />
            {t.computeAll}
          </button>
        )}
      </div>
      <div id={`${id}-body`} className="result-body" hidden={folded}>
        {figures && <dl className="tiles">{columns.map(tileOf)}</dl>}
        {details.length > 0 && (
          // Per resource and per place: folded, so that the views below keep their room (H168).
          <details className="more">
            <summary>{t.outcomeDetails}</summary>
            <dl className="tiles">{details.map(tileOf)}</dl>
          </details>
        )}
        {figures && figures.reason !== 'completed' && <p className="hint">{t.ended[figures.reason]}</p>}
        {named && !reference && <p className="hint">{t.scenariosHint}</p>}
        {lines.length > 1 && (
          <section
            className="table-box"
            aria-label={named ? t.scenariosCompared : t.runsCompared}
            // biome-ignore lint/a11y/noNoninteractiveTabindex: a table that scrolls sideways is reached by keyboard
            tabIndex={0}
          >
            <table className={`runs${named ? ' scenarios' : ''}`}>
              <caption>{named ? t.scenariosCompared : t.runsCompared}</caption>
              <thead>
                <tr>
                  <th scope="col">{named ? t.scenarioColumn : t.run}</th>
                  {named && <th scope="col">{t.scenarioShow}</th>}
                  <th scope="col">{t.compareWith}</th>
                  {columns.length > 0 ? (
                    columns.map((tile) => (
                      <th key={tile.key} scope="col">
                        {tile.label}
                      </th>
                    ))
                  ) : (
                    <th scope="col">{t.scenarioFigures}</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {lines.map(({ run, row }) => {
                  const own = run !== undefined && run === now;
                  const cells = run ? (own ? tiles : tilesFor(run.figures, ctx)) : [];
                  const isShown = row ? row.name === shownName : false;
                  const label = row ? (row.name ?? t.baseScenario) : run ? name(run) : '';
                  return (
                    <tr
                      key={row ? (row.name ?? '\u0000') : run?.key}
                      className={own || isShown ? 'current' : undefined}
                      aria-current={own || isShown || undefined}
                    >
                      <th scope="row">{label}</th>
                      {named && (
                        <td>
                          {isShown ? (
                            <span className="here">{t.scenarioShown}</span>
                          ) : (
                            row && (
                              <button
                                type="button"
                                className="button outlined"
                                aria-label={t.showScenarioNamed(label)}
                                onClick={() =>
                                  send('scenario.variant', row.name === undefined ? {} : { name: row.name })
                                }
                              >
                                {t.showScenario}
                              </button>
                            )
                          )}
                        </td>
                      )}
                      <td>
                        {own ? (
                          <span className="here">{t.thisRun}</span>
                        ) : (
                          run && (
                            <input
                              type="radio"
                              name={`${id}-compare`}
                              checked={run === compare}
                              aria-label={`${t.compareWith}: ${label}`}
                              onChange={() => choose(run.key)}
                            />
                          )
                        )}
                      </td>
                      {columns.length > 0 ? (
                        columns.map((column) => {
                          const cell = cells.find((x) => x.key === column.key);
                          return <td key={column.key}>{cell ? full(cell) : '–'}</td>;
                        })
                      ) : (
                        <td>–</td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        )}
      </div>
    </section>
  );
}
