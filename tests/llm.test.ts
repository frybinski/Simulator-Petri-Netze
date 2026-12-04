import { type Fetched, type FetchLike, type LlmOptions, llms } from '@petri/copilot';
import { llmContract } from '@petri/copilot/contract';
import '@petri/web';
import { describe, expect, it } from 'vitest';

// The answers of the servers below are written by hand after the interfaces of the providers (H154, H152);
// no call to a real server was made (EC-14).
type Json = ReturnType<typeof JSON.parse>;
const request = { system: 'sys', user: 'usr', schema: { type: 'object' }, model: 'm1' };
const answer = (content: string, finish = 'stop') =>
  JSON.stringify({
    model: 'm1-x',
    choices: [{ message: { role: 'assistant', content }, finish_reason: finish }],
  });

interface Call {
  url: string;
  headers: Record<string, string>;
  body?: Json;
}
/** A fake `fetch`: replies in turn (the last one repeats), and records what was asked. A reply `hang` waits for the signal. */
function fake(...replies: ({ status: number; body: string } | 'hang' | 'throw')[]) {
  const calls: Call[] = [];
  const fetch: FetchLike = (url, init) => {
    calls.push({ url, headers: init.headers, body: init.body ? JSON.parse(init.body) : undefined });
    const reply = replies[Math.min(calls.length, replies.length) - 1];
    if (init.signal?.aborted) return Promise.reject(new Error('aborted'));
    if (reply === 'throw') return Promise.reject(new TypeError('Failed to fetch'));
    if (reply === 'hang')
      return new Promise<Fetched>((_, reject) => {
        const stop = () => reject(new Error('aborted'));
        if (init.signal?.aborted) stop();
        init.signal?.addEventListener('abort', stop);
      });
    return Promise.resolve({ ok: reply.status < 300, status: reply.status, text: async () => reply.body });
  };
  return { fetch, calls };
}
const ok = (content = '{"hello":"world"}') => ({ status: 200, body: answer(content) });
const optionsFor = (fetch: FetchLike, more: Partial<LlmOptions> = {}): LlmOptions => ({
  address: '/llm/v1',
  fetch,
  timeoutMs: 5000,
  ...more,
});

llmContract(llms.get('recorded'), () => optionsFor(fake().fetch, { answers: ['{"hello":"world"}'] }));
llmContract(llms.get('openai'), () =>
  optionsFor((url, init) =>
    fake(
      url.endsWith('/models') ? { status: 200, body: JSON.stringify({ data: [{ id: 'm1' }] }) } : ok(),
    ).fetch(url, init),
  ),
);

describe('openai: the request', () => {
  const openai = llms.get('openai');

  it('posts to the chat route of the address, without a key header for the server', async () => {
    const f = fake(ok());
    const result = await openai.call(request, optionsFor(f.fetch, { address: '/llm/v1/' }));
    expect(result).toEqual({
      ok: true,
      text: '{"hello":"world"}',
      model: 'm1-x',
      params: { stream: false, response_format: 'json_schema' },
    });
    expect(f.calls).toHaveLength(1);
    expect(f.calls[0].url).toBe('/llm/v1/chat/completions');
    expect(f.calls[0].headers).toEqual({ 'content-type': 'application/json' });
    expect(f.calls[0].body).toEqual({
      model: 'm1',
      messages: [
        { role: 'system', content: 'sys' },
        { role: 'user', content: 'usr' },
      ],
      stream: false,
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'answer', schema: { type: 'object' }, strict: true },
      },
    });
  });

  it('sends the key as a bearer token only if there is one', async () => {
    const f = fake(ok());
    await openai.call(request, optionsFor(f.fetch, { address: 'http://localhost:11434/v1', key: 'k-123' }));
    expect(f.calls[0].url).toBe('http://localhost:11434/v1/chat/completions');
    expect(f.calls[0].headers.authorization).toBe('Bearer k-123');
  });

  it('lists the models from GET /models', async () => {
    const f = fake({ status: 200, body: JSON.stringify({ data: [{ id: 'a' }, { id: 'b' }] }) });
    expect(await openai.models(optionsFor(f.fetch))).toEqual({ ok: true, models: ['a', 'b'] });
    expect(f.calls[0]).toMatchObject({ url: '/llm/v1/models', body: undefined });
  });
});

