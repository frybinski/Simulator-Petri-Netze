import '@petri/kernel-pt';
import { readFileSync } from 'node:fs';
import {
  animate,
  carriers,
  checkPicture,
  domainView,
  genericMapping,
  layout,
  OVERFLOW,
  objectType,
  placeFigures,
  readLanguage,
  resolveMapping,
  runFigures,
  SIZE,
  SYMBOLS,
  slots,
  standardLanguage,
  stateAfter,
  stateWithin,
  transitionFigures,
  view,
} from '@petri/domainview';
import { createRng, createRun, type EventStream, parseStream, runToEnd } from '@petri/engine';
import { tokenCount } from '@petri/kernel-api';
import type { Net } from '@petri/model';
import { defaultScenario } from '@petri/scenario';
import { analyzeStructure, fragmentLinks } from '@petri/structure';
import { describe, expect, it } from 'vitest';
import { EXAMPLES, loadExample, readExample, readFixture } from './examples.ts';

const b1 = loadExample('druckfertigung.wfn');
const b7 = loadExample('ressourcen.pnml');
const languageFile = () => JSON.parse(readFixture('druckfertigung.language.json'));
const mappingFile = () => JSON.parse(readFixture('druckfertigung.mapping.json'));
function domainOf(net: Net, ...rest: [language?: Parameters<typeof domainView>[1], mapping?: unknown]) {
  const { domain, findings } = domainView(net, ...rest);
  if (!domain) throw new Error(findings.map((f) => f.message.en).join(' '));
  return domain;
}
const run = (net: Net, changes = {}): EventStream =>
  runToEnd(createRun(net, { ...defaultScenario(net), ...changes }));

/** A random workflow net: grown from one transition by steps that keep every node on a way from start to end. */
function randomNet(seed: number): Net {
  const rng = createRng(seed);
  const places = [
    { id: 'i', initialTokens: 0 },
    { id: 'o', initialTokens: 0 },
  ];
  const transitions: Net['transitions'] = [{ id: 't0', label: 't0' }];
  const arcs: Net['arcs'] = [
    { source: 'i', target: 't0', weight: 1 },
    { source: 't0', target: 'o', weight: 1 },
  ];
  const pick = <T>(list: T[]) => list[rng.int(list.length)];
  const arc = (source: string, target: string) => {
    if (!arcs.some((a) => a.source === source && a.target === target))
      arcs.push({ source, target, weight: 1 });
  };
  for (let step = 0, n = 1; step < 3 + rng.int(12); step++, n++) {
    const t = pick(transitions);
    const kind = rng.int(7);
    if (kind === 0) {
      // sequence: t -> p -> t'
      const outputs = arcs.filter((a) => a.source === t.id);
      for (const a of outputs) a.source = `t${n}`;
      places.push({ id: `p${n}`, initialTokens: 0 });
      transitions.push({ id: `t${n}`, label: rng.int(4) === 0 ? undefined : `t${n}` });
      arc(t.id, `p${n}`);
      arc(`p${n}`, `t${n}`);
    } else if (kind === 1) {
      // choice: a second transition with the same neighbours
      transitions.push({ id: `t${n}`, label: `t${n}` });
      for (const a of [...arcs]) {
        if (a.target === t.id) arc(a.source, `t${n}`);
        if (a.source === t.id) arc(`t${n}`, a.target);
      }
    } else if (kind === 2) {
      // concurrency: a second place with the same neighbours as an inner place
      const inner = places.filter((p) => p.id !== 'i' && p.id !== 'o');
      if (inner.length === 0) continue;
      const p = pick(inner);
      places.push({ id: `p${n}`, initialTokens: 0 });
      for (const a of [...arcs]) {
        if (a.target === p.id) arc(a.source, `p${n}`);
        if (a.source === p.id) arc(`p${n}`, a.target);
      }
    } else if (kind === 3 || kind === 4) {
      // a transition between two places: a loop, a shortcut, or something that cannot be reduced
      const from = pick(places.filter((p) => p.id !== 'o'));
      const to = pick(places.filter((p) => p.id !== 'i'));
      transitions.push({ id: `t${n}`, label: `t${n}` });
      arc(from.id, `t${n}`);
      arc(`t${n}`, to.id);
    } else if (kind === 5) {
      // a capacity at a transition, or a carrier between two
      const other = pick(transitions);
      places.push({ id: `r${n}`, initialTokens: 1 + rng.int(3) });
      arc(`r${n}`, t.id);
      arc(other.id, `r${n}`);
    } else pick(arcs).weight = 2;
  }
  return { id: `random${seed}`, places, transitions, arcs };
}
const randomNets = Array.from({ length: 300 }, (_, seed) => randomNet(seed));

describe('standard language and generic mapping (FA-80, FA-81)', () => {
  it.each(EXAMPLES)('%s has a domain view without any further input', (file) => {
    const { domain, findings } = domainView(loadExample(file));
    expect(findings.filter((f) => f.severity === 'error')).toEqual([]);
    expect(domain?.language).toBe(standardLanguage);
    // Every carrier has an entry with the standard type of its idiom and a place in the picture.
    for (const { key, idiom, label } of carriers(domain?.report as never))
      expect(domain?.entries[key]).toEqual({ key, type: idiom, name: label ?? key, origin: 'default' });
    for (const picture of view(domain as never, stateAfter(run(loadExample(file)), 0)))
      expect(picture.box.w).toBeGreaterThan(0);
  });

  it('names an instance by the label, otherwise by the id', () => {
    const net = { ...b1, transitions: b1.transitions.map((t) => (t.id === 't_fehl' ? { id: t.id } : t)) };
    const entries = Object.fromEntries(genericMapping(domainOf(net).report).map((e) => [e.key, e.name]));
    expect(entries).toMatchObject({ t_druck: 'Drucken', p_wartet: 'Auftrag wartet auf Druck', f1: 'f1' });
    // A silent transition with one way in and one way out is a pass-through and has no picture, so no entry.
    expect(entries.t_fehl).toBeUndefined();
  });
});

