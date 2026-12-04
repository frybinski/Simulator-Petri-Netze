import { describe, expect, it } from 'vitest';
import { type LlmBlock, type LlmOptions, type LlmRequest, REASONS } from './index.ts';

const request: LlmRequest = {
  system: 'You answer with JSON.',
  user: 'Say hello.',
  schema: { type: 'object', properties: { hello: { type: 'string' } }, required: ['hello'] },
  model: 'test-model',
};

/**
 * Contract test of the extension point "LLM-Anbindung". `options` are the ones that make the block answer
 * with `{"hello":"world"}` and list models; a block that needs a fake `fetch` brings it in them.
 */
export function llmContract(block: LlmBlock, options: () => LlmOptions): void {
  describe(`LLM connection contract: ${block.id}`, () => {
    it('registers with an id, names in both languages and an options schema', () => {
      expect(block.id).toMatch(/\S/);
      expect(block.names.de).toMatch(/\S/);
      expect(block.names.en).toMatch(/\S/);
      expect(block.optionsSchema).toBeTypeOf('object');
    });

    it('answers with text, the model and what was set', async () => {
      const result = await block.call(request, options());
      expect(result).toMatchObject({ ok: true, text: '{"hello":"world"}' });
      if (result.ok) {
        expect(result.model).toMatch(/\S/);
        expect(result.params).toBeTypeOf('object');
      }
    });

    it('lists models as texts', async () => {
      const result = await block.models(options());
      expect(result.ok).toBe(true);
      if (result.ok) for (const model of result.models) expect(model).toBeTypeOf('string');
    });

    it('fails as a result with a known reason, and never throws', async () => {
      const aborted = { aborted: true, addEventListener() {} };
      for (const result of [
        await block.call(request, { ...options(), signal: aborted }),
        await block.models({ ...options(), signal: aborted }),
      ]) {
        expect(result.ok).toBe(false);
        if (!result.ok) expect(REASONS).toContain(result.reason);
      }
    });
  });
}
