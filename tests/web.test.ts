import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { commandDirectory, createApp, streamOf } from '@petri/commands';
import { stateAfter } from '@petri/domainview';
import {
  availableViews,
  commandsFor,
  // Under its own name a linter takes `fit(` for a focused test.
  fit as fitWhole,
  layoutNet,
  start,
  TEXTS,
  type ViewBlock,
  type ViewProps,
  views,
} from '@petri/web';
import { viewContract } from '@petri/web/contract';
import { createElement } from 'react';
import Type from 'typebox';
import { describe, expect, it } from 'vitest';
import { EXAMPLES, loadExample, readExample } from './examples.ts';

const sources = join(import.meta.dirname, '../packages/web/src');
const files = readdirSync(sources).filter((file) => /\.tsx?$/.test(file));
const source = (file: string) => readFileSync(join(sources, file), 'utf8');

/** What a view gets for an example after some steps of its run. */
function propsFor(file: string, steps = 3): ViewProps {
  const app = createApp();
  for (const command of commandsFor(file, readExample(file))) app.dispatch(command);
  for (let i = 0; i < steps; i++) app.dispatch({ name: 'run.step' });
  const state = app.getState();
  const stream = streamOf(state);
  if (!stream) throw new Error('no run');
  return {
    state,
    shown: stateAfter(stream, state.position),
    lang: 'de',
    t: TEXTS.de,
    send: (name, args) => app.dispatch({ name, args }),
  };
}

// A second, simple view (section 8 of the order): the elements as lines of text. No package is changed for it.
const list: ViewBlock = {
  id: 'list',
  names: { de: 'Liste', en: 'List' },
  optionsSchema: Type.Object({}),
  rank: 9,
  available: (state) => state.net !== undefined,
  describe: ({ state }) => (state.net?.places ?? []).map((place) => place.id),
  draw: (props) => ({
    width: 200,
    height: 20 * list.describe(props).length,
    content: list
      .describe(props)
      .map((line, i) => createElement('text', { key: line, y: 20 * (i + 1) }, line)),
  }),
};
views.register(list);

describe('views (UI-03)', () => {
  for (const block of views.all()) for (const file of EXAMPLES) viewContract(block, propsFor(file));

  it('offers the registered views by rank, the second one without a change to the interface', () => {
    expect(availableViews(propsFor('folge.wfn').state).map((view) => view.id)).toEqual(['net', 'list']);
    expect(availableViews(createApp().getState())).toEqual([]);
  });

  it('lists the elements of the net view with their tokens as text (NF-05)', () => {
    const props = propsFor('folge.wfn', 0);
    expect(views.get('net').describe(props)).toEqual([
      'Stelle Antrag liegt vor: 1 Marke',
      'Stelle Antrag geprüft: 0 Marken',
      'Stelle Antrag beschieden: 0 Marken',
      'Transition Prüfen: aktiviert',
      'Transition Bescheiden: nicht aktiviert',
    ]);
  });
});

describe('arrangement of the net view (UI-05)', () => {
  it.each([...EXAMPLES, 'zwanzig-zweige.wfn', 'sortierung.json'])(
    '%s: every node has its place, no two lie on each other, and the same net gives the same arrangement',
    (file) => {
      const net = loadExample(file);
      const first = layoutNet(net);
      const ids = [...net.places, ...net.transitions].map((node) => node.id);
      expect(Object.keys(first.nodes).sort()).toEqual([...ids].sort());
      for (const a of ids)
        for (const b of ids)
          if (a < b)
            expect(
              Math.abs(first.nodes[a][0] - first.nodes[b][0]) >= 36 ||
                Math.abs(first.nodes[a][1] - first.nodes[b][1]) >= 38,
              `${a} ${b}`,
            ).toBe(true);
      expect(first.arcs.map((arc) => `${arc.source} ${arc.target}`).sort()).toEqual(
        net.arcs.map((arc) => `${arc.source} ${arc.target}`).sort(),
      );
      const shuffled = {
        ...net,
        places: [...net.places].reverse(),
        transitions: [...net.transitions].reverse(),
        arcs: [...net.arcs].reverse(),
      };
      expect(layoutNet(shuffled)).toEqual(first);
    },
  );

  it('runs a sequence from left to right on one line', () => {
    const { nodes } = layoutNet(loadExample('folge.wfn'));
    const order = ['p_a', 't_1', 'p_b', 't_2', 'p_c'];
    expect(order.map((id) => nodes[id][0])).toEqual(
      [...order.map((id) => nodes[id][0])].sort((a, b) => a - b),
    );
    expect(new Set(order.map((id) => nodes[id][1])).size).toBe(1);
  });

  it('lays out 500 nodes without a noticeable wait (NF-02)', () => {
    const places = Array.from({ length: 250 }, (_, i) => ({ id: `p_${i}`, initialTokens: 0 }));
    const transitions = Array.from({ length: 250 }, (_, i) => ({ id: `t_${i}` }));
    const arcs = transitions.flatMap((t, i) => [
      { source: `p_${i}`, target: t.id, weight: 1 },
      { source: t.id, target: `p_${(i * 7 + 1) % 250}`, weight: 1 },
    ]);
    const began = performance.now();
    layoutNet({ id: 'big', places, transitions, arcs });
    expect(performance.now() - began).toBeLessThan(3000);
  });

  it('starts a picture in its real size, smaller to fit, and at its left edge if it is far too wide', () => {
    expect(start(400, 200, 800, 600)).toEqual({ k: 1, x: 200, y: 200 });
    expect(start(1000, 200, 800, 600)).toEqual({ k: 0.8, x: 0, y: 220 });
    expect(start(1000, 200, 400, 600)).toEqual({ k: 1, x: 0, y: 200 });
    expect(fitWhole(1000, 200, 400, 600)).toEqual({ k: 0.4, x: 0, y: 260 });
  });
});