describe('language and mapping as files (FA-83 to FA-85)', () => {
  it('loads a language and a mapping written by hand for B1', () => {
    const { language, findings } = readLanguage(languageFile());
    expect(findings).toEqual([]);
    expect(language.types.map((t) => [t.id, t.idiom, t.shapes?.tag])).toEqual([
      ['drucker', 'station', 'svg'],
      ['auftrag', 'object', 'svg'],
      ['teil', 'object', 'svg'],
      ['ablage', 'waiting-area', 'svg'],
    ]);
    // Two types over the idiom object: no one of them applies by itself, the entries say which.
    expect(objectType(language)).toBeUndefined();
    const result = domainView(b1, language, mappingFile());
    expect(result.findings).toEqual([]);
    expect(result.domain?.entries).toMatchObject({
      t_druck: { type: 'drucker', name: 'Drucker', origin: 'user' },
      p_gedruckt: { type: 'ablage', name: 'Ablage am Drucker' },
      t_entnahme: { type: 'station', name: 'Teil entnehmen' },
      t_gut: { type: 'station', name: 'Teil in Ordnung', origin: 'default' },
    });
  });

  it('drops an entry with the wrong idiom and replaces it by the generic one, with a finding', () => {
    const { language } = readLanguage(languageFile());
    const file = mappingFile();
    // p_wartet is a merge; the type ablage is a waiting area.
    file.entries = file.entries.map((entry: { key: string }) =>
      entry.key === 'p_wartet' ? { ...entry, type: 'ablage' } : entry,
    );
    const { domain, findings } = domainView(b1, language, file);
    expect(findings).toMatchObject([
      {
        rule: 'mapping/entry',
        severity: 'error',
        elements: ['p_wartet'],
        message: {
          de: "Der Eintrag 'p_wartet' wurde verworfen und generisch ersetzt: Der Typ 'ablage' hat das Idiom 'waiting-area', der Träger das Idiom 'merge'.",
        },
      },
    ]);
    expect(domain?.entries.p_wartet).toEqual({
      key: 'p_wartet',
      type: 'merge',
      name: 'Auftrag wartet auf Druck',
      origin: 'default',
    });
    expect(domain?.entries.t_druck.type).toBe('drucker');
  });

  it.each([
    [{ key: 'p_nope', type: 'ablage', name: 'x', origin: 'user' }, 'no element and no fragment'],
    [{ key: 't_gut', type: 'presse', name: 'x', origin: 'user' }, "no type 'presse'"],
    [{ key: 't_gut', type: 'drucker', name: 'x', origin: 'user', x: 10 }, "unsupported field 'x'"],
    [{ key: 't_druck', type: 'drucker', name: 'zweimal', origin: 'user' }, 'more than once'],
    [{ key: 't_gut', type: 'drucker', name: '', origin: 'user' }, '/name'],
  ])('drops the faulty entry %j', (entry, reason) => {
    const { language } = readLanguage(languageFile());
    const file = mappingFile();
    const { findings } = domainView(b1, language, { ...file, entries: [...file.entries, entry] });
    expect(findings.map((f) => f.message.en).join()).toContain(reason);
    expect(findings).toHaveLength(1);
  });

  it('warns if the version of the net or of the language does not fit', () => {
    const { language } = readLanguage(languageFile());
    const file = mappingFile();
    const other = { ...b1, places: b1.places.map((p) => (p.id === 'p_gut' ? { ...p, label: 'Fertig' } : p)) };
    expect(domainView(other, language, file).findings.map((f) => `${f.severity} ${f.rule}`)).toEqual([
      'warning mapping/net-version',
    ]);
    const changed = readLanguage({ ...languageFile(), id: 'andere' }).language;
    expect(domainView(b1, changed, file).findings.map((f) => f.rule)).toEqual(['mapping/language-version']);
  });

  it('rejects a file of the wrong form and drops a faulty type', () => {
    expect(() => readLanguage({ ...languageFile(), version: 2 })).toThrow('language: /version');
    expect(() => readLanguage({ ...languageFile(), zones: [] })).toThrow("unsupported field 'zones'");
    expect(() =>
      resolveMapping(domainOf(b1).report, standardLanguage, { ...mappingFile(), geometry: {} }),
    ).toThrow("unsupported field 'geometry'");
    const types = [
      ...languageFile().types,
      { id: 'takt', singular: 'Takt', plural: 'Takte', idiom: 'station', origin: 'user', duration: 5 },
      { id: 'los', singular: 'Los', plural: 'Lose', idiom: 'group', origin: 'user' },
      { id: 'station', singular: 'Station', plural: 'Stationen', idiom: 'station', origin: 'user' },
      { id: 'drucker', singular: 'Drucker', plural: 'Drucker', idiom: 'station', origin: 'user' },
      {
        id: 'kran',
        singular: 'Kran',
        plural: 'Kräne',
        idiom: 'station',
        origin: 'user',
        picture: '<svg viewBox="0 0 24 24"><script>alert(1)</script></svg>',
      },
    ];
    const { language, findings } = readLanguage({ ...languageFile(), types });
    expect(language.types.map((t) => t.id)).toEqual(['drucker', 'auftrag', 'teil', 'ablage']);
    expect(findings.map((f) => f.message.en)).toEqual([
      "The type 'takt' was dropped: unsupported field 'duration' at /.",
      "The type 'los' was dropped: 'group' is no idiom with a picture of its own.",
      "The type 'station' was dropped: its id is the name of an idiom and so reserved for a standard type.",
      "The type 'drucker' was dropped: its id is used already.",
      "The type 'kran' was dropped: the picture contains <script>; only shapes are allowed.",
    ]);
  });

  it('warns if two types share a picture or a name, and keeps them (Frank 2013, guidelines 6 and 7)', () => {
    const type = (id: string, more: object) => ({ id, singular: id, plural: id, idiom: 'station', ...more });
    const drawn = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="6"/></svg>';
    const { language, findings } = readLanguage({
      format: 'language',
      version: 1,
      id: 'doppelt',
      types: [
        type('scanner', { symbol: 'gear' }),
        type('sortierer', { symbol: 'gear' }),
        type('paket', { idiom: 'object', emoji: '📦' }),
        type('karton', { idiom: 'object', emoji: '📦' }),
        type('kreis', { picture: drawn }),
        // The same drawing with its attributes in another order.
        type('rund', { picture: drawn.replace('cx="12" cy="12" r="6"', 'r="6" cy="12" cx="12"') }),
        type('pruefer', { singular: 'Prüfer' }),
        type('kontrolle', { singular: 'PRÜFER', idiom: 'waiting-area' }),
        type('ohne', {}),
        type('auch-ohne', {}),
      ],
    });
    expect(language.types).toHaveLength(10);
    expect(findings.map((f) => `${f.severity} ${f.rule}: ${f.message.en}`)).toEqual([
      "warning language/picture: The types 'scanner' and 'sortierer' have the same picture. A picture stands for one type.",
      "warning language/picture: The types 'paket' and 'karton' have the same picture. A picture stands for one type.",
      "warning language/picture: The types 'kreis' and 'rund' have the same picture. A picture stands for one type.",
      "warning language/name: The types 'pruefer' and 'kontrolle' have the same name. A name stands for one type.",
    ]);
  });

  it('notes a type of the language that the mapping does not use', () => {
    const file = languageFile();
    file.types.push({ id: 'presse', singular: 'Presse', plural: 'Pressen', idiom: 'station' });
    const { language } = readLanguage(file);
    const mapping = { ...mappingFile(), language: { id: language.id, hash: language.hash } };
    expect(domainView(b1, language, mapping).findings).toMatchObject([
      { rule: 'mapping/unused-type', severity: 'note', message: { en: expect.stringContaining("'presse'") } },
    ]);
    // Without a mapping file nothing is in use yet, and the one object type applies without an entry.
    expect(domainView(b1, language).findings).toEqual([]);
    const sorting = readLanguage(JSON.parse(readExample('sortierung.language.json'))).language;
    const none = { format: 'mapping', version: 1, net: { id: b1.id, hash: domainOf(b1).report.net.hash } };
    expect(
      domainView(b1, sorting, {
        ...none,
        language: { id: sorting.id, hash: sorting.hash },
        entries: [],
      }).findings.map((f) => f.message.en),
    ).toEqual([
      "The type 'scanner' of the language does not occur in the mapping.",
      "The type 'sortierer' of the language does not occur in the mapping.",
      "The type 'tor' of the language does not occur in the mapping.",
      "The type 'rampe' of the language does not occur in the mapping.",
    ]);
  });
});

