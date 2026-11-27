/**
 * The tool's own random generator (FA-27): mulberry32, a 32-bit generator with a 32-bit state.
 * It uses only 32-bit integer arithmetic, so every runtime yields the same sequence for a seed.
 */
export interface Rng {
  /** The complete state. Reading and writing it is how a run steps back. */
  state: number;
  /** The next 32-bit unsigned integer. */
  next(): number;
  /** A uniform integer in [0, n) for 1 <= n <= 2^32, by rejection, so without modulo bias and floats. */
  int(n: number): number;
}

export function createRng(seed: number): Rng {
  const rng: Rng = {
    state: seed >>> 0,
    next() {
      rng.state = (rng.state + 0x6d2b79f5) >>> 0;
      let t = rng.state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return (t ^ (t >>> 14)) >>> 0;
    },
    int(n) {
      if (!Number.isInteger(n) || n < 1 || n > 0x100000000) throw new Error(`cannot draw from ${n} values`);
      const limit = 0x100000000 - (0x100000000 % n);
      let x = rng.next();
      while (x >= limit) x = rng.next();
      return x % n;
    },
  };
  return rng;
}
