import {
  type Assumption,
  assumptionsOf,
  bindingsOf,
  countsTime,
  type Enrichment,
  endOf,
  isEnrichment,
  markingOf,
  outcomeFor,
  outcomeOf,
  streamOf,
  withAssumption,
  withUnit,
} from '@petri/commands';
import { placeFigures, transitionFigures } from '@petri/domainview';
import { formats } from '@petri/formats';
import { isJsonNet, type Net } from '@petri/model';
import type { Scenario } from '@petri/scenario';
import { type ReactNode, useEffect, useId, useMemo, useState } from 'react';
import { domainShown } from './domainview.tsx';
import { Icon, IconButton, type IconName } from './icons.tsx';
import { timeIn } from './time.ts';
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
 * What the file of a JSON net says about an element, a transition with its arcs. The text is the content
 * of a change set to the net as it stands: changed and applied, it replaces these entries.
 */
function definitionOf(net: Net, id: string): string {
  const file = JSON.parse(formats.get('json-net').write(net));
  const places = file.places
    .filter((place: { id: string }) => place.id === id)
    // The tokens first: the schema is long and changes less often.
    .map(({ schema, ...rest }: { schema: unknown }) => ({ ...rest, schema }));
  const part = places.length
    ? { places }
    : {
        transitions: file.transitions.filter((transition: { id: string }) => transition.id === id),
        arcs: file.arcs.filter((arc: { source: string; target: string }) =>
          [arc.source, arc.target].includes(id),
        ),
      };
  return JSON.stringify(part, null, 2);
}

/** A part of the column that can be folded away. */
const Part = ({
  icon,
  name,
  open = true,
  children,
}: {
  icon: IconName;
  name: string;
  open?: boolean;
  children: ReactNode;
}) => (
  <details open={open}>
    <summary className="part">
      <Icon name={icon} />
      {name}
      <span className="spacer" />
      <span className="fold">
        <Icon name="down" />
      </span>
    </summary>
    {children}
  </details>
);

/** The definition of an element as text that can be changed. Applying it is a change set, confirmed at once. */
function Definition({ text, note, t, send }: Pick<ViewProps, 't' | 'send'> & { text: string; note: string }) {
  const [draft, setDraft] = useState(text);
  const apply = () => {
    const id = send('change.propose', { target: 'net', content: draft, note });
    // A change that the scenario does not carry is refused when confirmed: it does not stay proposed.
    if (id !== undefined && send('change.confirm', { id }) === undefined) send('change.reject', { id });
  };
  return (
    <>
      <h3 id="definition">{t.definition}</h3>
      <textarea
        className="mono"
        aria-labelledby="definition"
        rows={Math.min(draft.split('\n').length, 18)}
        spellCheck={false}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
      />
      <div className="actions">
        <button type="button" className="button outlined" disabled={draft === text} onClick={apply}>
          <Icon name="check" />
          {t.apply}
        </button>
        <span className="hint">{t.definitionHint}</span>
      </div>
    </>
  );
}

/**
 * The data of an element of a JSON net (order B, FB-70 and FB-71): the tokens of a place as they lie now,
 * what the net says about the element, and the bindings a transition can fire under.
 */