describe('the state of a run that counts time', () => {
  it('lists the firings that take time with their beginning and planned end, and says the time shown', () => {
    // Two cases, the first step takes 3: start, start, end, end, then the second step twice, at once.
    const stream = run(loadExample('folge.wfn'), { cases: 2, delays: { t_1: 3 } });
    expect(stream.bundles.map((b) => b.time)).toEqual([0, 0, 3, 3, 3, 3]);
    expect(stateAfter(stream, 0)).toMatchObject({ busy: {}, running: {}, time: 0 });
    const both = [
      { from: 0, until: 3 },
      { from: 0, until: 3 },
    ];
    expect(stateAfter(stream, 2)).toMatchObject({ busy: { t_1: 2 }, running: { t_1: both }, time: 0 });
    // In the middle of the bundle that ends a firing, what it produced is on its way: one is left in work.
    expect(stateWithin(stream, 3)).toMatchObject({ busy: { t_1: 1 }, running: { t_1: [both[0]] }, time: 3 });
    expect(stateAfter(stream, 3)).toMatchObject({ busy: { t_1: 1 }, running: { t_1: [both[0]] }, time: 3 });
    expect(stateAfter(stream, 4)).toMatchObject({ busy: {}, running: {}, time: 3 });
    // A firing that takes no time is in work only inside its bundle and is no firing with a bar.
    expect(stateWithin(stream, 5)).toMatchObject({ busy: { t_2: 1 }, running: {} });
  });

  it('shows a point in time as one beat: what becomes available moves first, then what fires', () => {
    const stream = run(loadExample('folge.wfn'), { cases: 2, delays: { t_1: 3 } });
    // The beat of time 3 is the bundles 3 to 6: both firings end, then the second step fires twice.
    const within = stateWithin(stream, 6, 2);
    // Both have left the first step. The second step took what was on its way: its place stays empty.
    expect(within).toMatchObject({ marking: {}, busy: { t_2: 2 }, running: {}, time: 3 });
    const events = stream.bundles.slice(2, 6).flatMap((bundle) => bundle.events);
    expect(events.map((event) => event.type)).toEqual(['end', 'end', 'start', 'end', 'start', 'end']);
    expect(slots(events)).toEqual({ of: [0, 0, 1, 2, 1, 2], count: 3 });
    // One bundle alone keeps its two halves, whatever it holds.
    expect(slots(stream.bundles[4].events)).toEqual({ of: [0, 1], count: 2 });
    expect(slots(stream.bundles[0].events)).toEqual({ of: [0], count: 2 });
    expect(slots(stream.bundles[2].events)).toEqual({ of: [0], count: 2 });
    // The beat of time 0 is two firings with a delay: both are in work, nothing has come out.
    expect(stateWithin(stream, 2, 0)).toMatchObject({ marking: {}, busy: { t_1: 2 }, time: 0 });
  });

  it('gives a run without delays no firings with a time: its bundles are steps', () => {
    const stream = run(b1);
    expect(stateAfter(stream, 3)).toMatchObject({ running: {}, time: 3 });
  });
});

describe('pictures of faces (a station as what stands on its footprint)', () => {
  const crate = { kind: 'box', x: 37, y: 22, w: 50, d: 30, h: 28, tone: 'wood' };
  const language = (types: object[]) =>
    readLanguage({ format: 'language', version: 1, id: 'flaechen', types });
  const type = (more: object) => ({
    id: 'kiste',
    singular: 'Kiste',
    plural: 'Kisten',
    idiom: 'station',
    ...more,
  });

  it('keeps the parts it knows and drops the others one by one, with a finding each', () => {
    const { language: read, findings } = language([
      type({
        faces: {
          seat: [62, -8],
          parts: [
            crate,
            { kind: 'rect', x: 52, y: 2, w: 20, h: 12, r: 2, tone: 'paper-1' },
            {
              kind: 'line',
              points: [
                [20, 0],
                [40, -60],
              ],
              width: 6,
              tone: 'blue-2',
            },
            { kind: 'rect', x: 52, y: 2, w: 20, h: 12, tone: 'magenta' },
            { kind: 'image', href: 'https://example.org/x.png' },
            { kind: 'ellipse', cx: 120, cy: 0, rx: 30, ry: 10, tone: 'steel-2' },
            { kind: 'box', x: 10, y: 0, w: 20, d: 10, h: 120, tone: 'steel' },
            { kind: 'rect', x: 10, y: 0, w: 20, h: 10, tone: 'steel-1', onclick: 'alert(1)' },
          ],
        },
      }),
    ]);
    expect(read.types[0].faces?.parts.map((part) => part.kind)).toEqual(['box', 'rect', 'line']);
    expect(read.types[0].faces?.seat).toEqual([62, -8]);
    // How far up the picture reaches: the top of the crate, and the round end of the stroke.
    expect(read.types[0].faces?.top).toBe(-63);
    expect(findings.map((f) => `${f.severity} ${f.rule}`)).toEqual(Array(5).fill('warning language/faces'));
    expect(findings.map((f) => f.message.en).join(' ')).toMatch(
      /part 4 dropped.*part 6 \(ellipse\) dropped: it lies outside/,
    );
  });

  it('drops a type whose faces have the wrong form or stand where there is no footprint', () => {
    const { language: read, findings } = language([
      type({ id: 'a', faces: { parts: 'none' } }),
      type({ id: 'b', idiom: 'waiting-area', faces: { parts: [crate] } }),
      type({ id: 'c', symbol: 'gear', faces: { parts: [crate] } }),
      type({ id: 'd', faces: { parts: Array(41).fill(crate) } }),
    ]);
    expect(read.types.map((t) => [t.id, t.faces?.parts.length])).toEqual([['d', 40]]);
    expect(findings.map((f) => f.message.en)).toEqual([
      expect.stringContaining("The type 'a' was dropped"),
      "The type 'b' was dropped: a picture of faces stands on a footprint; the idiom 'waiting-area' has none.",
      "The type 'c' was dropped: a type has at most one of a picture of its own, a symbol, an emoji and faces.",
      "Picture of the type 'd': of 41 parts, 40 are drawn.",
    ]);
  });

  it('gives a station room for what rises above its footprint, and no more', () => {
    const flat = language([type({ faces: { parts: [crate] } })]).language;
    const tall = language([type({ faces: { parts: [{ ...crate, h: 60 }] } })]).language;
    const entries = [{ key: 't_druck', type: 'kiste', name: 'Kiste' }];
    const plan = (read: typeof flat) => {
      const mapping = {
        format: 'mapping',
        version: 1,
        net: { id: b1.id, hash: domainOf(b1).report.net.hash },
        language: { id: read.id, hash: read.hash },
        entries,
      };
      return domainOf(b1, read, mapping).layout;
    };
    // The crate ends 36 above the line: inside the footprint, so the plan is that of the standard language.
    expect(plan(flat)).toEqual(domainOf(b1).layout);
    // 32 higher, it rises 30 above the back edge of the footprint: the line lies that much lower.
    expect(plan(tall).elements.t_druck.line).toBe(plan(flat).elements.t_druck.line + 30);
    expect(plan(tall).height).toBe(plan(flat).height + 30);
  });

  it('warns if two types share the same faces', () => {
    const { findings } = language([
      type({ id: 'a', singular: 'A', faces: { parts: [crate] } }),
      type({ id: 'b', singular: 'B', faces: { parts: [{ ...crate }] } }),
    ]);
    expect(findings.map((f) => f.rule)).toEqual(['language/picture']);
  });
});

