import { type Block, createRegistry } from '@petri/model';
import Type from 'typebox';

/** The time limit of a call: 300 seconds (EC-9). */
export const CALL_LIMIT_MS = 300_000;

/** What a call asks of a LLM. `schema` is the JSON Schema the answer must follow. */
export interface LlmRequest {
  system: string;
  user: string;
  schema: object;
  model: string;
}

/** Why a call failed (FC-06). The interface names each in the message bar. */
export const REASONS = [
  'unreachable',
  'unauthorized',
  'notFound',
  'busy',
  'timeout',
  'aborted',
  'refused',
  'truncated',
  'badResponse',
  'httpError',
  /** The answer names an assumption that is not in the list (FC-12). */
  'unknownAssumption',
] as const;
export type LlmReason = (typeof REASONS)[number];

export interface LlmFailure {
  ok: false;
  reason: LlmReason;
  /** The reason as the other side gave it, in its own words; an HTTP status as `HTTP 500`. */
  detail?: string;
}

/** The answer as text, unchanged (FC-10 checks it later), and what was set to get it (EC-10, RC-6). */
export type LlmResult =
  | { ok: true; text: string; model: string; params: Record<string, unknown> }
  | LlmFailure;

export type ModelsResult = { ok: true; models: string[] } | LlmFailure;

/** The part of a `Response` this package reads. Declared here: the core packages are checked without the DOM (R-2). */
export interface Fetched {
  ok: boolean;
  status: number;
  text(): Promise<string>;
}
/** The part of an `AbortSignal` this package uses. */
export interface LlmSignal {
  readonly aborted: boolean;
  addEventListener(type: 'abort', listener: () => void, options?: { once?: boolean }): void;
}
/** The `fetch` of the page, or a fake one in a test. The caller brings it, so that this package has no network of its own. */
export type FetchLike = (
  url: string,
  init: { method: string; headers: Record<string, string>; body?: string; signal?: LlmSignal },
) => Promise<Fetched>;

/** How the answer is asked to be JSON, from strict to none (H154, point 2). */
export type ResponseMode = 'json_schema' | 'json_object' | 'none';
const MODES: ResponseMode[] = ['json_schema', 'json_object', 'none'];

export interface LlmOptions {
  /** The address up to the path of the interface, e.g. `/llm/v1` or `http://localhost:11434/v1`. */
  address: string;
  /** Only if the other side needs one. The server of the page has none: the proxy adds it. */
  key?: string;
  fetch: FetchLike;
  signal?: LlmSignal;
  timeoutMs: number;
  /** The mode that worked last for this address and model: the call starts there. */
  mode?: ResponseMode;
  /** Only for `recorded`: the texts it answers with; each call takes the first. */
  answers?: string[];
}

/** A building block of the extension point "LLM-Anbindung" (FC-01). Calls fail as results, never as exceptions. */
export interface LlmBlock extends Block {
  call(request: LlmRequest, options: LlmOptions): Promise<LlmResult>;
  /** The models the other side offers, for the choice and for "Verbindung prüfen". */
  models(options: LlmOptions): Promise<ModelsResult>;
}

export const llms = createRegistry<LlmBlock>('LLM connection');

// What this package uses of the platform, declared like the glue of `@petri/jsonnet`.
declare class AbortController {
  readonly signal: LlmSignal;
  abort(): void;
}
declare function setTimeout(run: () => void, ms: number): unknown;
declare function clearTimeout(timer: unknown): void;

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

/**
 * One exchange with the time limit and the signal of the caller: the status and the text of the answer, or
 * the failure. Whatever goes wrong inside, including a body that breaks off, comes out as a failure.
 */
async function exchange(
  options: LlmOptions,
  url: string,
  init: { method: string; headers: Record<string, string>; body?: string },
): Promise<{ ok: true; status: number; text: string } | LlmFailure> {
  const control = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    control.abort();
  }, options.timeoutMs);
  if (options.signal?.aborted) control.abort();
  options.signal?.addEventListener('abort', () => control.abort(), { once: true });
  try {
    const response = await options.fetch(url, { ...init, signal: control.signal });
    return { ok: true, status: response.status, text: await response.text() };
  } catch (error) {
    if (timedOut) return { ok: false, reason: 'timeout', detail: `${options.timeoutMs} ms` };
    if (options.signal?.aborted) return { ok: false, reason: 'aborted' };
    return { ok: false, reason: 'unreachable', detail: message(error) };
  } finally {
    clearTimeout(timer);
  }
}

