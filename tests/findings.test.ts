import '@petri/kernel-pt';
import {
  type AppState,
  createApp,
  enrichmentFromInterview,
  figuresOfRuns,
  findingsOf,
  interviewConversion,
  type Summary,
  scenariosOf,
  summarize,
} from '@petri/commands';
import { prepareJsonKernel } from '@petri/kernel-json';
import type { Net } from '@petri/model';
import type { Scenario } from '@petri/scenario';
import { describe, expect, it } from 'vitest';
import { commandsFor } from '../packages/web/src/store.ts';
import { complaintsInterview } from './complaints.ts';
import { jsonnetWasm, readExample } from './examples.ts';

await prepareJsonKernel(jsonnetWasm());

/** The summary of one run with the given mean throughput time (and time to the end). */
const of = (cycle: number | undefined, time = 100) =>
  summarize([
    { reason: 'completed', time, use: {}, waiting: {}, ...(cycle === undefined ? {} : { cycle }) },
  ]) as Summary;

describe('the verdicts behind the sentence of findings', () => {
  it('names the variant that shortens the throughput time the most, and says what the others do', () => {
    const f = findingsOf(of(100), [
      { name: 'A', summary: of(80) },
      { name: 'B', summary: of(63) },
      { name: 'C', summary: of(101) },
      { name: 'D', summary: of(130) },
    ]);
    expect(f?.measure).toBe('cycle');
    expect(f?.base).toBe(100);
    expect(f?.best).toMatchObject({ name: 'B', kind: 'shorter', mean: 63 });
    expect(f?.best?.change).toBeCloseTo(-0.37);
    expect(f?.others.map((v) => [v.name, v.kind])).toEqual([
      ['A', 'shorter'],
      ['C', 'same'],
      ['D', 'longer'],
    ]);
  });

  it('counts a change of less than 3 % as no change, in both directions, and 3 % itself as a change', () => {
    const kinds = (to: number) => findingsOf(of(100), [{ name: 'V', summary: of(to) }]);
    expect(kinds(98)?.others[0].kind).toBe('same');
    expect(kinds(102)?.others[0].kind).toBe('same');
    expect(kinds(97)?.best?.name).toBe('V');
    expect(kinds(103)?.others[0].kind).toBe('longer');
  });

  it('has no best variant where none improves by 3 %, and keeps the order of the others', () => {
    const f = findingsOf(of(100), [
      { name: 'A', summary: of(150) },
      { name: 'B', summary: of(99) },
    ]);
    expect(f?.best).toBeUndefined();
    expect(f?.others.map((v) => [v.name, v.kind])).toEqual([
      ['A', 'longer'],
      ['B', 'same'],
    ]);
  });

  it('takes the first of two variants that shorten it equally', () => {
    const f = findingsOf(of(100), [
      { name: 'A', summary: of(50) },
      { name: 'B', summary: of(50) },
    ]);
    expect(f?.best?.name).toBe('A');
    expect(f?.others.map((v) => v.name)).toEqual(['B']);
  });

  it('turns to the time to the end where a scenario has no throughput time, and leaves out a variant that did not end', () => {
    const f = findingsOf(of(100, 200), [
      { name: 'A', summary: of(undefined, 100) },
      { name: 'B', summary: undefined },
    ]);
    expect(f).toMatchObject({ measure: 'time', base: 200, best: { name: 'A', mean: 100 }, others: [] });
    expect(findingsOf(undefined, [{ name: 'A', summary: of(1) }])).toBeUndefined();
    expect(findingsOf(of(1), [])).toBeUndefined();
    expect(findingsOf(of(1), [{ name: 'B', summary: undefined }])).toBeUndefined();
  });

  it('does not make a finding of a difference inside the span of the runs of the base', () => {
    const runs = (cycles: number[]) =>
      summarize(
        cycles.map((cycle) => ({ reason: 'completed' as const, time: 100, use: {}, waiting: {}, cycle })),
      ) as Summary;
    // Mean 100; of ten runs the span is the 1st to the 9th value: 60 to 130.
    const base = runs([60, 70, 80, 90, 100, 100, 110, 120, 130, 140]);
    const inside = { name: 'A', summary: runs(Array.from({ length: 10 }, () => 85)) };
    const outside = { name: 'B', summary: runs(Array.from({ length: 10 }, () => 50)) };
    const f = findingsOf(base, [inside, outside]);
    expect(f?.best).toMatchObject({ name: 'B', kind: 'shorter', within: false });
    expect(f?.others).toMatchObject([{ name: 'A', kind: 'shorter', within: true }]);
    // Alone, the variant inside the span is shorter by 15 % and still no finding.
    const g = findingsOf(base, [inside]);
    expect(g?.best).toBeUndefined();
    expect(g?.others).toMatchObject([{ name: 'A', kind: 'shorter', within: true }]);
    // One run has no span: every difference of 3 % counts.
    expect(findingsOf(of(100), [{ name: 'A', summary: of(85) }])?.best).toMatchObject({ within: false });
  });

  it('cannot shorten a base of nothing', () => {
    const f = findingsOf(of(0), [
      { name: 'A', summary: of(0) },
      { name: 'B', summary: of(5) },
    ]);
    expect(f?.others.map((v) => v.kind)).toEqual(['same', 'longer']);
  });
});