describe('the look of objects by stage, and who made an entry', () => {
  const typed = () => {
    const { language } = readLanguage(languageFile());
    return { language, domain: domainOf(b1, language, mappingFile()) };
  };

  it('shows objects as the place says they look, and changes the look at the end of a firing', () => {
    const { domain } = typed();
    const stream = run(b1, {
      policy: { name: 'priority', order: ['t_eingang', 't_druck', 't_entnahme', 't_gut'] },
    });
    const looks = Object.fromEntries(view(domain, stateAfter(stream, 0)).map((p) => [p.key, p.shows]));
    expect(looks).toMatchObject({
      p_eingang: 'auftrag',
      p_wartet: 'auftrag',
      p_gedruckt: 'teil',
      p_entnommen: 'teil',
      p_gut: 'teil',
    });
    // In work at the printer the object is still an order; it leaves the printer as a part.
    expect(looks.t_druck).toBe('auftrag');
    expect(animate(domain, stream.bundles[1]).motions).toEqual([
      { event: 0, kind: 'move', count: 1, from: 'p_wartet', to: 't_druck', shows: 'auftrag' },
      { event: 1, kind: 'move', count: 1, from: 't_druck', to: 'p_gedruckt', shows: 'teil' },
    ]);
  });

  it('falls back to the one object type of the language, otherwise to the standard object', () => {
    const file = languageFile();
    const one = readLanguage({
      ...file,
      types: file.types.filter((t: { id: string }) => t.id !== 'teil'),
    }).language;
    const looks = (language: typeof one) =>
      view(domainOf(b1, language), stateAfter(run(b1), 0)).map((p) => p.shows);
    expect(new Set(looks(one))).toEqual(new Set(['auftrag']));
    expect(new Set(looks(typed().language))).toEqual(new Set(['object']));
  });

  it.each([
    [
      { key: 't_gut', type: 'station', name: 'x', shows: 'teil' },
      'only a place of the case flow says what objects look like',
    ],
    [
      { key: 'p_gut', type: 'exit', name: 'x', shows: 'drucker' },
      "'drucker' is no type of the language over the idiom 'object'",
    ],
    [
      { key: 'p_gut', type: 'exit', name: 'x', shows: 'paket' },
      "'paket' is no type of the language over the idiom 'object'",
    ],
  ])('drops the entry %j', (entry, reason) => {
    const { language } = typed();
    const file = mappingFile();
    const entries = [...file.entries.filter((e: { key: string }) => e.key !== entry.key), entry];
    const { findings, domain } = domainView(b1, language, { ...file, entries });
    expect(findings.map((f) => f.message.en).join()).toContain(reason);
    expect(domain?.entries[entry.key].origin).toBe('default');
  });

  it('sets the origin itself: what a file does not say is from the user, what the tool fills in is default', () => {
    const { language, domain } = typed();
    expect(language.types.map((t) => t.origin)).toEqual(['user', 'user', 'user', 'user']);
    expect(domain.entries.t_druck.origin).toBe('user');
    expect(domain.entries.t_gut.origin).toBe('default');
    // A document that comes in another way is stamped with that way; an origin it states is kept.
    const file = languageFile();
    file.types[0].origin = 'default';
    expect(readLanguage(file, 'llm').language.types.map((t) => t.origin)).toEqual([
      'default',
      'llm',
      'llm',
      'llm',
    ]);
    expect(
      Object.values(resolveMapping(domain.report, language, mappingFile(), 'llm').entries).map(
        (e) => e.origin,
      ),
    ).toContain('llm');
  });
});

describe('pictures of a language come from outside and are checked', () => {
  const svg = (inner: string, attributes = 'viewBox="0 0 24 24"') => `<svg ${attributes}>${inner}</svg>`;

  it('accepts shapes drawn in the colour of the ink', () => {
    const picture = checkPicture(
      svg(
        '<g transform="translate(2 2)"><path d="M1 1L5 5z" stroke="currentColor" fill="none"/><circle cx="4" cy="4" r="2.5"/></g>',
      ),
    );
    expect(picture.children[0].children.map((c) => c.tag)).toEqual(['path', 'circle']);
  });

  it.each([
    [svg('<script>alert(1)</script>'), 'contains <script>'],
    [svg('<image href="https://example.org/x.png"/>'), 'contains <image>'],
    [svg('<foreignObject><div/></foreignObject>'), 'contains <foreignObject>'],
    [svg('<text>Drucker</text>'), 'contains <text>'],
    [svg('<use href="#a"/>'), 'contains <use>'],
    [svg('<style>*{fill:red}</style>'), 'contains <style>'],
    [svg('<path d="M0 0" onclick="alert(1)"/>'), 'attribute onclick'],
    [svg('<path d="M0 0" style="fill:url(https://example.org)"/>'), 'attribute style'],
    [svg('<path d="M0 0" fill="url(#g)"/>'), 'attribute fill'],
    [svg('<path d="M0 0" stroke="#ff0000"/>'), 'attribute stroke'],
    [svg('<a href="https://example.org"><path d="M0 0"/></a>'), 'contains <a>'],
    [svg('<path d="M0 0"/>label'), 'contains text'],
    [svg('<path d="M0 0"/>', ''), 'needs a viewBox'],
    ['<div>no svg</div>', 'must be an <svg> element'],
    ['<svg viewBox="0 0 24 24"><path>', 'not well-formed'],
  ])('rejects %j', (picture, reason) => {
    expect(() => checkPicture(picture)).toThrow(reason);
  });
});