describe('openai: the format of the answer (H154, point 2)', () => {
  const openai = llms.get('openai');
  const reject = { status: 400, body: '{"error":"response_format"}' };

  it('goes from json_schema to json_object to none on 400 or 422, and says what worked', async () => {
    const f = fake(reject, { status: 422, body: '' }, ok());
    const result = await openai.call(request, optionsFor(f.fetch));
    expect(result).toMatchObject({ ok: true, params: { response_format: 'none' } });
    expect(f.calls.map((c) => c.body.response_format)).toEqual([
      expect.objectContaining({ type: 'json_schema' }),
      { type: 'json_object' },
      undefined,
    ]);
    // Without the schema in the format the model is told it in the text.
    expect(f.calls[1].body.messages[1].content).toContain('JSON Schema');
    expect(f.calls[0].body.messages[1].content).toBe('usr');
  });

  it('starts at the mode that worked before', async () => {
    const f = fake(ok());
    await openai.call(request, optionsFor(f.fetch, { mode: 'json_object' }));
    expect(f.calls).toHaveLength(1);
    expect(f.calls[0].body.response_format).toEqual({ type: 'json_object' });
  });

  it('gives up with the status if even the last mode is rejected', async () => {
    const f = fake(reject);
    const result = await openai.call(request, optionsFor(f.fetch));
    expect(f.calls).toHaveLength(3);
    expect(result).toMatchObject({
      ok: false,
      reason: 'httpError',
      detail: expect.stringContaining('HTTP 400'),
    });
  });

  it('does not try another format after a 500', async () => {
    const f = fake({ status: 500, body: 'boom' });
    expect(await openai.call(request, optionsFor(f.fetch))).toMatchObject({ ok: false, reason: 'httpError' });
    expect(f.calls).toHaveLength(1);
  });
});

describe('openai: failures (FC-06)', () => {
  const openai = llms.get('openai');
  const reason = async (...replies: Parameters<typeof fake>) =>
    (await openai.call(request, optionsFor(fake(...replies).fetch))) as { reason: string };

  it('maps the status and the end of the answer to a reason, with one call each', async () => {
    expect(await reason({ status: 401, body: '' })).toMatchObject({ reason: 'unauthorized' });
    expect(await reason({ status: 403, body: '' })).toMatchObject({ reason: 'unauthorized' });
    expect(await reason({ status: 404, body: '' })).toMatchObject({ reason: 'notFound' });
    expect(await reason({ status: 429, body: '' })).toMatchObject({ reason: 'busy' });
    expect(await reason({ status: 502, body: '' })).toMatchObject({ reason: 'httpError' });
    expect(await reason({ status: 200, body: answer('{"a":', 'length') })).toMatchObject({
      reason: 'truncated',
    });
    expect(await reason({ status: 200, body: 'no json' })).toMatchObject({ reason: 'badResponse' });
    expect(await reason({ status: 200, body: '{"choices":[]}' })).toMatchObject({ reason: 'badResponse' });
    expect(await reason('throw')).toMatchObject({ reason: 'unreachable' });
  });

  it('stops at a signal, and at the time limit', async () => {
    const control = new AbortController();
    const waiting = openai.call(request, optionsFor(fake('hang').fetch, { signal: control.signal }));
    control.abort();
    expect(await waiting).toEqual({ ok: false, reason: 'aborted' });
    expect(await openai.call(request, optionsFor(fake('hang').fetch, { timeoutMs: 20 }))).toMatchObject({
      ok: false,
      reason: 'timeout',
    });
  });
});

describe('recorded', () => {
  it('answers from its list in turn, then says there is none', async () => {
    const recorded = llms.get('recorded');
    const options = optionsFor(fake().fetch, { answers: ['a', 'b'] });
    expect(await recorded.call(request, options)).toMatchObject({ ok: true, text: 'a' });
    expect(await recorded.call(request, options)).toMatchObject({ ok: true, text: 'b' });
    expect(await recorded.call(request, options)).toMatchObject({ ok: false, reason: 'badResponse' });
  });
});