describe('the interface uses commands only (FA-100, acceptance of AP4)', () => {
  const directory = new Set(commandDirectory.map((entry) => entry.name));
  const sent = files.flatMap((file) =>
    [...source(file).matchAll(/send\(\s*'([^']+)'|name: '([a-z]+\.[a-z]+)', args/g)].map((m) => m[1] ?? m[2]),
  );

  it('sends only commands of the directory', () => {
    expect(sent.length).toBeGreaterThan(10);
    for (const name of sent) expect(directory.has(name), name).toBe(true);
    // What the run bar and the views need (UI-04, UI-05) is among them.
    for (const name of [
      'run.step',
      'run.back',
      'run.goto',
      'run.play',
      'run.pause',
      'run.fire',
      'run.arrive',
      'select',
    ])
      expect(sent).toContain(name);
  });

  it('has one application, and changes its state nowhere but through its dispatch', () => {
    expect(files.filter((file) => source(file).includes('createApp('))).toEqual(['store.ts']);
    expect(files.filter((file) => source(file).includes('.dispatch(')).sort()).toEqual(['App.tsx']);
    // Nothing of the interface runs a net or changes one by itself.
    for (const file of files)
      expect(source(file), file).not.toMatch(/createRun|runToEnd|applyNetChange|setMarking|\.restore\(/);
  });

  it('finds the commands that load a file by what the file is', () => {
    expect(commandsFor('a.wfn', '').map((c) => c.name)).toEqual(['net.load']);
    expect(commandsFor('B7.PNML', '')[0]).toMatchObject({ args: { name: 'B7', format: 'pnml' } });
    expect(commandsFor('a.json', '{"format":"net"}')[0]).toMatchObject({
      name: 'net.load',
      args: { format: 'json' },
    });
    expect(commandsFor('a.json', '{"format":"scenario"}').map((c) => c.name)).toEqual(['scenario.set']);
    expect(commandsFor('a.json', '{"format":"language"}').map((c) => c.name)).toEqual(['language.load']);
    expect(commandsFor('a.json', '{"format":"mapping"}').map((c) => c.name)).toEqual(['mapping.load']);
    expect(commandsFor('a.jsonl', '').map((c) => c.name)).toEqual(['events.load']);
    expect(() => commandsFor('a.txt', '')).toThrow(/no format for '.txt'/);
  });
});

describe('texts (R-6)', () => {
  it('has every text in both languages', () => {
    const keys = (value: object, prefix = ''): string[] =>
      Object.entries(value).flatMap(([key, inner]) =>
        typeof inner === 'object' ? keys(inner, `${prefix}${key}.`) : [`${prefix}${key}`],
      );
    expect(keys(TEXTS.en)).toEqual(keys(TEXTS.de));
  });

  it('keeps the texts in one place: no German sentence stands in a component', () => {
    for (const file of files.filter((f) => f !== 'texts.ts'))
      expect(source(file), file).not.toMatch(/>[^<>{}]*[äöüß][^<>{}]*</);
  });
});