describe('geometry (FA-82)', () => {
  it('lays a sequence out from left to right, a return path below it', () => {
    const { elements, routes } = layout(domainOf(b1).report);
    const x = (id: string) => elements[id].x;
    expect(
      [
        'p_eingang',
        't_eingang',
        'p_wartet',
        't_druck',
        'p_gedruckt',
        't_entnahme',
        'p_entnommen',
        't_gut',
        'p_gut',
      ].map(x),
    ).toEqual(
      [
        ...[
          'p_eingang',
          't_eingang',
          'p_wartet',
          't_druck',
          'p_gedruckt',
          't_entnahme',
          'p_entnommen',
          't_gut',
          'p_gut',
        ].map(x),
      ].sort((a, b) => a - b),
    );
    const line = elements.t_druck.line;
    expect(
      new Set(
        ['p_eingang', 't_eingang', 't_druck', 'p_gedruckt', 't_gut', 'p_gut'].map((id) => elements[id].line),
      ),
    ).toEqual(new Set([line]));
    expect(elements.t_fehl.line).toBeGreaterThan(line + 48);
    expect(elements.t_fehl.x).toBeGreaterThan(x('p_wartet'));
    expect(elements.t_fehl.x).toBeLessThan(x('p_entnommen'));
    expect(routes.filter((r) => r.back)).toHaveLength(2);
    // On the return path the flow runs from right to left; objects queue at the end of a belt in its direction.
    expect(elements.t_fehl.flow).toBe(-1);
    expect(elements.p_gedruckt).toMatchObject({ flow: 1, anchor: [x('p_gedruckt') + 96, line] });
  });

  it('puts the branches of a choice and of a split in corridors one above the other', () => {
    const b3 = layout(domainOf(loadExample('verzweigung.wfn')).report);
    expect(b3.elements.t_a.x).toBe(b3.elements.t_b.x);
    expect(b3.elements.t_b.line).toBeGreaterThan(b3.elements.t_a.line + 48);
    expect(b3.forks).toHaveLength(2);
    // Each branch of a choice lies in a lane of its own; the one way forward through a loop needs none.
    expect(b3.lanes.map((lane) => lane.fragment)).toEqual(['f3', 'f4']);
    for (const [lane, id] of [
      [b3.lanes[0], 't_a'],
      [b3.lanes[1], 't_b'],
    ] as const) {
      expect(b3.elements[id].y).toBeGreaterThan(lane.y);
      expect(b3.elements[id].y + b3.elements[id].h).toBeLessThan(lane.y + lane.h);
    }
    expect(b3.lanes[1].y).toBeGreaterThanOrEqual(b3.lanes[0].y + b3.lanes[0].h);
    expect(layout(domainOf(b1).report).lanes).toEqual([]);
    const b4 = layout(domainOf(loadExample('nebenlaeufigkeit.wfn')).report);
    expect(b4.elements.t_y.line).toBeGreaterThan(b4.elements.t_x.line + 48);
  });

  it('puts the fields of an occupancy at its station and the stock of a circulation where carriers are taken', () => {
    const { elements, fields, stocks } = layout(domainOf(b7).report);
    // One field per initial token, in front of the footprint of the station, centred.
    const [w, d] = SIZE.station;
    expect(fields.r_m).toEqual([
      { station: 't_2', cells: [[elements.t_2.x + w / 2 - 8, elements.t_2.line + d / 2 + 6]] },
    ]);
    expect(stocks.r_pal.x).toBe(elements.t_1.x + 4);
    expect(stocks.r_pal.ways).toHaveLength(1);
    // The way back starts under the station that returns the carrier and ends at the stock.
    expect(stocks.r_pal.ways[0][0]).toEqual([elements.t_3.x + w / 2, elements.t_3.y + elements.t_3.h]);
    expect(stocks.r_pal.ways[0].at(-1)).toEqual([stocks.r_pal.x, stocks.r_pal.y]);
  });

  it('lays out the sorting hall: three named lanes, the middle one on the line, two fields in the scanner', () => {
    const { domain, findings } = domainView(
      loadExample('sortierung.json'),
      readLanguage(JSON.parse(readExample('sortierung.language.json'))).language,
      JSON.parse(readExample('sortierung.mapping.json')),
    );
    expect(findings).toEqual([]);
    if (!domain) throw new Error('no domain view');
    const { lanes, elements, fields } = domain.layout;
    expect(lanes.map((lane) => domain.entries[lane.fragment].name)).toEqual(['Zone A', 'Zone B', 'Express']);
    expect(elements.p_b.line).toBe(elements.t_sort.line);
    expect(elements.p_a.line).toBeLessThan(elements.p_b.line);
    expect(elements.p_x.line).toBeGreaterThan(elements.p_b.line);
    expect(fields.r_scanner[0].cells).toHaveLength(2);
  });

  it('frames a rest', () => {
    const { frames, elements } = layout(domainOf(loadExample('verklemmung.wfn')).report);
    expect(frames).toHaveLength(1);
    const [frame] = frames;
    for (const id of ['t_a', 'p_2', 't_b', 'p_3']) {
      expect(elements[id].x).toBeGreaterThan(frame.x);
      expect(elements[id].x + elements[id].w).toBeLessThan(frame.x + frame.w);
      expect(elements[id].y).toBeGreaterThan(frame.y);
    }
  });

  it.each(EXAMPLES)('%s: no two pictures overlap, and the same input gives the same geometry', (file) => {
    const net = loadExample(file);
    const first = layout(domainOf(net).report);
    const boxes = Object.entries(first.elements).filter(([, box]) => box.w > 0);
    for (const [a, p] of boxes)
      for (const [b, q] of boxes)
        if (a < b)
          expect(
            p.x + p.w <= q.x || q.x + q.w <= p.x || p.y + p.h <= q.y || q.y + q.h <= p.y,
            `${a} ${b}`,
          ).toBe(true);
    const shuffled = {
      ...net,
      places: [...net.places].reverse(),
      transitions: [...net.transitions].reverse(),
      arcs: [...net.arcs].reverse(),
    };
    expect(layout(domainOf(shuffled).report)).toEqual(first);
  });
});

