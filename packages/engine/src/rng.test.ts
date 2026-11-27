import { expect, it } from 'vitest';
import { createRng } from './index.ts';

it('yields the documented sequence of mulberry32', () => {
  const first = (seed: number) => {
    const rng = createRng(seed);
    return [rng.next(), rng.next(), rng.next(), rng.next()];
  };
  expect(first(0)).toEqual([1144304738, 1416247, 958946056, 627933444]);
  expect(first(1)).toEqual([2693262067, 11749833, 2265367787, 4213581821]);
  expect(first(4294967295)).toEqual([3850105811, 813802916, 3073704848, 4054706436]);
});

it('draws whole numbers in the range, each of them', () => {
  const rng = createRng(42);
  const seen = new Set(Array.from({ length: 200 }, () => rng.int(5)));
  expect([...seen].sort()).toEqual([0, 1, 2, 3, 4]);
  expect(rng.int(1)).toBe(0);
  expect(() => rng.int(0)).toThrow();
});

it('continues from a restored state', () => {
  const rng = createRng(9);
  rng.next();
  const state = rng.state;
  const next = [rng.next(), rng.int(10)];
  rng.state = state;
  expect([rng.next(), rng.int(10)]).toEqual(next);
});
