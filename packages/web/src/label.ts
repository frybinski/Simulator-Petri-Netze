import type { Texts } from './texts.ts';

/** An assumption as a person says it: its kind, and for a number of a thing or a duration the name of the thing. */
export const assumptionLabel = (t: Texts, { kind, name }: { kind: string; name: string }): string =>
  `${t.assumptionKinds[kind as keyof typeof t.assumptionKinds]}${
    kind === 'count' || kind === 'delay' || kind === 'power' ? ` ${name}` : ''
  }`;