function Data({ state, t, send, id }: ViewProps & { id: string }) {
  const net = state.net as Net;
  const text = useMemo(() => definitionOf(net, id), [net, id]);
  const marking = useMemo(() => markingOf(state), [state]);
  const node = [...net.places, ...net.transitions].find((n) => n.id === id);
  const isTransition = net.transitions.some((transition) => transition.id === id);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the bindings follow the net, the run and the position
  const bindings = useMemo(
    () => (isTransition ? (bindingsOf(state, id) as { variables: Record<string, unknown> }[]) : []),
    [isTransition, id, state.net, state.run, state.replay, state.position],
  );
  const tokens = (marking[id] as unknown[] | undefined) ?? [];
  return (
    <div className="data">
      {!isTransition && (
        <>
          <h3>
            {t.tokensNow} <span className="kind">{tokens.length}</span>
          </h3>
          {tokens.map((token, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the index of a token in its place is its identity
            <pre key={index} data-index={index}>
              {JSON.stringify(token, null, 2)}
            </pre>
          ))}
        </>
      )}
      <Definition key={text} text={text} note={t.sideChange(node?.label ?? id)} t={t} send={send} />
      {isTransition && (
        <>
          <h3>
            {t.bindings} <span className="kind">{bindings.length}</span>
          </h3>
          {bindings.length === 0 && <p className="hint">{t.noBindings}</p>}
          <ol className="bindings">
            {bindings.map((binding, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: the index of a binding in the list of the kernel is what fires it
              <li key={index}>
                <button
                  type="button"
                  className="button outlined"
                  disabled={state.replay !== undefined}
                  onClick={() => send('run.fire', { transition: id, binding: index })}
                >
                  {t.fireUnder(index + 1)}
                </button>
                <pre>
                  {Object.entries(binding.variables)
                    .map(([variable, value]) => `${variable} = ${JSON.stringify(value)}`)
                    .join('\n')}
                </pre>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}

/** Of the times at which cases arrive, the column names the first ones. */
const TIMES_SHOWN = 12;

/** One assumption: its name and its number. A whole number that is typed applies at once, as a new scenario. */
function Setting({
  assumption,
  state,
  lang,
  t,
  send,
}: Pick<ViewProps, 'state' | 'lang' | 't' | 'send'> & { assumption: Assumption }) {
  const { kind, name, value, own, source, estimated, times, span } = assumption;
  const tm = timeIn(t, lang, state.scenario?.unit);
  // Durations and the length of the period say their unit in the label, where there is one.
  const inUnit = tm.short ? ` (${tm.short})` : '';
  const id = useId();
  // What is typed, while it is typed: an empty field or half a number changes nothing yet.
  const [draft, setDraft] = useState<string>();
  const set = (next?: number) => send('scenario.set', { scenario: withAssumption(state, assumption, next) });
  // The net says a number of resources and a duration. Cases have a value to go back to only where an
  // enrichment said one.
  const ofNet = kind === 'count' || kind === 'delay';
  const changed = value !== own && (ofNet || own !== undefined);
  return (
    <Given
      kind={t.assumptionKinds[kind] + (kind === 'period' ? inUnit : '')}
      name={kind === 'power' ? `${name} ${t.watts}` : ofNet ? name + (kind === 'delay' ? inUnit : '') : ''}
      id={id}
      changed={changed}
    >
      {changed && (
        <IconButton
          icon="reset"
          label={t.resetTo(own === undefined ? t.fromData : String(own))}
          onClick={() => set(kind === 'cases' ? own : undefined)}
        />
      )}
      {kind === 'random' ? (
        <input
          id={id}
          type="checkbox"
          checked={value === 1}
          onChange={(event) => set(event.target.checked ? 1 : 0)}
        />
      ) : (
        <input
          id={id}
          type="number"
          min={0}
          step={1}
          placeholder={t.fromData}
          aria-describedby={source ? `${id}-source` : undefined}
          value={draft ?? value ?? ''}
          onChange={(event) => {
            setDraft(event.target.value);
            if (/^\d+$/.test(event.target.value)) set(Number(event.target.value));
          }}
          onBlur={() => setDraft(undefined)}
        />
      )}
      {(source || estimated) && <Origin id={id} source={source} estimated={estimated} t={t} />}
      {/* The clock of sunrise and sunset, as the number is in the unit. */}
      {tm.unit && (kind === 'sunrise' || kind === 'sunset') && value !== undefined && (
        <p className="origin">{tm.clock(value, span)}</p>
      )}
      {/* When the cases arrive, so that even and random can be told apart without a run. */}
      {times && times.length > 0 && (
        <p className="origin">
          {t.arrivalTimes(
            times.length,
            times
              .slice(0, TIMES_SHOWN)
              .map(tm.point)
              .join(tm.unit ? '; ' : ', ') + (times.length > TIMES_SHOWN ? ' …' : ''),
          )}
        </p>
      )}
    </Given>
  );
}

/** A line of the column: what is assumed, and to its right its number or the field for it. */
const Given = ({
  kind,
  name,
  id,
  changed = false,
  children,
}: {
  kind: string;
  name: string;
  id?: string;
  changed?: boolean;
  children: ReactNode;
}) => (
  <div className={`field setting${changed ? ' changed' : ''}`}>
    {/* A line of a proposal has no field: its name is no label then. */}
    {id ? (
      <label className="what" htmlFor={id}>
        <span className="kind">{kind}</span>
        {name && ` ${name}`}
      </label>
    ) : (
      <span className="what">
        <span className="kind">{kind}</span>
        {name && ` ${name}`}
      </span>
    )}
    {children}
  </div>
);

/** Where a value comes from: the words of the interview, or the note that it is an estimate. */
const Origin = ({
  id,
  source,
  estimated,
  t,
}: Pick<ViewProps, 't'> & { id: string; source?: string; estimated?: boolean }) => (
  <p className="origin" id={`${id}-source`}>
    {estimated && <span className="tag">{t.estimated}</span>}
    {source && <q>{source}</q>}
  </p>
);

/**
 * An enrichment that is proposed: what an interview says about resources, durations and load, each with
 * its source. The views show the net it would give. It is confirmed or rejected as a whole.
 */
function Proposal({
  id,
  content,
  note,
  names,
  unit,
  lang,
  t,
  send,
  onConfirmed,
}: Pick<ViewProps, 'lang' | 't' | 'send'> & {
  /** The unit of time the proposal reads its times in: its own, else the scenario's. */
  unit?: Scenario['unit'];
  id: string;
  content: Enrichment;
  note: string;
  names: (element: string) => string;
  onConfirmed?: () => void;
}) {
  const { cases, arrivals = [], resources = [], durations = [], providers = [], metrics = [] } = content;
  const tm = timeIn(t, lang, unit);
  const rows: [
    kind: string,
    name: string,
    value: number | string,
    from: { source?: string; estimated?: boolean },
  ][] = [
    ...(content.unit
      ? [[t.timeUnit, '', t.interviewUnits[content.unit.value], content.unit] as (typeof rows)[number]]
      : []),
    ...(cases ? [[t.assumptionKinds.cases, '', cases.value, cases] as (typeof rows)[number]] : []),
    ...arrivals.map((a): (typeof rows)[number] => [t.arrivalAt(tm.point(a.atTime)), '', a.count, a]),
    ...resources.map((r): (typeof rows)[number] => [t.assumptionKinds.count, r.name, r.count, r]),
    ...durations.map((d): (typeof rows)[number] => [
      t.assumptionKinds.delay,
      names(d.transition),
      tm.duration(d.value),
      d,
    ]),
    ...providers.map((p): (typeof rows)[number] => [
      t.influence,
      p.label,
      t.influenceWhen(
        tm.clock(p.from, p.period),
        tm.clock(p.until, p.period),
        tm.duration(p.period),
        p.takenAt.map(names).join(', '),
      ),
      p,
    ]),
    ...metrics.flatMap((m) =>
      Object.entries(m.power).map(([transition, watts]): (typeof rows)[number] => [
        t.assumptionKinds.power,
        names(transition),
        `${watts} ${t.interviewWatts}`,
        m,
      ]),
    ),
  ];
  return (
    <aside className="side" aria-label={t.proposal}>
      <div className="side-head">
        <span className="badge">
          <Icon name="note" />
        </span>
        <h2>
          <span className="kind">{t.proposal}</span> {t.proposalTitle}
        </h2>
      </div>
      <div className="settings">
        <p className="hint">{t.proposalHint(note)}</p>
        {rows.map(([kind, name, value, from], index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the rows of a proposal are a fixed list
          <Given key={index} kind={kind} name={name}>
            <span className="value">{value}</span>
            {(from.source || from.estimated) && (
              <Origin id={`${id}-${index}`} source={from.source} estimated={from.estimated} t={t} />
            )}
          </Given>
        ))}
        <div className="actions">
          <button
            type="button"
            className="button outlined"
            onClick={() => {
              if (send('change.confirm', { id }) !== undefined) onConfirmed?.();
            }}
          >
            <Icon name="check" />
            {t.confirm}
          </button>
          <button type="button" className="button" onClick={() => send('change.reject', { id })}>
            {t.reject}
          </button>
        </div>
      </div>
    </aside>
  );
}

/** The unit of time of the scenario: none, minutes, hours or days. Display only (H164). */
function UnitChoice({ state, t, send }: Pick<ViewProps, 'state' | 't' | 'send'>) {
  const id = useId();
  return (
    <div className="field setting">
      <label className="what" htmlFor={id}>
        <span className="kind">{t.timeUnit}</span>
      </label>
      <select
        id={id}
        value={state.scenario?.unit ?? ''}
        onChange={(event) =>
          send('scenario.set', {
            scenario: withUnit(state, (event.target.value || undefined) as Scenario['unit']),
          })
        }
      >
        <option value="">{t.timeUnitNone}</option>
        {(['minutes', 'hours', 'days'] as const).map((unit) => (
          <option key={unit} value={unit}>
            {t.interviewUnits[unit]}
          </option>
        ))}
      </select>
    </div>
  );
}

/** The assumptions that can be set here, each with its number. */
const Assumptions = ({
  list,
  withUnitChoice = false,
  ...props
}: Pick<ViewProps, 'state' | 'lang' | 't' | 'send'> & { list: Assumption[]; withUnitChoice?: boolean }) => (
  <div className="settings">
    {withUnitChoice && <UnitChoice {...props} />}
    {list.map((assumption) => (
      <Setting key={assumption.kind + assumption.element} assumption={assumption} {...props} />
    ))}
    <p className="hint">{list.length > 0 ? props.t.assumptionsHint : props.t.noAssumptions}</p>
  </div>
);

/** Of the places where cases wait, the outcome names those with the most on average. */
const WAITING_SHOWN = 3;

/** How long the assumptions of a JSON net rest before the outcome of its run is computed. */
const OUTCOME_REST_MS = 400;

/**
 * The figures of the whole run under the assumptions as they stand, computed ahead to its end. Next to a
 * figure stands what it was under the scenario to compare with (`base`), where the two differ.
 */
function Outcome({
  state,
  lang,
  t,
  send,
  base,
  setBase,
  names,
}: Pick<ViewProps, 'state' | 'lang' | 't' | 'send'> & {
  base?: Scenario;
  setBase?: (scenario?: Scenario) => void;
  names: (element: string) => string;
}) {
  // A run of a JSON net takes its time, so its outcome waits until the assumptions rest for a moment.
  // shortcut: the run blocks the page while it is computed, seconds for a JSON net with a hundred
  // cases; compute it in a worker, as the checks are, once such runs are usual.
  const slow = state.net !== undefined && isJsonNet(state.net) && !state.replay;
  const [rested, setRested] = useState<Scenario>();
  useEffect(() => {
    const timer = setTimeout(() => setRested(state.scenario), OUTCOME_REST_MS);
    return () => clearTimeout(timer);
  }, [state.scenario]);
  const pending = slow && rested !== state.scenario;
  // The outcome is shown once the run shown is at its end, not ahead of it (Fabian, H163).
  const ended = endOf(state) !== undefined;
  // biome-ignore lint/correctness/useExhaustiveDependencies: the outcome follows net and scenario, not the position
  const now = useMemo(
    () => (pending || !ended ? undefined : outcomeOf(state)),
    [state.net, state.scenario, state.replay, state.run, pending, ended],
  );
  const before = useMemo(
    () => (base && state.net && !state.replay && !pending ? outcomeFor(state.net, base) : undefined),
    [base, state.net, state.replay, pending],
  );
  // A run where someone chooses by hand has no end by itself: nothing to wait for.
  if (!ended && state.scenario?.policy.name !== 'manual')
    return (
      <div className="settings">
        <p className="hint">{t.outcomeAtEnd}</p>
        <div className="actions">
          <button type="button" className="button outlined" onClick={() => send('run.finish', {})}>
            {t.finishRun}
          </button>
        </div>
      </div>
    );
  if (!now)
    return (
      <div className="settings">
        <p className="hint">{pending ? t.outcomePending : t.noOutcome}</p>
      </div>
    );
  const timed = countsTime(state);
  const tm = timeIn(t, lang, state.scenario?.unit);
  const number = (value: number) => new Intl.NumberFormat(lang, { maximumFractionDigits: 2 }).format(value);
  const kilowattHours = (wattHours: number) =>
    `${new Intl.NumberFormat(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(wattHours / 1000)} kWh`;
  const share = (value: number) =>
    new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 0 }).format(value);
  /** A figure as a text, and where it has one a note in small print under it. */
  type Of = (figures: NonNullable<typeof now>) => [value: string, note?: string] | undefined;
  const waiting = Object.entries(now.waiting)
    .filter(([, { mean }]) => mean > 0)
    .sort((a, b) => b[1].mean - a[1].mean)
    .slice(0, WAITING_SHOWN);
  const rows: [IconName, string, Of][] = [
    ['tokens', t.casesDone, (f) => (f.left === undefined ? undefined : [t.ofCases(f.left, f.entered ?? 0)])],
    ['clock', timed ? t.timeToEnd : t.stepsToEnd, (f) => [timed ? tm.duration(f.time) : number(f.time)]],
    ...(timed
      ? ([
          ['hourglass', t.cycleTime, (f) => (f.cycle === undefined ? undefined : [tm.duration(f.cycle)])],
          ...(now.energy
            ? ([
                [
                  'bolt',
                  t.energy,
                  (f) => (f.energy === undefined ? undefined : [kilowattHours(f.energy.total)]),
                ],
                ...(now.energy.grid === undefined
                  ? []
                  : [
                      [
                        'bolt',
                        t.gridEnergy,
                        (f) => (f.energy?.grid === undefined ? undefined : [kilowattHours(f.energy.grid)]),
                      ] as [IconName, string, Of],
                    ]),
              ] as [IconName, string, Of][])
            : []),
          [
            'bolt',
            tm.word ? t.throughputPer(tm.word) : t.throughput,
            (f) => (f.left === undefined || f.time === 0 ? undefined : [number(f.left / f.time)]),
          ],
          ...Object.keys(now.use).map((place): [IconName, string, Of] => [
            'chart',
            `${t.utilisation} ${names(place)}`,
            (f) => (f.use[place] === undefined ? undefined : [share(f.use[place])]),
          ]),
          ...waiting.map(([place]): [IconName, string, Of] => [
            'peak',
            `${t.waitingAt} ${names(place)}`,
            (f) => f.waiting[place] && [number(f.waiting[place].mean), t.atMost(f.waiting[place].most)],
          ]),
        ] as [IconName, string, Of][])
      : []),
  ];
  return (
    <>
      <dl className="figures">
        {rows.map(([icon, name, of]) => {
          const [value, note] = of(now) ?? [];
          const is = [value, note].filter(Boolean).join(', ');
          const was = before && of(before)?.filter(Boolean).join(', ');
          return value === undefined ? null : (
            <div key={name}>
              <dt>
                <Icon name={icon} />
                {name}
              </dt>
              <dd>
                {value}
                {note && <span className="before">{note}</span>}
                {was !== undefined && was !== is && <span className="before">{t.before(was)}</span>}
              </dd>
            </div>
          );
        })}
      </dl>
      <div className="settings">
        {now.reason !== 'completed' && <p className="hint">{t.ended[now.reason]}</p>}
        <p className="hint">{before ? t.outcomeCompared : t.outcomeHint}</p>
        {!state.replay && base && base !== state.scenario && (
          <div className="actions">
            <button type="button" className="button outlined" onClick={() => setBase?.(state.scenario)}>
              {t.keepBase}
            </button>
          </div>
        )}
      </div>
    </>
  );
}

/**
 * The column to the right of the views (UI-07), for the selected element. What happened at it in the run,
 * up to the position shown: for a transition its firings, for a place its tokens over the run. At the end
 * of the run these are the figures of the whole run. For a JSON net also its data. Not shown while nothing
 * is selected.
 *
 * The view the element was chosen in (`origin`) says what is wanted: the domain view shows the run and no
 * data; the net view shows the data of a JSON net, with the run folded away. Chosen elsewhere, both.
 *
 * What the run assumes about an element can be set here, unless it was chosen in the net view: how many
 * there are of it, how long it takes. With `overview` and nothing selected, the column lists all of them.
 */
export function Side(
  props: ViewProps & {
    origin?: string;
    overview?: boolean;
    setOverview?: (on: boolean) => void;
    /** The scenario the outcome is compared with, and the way to keep one. */
    base?: Scenario;
    setBase?: (scenario?: Scenario) => void;
  },
) {
  const { state, lang, t, origin, overview, setOverview, base, setBase } = props;
  // The first assumption that is changed keeps what the run assumed before it, to compare with.
  const send: ViewProps['send'] = (name, args) => {
    if (name === 'scenario.set' && !base) setBase?.(state.scenario);
    return props.send(name, args);
  };
  const stream = streamOf(state);
  const domain = state.net && domainShown(state).domain;
  // biome-ignore lint/correctness/useExhaustiveDependencies: the assumptions follow net, scenario and run, not the position
  const assumptions = useMemo(
    () => assumptionsOf(state, domain),
    [state.net, state.scenario, state.run, state.replay, state.changeSets, domain],
  );
  const proposed = state.changeSets.filter((c) => c.status === 'proposed' && isEnrichment(c.content)).at(-1);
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
  if ((!figures || !node || !state.net) && proposed)
    return (
      <Proposal
        id={proposed.id}
        content={proposed.content as Enrichment}
        note={proposed.note}
        names={(element) =>
          domain?.entries[element]?.name ??
          state.net?.transitions.find((tr) => tr.id === element)?.label ??
          element
        }
        unit={(proposed.content as Enrichment).unit?.value ?? state.scenario?.unit}
        lang={lang}
        t={t}
        send={send}
        onConfirmed={() => setOverview?.(true)}
      />
    );
  if (!figures || !node || !state.net)
    return overview ? (
      <aside className="side" aria-label={t.assumptions}>
        <div className="side-head">
          <span className="badge">
            <Icon name="sliders" />
          </span>
          <h2>{t.assumptions}</h2>
          <IconButton icon="close" label={t.assumptionsClose} onClick={() => setOverview?.(false)} />
        </div>
        <Assumptions list={assumptions} state={state} lang={lang} t={t} send={send} withUnitChoice />
        <Part icon="chart" name={t.outcome}>
          <Outcome
            state={state}
            lang={lang}
            t={t}
            send={send}
            base={base}
            setBase={setBase}
            names={(element) =>
              domain?.entries[element]?.name ??
              state.net?.places.find((p) => p.id === element)?.label ??
              element
            }
          />
        </Part>
      </aside>
    ) : null;
  const here = origin === 'net' ? [] : assumptions.filter((assumption) => assumption.at.includes(node.id));

  const json = isJsonNet(state.net);
  const timed = countsTime(state);
  const tm = timeIn(t, lang, state.scenario?.unit);
  const number = (value: number) => new Intl.NumberFormat(lang, { maximumFractionDigits: 2 }).format(value);
  const { firings = [], busy = 0, most = 0 } = figures.transition ?? {};
  const time = (figures.place ?? figures.transition)?.time ?? 0;
  const delays = firings.flatMap((firing) =>
    firing.until === undefined ? [] : [firing.until - firing.from],
  );
  const rows: [IconName, string, string][] = figures.place
    ? [
        ['tokens', t.tokensNow, number(figures.place.now)],
        ['peak', t.tokensMost, number(figures.place.most)],
        ['mean', timed ? t.tokensMeanTime : t.tokensMeanSteps, number(figures.place.mean)],
      ]
    : [
        ['bolt', t.firings, number(firings.length)],
        ...(timed && delays.length > 0
          ? ([
              ['clock', t.busy, tm.duration(busy)],
              ['mean', t.meanBusy, number(time > 0 ? busy / time : 0)],
              ['peak', t.mostAtOnce, number(most)],
              [
                'hourglass',
                t.meanDelay,
                tm.duration(delays.reduce((sum, delay) => sum + delay, 0) / delays.length),
              ],
            ] as [IconName, string, string][])
          : []),
      ];
  return (
    <aside className="side" aria-label={t.side}>
      <div className="side-head">
        <span className="badge">
          <Icon name={place ? 'place' : 'transition'} />
        </span>
        <h2>
          <span className="kind">{place ? t.place : t.transition}</span> {node.label ?? node.id}
        </h2>
        <IconButton icon="close" label={t.closeSide} onClick={() => send('select', { elements: [] })} />
      </div>
      {here.length > 0 && (
        <Part icon="sliders" name={t.assumptions}>
          <Assumptions list={here} state={state} lang={lang} t={t} send={send} />
        </Part>
      )}
      <Part icon="chart" name={t.inRun} open={!(json && origin === 'net')}>
        <dl className="figures">
          {rows.map(([icon, name, value]) => (
            <div key={name}>
              <dt>
                <Icon name={icon} />
                {name}
              </dt>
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
                    {timed ? `${tm.point(firing.from)}–${tm.point(firing.until ?? firing.from)}` : ''}
                    {firing.waiting && <span className="kind"> {t.atWork}</span>}
                  </span>
                  <span className="moved">{inShort(firing.binding)}</span>
                </button>
              </li>
            ))}
          </ol>
        )}
        <p className="hint">
          {timed ? t.upToTime(state.position, tm.point(time)) : t.upToStep(state.position)}
        </p>
      </Part>
      {json && origin !== 'domain' && (
        <Part icon="braces" name={t.data}>
          <Data {...props} id={node.id} />
        </Part>
      )}
    </aside>
  );
}
