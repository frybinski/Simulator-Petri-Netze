import {
  type AppState,
  assumptionsOf,
  caseDataContext,
  caseDataFrom,
  caseDataProposal,
  copilotContext,
  variantShown,
  withAssumptions,
} from '@petri/commands';
import {
  type AnswerValue,
  ask,
  askCaseData,
  CALL_LIMIT_MS,
  type CaseDataInput,
  caseDataRequest,
  type Discarded,
  type DiscardedEntry,
  type FetchLike,
  type KeptData,
  type LlmBlock,
  type LlmOptions,
  type LlmReason,
  type LlmRequest,
  llms,
  type ModelsResult,
  ProposalFile,
  type ResponseMode,
  type SidebarInput,
  sidebarRequest,
  TEMPLATE_DATA,
  type Turn,
} from '@petri/copilot';
import { type Net, netHash, type Provenance, violation } from '@petri/model';
import { useEffect, useRef, useState } from 'react';
import './anthropic.ts';
import { Icon, IconButton } from './icons.tsx';
import { type CopilotPrefs, type Prefs, prepareJsonnet, type Route } from './store.ts';
import type { Lang, Texts } from './texts.ts';

/** The interface of the server of the page, on its own origin (H154). */
const SERVER = '/llm/v1';
const OWN = 'http://localhost:11434/v1';
const CLOUD = 'https://api.anthropic.com';
const CLOUD_MODEL = 'claude-opus-5-5';
const LOCAL = new Set(['localhost', '127.0.0.1', '[::1]']);
const BLOCK: Record<Route, string> = { server: 'openai', own: 'openai', cloud: 'anthropic' };
/** How many turns of the conversation go along with a sentence: enough for a thread, short enough for a request. */
const CONVERSATION_TURNS = 12;

/** The address with the origin of the page where it has none. */
const resolve = (address: string): URL | undefined => {
  try {
    return new URL(address, location.href);
  } catch {
    return undefined;
  }
};

/** Whether a call to an address needs the consent of the user: every address but the page, and this computer (EC-3). */
export function needsConsent(address: string): boolean {
  const url = resolve(address);
  return !url || !(url.origin === location.origin || LOCAL.has(url.hostname));
}

/** What the user sees before a call goes out (FC-04). */
interface Consent {
  provider: string;
  address: string;
  model: string;
  text: string;
  answer: (send: boolean) => void;
}

/** The file of a download: a Blob and an anchor, nothing leaves the machine (R-3). */
function download(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
}

const MODES: ResponseMode[] = ['json_schema', 'json_object', 'none'];
const modeKey = (address: string, model: string) => `petri-simulator.mode.${address}|${model}`;

/** The format of the answer that worked last for an address and model (H155): the next call starts there. */
function rememberedMode(address: string, model: string): ResponseMode | undefined {
  try {
    const stored = localStorage.getItem(modeKey(address, model));
    return MODES.find((mode) => mode === stored);
  } catch {
    return undefined;
  }
}

function rememberMode(address: string, model: string, mode: unknown): void {
  const known = MODES.find((m) => m === mode);
  if (!known) return;
  try {
    localStorage.setItem(modeKey(address, model), known);
  } catch {
    // Without storage the call starts at the strictest mode again.
  }
}

type Distribute<E> = E extends unknown ? Omit<E, 'id'> : never;

/** One value of a proposal as the card shows it. */
export interface Kept {
  kind: string;
  name: string;
  old?: number;
  value: number;
  quote: string;
  from: AnswerValue['from'];
  estimated: boolean;
}

/** A question or a proposal of the copilot, or a line about what went wrong. */
export type Entry = { id: number } & (
  | { type: 'sentence'; text: string }
  | { type: 'question'; question: string; model: string }
  | {
      type: 'proposal';
      /** The change set; without one nothing was proposed. */
      change?: string;
      note: string;
      model: string;
      kept: Kept[];
      discarded: (Discarded['value'] & { kind: string; name: string; reasonOf: Discarded['reason'] })[];
      /** The file of "Speichern". */
      file: string;
      fileName: string;
    }
  | {
      /** Data and rules for the cases (MVP step 3): what was kept of the answer, what was not, and what it misses. */
      type: 'data';
      change?: string;
      note: string;
      model: string;
      kept: KeptData;
      discarded: DiscardedEntry[];
      missing: string[];
      file: string;
      fileName: string;
    }
  | { type: 'failed'; reason: LlmReason }
);

