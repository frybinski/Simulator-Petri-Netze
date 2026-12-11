import { checks } from '@petri/checks';
import { isCaseData, isConversion, isEnrichment, streamOf } from '@petri/commands';
import { type Bundle, policies } from '@petri/engine';
import { kernels, tokenCount } from '@petri/kernel-api';
import type { Finding, Net } from '@petri/model';
import type { Scenario } from '@petri/scenario';
import type { Fragment } from '@petri/structure';
import { type FormEvent, type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { type CheckResults, useChecks } from './checks.ts';
import { domainShown } from './domainview.tsx';
import { Icon, IconButton } from './icons.tsx';
import type { Texts } from './texts.ts';
import type { ViewProps } from './views.ts';

/** What a tab gets: what a view gets, and a way to say why an input was not taken. */
type TabProps = ViewProps & { fail(detail: string): void };

const TABS = ['events', 'checks', 'structure', 'scenario', 'changes'] as const;
type Tab = (typeof TABS)[number];

/**
 * The area below the run bar (UI-01, UI-06): five tabs, collapsed at first.
 */
export function Drawer(props: TabProps) {
  const { state, preview, t } = props;
  const [open, setOpen] = useState<Tab>();
  const [last, setLast] = useState<Tab>('events');
  const found = useChecks(state.net);
  const afterChange = useChecks(preview?.net);
  const serious = Object.values(found.results)
    .flatMap((result) => (Array.isArray(result) ? result : []))
    .filter((finding) => finding.severity !== 'note').length;
  const counts: Partial<Record<Tab, number>> = {
    events: state.position,
    checks: serious,
    changes: state.changeSets.filter((c) => c.status === 'proposed').length,
  };
  const select = (tab: Tab | undefined) => {
    setOpen(tab);
    if (tab) setLast(tab);
  };
  // The arrow keys move between the tabs, as in every tab list.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    const at = TABS.indexOf((event.target as HTMLElement).dataset.tab as Tab);
    if (!step || at < 0) return;
    const next = TABS[(at + step + TABS.length) % TABS.length];
    select(next);
    event.currentTarget.querySelector<HTMLElement>(`[data-tab="${next}"]`)?.focus();
  };
  const panel: Record<Tab, () => ReactNode> = {
    events: () => <Events {...props} />,
    checks: () => <Checks {...props} found={found} />,
    structure: () => <Structure {...props} />,
    scenario: () => <ScenarioForm key={JSON.stringify(state.scenario)} {...props} />,
    changes: () => <Changes {...props} afterChange={afterChange} />,
  };
  return (
    <div className="drawer">
      <div className="tabs" role="tablist" aria-label={t.tabs} onKeyDown={onKeyDown}>
        {TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            className="tab"
            role="tab"
            id={`tab-${tab}`}
            data-tab={tab}
            aria-selected={open === tab}
            aria-controls="panel"
            tabIndex={tab === (open ?? last) ? 0 : -1}
            onClick={() => select(tab)}
          >
            {t[tab]}
            {counts[tab] ? <span className="count">{counts[tab]}</span> : null}
          </button>
        ))}
        <span className="spacer" />
        <IconButton
          icon={open ? 'down' : 'up'}
          label={open ? t.collapse : t.expand}
          aria-expanded={open !== undefined}
          aria-controls="panel"
          onClick={() => select(open ? undefined : last)}
        />
      </div>
      {open && TABS.includes(open) && (
        <div className="panel" role="tabpanel" id="panel" aria-labelledby={`tab-${open}`}>
          {panel[open]()}
        </div>
      )}
    </div>
  );
}

/**
 * What a bundle moved, in the short form of the list: `p_a −1 → p_b +1`. In a JSON net a place whose
 * tokens were changed without one leaving or coming reads `p_a ~`.
 */
function moved(bundle: Bundle): string {
  const part = (marking: Record<string, unknown>, sign: string) =>
    Object.entries(marking)
      .map(([place, tokens]) => {
        const count = tokenCount(tokens);
        return count > 0 || typeof tokens === 'number' ? `${place} ${sign}${count}` : `${place} ~`;
      })
      .join(', ');
  return bundle.events
    .map((event) =>
      event.type === 'start'
        ? `${part(event.consumed, '−')} →`
        : event.type === 'departure'
          ? part(event.consumed, '−')
          : part(event.produced, '+'),
    )
    .join(' ');
}

