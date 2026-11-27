import type { Net } from '@petri/model';
import { describe, expect, it } from 'vitest';
import type { CheckBlock } from './index.ts';

/** Contract test of the extension point "check". Every check block passes it, for any net. */
export function checkContract(block: CheckBlock, net: Net): void {
  describe(`check contract: ${block.id} on ${net.id}`, () => {
    it('registers with an id, names in both languages and an options schema', () => {
      expect(block.id).toMatch(/^[a-z-]+$/);
      expect(block.names.de).toMatch(/\S/);
      expect(block.names.en).toMatch(/\S/);
      expect(block.optionsSchema).toBeTypeOf('object');
    });

    it('reports findings with rule, severity, elements of the net and a sentence in both languages', () => {
      const ids = [...net.places, ...net.transitions].map((node) => node.id);
      for (const finding of block.run(net, {} as never)) {
        expect(finding.rule.startsWith(`${block.id}/`)).toBe(true);
        expect(['error', 'warning', 'note']).toContain(finding.severity);
        // An arc may name an end that is no node of the net; that is what the finding is about.
        if (!finding.rule.startsWith('wellformed/arc'))
          expect(ids).toEqual(expect.arrayContaining(finding.elements));
        expect(finding.message.de).toMatch(/\S/);
        expect(finding.message.en).toMatch(/\S/);
      }
    });

    it('reports the same findings for the same net', () => {
      expect(block.run(net, {} as never)).toEqual(block.run(net, {} as never));
    });
  });
}
