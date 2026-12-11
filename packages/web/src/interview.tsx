import {
  type Answer,
  type Assumption,
  assumptionId,
  assumptionsAfter,
  elementsOf,
  emptyInterview,
  enrichmentFromInterview,
  enrichmentIsEmpty,
  INFLUENCE_PARTS,
  interviewConversion,
  keyOf,
  QUESTIONS,
  type Question,
  RATE_PARTS,
  SCENARIOS_MAX,
  scenarioKeys,
  withAnswer,
} from '@petri/commands';
import { isJsonNet, type Net, netHash } from '@petri/model';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { ConsentDialog, type Copilot, Waiting } from './copilot.tsx';
import { domainShown } from './domainview.tsx';
import { Icon } from './icons.tsx';
import { assumptionLabel } from './label.ts';
import { prepareJsonnet, readDraft, writeDraft } from './store.ts';
import type { ViewProps } from './views.ts';

/** The file of the answers, offered for download: a Blob and an anchor, nothing leaves the machine (R-3). */
function download(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
}

/**
 * The interview page: the questions of the guide in three parts, next to the net (docs/INTERVIEW.md). It
 * keeps the answers in the application (`interview.set`) and in a draft on this computer, and turns them
 * into a proposal for the net with `change.propose`, as a loaded enrichment is.
 * `picture` is the net view, read-only; without it (a narrow screen) the page is the questions alone.
 */