const json = (value: unknown) => JSON.stringify(value);

/**
 * The binding and the values of the firings of a bundle of a JSON net, one line each (order B, FB-72):
 * `name = value`, `− place path value`, `+ place path [key] value`. Undefined for a simple net.
 */
function values(bundle: Bundle): string | undefined {
  const lines = bundle.events.flatMap((event) => {
    const binding = event.type === 'start' ? Object.entries(event.binding ?? {}) : [];
    const moved = Object.entries(
      event.type === 'start' || event.type === 'departure' ? event.consumed : event.produced,
    );
    return [
      ...binding.map(([name, value]) => `${name} = ${json(value)}`),
      ...moved.flatMap(([place, tokens]) => {
        const { remove = [], insert = [] } = (typeof tokens === 'object' ? tokens : {}) as {
          remove?: { path: string; value: unknown }[];
          insert?: { path: string; key: string | number; value: unknown }[];
        };
        return [
          ...remove.map(({ path, value }) => `− ${place} ${path || '/'} ${json(value)}`),
          ...insert.map(({ path, key, value }) => `+ ${place} ${path || '/'} [${key}] ${json(value)}`),
        ];
      }),
    ];
  });
  return lines.length > 0 ? lines.join('\n') : undefined;
}

/** The transitions that fire in a bundle, by their labels. */
export const firedOf = (bundle: Bundle, labels: Map<string, string>): string[] =>
  bundle.events.flatMap((e) => (e.type === 'start' ? [labels.get(e.transition) ?? e.transition] : []));

/** What a bundle is where no firing starts in it: firings that end, a departure, or an arrival. */
export function kindOf(bundle: Bundle, labels: Map<string, string>, t: Texts): string {
  const ended = bundle.events.flatMap((e) =>
    e.type === 'end' ? [labels.get(e.transition) ?? e.transition] : [],
  );
  if (ended.length > 0) return t.lastEnded(ended.join(', '));
  return bundle.events[0]?.type === 'departure' ? t.departure : t.arrival;
}

