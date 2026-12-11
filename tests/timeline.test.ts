import '@petri/kernel-pt';
import type { AppState } from '@petri/commands';
import {
  emptyInterview,
  enrichmentFromInterview,
  enrichNet,
  enrichScenario,
  keyOf,
  withAnswer,
} from '@petri/commands';
import {
  type Domain,
  domainView,
  emptySpans,
  environmentOf,
  stateAfter,
  stateWithin,
  view,
  waitCauses,
} from '@petri/domainview';
import { type Bundle, createRun } from '@petri/engine';
import type { Net } from '@petri/model';
import { checkScenario, defaultScenario, type Scenario } from '@petri/scenario';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { doneBy, lightAt } from '../packages/web/src/bars.tsx';
import { firedOf, kindOf } from '../packages/web/src/tabs.tsx';
import { TEXTS } from '../packages/web/src/texts.ts';
import { LastEvent, positionAt, Timeline } from '../packages/web/src/timeline.tsx';
import { loadExample, readExample } from './examples.ts';

/** The whole run of a scenario: what the views have to go on. */
const streamOf = (net: Net, scenario: Scenario) => {
  const run = createRun(net, scenario);
  while (run.step()) {
    // to the end
  }
  return { header: run.header, bundles: run.bundles };
};

/** The print shop of the sample: B1 with the sun, 6 to 20; work that is begun rests at night if `rests`. */
const printShop = (rests: boolean) => {
  const b1 = loadExample('druckfertigung.wfn');
  const scenario = checkScenario(JSON.parse(readExample('druckfertigung.scenario.json')));
  const e = enrichmentFromInterview(JSON.parse(readExample('druckfertigung.interview.json')), b1, scenario);
  const made = enrichNet(b1, e);
  const enriched = enrichScenario(b1, scenario, e);
  const set = {
    ...enriched,
    providers: enriched.providers?.map((p) => ({ ...p, rests })),
  };
  return { net: made, scenario: set, stream: streamOf(made, set), place: 'u_sonne' };
};

/** The complaints: one storekeeper, working hours 8 to 17 of every 24; work rests outside them if `rests`. */
const complaints = (rests: boolean) => {
  const net = loadExample('reklamation.pnml');
  const base = { ...defaultScenario(net), policy: { name: 'priority' } };
  let interview = emptyInterview(net);
  const say = (key: string, answer: Parameters<typeof withAnswer>[2]) => {
    interview = withAnswer(interview, key, answer);
  };
  for (const [t, who, n, hours] of [
    ['t_erfassen', 'Sachbearbeitung', 2, 1],
    ['t_ware', 'Lager', 1, 4],
    ['t_kulanz', 'Sachbearbeitung', 2, 2],
    ['t_entscheiden', 'Teamleitung', 1, 1],
  ] as const) {
    say(keyOf('2.3', t), { text: who, count: n });
    say(keyOf('2.4', t), { value: hours });
  }
  say('2.6', { value: 5 });
  say(keyOf('3.2', 'arrivals'), { value: 10 });
  say(keyOf('3.2', 'period'), { value: 8 });
  say('1.5', { value: true });
  say(keyOf('1.5a', 'name'), { text: 'Arbeitszeit' });
  say(keyOf('1.5a', 'from'), { value: 8 });
  say(keyOf('1.5a', 'until'), { value: 17 });
  say(keyOf('1.5a', 'period'), { value: 24 });
  say(keyOf('1.5a', 'steps'), { value: net.transitions.map((t) => t.id) });
  if (rests) say(keyOf('1.5a', 'rests'), { value: true });
  const e = enrichmentFromInterview(interview, net, base as never);
  const made = enrichNet(net, e);
  const scenario = enrichScenario(net, base as never, e);
  return { net: made, scenario, stream: streamOf(made, scenario), place: 'u_arbeitszeit' };
};

const examples = { 'print shop': printShop, complaints };

