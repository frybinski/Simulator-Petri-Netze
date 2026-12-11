import '@petri/kernel-pt';
import {
  type AppState,
  ARRIVALS_LIMIT,
  type Assumption,
  applyNetChange,
  arrivalTimes,
  assumptionsOf,
  bindingsOf,
  commandDirectory,
  countsTime,
  createApp,
  domainOf,
  type Enrichment,
  elementsOf,
  emptyInterview,
  enabledOf,
  endOf,
  enrichmentFromInterview,
  type Interview,
  keyOf,
  markingOf,
  nextTime,
  OUTCOME_LIMIT,
  outcomeOf,
  previewChange,
  withAnswer,
  withAssumption,
  withSeed,
} from '@petri/commands';
import { stateAfter, view } from '@petri/domainview';
import { parseStream } from '@petri/engine';
import { formats } from '@petri/formats';
import { prepareJsonKernel } from '@petri/kernel-json';
import type { Net } from '@petri/model';
import { defaultScenario, type Scenario } from '@petri/scenario';
import { describe, expect, it } from 'vitest';
import { jsonnetWasm, loadExample, readExample, readFixture } from './examples.ts';

// The commands on a JSON net need Jsonnet before its kernel is created.
await prepareJsonKernel(jsonnetWasm());

const b1 = loadExample('druckfertigung.wfn');

/** An application with B1 loaded. */
/** The figures of the run shown, once it has gone to its end. */
const outcomeAfter = (run: (name: string, args?: unknown) => unknown, state: () => AppState) => {
  run('run.finish');
  return outcomeOf(state());
};

function app() {
  const instance = createApp();
  const run = (name: string, args?: unknown) => instance.dispatch({ name, args });
  run('net.load', { name: 'druckfertigung', format: 'wfn', text: readExample('druckfertigung.wfn') });
  return { state: () => instance.getState(), run, subscribe: instance.subscribe };
}

/** An inspection step after the removal, and no way back for a misprint. */
const CHANGE = `
  ADD place p_geprueft "Teil geprüft"
  ADD t_pruefen "Prüfen" : p_entnommen -> p_geprueft
  MOD t_gut "Teil in Ordnung" : p_geprueft -> p_gut
  DEL t_fehl
`;
const CHANGED = formats.get('wfn').read(
  `start p_eingang "Auftrag eingegangen"
   place p_wartet "Auftrag wartet auf Druck"
   place p_gedruckt "Teil gedruckt"
   place p_entnommen "Teil entnommen"
   place p_geprueft "Teil geprüft"
   end p_gut "Auftrag versandfertig"
   t_eingang "Auftrag annehmen" : p_eingang -> p_wartet
   t_druck "Drucken" : p_wartet -> p_gedruckt
   t_entnahme "Entnehmen" : p_gedruckt -> p_entnommen
   t_pruefen "Prüfen" : p_entnommen -> p_geprueft
   t_gut "Teil in Ordnung" : p_geprueft -> p_gut`,
  'druckfertigung',
);

describe('directory of commands (FA-100, FA-101)', () => {
  it('names all commands with a description in both languages and a schema of the arguments', async () => {
    expect(commandDirectory.map((c) => c.name)).toEqual([
      'net.load',
      'scenario.set',
      'scenario.variant',
      'run.reset',
      'run.step',
      'run.back',
      'run.goto',
      'run.play',
      'run.pause',
      'run.finish',
      'run.fire',
      'run.arrive',
      'events.load',
      'select',
      'change.propose',
      'change.confirm',
      'change.reject',
      'interview.set',
      'undo',
      'redo',
      'language.load',
      'mapping.load',
      'export',
    ]);
    for (const command of commandDirectory) {
      expect(command.description.de).toMatch(/\S/);
      expect(command.description.en).toMatch(/\S/);
      expect(command.args).toMatchObject({ type: 'object', additionalProperties: false });
    }
    await expect(`${JSON.stringify(commandDirectory, null, 2)}\n`).toMatchFileSnapshot(
      '../docs/schemas/commands.json',
    );
  });

  it('takes a command as data and checks its arguments against the schema', () => {
    const { run, state } = app();
    const command = JSON.parse('{"name":"run.arrive","args":{"count":2}}');
    expect(createApp().dispatch.length).toBe(1);
    run(command.name, command.args);
    expect(markingOf(state())).toEqual({ p_eingang: 3 });
    expect(() => run('run.arrive', { count: 0 })).toThrow("command 'run.arrive': /count");
    expect(() => run('run.step', { fast: true })).toThrow("command 'run.step': unsupported field 'fast'");
    expect(() => run('run.fly')).toThrow("unknown command 'run.fly'");
    expect(() => createApp().dispatch({ name: 'run.step' })).toThrow('no net is loaded');
  });
});

describe('commands of the run', () => {
  it('loads a net with the default scenario and a fresh run', () => {
    const { state } = app();
    expect(state()).toMatchObject({
      net: b1,
      scenario: { cases: 1, policy: { name: 'random' }, seed: 1 },
      position: 0,
    });
    expect(markingOf(state())).toEqual({ p_eingang: 1 });
    expect(enabledOf(state())).toEqual(['t_eingang']);
  });

  it('steps forward and back without losing the bundles, and jumps to a state', () => {
    const { run, state } = app();
    for (let i = 0; i < 3; i++) run('run.step');
    expect(markingOf(state())).toEqual({ p_entnommen: 1 });
    run('run.back');
    run('run.back');
    expect(state()).toMatchObject({ position: 1, run: { bundles: { length: 3 } } });
    expect(markingOf(state())).toEqual({ p_wartet: 1 });
    // A past state: the enabled transitions come from the marking, not from the live run.
    expect(enabledOf(state())).toEqual(['t_druck']);
    expect(endOf(state())).toBeUndefined();
    run('run.step');
    expect(state().run?.bundles).toHaveLength(3);
    run('run.goto', { position: 0 });
    expect(markingOf(state())).toEqual({ p_eingang: 1 });
    expect(() => run('run.goto', { position: 4 })).toThrow('the run has only 3 bundles');
  });

  it('plays until the run ends, then pauses and names the end', () => {
    const { run, state } = app();
    run('run.play');
    expect(state().playing).toBe(true);
    while (state().playing) run('run.step');
    expect(endOf(state())).toMatchObject({ reason: 'completed' });
    expect(markingOf(state())).toEqual({ p_gut: 1 });
    run('run.play');
    run('run.pause');
    expect(state().playing).toBe(false);
  });

  it('play reckons the run to its end and keeps the position; the bundles are those of stepping (H183)', () => {
    for (const [name, format] of [
      ['druckfertigung', 'wfn'],
      ['reklamation', 'pnml'],
    ] as const) {
      const load = () => {
        const instance = createApp();
        const run = (command: string, args?: unknown) => instance.dispatch({ name: command, args });
        run('net.load', { name, format, text: readExample(`${name}.${format}`) });
        return { run, state: () => instance.getState() };
      };
      const stepped = load();
      stepped.run('run.finish');
      const played = load();
      played.run('run.step');
      played.run('run.play');
      // The position stays where it was shown; the run behind it is whole.
      expect(played.state()).toMatchObject({ position: 1, playing: true });
      expect(played.state().run?.bundles).toEqual(stepped.state().run?.bundles);
      expect(played.state().run?.bundles.length).toBeGreaterThan(1);
      // The end is named only where the view stands at it.
      expect(endOf(played.state())).toBeUndefined();
      // A step by hand from the middle still drops what follows.
      played.run('run.pause');
      played.run('run.arrive');
      expect(played.state().run?.bundles).toHaveLength(2);
    }
  });

  it('fires by hand and puts a case in; from a past state the run branches there', () => {
    const { run, state } = app();
    for (let i = 0; i < 3; i++) run('run.step');
    run('run.goto', { position: 1 });
    expect(() => run('run.fire', { transition: 't_gut' })).toThrow("transition 't_gut' is not enabled");
    expect(state().run?.bundles).toHaveLength(3);
    run('run.fire', { transition: 't_druck' });
    expect(state()).toMatchObject({ position: 2, run: { bundles: { length: 2 } } });
    run('run.arrive');
    run('run.arrive', { place: 'p_wartet', count: 2 });
    expect(markingOf(state())).toEqual({ p_eingang: 1, p_gedruckt: 1, p_wartet: 2 });
    expect(() => run('run.arrive', { place: 'p_nope' })).toThrow("unknown place 'p_nope'");
  });

  it('sets a scenario and resets the run', () => {
    const { run, state } = app();
    const scenario = { ...state().scenario, cases: 3, seed: 7 };
    run('run.step');
    run('scenario.set', { scenario });
    expect(state()).toMatchObject({ scenario: { cases: 3, seed: 7 }, position: 0 });
    expect(markingOf(state())).toEqual({ p_eingang: 3 });
    expect(() => run('scenario.set', { scenario: { ...scenario, kernel: 'colored' } })).toThrow(
      "unknown kernel 'colored'",
    );
    expect(() => run('scenario.set', { scenario: { ...scenario, providers: [{}] } })).toThrow(
      '/scenario/providers',
    );
    run('run.step');
    run('run.reset');
    expect(state().position).toBe(0);
  });

  it('selects elements of the net', () => {
    const { run, state } = app();
    run('select', { elements: ['t_druck', 'p_wartet'] });
    expect(state().selection).toEqual(['t_druck', 'p_wartet']);
    expect(() => run('select', { elements: ['t_nope'] })).toThrow("unknown element 't_nope'");
  });

  it('exports net, scenario and event stream, and replays a loaded stream without a kernel run', () => {
    const { run, state } = app();
    expect(() => run('export', { artifact: 'events' })).toThrow('the run has not ended');
    while (run('run.step'));
    const events = run('export', { artifact: 'events' }) as { name: string; text: string };
    expect(events.name).toBe('druckfertigung.events.jsonl');
    expect(parseStream(events.text).end.reason).toBe('completed');
    expect(run('export', { artifact: 'net', format: 'pnml' })).toMatchObject({ name: 'druckfertigung.pnml' });
    expect(JSON.parse((run('export', { artifact: 'scenario' }) as { text: string }).text)).toEqual(
      state().scenario,
    );

    run('events.load', { text: events.text });
    expect(state()).toMatchObject({ position: 0, replay: { end: { reason: 'completed' } } });
    run('run.step');
    expect(markingOf(state())).toEqual({ p_wartet: 1 });
    expect(enabledOf(state())).toEqual(['t_druck']);
    expect(() => run('run.fire', { transition: 't_druck' })).toThrow(
      'a loaded event stream cannot be changed',
    );
    while (run('run.step'));
    expect(endOf(state())).toMatchObject({ reason: 'completed' });
    expect((run('export', { artifact: 'events' }) as { text: string }).text).toBe(events.text);
    run('run.reset');
    expect(state().replay).toBeUndefined();

    run('net.load', { name: 'folge', format: 'wfn', text: readExample('folge.wfn') });
    expect(() => run('events.load', { text: events.text })).toThrow('belongs to another net');
  });

  it('tells its listeners after every command', () => {
    const { run, subscribe } = app();
    let calls = 0;
    const end = subscribe(() => calls++);
    run('run.step');
    run('run.back');
    end();
    run('run.step');
    expect(calls).toBe(2);
  });
});

