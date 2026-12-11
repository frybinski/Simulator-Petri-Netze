import {
  type Assumption,
  assumptionId,
  assumptionsAfter,
  assumptionsOf,
  bindingsOf,
  type CaseData,
  type Conversion,
  countsTime,
  type Enrichment,
  isCaseData,
  isConversion,
  isEnrichment,
  markingOf,
  proposalReport,
  streamOf,
  withAssumption,
  withUnit,
} from '@petri/commands';
import { placeFigures, transitionFigures } from '@petri/domainview';
import { formats } from '@petri/formats';
import { isJsonNet, type Net } from '@petri/model';
import type { Scenario } from '@petri/scenario';
import { type ReactNode, useId, useMemo, useState } from 'react';
import { domainShown } from './domainview.tsx';
import { Icon, IconButton, type IconName } from './icons.tsx';
import { assumptionLabel } from './label.ts';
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
  readOnly = false,
}: Pick<ViewProps, 'state' | 'lang' | 't' | 'send'> & { assumption: Assumption; readOnly?: boolean }) {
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
      {changed && !readOnly && (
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
          disabled={readOnly}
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
          disabled={readOnly}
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
  state,
  lang,
  t,
  send,
  onConfirmed,
}: Pick<ViewProps, 'state' | 'lang' | 't' | 'send'> & {
  /** The unit of time the proposal reads its times in: its own, else the scenario's. */
  unit?: Scenario['unit'];
  id: string;
  content: Enrichment | Conversion | CaseData;
  note: string;
  names: (element: string) => string;
  onConfirmed?: () => void;
}) {
  // A conversion says first what happens to the net, then what its enrichment says, if it has one, then its data.
  const conversion = isConversion(content);
  const data: CaseData | undefined = isCaseData(content) ? content : conversion ? content.data : undefined;
  const enrichment: Enrichment | undefined = conversion
    ? content.enrichment
    : isCaseData(content)
      ? undefined
      : content;
  // The trial run of the net the data would give, with the seed of the scenario (FC-43). Nothing is rejected by it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the report follows the net, the scenario and the change
  const report = useMemo(() => {
    if (!data) return undefined;
    try {
      return proposalReport(state, id);
    } catch {
      return undefined;
    }
  }, [state.net, state.scenario, state.variant, id, data]);
  const {
    cases,
    arrivals = [],
    resources = [],
    durations = [],
    providers = [],
    metrics = [],
  } = enrichment ?? {};
  const tm = timeIn(t, lang, unit);
  // The scenarios say their changes by the assumptions the net has once this is confirmed, with the value it gives them.
  const after = useMemo(() => {
    if (!enrichment?.variants?.length) return [];
    try {
      return assumptionsAfter(state, content);
    } catch {
      return [];
    }
  }, [state, content, enrichment]);
  const rows: [
    kind: string,
    name: string,
    value: number | string,
    from: { source?: string; estimated?: boolean },
  ][] = [
    ...(enrichment?.unit
      ? [[t.timeUnit, '', t.interviewUnits[enrichment.unit.value], enrichment.unit] as (typeof rows)[number]]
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
      ) + (p.rests ? `; ${t.influenceRests}` : ''),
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
          <span className="kind">{t.proposal}</span>{' '}
          {data && !conversion ? t.dataTitle : conversion ? t.conversionTitle : t.proposalTitle}
        </h2>
      </div>
      <div className="settings">
        {conversion && <p className="hint">{t.conversionWhat}</p>}
        {data && <p className="hint">{t.dataWhat}</p>}
        {data ? <p className="hint">{note}</p> : <p className="hint">{t.proposalHint(note)}</p>}
        {data && <CaseDataPreview data={data} report={report} id={id} names={names} t={t} />}
        {rows.map(([kind, name, value, from], index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the rows of a proposal are a fixed list
          <Given key={index} kind={kind} name={name}>
            <span className="value">{value}</span>
            {(from.source || from.estimated) && (
              <Origin id={`${id}-${index}`} source={from.source} estimated={from.estimated} t={t} />
            )}
          </Given>
        ))}
        {enrichment?.variants?.map((variant) => (
          <section
            className="variant-card"
            key={variant.name}
            aria-label={`${t.proposalScenario} ${variant.name}`}
          >
            <h3 className="title">
              <span className="kind">{t.proposalScenario}</span> {variant.name}
            </h3>
            <ul className="variant-changes">
              {variant.changes.map((change) => {
                const known = after.find((a) => assumptionId(a) === change.assumption);
                return (
                  <li key={change.assumption}>
                    {known
                      ? t.proposalChange(
                          assumptionLabel(t, known),
                          known.value === undefined ? t.fromData : String(known.value),
                          String(change.value),
                        )
                      : t.proposalChange(change.assumption, '?', String(change.value))}
                  </li>
                );
              })}
            </ul>
            <Origin id={`${id}-v-${variant.name}`} source={variant.source} t={t} />
          </section>
        ))}
        {state.variant && <p className="hint">{t.variantBlocks(state.variant.name)}</p>}
        <div className="actions">
          <button
            type="button"
            className="button outlined"
            disabled={state.variant !== undefined}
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

/**
 * What case data says (FC-45): per field its name, type, values and quote; per branch the rules of the steps after
 * it, each with its quote, or the sentence that the firing policy keeps deciding where there is none; the updates
 * and durations; then the trial run (FC-43) and the scenarios that lose a change.
 */
function CaseDataPreview({
  data,
  report,
  id,
  names,
  t,
}: Pick<ViewProps, 't'> & {
  data: CaseData;
  report: ReturnType<typeof proposalReport>;
  id: string;
  names: (element: string) => string;
}) {
  const guards = new Map(data.guards.map((g) => [g.transition, g]));
  const inBranch = new Set((report?.branches ?? []).flatMap((b) => b.steps));
  const line = (key: string, text: string, from: { source?: string; estimated?: boolean }) => (
    <li key={key}>
      <span>{text}</span>
      {(from.source || from.estimated) && (
        <Origin id={`${id}-${key}`} source={from.source} estimated={from.estimated} t={t} />
      )}
    </li>
  );
  return (
    <>
      {/* First what decides: does the net with this data run to its end? */}
      {report && (
        <section className="variant-card" aria-label={t.dataTrial}>
          <h3 className="title">{t.dataTrial}</h3>
          <p>
            {report.reason
              ? t.dataTrialLine(
                  t.reasonShort[report.reason],
                  String(report.left ?? '?'),
                  String(report.entered ?? '?'),
                )
              : t.dataTrialNoEnd}
          </p>
          <p>{t.dataTrialFailed(report.failed)}</p>
          <p className="hint">{t.dataTrialSeed}</p>
          {report.lost.length > 0 && (
            <>
              <h4>{t.dataLost}</h4>
              <ul className="variant-changes">
                {report.lost.map((l) => (
                  <li key={`${l.variant}/${l.assumption}`}>{t.dataLostLine(l.variant, l.assumption)}</li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
      <section className="variant-card" aria-label={t.dataFields}>
        <h3 className="title">{t.dataFields}</h3>
        <ul className="variant-changes">
          {data.fields.map((f) =>
            line(`f-${f.name}`, t.dataFieldLine(f.name, f.type, f.values.map(String).join(', ')), f),
          )}
        </ul>
        <p className="hint">{t.dataValuesInTurn}</p>
      </section>
      <section className="variant-card" aria-label={t.dataRules}>
        <h3 className="title">{t.dataRules}</h3>
        {(report?.branches ?? []).map((branch) => {
          const ruled = branch.steps.filter((step) => guards.has(step));
          return (
            <div key={branch.place}>
              <h4>{t.dataBranch(branch.name)}</h4>
              {ruled.length === 0 ? (
                <p className="hint">{t.dataNoGuards}</p>
              ) : (
                <ul className="variant-changes">
                  {branch.steps.map((step) => {
                    const guard = guards.get(step);
                    return guard
                      ? line(`g-${step}`, t.dataStepLine(names(step), guard.expression), guard)
                      : line(`g-${step}`, t.dataStepLine(names(step), t.dataNoGuard), {});
                  })}
                </ul>
              )}
            </div>
          );
        })}
        {data.guards.some((g) => !inBranch.has(g.transition)) && (
          <ul className="variant-changes">
            {data.guards
              .filter((g) => !inBranch.has(g.transition))
              .map((g) => line(`g-${g.transition}`, t.dataStepLine(names(g.transition), g.expression), g))}
          </ul>
        )}
      </section>
      {data.updates.length > 0 && (
        <section className="variant-card" aria-label={t.dataUpdates}>
          <h3 className="title">{t.dataUpdates}</h3>
          <ul className="variant-changes">
            {data.updates.map((u) =>
              line(
                `u-${u.transition}-${u.field}`,
                t.dataUpdateLine(names(u.transition), u.field, u.expression),
                u,
              ),
            )}
          </ul>
        </section>
      )}
      {data.delays.length > 0 && (
        <section className="variant-card" aria-label={t.dataDelays}>
          <h3 className="title">{t.dataDelays}</h3>
          <ul className="variant-changes">
            {data.delays.map((d) =>
              line(`d-${d.transition}`, t.dataStepLine(names(d.transition), d.expression), d),
            )}
          </ul>
        </section>
      )}
    </>
  );
}

/** The unit of time of the scenario: none, minutes, hours or days. Display only (H164). */
function UnitChoice({
  state,
  t,
  send,
  readOnly = false,
}: Pick<ViewProps, 'state' | 't' | 'send'> & { readOnly?: boolean }) {
  const id = useId();
  return (
    <div className="field setting">
      <label className="what" htmlFor={id}>
        <span className="kind">{t.timeUnit}</span>
      </label>
      <select
        id={id}
        value={state.scenario?.unit ?? ''}
        disabled={readOnly}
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

/**
 * The assumptions that can be set here, each with its number. While a variant is shown they are its values:
 * a line says which scenario it is, with the way back to the base, and the fields are read only, with the
 * reason in words.
 */
const Assumptions = ({
  list,
  withUnitChoice = false,
  ...props
}: Pick<ViewProps, 'state' | 'lang' | 't' | 'send'> & { list: Assumption[]; withUnitChoice?: boolean }) => {
  const { t, send } = props;
  const variant = props.state.variant?.name;
  const readOnly = variant !== undefined;
  return (
    <div className="settings">
      {variant !== undefined && (
        <>
          <div className="variant-line">
            <strong>{t.variantLine(variant)}</strong>
            <button type="button" className="button outlined" onClick={() => send('scenario.variant', {})}>
              {t.toBase}
            </button>
          </div>
          <p className="hint">{t.variantReadOnly(variant)}</p>
        </>
      )}
      {withUnitChoice && <UnitChoice {...props} readOnly={readOnly} />}
      {list.map((assumption) => (
        <Setting
          key={assumption.kind + assumption.element}
          assumption={assumption}
          readOnly={readOnly}
          {...props}
        />
      ))}
      {variant === undefined && (
        <p className="hint">{list.length > 0 ? t.assumptionsHint : t.noAssumptions}</p>
      )}
    </div>
  );
};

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
  },
) {
  const { state, lang, t, origin, overview, setOverview, send } = props;
  const stream = streamOf(state);
  const domain = state.net && domainShown(state).domain;
  // biome-ignore lint/correctness/useExhaustiveDependencies: the assumptions follow net, scenario and run, not the position
  const assumptions = useMemo(
    () => assumptionsOf(state, domain),
    [state.net, state.scenario, state.run, state.replay, state.changeSets, domain],
  );
  const proposed = state.changeSets
    .filter(
      (c) =>
        c.status === 'proposed' &&
        (isEnrichment(c.content) || isConversion(c.content) || isCaseData(c.content)),
    )
    .at(-1);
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
        content={proposed.content as Enrichment | Conversion | CaseData}
        note={proposed.note}
        names={(element) =>
          domain?.entries[element]?.name ??
          state.net?.transitions.find((tr) => tr.id === element)?.label ??
          element
        }
        unit={
          (isConversion(proposed.content)
            ? proposed.content.enrichment
            : isCaseData(proposed.content)
              ? undefined
              : (proposed.content as Enrichment)
          )?.unit?.value ?? state.scenario?.unit
        }
        state={state}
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