describe('view and animation (FA-90 to FA-95)', () => {
  it('shows objects at the waiting pictures, a counter at the exit, fields and stock', () => {
    const domain = domainOf(b7);
    const stream = run(b7, { cases: 3, policy: { name: 'priority', order: ['t_1', 't_2', 't_3'] } });
    const at = (count: number) =>
      Object.fromEntries(view(domain, stateAfter(stream, count)).map((p) => [p.key, p]));
    expect(at(0)).toMatchObject({
      p_i: { objects: 3 },
      p_o: { count: 0 },
      r_m: { available: 1, total: 1 },
      r_pal: { available: 2, total: 2 },
      t_2: { busy: 0 },
    });
    // Two pallets are out: the third case waits at the entry.
    expect(at(2)).toMatchObject({
      p_i: { objects: 1 },
      p_1: { objects: 2 },
      r_pal: { available: 0, total: 2 },
    });
    expect(at(stream.bundles.length)).toMatchObject({ p_o: { count: 3 }, r_pal: { available: 2 } });
    expect(OVERFLOW).toEqual({ belt: 6, station: 4 });
  });

  it('shows the middle of a bundle: the firing has started, its field is taken, nothing has come out', () => {
    const stream = run(b7, { cases: 3, policy: { name: 'priority', order: ['t_1', 't_2', 't_3'] } });
    // The first bundle in which t_2 fires; it works on the machine r_m.
    const count =
      1 + stream.bundles.findIndex((b) => b.events.some((e) => e.type === 'start' && e.transition === 't_2'));
    const before = stateAfter(stream, count - 1);
    const within = stateWithin(stream, count);
    expect(within.busy).toEqual({ t_2: 1 });
    expect(tokenCount(within.marking.p_1)).toBe(tokenCount(before.marking.p_1) - 1);
    expect(within.marking.r_m).toBeUndefined();
    expect(tokenCount(within.marking.p_2)).toBe(tokenCount(before.marking.p_2));
    expect(tokenCount(stateAfter(stream, count).marking.p_2)).toBe(tokenCount(before.marking.p_2) + 1);
    expect(stateAfter(stream, count).marking.r_m).toBe(1);
    // The stream itself is not touched.
    expect(stateAfter(stream, count - 1)).toEqual(before);
  });

  it('is a function of language, mapping and state: the same arguments give the same pictures', () => {
    const domain = domainOf(b1);
    const state = stateAfter(run(b1, { cases: 4 }), 5);
    expect(view(domain, state)).toEqual(view(domain, structuredClone(state)));
    expect(view(domain, state)).toEqual(view(domainOf(b1), state));
  });

  it('shows a station as occupied while start and end of its firing lie in different bundles', () => {
    const domain = domainOf(b1);
    const stream = run(b1);
    // The same run with every firing split: the start in one bundle, the end in the next.
    const bundles = stream.bundles.flatMap((bundle, i) =>
      bundle.events.map((event, j) => ({
        record: 'bundle' as const,
        seq: 2 * i + j + 1,
        time: 2 * i + j + 1,
        events: [event],
      })),
    );
    const split = { header: stream.header, bundles };
    const station = (count: number) =>
      view(domain, stateAfter(split, count)).find((p) => p.key === 't_eingang');
    const total = (count: number) =>
      view(domain, stateAfter(split, count)).reduce(
        (sum, p) => sum + (p.objects ?? 0) + (p.count ?? 0) + (p.busy ?? 0),
        0,
      );
    expect(station(0)?.busy).toBe(0);
    expect(station(1)?.busy).toBe(1);
    expect(view(domain, stateAfter(split, 1)).find((p) => p.key === 'p_eingang')?.objects).toBe(0);
    expect(station(2)?.busy).toBe(0);
    // The object is at a waiting picture or in a station at any time.
    for (let count = 0; count <= bundles.length; count++) expect(total(count)).toBe(1);
    expect(animate(domain, bundles[0]).motions).toEqual([
      { event: 0, kind: 'move', count: 1, from: 'p_eingang', to: 't_eingang', shows: 'object' },
    ]);
  });

  it('moves a group together, occupies a field and takes a carrier', () => {
    const domain = domainOf(b7);
    const stream = run(b7, { policy: { name: 'priority' } });
    expect(animate(domain, stream.bundles[0]).motions).toEqual([
      { event: 0, kind: 'move', count: 1, from: 'p_i', to: 't_1', shows: 'object' },
      { event: 0, kind: 'take', count: 1, from: 'r_pal', to: 't_1' },
      { event: 1, kind: 'move', count: 1, from: 't_1', to: 'p_1', shows: 'object' },
    ]);
    expect(animate(domain, stream.bundles[1]).motions.map((m) => m.kind)).toEqual([
      'move',
      'occupy',
      'move',
      'release',
    ]);
    const heavy = {
      ...b1,
      arcs: b1.arcs.map((a) => (a.target === 't_druck' || a.source === 't_druck' ? { ...a, weight: 2 } : a)),
    };
    const firing = run(heavy, {
      cases: 2,
      policy: { name: 'priority', order: ['t_eingang', 't_druck', 't_gut'] },
    }).bundles[2];
    expect(animate(domainOf(heavy), firing).motions.map((m) => m.count)).toEqual([2, 2]);
  });

  it('shows an arrival at its place, and the firing of a removed generator as an arrival at the entry', () => {
    const domain = domainOf(b1);
    const arrival = {
      record: 'bundle' as const,
      seq: 1,
      time: 1,
      events: [{ type: 'arrival' as const, place: 'p_eingang', produced: { p_eingang: 2 } }],
    };
    expect(animate(domain, arrival)).toEqual({
      motions: [{ event: 0, kind: 'appear', count: 2, from: undefined, to: 'p_eingang', shows: 'object' }],
      protocol: [{ seq: 1, event: 0, type: 'arrival', picture: 'p_eingang' }],
    });
    const generated: Net = {
      ...b1,
      transitions: [...b1.transitions, { id: 't_quelle', label: 'Quelle' }],
      arcs: [...b1.arcs, { source: 't_quelle', target: 'p_eingang', weight: 1 }],
      places: b1.places.map(({ kind: _kind, ...p }) => p),
    };
    const stream = run(generated, {
      policy: { name: 'priority', order: ['t_quelle'] },
      end: { maxSteps: 2 },
    });
    const { motions, protocol } = animate(domainOf(generated), stream.bundles[0]);
    expect(motions).toEqual([
      { event: 1, kind: 'appear', count: 1, from: undefined, to: 'p_eingang', shows: 'object' },
    ]);
    expect(protocol.map((p) => p.picture)).toEqual(['p_eingang', 'p_eingang']);
  });
});

/** The checks of FA-95 on one run of a net. */
function checkRun(net: Net, stream: Pick<EventStream, 'header' | 'bundles'>) {
  const domain = domainOf(net);
  const keys = new Set(view(domain, stateAfter(stream, 0)).map((p) => p.key));
  const flow = domain.report.elements
    .filter((e) => e.type === 'place' && e.idiom !== 'occupancy' && e.idiom !== 'circulation')
    .map((e) => e.id);
  let before = view(domain, stateAfter(stream, 0));
  stream.bundles.forEach((bundle, index) => {
    const state = stateAfter(stream, index + 1);
    const after = view(domain, state);
    const { motions, protocol } = animate(domain, bundle);
    // The record has no gap: one entry per event, at a picture that exists.
    expect(protocol.map((p) => [p.seq, p.event])).toEqual(bundle.events.map((_e, i) => [bundle.seq, i]));
    for (const entry of protocol) expect(keys.has(entry.picture), `${net.id}: ${entry.picture}`).toBe(true);
    // The number of objects at a picture equals the tokens of its place.
    for (const picture of after)
      if (flow.includes(picture.key))
        expect(picture.objects ?? picture.count).toBe(tokenCount(state.marking[picture.key]));
    // No picture changes without the bundle: what differs is named by a motion of this bundle. A station
    // also changes its state when a motion reaches or leaves a place it takes from.
    const touched = new Set(motions.flatMap((m) => [m.from, m.to]));
    for (const [i, picture] of after.entries())
      if (JSON.stringify(picture) !== JSON.stringify(before[i]))
        expect(
          [picture.key, ...Object.keys(domain.needs[picture.key] ?? {})].some((key) => touched.has(key)),
          `${net.id}: ${picture.key}`,
        ).toBe(true);
    // The animation is the difference of the two state pictures.
    for (const picture of after) {
      if (!flow.includes(picture.key)) continue;
      const delta = motions.reduce(
        (sum, m) => sum + (m.to === picture.key ? m.count : 0) - (m.from === picture.key ? m.count : 0),
        0,
      );
      const count = (p: (typeof after)[number] | undefined) => p?.objects ?? p?.count ?? 0;
      expect(count(picture) - count(before.find((p) => p.key === picture.key))).toBe(delta);
    }
    before = after;
  });
}