describe('change sets (FA-103 to FA-105)', () => {
  it('applies ADD, MOD and DEL to the text of the net', () => {
    expect(applyNetChange(b1, CHANGE)).toEqual(CHANGED);
  });

  it('shows a proposed change before it takes effect, and changes the net only when confirmed', () => {
    const { run, state } = app();
    run('run.step');
    const id = run('change.propose', { target: 'net', content: CHANGE, note: 'Prüfschritt' });
    expect(state().changeSets).toEqual([
      { id: 'c1', target: 'net', content: CHANGE, origin: 'user', status: 'proposed', note: 'Prüfschritt' },
    ]);
    expect(state()).toMatchObject({ net: b1, position: 1 });
    expect(previewChange(state(), id as string)).toEqual({
      net: CHANGED,
      added: ['p_geprueft', 't_pruefen'],
      changed: ['t_gut'],
      removed: ['t_fehl'],
    });
    run('select', { elements: ['t_fehl', 't_gut'] });
    run('change.confirm', { id });
    expect(state()).toMatchObject({
      net: CHANGED,
      position: 0,
      selection: ['t_gut'],
      changeSets: [{ status: 'confirmed' }],
    });
    expect(() => run('change.confirm', { id })).toThrow("the change 'c1' is already confirmed");
  });

  it('rejects a proposed change', () => {
    const { run, state } = app();
    run('change.propose', { target: 'net', content: 'DEL t_fehl' });
    run('change.reject', { id: 'c1' });
    expect(state()).toMatchObject({ net: b1, changeSets: [{ status: 'rejected', note: '' }] });
    expect(() => run('change.reject', { id: 'c2' })).toThrow("no change with the id 'c2'");
  });

  it.each([
    ['ADD place p_wartet "Doppelt"', "change, line 1: 'p_wartet' exists already"],
    ['MOD t_neu "Neu" : p_wartet -> p_gut', "change, line 1: 't_neu' does not exist"],
    ['DEL t_fehl\nDEL t_fehl', "change, line 2: 't_fehl' does not exist"],
    ['DEL p_gedruckt', "change: place 'p_gedruckt' is not declared"],
    ['ADD t_neu "Neu" : p_wartet', 'change: cannot read \'t_neu "Neu" : p_wartet\''],
    ['ADD something else', "change, line 1: 'something else' does not start with a place or a transition"],
    ['REPLACE t_fehl', "change, line 1: expected 'ADD line', 'MOD line' or 'DEL key'"],
    ['DEL p_eingang', "change: exactly one line with 'start' is required"],
    ['\n  \n', 'change: no line with ADD, MOD or DEL'],
    [42, 'a change to the net is a text'],
  ])('a faulty change changes nothing and names the reason: %j', (content, reason) => {
    const { run, state } = app();
    const before = state();
    expect(() => run('change.propose', { target: 'net', content })).toThrow(reason);
    expect(state()).toEqual(before);
  });

  it('applies a confirmed change to the net as it is then, or not at all', () => {
    const { run, state } = app();
    run('change.propose', { target: 'net', content: 'DEL t_fehl' });
    run('change.propose', { target: 'net', content: 'MOD t_fehl "Ausschuss" : p_entnommen -> p_wartet' });
    run('change.confirm', { id: 'c1' });
    const net = state().net;
    expect(() => run('change.confirm', { id: 'c2' })).toThrow("change, line 1: 't_fehl' does not exist");
    expect(state()).toMatchObject({ net, changeSets: [{ status: 'confirmed' }, { status: 'proposed' }] });
  });

  it('works on the text version of a net from PNML, as far as the dialect carries the net', () => {
    const instance = createApp();
    const load = (name: string, format: string, text: string) =>
      instance.dispatch({ name: 'net.load', args: { name, format, text } });
    const propose = (content: string) =>
      instance.dispatch({ name: 'change.propose', args: { target: 'net', content } });
    load('b1', 'pnml', formats.get('pnml').write(b1));
    expect(propose('DEL t_fehl')).toBe('c1');
    load('ressourcen', 'pnml', readExample('ressourcen.pnml'));
    expect(() => propose('DEL t_2')).toThrow('change: the wfn dialect cannot carry this net');
  });

  it('proposes and confirms a change to the scenario', () => {
    const { run, state } = app();
    const scenario = { ...state().scenario, cases: 4 };
    run('change.propose', { target: 'scenario', content: scenario });
    expect(state().scenario?.cases).toBe(1);
    run('change.confirm', { id: 'c1' });
    expect(markingOf(state())).toEqual({ p_eingang: 4 });
    expect(() => run('change.propose', { target: 'scenario', content: { ...scenario, seed: -1 } })).toThrow(
      '/seed',
    );
  });
});

