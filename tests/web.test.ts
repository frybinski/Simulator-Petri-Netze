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
import { netHash } from '@petri/model';
import type { Scenario } from '@petri/scenario';
import {
  availableViews,
  changeOf,
  commandsFor,
  comparisonKey,
  finishedOf,
  // Under its own name a linter takes `fit(` for a focused test.
  fit as fitWhole,
  layoutNet,
  nothingKept,
  Result,
  ResultPage,
  remember,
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
import { InterviewPage } from '../packages/web/src/interview.tsx';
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
    const middle = picture({
      ...b2.props(),
      shown: stateWithin(stream, 1),
      moving: stream.bundles[0],
      from: 0,
    });
    expect(middle).toMatch(/class="station working"/);
    // The object goes on its way through the station that it passes, in one move (H184): from the start
    // place onto the line, to the station, and on to the place behind it. It is not drawn at rest meanwhile.
    expect(middle.match(/class="item travel"/g)).toHaveLength(1);
    expect(middle.match(/offset-path:path\(&#x27;M[^&]*/)?.[0].match(/V/g)?.length).toBe(6);
    expect(middle).not.toMatch(/class="item"/);
    const after = picture(b2.props());
    expect(after).not.toMatch(/travel|working/);
    expect(after.match(/class="item"/g)).toHaveLength(1);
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
    const at4 = { ...app.getState(), position: 4 };
    const beat = picture({ ...props(), state: at4, shown: stateWithin(stream, 4, 1), moving, from: 1 });
    // Everything that moves in the beat moves at once (H184): the first order from the desk to a printer, the
    // second from the head of the queue to the desk, and the two behind it each one place up.
    const lengths = [...beat.matchAll(/class="item travel" style="[^"]*--length:(\d+)/g)].map((m) =>
      Number(m[1]),
    );
    expect(lengths).toHaveLength(4);
    expect(lengths.filter((length) => length === 16)).toHaveLength(2);
    expect(Math.max(...lengths)).toBeGreaterThan(300);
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
        toResult: () => {},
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

  it('leaves the comparison of scenarios to the page of the result: the band holds one line with the way there (H177)', () => {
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
      const figures = endOf(state) ? outcomeOf(state) : undefined;
      const finished = { ...finishedOf(nothingKept, state, figures), choose: () => {} };
      return renderToStaticMarkup(
        createElement(Result, {
          state,
          lang: 'de',
          t: TEXTS.de,
          finished,
          folded: false,
          setFolded: () => {},
          toResult: () => {},
        }),
      );
    };
    const before = band();
    // Before the run ends the line is all there is; no table, no choice of runs, no "Alle Szenarien rechnen".
    expect(before).toContain('Die Szenarien werden auf der Seite „Ergebnis“ verglichen.');
    expect(before).toContain('Zum Ergebnis');
    expect(before).not.toContain('class="tiles"');
    for (const gone of ['<table', 'Alle Szenarien rechnen', 'Läufe je Szenario', '<select'])
      expect(before).not.toContain(gone);
    // At the end of the run the tiles stand above the line, and still no table.
    app.dispatch({ name: 'run.finish', args: {} });
    const after = band();
    expect(after).toContain('class="tiles"');
    expect(after).toContain('Zum Ergebnis');
    expect(after).not.toContain('<table');
    app.dispatch({ name: 'scenario.variant', args: { name: 'Dritter Scanplatz' } });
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

  describe('the page of the result (H177)', () => {
    const noop = () => undefined;
    const text = (html: string) =>
      html
        .replaceAll(' ', ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    const hall = () => {
      const app = createApp();
      for (const file of [
        'sortierung.json',
        'sortierung.scenario.json',
        'sortierung.language.json',
        'sortierung.mapping.json',
      ])
        for (const command of commandsFor(file, readExample(file))) app.dispatch(command);
      return app.getState();
    };
    /** The page as the interface draws it, with what was computed for `runs` runs, or before anything was. */
    const page = (
      state: AppState,
      runs: number,
      how: { computed?: boolean; progress?: { done: number; of: number }; cancelled?: boolean } = {},
    ) => {
      const net = state.net as NonNullable<typeof state.net>;
      const applied = scenariosOf(state);
      const kept =
        how.computed === false
          ? undefined
          : {
              key: comparisonKey(netHash(net), applied, runs),
              runs,
              all: applied.map((x) => ({ ...x, runs: figuresOfRuns(net, x.scenario, runs) })),
            };
      return renderToStaticMarkup(
        createElement(ResultPage, {
          state,
          lang: 'de',
          t: TEXTS.de,
          runs,
          setRuns: noop,
          view: noop,
          job: { kept, progress: how.progress, cancelled: how.cancelled ?? false, run: noop, cancel: noop },
        }),
      ).replaceAll(' ', ' ');
    };

    it('has the head, the sentence of findings, one column per scenario and the rows in groups', () => {
      const html = page(hall(), 10);
      expect(html).toContain('<h1 id="oc-h">Ergebnis</h1>');
      expect(text(html)).toContain(
        'Mittel aus 10 Läufen je Szenario. Unter jedem Wert steht die Spanne, in der 8 von 10 Läufen liegen.',
      );
      expect(html).toContain('<option value="10" selected="">10</option>');
      expect(html).toContain('Neu rechnen');
      // The sentence is made by the tool, the first clause strong.
      expect(html).toMatch(
        /<p class="oc-findings">.*(Dritter Scanplatz|ändert sie nicht|verkürzt|verlängert)/,
      );
      // A real table with scope on its headers: a column per scenario, a row group per group.
      expect(html.match(/<th scope="col"/g)).toHaveLength(2);
      expect(html).toContain('<th scope="rowgroup"');
      expect(html.match(/<th scope="row"/g)?.length).toBeGreaterThan(3);
      expect(html).toContain('<b>Basis</b>');
      expect(html).toContain('<b>Dritter Scanplatz</b>');
      expect(html).toMatch(/<p class="oc-change">Anzahl Scanplätze 2 → 3<\/p>/);
      expect(html.match(/>Lauf ansehen</g)).toHaveLength(2);
      expect(html).toContain('aria-label="Lauf ansehen: Dritter Scanplatz"');
      for (const group of ['Zeit', 'Durchsatz', 'Auslastung'])
        expect(html).toContain(`class="oc-c oc-lead oc-g">${group}</th>`);
      // A chip with the change against the base in the cells of the variant only; the base has none.
      const [base, variant] = html.split('<b>Dritter Scanplatz</b>');
      expect(base).not.toContain('class="chip');
      expect(variant).toMatch(/class="chip (better|worse|neutral)"/);
      // The span stands under each value as text; the bar is decoration.
      expect(html).toMatch(/<small class="oc-span">[^<]+ – [^<]+<\/small>/);
      expect(html).toContain('<div class="oc-bar" aria-hidden="true">');
      expect(html).toContain('class="base"');
      // Under the table: what the dashed line is.
      expect(text(html)).toContain(
        'Der gestrichelte Strich in den Balken der Szenarien zeigt den Wert der Basis.',
      );
    });

    it('says "kaum Streuung" where both ends of the span read the same', () => {
      expect(page(hall(), 10)).toContain('kaum Streuung');
    });

    it('tells the span as the smallest and the largest value below 10 runs, and has no span for one run', () => {
      expect(text(page(hall(), 3))).toContain(
        'Mittel aus 3 Läufen je Szenario. Unter jedem Wert stehen der kleinste und der größte Wert.',
      );
      const one = page(hall(), 1);
      expect(text(one)).toContain('Ein Lauf je Szenario.');
      expect(one).not.toContain('oc-span');
      expect(one).not.toContain('class="range"');
      expect(one).not.toContain('gestrichelte');
      // The tick of the mean and the line of the base are still there.
      expect(one).toContain('class="mean"');
      expect(one).toContain('class="base"');
    });

    it('shows one column and no sentence for a net without variants, and a note where every case was done', () => {
      const app = createApp();
      for (const file of ['druckerei-daten.json', 'druckerei-daten.scenario.json'])
        for (const command of commandsFor(file, readExample(file))) app.dispatch(command);
      const html = page(app.getState(), 3);
      expect(html.match(/<th scope="col"/g)).toHaveLength(1);
      expect(html).toContain('<b>Basis</b>');
      expect(html).not.toContain('oc-findings');
      expect(html).not.toContain('class="chip');
      expect(html).not.toContain('class="base"');
      expect(text(html)).toMatch(/Alle Fälle wurden in allen Läufen fertig: \d+ von \d+ je Szenario\./);
      // Then the cases need no row of their own.
      expect(html).not.toContain('>Fertige Fälle<');
      // Printing waits for the sun, so the printers are measured over the hours of the sun, and the page says so.
      expect(text(html)).toContain('Auslastung von Drucker frei: Anteil der Zeit, in der „Sonne“ gilt.');
      // The sorting hall has no influence from outside: no such note.
      expect(page(hall(), 1)).not.toContain('Anteil der Zeit, in der');
    });

    it('works for a simple net that counts no time: steps instead of times', () => {
      const html = page(appFor('folge.wfn', 0).props().state, 1);
      expect(html).toContain('Schritte bis zum Ende');
      expect(html).not.toContain('Durchlaufzeit');
      expect(html).not.toContain('Auslastung');
    });

    it('shows "–" and the reason for a scenario whose runs did not end', () => {
      const state = hall();
      const scenario = state.scenario as Scenario;
      const app = createApp();
      for (const file of [
        'sortierung.json',
        'sortierung.scenario.json',
        'sortierung.language.json',
        'sortierung.mapping.json',
      ])
        for (const command of commandsFor(file, readExample(file))) app.dispatch(command);
      app.dispatch({ name: 'scenario.set', args: { scenario: { ...scenario, policy: { name: 'manual' } } } });
      const html = page(app.getState(), 2);
      expect(html).toContain('>–</td>');
      expect(html).toContain(TEXTS.de.noOutcome);
      expect(html).not.toContain('oc-findings');
    });

    it('shows the progress and "Abbrechen" in place of the controls, and says after a cancel that it was cancelled', () => {
      const computing = page(hall(), 10, { computed: false, progress: { done: 12, of: 30 } });
      expect(computing).toContain('12 von 30 Läufen');
      expect(computing).toContain('Abbrechen');
      expect(computing).not.toContain('Neu rechnen');
      expect(computing).not.toContain('<table');
      const cancelled = page(hall(), 10, { computed: false, cancelled: true });
      expect(cancelled).toContain('Die Rechnung wurde abgebrochen.');
      expect(cancelled).toContain('Neu rechnen');
      // An earlier computation stays visible while a new one runs.
      expect(page(hall(), 10, { progress: { done: 1, of: 30 } })).toContain('<table');
    });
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
  const strip = (state: AppState, interviewing: boolean, resulting = false) =>
    renderToStaticMarkup(
      createElement(GuideStrip, {
        state,
        t,
        interviewing,
        resulting,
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
    expect(html).toMatch(
      /<li><button type="button" class="guide-step" aria-current="step"><span class="n">2<\/span>Interview<\/button>/,
    );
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
    // A JSON net that is not on the page of the result: the way to it, at the end of the run too.
    expect(strip(app.getState(), false)).toContain('Das Netz ist bereit.');
    expect(strip(app.getState(), false)).toContain('Zum Ergebnis');
    expect(strip(app.getState(), false)).not.toContain('Bis zum Ende rechnen');
    app.dispatch({ name: 'run.finish' });
    expect(strip(app.getState(), false)).toContain('Zum Ergebnis');
    // On the page of the result step 4 is the current one, and the strip has no hint and no button.
    const there = strip(app.getState(), false, true);
    expect(there).toMatch(
      /<li><button[^>]*aria-current="step"[^>]*><span class="n">4<\/span>Simulieren und vergleichen/,
    );
    expect(there).not.toContain('guide-hint');
    expect(there).not.toContain('<button type="button" class="button');
  });
});

describe('the end of the interview (H177)', () => {
  const t = TEXTS.de;
  const noop = () => undefined;
  const open = (files: string[]) => {
    const app = createApp();
    for (const file of files)
      for (const command of commandsFor(file, readExample(file))) app.dispatch(command);
    return app.getState();
  };
  const simple = () => open(['druckfertigung.wfn', 'druckfertigung.scenario.json']);
  const json = () => open(['druckerei-daten.json', 'druckerei-daten.scenario.json']);
  /** The page with a route to a language model that is ready or not; `on` is the user's own choice of the checkbox. */
  const page = (state: AppState, ready: boolean, on?: boolean) => {
    const copilot = {
      ready,
      busy: false,
      model: 'gemma4:31b',
      proposeData: async () => 'none',
    } as unknown as Copilot;
    const props = {
      state,
      shown: { marking: {}, busy: {} },
      lang: 'de',
      t,
      send: noop,
    } as unknown as ViewProps;
    const html = renderToStaticMarkup(
      createElement(InterviewPage, {
        props,
        close: noop,
        copilot,
        showCard: noop,
        enrich: { on, set: noop },
      }),
    );
    return html.slice(html.indexOf('class="iv-actions"'));
  };

  it('has one primary button for a simple net, Save at the left, and a checkbox that is on while a route is ready', () => {
    const footer = page(simple(), true);
    expect(footer.match(/class="button primary"/g)).toHaveLength(1);
    expect(footer).toMatch(
      /<button type="button" id="iv-convert" class="button primary"[^>]*>.*JSON-Netz bilden/,
    );
    // Save comes first and is outlined; "Vorschlag erzeugen" and the extra button are gone.
    expect(footer.indexOf('Speichern')).toBeLessThan(
      footer.indexOf('Daten und Regeln vom Sprachmodell ergänzen'),
    );
    expect(footer).toMatch(/class="button outlined iv-save"/);
    expect(footer).not.toContain('Vorschlag erzeugen');
    expect(footer).not.toContain('Daten und Regeln vorschlagen');
    expect(footer).toMatch(/<input type="checkbox" checked=""\/>Daten und Regeln vom Sprachmodell ergänzen/);
    expect(footer).toContain('<span class="iv-quiet">gemma4:31b</span>');
  });

  it('turns the checkbox off and disables it without a route, with a hint where to choose one', () => {
    const footer = page(simple(), false);
    expect(footer).toMatch(/<input type="checkbox" disabled=""\/>/);
    expect(footer).not.toContain('checked=""');
    expect(footer).toContain(t.interviewEnrichNoRoute);
    expect(footer).not.toContain('gemma4:31b');
    // Even a user who chose it on cannot have it on without a route.
    expect(page(simple(), false, true)).not.toContain('checked=""');
  });

  it('lets the choice of the user win over the default', () => {
    expect(page(simple(), true, false)).not.toContain('checked=""');
    expect(page(simple(), true, false)).not.toMatch(/<input type="checkbox" disabled/);
    expect(page(simple(), true, true)).toContain('checked=""');
  });

  it('keeps "Vorschlag erzeugen" as outlined and makes "Daten und Regeln vorschlagen" the primary button for a JSON net', () => {
    const ready = page(json(), true);
    expect(ready.match(/class="button primary"/g)).toHaveLength(1);
    expect(ready).toMatch(/class="button primary"[^>]*>.*Daten und Regeln vorschlagen/);
    expect(ready).toMatch(/class="button outlined"[^>]*>.*Vorschlag erzeugen/);
    expect(ready).not.toContain('id="iv-convert"');
    expect(ready).not.toContain('type="checkbox"');
    const without = page(json(), false);
    expect(without).toMatch(/class="button primary" disabled=""/);
    expect(without).toContain(t.interviewDataNoRoute);
  });

  it('folds the field for the words of a person into "+ Wortlaut dazu" until there is text', () => {
    const html = (state: AppState) =>
      renderToStaticMarkup(
        createElement(InterviewPage, {
          props: {
            state,
            shown: { marking: {}, busy: {} },
            lang: 'de',
            t,
            send: noop,
          } as unknown as ViewProps,
          close: noop,
          copilot: { ready: false, busy: false } as unknown as Copilot,
          showCard: noop,
          enrich: { on: undefined, set: noop },
        }),
      );
    const empty = html(simple());
    expect(empty).toContain('>+ Wortlaut dazu</button>');
    expect(empty).not.toContain('placeholder="Wortlaut"');
    // The interview of the print shop has words behind the sun: that field shows, the others stay folded.
    const filled = html(
      open(['druckfertigung.wfn', 'druckfertigung.scenario.json', 'druckfertigung.interview.json']),
    );
    expect(filled).toContain('value="Die Dachanlage liefert Strom, solange die Sonne scheint."');
    // Whether work that was begun rests outside the hours of an influence is asked with it, and is off (H179).
    expect(filled).toContain('Begonnene Arbeit ruht außerhalb dieser Zeit und geht danach weiter');
    expect(filled.match(/placeholder="Wortlaut"/g)).toHaveLength(1);
    expect(filled).toContain('>+ Wortlaut dazu</button>');
  });
});

describe('the chip of a change against the base (H177)', () => {
  const t = TEXTS.de;
  const lower = { better: -1 as const, show: String };
  // Ten runs of the base: mean 100, eight of ten between 60 and 130.
  const base = { mean: 100, low: 60, high: 130, of: 10 };

  it('says better or worse only outside the span of the runs of the base, and the number in any case', () => {
    expect(changeOf(lower, 50, base, t)).toMatchObject({ kind: 'better', text: '−50 %' });
    expect(changeOf(lower, 150, base, t)).toMatchObject({ kind: 'worse', text: '+50 %' });
    expect(changeOf(lower, 85, base, t)).toEqual({ kind: 'neutral', text: '−15 %', said: undefined });
    expect(changeOf(lower, 120, base, t)).toMatchObject({ kind: 'neutral', text: '+20 %' });
    expect(changeOf(lower, 101, base, t)).toMatchObject({ kind: 'neutral', text: t.chipSame });
  });

  it('takes every change of 3 % for one run, which has no span, and tells utilisation in points', () => {
    const one = { mean: 100, low: 100, high: 100, of: 1 };
    expect(changeOf(lower, 96, one, t)).toMatchObject({ kind: 'better', text: '−4 %' });
    const share = { mean: 0.4, low: 0.4, high: 0.4, of: 1 };
    expect(changeOf({ better: 0, points: true, show: String }, 0.55, share, t)).toMatchObject({
      kind: 'neutral',
      text: `+15 ${t.chipPoints}`,
    });
  });
});