describe('what a picture says beyond its numbers', () => {
  const at = (domain: ReturnType<typeof domainOf>, state: Parameters<typeof view>[1]) =>
    Object.fromEntries(view(domain, state).map((p) => [p.key, p.state]));

  it('shows a station as working, and as waiting while not everything it needs is there', () => {
    const domain = domainOf(b7);
    // A raw part waits and a pallet is there: the station could fire and is not waiting.
    expect(at(domain, { marking: { p_i: 1, r_pal: 1, r_m: 1 }, busy: {} }).t_1).toBeUndefined();
    // Both pallets are out: the part waits for one.
    expect(at(domain, { marking: { p_i: 1, r_m: 1 }, busy: {} }).t_1).toBe('waiting');
    expect(at(domain, { marking: { p_i: 1, r_m: 1 }, busy: { t_2: 1 } }).t_2).toBe('working');
    // Nothing waits in front of it: it is idle, whatever is missing.
    expect(at(domain, { marking: {}, busy: {} }).t_1).toBeUndefined();
    // A join waits for its other way in.
    const b4 = domainOf(loadExample('nebenlaeufigkeit.wfn'));
    expect(at(b4, { marking: { p_4: 1 }, busy: {} }).t_j).toBe('waiting');
    expect(at(b4, { marking: { p_4: 1, p_5: 1 }, busy: {} }).t_j).toBeUndefined();
  });

  it('shows a belt as crowded from the number of objects on that it no longer shows one by one', () => {
    const domain = domainOf(b1);
    expect(at(domain, { marking: { p_wartet: OVERFLOW.belt - 1 }, busy: {} }).p_wartet).toBeUndefined();
    expect(at(domain, { marking: { p_wartet: OVERFLOW.belt }, busy: {} }).p_wartet).toBe('crowded');
  });

  it('shows where objects remain and what they wait for as stuck, once the run has ended without them', () => {
    // B5 deadlocks: one offer is made, the join waits for the other for ever.
    const b5 = domainOf(loadExample('verklemmung.wfn'));
    const stuck = at(b5, { marking: { p_2: 1 }, busy: {}, stuck: true });
    expect(stuck).toMatchObject({ p_2: 'stuck', t_j: 'stuck' });
    expect(stuck.p_3).toBeUndefined();
    expect(stuck.p_4).toBeUndefined();
  });
});

describe('symbols and emoji of a type (FA-83)', () => {
  const language = (type: object) =>
    readLanguage({
      format: 'language',
      version: 1,
      id: 'x',
      types: [{ id: 'paket', singular: 'Paket', plural: 'Pakete', idiom: 'object', ...type }],
    });

  it('takes a built-in symbol by its id and draws it from checked shapes', () => {
    expect(Object.keys(SYMBOLS)).toEqual(['parcel', 'document', 'person', 'vehicle', 'gear']);
    const { language: read, findings } = language({ symbol: 'parcel' });
    expect(findings).toEqual([]);
    expect(read.types[0].shapes).toBe(SYMBOLS.parcel);
    expect(language({ symbol: 'rocket' }).findings[0].message.en).toMatch(/there is no symbol 'rocket'/);
  });

  it('takes exactly one emoji, and at most one of picture, symbol and emoji', () => {
    expect(language({ emoji: '📦' }).language.types[0]).toMatchObject({ emoji: '📦' });
    // One emoji may be several code points: a flag, a family, a skin tone.
    expect(language({ emoji: '👩‍🔧' }).findings).toEqual([]);
    for (const emoji of ['📦📦', 'P', '📦 '])
      expect(language({ emoji }).findings[0].message.en, emoji).toMatch(/is not exactly one emoji/);
    expect(language({ emoji: '📦', symbol: 'parcel' }).findings[0].message.en).toMatch(/at most one/);
  });
});

describe('scenery of a mapping', () => {
  const file = (decor: unknown) => ({ ...JSON.parse(readExample('sortierung.mapping.json')), decor });
  const sorting = loadExample('sortierung.json');
  const language = readLanguage(JSON.parse(readExample('sortierung.language.json'))).language;

  it('keeps scenery as its author placed it, and grows the hall around it', () => {
    const decor = [
      { kind: 'furniture', box: [40, -80, 300, 40], name: 'Regal 1' },
      { kind: 'zone', box: [40, 760, 600, 40], name: 'Gehweg' },
      { kind: 'label', at: [60, 20], text: 'Halle 2' },
      { kind: 'scale', at: [700, 800], length: 100, text: '5 m' },
    ];
    const { domain, findings } = domainView(sorting, language, file(decor));
    expect(findings).toEqual([]);
    expect(domain?.decor).toEqual(decor);
    // The plan itself is the computed one of this language and mapping, untouched by the scenery.
    expect(domain?.layout).toEqual(domainOf(sorting, language, file([])).layout);
    const { bounds, layout: plan } = domain as NonNullable<typeof domain>;
    expect(bounds.y).toBeLessThan(-80);
    expect(bounds.y + bounds.h).toBeGreaterThan(800);
    expect(bounds.x).toBe(0);
    expect(bounds.w).toBe(plan.width);
  });

  it('drops a piece of the wrong form and furniture that would stand on the process, with a finding', () => {
    const scanner = domainOf(sorting, language, file([])).layout.elements.t_scan;
    const { domain, findings } = domainView(
      sorting,
      language,
      file([
        { kind: 'furniture', box: [scanner.x + 10, scanner.y + 10, 40, 40] },
        { kind: 'zone', box: [scanner.x - 20, scanner.y - 20, 200, 120], name: 'Wareneingang' },
        { kind: 'furniture', box: [0, 0, 0, 10] },
        { kind: 'zone', box: [0, 0, 10, 10], duration: 5 },
        { kind: 'tree', at: [0, 0] },
      ]),
    );
    // A zone may lie under the process: it is floor.
    expect(domain?.decor).toEqual([
      { kind: 'zone', box: [scanner.x - 20, scanner.y - 20, 200, 120], name: 'Wareneingang' },
    ]);
    expect(findings.map((f) => [f.rule, f.severity])).toEqual([
      ['mapping/decor', 'warning'],
      ['mapping/decor', 'error'],
      ['mapping/decor', 'error'],
      ['mapping/decor', 'error'],
    ]);
    expect(findings[0].message.en).toMatch(/no\. 1 was dropped: it would stand on a picture/);
    expect(() => domainView(sorting, language, file({ kind: 'zone' }))).toThrow(/decor must be an array/);
  });
});

