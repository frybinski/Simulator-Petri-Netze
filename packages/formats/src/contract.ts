import { type Net, normalizeNet } from '@petri/model';
import { describe, expect, it } from 'vitest';
import { type FormatBlock, FormatError } from './format.ts';

/** A net that every format can carry. */
const net: Net = normalizeNet({
  id: 'contract',
  places: [
    { id: 'p_a', label: 'Start', kind: 'start', initialTokens: 0 },
    { id: 'p_b', kind: 'place', initialTokens: 0 },
    { id: 'p_c', label: "End & 'done' <ok>", kind: 'end', initialTokens: 0 },
  ],
  transitions: [{ id: 't_1', label: 'Work' }, { id: 't_2' }],
  arcs: [
    { source: 'p_a', target: 't_1', weight: 1 },
    { source: 't_1', target: 'p_b', weight: 1 },
    { source: 'p_b', target: 't_2', weight: 1 },
    { source: 't_2', target: 'p_c', weight: 1 },
  ],
});

/**
 * Contract test of the extension point "format". Every format block passes it, on the net above or on a
 * sample of its own if it carries only nets of another kind.
 */
export function formatContract(block: FormatBlock, sample: Net = net): void {
  describe(`format contract: ${block.id}`, () => {
    it('registers with an id, names in both languages, an options schema and file extensions', () => {
      expect(block.id).toMatch(/\S/);
      expect(block.names.de).toMatch(/\S/);
      expect(block.names.en).toMatch(/\S/);
      expect(block.optionsSchema).toBeTypeOf('object');
      for (const extension of block.extensions) expect(extension).toMatch(/^\.[a-z0-9]+$/);
    });

    it('reads back the net it wrote', () => {
      expect(block.read(block.write(sample), sample.id)).toEqual(sample);
    });

    it('writes the same text for the same net', () => {
      expect(block.write(sample)).toBe(block.write({ ...sample, places: [...sample.places].reverse() }));
    });

    it('rejects a file that is not a net with a FormatError', () => {
      expect(() => block.read('this is not a net', 'x')).toThrow(FormatError);
    });
  });
}
