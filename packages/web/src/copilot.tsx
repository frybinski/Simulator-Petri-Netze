import {
  CALL_LIMIT_MS,
  type FetchLike,
  type LlmOptions,
  type LlmReason,
  llms,
  type ModelsResult,
} from '@petri/copilot';
import { useEffect, useRef, useState } from 'react';
import './anthropic.ts';
import { Icon, IconButton } from './icons.tsx';
import type { CopilotPrefs, Prefs, Route } from './store.ts';
import type { Lang, Texts } from './texts.ts';

/** The interface of the server of the page, on its own origin (H154). */
const SERVER = '/llm/v1';
const OWN = 'http://localhost:11434/v1';
const CLOUD = 'https://api.anthropic.com';
const CLOUD_MODEL = 'claude-opus-5-5';
const LOCAL = new Set(['localhost', '127.0.0.1', '[::1]']);
const BLOCK: Record<Route, string> = { server: 'openai', own: 'openai', cloud: 'anthropic' };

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
}: {
  open: boolean;
  prefs: Prefs;
  setPrefs: (prefs: Prefs) => void;
  lang: Lang;
  t: Texts;
  fail: (reason: LlmReason, detail?: string) => void;
}): Copilot {
  const saved = prefs.copilot ?? {};
  const [server, setServer] = useState<Copilot['server']>('checking');
  const [lists, setLists] = useState<Partial<Record<Route, string[]>>>({});
  // The keys, one per route, so that the key of the cloud never goes to an address typed in.
  const [keys, setKeys] = useState<Record<Route, string>>({ server: '', own: '', cloud: '' });
  const [busy, setBusy] = useState(false);
  const [consent, setConsent] = useState<Consent>();
  const control = useRef<AbortController>(undefined);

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
    set,
    setModel: (model) => set({ models: { ...saved.models, [route]: model } }),
    setKey: (key) => setKeys({ ...keys, [route]: key }),
    check: () => void check(),
    cancel: () => control.current?.abort(),
  };
}

/** The consent dialog of one call: provider, address, model, length and the complete text (FC-04). */
function ConsentDialog({ consent, t }: { consent: Consent; t: Texts }) {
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

/** The column for the copilot at the right edge (EC-15). So far it holds the settings only. */
export function CopilotColumn({ c, t, close }: { c: Copilot; t: Texts; close: () => void }) {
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
      {c.consent && <ConsentDialog consent={c.consent} t={t} />}
    </aside>
  );
}