describe('undo and redo over the sequence of commands (FA-102)', () => {
  it('restores the state before and after a command', () => {
    const { run, state } = app();
    run('change.propose', { target: 'net', content: CHANGE });
    run('change.confirm', { id: 'c1' });
    run('scenario.set', { scenario: { ...state().scenario, cases: 2 } });
    for (let i = 0; i < 3; i++) run('run.step');
    expect(state().history).toEqual({ undo: 4, redo: 0 });

    run('undo');
    expect(state()).toMatchObject({
      net: CHANGED,
      scenario: { cases: 1 },
      position: 0,
      history: { undo: 3, redo: 1 },
    });
    run('undo');
    expect(state()).toMatchObject({ net: b1, changeSets: [{ status: 'proposed' }] });
    run('undo');
    expect(state()).toMatchObject({ net: b1, changeSets: [], history: { undo: 1, redo: 3 } });

    run('redo');
    run('redo');
    expect(state()).toMatchObject({
      net: CHANGED,
      changeSets: [{ status: 'confirmed' }],
      scenario: { cases: 1 },
    });
    run('redo');
    expect(state()).toMatchObject({ scenario: { cases: 2 }, history: { undo: 4, redo: 0 } });
    expect(markingOf(state())).toEqual({ p_eingang: 2 });
    expect(() => run('redo')).toThrow('nothing to redo');
  });

  it('forgets what was undone once a new command follows, and keeps language and mapping in the sequence', () => {
    const { run, state } = app();
    run('language.load', { text: readFixture('druckfertigung.language.json') });
    run('mapping.load', { text: readFixture('druckfertigung.mapping.json') });
    expect(domainOf(state())).toMatchObject({
      findings: [],
      domain: { entries: { t_druck: { type: 'drucker' } } },
    });
    run('undo');
    expect(state().language?.types.map((t) => t.id)).toEqual(['drucker', 'auftrag', 'teil', 'ablage']);
    expect(state().mapping).toBeUndefined();
    expect(domainOf(state()).domain?.entries.t_druck.type).toBe('station');
    run('change.propose', { target: 'net', content: 'DEL t_fehl' });
    expect(state().history).toEqual({ undo: 3, redo: 0 });
    expect(() => run('language.load', { text: '{' })).toThrow('language:');
    expect(() => run('language.load', { text: '{"format":"language"}' })).toThrow('language: /');
    expect(() => run('mapping.load', { text: '{"format":"mapping","version":1}' })).toThrow('mapping: /');
    for (let i = 0; i < 3; i++) run('undo');
    expect(() => run('undo')).toThrow('nothing to undo');
    expect(state().net).toBeUndefined();
  });

  it('keeps the language when another net is loaded, and reports a dropped type', () => {
    const { run, state } = app();
    const file = JSON.parse(readFixture('druckfertigung.language.json'));
    file.types.push({ id: 'takt', singular: 'Takt', plural: 'Takte', idiom: 'group', origin: 'user' });
    run('language.load', { text: JSON.stringify(file) });
    run('mapping.load', { text: readFixture('druckfertigung.mapping.json') });
    run('net.load', { name: 'folge', format: 'wfn', text: readExample('folge.wfn') });
    expect(state().language?.id).toBe('druckfertigung');
    expect(state().mapping).toBeUndefined();
    expect(domainOf(state()).findings.map((f) => f.rule)).toEqual(['language/type']);
  });
});

describe('a run that counts time, through the commands', () => {
  it('looks ahead to the time of the next bundle and leaves the run as it was', () => {
    const { run, state } = app();
    expect(countsTime(state())).toBe(false);
    run('scenario.set', { scenario: { ...state().scenario, delays: { t_eingang: 2, t_druck: 8 } } });
    expect(countsTime(state())).toBe(true);
    // The first bundle starts the acceptance at time 0; its end is due at 2.
    expect(nextTime(state())).toBe(0);
    expect(state().run?.bundles).toHaveLength(0);
    run('run.step');
    const marking = markingOf(state());
    expect(nextTime(state())).toBe(2);
    expect(nextTime(state())).toBe(2);
    expect(state().run?.bundles).toHaveLength(1);
    expect(markingOf(state())).toEqual(marking);
    // The step that follows is the one that was seen.
    expect(run('run.step')).toMatchObject({
      seq: 2,
      time: 2,
      events: [{ type: 'end', transition: 't_eingang' }],
    });
    // A step back shows a bundle that is known: its time is read, not computed anew.
    run('run.back');
    expect(nextTime(state())).toBe(2);
  });

  it('counts time on a net with a delay, without a word of the scenario', () => {
    const instance = createApp();
    instance.dispatch({
      name: 'net.load',
      args: { name: 'druckerei', format: 'json', text: readExample('druckerei.json') },
    });
    expect(instance.getState().scenario?.delays).toBeUndefined();
    expect(countsTime(instance.getState())).toBe(true);
  });

  it('says nothing ahead where the policy leaves the choice to the caller, and at the end', () => {
    const { run, state } = app();
    run('scenario.set', { scenario: { ...state().scenario, policy: { name: 'manual' }, delays: {} } });
    expect(nextTime(state())).toBeUndefined();
    run('scenario.set', { scenario: { ...state().scenario, policy: { name: 'random' }, cases: 0 } });
    expect(nextTime(state())).toBeUndefined();
  });
});

describe('a JSON net through the commands (order B, FB-71)', () => {
  const opened = () => {
    const instance = createApp();
    const run = (name: string, args?: unknown) => instance.dispatch({ name, args });
    run('net.load', {
      name: 'druckerei-daten',
      format: 'json-net',
      text: readExample('druckerei-daten.json'),
    });
    return { state: () => instance.getState(), run };
  };
  const orders = (bindings: unknown[]) =>
    bindings.map((b) => (b as { variables: { auftrag: { auftrag: string } } }).variables.auftrag.auftrag);

  it('loads with the kernel for JSON nets and the marking of the net, and lists the bindings', () => {
    const { state } = opened();
    expect(state().scenario).toMatchObject({ kernel: 'json' });
    expect(state().scenario?.cases).toBeUndefined();
    expect(enabledOf(state())).toEqual(['t_eingang']);
    expect(orders(bindingsOf(state(), 't_eingang'))).toEqual(['A-1', 'A-2', 'A-3', 'A-4']);
    expect(bindingsOf(state(), 't_druck')).toEqual([]);
    expect(countsTime(state())).toBe(true);
  });

  it('fires under the binding with the index given, and knows the bindings of a past state', () => {
    const { run, state } = opened();
    expect(run('run.fire', { transition: 't_eingang', binding: 2 })).toMatchObject({
      events: [
        { type: 'start', transition: 't_eingang', binding: { auftrag: { auftrag: 'A-3' } }, until: 2 },
      ],
    });
    // The desk is taken; one step back it is free again, and the same four orders wait.
    expect(enabledOf(state())).toEqual([]);
    run('run.back');
    expect(enabledOf(state())).toEqual(['t_eingang']);
    expect(orders(bindingsOf(state(), 't_eingang'))).toEqual(['A-1', 'A-2', 'A-3', 'A-4']);
    expect(markingOf(state()).p_eingang).toHaveLength(4);
    expect(() => run('run.fire', { transition: 't_eingang', binding: 7 })).toThrow(
      'no binding with the index 7',
    );
    // A case of a JSON net is a document: a number of tokens is refused, and the run stays as it was.
    expect(() => run('run.arrive')).toThrow();
    expect(state().position).toBe(0);
  });

  it('changes a JSON net by a part of its file: entries replace those with the same key', () => {
    const { run, state } = opened();
    const file = JSON.parse(readExample('druckerei-daten.json'));
    const desk = { ...file.places.find((p: { id: string }) => p.id === 'r_annahme') };
    desk.marking = [{ name: 'Annahme 1' }, { name: 'Annahme 2' }];
    const part = {
      places: [desk],
      transitions: [{ id: 't_eingang', label: 'Auftrag annehmen', delay: 1 }],
      arcs: [{ source: 'p_eingang', target: 't_eingang', value: 'auftrag' }],
    };
    run('run.step');
    // As text, the way the column sends it; the confirmation says which change it confirmed.
    const id = run('change.propose', { target: 'net', content: JSON.stringify(part) });
    expect(previewChange(state(), id as string)).toMatchObject({
      added: [],
      changed: ['r_annahme', 't_eingang'],
      removed: [],
    });
    expect(run('change.confirm', { id })).toBe(id);
    // The run starts anew on the changed net: two desks, and an order is taken in one unit of time.
    expect(state().position).toBe(0);
    expect(markingOf(state()).r_annahme).toEqual(desk.marking);
    expect(state().net?.transitions.find((t) => t.id === 't_eingang')?.delay).toBe(1);
    // The same part as an object is the same change; what is not named stays as it was.
    expect(applyNetChange(state().net as never, part)).toEqual(state().net);
  });

  it.each([
    ['{ "places": [', 'change: '],
    ['[]', "change: expected an object with 'places', 'transitions' or 'arcs'"],
    ['{}', 'change: no place, transition or arc'],
    ['{ "nodes": [] }', "change: 'nodes' is not a list of places, transitions or arcs"],
    ['{ "places": [{ "id": "p_neu", "schema": true }] }', "change: 'p_neu' does not exist in 'places'"],
    ['{ "arcs": [{ "source": "p_gut", "target": "t_druck" }] }', "'p_gut -> t_druck' does not exist"],
    // The result is read like a file: a marking that its schema does not take is refused.
    ['{ "places": [{ "id": "r_annahme", "schema": { "maxItems": 0 }, "marking": [1] }] }', 'r_annahme'],
    ['DEL t_fehl', 'change: '],
  ])('a faulty change to a JSON net changes nothing and names the reason: %j', (content, reason) => {
    const { run, state } = opened();
    const before = state();
    expect(() => run('change.propose', { target: 'net', content })).toThrow(reason);
    expect(state()).toEqual(before);
  });
});