/** The bundles of the run (UI-06). A click jumps to the state after the bundle. */
function Events({ state, t, send }: TabProps) {
  const bundles = streamOf(state)?.bundles ?? [];
  const labels = new Map(state.net?.transitions.map((tr) => [tr.id, tr.label ?? tr.id]));
  const list = useRef<HTMLOListElement>(null);
  // The list follows the run: the bundle that led to the state shown stays in sight.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the position is what moves the list
  useEffect(() => {
    list.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [state.position]);
  if (bundles.length === 0) return <p className="hint">{t.noEvents}</p>;
  return (
    <ol className="rows" ref={list}>
      {bundles.map((bundle, i) => {
        const fired = firedOf(bundle, labels);
        const detail = values(bundle);
        return (
          <li key={bundle.seq}>
            <button
              type="button"
              className="row"
              aria-current={state.position === i + 1}
              onClick={() => send('run.goto', { position: i + 1 })}
            >
              <span className="seq">{i + 1}</span>
              <span>
                {fired.length > 0 ? (
                  fired.join(', ')
                ) : (
                  <span className="kind">{kindOf(bundle, labels, t)}</span>
                )}
              </span>
              <span className="moved">{moved(bundle)}</span>
            </button>
            {detail && (
              <details className="values">
                <summary>{t.values}</summary>
                <pre>{detail}</pre>
              </details>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** Findings as rows: severity as a symbol and a word, the sentence, and a click that selects the elements. */
function Findings({
  findings,
  net,
  lang,
  t,
  send,
}: Pick<TabProps, 'lang' | 't' | 'send'> & { findings: Finding[]; net?: Net }) {
  const ids = new Set([...(net?.places ?? []), ...(net?.transitions ?? [])].map((node) => node.id));
  return findings.map((finding) => {
    const selectable = finding.elements.length > 0 && finding.elements.every((id) => ids.has(id));
    const content = (
      <>
        <span className={`severity ${finding.severity}`}>
          <Icon name={finding.severity} />
          {t.severity[finding.severity]}
        </span>
        <span>{finding.message[lang]}</span>
      </>
    );
    return (
      <li key={`${finding.rule} ${finding.elements.join(' ')} ${finding.message.en}`}>
        {selectable ? (
          <button
            type="button"
            className="row finding"
            onClick={() => send('select', { elements: finding.elements })}
          >
            {content}
          </button>
        ) : (
          <div className="row finding">{content}</div>
        )}
      </li>
    );
  });
}

/** The results of all registered checks, one group per check. */
function CheckList({
  net,
  results,
  running,
  ...rest
}: Pick<TabProps, 'lang' | 't' | 'send'> & { net?: Net; results: CheckResults; running: boolean }) {
  const { lang, t } = rest;
  return checks.all().map((block) => {
    const result = results[block.id];
    return (
      <section key={block.id} className="group-of-rows">
        <h3>
          {block.names[lang]}
          <span className="kind">
            {result === undefined
              ? running
                ? t.checking
                : t.cancelled
              : Array.isArray(result) && result.length === 0
                ? t.noFindings
                : null}
          </span>
        </h3>
        {result !== undefined && !Array.isArray(result) && <p className="hint">{result.error}</p>}
        {Array.isArray(result) && result.length > 0 && (
          <ul className="rows">
            <Findings findings={result} net={net} {...rest} />
          </ul>
        )}
      </section>
    );
  });
}

type Checked = ReturnType<typeof useChecks>;

/** The checks of the loaded net (UI-06). Soundness can take long and can be cancelled (NF-02). */
function Checks({ state, found, ...rest }: TabProps & { found: Checked }) {
  const { t } = rest;
  return (
    <>
      <div className="panel-head">
        {found.running ? (
          <button type="button" className="button outlined" onClick={found.cancel}>
            {t.cancel}
          </button>
        ) : (
          <button type="button" className="button outlined" onClick={found.again}>
            {t.again}
          </button>
        )}
      </div>
      <CheckList net={state.net} results={found.results} running={found.running} {...rest} />
    </>
  );
}

/** The structure report (UI-06): notes, elements with kind and idiom, the tree of fragments. */
function Structure({ state, lang, t, send }: TabProps) {
  // The findings of the structure analysis, of the language and of the mapping (FA-85) stand together here.
  const { domain, findings: found } = state.net ? domainShown(state) : { domain: undefined, findings: [] };
  const report = domain?.report;
  const findings = [...(state.languageFindings ?? []), ...found];
  if (!report)
    return (
      <>
        <p className="hint">{t.noDomainView}</p>
        <ul className="rows">
          <Findings findings={findings} net={state.net} lang={lang} t={t} send={send} />
        </ul>
      </>
    );
  const tree = (fragment: Fragment, depth: number): ReactNode[] => [
    <li key={fragment.id} className="row structure" style={{ paddingInlineStart: `${1 + depth * 1.25}rem` }}>
      <code>{fragment.id}</code>
      <span>{fragment.pattern}</span>
      <span>{fragment.idiom ?? ''}</span>
      <code className="moved">
        {fragment.entry} → {fragment.exit}
      </code>
    </li>,
    ...fragment.content.flatMap((item) => (typeof item === 'string' ? [] : tree(item, depth + 1))),
  ];
  return (
    <>
      {findings.length > 0 && (
        <ul className="rows">
          <Findings findings={findings} net={state.net} lang={lang} t={t} send={send} />
        </ul>
      )}
      <table className="table">
        <thead>
          <tr>
            <th>{t.id}</th>
            <th>{t.label}</th>
            <th>{t.kind}</th>
            <th>{t.idiom}</th>
          </tr>
        </thead>
        <tbody>
          {report.elements.map((element) => (
            <tr key={element.id} aria-selected={state.selection.includes(element.id)}>
              <td>
                <button
                  type="button"
                  className="as-link"
                  onClick={() => send('select', { elements: [element.id] })}
                >
                  <code>{element.id}</code>
                </button>
              </td>
              <td>{element.label}</td>
              <td>{element.kind}</td>
              <td>{element.idiom}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <section className="group-of-rows">
        <h3>{t.fragments}</h3>
        <ul className="rows">{tree(report.fragments, 0)}</ul>
      </section>
      <section className="group-of-rows">
        <h3>{t.frequencies}</h3>
        <p className="hint">
          {Object.entries(report.frequencies)
            .map(([idiom, count]) => `${idiom} ${count}`)
            .join(' · ')}
        </p>
      </section>
    </>
  );
}

/** The fields of the scenario (FA-30, UI-06). Applying sets the scenario; the run starts anew. */
function ScenarioForm({ state, lang, t, send, fail }: TabProps) {
  const scenario = state.scenario;
  const { name: policy = '', ...options } = scenario?.policy ?? {};
  const [draft, setDraft] = useState({
    kernel: scenario?.kernel ?? '',
    cases: String(scenario?.cases ?? ''),
    initialMarking: scenario?.initialMarking ? JSON.stringify(scenario.initialMarking) : '',
    policy,
    options: JSON.stringify(options),
    seed: String(scenario?.seed ?? 0),
    maxSteps: String(scenario?.end.maxSteps ?? 0),
    arrivals: JSON.stringify(scenario?.arrivals ?? []),
    delays: scenario?.delays ? JSON.stringify(scenario.delays) : '',
  });
  if (!scenario) return <p className="hint">{t.noNet}</p>;
  // What holds while the field is empty: the delays the net gives.
  const fromNet = JSON.stringify(
    Object.fromEntries((state.net?.transitions ?? []).flatMap((n) => (n.delay ? [[n.id, n.delay]] : []))),
  );
  const field = (key: keyof typeof draft) => ({
    value: draft[key],
    onChange: (event: { target: { value: string } }) => setDraft({ ...draft, [key]: event.target.value }),
  });
  const apply = (event: FormEvent) => {
    event.preventDefault();
    try {
      const next: Scenario = {
        format: 'scenario',
        version: 1,
        net: scenario.net,
        kernel: draft.kernel,
        // A scenario names the cases or the complete initial marking, not both. With neither, as for a
        // JSON net, the net starts in its own marking.
        ...(scenario.cases !== undefined
          ? { cases: Number(draft.cases) }
          : draft.initialMarking.trim()
            ? { initialMarking: JSON.parse(draft.initialMarking) }
            : {}),
        policy: { ...JSON.parse(draft.options || '{}'), name: draft.policy },
        seed: Number(draft.seed),
        end: { maxSteps: Number(draft.maxSteps) },
        ...(JSON.parse(draft.arrivals || '[]').length > 0 ? { arrivals: JSON.parse(draft.arrivals) } : {}),
        // With delays, even none, the run counts time; an empty field leaves the delays to the net.
        ...(draft.delays.trim() ? { delays: JSON.parse(draft.delays) } : {}),
      };
      send('scenario.set', { scenario: next });
    } catch (error) {
      fail((error as Error).message);
    }
  };
  return (
    <form className="form" onSubmit={apply}>
      <label>
        <span>{t.net}</span>
        <input value={scenario.net} readOnly />
      </label>
      <label>
        <span>{t.kernel}</span>
        <select {...field('kernel')}>
          {kernels.all().map((block) => (
            <option key={block.id} value={block.id}>
              {block.names[lang]}
            </option>
          ))}
        </select>
      </label>
      {scenario.cases === undefined ? (
        <label className="long">
          <span>{t.initialMarking}</span>
          <input className="mono" {...field('initialMarking')} />
        </label>
      ) : (
        <label>
          <span>{t.cases}</span>
          <input type="number" min={0} {...field('cases')} />
        </label>
      )}
      <label>
        <span>{t.policy}</span>
        <select {...field('policy')}>
          {policies.all().map((block) => (
            <option key={block.id} value={block.id}>
              {block.names[lang]}
            </option>
          ))}
        </select>
      </label>
      <label className="long">
        <span>{t.policyOptions}</span>
        <input className="mono" {...field('options')} />
      </label>
      <label>
        <span>{t.seed}</span>
        <input type="number" min={0} max={0xffffffff} {...field('seed')} />
      </label>
      <label>
        <span>{t.maxSteps}</span>
        <input type="number" min={0} {...field('maxSteps')} />
      </label>
      <label className="long">
        <span>{t.arrivals}</span>
        <input className="mono" {...field('arrivals')} />
      </label>
      <label className="long">
        <span>{t.delays}</span>
        <input className="mono" {...field('delays')} placeholder={fromNet} />
      </label>
      <div className="actions">
        <button type="submit" className="button outlined">
          {t.apply}
        </button>
        <span className="hint">{t.scenarioHint}</span>
      </div>
    </form>
  );
}

/** Changes to the net (FA-106): the lines, the preview of the latest proposal, and the changes so far. */
function Changes({ state, preview, lang, t, send, afterChange }: TabProps & { afterChange: Checked }) {
  const [text, setText] = useState('');
  const [note, setNote] = useState('');
  const propose = (event: FormEvent) => {
    event.preventDefault();
    if (send('change.propose', { target: 'net', content: text, note }) === undefined) return;
    setText('');
    setNote('');
  };
  return (
    <div className="changes">
      <form className="form" onSubmit={propose}>
        <label className="long">
          <span>{t.changeLines}</span>
          <textarea
            className="mono"
            rows={4}
            spellCheck={false}
            placeholder={'ADD place p_neu "Text"\nMOD t_x "Text" : p_a -> p_neu\nDEL p_alt'}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </label>
        <label className="long">
          <span>{t.note}</span>
          <input value={note} onChange={(event) => setNote(event.target.value)} />
        </label>
        <div className="actions">
          <button type="submit" className="button outlined" disabled={text.trim() === '' || !state.net}>
            {t.propose}
          </button>
          <span className="hint">{t.changeHint}</span>
        </div>
      </form>
      <div>
        {preview && (
          <section className="group-of-rows">
            <h3>
              {t.preview} <code>{preview.id}</code>
            </h3>
            <p className="hint">
              {(['added', 'changed', 'removed'] as const)
                .filter((kind) => preview[kind].length > 0)
                .map(
                  (kind) =>
                    `${{ added: '+', changed: '~', removed: '−' }[kind]} ${t[kind]}: ${preview[kind].join(', ')}`,
                )
                .join(' · ')}
            </p>
            <h3>{t.findingsAfter}</h3>
            <CheckList
              net={state.net}
              results={afterChange.results}
              running={afterChange.running}
              lang={lang}
              t={t}
              send={send}
            />
          </section>
        )}
        <section className="group-of-rows">
          <h3>{t.changeList}</h3>
          {state.changeSets.length === 0 && <p className="hint">{t.noChanges}</p>}
          {/* The way back from a confirmed proposal (FC-46); the command was there, a control was not (H73). */}
          {state.history.undo > 0 && (
            <button type="button" className="button outlined" title={t.undoHint} onClick={() => send('undo')}>
              {t.undo}
            </button>
          )}
          <ul className="rows">
            {[...state.changeSets].reverse().map((change) => (
              <li key={change.id} className="row change">
                <code>{change.id}</code>
                <span>{t.status[change.status]}</span>
                <code
                  className="moved"
                  // Lines of a change read in full when hovered; a file as content has no text to show.
                  title={typeof change.content === 'string' ? change.content : undefined}
                >
                  {typeof change.content === 'string'
                    ? change.content.split('\n').join(' ⏎ ')
                    : isConversion(change.content)
                      ? t.conversion
                      : isCaseData(change.content)
                        ? t.dataChange
                        : isEnrichment(change.content)
                          ? t.enrichment
                          : t.scenario}
                  {change.note && ` (${change.note})`}
                </code>
                {change.llm && <span className="llm-badge">{t.fromCopilot(change.llm.model)}</span>}
                {change.status === 'proposed' && (
                  <span className="group">
                    <button
                      type="button"
                      className="button outlined"
                      onClick={() => send('change.confirm', { id: change.id })}
                    >
                      {t.confirm}
                    </button>
                    <button
                      type="button"
                      className="button"
                      onClick={() => send('change.reject', { id: change.id })}
                    >
                      {t.reject}
                    </button>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