describe('the timeline and the hall show why work waits and rests (H182)', () => {
  for (const [name, build] of Object.entries(examples)) {
    describe(name, () => {
      const { net, scenario, stream, place } = build(true);
      const provided = (scenario.providers ?? []).map((p) => p.place);

      it('says when the place of the environment is empty: from its departures and arrivals alone', () => {
        const spans = emptySpans(stream, [place])[place];
        const time = stream.bundles.at(-1)?.time ?? 0;
        expect(spans.length).toBeGreaterThan(0);
        // Spans lie in order inside the run and do not touch.
        for (const [i, s] of spans.entries()) {
          expect(s.from).toBeLessThan(s.until);
          expect(s.until).toBeLessThanOrEqual(time);
          if (i > 0) expect(s.from).toBeGreaterThan(spans[i - 1].until);
        }
        // The provider is on from 6 to 20 (sun) or 8 to 17 (working hours): the place is empty at midnight.
        expect(spans[0].from).toBe(0);
        // Looking back from a position gives a prefix of the whole.
        const early = emptySpans(stream, [place], 2)[place];
        expect(early[0].from).toBe(0);
        expect(early.at(-1)?.until).toBeLessThanOrEqual(stream.bundles[1].time);
        expect([...environmentOf(stream, provided)]).toContain(place);
      });

      it('shows a station at rest while its work rests, and a place that waits for the shut place as shut', () => {
        const initial = stream.header.initialMarking;
        const { domain } = domainView(net, undefined, undefined, initial);
        expect(domain).toBeDefined();
        const rested = stream.bundles.flatMap((b, i) =>
          b.events.some((e) => e.type === 'start' && e.rests !== undefined) ? [i + 1] : [],
        );
        expect(rested.length).toBeGreaterThan(0);
        let resting = 0;
        let shut = 0;
        for (let count = 1; count <= stream.bundles.length; count++) {
          const state = stateAfter(stream, count);
          const causes = waitCauses(net, state.marking, provided);
          for (const p of view(domain as Domain, state, causes)) {
            if (p.state === 'resting') {
              resting++;
              // At rest: every firing in work waits for the place that is empty now.
              const firings = state.running?.[p.key] ?? [];
              expect(firings.length).toBeGreaterThan(0);
              for (const f of firings) {
                expect(f.rests).toBe(place);
                expect(state.marking[place] ?? 0).toBe(0);
              }
            }
            if (p.state === 'shut') {
              shut++;
              // A place that is shut holds objects and says why; a station is shut with what waits before it.
              if (p.busy === undefined) {
                expect(p.cause).toBe('shut');
                expect(p.objects).toBeGreaterThan(0);
              } else expect(p.busy).toBe(0);
            }
          }
        }
        expect(resting).toBeGreaterThan(0);
        expect(shut).toBeGreaterThan(0);
        // Without a cause nothing is shut, and nothing rests where the stream names no place.
        const plain = view(domain as Domain, stateAfter(stream, 2));
        expect(plain.every((p) => p.state !== 'shut' && p.cause === undefined)).toBe(true);
        const loose = build(false);
        const state = stateAfter(loose.stream, loose.stream.bundles.length);
        expect(view(domain as Domain, state).every((p) => p.state !== 'resting')).toBe(true);
      });

      it('keeps the bar of work that rests still while the provider is off, and moves it while it is on', () => {
        const done = doneBy(scenario.providers);
        const state = stateAfter(stream, stream.bundles.length);
        expect(state.running).toEqual({});
        // Firings that rested, from the stream: begun, and the real end.
        const firings = stream.bundles.flatMap((b) =>
          b.events.flatMap((e) =>
            e.type === 'start' && e.rests !== undefined && e.until !== undefined
              ? [{ from: b.time, until: e.until, rests: e.rests }]
              : [],
          ),
        );
        // The longest firing is one that went through a night.
        const long = firings.reduce((x, y) => (y.until - y.from > x.until - x.from ? y : x));
        const f = long;
        expect(done(f, f.from)).toBe(0);
        expect(done(f, f.until)).toBe(1);
        // Never backwards, and somewhere it stands still although the clock goes on.
        let [last, stood] = [0, false];
        for (let t = f.from; t <= f.until; t += 0.5) {
          const d = done(f, t);
          expect(d).toBeGreaterThanOrEqual(last);
          if (d === last && t > f.from && t < f.until) stood = true;
          last = d;
        }
        expect(stood).toBe(true);
        // Without a provider it is the clock, as before.
        expect(doneBy(undefined)(f, (f.from + f.until) / 2)).toBeCloseTo(0.5, 10);
        expect(doneBy(scenario.providers)({ from: 0, until: 10 }, 5)).toBeCloseTo(0.5, 10);
      });

      it('finds the position that a time stands for, and the state within a beat keeps what rests', () => {
        const times = stream.bundles.map((b) => b.time);
        expect(positionAt(stream.bundles, -1)).toBe(0);
        expect(positionAt(stream.bundles, 0)).toBe(times.filter((t) => t <= 0).length);
        expect(positionAt(stream.bundles, times.at(-1) ?? 0)).toBe(times.length);
        const mid = times[Math.floor(times.length / 2)];
        expect(positionAt(stream.bundles, mid)).toBe(times.filter((t) => t <= mid).length);
        // A time between two bundles stands for the earlier ones.
        expect(positionAt([{ time: 1 }, { time: 5 }] as Bundle[], 3)).toBe(1);
        const within = stateWithin(stream, 3);
        expect(within.time).toBe(stream.bundles[2].time);
      });
    });
  }
});