/** What a status other than 2xx means, by the rules of H154 (the proxy answers 429 when it is full). */
function failureOf(status: number, body: string): LlmFailure {
  if (status === 401 || status === 403) return { ok: false, reason: 'unauthorized' };
  if (status === 404) return { ok: false, reason: 'notFound' };
  if (status === 429) return { ok: false, reason: 'busy' };
  return { ok: false, reason: 'httpError', detail: `HTTP ${status} ${body.slice(0, 200)}`.trim() };
}

const base = (address: string) => address.replace(/\/+$/, '');
const headers = (options: LlmOptions): Record<string, string> => ({
  'content-type': 'application/json',
  ...(options.key ? { authorization: `Bearer ${options.key}` } : {}),
});

const optionsSchema = Type.Object(
  { address: Type.String(), key: Type.Optional(Type.String()), timeoutMs: Type.Integer({ minimum: 1 }) },
  { additionalProperties: false },
);

llms.register({
  id: 'openai',
  names: { de: 'OpenAI-kompatibel', en: 'OpenAI-compatible' },
  optionsSchema,
  async call(request, options) {
    const url = `${base(options.address)}/chat/completions`;
    // Without a schema in the format the model has to be told it, or the answer is JSON of any shape.
    const told = `${request.user}\n\nAnswer with one JSON document that follows this JSON Schema:\n${JSON.stringify(request.schema)}`;
    // The call starts at the mode that worked last, and goes on to the weaker ones: this makes up to two
    // more calls without being asked, only after a 400 or 422 that rejects the format (deviation from FC-06, H155).
    for (const mode of MODES.slice(MODES.indexOf(options.mode ?? 'json_schema'))) {
      const format =
        mode === 'json_schema'
          ? {
              response_format: {
                type: 'json_schema',
                json_schema: { name: 'answer', schema: request.schema, strict: true },
              },
            }
          : mode === 'json_object'
            ? { response_format: { type: 'json_object' } }
            : {};
      const body = {
        model: request.model,
        messages: [
          { role: 'system', content: request.system },
          { role: 'user', content: mode === 'json_schema' ? request.user : told },
        ],
        stream: false,
        ...format,
      };
      const got = await exchange(options, url, {
        method: 'POST',
        headers: headers(options),
        body: JSON.stringify(body),
      });
      if (!got.ok) return got;
      if ((got.status === 400 || got.status === 422) && mode !== 'none') continue;
      if (got.status < 200 || got.status > 299) return failureOf(got.status, got.text);
      let choice: { message?: { content?: unknown }; finish_reason?: unknown } | undefined;
      let model: unknown;
      try {
        const answer = JSON.parse(got.text) as { choices?: unknown[]; model?: unknown };
        choice = answer.choices?.[0] as typeof choice;
        model = answer.model;
      } catch {
        return { ok: false, reason: 'badResponse', detail: 'the answer is no JSON' };
      }
      if (choice?.finish_reason === 'length') return { ok: false, reason: 'truncated' };
      if (choice?.finish_reason === 'content_filter') return { ok: false, reason: 'refused' };
      if (typeof choice?.message?.content !== 'string')
        return { ok: false, reason: 'badResponse', detail: 'no text in choices[0].message.content' };
      return {
        ok: true,
        text: choice.message.content,
        model: typeof model === 'string' ? model : request.model,
        params: { stream: false, response_format: mode },
      };
    }
    return { ok: false, reason: 'badResponse' };
  },
  async models(options) {
    const got = await exchange(options, `${base(options.address)}/models`, {
      method: 'GET',
      headers: headers(options),
    });
    if (!got.ok) return got;
    if (got.status < 200 || got.status > 299) return failureOf(got.status, got.text);
    try {
      const { data } = JSON.parse(got.text) as { data: { id: unknown }[] };
      return { ok: true, models: data.map((entry) => entry.id).filter((id) => typeof id === 'string') };
    } catch {
      return { ok: false, reason: 'badResponse', detail: 'no list in data' };
    }
  },
});

/** Answers from a fixed list, in turn: for tests (RC-3). It makes no call. */
llms.register({
  id: 'recorded',
  names: { de: 'Aufgezeichnet', en: 'Recorded' },
  optionsSchema,
  async call(request, options) {
    if (options.signal?.aborted) return { ok: false, reason: 'aborted' };
    const text = options.answers?.shift();
    return text === undefined
      ? { ok: false, reason: 'badResponse', detail: 'no recorded answer left' }
      : { ok: true, text, model: request.model, params: {} };
  },
  async models(options) {
    return options.signal?.aborted ? { ok: false, reason: 'aborted' } : { ok: true, models: ['recorded'] };
  },
});

export * from './casedata.ts';
export * from './sidebar.ts';
