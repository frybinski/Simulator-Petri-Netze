import type { Net } from '@petri/model';
import { describe, expect, it } from 'vitest';
import { addTokens, type KernelBlock, nonEmpty, removeTokens, type Tokens } from './index.ts';

/**
 * Contract test of the extension point "kernel". Every kernel block passes it.
 * `net` is a net the kernel can run in which at least one transition is enabled initially. `empty` is a
 * place without tokens as the kernel represents it.
 */
export function kernelContract(block: KernelBlock, net: Net, empty: Tokens = 0): void {
  describe(`kernel contract: ${block.id}`, () => {
    const enabled = () => {
      const kernel = block.create(net);
      const transition = kernel.transitions().find((t) => kernel.isEnabled(t));
      if (transition === undefined) throw new Error('the contract net needs an enabled transition');
      return { kernel, transition };
    };

    it('registers with an id, names in both languages and an options schema', () => {
      expect(block.id).toMatch(/\S/);
      expect(block.names.de).toMatch(/\S/);
      expect(block.names.en).toMatch(/\S/);
      expect(block.optionsSchema).toBeTypeOf('object');
    });

    it('lists places and transitions in ascending order', () => {
      const kernel = block.create(net);
      expect(kernel.places()).toEqual(net.places.map((p) => p.id).sort());
      expect(kernel.transitions()).toEqual(net.transitions.map((t) => t.id).sort());
    });

    it('offers bindings exactly for enabled transitions', () => {
      const kernel = block.create(net);
      for (const t of kernel.transitions()) expect(kernel.bindings(t).length > 0).toBe(kernel.isEnabled(t));
    });

    it('fires atomically and reports the moved tokens', () => {
      const { kernel, transition } = enabled();
      const before = kernel.marking();
      const { consumed, produced } = kernel.fire(transition, kernel.bindings(transition)[0]);
      const expected = { ...before };
      for (const [p, tokens] of Object.entries(consumed)) expected[p] = removeTokens(expected[p], tokens);
      for (const [p, tokens] of Object.entries(produced)) expected[p] = addTokens(expected[p], tokens);
      expect(nonEmpty(kernel.marking())).toEqual(nonEmpty(expected));
    });

    it('refuses to fire a transition that is not enabled', () => {
      const kernel = block.create(net);
      for (const p of kernel.places()) kernel.setMarking(p, empty);
      const blocked = kernel.transitions().find((t) => !kernel.isEnabled(t));
      if (blocked !== undefined) expect(() => kernel.fire(blocked, undefined)).toThrow();
    });

    it('sets the marking of a place from outside', () => {
      const kernel = block.create(net);
      const place = kernel.places()[0];
      kernel.setMarking(place, empty);
      expect(nonEmpty(kernel.marking())[place]).toBeUndefined();
      expect(() => kernel.setMarking('no such place', empty)).toThrow();
    });

    it('restores a snapshot', () => {
      const { kernel, transition } = enabled();
      const snapshot = kernel.snapshot();
      const before = kernel.marking();
      kernel.fire(transition, kernel.bindings(transition)[0]);
      kernel.restore(snapshot);
      expect(kernel.marking()).toEqual(before);
      expect(kernel.isEnabled(transition)).toBe(true);
    });

    it('names its wake-up times', () => {
      expect(Array.isArray(block.create(net).wakeTimes())).toBe(true);
    });
  });
}