describe('properties of the view (FA-95)', () => {
  it.each(EXAMPLES)('%s: record without gap, objects equal tokens, no change without a bundle', (file) => {
    const net = loadExample(file);
    checkRun(net, run(net, { cases: 3, end: { maxSteps: 60 } }));
  });

  it('holds for random nets of the input class: the generic mapping passes the checks, the geometry is repeatable', () => {
    for (const net of randomNets) {
      const { report, findings } = analyzeStructure(net);
      if (!report) throw new Error(`${net.id}: ${findings.map((f) => f.message.en).join(' ')}`);
      // The fragments stand for exactly the arcs of the case flow.
      const resources = new Set(
        report.elements.filter((e) => e.idiom === 'occupancy' || e.idiom === 'circulation').map((e) => e.id),
      );
      const arcs = net.arcs
        .filter((a) => !resources.has(a.source) && !resources.has(a.target))
        .map((a) => `${a.source} ${a.target}`);
      expect(
        fragmentLinks(report.fragments)
          .map((l) => l.join(' '))
          .sort(),
        net.id,
      ).toEqual(arcs.sort());
      // The generic mapping, written as a file, is read back without a finding.
      const file = {
        format: 'mapping',
        version: 1,
        net: report.net,
        language: { id: standardLanguage.id, hash: standardLanguage.hash },
        entries: genericMapping(report),
      };
      expect(resolveMapping(report, standardLanguage, file).findings, net.id).toEqual([]);
      // The geometry is repeatable, and every element of the case flow has its place.
      const first = layout(report);
      expect(layout(analyzeStructure(structuredClone(net)).report as never)).toEqual(first);
      for (const element of report.elements)
        if (!resources.has(element.id))
          expect(first.elements[element.id], `${net.id}: ${element.id}`).toBeDefined();
      for (const value of Object.values(first.elements))
        expect(Number.isFinite(value.x + value.y + value.w + value.h)).toBe(true);
      checkRun(
        net,
        runToEnd(createRun(net, { ...defaultScenario(net), cases: 2, seed: 3, end: { maxSteps: 30 } })),
      );
    }
  });
});

describe('figures of a run, from the event stream alone', () => {
  const stream = parseStream(
    readFileSync(new URL('./golden/streams/druckerei.scenario.jsonl', import.meta.url), 'utf8'),
  );
  const end = stream.bundles.length;

  it('counts the firings of a transition, the time it was at work and how many were at work at once', () => {
    // Six orders and five misprints: eleven prints of 8 units on two printers.
    const printing = transitionFigures(stream, end, 't_druck');
    expect(printing).toMatchObject({ busy: 88, most: 2, time: 55 });
    expect(printing.firings).toHaveLength(11);
    expect(printing.firings[0]).toEqual({ seq: 4, from: 2, until: 10, waiting: false });
    expect(transitionFigures(stream, end, 't_fehl').firings).toHaveLength(5);
    // The desk works on one order at a time.
    expect(transitionFigures(stream, end, 't_eingang')).toMatchObject({ busy: 12, most: 1 });
    // Looking back from a position: at time 4 both printers print, the first for 2 units so far.
    expect(transitionFigures(stream, 7, 't_druck')).toEqual({
      firings: [
        { seq: 4, from: 2, until: 10, waiting: true },
        { seq: 7, from: 4, until: 12, waiting: true },
      ],
      busy: 2,
      most: 2,
      time: 4,
    });
    expect(transitionFigures(stream, 0, 't_druck')).toEqual({ firings: [], busy: 0, most: 0, time: 0 });
  });

  it('says how many tokens a place holds, held at most and held on average over the time', () => {
    // On average 0.4 of the two printers were free: they worked 88 of 2 times 55 units.
    expect(placeFigures(stream, end, 'r_drucker')).toEqual({ now: 2, most: 2, mean: 0.4, time: 55 });
    expect(placeFigures(stream, end, 'p_gut')).toMatchObject({ now: 6, most: 6 });
    expect(placeFigures(stream, end, 'p_wartet').most).toBe(3);
    // Up to time 4: both free for 2 units, one for 2.
    expect(placeFigures(stream, 7, 'r_drucker')).toEqual({ now: 0, most: 2, mean: 1.5, time: 4 });
    expect(placeFigures(stream, 0, 'r_drucker')).toEqual({ now: 2, most: 2, mean: 2, time: 0 });
  });

  it('works on a run that does not count time: steps for time, firings without a delay', () => {
    const steps = run(loadExample('folge.wfn'), { cases: 2 });
    const figures = transitionFigures(steps, steps.bundles.length, 't_1');
    expect(figures).toMatchObject({ busy: 0, most: 0 });
    expect(figures.firings.map((f) => [f.until, f.waiting])).toEqual([
      [undefined, false],
      [undefined, false],
    ]);
    expect(placeFigures(steps, steps.bundles.length, 'p_c')).toMatchObject({ now: 2, most: 2 });
  });

  it('counts the energy of the prints and the part used while the supply holds no tokens', () => {
    // The sun shines from 6 to 20 (a place that is empty at 0). A print from 4 to 10 begins at night, one
    // from 18 to 22 ends at night: 10 units of printing at 250 W, 4 of them without the sun.
    const at = (seq: number, time: number, event: object) =>
      ({ record: 'bundle', seq, time, events: [event] }) as never;
    const hand = {
      header: { initialMarking: { p_sun: 0 } } as never,
      bundles: [
        at(1, 4, { type: 'start', transition: 't_druck', consumed: {}, until: 10 }),
        at(2, 6, { type: 'arrival', place: 'p_sun', produced: { p_sun: 1 } }),
        at(3, 18, { type: 'start', transition: 't_druck', consumed: {}, until: 22 }),
        at(4, 20, { type: 'departure', place: 'p_sun', consumed: { p_sun: 1 } }),
      ],
      end: { record: 'end', reason: 'completed', bundles: 4 } as const,
    };
    const power = { t_druck: 250 };
    expect(runFigures(hand, b1, ['p_sun'], { power, supply: 'p_sun' }).energy).toEqual({
      total: 2500,
      grid: 1000,
    });
    expect(runFigures(hand, b1, ['p_sun'], { power }).energy).toEqual({ total: 2500 });
    expect(runFigures(hand, b1).energy).toBeUndefined();
  });
});