export function InterviewPage({
  props,
  picture,
  close,
  enrich,
  example,
  copilot,
  showCard,
}: {
  props: ViewProps;
  picture?: ReactNode;
  close: () => void;
  /** The user's choice of the checkbox beside the button, if they made one; else it follows the route. */
  enrich: { on: boolean | undefined; set: (on: boolean) => void };
  /** The copilot of the page: it proposes data and rules from the answers (MVP step 3). */
  copilot: Copilot;
  /** Leaves the page for the column of the copilot, where the card of an answer that proposed nothing stands. */
  showCard: () => void;
  /** Loads the example of a net before its interview, if another net is open. */
  example?: () => void;
}) {
  const { state, t, send } = props;
  const net = state.net as Net;
  const json = isJsonNet(net);
  const [part, setPart] = useState<1 | 2 | 3>(1);
  const hash = useMemo(() => netHash(net), [net]);
  const stored = state.interview?.net.hash === hash ? state.interview : undefined;
  const interview = stored ?? emptyInterview(net);

  // Typed answers must not be lost: a draft per net is read back when the net has no interview in the
  // application (after a reload, or an undo), and written whenever the interview changes.
  useEffect(() => {
    const draft = stored ? undefined : readDraft(hash);
    if (draft) send('interview.set', { interview: draft });
  }, [stored, hash, send]);
  useEffect(() => {
    if (stored) writeDraft(stored);
  }, [stored]);
  // The element of a question is marked in the net view; none stays marked when the page is left.
  useEffect(() => () => void send('select', { elements: [] }), [send]);

  const get = (key: string): Answer => interview.answers[key] ?? {};
  const patch = (key: string, change: Answer) =>
    send('interview.set', { interview: withAnswer(interview, key, { ...get(key), ...change }) });

  const unit = t.interviewUnits[String(get('1.4').value ?? 'none')] ?? t.interviewUnits.none;
  const elements = useMemo(() => elementsOf(net), [net]);
  const domain = domainShown(state).domain;
  const nameOf = (id: string) =>
    domain?.entries[id]?.name ??
    [...net.places, ...net.transitions].find((node) => node.id === id)?.label ??
    id;

  const enrichment = useMemo(() => {
    try {
      const scenario = state.variant?.base ?? (state.scenario as NonNullable<typeof state.scenario>);
      return enrichmentFromInterview(interview, net, scenario, {
        language: state.language,
        mapping: state.mapping,
      });
    } catch {
      return undefined;
    }
  }, [interview, net, state.scenario, state.variant, state.language, state.mapping]);
  // What the net will have once the proposal is confirmed, each with its value then: what a scenario can change.
  const offered = useMemo(() => {
    try {
      return enrichment && interview.answers['3.4']?.value === true
        ? assumptionsAfter(state, enrichment)
        : [];
    } catch {
      return [];
    }
  }, [enrichment, state, interview.answers]);
  const nothing = enrichmentIsEmpty(enrichment);
  // The checkbox follows the route until the user chooses; without a route that works it is off and cannot be on.
  const enriching = copilot.ready && (enrich.on ?? true);

  function convert() {
    send('select', { elements: [] });
    const content = interviewConversion(state);
    // The run of a JSON net needs Jsonnet; a failure to load it is said by the proposal that follows.
    prepareJsonnet()
      .catch(() => undefined)
      .then(() => {
        if (send('change.propose', { target: 'net', content, note: 'Interview' })) close();
      });
  }

  function proposeData() {
    send('select', { elements: [] });
    copilot.proposeData().then((result) => {
      if (result === 'proposed') close();
      else if (result === 'nothing') showCard();
    });
  }

  const field = (q: Question, element?: string): ReactNode => {
    const key = keyOf(q.id, element);
    const answer = get(key);
    const ask = t.interviewQuestions[q.id];
    const note = (target = key) => (
      <Note
        ask={ask}
        value={get(target).note ?? ''}
        set={(text) => patch(target, { note: text })}
        t={t}
        className="iv-note"
      />
    );
    const number = (target: string, label: string, min = 0, shown = true) => (
      <label className="iv-num">
        {shown && <span>{label}</span>}
        <input
          type="number"
          aria-label={shown ? undefined : label}
          min={min}
          step={1}
          value={typeof get(target).value === 'number' ? (get(target).value as number) : ''}
          onChange={(event) =>
            patch(target, { value: event.target.value === '' ? undefined : Number(event.target.value) })
          }
        />
      </label>
    );
    const yesno = (
      // biome-ignore lint/a11y/useSemanticElements: a group of two buttons is no fieldset of a form
      <span className="segmented" role="group" aria-label={ask}>
        {([true, false] as const).map((yes) => (
          <button
            key={String(yes)}
            type="button"
            aria-pressed={answer.value === yes}
            onClick={() => patch(key, { value: answer.value === yes ? undefined : yes })}
          >
            {yes ? t.yes : t.no}
          </button>
        ))}
      </span>
    );
    switch (q.kind) {
      case 'text':
        return (
          <label className="iv-q" key={key}>
            <span className="iv-ask">{ask}</span>
            <textarea
              rows={2}
              value={answer.text ?? ''}
              onChange={(event) => patch(key, { text: event.target.value })}
            />
          </label>
        );
      case 'yesno':
        return (
          <div className="iv-q" key={key}>
            <span className="iv-ask">{ask}</span>
            {yesno}
            {note()}
          </div>
        );
      case 'choice':
        return (
          <fieldset className="iv-q" key={key}>
            <legend className="iv-ask">{ask}</legend>
            <select
              aria-label={ask}
              value={String(answer.value ?? '')}
              onChange={(event) => patch(key, { value: event.target.value })}
            >
              <option value="">{t.interviewChoose}</option>
              {q.options?.map((option) => (
                <option key={option} value={option}>
                  {t.interviewUnits[option]}
                </option>
              ))}
            </select>
            {note()}
          </fieldset>
        );
      case 'multi': {
        const chosen = Array.isArray(answer.value) ? answer.value : [];
        return (
          <fieldset className="iv-q" key={key}>
            <legend className="iv-ask">{ask}</legend>
            <div className="iv-row">
              {q.options?.map((option) => (
                <label className="iv-check" key={option}>
                  <input
                    type="checkbox"
                    checked={chosen.includes(option)}
                    onChange={(event) =>
                      patch(key, {
                        value: event.target.checked
                          ? [...chosen, option]
                          : chosen.filter((o) => o !== option),
                      })
                    }
                  />
                  {t.interviewGoals[option]}
                </label>
              ))}
            </div>
            <label className="iv-num">
              <span>{t.interviewOther}</span>
              <input
                type="text"
                value={answer.text ?? ''}
                onChange={(event) => patch(key, { text: event.target.value })}
              />
            </label>
            {note()}
          </fieldset>
        );
      }
      case 'number':
        return (
          <fieldset className="iv-q" key={key}>
            <legend className="iv-ask">{ask}</legend>
            {number(key, ask, 0, false)}
            {note()}
          </fieldset>
        );
      case 'resource': {
        const known = element === undefined ? undefined : elements.known[element]?.resource;
        return (
          <fieldset className="iv-q" key={key}>
            <legend className="iv-ask">{ask}</legend>
            {known ? (
              <p className="iv-known">
                {t.interviewInNet(`${domain?.entries[known.place]?.name ?? known.name}, ${known.count}`)}
              </p>
            ) : (
              <>
                <div className="iv-row">
                  <label className="iv-num">
                    <span>{t.interviewName}</span>
                    <input
                      type="text"
                      value={answer.text ?? ''}
                      onChange={(event) => patch(key, { text: event.target.value })}
                    />
                  </label>
                  <label className="iv-num">
                    <span>{t.interviewCount}</span>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={answer.count ?? ''}
                      onChange={(event) =>
                        patch(key, {
                          count: event.target.value === '' ? undefined : Number(event.target.value),
                        })
                      }
                    />
                  </label>
                </div>
                {note()}
              </>
            )}
          </fieldset>
        );
      }
      case 'duration': {
        const known = element === undefined ? undefined : elements.known[element]?.delay;
        return (
          <fieldset className="iv-q" key={key}>
            <legend className="iv-ask">{ask}</legend>
            {known !== undefined ? (
              <p className="iv-known">{t.interviewInNet(known === 'data' ? t.fromData : String(known))}</p>
            ) : (
              <>
                <div className="iv-row">
                  {number(key, t.interviewDuration(unit))}
                  <label className="iv-check">
                    <input
                      type="checkbox"
                      checked={answer.estimated === true}
                      onChange={(event) => patch(key, { estimated: event.target.checked })}
                    />
                    {t.estimated}
                  </label>
                </div>
                {note()}
              </>
            )}
          </fieldset>
        );
      }
      case 'influence': {
        const said = state.scenario?.providers?.[0] as
          | { place: string; from?: number; until?: number }
          | undefined;
        if (said)
          return (
            <fieldset className="iv-q" key={key}>
              <legend className="iv-ask">{ask}</legend>
              <p className="iv-known">
                {t.interviewInScenario(`${nameOf(said.place)}, ${said.from}–${said.until}`)}
              </p>
            </fieldset>
          );
        const [name, from, until, period, steps, rests] = INFLUENCE_PARTS.map((part) => keyOf(q.id, part));
        const chosen = Array.isArray(get(steps).value) ? (get(steps).value as string[]) : [];
        return (
          <fieldset className="iv-q" key={key}>
            <legend className="iv-ask">{ask}</legend>
            <div className="iv-row">
              <label className="iv-num">
                <span>{t.interviewName}</span>
                <input
                  type="text"
                  value={get(name).text ?? ''}
                  onChange={(event) => patch(name, { text: event.target.value })}
                />
              </label>
              {number(from, t.interviewFrom(unit))}
              {number(until, t.interviewUntil(unit))}
              {number(period, t.interviewPeriod(unit), 1)}
            </div>
            {/* biome-ignore lint/a11y/useSemanticElements: a row of checkboxes is no fieldset of its own */}
            <div className="iv-row" role="group" aria-label={t.interviewInfluenceSteps}>
              <span>{t.interviewInfluenceSteps}</span>
              {elements.transitions.map((id) => (
                <label className="iv-check" key={id}>
                  <input
                    type="checkbox"
                    checked={chosen.includes(id)}
                    onChange={(event) =>
                      patch(steps, {
                        value: event.target.checked ? [...chosen, id] : chosen.filter((o) => o !== id),
                      })
                    }
                  />
                  {nameOf(id)}
                </label>
              ))}
            </div>
            <label className="iv-check">
              <input
                type="checkbox"
                checked={get(rests).value === true}
                onChange={(event) => patch(rests, { value: event.target.checked })}
              />
              {t.interviewInfluenceRests}
            </label>
            {note(name)}
          </fieldset>
        );
      }
      case 'scenarios':
        return <Scenarios key={key} ask={ask} get={get} patch={patch} offered={offered} t={t} />;
      case 'rate':
        return (
          <fieldset className="iv-q" key={key}>
            <legend className="iv-ask">{ask}</legend>
            <div className="iv-row">
              {number(keyOf(q.id, RATE_PARTS[0]), t.assumptionKinds.arrivals)}
              {number(keyOf(q.id, RATE_PARTS[1]), `${t.assumptionKinds.period} (${unit})`, 1)}
              {number(keyOf(q.id, RATE_PARTS[2]), t.assumptionKinds.periods, 1)}
              <label className="iv-check">
                <input
                  type="checkbox"
                  checked={get(keyOf(q.id, RATE_PARTS[3])).value === true}
                  onChange={(event) => patch(keyOf(q.id, RATE_PARTS[3]), { value: event.target.checked })}
                />
                {t.assumptionKinds.random}
              </label>
            </div>
            {note(keyOf(q.id, RATE_PARTS[0]))}
          </fieldset>
        );
    }
  };

  /** The questions of a part without an element; a follow-up shows after its gate, on a yes. */
  const general = (id: string) => {
    const q = QUESTIONS.find((candidate) => candidate.id === id) as Question;
    return [
      field(q),
      ...QUESTIONS.filter((next) => next.gate === id && !next.per && get(id).value === true).map((next) =>
        field(next),
      ),
    ];
  };
  const withGates = (ids: string[]) => ids.flatMap(general);

  /** Part 2: the questions of each element in a group of its own; the element is marked in the net view. */
  const group = (id: string, questions: Question[]) => (
    <fieldset className="iv-group" key={id} onFocus={() => send('select', { elements: [id] })}>
      <legend>
        <span className="kind">{net.places.some((p) => p.id === id) ? t.place : t.step}</span> {nameOf(id)}
      </legend>
      {questions.map((q) => field(q, id))}
    </fieldset>
  );
  const process = () => {
    const per = (kind: NonNullable<Question['per']>) =>
      QUESTIONS.filter((q) => q.per === kind && q.part === 2);
    const x = (id: string) => domain?.layout.elements[id]?.x ?? Number.MAX_SAFE_INTEGER;
    const ids = [...new Set([...elements.casePlaces, ...elements.branches, ...elements.transitions])];
    return [
      ...withGates(['2.1']),
      ...ids
        .map((id, index) => ({ id, index }))
        .sort((a, b) => x(a.id) - x(b.id) || a.index - b.index)
        .map(({ id }) =>
          group(id, [
            ...(elements.casePlaces.includes(id) ? per('casePlace') : []),
            ...(elements.branches.includes(id) ? per('branch') : []),
            ...(elements.transitions.includes(id) ? per('transition') : []),
          ]),
        ),
      ...withGates(['2.6']),
    ];
  };

  /** Part 3: after 3.3 the power of each step, in a group like those of part 2; or what the scenario says. */
  const powers = () => {
    const metric = state.scenario?.metrics?.[0];
    if (get('3.3').value !== true) return [];
    if (metric)
      return [
        <p className="iv-known" key="3.3-known">
          {t.interviewInScenario(
            Object.entries(metric.power)
              .map(([id, watts]) => `${nameOf(id)} ${watts} ${t.interviewWatts}`)
              .join(', '),
          )}
        </p>,
      ];
    const q = QUESTIONS.find((candidate) => candidate.id === '3.3a') as Question;
    return elements.transitions.map((id) => group(id, [q]));
  };

  const content = {
    1: () => withGates(['1.1', '1.2', '1.3', '1.4', '1.5']),
    2: process,
    3: () => [...withGates(['3.1', '3.2', '3.3']), ...powers(), ...withGates(['3.4', '3.5'])],
  }[part]();

  return (
    <div className="interview">
      <nav className="iv-side">
        <button type="button" className="button" onClick={close}>
          <Icon name="back" />
          {t.interviewBack}
        </button>
        <div className="iv-steps" role="tablist" aria-label={t.interviewStepsLabel}>
          {t.interviewParts.map((name, index) => (
            <button
              key={name}
              type="button"
              className="tab"
              role="tab"
              aria-selected={part === index + 1}
              onClick={() => {
                send('select', { elements: [] });
                setPart((index + 1) as 1 | 2 | 3);
              }}
            >
              <span className="iv-number">{index + 1}</span> {name}
            </button>
          ))}
        </div>
        {example && (
          <button type="button" className="button outlined" title={t.interviewExampleHint} onClick={example}>
            {t.interviewExample}
          </button>
        )}
      </nav>
      <main className="iv-form" aria-label={t.interviewParts[part - 1]}>
        <h2>{t.interviewParts[part - 1]}</h2>
        <p className="iv-hint">{t.interviewHint}</p>
        {content}
      </main>
      <div className="iv-actions">
        {copilot.busy && (
          <>
            <Waiting t={t} />
            <button type="button" className="button" onClick={copilot.cancel}>
              {t.cancel}
            </button>
          </>
        )}
        <button
          type="button"
          className="button outlined iv-save"
          title={t.interviewSaveHint}
          onClick={() => download(`${net.id}.interview.json`, `${JSON.stringify(interview, null, 2)}\n`)}
        >
          <Icon name="load" />
          {t.interviewSave}
        </button>
        {json ? (
          <>
            {!copilot.ready && <span className="iv-quiet">{t.interviewDataNoRoute}</span>}
            <button
              type="button"
              className="button outlined"
              disabled={nothing}
              title={nothing ? t.interviewNothing : t.interviewProposeHint}
              onClick={() => {
                send('select', { elements: [] });
                if (
                  enrichment &&
                  send('change.propose', { target: 'net', content: enrichment, note: 'Interview' })
                )
                  close();
              }}
            >
              <Icon name="check" />
              {t.interviewPropose}
            </button>
            <button
              type="button"
              className="button primary"
              disabled={!copilot.ready || copilot.busy}
              title={copilot.ready ? t.interviewDataHint : t.interviewDataNoRoute}
              onClick={proposeData}
            >
              <Icon name="copilot" />
              {t.interviewData}
            </button>
          </>
        ) : (
          <>
            <label className="iv-check iv-enrich" title={copilot.ready ? t.interviewDataHint : undefined}>
              <input
                type="checkbox"
                checked={enriching}
                disabled={!copilot.ready}
                onChange={(event) => enrich.set(event.target.checked)}
              />
              {t.interviewEnrich}
              {copilot.ready && copilot.model && <span className="iv-quiet">{copilot.model}</span>}
            </label>
            {!copilot.ready && <span className="iv-quiet">{t.interviewEnrichNoRoute}</span>}
            <button
              type="button"
              id="iv-convert"
              className="button primary"
              disabled={copilot.busy}
              title={enriching ? t.interviewDataHint : t.interviewConvertHint}
              onClick={enriching ? proposeData : convert}
            >
              <Icon name="braces" />
              {t.interviewConvert}
            </button>
          </>
        )}
      </div>
      {picture && <aside className="iv-net">{picture}</aside>}
      {copilot.consent && <ConsentDialog consent={copilot.consent} t={t} />}
    </div>
  );
}

