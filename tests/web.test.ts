import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  type AppState,
  assumptionsOf,
  commandDirectory,
  createApp,
  domainOf,
  endOf,
  figuresOfRuns,
  interviewConversion,
  outcomeOf,
  previewChange,
  scenariosOf,
  streamOf,
  withAssumption,
} from '@petri/commands';
import { stateAfter, stateWithin } from '@petri/domainview';
import { prepareJsonKernel } from '@petri/kernel-json';
import type { Scenario } from '@petri/scenario';
import {
  availableViews,
  commandsFor,
  finishedOf,
  // Under its own name a linter takes `fit(` for a focused test.
  fit as fitWhole,
  layoutNet,
  nothingKept,
  Result,
  remember,
  rememberAll,
  Side,
  start,
  TEXTS,
  type ViewBlock,
  type ViewProps,
  views,
} from '@petri/web';
import { viewContract } from '@petri/web/contract';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Type from 'typebox';
import { describe, expect, it } from 'vitest';
import { type Copilot, CopilotColumn, type Entry } from '../packages/web/src/copilot.tsx';
import { INTERVIEW_EXAMPLE, offeredExamples } from '../packages/web/src/examples.ts';
import { GuideStrip, StartPage } from '../packages/web/src/startpage.tsx';
import { EXAMPLES, jsonnetWasm, loadExample, readExample, readFixture } from './examples.ts';

// The column shows the bindings of a transition of a JSON net: its kernel needs Jsonnet.
await prepareJsonKernel(jsonnetWasm());

const sources = join(import.meta.dirname, '../packages/web/src');
const files = readdirSync(sources).filter((file) => /\.tsx?$/.test(file));
const source = (file: string) => readFileSync(join(sources, file), 'utf8');

/** An application with an example after some steps of its run, and what a view gets for its state. */
function appFor(file: string, steps = 3) {
  const app = createApp();
  for (const command of commandsFor(file, readExample(file))) app.dispatch(command);
  for (let i = 0; i < steps; i++) app.dispatch({ name: 'run.step' });
  const props = (): ViewProps => {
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
  };
  return { app, props };
}
const propsFor = (file: string, steps = 3) => appFor(file, steps).props();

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
    // The domain view comes first (UI-02); a net without one starts with the net view.
    expect(availableViews(propsFor('folge.wfn').state).map((view) => view.id)).toEqual([
      'domain',
      'net',
      'list',
    ]);
    const twoEnds = createApp();
    twoEnds.dispatch({
      name: 'net.load',
      args: {
        name: 'x',
        format: 'wfn',
        text: 'start p_a ""\nend p_b ""\nend p_c ""\nt_x "" : p_a -> p_b, p_c\n',
      },
    });
    expect(availableViews(twoEnds.getState()).map((view) => view.id)).toEqual(['net', 'list']);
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