/** Runs of every scenario of the state, summarised, and the verdicts that follow. */
function verdicts(state: AppState, runs: number) {
  const net = state.net as Net;
  const all = scenariosOf(state);
  const sums = all.map((x) => summarize(figuresOfRuns(net, x.scenario, runs)));
  return findingsOf(
    sums[0],
    all.slice(1).map((x, i) => ({ name: x.name as string, summary: sums[i + 1] })),
  );
}

function opened(files: string[]) {
  const app = createApp();
  const run = (name: string, args?: unknown) => app.dispatch({ name, args });
  for (const file of files) for (const command of commandsFor(file, readExample(file))) app.dispatch(command);
  return { run, state: (): AppState => app.getState() };
}

describe('the verdicts from computed runs, in two areas (Z-4)', () => {
  it('print shop: a third printer does not take longer, double load takes longer', () => {
    const x = opened([
      'druckfertigung.wfn',
      'druckfertigung.scenario.json',
      'druckfertigung.language.json',
      'druckfertigung.mapping.json',
      'druckfertigung.interview.json',
    ]);
    const { interview, net, scenario } = x.state();
    const enrichment = enrichmentFromInterview(
      interview as NonNullable<typeof interview>,
      net as Net,
      scenario as Scenario,
      x.state(),
    );
    x.run('change.confirm', { id: x.run('change.propose', { target: 'net', content: enrichment }) });
    const f = verdicts(x.state(), 5);
    expect(f?.measure).toBe('cycle');
    const kinds = Object.fromEntries(
      [...(f?.best ? [f.best] : []), ...(f?.others ?? [])].map((v) => [v.name, v.kind]),
    );
    expect(kinds['Doppelte Last']).toBe('longer');
    expect(kinds['Dritter Drucker']).not.toBe('longer');
    // The same inputs give the same verdicts.
    expect(verdicts(x.state(), 5)).toEqual(f);
  }, 60_000);

  it('complaints: a second storekeeper shortens the throughput time, a second team lead changes nothing', () => {
    const x = opened(['reklamation.pnml']);
    const interview = complaintsInterview();
    x.run('interview.set', { interview });
    x.run('change.confirm', {
      id: x.run('change.propose', { target: 'net', content: interviewConversion(x.state()) }),
    });
    const f = verdicts(x.state(), 3);
    expect(f?.measure).toBe('cycle');
    expect(f?.best?.name).toBe('Zweiter Lagermitarbeiter');
    expect(f?.best?.change).toBeLessThan(-0.3);
    expect(f?.others.map((v) => [v.name, v.kind])).toEqual([['Zweite Teamleitung', 'same']]);
  }, 120_000);
});