/**
 * The words of the person behind an answer. Folded to a quiet button until there is text or the person asks for
 * the field; asking puts the focus in it, and it stays while it is used.
 */
function Note({
  ask,
  value,
  set,
  t,
  className,
  labelled,
}: {
  ask: string;
  value: string;
  set: (text: string) => void;
  t: ViewProps['t'];
  className: string;
  /** The field has its own visible label, as in a scenario. */
  labelled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [asked, setAsked] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (asked) field.current?.focus();
  }, [asked]);
  if (!open && value === '' && !asked)
    return (
      <button
        type="button"
        className="iv-more"
        aria-label={`${ask}: ${t.interviewNoteAdd}`}
        onClick={() => setAsked(true)}
      >
        {t.interviewNoteAdd}
      </button>
    );
  const common = {
    ref: field,
    type: 'text',
    value,
    onFocus: () => setOpen(true),
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => set(event.target.value),
  };
  return labelled ? (
    <label className={className}>
      <span>{t.interviewNote}</span>
      <input {...common} />
    </label>
  ) : (
    <input
      {...common}
      className={className}
      aria-label={`${ask}: ${t.interviewNote}`}
      placeholder={t.interviewNote}
    />
  );
}

/**
 * Question 3.4a: the scenarios to test, each with a name, the words of the person and changes of
 * assumptions. An assumption is chosen among those the net will have after "Vorschlag erzeugen", with its
 * value now beside it; a change to one that is no longer there is shown as such and stays out of the proposal.
 */
