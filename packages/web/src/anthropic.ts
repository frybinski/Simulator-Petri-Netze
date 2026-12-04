import { type LlmFailure, type LlmOptions, llms } from '@petri/copilot';
import Type from 'typebox';

/** More than any answer of ours needs, and the least the answer can be cut short at without a reason. */
const MAX_TOKENS = 16_000;

/** The SDK is a chunk of its own: the page loads it when the cloud route is used first. */
async function clientFor(options: LlmOptions) {
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  const client = new Anthropic({
    apiKey: options.key,
    baseURL: options.address,
    // The key is the user's own and stays in the page (RC-2); the SDK refuses a browser without this.
    dangerouslyAllowBrowser: true,
    fetch: options.fetch as unknown as typeof fetch,
    timeout: options.timeoutMs,
    // No second call by itself (FC-06).
    maxRetries: 0,
  });
  return { Anthropic, client };
}

/** What a typed error of the SDK means, the most specific class first. */
function failureOf(
  Anthropic: Awaited<ReturnType<typeof clientFor>>['Anthropic'],
  error: unknown,
): LlmFailure {
  const detail = error instanceof Error ? error.message.slice(0, 300) : String(error);
  if (error instanceof Anthropic.APIUserAbortError) return { ok: false, reason: 'aborted' };
  if (error instanceof Anthropic.APIConnectionTimeoutError) return { ok: false, reason: 'timeout' };
  if (error instanceof Anthropic.APIConnectionError) return { ok: false, reason: 'unreachable', detail };
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError)
    return { ok: false, reason: 'unauthorized' };
  if (error instanceof Anthropic.NotFoundError) return { ok: false, reason: 'notFound' };
  if (error instanceof Anthropic.RateLimitError) return { ok: false, reason: 'busy' };
  if (error instanceof Anthropic.APIError)
    return { ok: false, reason: 'httpError', detail: `HTTP ${error.status} ${detail}` };
  return { ok: false, reason: 'badResponse', detail };
}

/** The cloud: the Messages API of Anthropic through its SDK, with the answer as JSON by `output_config.format`. */
llms.register({
  id: 'anthropic',
  names: { de: 'Anthropic (Cloud)', en: 'Anthropic (cloud)' },
  optionsSchema: Type.Object(
    { address: Type.String(), key: Type.Optional(Type.String()), timeoutMs: Type.Integer({ minimum: 1 }) },
    { additionalProperties: false },
  ),
  async call(request, options) {
    const { Anthropic, client } = await clientFor(options);
    try {
      const message = await client.messages.create(
        {
          model: request.model,
          max_tokens: MAX_TOKENS,
          system: request.system,
          messages: [{ role: 'user', content: request.user }],
          output_config: {
            format: { type: 'json_schema', schema: request.schema as Record<string, unknown> },
          },
        },
        { signal: options.signal as AbortSignal | undefined },
      );
      if (message.stop_reason === 'refusal')
        return { ok: false, reason: 'refused', detail: message.stop_details?.category ?? undefined };
      if (message.stop_reason === 'max_tokens') return { ok: false, reason: 'truncated' };
      const text = message.content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('');
      if (text === '') return { ok: false, reason: 'badResponse', detail: 'no text in the answer' };
      return {
        ok: true,
        text,
        model: message.model,
        params: { max_tokens: MAX_TOKENS, output_config: 'json_schema' },
      };
    } catch (error) {
      return failureOf(Anthropic, error);
    }
  },
  async models(options) {
    const { Anthropic, client } = await clientFor(options);
    try {
      const page = await client.models.list(
        { limit: 100 },
        { signal: options.signal as AbortSignal | undefined },
      );
      return { ok: true, models: page.data.map((model) => model.id) };
    } catch (error) {
      return failureOf(Anthropic, error);
    }
  },
});