describe('anthropic through the SDK (the cloud)', () => {
  const anthropic = llms.get('anthropic');
  const message = (more: object = {}) =>
    JSON.stringify({
      id: 'msg_1',
      type: 'message',
      role: 'assistant',
      model: 'claude-x',
      content: [{ type: 'text', text: '{"hello":"world"}' }],
      stop_reason: 'end_turn',
      stop_sequence: null,
      stop_details: null,
      usage: { input_tokens: 1, output_tokens: 1 },
      ...more,
    });
  /** The SDK needs a real `Response`; the fake wraps the reply in one. */
  const cloud = (...replies: { status: number; body: string }[]) => {
    const calls: { url: string; headers: Headers; body?: Json }[] = [];
    const fetch = (async (
      url: string,
      init: { headers: HeadersInit; body?: string; signal: AbortSignal },
    ) => {
      calls.push({
        url,
        headers: new Headers(init.headers),
        body: init.body ? JSON.parse(init.body) : undefined,
      });
      const reply = replies[Math.min(calls.length, replies.length) - 1];
      return new Response(reply.body, {
        status: reply.status,
        headers: { 'content-type': 'application/json' },
      });
    }) as unknown as FetchLike;
    return { fetch, calls };
  };
  const options = (fetch: FetchLike): LlmOptions => ({
    address: 'https://api.anthropic.com',
    key: 'sk-ant-test',
    fetch,
    timeoutMs: 5000,
  });

  llmContract(anthropic, () => {
    const c = cloud({ status: 200, body: message() });
    return options(c.fetch);
  });

  it('asks for JSON by output_config.format, sets nothing else, and sends the browser header', async () => {
    const c = cloud({ status: 200, body: message() });
    const result = await anthropic.call(request, options(c.fetch));
    expect(result).toEqual({
      ok: true,
      text: '{"hello":"world"}',
      model: 'claude-x',
      params: { max_tokens: 16000, output_config: 'json_schema' },
    });
    expect(c.calls).toHaveLength(1);
    expect(c.calls[0].url).toBe('https://api.anthropic.com/v1/messages');
    expect(c.calls[0].headers.get('anthropic-dangerous-direct-browser-access')).toBe('true');
    expect(c.calls[0].headers.get('authorization')).toBe('Bearer sk-ant-test');
    expect(c.calls[0].body).toEqual({
      model: 'm1',
      max_tokens: 16000,
      system: 'sys',
      messages: [{ role: 'user', content: 'usr' }],
      output_config: { format: { type: 'json_schema', schema: { type: 'object' } } },
    });
    expect(c.calls[0].body).not.toHaveProperty('temperature');
  });

  it('maps a refusal, a cut-off answer and the errors of the SDK to reasons, without a second call', async () => {
    const reason = async (status: number, body: string) => {
      const c = cloud({ status, body });
      const result = await anthropic.call(request, options(c.fetch));
      expect(c.calls).toHaveLength(1);
      return result;
    };
    expect(
      await reason(
        200,
        message({ stop_reason: 'refusal', stop_details: { type: 'refusal', category: 'cyber' } }),
      ),
    ).toEqual({
      ok: false,
      reason: 'refused',
      detail: 'cyber',
    });
    expect(await reason(200, message({ stop_reason: 'max_tokens' }))).toMatchObject({ reason: 'truncated' });
    expect(await reason(200, message({ content: [] }))).toMatchObject({ reason: 'badResponse' });
    expect(
      await reason(401, '{"type":"error","error":{"type":"authentication_error","message":"x"}}'),
    ).toMatchObject({ reason: 'unauthorized' });
    expect(await reason(404, '{}')).toMatchObject({ reason: 'notFound' });
    expect(await reason(429, '{}')).toMatchObject({ reason: 'busy' });
    expect(await reason(500, '{}')).toMatchObject({
      reason: 'httpError',
      detail: expect.stringContaining('HTTP 500'),
    });
  });

  it('reports a failed connection, a time limit and an abort', async () => {
    const down = (async () => {
      throw new TypeError('Failed to fetch');
    }) as unknown as FetchLike;
    expect(await anthropic.call(request, options(down))).toMatchObject({ ok: false, reason: 'unreachable' });
    const slow = ((_: string, init: { headers: HeadersInit; body?: string; signal: AbortSignal }) =>
      new Promise((_, reject) =>
        init.signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))),
      )) as unknown as FetchLike;
    expect(await anthropic.call(request, { ...options(slow), timeoutMs: 30 })).toMatchObject({
      reason: 'timeout',
    });
    const control = new AbortController();
    const waiting = anthropic.call(request, { ...options(slow), signal: control.signal });
    setTimeout(() => control.abort(), 20);
    expect(await waiting).toEqual({ ok: false, reason: 'aborted' });
  });

  it('lists models', async () => {
    const c = cloud({
      status: 200,
      body: JSON.stringify({
        data: [{ id: 'claude-a', type: 'model' }],
        has_more: false,
        first_id: 'claude-a',
        last_id: 'claude-a',
      }),
    });
    expect(await anthropic.models(options(c.fetch))).toEqual({ ok: true, models: ['claude-a'] });
    expect(c.calls[0].url).toContain('https://api.anthropic.com/v1/models');
  });
});