function Scenarios({
  ask,
  get,
  patch,
  offered,
  t,
}: {
  ask: string;
  get: (key: string) => Answer;
  patch: (key: string, change: Answer) => void;
  offered: Assumption[];
  t: ViewProps['t'];
}) {
  const named = scenarioKeys.filter((key) => get(key).text !== undefined || get(key).changes !== undefined);
  // A scenario that has been added and is still empty has a key but no answer yet: it is kept in the page.
  const [added, setAdded] = useState<string[]>([]);
  const shown = scenarioKeys.filter((key) => named.includes(key) || added.includes(key));
  const free = scenarioKeys.find((key) => !shown.includes(key));
  const value = (a: Assumption) => (a.value === undefined ? t.fromData : String(a.value));
  return (
    <fieldset className="iv-q" key="3.4a">
      <legend className="iv-ask">{ask}</legend>
      {offered.length === 0 && <p className="iv-known">{t.interviewNoAssumptions}</p>}
      {shown.map((key, index) => {
        const answer = get(key);
        const changes = answer.changes ?? [];
        const setChanges = (next: typeof changes) => patch(key, { changes: next });
        return (
          <fieldset className="iv-group" key={key}>
            <legend>
              <span className="kind">{t.interviewScenario(index + 1)}</span> {answer.text ?? ''}
            </legend>
            <div className="iv-row">
              <label className="iv-num">
                <span>{t.interviewScenarioName}</span>
                <input
                  type="text"
                  value={answer.text ?? ''}
                  onChange={(event) => patch(key, { text: event.target.value })}
                />
              </label>
              <Note
                ask={answer.text || t.interviewScenario(index + 1)}
                value={answer.note ?? ''}
                set={(text) => patch(key, { note: text })}
                t={t}
                className="iv-num iv-words"
                labelled
              />
            </div>
            {changes.map((change, at) => {
              const known = offered.find((a) => assumptionId(a) === change.assumption);
              const label = `${t.interviewAssumption} ${at + 1}`;
              return (
                // biome-ignore lint/suspicious/noArrayIndexKey: the position of a change in the list of its scenario is its identity
                <div className="iv-row" key={at}>
                  <label className="iv-num">
                    <span>{label}</span>
                    <select
                      value={known ? change.assumption : ''}
                      onChange={(event) => {
                        const to = offered.find((a) => assumptionId(a) === event.target.value);
                        setChanges(
                          changes.map((c, i) =>
                            i === at ? { assumption: event.target.value, value: to?.value ?? c.value } : c,
                          ),
                        );
                      }}
                    >
                      <option value="">{t.interviewChoose}</option>
                      {offered.map((a) => (
                        <option key={assumptionId(a)} value={assumptionId(a)}>
                          {assumptionLabel(t, a)}
                        </option>
                      ))}
                    </select>
                  </label>
                  {known ? (
                    <>
                      <span className="iv-now">{t.interviewNow(value(known))}</span>
                      <NewValue
                        label={`${t.interviewNewValue} ${at + 1}`}
                        value={change.value}
                        set={(next) =>
                          setChanges(changes.map((c, i) => (i === at ? { ...c, value: next } : c)))
                        }
                      />
                    </>
                  ) : (
                    <p className="iv-stale" role="status">
                      {t.interviewStale(change.assumption)}
                    </p>
                  )}
                  <button
                    type="button"
                    className="button"
                    onClick={() => setChanges(changes.filter((_, i) => i !== at))}
                  >
                    {t.interviewChangeRemove}
                  </button>
                </div>
              );
            })}
            <div className="iv-row">
              <button
                type="button"
                className="button outlined"
                disabled={offered.length === 0}
                onClick={() => {
                  const first =
                    offered.find((a) => !changes.some((c) => c.assumption === assumptionId(a))) ?? offered[0];
                  setChanges([...changes, { assumption: assumptionId(first), value: first.value ?? 0 }]);
                }}
              >
                {t.interviewChangeAdd}
              </button>
              <button
                type="button"
                className="button"
                aria-label={t.interviewScenarioRemove(answer.text ?? String(index + 1))}
                onClick={() => {
                  patch(key, { text: undefined, note: undefined, changes: undefined });
                  setAdded(added.filter((k) => k !== key));
                }}
              >
                {t.interviewScenarioRemoveShort}
              </button>
            </div>
          </fieldset>
        );
      })}
      <div className="iv-row">
        {free ? (
          <button type="button" className="button outlined" onClick={() => setAdded([...added, free])}>
            {t.interviewScenarioAdd}
          </button>
        ) : (
          <p className="iv-known">{t.interviewScenariosMax(SCENARIOS_MAX)}</p>
        )}
      </div>
    </fieldset>
  );
}

/** The new value of an assumption: a number that is typed; a half number changes nothing yet. */
function NewValue({ label, value, set }: { label: string; value: number; set: (value: number) => void }) {
  const [draft, setDraft] = useState<string>();
  return (
    <label className="iv-num">
      <span>{label}</span>
      <input
        type="number"
        step="any"
        value={draft ?? value}
        onChange={(event) => {
          setDraft(event.target.value);
          if (event.target.value !== '' && Number.isFinite(Number(event.target.value)))
            set(Number(event.target.value));
        }}
        onBlur={() => setDraft(undefined)}
      />
    </label>
  );
}