/** The cards that can be saved and confirmed from the history. */
type Card = Extract<Entry, { type: 'proposal' | 'data' }>;

export interface Copilot {
  route: Route;
  address: string;
  model: string;
  /** The key of the route, as typed. It is in the memory of the page and nowhere else (EC-2). */
  key: string;
  server: 'checking' | ModelsResult;
  models: string[];
  busy: boolean;
  consent?: Consent;
  where: string;
  asks: boolean;
  /** Whether a call can be made: a route that works, and a net. */
  ready: boolean;
  history: Entry[];
  /** Settings are open until the first answer came. */
  settingsOpen: boolean;
  setSettingsOpen(open: boolean): void;
  /** Sends a sentence. Resolves to false if the user did not agree to the call. */
  ask(sentence: string): Promise<boolean>;
  /**
   * Asks for data per case and rules at the branches from the interview, and proposes them as a change to the net.
   * `proposed`: a change set was made; `nothing`: the answer held nothing to propose (the card says why); `none`:
   * the user did not agree, the call failed or was cancelled (the bar says why).
   */
  proposeData(): Promise<'proposed' | 'nothing' | 'none'>;
  /** Loads a saved proposal: the same pipeline, answered from the file (FC-15). Throws if it is not for this net. */
  replay(text: string): Promise<void>;
  save(entry: Card): void;
  set(change: Partial<CopilotPrefs>): void;
  setModel(model: string): void;
  setKey(key: string): void;
  check(): void;
  cancel(): void;
}

/**
 * The settings of the copilot, and the one call there is so far: listing the models. A call needs an
 * action of the user (NC-01); opening the column is one for the models of the page's own server only.
 */