describe('the timeline and the line of the last event as the page draws them (H182)', () => {
  const stateOf = (net: Net, scenario: Scenario, stream: ReturnType<typeof streamOf>, position: number) =>
    ({ net, scenario, run: stream, position, selection: [], changeSets: [] }) as unknown as AppState;
  const timeline = (state: AppState, lang: 'de' | 'en' = 'de') =>
    renderToStaticMarkup(
      createElement(Timeline, {
        state,
        lang,
        t: TEXTS[lang],
        time: 0,
        progress: { from: 0, to: 0, ms: 0, step: 0 },
        smooth: false,
        folded: false,
        setFolded: () => undefined,
        onSeek: () => undefined,
      }),
    ).replaceAll('\u00a0', ' ');
  const line = (state: AppState, lang: 'de' | 'en' = 'de') =>
    renderToStaticMarkup(createElement(LastEvent, { state, lang, t: TEXTS[lang] }));

  for (const [name, build] of Object.entries(examples)) {
    it(`${name}: names the place that waited longest, the shut part, the bottleneck and the empty place`, () => {
      const { net, scenario, stream, place } = build(false);
      const markup = timeline(stateOf(net, scenario, stream, stream.bundles.length));
      expect(markup).toContain('Zeitleiste');
      expect(markup).toContain('Wo es sich staut');
      expect(markup).toMatch(
        /Am längsten warten Objekte an der Stelle „[^“]+“: zusammen [^<]+, davon [^<]+, weil geschlossen war\./,
      );
      expect(markup).toContain('Engpass');
      expect(markup).toContain('geschlossen');
      expect(markup).toContain('tl-cell shut');
      expect(markup).toContain('tl-cell unfilled');
      // With a unit the times are day and clock; without one the numbers stay as they are.
      expect(markup).toMatch(/aria-valuetext="(Tag 1, 0:00|0)"/);
      expect(markup).toContain('leer ');
      expect(place).toBeDefined();
      // The same page in English, and folded away.
      expect(timeline(stateOf(net, scenario, stream, 1), 'en')).toContain('Where it jams');
    });

    it(`${name}: the line says the time and the last event, and that the run has not begun`, () => {
      const { net, scenario, stream } = build(false);
      expect(line(stateOf(net, scenario, stream, 0))).toContain('Der Lauf hat noch nicht begonnen.');
      const text = line(stateOf(net, scenario, stream, 1));
      expect(text).toMatch(/aria-live="off">(Tag 1, \d+:\d\d|\d+): [^<]+</);
    });
  }

  for (const [name, build] of Object.entries(examples)) {
    it(`${name}: the words of an event are the names of what fires, or what ends, or an arrival`, () => {
      const { net, stream } = build(false);
      const labels = new Map(net.transitions.map((tr) => [tr.id, tr.label ?? tr.id]));
      const t = TEXTS.de;
      const of = (test: (b: Bundle) => boolean) => stream.bundles.find(test) as Bundle;
      const starts = of((b) => b.events.some((e) => e.type === 'start'));
      expect(firedOf(starts, labels).length).toBeGreaterThan(0);
      const ends = of((b) => b.events.every((e) => e.type === 'end'));
      expect(firedOf(ends, labels)).toEqual([]);
      expect(kindOf(ends, labels, t)).toMatch(/ fertig$/);
      const arrival = of((b) => b.events.every((e) => e.type === 'arrival'));
      expect(kindOf(arrival, labels, t)).toBe('Zugang');
      expect(kindOf(arrival, labels, TEXTS.en)).toBe('Arrival');
    });
  }

  it('a run that counts steps: numbers, steps as the unit, and no hours', () => {
    const net = loadExample('druckfertigung.wfn');
    const scenario = { ...defaultScenario(net), cases: 3 };
    const stream = streamOf(net, scenario);
    const markup = timeline(stateOf(net, scenario, stream, stream.bundles.length));
    expect(markup).toContain('aria-valuetext="');
    expect(markup).not.toMatch(/ h[ <]/);
    expect(line(stateOf(net, scenario, stream, 2))).toMatch(/>Schritt 2: [^<]+</);
    expect(timeline(stateOf(net, scenario, { header: stream.header, bundles: [] }, 0))).toContain(
      'Die Zeitleiste füllt sich',
    );
  });
});

describe('the stretch of day or night a time lies in, for the way of the sun across the windows (H183)', () => {
  it('the print shop: the sun from 6 to 20 of every 24', () => {
    const { providers } = printShop(false).scenario;
    // The run begins in the night: its stretch counts from the beginning.
    expect(lightAt(providers, 3)).toEqual({ dark: true, from: 0, until: 6 });
    expect(lightAt(providers, 10)).toEqual({ dark: false, from: 6, until: 20 });
    // A change belongs to the stretch that begins with it.
    expect(lightAt(providers, 20)).toEqual({ dark: true, from: 20, until: 30 });
  });

  it('the complaints: working hours from 8 to 17 of every 24', () => {
    const { providers } = complaints(false).scenario;
    expect(lightAt(providers, 12)).toEqual({ dark: false, from: 8, until: 17 });
    expect(lightAt(providers, 40)).toEqual({ dark: false, from: 32, until: 41 });
  });

  it('is dark while one of several is off, and knows no stretch without a change', () => {
    const sun = { name: 'daylight', place: 'a', period: 24, from: 6, until: 20 };
    const hours = { name: 'daylight', place: 'b', period: 24, from: 8, until: 17 };
    // At 18 the sun is up but the hours are over: dark from 17 until the hours begin again at 32.
    expect(lightAt([sun, hours], 18)).toEqual({ dark: true, from: 17, until: 32 });
    expect(lightAt([], 5)).toBeUndefined();
    expect(lightAt(undefined, 5)).toBeUndefined();
    const always = { name: 'daylight', place: 'a', period: 24, from: 0, until: 24 };
    expect(lightAt([always], 5)).toBeUndefined();
  });
});
