import { describe, expect, it } from 'vitest';
import type { PolicyBlock } from './policies.ts';
import { createRng } from './rng.ts';

/** Contract test of the extension point "policy". Every policy block passes it with its default options. */
export function policyContract(block: PolicyBlock): void {
  describe(`policy contract: ${block.id}`, () => {
    const transitions = ['t_a', 't_b', 't_c'];
    const enabled = Object.freeze(['t_a', 't_c']);

    it('registers with an id, names in both languages and an options schema', () => {
      expect(block.id).toMatch(/\S/);
      expect(block.names.de).toMatch(/\S/);
      expect(block.names.en).toMatch(/\S/);
      expect(block.optionsSchema).toBeTypeOf('object');
    });

    it('chooses an enabled transition or leaves the choice to the caller', () => {
      const policy = block.create({} as never, transitions);
      const rng = createRng(7);
      for (let i = 0; i < 50; i++) expect([...enabled, undefined]).toContain(policy(enabled, rng));
    });

    it('makes the same choices for the same seed', () => {
      const choices = (seed: number) => {
        const policy = block.create({} as never, transitions);
        const rng = createRng(seed);
        return Array.from({ length: 50 }, () => policy(enabled, rng));
      };
      expect(choices(3)).toEqual(choices(3));
    });
  });
}