export function useCopilot({
  open,
  prefs,
  setPrefs,
  lang,
  t,
  fail,
  state,
  send,
}: {
  open: boolean;
  prefs: Prefs;
  setPrefs: (prefs: Prefs) => void;
  lang: Lang;
  t: Texts;
  fail: (reason: LlmReason, detail?: string) => void;
  state: AppState;
  /** Runs a command; returns its result, or undefined if it was rejected (the bar says why). */
  send: (name: string, args?: unknown) => unknown;
}): Copilot {
  const saved = prefs.copilot ?? {};
  const [server, setServer] = useState<Copilot['server']>('checking');
  const [lists, setLists] = useState<Partial<Record<Route, string[]>>>({});
  // The keys, one per route, so that the key of the cloud never goes to an address typed in.
  const [keys, setKeys] = useState<Record<Route, string>>({ server: '', own: '', cloud: '' });
  const [busy, setBusy] = useState(false);
  const [consent, setConsent] = useState<Consent>();
  const control = useRef<AbortController>(undefined);
  const [history, setHistory] = useState<Entry[]>([]);
  const [settingsOpen, setSettingsOpen] = useState(true);
  const counter = useRef(0);
  const add = (entry: Distribute<Entry>) =>
    setHistory((all) => [...all, { ...entry, id: ++counter.current } as Entry]);

  const options = (route: Route, signal?: AbortSignal): LlmOptions => ({
    address: route === 'server' ? SERVER : route === 'own' ? (saved.address ?? OWN) : CLOUD,
    key: keys[route] || undefined,
    fetch: ((url, init) => fetch(url, init as RequestInit)) as FetchLike,
    signal,
    timeoutMs: CALL_LIMIT_MS,
  });

  // Opening the column asks the server of the page for its models, and nothing else.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the server is asked when the column opens, not when a setting changes
  useEffect(() => {
    if (!open) return;
    const stop = new AbortController();
    setServer('checking');
    llms
      .get('openai')
      .models(options('server', stop.signal))
      .then((result) => {
        if (stop.signal.aborted) return;
        setServer(result);
        if (result.ok) setLists((all) => ({ ...all, server: result.models }));
      });
    return () => stop.abort();
  }, [open]);

  const route: Route =
    saved.route === 'server' && server !== 'checking' && !server.ok
      ? 'own'
      : (saved.route ?? (server !== 'checking' && server.ok ? 'server' : 'own'));
  const address = route === 'server' ? SERVER : route === 'own' ? (saved.address ?? OWN) : CLOUD;
  const models = lists[route] ?? [];
  const model = saved.models?.[route] ?? (route === 'cloud' ? CLOUD_MODEL : (models[0] ?? ''));
  const asks = needsConsent(address);

  function set(change: Partial<CopilotPrefs>) {
    setPrefs({ ...prefs, copilot: { ...saved, ...change } });
  }

  /** Shows the call and waits for "Send" (FC-04). */
  const confirm = (what: Omit<Consent, 'answer'>) =>
    new Promise<boolean>((done) =>
      setConsent({
        ...what,
        answer: (send) => {
          setConsent(undefined);
          done(send);
        },
      }),
    );

  async function check() {
    const url = resolve(address)?.href.replace(/\/+$/, '') ?? address;
    const block = llms.get(BLOCK[route]);
    if (
      asks &&
      !(await confirm({
        provider: block.names[lang],
        address: url,
        model,
        text: t.consentModels(route === 'cloud' ? `${url}/v1/models` : `${url}/models`, keys[route] !== ''),
      }))
    )
      return;
    const stop = new AbortController();
    control.current = stop;
    setBusy(true);
    const result = await block.models(options(route, stop.signal));
    setBusy(false);
    if (result.ok) setLists((all) => ({ ...all, [route]: result.models }));
    else fail(result.reason, result.detail);
  }

  /** A route works if a call can be made with it: the server answered, or a model (and for the cloud a key) is set. */
  const ready =
    state.net !== undefined &&
    (route === 'server'
      ? server !== 'checking' && server.ok
      : model !== '' && (route !== 'cloud' || keys.cloud !== ''));

  /** The input of the template from the live state (EC-7). */
  const inputFor = (sentence: string, conversation: Turn[], model: string): SidebarInput => ({
    ...copilotContext(state),
    sentence,
    language: lang,
    ...(conversation.length ? { conversation } : {}),
    model,
  });

  /**
   * One sentence through the pipeline: call (live or from a file), check, card, change set. A failure is a
   * line in the history and a message, and changes nothing else (FC-06).
   */
  async function exchange(
    input: SidebarInput,
    block: LlmBlock,
    options: LlmOptions,
    routeName: string,
    saved?: Provenance,
  ) {
    const reply = await ask(input, block, options, routeName);
    if (!reply.ok) {
      add({ type: 'failed', reason: reply.reason });
      if (reply.reason !== 'aborted') fail(reply.reason, reply.detail);
      return;
    }
    setSettingsOpen(false);
    const llm: Provenance = saved ?? { ...reply.llm, at: new Date().toISOString() };
    if (!saved) rememberMode(options.address, input.model, llm.params.response_format);
    if (reply.kind === 'question') {
      add({ type: 'question', question: reply.question, model: llm.model });
      return;
    }
    const list = assumptionsOf(state);
    const found = (id: string) => list.find((a) => `${a.kind}:${a.element}` === id) as (typeof list)[number];
    let change: string | undefined;
    if (reply.kept.length > 0) {
      try {
        const scenario = withAssumptions(
          state,
          reply.kept.map((v) => ({
            kind: found(v.assumption).kind,
            element: found(v.assumption).element,
            value: v.value,
          })),
        );
        change = send('change.propose', { target: 'scenario', content: scenario, note: reply.note, llm }) as
          | string
          | undefined;
      } catch (error) {
        fail('badResponse', (error as Error).message);
        return;
      }
      // The bar has said why the change set was refused.
      if (change === undefined) return;
    }
    const net = state.net as Net;
    const file: ProposalFile = {
      format: 'copilot-proposal',
      version: 1,
      net: { id: net.id, hash: netHash(net) },
      sentence: input.sentence,
      ...(input.conversation ? { conversation: input.conversation } : {}),
      llm,
    };
    add({
      type: 'proposal',
      change,
      note: reply.note,
      model: llm.model,
      kept: reply.kept.map((v) => ({
        kind: found(v.assumption).kind,
        name: found(v.assumption).name,
        old: found(v.assumption).value,
        value: v.value,
        quote: v.quote,
        from: v.from,
        estimated: v.estimated,
      })),
      // An unknown id rejects the whole answer, so a discarded value always names a known assumption.
      discarded: reply.discarded.map(({ value, reason }) => ({
        ...value,
        kind: found(value.assumption).kind,
        name: found(value.assumption).name,
        reasonOf: reason,
      })),
      file: `${JSON.stringify(file, null, 2)}\n`,
      fileName: `${net.id}.proposal.json`,
    });
  }

  /**
   * The conversation of this session so far, the last turns of it: what the person said, what the copilot asked
   * or proposed and what became of it (H167; EC-6 gave only the last question, and the copilot lost the thread).
   */
  const conversationSoFar = (): Turn[] =>
    history
      .flatMap((entry): Turn[] => {
        if (entry.type === 'sentence') return [{ by: 'person', text: entry.text }];
        if (entry.type === 'question') return [{ by: 'copilot', text: `asked: ${entry.question}` }];
        if (entry.type !== 'proposal') return [];
        const status = state.changeSets.find((change) => change.id === entry.change)?.status ?? 'nothing';
        return [{ by: 'copilot', text: `proposed (${status}): ${entry.note}` }];
      })
      .slice(-CONVERSATION_TURNS);

  /** Shows what is sent and waits for "Send", where the address is not the page's own or this computer (FC-04). */
  async function consentTo(request: LlmRequest, block: LlmBlock): Promise<boolean> {
    if (!asks) return true;
    const url = resolve(address)?.href.replace(/\/+$/, '') ?? address;
    const text = [
      t.consentCall(route === 'cloud' ? `${url}/v1/messages` : `${url}/chat/completions`, keys[route] !== ''),
      '',
      '[system]',
      request.system,
      '',
      '[user]',
      request.user,
      '',
      '[schema]',
      JSON.stringify(request.schema),
    ].join('\n');
    return confirm({ provider: block.names[lang], address: url, model, text });
  }

  async function sendSentence(sentence: string): Promise<boolean> {
    const input = inputFor(sentence, conversationSoFar(), model);
    const block = llms.get(BLOCK[route]);
    if (!(await consentTo(sidebarRequest(input), block))) return false;
    add({ type: 'sentence', text: sentence });
    const stop = new AbortController();
    control.current = stop;
    setBusy(true);
    await exchange(
      input,
      block,
      { ...options(route, stop.signal), mode: rememberedMode(address, model) },
      route,
    );
    setBusy(false);
    return true;
  }

  /** The input of the template `case-data` from the live state. */
  const dataInput = (model: string): CaseDataInput => ({ ...caseDataContext(state), language: lang, model });

  /** One call for the data of the cases, or its answer from a file: check, card, change set. */
  async function exchangeData(
    input: CaseDataInput,
    block: LlmBlock,
    options: LlmOptions,
    routeName: string,
    saved?: Provenance,
  ): Promise<'proposed' | 'nothing' | 'none'> {
    const reply = await askCaseData(input, block, options, routeName);
    if (!reply.ok) {
      add({ type: 'failed', reason: reply.reason });
      if (reply.reason !== 'aborted') fail(reply.reason, reply.detail);
      return 'none';
    }
    setSettingsOpen(false);
    const llm: Provenance = saved ?? { ...reply.llm, at: new Date().toISOString() };
    if (!saved) rememberMode(options.address, input.model, llm.params.response_format);
    const { kept } = reply;
    let change: string | undefined;
    if (kept.fields.length + kept.guards.length + kept.updates.length + kept.delays.length > 0) {
      change = send('change.propose', {
        target: 'net',
        content: caseDataProposal(state, caseDataFrom(kept)),
        note: reply.note,
        llm,
      }) as string | undefined;
      // The bar has said why the change set was refused.
      if (change === undefined) return 'none';
    }
    const net = state.net as Net;
    const file: ProposalFile = {
      format: 'copilot-proposal',
      version: 1,
      net: { id: net.id, hash: netHash(net) },
      // This template has no sentence: the interview is what is asked about.
      sentence: '',
      llm,
    };
    add({
      type: 'data',
      change,
      note: reply.note,
      model: llm.model,
      kept,
      discarded: reply.discarded,
      missing: reply.missing,
      file: `${JSON.stringify(file, null, 2)}\n`,
      fileName: `${net.id}.proposal.json`,
    });
    return change === undefined ? 'nothing' : 'proposed';
  }

  async function proposeData(): Promise<'proposed' | 'nothing' | 'none'> {
    // The trial run of a JSON net needs Jsonnet; a failure to load it is said by the proposal that follows.
    await prepareJsonnet().catch(() => undefined);
    const input = dataInput(model);
    const block = llms.get(BLOCK[route]);
    if (!(await consentTo(caseDataRequest(input), block))) return 'none';
    const stop = new AbortController();
    control.current = stop;
    setBusy(true);
    const result = await exchangeData(
      input,
      block,
      { ...options(route, stop.signal), mode: rememberedMode(address, model) },
      route,
    );
    setBusy(false);
    return result;
  }

  async function replay(text: string) {
    const file: unknown = JSON.parse(text);
    const problem = violation(ProposalFile, file);
    if (problem !== undefined) throw new Error(`copilot proposal: ${problem}`);
    const saved = file as ProposalFile;
    const net = state.net;
    if (!net || saved.net.hash !== netHash(net))
      throw new Error(`the proposal belongs to another net or another version of it ('${saved.net.id}')`);
    // No call: the saved text goes through the block `recorded`, then the same check as a live answer.
    const quiet = {
      address: '',
      fetch: (() => Promise.reject(new Error('no call'))) as FetchLike,
      timeoutMs: CALL_LIMIT_MS,
      answers: [saved.llm.answer],
    };
    if (saved.llm.template.id === TEMPLATE_DATA.id) {
      await prepareJsonnet().catch(() => undefined);
      await exchangeData(dataInput(saved.llm.model), llms.get('recorded'), quiet, saved.llm.route, saved.llm);
      return;
    }
    add({ type: 'sentence', text: saved.sentence });
    await exchange(
      inputFor(
        saved.sentence,
        saved.conversation ?? (saved.previous ? [{ by: 'copilot', text: `asked: ${saved.previous}` }] : []),
        saved.llm.model,
      ),
      llms.get('recorded'),
      quiet,
      saved.llm.route,
      saved.llm,
    );
  }

  return {
    route,
    address,
    model,
    key: keys[route],
    server,
    models,
    busy,
    consent,
    where: resolve(address)?.href ?? address,
    asks,
    ready,
    history,
    settingsOpen,
    setSettingsOpen,
    ask: sendSentence,
    proposeData,
    replay,
    save: (entry) => download(entry.fileName, entry.file),
    set,
    setModel: (model) => set({ models: { ...saved.models, [route]: model } }),
    setKey: (key) => setKeys({ ...keys, [route]: key }),
    check: () => void check(),
    cancel: () => control.current?.abort(),
  };
}