describe('assumptions of a run, set from the domain view', () => {
  /** An example with its scenario and its mapping, and a way to set one of its assumptions. */
  const opened = (name: string, format: string) => {
    const instance = createApp();
    const run = (command: string, args?: unknown) => instance.dispatch({ name: command, args });
    const state = () => instance.getState();
    run('net.load', { name, format, text: readExample(`${name}.json`) });
    run('scenario.set', { scenario: JSON.parse(readExample(`${name}.scenario.json`)) });
    run('language.load', { text: readExample('druckfertigung.language.json') });
    run('mapping.load', { text: readExample(`${name}.mapping.json`) });
    const of = (kind: string, element: string) => {
      const found = assumptionsOf(state()).find((a) => a.kind === kind && a.element === element);
      if (!found) throw new Error(`no assumption ${kind} ${element}`);
      return found;
    };
    const set = (kind: string, element: string, value?: number) =>
      run('scenario.set', { scenario: withAssumption(state(), of(kind, element), value) });
    return { state, run, of, set };
  };

  it('derives cases, numbers and durations from the net, named as the domain view names them', () => {
    const { state } = opened('druckerei', 'json');
    const short = assumptionsOf(state()).map((a) => [a.kind, a.name, a.value, a.own, a.at.join(' ')]);
    expect(short).toEqual([
      ['cases', 'Auftrag eingegangen', 4, undefined, 'p_eingang'],
      // The run counts time: the cases that arrive during it, here two at time 6 as the scenario says.
      ['arrivals', 'Auftrag eingegangen', 2, undefined, 'p_eingang'],
      // Said as a rate: two per period, a period of 6 units of time, one period.
      ['period', 'Auftrag eingegangen', 6, undefined, 'p_eingang'],
      ['periods', 'Auftrag eingegangen', 1, undefined, 'p_eingang'],
      ['random', 'Auftrag eingegangen', 0, undefined, 'p_eingang'],
      // In the order of the picture, from left to right.
      ['count', 'Annahme', 1, 1, 'r_annahme t_eingang'],
      ['count', 'Drucker', 2, 2, 'r_drucker t_druck'],
      ['count', 'Prüfstation', 1, 1, 'r_pruefung t_fehl t_gut'],
      ['count', 'Roboter', 1, 1, 'r_roboter t_entnahme'],
      ['delay', 'Auftrag annehmen', 2, 2, 't_eingang'],
      ['delay', 'Drucken', 8, 8, 't_druck'],
      ['delay', 'Fehldruck', 2, 2, 't_fehl'],
      ['delay', 'Teil entnehmen', 3, 3, 't_entnahme'],
      ['delay', 'Teil in Ordnung', 2, 2, 't_gut'],
    ]);
  });

  it('sets how many cases arrive per period, how long a period is and how many there are, even or at random', () => {
    const { state, run, of, set } = opened('druckerei', 'json');
    const times = () => of('arrivals', 'p_eingang').times;
    const arrivals = () => state().scenario?.arrivals;
    const rate = () => ['arrivals', 'period', 'periods'].map((kind) => of(kind, 'p_eingang').value);
    // What the scenario says by hand is shown as it is: two cases, both at time 6. That is one period.
    expect(times()).toEqual([6, 6]);
    expect(rate()).toEqual([2, 6, 1]);
    // Six cases in a period of 6 is one per unit of time; in a period of 24 one every four.
    set('arrivals', 'p_eingang', 6);
    expect(times()).toEqual([1, 2, 3, 4, 5, 6]);
    set('period', 'p_eingang', 24);
    expect(arrivals()).toEqual(
      [4, 8, 12, 16, 20, 24].map((atTime) => ({ atTime, place: 'p_eingang', count: 1 })),
    );
    // Three periods: the same rate for three times as long. Another rate keeps period and periods.
    set('periods', 'p_eingang', 3);
    expect(rate()).toEqual([6, 24, 3]);
    expect(times()).toHaveLength(18);
    expect(times()?.at(-1)).toBe(72);
    set('arrivals', 'p_eingang', 2);
    expect(times()).toEqual([12, 24, 36, 48, 60, 72]);
    // The period stays with the scenario through other assumptions and through undo.
    set('count', 'r_drucker', 3);
    expect(rate()).toEqual([2, 24, 3]);
    run('undo');
    expect(rate()).toEqual([2, 24, 3]);
    // A scenario names each arrival and no rate: set as a file, its arrivals are one period again.
    run('scenario.set', { scenario: { ...state().scenario } });
    expect(rate()).toEqual([6, 72, 1]);
    // More cases than units of time arrive together.
    set('period', 'p_eingang', 24);
    set('arrivals', 'p_eingang', 48);
    expect(arrivals()).toHaveLength(24);
    expect(arrivals()?.every((a) => a.count === 2)).toBe(true);

    // At random: the same number until the same time, the times drawn with the seed of the scenario.
    set('arrivals', 'p_eingang', 6);
    set('random', 'p_eingang', 1);
    const drawn = times() as number[];
    expect(of('random', 'p_eingang').value).toBe(1);
    expect(drawn).toHaveLength(6);
    expect(drawn.at(-1)).toBe(24);
    expect(drawn).toEqual([...drawn].sort((a, b) => a - b));
    expect(drawn.every((time) => time >= 1 && time <= 24)).toBe(true);
    expect(drawn).not.toEqual([4, 8, 12, 16, 20, 24]);
    // The same assumptions give the same times (R-4); another seed draws them anew.
    set('random', 'p_eingang', 0);
    set('random', 'p_eingang', 1);
    expect(times()).toEqual(drawn);
    run('scenario.set', { scenario: withSeed(state(), 7) });
    expect(state().scenario?.seed).toBe(7);
    expect(of('random', 'p_eingang').value).toBe(1);
    expect(times()).not.toEqual(drawn);
    expect(times()?.at(-1)).toBe(24);
    // A seed that is set in the scenario by hand leaves the arrivals as they are: they are its data.
    const kept = times();
    run('scenario.set', { scenario: { ...state().scenario, seed: 8 } });
    expect(times()).toEqual(kept);
    expect(of('random', 'p_eingang').value).toBe(0);

    // The run takes them: four cases at the start and six that arrive leave the process.
    while (!endOf(state())) run('run.step');
    expect(endOf(state())).toMatchObject({ reason: 'completed' });
    expect(markingOf(state()).p_gut).toBe(10);

    // No case arrives: the scenario names no arrival, and there is nothing to spread.
    set('arrivals', 'p_eingang', 0);
    expect(arrivals()).toBeUndefined();
    expect(assumptionsOf(state()).map((a) => a.kind)).not.toContain('period');
    // The first ones arrive one per unit of time, until a time is said. An arrival elsewhere stays.
    run('scenario.set', {
      scenario: { ...state().scenario, arrivals: [{ atTime: 3, place: 'p_wartet', count: 1 }] },
    });
    set('arrivals', 'p_eingang', 3);
    expect(arrivals()).toEqual([
      { atTime: 3, place: 'p_wartet', count: 1 },
      ...[1, 2, 3].map((atTime) => ({ atTime, place: 'p_eingang', count: 1 })),
    ]);
    // Every case has a time of its own, so their number has a limit.
    set('arrivals', 'p_eingang', 1_000_000);
    expect(of('arrivals', 'p_eingang').value).toBe(ARRIVALS_LIMIT);
  });

  it('offers arrivals only where the run counts time, and goes back to those of an interview', () => {
    const { run, state } = app();
    expect(assumptionsOf(state()).map((a) => a.kind)).toEqual(['cases']);
    run('language.load', { text: readExample('druckfertigung.language.json') });
    run('mapping.load', { text: readExample('druckfertigung.mapping.json') });
    const content = JSON.parse(readExample('druckfertigung.enrichment.json'));
    run('change.confirm', { id: run('change.propose', { target: 'net', content }) });
    const of = (kind: string) => assumptionsOf(state()).find((a) => a.kind === kind) as Assumption;
    run('scenario.set', { scenario: withAssumption(state(), of('arrivals'), 5) });
    run('scenario.set', { scenario: withAssumption(state(), of('period'), 20) });
    expect(of('arrivals')).toMatchObject({ value: 5, own: 2, times: [4, 8, 12, 16, 20] });
    expect(of('period')).toMatchObject({ value: 20, own: 6 });
    expect(of('periods')).toMatchObject({ value: 1, own: 1 });
    // Back to the interview: two cases, both at time 6, which is no even spread.
    run('scenario.set', { scenario: withAssumption(state(), of('period')) });
    expect(state().scenario?.arrivals).toEqual([{ atTime: 6, place: 'p_eingang', count: 2 }]);
  });

  it('sets a number of a capacity in the scenario, and the domain view draws that many', () => {
    const { state, of, set } = opened('druckerei', 'json');
    set('count', 'r_drucker', 3);
    // A number of tokens needs the complete marking: the cases are the tokens of the start place there.
    expect(state().scenario?.cases).toBeUndefined();
    expect(state().scenario?.initialMarking).toEqual({
      p_eingang: 4,
      r_annahme: 1,
      r_drucker: 3,
      r_pruefung: 1,
      r_roboter: 1,
    });
    expect(of('count', 'r_drucker')).toMatchObject({ value: 3, own: 2 });
    // The net is the same: its mapping still belongs to it, and the picture has three fields.
    const { domain, findings } = domainOf(state());
    expect(findings).toEqual([]);
    expect(domain?.layout.fields.r_drucker[0].cells).toHaveLength(3);
    const picture = view(domain as never, stateAfter(state().run as never, 0)).find(
      (p) => p.key === 'r_drucker',
    );
    expect(picture).toMatchObject({ available: 3, total: 3 });

    // Cases go to the start place of the marking now; a number without a value is that of the net again.
    set('cases', 'p_eingang', 7);
    set('count', 'r_drucker');
    expect(state().scenario?.initialMarking).toMatchObject({ p_eingang: 7, r_drucker: 2 });
    expect(domainOf(state()).domain?.layout.fields.r_drucker[0].cells).toHaveLength(2);
  });

  it('sets cases and a duration where the scenario has them, and takes a duration back', () => {
    const { state, of, set } = opened('druckerei', 'json');
    set('cases', 'p_eingang', 9);
    expect(state().scenario).toMatchObject({ cases: 9 });
    expect(state().scenario?.initialMarking).toBeUndefined();
    set('delay', 't_druck', 5);
    expect(state().scenario?.delays).toEqual({ t_druck: 5 });
    expect(of('delay', 't_druck')).toMatchObject({ value: 5, own: 8 });
    set('delay', 't_druck');
    expect(state().scenario?.delays).toEqual({});
    expect(of('delay', 't_druck')).toMatchObject({ value: 8, own: 8 });
    // Each of them is a command of its own: it can be undone.
    expect(state().history.undo).toBeGreaterThanOrEqual(3);
  });

  it('adds documents to a place of a JSON net as copies of the last one, numbered on', () => {
    const { state, of, set } = opened('druckerei-daten', 'json-net');
    // The duration of printing comes from the data of the order.
    expect(of('delay', 't_druck')).toMatchObject({ value: undefined, own: undefined });
    const printers = () =>
      (markingOf(state()).r_drucker as { name: string }[]).map((document) => document.name);

    set('count', 'r_drucker', 4);
    expect(printers()).toEqual(['Drucker 1', 'Drucker 2', 'Drucker 3', 'Drucker 4']);
    expect(of('count', 'r_drucker')).toMatchObject({ value: 4, own: 2 });
    // Fewer are the first ones; more again are those of the net before copies are made.
    set('count', 'r_drucker', 1);
    expect(printers()).toEqual(['Drucker 1']);
    set('count', 'r_drucker', 3);
    expect(printers()).toEqual(['Drucker 1', 'Drucker 2', 'Drucker 3']);
    set('count', 'r_drucker');
    expect(printers()).toEqual(['Drucker 1', 'Drucker 2']);
    // A name without a number is copied as it is. The orders of the net stay.
    set('count', 'r_roboter', 2);
    expect(state().run?.header.initialMarking.r_roboter).toEqual([{ name: 'Roboter' }, { name: 'Roboter' }]);
    expect(state().run?.header.initialMarking.p_eingang).toHaveLength(4);
    // A duration that is set replaces the one from the data; taken back, the data say it again.
    set('delay', 't_druck', 1);
    expect(of('delay', 't_druck')).toMatchObject({ value: 1, own: undefined });
    set('delay', 't_druck');
    expect(of('delay', 't_druck').value).toBeUndefined();
  });

  it('offers sunrise and sunset for the sun of a JSON net, none for its tokens, and a later sunset changes the outcome', () => {
    const { state, run, of, set } = opened('druckerei-daten', 'json-net');
    expect(assumptionsOf(state()).some((a) => a.kind === 'count' && a.element === 'u_sonne')).toBe(false);
    expect(of('sunrise', 'u_sonne')).toMatchObject({ value: 6, own: 6 });
    expect(of('sunset', 'u_sonne')).toMatchObject({ value: 20, own: 20 });
    expect(outcomeAfter(run, state)?.use).not.toHaveProperty('u_sonne');
    expect(outcomeAfter(run, state)?.waiting).not.toHaveProperty('u_sonne');
    const before = outcomeAfter(run, state)?.time as number;
    // Clamped: the sunset is after the sunrise, and the sun stays within the day. A count of the
    // printers writes the sun into the marking, although it is off at time 0.
    set('sunset', 'u_sonne', 7);
    expect(of('sunset', 'u_sonne').value).toBe(7);
    set('sunrise', 'u_sonne', 12);
    expect(of('sunrise', 'u_sonne').value).toBe(6);
    set('count', 'r_drucker', 3);
    expect(state().scenario?.initialMarking?.u_sonne).toEqual([{ name: 'Sonne' }]);
    expect(outcomeAfter(run, state)?.time).toBeGreaterThan(before);
  });

  it('offers the power of a print, and a later sunset or a higher power changes the energy', () => {
    const { state, run, of, set } = opened('druckerei-daten', 'json-net');
    expect(of('power', 't_druck')).toMatchObject({ value: 250, own: 250, at: ['t_druck'] });
    // 50 hours of printing at 250 W, 3 of them at night.
    expect(outcomeAfter(run, state)?.energy).toEqual({ total: 12500, grid: 750 });
    set('sunset', 'u_sonne', 23);
    // A later sunset lets more prints begin in the evening, and they end at night.
    expect(outcomeAfter(run, state)?.energy).toEqual({ total: 12500, grid: 1750 });
    set('power', 't_druck', 500);
    expect(of('power', 't_druck').value).toBe(500);
    expect(outcomeAfter(run, state)?.energy).toEqual({ total: 25000, grid: 3500 });
    set('power', 't_druck', -5);
    expect(of('power', 't_druck').value).toBe(0);
  });

  it('lets the cases of a JSON net be set: more of them are copies of its orders in turn, numbered on', () => {
    const { state, run, of, set } = opened('druckerei-daten', 'json-net');
    const orders = (documents: unknown) =>
      (documents as { auftrag: string; teil: string }[]).map((order) => `${order.auftrag} ${order.teil}`);
    const arriving = () => (state().scenario?.arrivals ?? []).map((a) => [a.atTime, ...orders(a.documents)]);
    const rate = () => ['arrivals', 'period', 'periods', 'random'].map((kind) => of(kind, 'p_eingang').value);
    // The net says four orders; the scenario lets two more arrive at time 6.
    expect(of('cases', 'p_eingang')).toMatchObject({ value: 4, own: 4 });
    expect(rate()).toEqual([2, 6, 1, 0]);
    expect(arriving()).toEqual([[6, 'A-5 Hebel', 'A-6 Klammer']]);
    // Six orders at the start: the fifth and the sixth are like the first and the second.
    set('cases', 'p_eingang', 6);
    expect(orders(markingOf(state()).p_eingang)).toEqual([
      'A-1 Halter',
      'A-2 Gehäuse',
      'A-3 Zahnrad',
      'A-4 Deckel',
      'A-5 Halter',
      'A-6 Gehäuse',
    ]);
    expect(state().scenario?.cases).toBeUndefined();
    set('cases', 'p_eingang', 4);
    expect(of('cases', 'p_eingang')).toMatchObject({ value: 4, own: 4 });

    // "Three a day for two days": the orders that arrived before come first, then copies of those of
    // the net in turn, numbered on after the four at the start.
    set('period', 'p_eingang', 24);
    set('arrivals', 'p_eingang', 3);
    set('periods', 'p_eingang', 2);
    expect(rate()).toEqual([3, 24, 2, 0]);
    expect(arriving()).toEqual([
      [8, 'A-5 Hebel'],
      [16, 'A-6 Klammer'],
      [24, 'A-7 Zahnrad'],
      [32, 'A-8 Deckel'],
      [40, 'A-9 Halter'],
      [48, 'A-10 Gehäuse'],
    ]);
    // At random the same orders arrive at times that are drawn; another seed draws other times.
    set('random', 'p_eingang', 1);
    const drawn = arriving();
    expect(drawn.flatMap(([, ...names]) => names)).toEqual([
      'A-5 Hebel',
      'A-6 Klammer',
      'A-7 Zahnrad',
      'A-8 Deckel',
      'A-9 Halter',
      'A-10 Gehäuse',
    ]);
    expect(drawn.at(-1)?.[0]).toBe(48);
    run('scenario.set', { scenario: withSeed(state(), 7) });
    expect(rate()).toEqual([3, 24, 2, 1]);
    expect(arriving()).not.toEqual(drawn);
    // The run takes them: ten orders leave, and the outcome counts them.
    expect(outcomeAfter(run, state)).toMatchObject({ reason: 'completed', entered: 10, left: 10 });
    // No arrival: the scenario names none.
    set('arrivals', 'p_eingang', 0);
    expect(state().scenario?.arrivals).toBeUndefined();
  });

  it('has none for a loaded event stream, without a domain view, and no duration where no time counts', () => {
    const { state, run } = opened('druckerei', 'json');
    while (!endOf(state())) run('run.step');
    const events = run('export', { artifact: 'events' }) as { text: string };
    run('events.load', { text: events.text });
    expect(assumptionsOf(state())).toEqual([]);

    const plain = app();
    expect(assumptionsOf(plain.state()).map((a) => a.kind)).toEqual(['cases']);
    expect(assumptionsOf(plain.state(), undefined)).toEqual(assumptionsOf(plain.state()));
    plain.run('net.load', {
      name: 'zwei',
      format: 'wfn',
      text: 'start p_a "A"\nend p_b "B"\nend p_c "C"\nt_x "X" : p_a -> p_b, p_c\n',
    });
    expect(assumptionsOf(plain.state())).toEqual([]);
  });

  it('gives the figures of the run shown, counted from its own event stream once it is at its end', () => {
    const { state, run, set } = opened('druckerei', 'json');
    // Not before the run has an end.
    expect(outcomeOf(state())).toBeUndefined();
    const before = outcomeAfter(run, state);
    // Six cases, four at the beginning and two at time 6; the last one leaves at time 55.
    expect(before).toMatchObject({ reason: 'completed', time: 55, entered: 6, left: 6 });
    expect(before?.cycle).toBeCloseTo(211 / 6);
    // Two printers that take 8 units for each of the prints: 88 of the 110 units they have.
    expect(before?.use.r_drucker).toBeCloseTo(0.8);
    expect(Object.keys(before?.use ?? {})).toEqual(['r_annahme', 'r_drucker', 'r_pruefung', 'r_roboter']);
    // What waits: no resource and not the end place. Most wait for a printer.
    expect(Object.keys(before?.waiting ?? {})).toEqual([
      'p_eingang',
      'p_entnommen',
      'p_gedruckt',
      'p_wartet',
    ]);
    expect(before?.waiting.p_wartet.most).toBe(3);
    // The position does not change them.
    run('run.back');
    expect(outcomeOf(state())).toEqual(before);

    // A third printer: the run ends earlier, each printer is used less, less waits for one.
    const base = state().scenario as Scenario;
    set('count', 'r_drucker', 3);
    const after = outcomeAfter(run, state);
    expect(after).toMatchObject({ time: 49, entered: 6, left: 6, cycle: 32 });
    expect(after?.use.r_drucker).toBeCloseTo(0.6);
    expect(after?.waiting.p_wartet.most).toBe(2);

    // Of a loaded event stream the figures are its own. Chosen by hand, a run has no end by itself.
    const events = run('export', { artifact: 'events' }) as { text: string };
    run('events.load', { text: events.text });
    expect(outcomeOf(state())).toEqual(after);
    run('scenario.set', { scenario: { ...base, policy: { name: 'manual' } } });
    expect(outcomeAfter(run, state)).toBeUndefined();
    expect(outcomeOf(createApp().getState())).toBeUndefined();
  });

  it('counts a case put in by hand and a firing by hand, which a run ahead could not', () => {
    const { state, run } = opened('druckerei', 'json');
    run('run.arrive');
    expect(outcomeAfter(run, state)).toMatchObject({ reason: 'completed', entered: 7, left: 7 });
  });

  it('counts cases only where they enter at one place and leave at another that is empty at first', () => {
    const figures = (file: string, scenario?: string) => {
      const instance = createApp();
      const run = (name: string, args?: unknown) => instance.dispatch({ name, args });
      run('net.load', {
        name: file,
        format: file.endsWith('.json') ? 'json-net' : 'wfn',
        text: readExample(file),
      });
      if (scenario) run('scenario.set', { scenario: JSON.parse(readExample(scenario)) });
      return outcomeAfter(run, instance.getState);
    };
    // A deadlock: the case entered and did not leave. Two tokens at the end are two, of one case.
    expect(figures('verklemmung.wfn')).toMatchObject({ reason: 'dead', entered: 1, left: 0 });
    expect(figures('verklemmung.wfn')?.cycle).toBeUndefined();
    expect(figures('doppelte-endmarke.wfn')).toMatchObject({ entered: 1, left: 2, cycle: undefined });
    // Where time is not counted, the time is the number of steps.
    expect(figures('folge.wfn')).toMatchObject({
      reason: 'completed',
      time: 2,
      entered: 1,
      left: 1,
      cycle: 2,
    });
    // J3 writes a note into an order that lies at the end from the beginning: no case left there.
    const j3 = figures('substruktur-einfuegen.json', 'substruktur-einfuegen.scenario.json');
    expect(j3).toMatchObject({ reason: 'completed', time: 1 });
    expect(j3?.entered).toBeUndefined();
    expect(j3?.left).toBeUndefined();
    // The command goes as far as OUTCOME_LIMIT at a time: a run that is longer has no end yet, and no figures.
    const loop = createApp();
    const go = (name: string, args?: unknown) => loop.dispatch({ name, args });
    go('net.load', {
      name: 'kreis',
      format: 'wfn',
      text: 'start p_a "A"\nend p_b "B"\nt_x "X" : p_a -> p_a\n',
    });
    go('scenario.set', {
      scenario: { ...defaultScenario(loop.getState().net as Net), end: { maxSteps: OUTCOME_LIMIT + 5 } },
    });
    expect(outcomeAfter(go, loop.getState)).toBeUndefined();
    expect(outcomeAfter(go, loop.getState)).toMatchObject({ reason: 'maxSteps', time: OUTCOME_LIMIT + 5 });
  });
});