describe('the domain view in the interface (AP6)', () => {
  const picture = (props: ViewProps) =>
    renderToStaticMarkup(createElement('svg', null, views.get('domain').draw(props).content));

  it('lists its pictures with what they show as text (NF-05)', () => {
    const props = propsFor('ressourcen.pnml', 1);
    expect(views.get('domain').describe(props)).toEqual([
      'Warteplatz Rohteil aufgespannt: 1 Objekt',
      'Warteplatz Teil bearbeitet: 0 Objekte',
      'Eintritt Rohteil eingetroffen: 0 Objekte',
      'Austritt Teil fertig: 0 haben den Ablauf verlassen',
      'Belegung Maschine: 1 von 1 frei',
      'Umlauf Paletten: 1 von 2 im Vorrat',
      'Station Aufspannen: frei',
      'Station Bearbeiten: frei',
      'Station Abspannen: frei',
    ]);
    expect(views.get('domain').describe({ ...props, lang: 'en', t: TEXTS.en })).toContain(
      'Circulation Paletten: 1 of 2 in stock',
    );
  });

  it('draws what the core computes: belts, stations, lanes, fields, a stock, and the selection (FA-96)', () => {
    const b3 = picture(propsFor('verzweigung.wfn', 0));
    expect(b3.match(/class="lane"/g)).toHaveLength(2);
    expect(b3.match(/class="belt"/g)).toHaveLength(3);
    expect(b3.match(/class="object /g)).toHaveLength(1);
    const b7 = appFor('ressourcen.pnml', 0);
    expect(picture(b7.props())).toMatch(/class="slot"/);
    expect(picture(b7.props()).match(/class="carrier"/g)).toHaveLength(2);
    expect(picture(b7.props())).not.toMatch(/selected/);
    b7.app.dispatch({ name: 'select', args: { elements: ['t_2', 'r_pal'] } });
    const marked = picture(b7.props());
    expect(marked).toMatch(
      /class="station selected"[^>]*aria-pressed="true"[^>]*aria-label="Station Bearbeiten/,
    );
    expect(marked).toMatch(/class="stock selected"/);
  });

  it('shows a bundle in its middle: the station works, and the objects are on their way (FA-92)', () => {
    const b2 = appFor('folge.wfn', 1);
    const stream = streamOf(b2.app.getState());
    if (!stream) throw new Error('no run');
    const middle = picture({ ...b2.props(), shown: stateWithin(stream, 1), moving: stream.bundles[0] });
    expect(middle).toMatch(/class="station working"/);
    // Two flights, one after the other: to the station in the first half, on from it in the second.
    expect(middle.match(/class="fly"/g)).toHaveLength(2);
    expect(middle).toMatch(/class="fly" style="--slot:0;--slots:2;/);
    expect(middle).toMatch(/class="fly" style="--slot:1;--slots:2;/);
    // The object that passes through is not drawn a second time at rest in the station.
    expect(middle).not.toMatch(/class="work/);
    const after = picture(b2.props());
    expect(after).not.toMatch(/fly|working/);
  });

  it('draws a hall with two doors, switches, and the state of a station as a colour with a sign', () => {
    const b1 = picture(propsFor('druckfertigung.wfn', 0));
    expect(b1.match(/class="door"/g)).toHaveLength(2);
    expect(b1.match(/class="switch"/g)).toHaveLength(2);
    expect(b1.match(/class="belt-ticks"/g)).toHaveLength(4);
    expect(b1).not.toMatch(/badge/);
    // B7 with two parts and one pallet out of two taken: nothing waits yet. With both out, clamping waits.
    const b7 = appFor('ressourcen.pnml', 0);
    const props = b7.props();
    const waiting = { ...props, shown: { marking: { p_i: 2, r_m: 1 }, busy: {} } };
    expect(picture(waiting)).toMatch(/class="station waiting".*class="badge waiting"/s);
    expect(views.get('domain').describe(waiting)).toContain('Station Aufspannen: wartet');
    expect(views.get('domain').describe({ ...waiting, lang: 'en', t: TEXTS.en })).toContain(
      'Station Aufspannen: waiting',
    );
  });

  it('opens B1 with its language: on every footprint stands a picture of faces, its name under it', () => {
    const drawnFor = (name: string) => {
      const app = createApp();
      for (const file of [name, `${name.split('.')[0]}.language.json`, `${name.split('.')[0]}.mapping.json`])
        for (const command of commandsFor(file, readExample(file))) app.dispatch(command);
      const stream = streamOf(app.getState());
      if (!stream) throw new Error('no run');
      const props = {
        state: app.getState(),
        shown: stateAfter(stream, 0),
        lang: 'de' as const,
        t: TEXTS.de,
        send: () => undefined,
      };
      return { markup: picture(props), findings: domainOf(app.getState()).findings };
    };
    const names = (markup: string) =>
      [...markup.matchAll(/<text class="name">(.*?)<\/text>/g)]
        .map((m) => m[1].replace(/<[^>]*>/g, ' ').trim())
        .sort();
    const b1 = drawnFor('druckfertigung.wfn');
    expect(b1.findings).toEqual([]);
    // Five stations and the exit; a long name takes two lines.
    expect(names(b1.markup)).toEqual([
      'Auftrag  versandfertig',
      'Auftrag annehmen',
      'Drucker',
      'Fehldruck',
      'Teil entnehmen',
      'Teil in Ordnung',
    ]);
    expect(b1.markup.match(/class="faces"/g)).toHaveLength(6);
    // The faces carry named tones and nothing else: no colour of a state, no marker.
    const tones = new Set(
      [...b1.markup.matchAll(/class="faces".*?<\/g><text/gs)].flatMap((m) =>
        [...m[0].matchAll(/var\(--([a-z]+)-?\d?\)/g)].map((t) => t[1]),
      ),
    );
    expect([...tones].sort()).toEqual(['blue', 'dark', 'paper', 'steel', 'wood']);
    // Only the tray over its belt still shows a picture in lines.
    expect(b1.markup.match(/class="type-picture"/g)).toHaveLength(1);

    // The sorting hall: faces on the footprints of scanner, sorter, three gates and the ramp. The fields of
    // the scanner lie in front of its footprint, its name under them.
    const hall = drawnFor('sortierung.json');
    expect(hall.findings).toEqual([]);
    expect(hall.markup.match(/class="faces"/g)).toHaveLength(6);
    expect(hall.markup).not.toMatch(/class="type-picture"/);
    expect(names(hall.markup)).toEqual(['Scanner', 'Sortierer', 'Tor 1', 'Tor 2', 'Tor Express', 'Verladen']);
    expect(hall.markup.match(/class="slot"/g)).toHaveLength(2);
  });

  it('draws one bar per firing that takes time, in both views, filled as far as the time shown says', () => {
    const app = createApp();
    for (const file of ['druckerei.json', 'druckerei.scenario.json'])
      for (const command of commandsFor(file, readExample(file))) app.dispatch(command);
    // The desk accepts one order after the other; at time 4 both printers print and the third is accepted.
    for (let i = 0; i < 7; i++) app.dispatch({ name: 'run.step' });
    const stream = streamOf(app.getState());
    if (!stream) throw new Error('no run');
    const shown = stateAfter(stream, app.getState().position);
    expect(shown).toMatchObject({
      time: 4,
      marking: { p_eingang: 1 },
      running: {
        t_eingang: [{ from: 4, until: 6 }],
        t_druck: [
          { from: 2, until: 10 },
          { from: 4, until: 12 },
        ],
      },
    });
    const props = (progress?: ViewProps['progress']): ViewProps => ({
      state: app.getState(),
      shown,
      progress,
      lang: 'de',
      t: TEXTS.de,
      send: () => undefined,
    });
    const firings = Object.values(shown.running ?? {}).flat();
    expect(firings.length).toBeGreaterThan(0);
    for (const view of ['domain', 'net']) {
      const still = renderToStaticMarkup(createElement('svg', null, views.get(view).draw(props()).content));
      expect(still.match(/class="bar-fill/g), view).toHaveLength(firings.length);
      // Without a beat a bar stands: it fills from and to the same share, in no time.
      expect(still, view).toMatch(/--from:(0|0\.\d+|1);--to:\1;--ms:0ms/);
      // While the run plays it fills on towards the time of the next bundle.
      const playing = renderToStaticMarkup(
        createElement(
          'svg',
          null,
          views.get(view).draw(props({ from: 4, to: 6, ms: 1000, step: 7 })).content,
        ),
      );
      expect(playing, view).toMatch(/--ms:1000ms/);
    }
    expect(picture(props())).not.toMatch(/class="bar-fill up"/);
    expect(renderToStaticMarkup(createElement('svg', null, views.get('net').draw(props()).content))).toMatch(
      /class="bar-fill up"/,
    );
    // A run without delays has no bars.
    expect(picture(propsFor('druckfertigung.wfn', 3))).not.toMatch(/bar-/);

    // The beat of time 2, the bundles 2 to 4: the first order comes from the desk, then the desk takes the
    // second and a printer the first. What happens at the same time moves in one beat.
    const moving = { ...stream.bundles[3], events: stream.bundles.slice(1, 4).flatMap((b) => b.events) };
    const beat = picture({ ...props(), shown: stateWithin(stream, 4, 1), moving });
    expect(beat.match(/class="fly" style="--slot:0;--slots:2;/g)).toHaveLength(1);
    expect(beat.match(/class="fly" style="--slot:1;--slots:2;/g)).toHaveLength(2);
    // Both stations take their object into work when its flight has landed.
    expect(beat.match(/class="arrive" style="--slot:1;--slots:2"/g)).toHaveLength(2);
  });

  it('draws the scenery of a mapping under the process, and an emoji as the object of a type', () => {
    const app = createApp();
    for (const file of ['sortierung.json', 'sortierung.language.json', 'sortierung.mapping.json'])
      for (const command of commandsFor(file, readExample(file))) app.dispatch(command);
    const stream = streamOf(app.getState());
    if (!stream) throw new Error('no run');
    const drawn = views.get('domain').draw({
      state: app.getState(),
      shown: stateAfter(stream, 0),
      lang: 'de',
      t: TEXTS.de,
      send: () => undefined,
    });
    const markup = renderToStaticMarkup(createElement('svg', null, drawn.content));
    expect(markup.match(/class="furniture"/g)).toHaveLength(6);
    expect(markup).toMatch(/class="zone".*Gehweg/s);
    expect(markup).toMatch(/class="scale".*5 m/s);
    expect(markup).toMatch(/<text[^>]*class="emoji[^>]*>📦<\/text>/);
    // The scenery lies before the first picture of the process in the drawing, so under it.
    expect(markup.indexOf('class="furniture"')).toBeLessThan(markup.indexOf('class="belt"'));
    // The hall has grown downwards for the walkway and the scale.
    expect(drawn.height).toBeGreaterThan(463);
  });

  it('draws the picture of a type from its checked shapes, and marks what a proposed change adds', () => {
    const app = createApp();
    const send = (name: string, args?: unknown) => app.dispatch({ name, args });
    for (const file of ['druckfertigung.wfn', 'druckfertigung.language.json', 'druckfertigung.mapping.json'])
      for (const command of commandsFor(file, (file.endsWith('.wfn') ? readExample : readFixture)(file)))
        app.dispatch(command);
    const stream = streamOf(app.getState());
    if (!stream) throw new Error('no run');
    const props = (): ViewProps => ({
      state: app.getState(),
      shown: stateAfter(stream, 0),
      lang: 'de',
      t: TEXTS.de,
      send,
    });
    const typed = picture(props());
    expect(typed.match(/class="type-picture"/g)).toHaveLength(2);
    // The printer is its picture in lines: large on its footprint, with its name under it.
    expect(typed).toMatch(/<svg[^>]*class="type-picture"[^>]*width="40"/);
    expect(typed).toMatch(/<text class="name"><tspan[^>]*>Drucker<\/tspan><\/text>/);
    expect(typed).not.toMatch(/class="label"><tspan[^>]*>Drucker</);
    expect(typed).toMatch(/<svg[^>]*class="object-picture "[^>]*><path d="M7 3h7l4 4v14H7z"/);
    expect(typed).toMatch(/aria-label="Drucker Drucker: frei"/);

    const id = send('change.propose', {
      target: 'net',
      content:
        'ADD place p_neu "Neu"\nMOD t_gut "Teil in Ordnung" : p_entnommen -> p_neu\nADD t_neu "Verpacken" : p_neu -> p_gut',
    }) as string;
    const preview = { id, ...previewChange(app.getState(), id) };
    const changed = picture({ ...props(), preview });
    expect(changed.match(/ added"/g)).toHaveLength(2);
    expect(changed).toMatch(/class="station changed"/);
    expect(changed).toMatch(/aria-label="Station Verpacken: frei"/);
    // The net itself has not changed: without the preview the picture is the old one.
    expect(picture(props())).toBe(typed);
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
    expect(commandsFor('a.json', '{"format":"interview"}').map((c) => c.name)).toEqual(['interview.set']);
    // A saved proposal of the copilot is answered by the column from the file: no command loads it.
    expect(commandsFor('a.json', '{"format":"copilot-proposal"}')).toEqual([]);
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

describe('the column for the selected element', () => {
  /** The print shop after its whole run, with one element selected. */
  const columnFor = (element: string | undefined, steps = 200, more: object = {}) => {
    const app = createApp();
    for (const file of ['druckerei.json', 'druckerei.scenario.json'])
      for (const command of commandsFor(file, readExample(file))) app.dispatch(command);
    for (let i = 0; i < steps; i++) app.dispatch({ name: 'run.step' });
    if (element) app.dispatch({ name: 'select', args: { elements: [element] } });
    const state = app.getState();
    const props = {
      state,
      shown: { marking: {}, busy: {} },
      lang: 'de',
      t: TEXTS.de,
      send: () => undefined,
      ...more,
    };
    return renderToStaticMarkup(createElement(Side, props as ViewProps));
  };
  const figures = (markup: string) =>
    [...markup.matchAll(/<dt><svg.*?<\/svg>([^<]*)<\/dt><dd>([^<]*)<\/dd>/g)].map(([, name, value]) => [
      name,
      value,
    ]);

  it('says of a transition how often it fired and how long it was at work, and lists its firings', () => {
    const markup = columnFor('t_druck');
    expect(markup).toContain('<span class="kind">Transition</span> Drucken');
    expect(figures(markup)).toEqual([
      ['Schaltungen', '11'],
      ['Zeit in Arbeit', '3 Tage 16 h'],
      ['Im Mittel in Arbeit', '1,6'],
      ['Höchstens zugleich', '2'],
      ['Dauer im Mittel', '8 h'],
    ]);
    expect(markup.match(/class="row"/g)).toHaveLength(11);
    expect(markup).toContain('<span class="seq">4</span><span>Tag 1, 2:00–Tag 1, 10:00</span>');
    expect(markup).toContain('Stand: Schritt 79, Zeit Tag 3, 7:00.');
    // Looking back from a position in the run: two prints so far, both still at work.
    const early = columnFor('t_druck', 7);
    expect(figures(early)[0]).toEqual(['Schaltungen', '2']);
    expect(early.match(/läuft/g)).toHaveLength(2);
  });

  it('says of a place how many tokens it holds, held at most and on average', () => {
    expect(figures(columnFor('r_drucker'))).toEqual([
      ['Marken jetzt', '2'],
      ['Höchststand', '2'],
      ['Im Mittel über die Zeit', '0,4'],
    ]);
  });

  it('lets the assumptions about an element be set unless it was chosen in the net view, and lists all on request', () => {
    const settings = (markup: string) =>
      [
        // The choice of the unit has a select, no input: it is looked at on its own.
        ...markup
          .replace(/<label[^>]*><span class="kind">Zeiteinheit<\/span><\/label><select.*?<\/select>/g, '')
          .matchAll(
            /<label[^>]*><span class="kind">([^<]*)<\/span>([^<]*)<\/label>(<button)?.*?<input[^>]*?(?:value="([^"]*)"|type="checkbox"([^>]*checked)?)/g,
          ),
      ].map(
        ([, kind, name, back, value, checked]) =>
          `${kind}${name}: ${value ?? (checked ? 'ja' : 'nein')}${back ? ' (changed)' : ''}`,
      );
    // At the station: how many printers there are and how long printing takes, above what happened there.
    const station = columnFor('t_druck', 0, { origin: 'domain' });
    // Without a mapping the capacity has the name of its place.
    expect(settings(station)).toEqual(['Anzahl Drucker frei: 2', 'Dauer Drucken (h): 8']);
    expect(station.indexOf('Annahmen')).toBeLessThan(station.indexOf('Im Lauf'));
    expect(settings(columnFor('r_drucker', 0))).toEqual(['Anzahl Drucker frei: 2']);
    expect(columnFor('t_druck', 0, { origin: 'net' })).not.toContain('class="settings"');
    // With nothing selected the column lists all of them, if that is asked for.
    const all = columnFor(undefined, 0, { overview: true });
    expect(all).toContain('aria-label="Annahmen"');
    expect(settings(all)).toHaveLength(14);
    // The load comes first: the cases at the start, then those that arrive, said as a rate, with the
    // times they arrive at.
    expect(settings(all).slice(0, 5)).toEqual([
      'Fälle zu Beginn: 4',
      'Ankünfte je Zeitraum: 2',
      'Länge des Zeitraums (h): 6',
      'Zeiträume: 1',
      'zufällig verteilt: nein',
    ]);
    expect(all).toContain('<p class="origin">2 im Lauf, zur Zeit Tag 1, 6:00; Tag 1, 6:00</p>');
    // The unit of time comes first, and is chosen there; the example says hours.
    expect(all).toMatch(
      /<span class="kind">Zeiteinheit<\/span><\/label><select[^>]*><option value="">keine<\/option>.*<option value="hours" selected="">Stunden/,
    );
    // They are assumptions about the place the cases arrive at.
    expect(settings(columnFor('p_eingang', 0, { origin: 'domain' }))).toHaveLength(5);
  });

  it('marks an assumption that is not the one of the net, with the way back to it', () => {
    const app = createApp();
    for (const file of ['druckerei.json', 'druckerei.scenario.json'])
      for (const command of commandsFor(file, readExample(file))) app.dispatch(command);
    const drawn = () => {
      const props = {
        state: app.getState(),
        shown: { marking: {}, busy: {} },
        lang: 'de',
        t: TEXTS.de,
        overview: true,
        send: (name: string, args?: unknown) => app.dispatch({ name, args }),
      };
      return createElement(Side, props as ViewProps);
    };
    const printers = withAssumption(app.getState(), { kind: 'count', element: 'r_drucker' }, 3);
    app.dispatch({ name: 'scenario.set', args: { scenario: printers } });
    const markup = renderToStaticMarkup(drawn());
    expect(markup.match(/class="field setting changed"/g)).toHaveLength(1);
    expect(markup).toContain('aria-label="Zurück auf den Ausgangswert (2)"');
    // The picture of the station has a field per printer.
    expect(domainOf(app.getState()).domain?.layout.fields.r_drucker[0].cells).toHaveLength(3);
  });

  it('shows the outcome as a band above the views at the end of the run, and the change from a run before (H168)', () => {
    const app = createApp();
    const open = (...names: string[]) => {
      for (const file of names)
        for (const command of commandsFor(file, readExample(file))) app.dispatch(command);
    };
    let kept = nothingKept;
    let chosen: string | undefined;
    /** The band as the interface would draw it: what the remembered runs and the run shown give. */
    const band = () => {
      const state = app.getState();
      const figures = endOf(state) ? outcomeOf(state) : undefined;
      kept = remember(kept, state, figures, assumptionsOf(state));
      const finished = {
        ...finishedOf(kept, state, figures, chosen),
        choose: (key: string) => (chosen = key),
      };
      const props = {
        state,
        lang: 'de' as const,
        t: TEXTS.de,
        finished,
        folded: false,
        setFolded: () => {},
        send: () => undefined,
        computeAll: () => {},
        runs: 1,
        setRuns: () => {},
        cancel: () => {},
      };
      const markup = renderToStaticMarkup(createElement(Result, props)).replaceAll('\u00a0', ' ');
      const text = (html: string) =>
        html
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
      const tiles = [...markup.matchAll(/<dt><svg.*?<\/svg>([^<]*)<\/dt><dd>(.*?)<\/dd>/g)].map(
        ([, name, value]) => `${name}: ${text(value)}`,
      );
      const rows = [...markup.matchAll(/<tr[^>]*>(.*?)<\/tr>/g)].map(([, row]) =>
        text(row.replaceAll('</t', ' </t')),
      );
      return { markup, tiles, rows };
    };
    open('druckerei.json', 'druckerei.scenario.json');
    // Not before the run is at its end.
    expect(band().markup).toBe('');
    app.dispatch({ name: 'run.finish', args: {} });
    expect(endOf(app.getState())).toBeDefined();
    const first = band();
    // Cases, time, and per resource its use; of the places where cases wait the three with the most.
    expect(first.tiles).toEqual([
      'Fertige Fälle: 6 von 6',
      'Zeit bis zum Ende: 2 Tage 7 h',
      'Durchlaufzeit im Mittel: 1 Tag 11,2 h',
      'Fertige Fälle je Stunde: 0,11',
      'Auslastung Annahme frei: 22 %',
      'Auslastung Drucker frei: 80 %',
      'Auslastung Prüfstation frei: 40 %',
      'Auslastung Roboter frei: 60 %',
      'Wartend in Auftrag wartet auf Druck: 0,62 höchstens 3',
      'Wartend in Auftrag eingegangen: 0,33 höchstens 4',
      'Wartend in Teil gedruckt: 0,07 höchstens 1',
    ]);
    // One run: nothing to compare with, no table.
    expect(first.markup).not.toContain('Vergleich');
    expect(first.markup).not.toContain('<table');

    // With a third printer: the change from the run before, and the two runs in a table.
    const printers = withAssumption(app.getState(), { kind: 'count', element: 'r_drucker' }, 3);
    app.dispatch({ name: 'scenario.set', args: { scenario: printers } });
    expect(band().markup).toBe('');
    app.dispatch({ name: 'run.finish', args: {} });
    const second = band();
    expect(second.tiles.slice(0, 3)).toEqual([
      'Fertige Fälle: 6 von 6 Vergleich: 6 von 6',
      'Zeit bis zum Ende: 2 Tage 1 h ↓ 6 h besser Vergleich: 2 Tage 7 h',
      'Durchlaufzeit im Mittel: 1 Tag 8 h ↓ 3,2 h besser Vergleich: 1 Tag 11,2 h',
    ]);
    // Use is neither better nor worse: the arrow says which way, a screen reader which way in words.
    expect(second.tiles).toContain('Auslastung Drucker frei: 60 % ↓ 20 % niedriger Vergleich: 80 %');
    expect(second.markup).toContain('class="chip better"');
    expect(second.markup).toContain('class="chip neutral"');
    expect(second.markup).toContain('<caption>Läufe im Vergleich</caption>');
    expect(second.rows.slice(1)).toEqual([
      expect.stringMatching(/^Lauf 1 6 von 6 2 Tage 7 h /),
      expect.stringMatching(/^Anzahl Drucker frei 3 dieser Lauf 6 von 6 2 Tage 1 h /),
    ]);
    // The run before is the default; another is chosen in the table.
    expect(second.markup).toMatch(/aria-label="Vergleich: Lauf 1"[^>]*checked/);

    // The same scenario finished again replaces its entry: two rows still. A case put in by hand counts.
    app.dispatch({ name: 'run.arrive', args: {} });
    app.dispatch({ name: 'run.finish', args: {} });
    const third = band();
    expect(third.rows).toHaveLength(3);
    expect(third.tiles[0]).toMatch(/^Fertige Fälle: 7 von 7 /);
    // A third scenario is compared with the run before it; the first one is chosen instead.
    app.dispatch({
      name: 'scenario.set',
      args: { scenario: withAssumption(app.getState(), { kind: 'count', element: 'r_drucker' }, 4) },
    });
    app.dispatch({ name: 'run.finish', args: {} });
    expect(band().tiles[1]).toMatch(/Vergleich: 3 Tage 5 h$/);
    chosen = kept.list[0].key;
    const fourth = band();
    expect(fourth.tiles[1]).toMatch(/Vergleich: 2 Tage 7 h$/);
    expect(fourth.rows.slice(1).map((row) => row.split(' ').slice(0, 2).join(' '))).toEqual([
      'Lauf 1',
      'Anzahl Drucker',
      'Anzahl Drucker',
    ]);
    // Named by what differs from the first run.
    expect(fourth.markup).toContain('Anzahl Drucker frei 4');

    // A new net forgets the runs.
    open('verklemmung.wfn');
    app.dispatch({ name: 'run.finish', args: {} });
    const dead = band();
    expect(kept.list).toHaveLength(1);
    // Where no time is counted: the cases and the steps. A deadlock is said.
    expect(dead.tiles).toEqual(['Fertige Fälle: 0 von 1', 'Schritte bis zum Ende: 1']);
    expect(dead.markup).toContain(TEXTS.de.ended.dead);
  });

  it('shows the scenarios of the file in the band before the run ends, and the column read only (H170)', () => {
    const app = createApp();
    for (const file of [
      'sortierung.json',
      'sortierung.scenario.json',
      'sortierung.language.json',
      'sortierung.mapping.json',
    ])
      for (const command of commandsFor(file, readExample(file))) app.dispatch(command);
    const band = () => {
      const state = app.getState();
      const finished = { ...finishedOf(nothingKept, state, undefined), choose: () => {} };
      const props = {
        state,
        lang: 'de' as const,
        t: TEXTS.de,
        finished,
        folded: false,
        setFolded: () => {},
        send: () => undefined,
        computeAll: () => {},
        runs: 1,
        setRuns: () => {},
        cancel: () => {},
      };
      return renderToStaticMarkup(createElement(Result, props));
    };
    const before = band();
    expect(before).toContain('<caption>Szenarien im Vergleich</caption>');
    expect(before).toContain('Alle Szenarien rechnen');
    expect(before).toContain('aria-label="Zeigen: Dritter Scanplatz"');
    expect(before).not.toContain('class="tiles"');
    app.dispatch({ name: 'scenario.variant', args: { name: 'Dritter Scanplatz' } });
    expect(band()).toContain('wird gezeigt');
    const column = renderToStaticMarkup(
      createElement(Side, {
        state: app.getState(),
        shown: { marking: {}, busy: {} },
        lang: 'de',
        t: TEXTS.de,
        overview: true,
        send: () => undefined,
      } as unknown as ViewProps),
    );
    expect(column).toContain('Szenario: Dritter Scanplatz');
    expect(column).toContain('Zur Basis');
    expect(column).toContain('lassen sich hier nicht ändern');
    expect(column).not.toMatch(/<input[^>]*type="number"(?![^>]*disabled)/);
  });

  it('shows the mean and the span of several runs per scenario, and nothing more for one run (Q-2)', () => {
    const app = createApp();
    for (const file of [
      'sortierung.json',
      'sortierung.scenario.json',
      'sortierung.language.json',
      'sortierung.mapping.json',
    ])
      for (const command of commandsFor(file, readExample(file))) app.dispatch(command);
    const state = app.getState();
    const band = (runs: number, ended = true) => {
      const all = scenariosOf(state).map((x) => ({
        ...x,
        runs: figuresOfRuns(state.net as NonNullable<typeof state.net>, x.scenario, runs),
      }));
      const kept = rememberAll(nothingKept, state, all, runs);
      const finished = { ...finishedOf(kept, state, undefined, undefined, runs), choose: () => {} };
      return renderToStaticMarkup(
        createElement(Result, {
          state,
          lang: 'de',
          t: TEXTS.de,
          finished,
          folded: false,
          setFolded: () => {},
          send: () => undefined,
          computeAll: () => {},
          runs: ended ? runs : 1,
          setRuns: () => {},
          cancel: () => {},
        }),
      ).replaceAll('\u00a0', ' ');
    };
    const many = band(10);
    expect(many).toContain('Mittel aus 10 Läufen');
    // What the span is, is said once for the band; tiles and cells carry the two numbers.
    expect(many.match(/8 von 10 Läufen/g)).toHaveLength(1);
    expect(many).toContain('Die Sichten zeigen einen der 10 Läufe');
    // The span is a bar with its numbers as text, and the table says it under the mean.
    expect(many).toMatch(/class="bar"[^>]*>.*?Mittel .*?, Spanne .*? bis /);
    expect(many).toMatch(/<td>[^<]*<small class="span">[^<]* – [^<]*<\/small>/);
    expect(many).toContain('<option value="10" selected="">10</option>');
    // With 3 runs the smallest and the largest value, with one run no span at all.
    expect(band(3)).toContain('der kleinste und der größte Wert');
    expect(band(3)).not.toContain('8 von 10 Läufen');
    expect(band(1)).not.toContain('Spanne');
    expect(band(1)).not.toContain('Mittel aus');
  });

  it('shows no band for a run where someone chooses by hand, and none before the end', () => {
    const app = createApp();
    for (const file of ['druckerei.json', 'druckerei.scenario.json'])
      for (const command of commandsFor(file, readExample(file))) app.dispatch(command);
    const scenario = app.getState().scenario as Scenario;
    app.dispatch({ name: 'scenario.set', args: { scenario: { ...scenario, policy: { name: 'manual' } } } });
    app.dispatch({ name: 'run.finish', args: {} });
    const state = app.getState();
    expect(endOf(state)).toBeUndefined();
    expect(outcomeOf(state)).toBeUndefined();
  });

  it('shows an enrichment that is proposed with the source of each value, and confirms it as a whole', () => {
    const app = createApp();
    // The file of an enrichment is a proposal: loading it changes nothing yet.
    for (const file of ['druckfertigung.wfn', 'druckfertigung.enrichment.json'])
      for (const command of commandsFor(file, readExample(file))) app.dispatch(command);
    expect(app.getState().changeSets).toMatchObject([
      { target: 'net', status: 'proposed', note: 'druckfertigung.enrichment.json' },
    ]);
    const column = (more: object = {}) => {
      const props = {
        state: app.getState(),
        shown: { marking: {}, busy: {} },
        lang: 'de',
        t: TEXTS.de,
        send: (name: string, args?: unknown) => app.dispatch({ name, args }),
        ...more,
      };
      return renderToStaticMarkup(createElement(Side, props as ViewProps));
    };
    // Cases, an arrival, four resources and five durations, to read and not to change.
    const proposal = column();
    expect(proposal).toContain('aria-label="Vorschlag"');
    expect(proposal.match(/class="field setting"/g)).toHaveLength(11);
    expect(proposal.match(/<span class="tag">geschätzt<\/span>/g)).toHaveLength(3);
    expect(proposal).toContain('<q>Wir haben zwei Drucker, die laufen nebeneinander.</q>');
    expect(proposal).toContain(
      '<span class="kind">Ankunft zur Zeit 6</span></span><span class="value">2</span>',
    );
    expect(proposal).not.toContain('<input');

    // Confirmed, the values are assumptions of the run, each with its source next to its field.
    app.dispatch({ name: 'change.confirm', args: { id: 'c1' } });
    expect(column()).toBe('');
    const assumptions = column({ overview: true });
    expect(assumptions.match(/<input/g)).toHaveLength(14);
    expect(assumptions.match(/aria-describedby="[^"]*-source"/g)).toHaveLength(8);
    expect(assumptions.match(/<span class="tag">geschätzt<\/span>/g)).toHaveLength(3);
  });

  it('is not there while nothing is selected, and counts steps where the run counts no time', () => {
    expect(columnFor(undefined)).toBe('');
    const app = createApp();
    for (const command of commandsFor('folge.wfn', readExample('folge.wfn'))) app.dispatch(command);
    for (let i = 0; i < 5; i++) app.dispatch({ name: 'run.step' });
    app.dispatch({ name: 'select', args: { elements: ['t_1'] } });
    const props = {
      state: app.getState(),
      shown: { marking: {}, busy: {} },
      lang: 'de',
      t: TEXTS.de,
      send: () => undefined,
    };
    const markup = renderToStaticMarkup(createElement(Side, props as ViewProps));
    expect(figures(markup)).toEqual([['Schaltungen', '1']]);
    expect(markup).toContain('Stand: Schritt 2.');
    // A simple net has no data to show.
    expect(markup).not.toContain('class="data"');
  });

  it('shows the data of an element of a JSON net, and applies a changed definition as a change set', () => {
    const app = createApp();
    for (const command of commandsFor('lieferung.json', readExample('lieferung.json'))) app.dispatch(command);
    const sent: { name: string; args?: unknown }[] = [];
    const column = (element: string, origin?: string) => {
      app.dispatch({ name: 'select', args: { elements: [element] } });
      const props = {
        origin,
        state: app.getState(),
        shown: { marking: {}, busy: {} },
        lang: 'de',
        t: TEXTS.de,
        send: (name: string, args?: unknown) => {
          sent.push({ name, args });
          return app.dispatch({ name, args });
        },
      };
      return createElement(Side, props as ViewProps);
    };
    const text = (markup: string) => markup.replaceAll('&quot;', '"').replaceAll('&gt;', '>');
    // A place: its tokens as they lie now, then what the net says about it, the marking before the schema.
    const place = text(renderToStaticMarkup(column('s2')));
    expect(place).toContain('Marken jetzt <span class="kind">3</span>');
    expect(place.match(/<pre data-index/g)).toHaveLength(3);
    const written = /<textarea[^>]*>([^<]*)<\/textarea>/.exec(place)?.[1] ?? '';
    expect(Object.keys(JSON.parse(written).places[0])).toEqual(['id', 'label', 'marking', 'schema']);
    // A transition: its inscription with the filter tuples of its arcs, and the bindings to fire under.
    const transition = text(renderToStaticMarkup(column('t')));
    const part = JSON.parse(/<textarea[^>]*>([^<]*)<\/textarea>/.exec(transition)?.[1] ?? '');
    expect(part.transitions[0].guard).toContain('orderItemIn.qty >= 1');
    expect(part.arcs).toHaveLength(4);
    expect(transition.match(/Unter Belegung \d schalten/g)).toHaveLength(3);
    // The view the element was chosen in says what is wanted: the domain view the run and no data, the
    // net view the data, with the run folded away.
    const fromDomain = renderToStaticMarkup(column('t', 'domain'));
    expect(fromDomain).toContain('<details open="">');
    expect(fromDomain).not.toContain('class="data"');
    const fromNet = renderToStaticMarkup(column('t', 'net'));
    expect(fromNet.match(/<details[^>]*>/g)).toEqual(['<details>', '<details open="">']);
    expect(fromNet).toContain('class="data"');
    // The text of the column is a change to the net as it stands: applied unchanged, nothing differs.
    const id = app.dispatch({ name: 'change.propose', args: { target: 'net', content: written } });
    expect(previewChange(app.getState(), id as string)).toMatchObject({
      added: [],
      changed: [],
      removed: [],
    });
  });
});

describe('data and rules for the cases (CP6)', () => {
  const said = (quote: string, estimated = false) => ({ source: quote, ...(estimated ? { estimated } : {}) });
  /** Case data written by hand for each example, with words from its interview. */
  const examples = [
    {
      area: 'print shop',
      files: ['druckfertigung.wfn', 'druckfertigung.scenario.json', 'druckfertigung.interview.json'],
      data: {
        format: 'case-data',
        version: 1,
        fields: [
          {
            name: 'fehldrucke',
            type: 'integer',
            values: [0, 0, 0, 0, 1],
            ...said('Etwa jedes fünfte Teil ist ein Fehldruck und wird neu gedruckt.', true),
          },
          { name: 'drucke', type: 'integer', values: [0], ...said('wird neu gedruckt') },
        ],
        guards: [
          { transition: 't_fehl', expression: 'case.drucke <= case.fehldrucke', ...said('Fehldruck') },
          { transition: 't_gut', expression: 'case.drucke > case.fehldrucke', ...said('Teil in Ordnung') },
        ],
        updates: [
          { transition: 't_druck', field: 'drucke', expression: 'case.drucke + 1', ...said('Drucken') },
        ],
        delays: [{ transition: 't_druck', expression: '4 + case.drucke', ...said('acht Stunden') }],
      },
      shown: ['fehldrucke (integer): 0, 0, 0, 0, 1', 'drucke (integer): 0', 'Verzweigung Teil entnommen'],
    },
    {
      area: 'sorting hall',
      files: ['sortierung.json', 'sortierung.scenario.json'],
      data: {
        format: 'case-data',
        version: 1,
        fields: [{ name: 'express', type: 'boolean', values: [false, true], ...said('Express') }],
        guards: [{ transition: 't_zu_x', expression: 'case.express', ...said('Puffer Express') }],
        updates: [],
        delays: [],
      },
      shown: ['express (boolean): false, true', 'Verzweigung Sortiert'],
    },
  ];

  it.each(examples)(
    'shows fields, rules with their quotes, and the trial run in the proposal: $area',
    ({ files, data, shown }) => {
      const app = createApp();
      for (const file of files)
        for (const command of commandsFor(file, readExample(file))) app.dispatch(command);
      const state0 = app.getState();
      app.dispatch({
        name: 'change.propose',
        args: { target: 'net', content: { ...interviewConversion(state0), data } },
      });
      const markup = renderToStaticMarkup(
        createElement(Side, {
          state: app.getState(),
          shown: { marking: {}, busy: {} },
          lang: 'de',
          t: TEXTS.de,
          send: () => undefined,
        } as ViewProps),
      );
      for (const text of shown) expect(markup).toContain(text);
      // The quotes stand next to what they back, and an estimate says so.
      for (const field of data.fields) expect(markup).toContain(`<q>${field.source}</q>`);
      for (const rule of data.guards) expect(markup).toContain(`<q>${rule.source}</q>`);
      expect(markup).toContain('aria-label="Probelauf"');
      expect(markup).toMatch(/Ende: alle Fälle am Ende\. Fälle am Ende: \d+ von \d+\./);
      expect(markup).toContain('Kein Ausdruck ist gescheitert.');
      expect(markup).toContain('Ein Lauf mit dem Startwert des Szenarios');
    },
  );

  it('says that the firing policy keeps deciding at a branch without rules, and which scenario loses a change', () => {
    const app = createApp();
    for (const file of examples[0].files)
      for (const command of commandsFor(file, readExample(file))) app.dispatch(command);
    const scenario = app.getState().scenario as Scenario;
    app.dispatch({
      name: 'scenario.set',
      args: {
        scenario: {
          ...scenario,
          variants: [{ name: 'Kurzer Druck', changes: [{ assumption: 'delay:t_druck', value: 4 }] }],
        },
      },
    });
    const data = { ...examples[0].data, guards: [] };
    app.dispatch({
      name: 'change.propose',
      args: { target: 'net', content: { ...interviewConversion(app.getState()), data } },
    });
    const markup = renderToStaticMarkup(
      createElement(Side, {
        state: app.getState(),
        shown: { marking: {}, busy: {} },
        lang: 'de',
        t: TEXTS.de,
        send: () => undefined,
      } as ViewProps),
    );
    expect(markup).toContain(TEXTS.de.dataNoGuards);
    expect(markup).toContain('Diese Szenarien verlieren eine Änderung');
    expect(markup).toContain('Kurzer Druck: delay:t_druck gibt es nach der Änderung nicht mehr als Zahl');
    // In English the same page says the same, from the other column of the texts.
    expect(TEXTS.en.dataNoGuards).toContain('firing policy');
  });

  it('shows the card of a proposal with quotes, estimates, discarded entries and what the model misses', () => {
    const app = createApp();
    for (const file of examples[0].files)
      for (const command of commandsFor(file, readExample(file))) app.dispatch(command);
    const entry: Entry = {
      id: 1,
      type: 'data',
      note: 'Jeder Fall trägt Fehldrucke.',
      model: 'gemma4:26b',
      kept: {
        fields: [
          {
            name: 'fehldrucke',
            type: 'integer',
            values: [0, 1],
            quote: 'Etwa jedes fünfte Teil',
            from: 'interview',
            estimated: true,
          },
        ],
        guards: [
          {
            transition: 't_fehl',
            expression: 'case.fehldrucke > 0',
            quote: 'Fehldruck',
            from: 'net',
            estimated: false,
          },
        ],
        updates: [],
        delays: [],
      },
      discarded: [
        {
          part: 'guards',
          entry: {
            transition: 't_gut',
            expression: 'import "x"',
            quote: 'Teil in Ordnung',
            from: 'net',
            estimated: false,
          },
          reason: 'expression',
        },
      ],
      missing: ['Ein dritter Drucker ist eine Annahme.'],
      file: '{}',
      fileName: 'druckfertigung.proposal.json',
    };
    const noop = () => undefined;
    const c = {
      route: 'server',
      address: '/llm/v1',
      model: 'gemma4:26b',
      key: '',
      server: { ok: true, models: [] },
      models: [],
      busy: false,
      where: 'http://localhost/llm/v1',
      asks: false,
      ready: true,
      history: [entry],
      settingsOpen: false,
      setSettingsOpen: noop,
      ask: async () => true,
      proposeData: async () => 'none',
      replay: async () => undefined,
      save: noop,
      set: noop,
      setModel: noop,
      setKey: noop,
      check: noop,
      cancel: noop,
    } as unknown as Copilot;
    const markup = renderToStaticMarkup(
      createElement(CopilotColumn, { c, t: TEXTS.de, close: noop, state: app.getState(), send: noop }),
    );
    expect(markup).toContain('aria-label="Daten und Regeln"');
    expect(markup).toContain('fehldrucke (integer): 0, 1');
    expect(markup).toContain('<q>Etwa jedes fünfte Teil</q>');
    expect(markup).toContain('geschätzt');
    expect(markup).toContain('Fehldruck: case.fehldrucke &gt; 0');
    expect(markup).toContain('Der Ausdruck lädt etwas von außen nach.');
    expect(markup).toContain('Das Sprachmodell vermisst');
    expect(markup).toContain('Ein dritter Drucker ist eine Annahme.');
    expect(markup).toContain('LLM · gemma4:26b');
    // The button of the column is there because the interview has words.
    expect(markup).toContain('Daten und Regeln vorschlagen');
  });
});

describe('the start page and the strip of the four steps (H176)', () => {
  const t = TEXTS.de;
  const never = () => {};
  const startHtml = (lang: 'de' | 'en' = 'de') =>
    renderToStaticMarkup(
      createElement(StartPage, {
        t: TEXTS[lang],
        examples: [
          { example: INTERVIEW_EXAMPLE, name: t.startExampleInterview, note: t.startExampleInterviewNote },
          ...offeredExamples('').map((example) => ({ example, name: t.startExampleData })),
        ],
        onFiles: never,
        onExample: never,
      }),
    );

  it('shows the heading, the four steps, the file control and the example buttons', () => {
    const html = startHtml();
    expect(html).toContain('<h1>Vom Petri-Netz zum Vergleich von Szenarien</h1>');
    expect(html.match(/<li>/g)).toHaveLength(4);
    for (const step of t.pathSteps) expect(html).toContain(step.name);
    expect(html).toContain('type="file"');
    expect(html).toContain('accept=".wfn,.pnml,.json,.jsonl"');
    expect(html).toContain('PNML-Datei wählen');
    expect(html).toContain('oder die Datei hierher ziehen');
    expect(html).toContain('Keine eigene Datei? Mit einem Beispiel beginnen:');
    expect(html).toContain('Druckfertigung, vor dem Interview');
    expect(html).toContain('der ganze Weg zum Ausprobieren');
    expect(html).toContain('Druckerei mit Daten');
    expect(startHtml('en')).toContain('Choose PNML file');
  });

  /** The strip for a state, as the page draws it. */
  const strip = (state: AppState, interviewing: boolean) =>
    renderToStaticMarkup(
      createElement(GuideStrip, {
        state,
        t,
        interviewing,
        setInterviewing: never,
        finish: never,
        computeAllName: t.computeAll,
        onStep: never,
      }),
    );
  const simple = () => {
    const app = createApp();
    for (const file of [
      'druckfertigung.wfn',
      'druckfertigung.scenario.json',
      'druckfertigung.interview.json',
    ])
      for (const command of commandsFor(file, readExample(file))) app.dispatch(command);
    return app;
  };

  it('has the four steps as buttons in a list, and marks the current one', () => {
    const html = strip(simple().getState(), false);
    expect(html.match(/<li/g)).toHaveLength(4);
    expect(html.match(/<button type="button" class="guide-step"/g)).toHaveLength(4);
    expect(html).toMatch(/<li aria-current="step"><button[^>]*><span class="n">2<\/span>Interview<\/button>/);
    // A step that is done shows a check and says so.
    expect(html).toMatch(/<svg[^>]*>.*?<\/svg><span class="sr-only">erledigt: <\/span>Netz laden/);
    for (const step of t.pathSteps) expect(html).toContain(step.name);
  });

  it('gives each situation its hint and its button', () => {
    const app = simple();
    expect(strip(app.getState(), false)).toContain('Als Nächstes: das Interview.');
    expect(strip(app.getState(), false)).toContain('Interview öffnen');
    expect(strip(app.getState(), true)).toContain('Antworten Sie, so weit Sie können.');
    expect(strip(app.getState(), true)).not.toContain('Interview öffnen');
    app.dispatch({
      name: 'change.propose',
      args: { target: 'net', content: interviewConversion(app.getState()) },
    });
    expect(strip(app.getState(), false)).toContain('Prüfen Sie den Vorschlag rechts und bestätigen Sie ihn.');
    expect(strip(app.getState(), false)).not.toContain('Zum Vorschlag');
    expect(strip(app.getState(), true)).toContain('Ein Vorschlag wartet.');
    expect(strip(app.getState(), true)).toContain('Zum Vorschlag');
    app.dispatch({ name: 'change.confirm', args: { id: 'c1' } });
    expect(strip(app.getState(), false)).toContain('Das Netz ist bereit.');
    expect(strip(app.getState(), false)).toContain('Bis zum Ende rechnen');
    app.dispatch({ name: 'run.finish' });
    const ended = strip(app.getState(), false);
    expect(ended).toContain('Das Ergebnis steht oben.');
    expect(ended).not.toContain('<button type="button" class="button');
    // The scenario of B1 has variants: the hint names the button that compares them.
    expect(ended).toContain('„Alle Szenarien rechnen“ vergleicht die Szenarien.');
    // The scenario of J3 has none.
    const single = createApp();
    for (const file of ['druckerei-daten.json', 'druckerei-daten.scenario.json'])
      for (const command of commandsFor(file, readExample(file))) single.dispatch(command);
    single.dispatch({ name: 'run.finish' });
    expect(strip(single.getState(), false)).not.toContain('vergleicht');
  });
});