/** The consent dialog of one call: provider, address, model, length and the complete text (FC-04). */
export function ConsentDialog({ consent, t }: { consent: Consent; t: Texts }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);
  return (
    <dialog
      ref={dialog}
      className="consent"
      aria-labelledby="consent-title"
      // Escape is "Cancel".
      onCancel={() => consent.answer(false)}
    >
      <h2 id="consent-title">{t.consentTitle}</h2>
      <p>{t.consentIntro}</p>
      <dl>
        <dt>{t.consentProvider}</dt>
        <dd>{consent.provider}</dd>
        <dt>{t.address}</dt>
        <dd className="mono">{consent.address}</dd>
        <dt>{t.model}</dt>
        <dd className="mono">{consent.model}</dd>
        <dt>{t.consentLength}</dt>
        <dd>{t.consentChars(consent.text.length)}</dd>
      </dl>
      <h3>{t.consentText}</h3>
      <pre>{consent.text}</pre>
      <div className="actions">
        <button type="button" className="button outlined" onClick={() => consent.answer(false)}>
          {t.cancel}
        </button>
        <button type="button" className="button primary" onClick={() => consent.answer(true)}>
          {t.send}
        </button>
      </div>
    </dialog>
  );
}

/** The column for the copilot at the right edge (EC-15): the settings, the history and the field for a sentence. */
export function CopilotColumn({
  c,
  t,
  close,
  state,
  send,
}: {
  c: Copilot;
  t: Texts;
  close: () => void;
  state: AppState;
  send: (name: string, args?: unknown) => unknown;
}) {
  const names: Record<Route, string> = { server: t.routeServer, own: t.routeOwn, cloud: t.routeCloud };
  const why = c.server !== 'checking' && !c.server.ok ? c.server : undefined;
  const modelSet = c.models.includes(c.model) || c.model === '' ? c.models : [...c.models, c.model];
  return (
    <aside className="side copilot" aria-label={t.copilot}>
      <div className="side-head">
        <span className="badge">
          <Icon name="copilot" />
        </span>
        <h2>{t.copilot}</h2>
        <IconButton icon="close" label={t.close} onClick={close} />
      </div>
      <details
        className="copilot-settings"
        open={c.settingsOpen}
        onToggle={(event) => c.setSettingsOpen(event.currentTarget.open)}
      >
        <summary>{t.copilotSettings}</summary>
        <form className="copilot-form" onSubmit={(event) => event.preventDefault()}>
          <fieldset>
            <legend>{t.copilotRoute}</legend>
            {(['server', 'own', 'cloud'] as Route[]).map((route) => (
              <div key={route}>
                <label className="choice">
                  <input
                    type="radio"
                    name="route"
                    checked={c.route === route}
                    disabled={route === 'server' && (c.server === 'checking' || why !== undefined)}
                    onChange={() => c.set({ route })}
                  />
                  {names[route]}
                </label>
                {/* Why the server cannot be chosen stands at the server, not under the route in use. */}
                {route === 'server' && c.server === 'checking' && <p className="fine">{t.serverChecking}</p>}
                {route === 'server' && why && (
                  <p className="fine">
                    {t.serverNone(
                      SERVER,
                      why.reason === 'notFound' ? '' : `${t.llmReasons[why.reason]} ${why.detail ?? ''}`,
                    )}
                  </p>
                )}
              </div>
            ))}
          </fieldset>
          {c.route === 'own' && (
            <>
              <label>
                {t.address}
                <input
                  className="mono"
                  value={c.address}
                  spellCheck={false}
                  onChange={(event) => c.set({ address: event.target.value })}
                />
              </label>
              <p className="fine">{t.ownHint(location.origin)}</p>
            </>
          )}
          {c.route !== 'server' && (
            <label>
              {c.route === 'cloud' ? t.apiKey : t.apiKeyOptional}
              <input
                type="password"
                className="mono"
                autoComplete="off"
                spellCheck={false}
                value={c.key}
                onChange={(event) => c.setKey(event.target.value)}
              />
            </label>
          )}
          {c.route !== 'server' && <p className="fine">{t.apiKeyHint}</p>}
          {c.models.length > 0 ? (
            <label>
              {t.model}
              <select value={c.model} onChange={(event) => c.setModel(event.target.value)}>
                {modelSet.map((model) => (
                  <option key={model} value={model}>
                    {model}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label>
              {t.model}
              <input
                className="mono"
                value={c.model}
                spellCheck={false}
                onChange={(event) => c.setModel(event.target.value)}
              />
            </label>
          )}
          {c.models.length > 0 && <p className="fine">{t.modelsFound(c.models.length)}</p>}
          <p className="where" aria-live="polite">
            <b>{t.callsGoTo(c.where)}</b>
            <br />
            <span className="fine">{c.asks ? t.needsConsent : t.noConsent}</span>
          </p>
          <div className="actions">
            <button type="button" className="button outlined" disabled={c.busy} onClick={c.check}>
              {t.checkConnection}
            </button>
            {c.busy && (
              <button type="button" className="button" onClick={c.cancel}>
                {t.cancel}
              </button>
            )}
          </div>
        </form>
      </details>
      <ol className="copilot-history" aria-label={t.copilotHistory}>
        {c.history.length === 0 && <li className="fine">{t.copilotEmpty}</li>}
        {c.history.map((entry) => (
          <li key={entry.id}>
            <Line entry={entry} c={c} t={t} state={state} send={send} />
          </li>
        ))}
      </ol>
      {Object.values(state.interview?.answers ?? {}).some((a) => a.text?.trim() || a.note?.trim()) && (
        <div className="actions copilot-data">
          <button
            type="button"
            className="button outlined"
            disabled={!c.ready || c.busy}
            title={t.dataRouteHint}
            onClick={() => void c.proposeData()}
          >
            {t.dataRoute}
          </button>
        </div>
      )}
      <SentenceForm c={c} t={t} hasNet={state.net !== undefined} />
      {c.consent && <ConsentDialog consent={c.consent} t={t} />}
    </aside>
  );
}

/** The field for a sentence: Enter sends, Shift+Enter is a new line. Without a working route it is disabled and says why (FC-71). */
function SentenceForm({ c, t, hasNet }: { c: Copilot; t: Texts; hasNet: boolean }) {
  const [text, setText] = useState('');
  const can = c.ready && !c.busy;
  const submit = () => {
    const sentence = text.trim();
    if (sentence === '' || !can) return;
    c.ask(sentence).then((sent) => sent && setText(''));
  };
  return (
    <form
      className="copilot-send"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <label>
        {t.copilotSentence}
        <textarea
          rows={3}
          value={text}
          disabled={!c.ready}
          placeholder={t.copilotPlaceholder}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              submit();
            }
          }}
        />
      </label>
      <p className="fine">{!hasNet ? t.copilotNeedsNet : c.ready ? t.copilotKeys : t.copilotSetup}</p>
      {c.busy && <Waiting t={t} />}
      <div className="actions">
        {c.busy && (
          <button type="button" className="button" onClick={c.cancel}>
            {t.cancel}
          </button>
        )}
        <button type="submit" className="button primary" disabled={!can || text.trim() === ''}>
          {t.send}
        </button>
      </div>
    </form>
  );
}

