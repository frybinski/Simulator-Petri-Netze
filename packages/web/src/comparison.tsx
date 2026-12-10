import {
  type Applied,
  type AppState,
  assumptionId,
  countsTime,
  findingsOf,
  inSpan,
  SAME_BELOW,
  type Stat,
  type Summary,
  scenariosOf,
  summarize,
} from '@petri/commands';
import { gatesOf, type RunFigures } from '@petri/domainview';
import { type Net, neighbours, netHash } from '@petri/model';
import { scenarioHash } from '@petri/scenario';
import { type CSSProperties, useEffect, useMemo, useState } from 'react';
import { domainShown } from './domainview.tsx';
import { assumptionLabel } from './label.ts';
import { useScenarioRuns } from './scenarioruns.ts';
import type { Lang, Texts } from './texts.ts';
import { timeIn } from './time.ts';

/** The numbers of runs per scenario to choose from, and the one the page starts with. */
export const RUN_CHOICES = [1, 10, 30, 100];
export const RUNS_DEFAULT = 10;
/** Of the places where cases wait, the table names those with the most, if more than one waits there. */
const WAITING_SHOWN = 3;
const WAITING_LEAST = 2;
/** A change below this many percent (or points of utilisation) is "gleich": the rule of the findings. */
const SAME_PERCENT = SAME_BELOW * 100;

/** A scenario of the state with the figures of its runs, as the worker computed them. */
export interface ScenarioRuns extends Applied {
  runs: RunFigures[];
}

/** What was computed last, for the net, the scenarios and the number of runs that `key` names. */
export interface Computed {
  key: string;
  runs: number;
  all: ScenarioRuns[];
}

/** What a computation is for: the net, its scenarios as applied, and the number of runs of each. */
export const comparisonKey = (net: string, applied: Applied[], runs: number) =>
  [net, ...applied.map((x) => scenarioHash(x.scenario)), runs].join('/');

/**
 * The computation of all scenarios in a worker, and the result it gave last. It belongs to the page of the
 * app, not to the page of the result, so that leaving the page does not lose it. A new net ends a running one.
 */
