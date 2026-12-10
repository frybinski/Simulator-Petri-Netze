import type { Stat, Summary } from './outcome.ts';

/** A variant counts as different from the base when its mean time differs by at least this share of the base's. */
export const SAME_BELOW = 0.03;

/** What the verdicts are about: the mean throughput time, or the time to the end where a scenario has no such time. */
export type Measure = 'cycle' | 'time';

/**
 * Whether a mean lies inside the span of the base's runs. Then another run of the base could have given it:
 * the difference is told as a number and not called better or worse. Never with one run, which has no span.
 */
export const inSpan = (base: Stat, mean: number): boolean =>
  base.low < base.high && mean >= base.low && mean <= base.high;

export interface Verdict {
  name: string;
  kind: 'shorter' | 'longer' | 'same';
  /** The change as a share of the base: -0.37 is 37 % shorter. */
  change: number;
  /** The mean of the variant. */
  mean: number;
  /** Shorter or longer, but inside the span of the base's runs (`inSpan`). */
  within: boolean;
}

export interface Findings {
  measure: Measure;
  /** The mean of the base. */
  base: number;
  /** The variant with the largest improvement that reaches `SAME_BELOW` and lies outside the span of the base. */
  best?: Verdict;
  /** The other variants, in the order they were given. */
  others: Verdict[];
}

/**
 * What the figures of the scenarios say about the time of a case, in verdicts: which variant shortens it the
 * most, and what the others do. Variants without figures (their runs did not end) are left out. None without a
 * base or without a variant. The measure is the mean throughput time if every scenario has one, else the time
 * to the end. Pure.
 */
export function findingsOf(
  base: Summary | undefined,
  variants: { name: string; summary?: Summary }[],
): Findings | undefined {
  const present = variants.flatMap(({ name, summary }) => (summary ? [{ name, summary }] : []));
  if (!base || present.length === 0) return undefined;
  const measure: Measure = base.cycle && present.every((v) => v.summary.cycle) ? 'cycle' : 'time';
  const stat = (s: Summary) => (measure === 'cycle' ? (s.cycle as Stat) : s.time);
  const from = stat(base).mean;
  const verdicts = present.map(({ name, summary }): Verdict => {
    const to = stat(summary).mean;
    // A base of nothing cannot be shortened; a variant that takes longer is longer by all of it.
    const change = from === 0 ? (to === 0 ? 0 : 1) : (to - from) / from;
    const kind = change <= -SAME_BELOW ? 'shorter' : change >= SAME_BELOW ? 'longer' : 'same';
    return { name, mean: to, change, kind, within: kind !== 'same' && inSpan(stat(base), to) };
  });
  const best = verdicts
    .filter((v) => v.kind === 'shorter' && !v.within)
    .reduce<Verdict | undefined>((a, b) => (a && a.change <= b.change ? a : b), undefined);
  return { measure, base: from, ...(best && { best }), others: verdicts.filter((v) => v !== best) };
}
