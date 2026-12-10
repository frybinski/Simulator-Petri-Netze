import '@petri/kernel-pt';
import { type AppState, createApp, emptyInterview, interviewConversion, pathOf } from '@petri/commands';
import { prepareJsonKernel } from '@petri/kernel-json';
import type { Net } from '@petri/model';
import { describe, expect, it } from 'vitest';
import { commandsFor } from '../packages/web/src/store.ts';
import { jsonnetWasm, readExample, readFixture } from './examples.ts';

await prepareJsonKernel(jsonnetWasm());

const opened = (files: [string, string][]) => {
  const app = createApp();
  const run = (name: string, args?: unknown) => app.dispatch({ name, args });
  for (const [file, text] of files) for (const command of commandsFor(file, text)) app.dispatch(command);
  return { run, state: (): AppState => app.getState() };
};

describe.each([
  {
    area: 'the print shop B1',
    open: () => {
      const x = opened(
        ['druckfertigung.wfn', 'druckfertigung.scenario.json', 'druckfertigung.interview.json'].map(
          (f) => [f, readExample(f)] as [string, string],
        ),
      );
      return x;
    },
  },
  {
    area: 'the complaints net',
    open: () => {
      const x = opened([['reklamation.pnml', readFixture('reklamation.pnml')]]);
      x.run('interview.set', { interview: emptyInterview(x.state().net as Net) });
      return x;
    },
  },
])('where the user is on the path: $area', ({ open }) => {
  it('goes from the interview through the proposal and the JSON net to the end of the run', () => {
    const x = open();
    expect(pathOf(x.state())).toEqual({ step: 2, ended: false });
    const id = x.run('change.propose', { target: 'net', content: interviewConversion(x.state()) });
    expect(pathOf(x.state())).toEqual({ step: 3, ended: false });
    x.run('change.confirm', { id });
    expect(pathOf(x.state())).toEqual({ step: 4, ended: false });
    x.run('run.finish');
    expect(pathOf(x.state())).toEqual({ step: 4, ended: true });
  });

  it('goes back to step 2 when the proposal is rejected', () => {
    const x = open();
    const id = x.run('change.propose', { target: 'net', content: interviewConversion(x.state()) });
    x.run('change.reject', { id });
    expect(pathOf(x.state())).toEqual({ step: 2, ended: false });
  });

  it('rejects the other proposals that replace the net when one is confirmed, and gets them back with undo', () => {
    const x = open();
    const first = x.run('change.propose', { target: 'net', content: interviewConversion(x.state()) });
    const second = x.run('change.propose', { target: 'net', content: interviewConversion(x.state()) });
    expect(pathOf(x.state()).step).toBe(3);
    x.run('change.confirm', { id: first });
    const status = () => x.state().changeSets.map((c) => [c.id, c.status]);
    expect(status()).toEqual([
      [first, 'confirmed'],
      [second, 'rejected'],
    ]);
    expect(pathOf(x.state()).step).toBe(4);
    x.run('undo');
    expect(status()).toEqual([
      [first, 'proposed'],
      [second, 'proposed'],
    ]);
    expect(pathOf(x.state()).step).toBe(3);
  });
});

describe('where the user is on the path: the ends', () => {
  it('is at step 1 for an empty application', () => {
    expect(pathOf(createApp().getState())).toEqual({ step: 1, ended: false });
  });

  it('is at step 4 for the example J3, a JSON net', () => {
    const files = ['druckerei-daten.json', 'druckerei-daten.scenario.json'];
    const x = opened(files.map((f) => [f, readExample(f)] as [string, string]));
    expect(pathOf(x.state()).step).toBe(4);
  });
});