/** Minutes and seconds, as `m:ss`. */
const minutes = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/**
 * How long a call has waited, against its limit. The answer comes in one piece at the end, so how far it
 * is cannot be known; the bar only shows that the call still runs (H166).
 */
export function Waiting({ t }: { t: Texts }) {
  const [waited, setWaited] = useState(0);
  useEffect(() => {
    const began = Date.now();
    const timer = setInterval(() => setWaited(Math.floor((Date.now() - began) / 1000)), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="waiting" role="status">
      <p className="fine">{t.copilotWaiting(minutes(waited), minutes(CALL_LIMIT_MS / 1000))}</p>
      <progress />
    </div>
  );
}

/** One line of the history: the sentence, a question, a card with a proposal, or a failure. */
function Line({
  entry,
  c,
  t,
  state,
  send,
}: {
  entry: Entry;
  c: Copilot;
  t: Texts;
  state: AppState;
  send: (name: string, args?: unknown) => unknown;
}) {
  if (entry.type === 'sentence')
    return (
      <p className="said">
        <b>{t.you}:</b> {entry.text}
      </p>
    );
  if (entry.type === 'failed') return <p className="fine failed">{t.llmReasons[entry.reason]}</p>;
  if (entry.type === 'question')
    return (
      <section className="card" aria-label={t.question}>
        <h3>
          {t.question}{' '}
          <span className="llm-badge">
            {t.llmBadge} · {entry.model}
          </span>
        </h3>
        <p>{entry.question}</p>
      </section>
    );
  if (entry.type === 'data') return <DataCard entry={entry} c={c} t={t} state={state} send={send} />;
  const source = { sentence: t.fromSentence, net: t.fromNet, interview: t.fromInterview };
  return (
    <section className="card" aria-label={t.proposalCard}>
      <h3>
        {t.proposalCard}{' '}
        <span className="llm-badge">
          {t.llmBadge} · {entry.model}
        </span>
      </h3>
      {entry.kept.length === 0 && <p>{t.nothingProposed}</p>}
      <ul className="kept">
        {entry.kept.map((value, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the list is fixed once the card exists
          <li key={i}>
            <b>
              {t.assumptionKinds[value.kind as keyof typeof t.assumptionKinds]} · {value.name}
            </b>
            <span className="change">
              {value.old ?? t.fromData} → {value.value}
            </span>
            <q>{value.quote}</q>
            <span className="fine">
              {source[value.from]}
              {value.estimated && ` · ${t.estimatedValue}`}
            </span>
          </li>
        ))}
      </ul>
      {entry.discarded.length > 0 && (
        <>
          <h4>{t.discardedValues}</h4>
          <ul className="kept discarded">
            {entry.discarded.map((value, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: the list is fixed once the card exists
              <li key={i}>
                <b>
                  {t.assumptionKinds[value.kind as keyof typeof t.assumptionKinds]} · {value.name}
                </b>
                <span className="change">{value.value}</span>
                <q>{value.quote}</q>
                <span className="fine">{t.discardReason[value.reasonOf]}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {entry.note && <p>{entry.note}</p>}
      <CardActions entry={entry} c={c} t={t} state={state} send={send} />
    </section>
  );
}

/** What can be done with a card that proposes a change: confirm or reject it as a whole, save it with its request and answer. */
function CardActions({
  entry,
  c,
  t,
  state,
  send,
}: {
  entry: Card;
  c: Copilot;
  t: Texts;
  state: AppState;
  send: (name: string, args?: unknown) => unknown;
}) {
  const status = state.changeSets.find((change) => change.id === entry.change)?.status;
  return (
    <>
      {/* Confirming is refused while a variant is shown (its values belong to it): said here, with the reason of the command. */}
      {status === 'proposed' && state.variant && (
        <p className="fine">
          {t.variantBlocks(state.variant.name)} <code>{variantShown(state)}</code>
        </p>
      )}
      <div className="actions">
        {status && status !== 'proposed' && <span className="status">{t.status[status]}</span>}
        {status === 'proposed' && (
          <>
            <button
              type="button"
              className="button outlined"
              disabled={state.variant !== undefined}
              onClick={() => send('change.confirm', { id: entry.change })}
            >
              {t.confirm}
            </button>
            <button
              type="button"
              className="button"
              onClick={() => send('change.reject', { id: entry.change })}
            >
              {t.reject}
            </button>
          </>
        )}
        <button type="button" className="button" title={t.proposalSaveHint} onClick={() => c.save(entry)}>
          {t.proposalSave}
        </button>
      </div>
    </>
  );
}

/** The card of a proposal of data and rules: what was kept with its quote, what was discarded and why, what the model misses. */
function DataCard({
  entry,
  c,
  t,
  state,
  send,
}: {
  entry: Extract<Entry, { type: 'data' }>;
  c: Copilot;
  t: Texts;
  state: AppState;
  send: (name: string, args?: unknown) => unknown;
}) {
  const { kept, discarded } = entry;
  const step = (id: string) => state.net?.transitions.find((tr) => tr.id === id)?.label ?? id;
  const where = { interview: t.fromInterview, net: t.fromNet };
  const words = (e: { quote: string; from: 'interview' | 'net'; estimated: boolean }) => (
    <>
      <q>{e.quote}</q>
      <span className="fine">
        {where[e.from]}
        {e.estimated && ` · ${t.estimatedValue}`}
      </span>
    </>
  );
  const empty = kept.fields.length + kept.guards.length + kept.updates.length + kept.delays.length === 0;
  return (
    <section className="card" aria-label={t.dataCard}>
      <h3>
        {t.dataCard}{' '}
        <span className="llm-badge">
          {t.llmBadge} · {entry.model}
        </span>
      </h3>
      {empty && <p>{t.dataNothing}</p>}
      {kept.fields.length > 0 && <h4>{t.dataFields}</h4>}
      <ul className="kept">
        {kept.fields.map((f) => (
          <li key={f.name}>
            <b>{t.dataFieldLine(f.name, f.type, f.values.join(', '))}</b>
            {words(f)}
          </li>
        ))}
      </ul>
      {kept.guards.length > 0 && <h4>{t.dataRules}</h4>}
      <ul className="kept">
        {kept.guards.map((g) => (
          <li key={g.transition}>
            <b>{t.dataStepLine(step(g.transition), g.expression)}</b>
            {words(g)}
          </li>
        ))}
      </ul>
      {kept.updates.length > 0 && <h4>{t.dataUpdates}</h4>}
      <ul className="kept">
        {kept.updates.map((u) => (
          <li key={`${u.transition}/${u.field}`}>
            <b>{t.dataUpdateLine(step(u.transition), u.field, u.expression)}</b>
            {words(u)}
          </li>
        ))}
      </ul>
      {kept.delays.length > 0 && <h4>{t.dataDelays}</h4>}
      <ul className="kept">
        {kept.delays.map((d) => (
          <li key={d.transition}>
            <b>{t.dataStepLine(step(d.transition), d.expression)}</b>
            {words(d)}
          </li>
        ))}
      </ul>
      {discarded.length > 0 && (
        <>
          <h4>{t.discardedValues}</h4>
          <ul className="kept discarded">
            {discarded.map((d, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: the list is fixed once the card exists
              <li key={i}>
                <b>
                  {'name' in d.entry
                    ? d.entry.name
                    : t.dataStepLine(step(d.entry.transition), d.entry.expression)}
                </b>
                <q>{d.entry.quote}</q>
                <span className="fine">{t.dataDiscard[d.reason]}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {entry.missing.length > 0 && (
        <>
          <h4>{t.dataMissing}</h4>
          <ul className="kept">
            {entry.missing.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </>
      )}
      {entry.note && <p>{entry.note}</p>}
      <CardActions entry={entry} c={c} t={t} state={state} send={send} />
    </section>
  );
}