export function useComparison(net: Net | undefined, fail: (detail: string) => void) {
  const computing = useScenarioRuns();
  const [kept, setKept] = useState<Computed>();
  const [cancelled, setCancelled] = useState(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `cancel` is stable; a run of all scenarios belongs to its net
  useEffect(() => computing.cancel, [net]);
  return {
    kept,
    progress: computing.progress,
    cancelled,
    run(key: string, applied: Applied[], runs: number) {
      if (!net) return;
      setCancelled(false);
      computing.start(
        { net, scenarios: applied.map((x) => x.scenario), runs },
        (figures) => setKept({ key, runs, all: applied.map((x, i) => ({ ...x, runs: figures[i] })) }),
        fail,
      );
    },
    cancel() {
      computing.cancel();
      setCancelled(true);
    },
  };
}
export type Comparison = ReturnType<typeof useComparison>;

/** One column of the table: a scenario, what it changes, and its figures. */
interface Column {
  name?: string;
  label: string;
  changes: string[];
  summary?: Summary;
  why?: string;
}

/** A row of the table: one figure, how it is shown, and which direction is the better one. */
interface Line {
  key: string;
  label: string;
  /** More of it is better (1), less of it is better (-1), or neither (0). */
  better: 1 | -1 | 0;
  show: (value: number) => string;
  stat: (summary: Summary) => Stat | undefined;
  /** Utilisation: a change is told in points. */
  points?: boolean;
}

interface Group {
  name: string;
  lines: Line[];
}

/**
 * The change of a variant's mean against the base's: its words, its kind, and what a screen reader hears. A
 * mean inside the span of the base's runs is told as a number, but not called better or worse (`inSpan`).
 */
export function changeOf(
  line: Pick<Line, 'better' | 'points' | 'show'>,
  mean: number,
  of: Stat,
  t: Texts,
): { kind: 'better' | 'worse' | 'neutral'; text: string; said?: string } {
  const base = of.mean;
  const delta = line.points ? (mean - base) * 100 : base === 0 ? mean - base : ((mean - base) / base) * 100;
  const same = base === 0 && !line.points ? delta === 0 : Math.abs(delta) < SAME_PERCENT;
  if (same) return { kind: 'neutral', text: t.chipSame };
  const sign = delta > 0 ? '+' : '−';
  const text = line.points
    ? `${sign}${Math.round(Math.abs(delta))} ${t.chipPoints}`
    : base === 0
      ? `${sign}${line.show(Math.abs(delta))}`
      : `${sign}${Math.round(Math.abs(delta))} %`;
  const kind =
    line.better === 0 || inSpan(of, mean) ? 'neutral' : delta * line.better > 0 ? 'better' : 'worse';
  return { kind, text, said: kind === 'neutral' ? undefined : kind === 'better' ? t.better : t.worse };
}

/**
 * The page of the result (step 4): all scenarios side by side, one column each, one row per key figure, the
 * mean strong and its span as a thin bar under it. Opening it computes the scenarios in a worker; what was
 * computed stays for the same net, scenarios and number of runs.
 */
export function ResultPage({
  state,
  lang,
  t,
  runs,
  setRuns,
  job,
  view,
}: {
  state: AppState;
  lang: Lang;
  t: Texts;
  /** The runs per scenario the page computes with. */
  runs: number;
  setRuns: (runs: number) => void;
  job: Comparison;
  /** Shows a scenario on the simulation page: a variant by its name, the base without one. */
  view: (name?: string) => void;
}) {
  const net = state.net as Net;
  const hash = useMemo(() => netHash(net), [net]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the scenarios follow net, scenario, variant and the domain, not the run
  const scenarios = useMemo((): Applied[] | string => {
    try {
      return scenariosOf(state);
    } catch (error) {
      return (error as Error).message;
    }
  }, [state.net, state.scenario, state.variant, state.language, state.mapping, state.replay]);
  const applied = typeof scenarios === 'string' ? [] : scenarios;
  const keyFor = (n: number) => comparisonKey(hash, applied, n);
  const key = keyFor(runs);
  const current = job.kept?.key === key ? job.kept : undefined;

  // Opening the page computes, unless that was done for these scenarios or is going on.
  // biome-ignore lint/correctness/useExhaustiveDependencies: once, when the page opens
  useEffect(() => {
    if (applied.length > 0 && !current && !job.progress) job.run(key, applied, runs);
  }, []);

  const body =
    typeof scenarios === 'string' ? (
      <p className="oc-hint" role="alert">
        {t.rejected} <code>{scenarios}</code>
      </p>
    ) : applied.length === 0 ? (
      <p className="oc-hint">{t.resultNothing}</p>
    ) : (
      current && <Table state={state} lang={lang} t={t} computed={current} view={view} />
    );
  const shown = current?.runs ?? runs;
  return (
    <main className="oc" aria-labelledby="oc-h">
      <div className="oc-body">
        <div className="oc-top">
          <div>
            <h1 id="oc-h">{t.resultTitle}</h1>
            <p className="oc-sub">{t.resultMean(shown)}</p>
          </div>
          {applied.length > 0 &&
            (job.progress ? (
              <div className="oc-controls" role="status">
                <progress
                  className="oc-progress"
                  value={job.progress.done}
                  max={job.progress.of}
                  aria-label={t.computing}
                />
                <span>{t.runsDone(job.progress.done, job.progress.of)}</span>
                <button type="button" className="button outlined" onClick={job.cancel}>
                  {t.cancel}
                </button>
              </div>
            ) : (
              <div className="oc-controls">
                <label className="field">
                  <span>{t.runsPer}</span>
                  <select
                    value={runs}
                    onChange={(event) => {
                      const n = Number(event.target.value);
                      setRuns(n);
                      job.run(keyFor(n), applied, n);
                    }}
                  >
                    {RUN_CHOICES.map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
                <button type="button" className="button outlined" onClick={() => job.run(key, applied, runs)}>
                  {t.resultRerun}
                </button>
              </div>
            ))}
        </div>
        {job.cancelled && !job.progress && (
          <p className="oc-hint" role="status">
            {t.resultCancelled}
          </p>
        )}
        {body}
      </div>
    </main>
  );
}

function Table({
  state,
  lang,
  t,
  computed,
  view,
}: {
  state: AppState;
  lang: Lang;
  t: Texts;
  computed: Computed;
  view: (name?: string) => void;
}) {
  const net = state.net as Net;
  const { runs, all } = computed;
  const domain = domainShown(state).domain;
  const timed = countsTime(state);
  const tm = timeIn(t, lang, state.scenario?.unit);
  const nameOf = (id: string) =>
    domain?.entries[id]?.name ?? [...net.places, ...net.transitions].find((n) => n.id === id)?.label ?? id;
  const fmt = (min: number, max: number) => (v: number) =>
    new Intl.NumberFormat(lang, { minimumFractionDigits: min, maximumFractionDigits: max }).format(v);
  const plain = fmt(0, 2);
  const kilowattHours = (wh: number) => `${fmt(1, 1)(wh / 1000)} kWh`;
  const percent = (v: number) => `${fmt(0, 0)(v * 100)} %`;

  const base = all[0];
  const columns: Column[] = all.map(({ name, scenario, runs: list }, i): Column => {
    const label = name ?? t.baseScenario;
    const summary = summarize(list);
    const variant = base.scenario.variants?.find((v) => v.name === name);
    const changes =
      i === 0
        ? state.interview
          ? [t.resultBaseAsInterview]
          : []
        : (variant?.changes ?? []).map(({ assumption, value }) => {
            const known = base.assumptions.find((a) => assumptionId(a) === assumption);
            return known
              ? t.variantChange(
                  assumptionLabel(t, known),
                  known.value === undefined ? t.fromData : String(known.value),
                  String(value),
                )
              : t.variantChange(assumption, '?', String(value));
          });
    return {
      ...(name === undefined ? {} : { name }),
      label,
      changes,
      summary,
      ...(summary ? {} : { why: scenario.policy.name === 'manual' ? t.noOutcome : t.reasonShort.maxSteps }),
    };
  });
  const sums = columns.map((c) => c.summary);
  const some = (pick: (s: Summary) => unknown) => sums.some((s) => s && pick(s));

  // Every run of every scenario brought every case to the end: the cases need no row of their own.
  const allDone =
    sums.length > 0 &&
    sums.every(
      (s) =>
        s?.runs === runs &&
        s.reasons.completed === runs &&
        s.left &&
        s.entered &&
        s.left.mean === s.entered.mean &&
        s.left.low === s.left.high &&
        s.entered.low === s.entered.high,
    );
  const entered = sums[0]?.entered?.mean;
  const sameEntered = entered !== undefined && sums.every((s) => s?.entered?.mean === entered);

  const baseSummary = columns[0].summary;
  const following = neighbours(net).post;
  const waiting = baseSummary
    ? Object.entries(baseSummary.waiting)
        .filter(([, w]) => w.most.mean >= WAITING_LEAST)
        .sort((a, b) => b[1].most.mean - a[1].most.mean)
        .slice(0, WAITING_SHOWN)
        .map(([place]): Line => {
          const next = (following.get(place) ?? []).filter((id) => net.transitions.some((x) => x.id === id));
          return {
            key: `wait:${place}`,
            label: next.length === 1 ? t.waitBefore(nameOf(next[0])) : nameOf(place),
            better: -1,
            show: fmt(0, 1),
            stat: (s) => s.waiting[place]?.most,
          };
        })
    : [];
  const resources = [...new Set(sums.flatMap((s) => Object.keys(s?.use ?? {})))];
  const groups: Group[] = (
    [
      {
        name: t.groupTime,
        lines: [
          timed &&
            some((s) => s.cycle) && {
              key: 'cycle',
              label: t.cycleTime,
              better: -1,
              show: tm.duration,
              stat: (s: Summary) => s.cycle,
            },
          {
            key: 'time',
            label: timed ? t.timeToEnd : t.stepsToEnd,
            better: -1,
            show: timed ? tm.duration : plain,
            stat: (s: Summary) => s.time,
          },
        ],
      },
      {
        name: t.groupThroughput,
        lines: [
          timed &&
            some((s) => s.throughput) && {
              key: 'throughput',
              label: tm.word ? t.throughputPer(tm.word) : t.throughput,
              better: 1,
              show: fmt(2, 2),
              stat: (s: Summary) => s.throughput,
            },
          !allDone &&
            some((s) => s.left) && {
              key: 'left',
              label: t.casesDone,
              better: 1,
              show: fmt(0, 1),
              stat: (s: Summary) => s.left,
            },
        ],
      },
      {
        name: t.energy,
        lines: timed
          ? [
              some((s) => s.energy) && {
                key: 'energy',
                label: t.energyTotal,
                better: -1,
                show: kilowattHours,
                stat: (s: Summary) => s.energy,
              },
              some((s) => s.grid) && {
                key: 'grid',
                label: t.gridEnergy,
                better: -1,
                show: kilowattHours,
                stat: (s: Summary) => s.grid,
              },
            ]
          : [],
      },
      {
        name: t.utilisation,
        lines: timed
          ? resources.map(
              (place): Line => ({
                key: `use:${place}`,
                label: nameOf(place),
                better: 0,
                show: percent,
                stat: (s) => s.use[place],
                points: true,
              }),
            )
          : [],
      },
      { name: t.groupWaiting, lines: timed ? waiting : [] },
    ] as { name: string; lines: (Line | false)[] }[]
  )
    .map(({ name, lines }) => ({ name, lines: lines.filter((l): l is Line => !!l) }))
    .filter((g) => g.lines.length > 0);

  // The sentence of findings, from the means of the throughput time (or the time to the end).
  const findings = findingsOf(
    baseSummary,
    columns.slice(1).map((c) => ({ name: c.label, summary: c.summary })),
  );
  const what = t.findingWhat[findings?.measure === 'cycle' ? 'cycle' : timed ? 'time' : 'steps'];
  const span = findings?.measure === 'cycle' || timed ? tm.duration : plain;
  const pct = (change: number) => `${Math.round(Math.abs(change) * 100)} %`;
  const sentence = findings && (
    <p className="oc-findings">
      {findings.best ? (
        <>
          <b>{t.findingBest(findings.best.name, what.long, pct(findings.best.change))}</b>
          {t.findingFromTo(span(findings.base), span(findings.best.mean))}
        </>
      ) : (
        // Shorter, but inside the span of the base: not the finding, and said so with each variant.
        (findings.others.some((v) => v.kind === 'shorter') ? t.findingNoneClear : t.findingNone)(what.short)
      )}
      {findings.others.length > 0 && ' '}
      {findings.others
        .map((v) =>
          v.kind === 'same'
            ? t.findingSame(v.name)
            : (v.kind === 'shorter' ? t.findingShorter : t.findingLonger)(v.name, pct(v.change)) +
              (v.within ? ` ${t.findingWithin}` : ''),
        )
        .join(' ')}
    </p>
  );

  const partial = columns.flatMap((c) => {
    const s = c.summary;
    if (!s || (s.runs === runs && s.reasons.completed === runs)) return [];
    const parts = [
      { count: s.reasons.completed, reason: t.reasonShort.completed },
      { count: s.reasons.dead, reason: t.reasonShort.dead },
      { count: s.reasons.maxSteps + runs - s.runs, reason: t.reasonShort.maxSteps },
    ].filter((p) => p.count > 0);
    return [t.resultPartial(c.label, t.reasonsLine(runs, parts))];
  });

  // A resource behind an influence (working hours, daylight) is measured over the time the influence holds.
  const gates = gatesOf(
    net,
    ((state.variant?.base ?? state.scenario)?.providers ?? []).map((p) => p.place),
  );
  const behind = new Map<string, string[]>();
  if (timed)
    for (const place of resources.filter((r) => r in gates))
      behind.set(gates[place], [...(behind.get(gates[place]) ?? []), nameOf(place)]);
  const gated = [...behind].map(([gate, names]) => t.resultGated(names.join(', '), nameOf(gate)));

  const notes = [
    allDone ? t.resultAllDone(sameEntered ? entered : undefined) : '',
    columns.length > 1 && runs > 1 ? t.resultBaseMark : '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <>
      {sentence}
      <section
        className="oc-box"
        aria-label={t.scenariosCompared}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: a table that scrolls sideways is reached by keyboard
        tabIndex={0}
      >
        <table className="oc-table" style={{ '--cols': columns.length } as CSSProperties}>
          <caption className="sr-only">{t.scenariosCompared}</caption>
          <thead>
            <tr>
              <td className="oc-c oc-h oc-lead" />
              {columns.map((c) => (
                <th key={c.name ?? '\u0000'} scope="col" className="oc-c oc-h oc-col">
                  <div className="oc-colhead">
                    <b>{c.label}</b>
                    <button
                      type="button"
                      className="button outlined"
                      aria-label={t.viewRunNamed(c.label)}
                      onClick={() => view(c.name)}
                    >
                      {t.viewRun}
                    </button>
                  </div>
                  {c.changes.map((line) => (
                    <p key={line} className="oc-change">
                      {line}
                    </p>
                  ))}
                  {c.why && <p className="oc-change">{c.why}</p>}
                </th>
              ))}
            </tr>
          </thead>
          {groups.map((group) => (
            <tbody key={group.name}>
              <tr className="oc-group">
                <th scope="rowgroup" className="oc-c oc-lead oc-g">
                  {group.name}
                </th>
                <td colSpan={columns.length} className="oc-c oc-g" />
              </tr>
              {group.lines.map((line) => {
                const stats = columns.map((c) => c.summary && line.stat(c.summary));
                const top =
                  Math.max(...stats.flatMap((s) => (s ? [s.high, s.mean] : [])), Number.MIN_VALUE) || 1;
                const at = (v: number) => `${(100 * v) / top}%`;
                const baseStat = stats[0];
                return (
                  <tr key={line.key}>
                    <th scope="row" className="oc-c oc-lead">
                      {line.label}
                    </th>
                    {columns.map((c, i) => {
                      const stat = stats[i];
                      if (!stat)
                        return (
                          <td key={c.name ?? '\u0000'} className="oc-c">
                            –
                          </td>
                        );
                      const change = i > 0 && baseStat ? changeOf(line, stat.mean, baseStat, t) : undefined;
                      const low = line.show(stat.low);
                      const high = line.show(stat.high);
                      return (
                        <td key={c.name ?? '\u0000'} className="oc-c">
                          <div className="oc-value">
                            <b>{line.show(stat.mean)}</b>
                            {change && (
                              <span className={`chip ${change.kind}`}>
                                {change.text}
                                {change.said && <span className="sr-only"> {change.said}</span>}
                              </span>
                            )}
                          </div>
                          <div className="oc-bar" aria-hidden="true">
                            {runs > 1 && low !== high && (
                              <span
                                className="range"
                                style={{ left: at(stat.low), width: `max(2px, ${at(stat.high - stat.low)})` }}
                              />
                            )}
                            {i > 0 && baseStat && (
                              <span className="base" style={{ left: at(baseStat.mean) }} />
                            )}
                            <span className="mean" style={{ left: at(stat.mean) }} />
                          </div>
                          {runs > 1 && (
                            <small className="oc-span">{low === high ? t.spanNone : t.span(low, high)}</small>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          ))}
        </table>
      </section>
      {notes && <p className="oc-note">{notes}</p>}
      {[...gated, ...partial].map((line) => (
        <p key={line} className="oc-note">
          {line}
        </p>
      ))}
    </>
  );
}