describe('an enrichment: what an interview adds to a simple net', () => {
  const file = () => JSON.parse(readExample('druckfertigung.enrichment.json'));
  /** B1 with its language and mapping, and the enrichment proposed. */
  const proposedOn = (content: unknown = file()) => {
    const { run, state } = app();
    run('language.load', { text: readExample('druckfertigung.language.json') });
    run('mapping.load', { text: readExample('druckfertigung.mapping.json') });
    const id = run('change.propose', { target: 'net', content, note: 'interview' }) as string;
    return { run, state, id };
  };

  it('is proposed as a change to the net, shown before it applies, and confirmed as a whole', () => {
    const { run, state, id } = proposedOn();
    // Proposed, nothing has changed; the preview is the net with its resources.
    expect(state().net?.places).toHaveLength(5);
    expect(assumptionsOf(state()).map((a) => a.kind)).toEqual(['cases']);
    expect(previewChange(state(), id).added).toEqual(
      expect.arrayContaining(['r_annahme', 'r_drucker', 'r_roboter', 'r_pruefung']),
    );

    run('change.confirm', { id });
    const net = state().net as NonNullable<ReturnType<typeof state>['net']>;
    expect(
      net.places.filter((p) => p.initialTokens > 0).map((p) => [p.id, p.label, p.initialTokens]),
    ).toEqual([
      ['r_annahme', 'Annahme', 1],
      ['r_drucker', 'Drucker', 2],
      ['r_roboter', 'Roboter', 1],
      ['r_pruefung', 'Prüfstation', 1],
    ]);
    expect(Object.fromEntries(net.transitions.map((t) => [t.id, t.delay]))).toEqual({
      t_eingang: 2,
      t_druck: 8,
      t_entnahme: 3,
      t_gut: 2,
      t_fehl: 2,
    });
    // The load goes to the scenario; the cases arrive at the start place.
    expect(state().scenario).toMatchObject({
      cases: 4,
      arrivals: [{ atTime: 6, place: 'p_eingang', count: 2 }],
    });
    expect(countsTime(state())).toBe(true);
    // The places are resources of their stations, and the mapping made for the net before follows it.
    const { domain, findings } = domainOf(state());
    expect(findings).toEqual([]);
    expect(domain?.layout.fields.r_drucker[0]).toMatchObject({ station: 't_druck' });
    expect(domain?.layout.fields.r_pruefung.map((field) => field.station).sort()).toEqual([
      't_fehl',
      't_gut',
    ]);

    // One step back, and it is the simple net with its proposal again.
    run('undo');
    expect(state().net?.places).toHaveLength(5);
    expect(state().changeSets[0].status).toBe('proposed');
    expect(domainOf(state()).findings).toEqual([]);
  });

  it('gives every assumption its source, marks an estimate, and says the cases to go back to', () => {
    const { run, state, id } = proposedOn();
    run('change.confirm', { id });
    const short = assumptionsOf(state()).map((a) => [
      a.kind,
      a.element,
      a.value,
      a.own,
      a.estimated,
      a.source,
    ]);
    expect(short).toContainEqual([
      'cases',
      'p_eingang',
      4,
      4,
      undefined,
      'Morgens liegen meistens vier Aufträge da.',
    ]);
    expect(short).toContainEqual([
      'count',
      'r_drucker',
      2,
      2,
      undefined,
      'Wir haben zwei Drucker, die laufen nebeneinander.',
    ]);
    expect(short).toContainEqual(['delay', 't_entnahme', 3, 3, true, undefined]);
    // The arrivals go back to what the interview said: two at time 6.
    expect(short).toContainEqual([
      'arrivals',
      'p_eingang',
      2,
      2,
      undefined,
      'Gegen Mittag kommen noch einmal zwei dazu.',
    ]);
    expect(short).toContainEqual(['period', 'p_eingang', 6, 6, undefined, undefined]);
    expect(short).toContainEqual(['periods', 'p_eingang', 1, 1, undefined, undefined]);
    expect(short).toHaveLength(14);
    // A rejected proposal says nothing about the assumptions.
    const other = proposedOn();
    other.run('change.reject', { id: other.id });
    expect(assumptionsOf(other.state())).toEqual([
      expect.objectContaining({ kind: 'cases', own: undefined }),
    ]);
  });

  it('takes a resource that is held over several steps, and extends a complete marking of the scenario', () => {
    const held = {
      ...file(),
      resources: [
        { id: 'r_bett', name: 'Druckbett', count: 3, takenAt: ['t_druck'], returnedAt: ['t_entnahme'] },
      ],
    };
    const { run, state } = app();
    const { cases: _, ...rest } = state().scenario as { cases?: number };
    run('scenario.set', { scenario: { ...rest, initialMarking: { p_eingang: 2 } } });
    const id = run('change.propose', { target: 'net', content: held });
    run('change.confirm', { id });
    expect(state().scenario?.initialMarking).toEqual({ p_eingang: 4, r_bett: 3 });
    expect(state().scenario?.cases).toBeUndefined();
    const bed = domainOf(state()).domain?.report.elements.find((element) => element.id === 'r_bett');
    expect(bed).toMatchObject({ idiom: 'circulation', takenAt: ['t_druck'], returnedAt: ['t_entnahme'] });
  });

  it.each([
    [{ resources: [{ id: 'r_x', name: 'X', count: 1, takenAt: ['t_nix'] }] }, "unknown transition 't_nix'"],
    [
      { resources: [{ id: 'p_wartet', name: 'X', count: 1, takenAt: ['t_druck'] }] },
      "'p_wartet' exists already",
    ],
    [
      { resources: [{ id: 'r_x', name: 'X', count: 0, takenAt: ['t_druck'] }] },
      'enrichment: /resources/0/count',
    ],
    [
      {
        resources: [
          { id: 'r_x', name: 'X', count: 1, takenAt: ['t_druck'], returnedAt: ['t_druck', 't_gut'] },
        ],
      },
      "'r_x' is no resource",
    ],
    [{ durations: [{ transition: 't_nix', value: 1 }] }, "unknown transition 't_nix'"],
    [{ durations: [{ transition: 't_druck', value: 1.5 }] }, 'enrichment: /durations/0/value'],
    [{ rates: [] }, "enrichment: unsupported field 'rates'"],
  ])('a faulty enrichment changes nothing and names the reason: %j', (part, reason) => {
    const { run, state } = app();
    const before = state();
    const content = { format: 'enrichment', version: 1, net: 'druckfertigung.wfn', ...part };
    expect(() => run('change.propose', { target: 'net', content })).toThrow(reason);
    expect(state()).toEqual(before);
  });

  /** A JSON net, which the method does not expect as its input, and an enrichment proposed on it. */
  const onJsonNet = (example: string, content: object) => {
    const instance = createApp();
    const run = (name: string, args?: unknown) => instance.dispatch({ name, args });
    run('net.load', { name: example, format: 'json-net', text: readExample(`${example}.json`) });
    const propose = () =>
      run('change.propose', {
        target: 'net',
        content: { format: 'enrichment', version: 1, net: `${example}.json`, ...content },
      }) as string;
    return { run, state: instance.getState, propose };
  };

  it('takes a JSON net as well: a resource is a place of documents with a name, a duration a number', () => {
    const { run, state, propose } = onJsonNet('druckerei-daten', {
      resources: [
        { id: 'r_ablage', name: 'Ablage', count: 2, takenAt: ['t_entnahme'], source: 'Zwei Ablagen.' },
      ],
      durations: [{ transition: 't_druck', value: 4 }],
    });
    const before = state().net;
    run('change.confirm', { id: propose() });
    // The tokens of a JSON net are documents: one per resource, taken and put back by the transition.
    expect(state().net?.places.find((p) => p.id === 'r_ablage')).toMatchObject({
      label: 'Ablage',
      marking: [{ name: 'Ablage 1' }, { name: 'Ablage 2' }],
    });
    expect(
      state()
        .net?.arcs.filter((a) => a.source === 'r_ablage' || a.target === 'r_ablage')
        .map((a) => [a.source, a.target, a.filter?.value]),
    ).toEqual([
      ['r_ablage', 't_entnahme', 'r_ablage'],
      ['t_entnahme', 'r_ablage', 'r_ablage'],
    ]);
    // The number of the interview stands in place of the expression the net had.
    const print = state().net?.transitions.find((t) => t.id === 't_druck');
    expect([print?.delay, print?.inscription?.delay]).toEqual([4, undefined]);
    expect(assumptionsOf(state()).find((a) => a.element === 'r_ablage')).toMatchObject({
      kind: 'count',
      value: 2,
      source: 'Zwei Ablagen.',
    });
    // A scenario that names the complete marking gets the documents of the new place.
    run('undo');
    expect(state().net).toEqual(before);
    const { cases: _, ...scenario } = state().scenario as { cases?: number };
    run('scenario.set', { scenario: { ...scenario, initialMarking: markingOf(state()) } });
    run('change.confirm', { id: propose() });
    expect(state().scenario?.initialMarking).toMatchObject({
      r_ablage: [{ name: 'Ablage 1' }, { name: 'Ablage 2' }],
    });
    while (!endOf(state())) run('run.step');
    expect(endOf(state())).toMatchObject({ reason: 'completed' });
    expect(markingOf(state()).r_ablage).toHaveLength(2);
  });

  it.each([
    [{ cases: { value: 2 } }, 'the cases of a JSON net are documents'],
    [{ arrivals: [{ atTime: 1, count: 1 }] }, 'the cases of a JSON net are documents'],
    [
      { resources: [{ id: 'r_x', name: 'X', count: 1, takenAt: ['t'], returnedAt: ['t'] }] },
      'in a JSON net a resource is freed where it is taken',
    ],
    // The id of a resource is the variable of its arcs; the transition has one of that name.
    [
      { resources: [{ id: 'order', name: 'X', count: 1, takenAt: ['t'] }] },
      "'order' is a name that 't' uses already",
    ],
    [{ resources: [{ id: 'r-x', name: 'X', count: 1, takenAt: ['t'] }] }, 'is no name for a variable'],
    // What the file of a JSON net does not allow, it does not allow here: checked like a file.
    [{ durations: [{ transition: 't', value: 3 }] }, "'t' has a delay and inserts into an existing token"],
  ])('says what of an enrichment a JSON net cannot take: %j', (content, reason) => {
    const { state, propose } = onJsonNet('lieferung', content);
    expect(propose).toThrow(`enrichment: `);
    expect(propose).toThrow(reason);
    expect(state().changeSets).toEqual([]);
  });

  it('needs a net with exactly one start place for its load', () => {
    const { run } = app();
    // Two places without a preset: no unique start place.
    const places = ['p_a', 'p_b', 'p_c'].map((id) => ({ id, initialTokens: 0 }));
    const arcs = [
      { source: 'p_a', target: 't_x', weight: 1 },
      { source: 'p_b', target: 't_x', weight: 1 },
      { source: 't_x', target: 'p_c', weight: 1 },
    ];
    const text = JSON.stringify({
      format: 'net',
      version: 1,
      id: 'zwei',
      places,
      transitions: [{ id: 't_x' }],
      arcs,
    });
    run('net.load', { name: 'zwei', format: 'json', text });
    const content = { format: 'enrichment', version: 1, net: 'zwei.wfn', cases: { value: 2 } };
    expect(() => run('change.propose', { target: 'net', content })).toThrow(
      'need a net with exactly one start place',
    );
  });
});

describe('an interview: its answers become an enrichment, proposed like a loaded one', () => {
  const answer = (interview: Interview, key: string, a: object) => withAnswer(interview, key, a);
  const b1net = loadExample('druckfertigung.wfn');
  const scenario = defaultScenario(b1net, 'druckfertigung');
  const said = (...entries: [string, object][]) =>
    entries.reduce((i, [key, a]) => answer(i, key, a), emptyInterview(b1net));

  it('groups transitions of one name, keeps estimates, cases and sources, and spreads arrivals as the assumptions do', () => {
    const interview = said(
      [keyOf('2.3', 't_druck'), { text: 'Drucker', count: 2, note: 'zwei Drucker' }],
      [keyOf('2.3', 't_gut'), { text: 'Prüfung', count: 1 }],
      [keyOf('2.3', 't_fehl'), { text: 'Prüfung', count: 3 }],
      [keyOf('2.4', 't_druck'), { value: 8 }],
      [keyOf('2.4', 't_entnahme'), { value: 3, estimated: true, note: 'schätze ich' }],
      ['2.6', { value: 4 }],
      [keyOf('3.2', 'arrivals'), { value: 3 }],
      [keyOf('3.2', 'period'), { value: 6 }],
      [keyOf('3.2', 'periods'), { value: 2 }],
      [keyOf('3.2', 'random'), { value: true }],
    );
    const e = enrichmentFromInterview(interview, b1net, scenario);
    expect(e.resources).toEqual([
      { id: 'r_drucker', name: 'Drucker', count: 2, takenAt: ['t_druck'], source: 'zwei Drucker' },
      // The counts differ for one name: the largest is taken.
      { id: 'r_pruefung', name: 'Prüfung', count: 3, takenAt: ['t_fehl', 't_gut'], source: 'Interview 2.3' },
    ]);
    expect(e.durations).toEqual([
      { transition: 't_druck', value: 8, source: 'Interview 2.4' },
      { transition: 't_entnahme', value: 3, estimated: true, source: 'schätze ich' },
    ]);
    expect(e.cases).toEqual({ value: 4, source: 'Interview 2.6' });
    // Six arrivals over twelve units, as the assumptions spread them: even, or drawn with the seed.
    const times = (a: Enrichment['arrivals']) =>
      (a ?? []).flatMap(({ atTime, count }) => Array(count).fill(atTime));
    expect(times(e.arrivals)).toEqual(arrivalTimes(6, 12, scenario.seed));
    expect(times(e.arrivals)).not.toEqual(arrivalTimes(6, 12));
    expect(e.arrivals?.every((a) => a.source === 'Interview 3.2')).toBe(true);
    const even = enrichmentFromInterview(
      withAnswer(interview, keyOf('3.2', 'random'), { value: false }),
      b1net,
      scenario,
    );
    expect(even.arrivals?.map((a) => a.atTime)).toEqual([2, 4, 6, 8, 10, 12]);
    const other = enrichmentFromInterview(interview, b1net, { ...scenario, seed: 99 });
    expect(times(other.arrivals)).toEqual(arrivalTimes(6, 12, 99));
  });

  it('proposes nothing for what the net says already, and for a JSON net no cases or arrivals', () => {
    const j3 = loadExample('druckerei-daten.json');
    const sc = defaultScenario(j3, 'druckerei-daten');
    const { known, transitions } = elementsOf(j3);
    expect(transitions.every((t) => known[t]?.resource && known[t]?.delay !== undefined)).toBe(true);
    let interview = emptyInterview(j3);
    for (const t of transitions) {
      interview = withAnswer(interview, keyOf('2.3', t), { text: 'Hand', count: 1 });
      interview = withAnswer(interview, keyOf('2.4', t), { value: 5 });
    }
    interview = withAnswer(interview, '2.6', { value: 4 });
    interview = withAnswer(interview, keyOf('3.2', 'arrivals'), { value: 3 });
    interview = withAnswer(interview, keyOf('3.2', 'period'), { value: 6 });
    const e = enrichmentFromInterview(interview, j3, sc);
    // The net says every resource and every duration: nothing is added.
    expect(e.resources).toBeUndefined();
    expect(e.durations).toBeUndefined();
    expect(e.cases).toBeUndefined();
    expect(e.arrivals).toBeUndefined();
  });

  it('is set only for the net it was made for, in the right form, and follows a confirmed enrichment', () => {
    const { run, state } = app();
    const interview = said(
      [keyOf('2.3', 't_druck'), { text: 'Drucker', count: 2 }],
      [keyOf('2.4', 't_druck'), { value: 8 }],
    );
    run('interview.set', { interview });
    expect(state().interview).toEqual(interview);
    expect(() =>
      run('interview.set', { interview: { ...interview, net: { id: 'x', hash: 'sha256:0' } } }),
    ).toThrow('belongs to another net');
    expect(() => run('interview.set', { interview: { ...interview, version: 2 } })).toThrow(
      "command 'interview.set'",
    );
    expect(() =>
      run('interview.set', { interview: { ...interview, answers: { a: { count: -1 } } } }),
    ).toThrow("command 'interview.set'");
    // The proposal is confirmed as a whole and gives a run that starts; the interview follows the net.
    const id = run('change.propose', {
      target: 'net',
      content: enrichmentFromInterview(interview, state().net as Net, state().scenario as Scenario),
      note: 'Interview',
    }) as string;
    run('change.confirm', { id });
    expect(state().net?.places.map((p) => p.id)).toContain('r_drucker');
    expect(state().interview?.net.hash).not.toBe(interview.net.hash);
    expect(() => run('run.step')).not.toThrow();
    run('net.load', { name: 'druckfertigung', format: 'wfn', text: readExample('druckfertigung.wfn') });
    expect(state().interview).toBeUndefined();
  });
});
