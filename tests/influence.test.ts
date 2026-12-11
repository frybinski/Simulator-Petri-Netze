import '@petri/kernel-pt';
import {
  type Enrichment,
  emptyInterview,
  enrichmentFromInterview,
  enrichNet,
  enrichScenario,
  keyOf,
  withAnswer,
} from '@petri/commands';
import { gatesOf, runFigures } from '@petri/domainview';
import { createRun, doneAfter, openBetween, providers } from '@petri/engine';
import { formats } from '@petri/formats';
import { prepareJsonKernel } from '@petri/kernel-json';
import { checkScenario, defaultScenario } from '@petri/scenario';
import { analyzeStructure } from '@petri/structure';
import { describe, expect, it } from 'vitest';
import { jsonnetWasm, loadExample, readExample } from './examples.ts';

await prepareJsonKernel(jsonnetWasm());

const b1 = loadExample('druckfertigung.wfn');
const scenario = checkScenario(JSON.parse(readExample('druckfertigung.scenario.json')));
const c1 = JSON.parse(readExample('druckfertigung.interview.json'));

describe('the unit of time from the interview (H164)', () => {
  const { unit: _, ...without } = scenario;
  it('proposes the unit that 1.4 says, with its source, and puts it into the scenario', () => {
    const e = enrichmentFromInterview(c1, b1, without);
    expect(e.unit).toEqual({ value: 'hours', source: 'Interview 1.4' });
    expect(enrichScenario(b1, without, e).unit).toBe('hours');
  });
  it('proposes nothing where the scenario has a unit, or where 1.4 is not answered', () => {
    expect(scenario.unit).toBe('hours');
    const kept = enrichmentFromInterview(c1, b1, { ...scenario, unit: 'days' });
    expect(kept.unit).toBeUndefined();
    expect(
      enrichScenario(b1, { ...scenario, unit: 'days' }, { ...kept, unit: { value: 'hours' } }).unit,
    ).toBe('days');
    expect(enrichmentFromInterview(withAnswer(c1, '1.4', {}), b1, without).unit).toBeUndefined();
  });
});

describe('an influence from outside and the energy, from the interview (CP1)', () => {
  it('turns the answers of C1 into a provider with its place and a metric supplied by it', () => {
    const e = enrichmentFromInterview(c1, b1, scenario);
    expect(e.providers).toEqual([
      {
        name: 'daylight',
        id: 'u_sonne',
        label: 'Sonne',
        period: 24,
        from: 6,
        until: 20,
        takenAt: ['t_druck'],
        source: 'Die Dachanlage liefert Strom, solange die Sonne scheint.',
      },
    ]);
    expect(e.metrics).toEqual([
      {
        name: 'energy',
        power: { t_druck: 250 },
        supply: 'u_sonne',
        source: 'Ein Drucker nimmt beim Drucken 250 Watt.',
      },
    ]);
  });

  it('asks and proposes nothing the scenario says already; no steps, no provider; a JSON net takes the metric only', () => {
    const j3 = loadExample('druckerei-daten.json');
    const said = checkScenario(JSON.parse(readExample('druckerei-daten.scenario.json')));
    const answers = {
      ...c1.answers,
      '3.3a:t_druck': { value: 100 },
    };
    const j3Interview = { ...c1, net: { id: j3.id, hash: c1.net.hash }, answers };
    const known = enrichmentFromInterview(j3Interview, j3, said);
    expect(known.providers ?? known.metrics).toBeUndefined();
    const json = enrichmentFromInterview(j3Interview, j3, defaultScenario(j3, 'druckerei-daten'));
    expect(json.providers).toBeUndefined();
    expect(json.metrics).toEqual([{ name: 'energy', power: { t_druck: 100 }, source: 'Interview 3.3' }]);
    const none = withAnswer(c1, keyOf('1.5a', 'steps'), { value: [] });
    const e = enrichmentFromInterview(none, b1, scenario);
    expect(e.providers).toBeUndefined();
    expect(e.metrics?.[0].supply).toBeUndefined();
  });

  it('adds the place and a self-loop per step, keeps the structure report, and rejects what does not fit', () => {
    const e = enrichmentFromInterview(c1, b1, scenario);
    const net = enrichNet(b1, e);
    expect(net.places.find((p) => p.id === 'u_sonne')).toMatchObject({ label: 'Sonne', initialTokens: 1 });
    expect(net.arcs.filter((a) => a.source === 'u_sonne' || a.target === 'u_sonne')).toHaveLength(2);
    expect(analyzeStructure(net).report).toBeDefined();
    const provider = (changes: object) => ({ ...e, providers: [{ ...e.providers?.[0], ...changes }] });
    expect(() => enrichNet(b1, provider({ takenAt: ['t_x'] }))).toThrow("unknown transition 't_x'");
    expect(() => enrichNet(b1, provider({ id: 'p_wartet' }))).toThrow("'p_wartet' exists already");
    expect(() => enrichNet(b1, provider({ from: 20, until: 6 }))).toThrow('0 <= from < until <= period');
    expect(() => enrichNet(loadExample('druckerei-daten.json'), provider({}))).toThrow("'providers' are for");
    expect(() => enrichScenario(b1, { ...scenario, providers: [] }, e)).not.toThrow();
    expect(() =>
      enrichScenario(b1, { ...scenario, providers: [{ name: 'daylight', place: 'x' }] }, e),
    ).toThrow('has a provider or a metric already');
  });

  it('gives a run with the sun and the energy, as counted by hand from the event stream', () => {
    const e = enrichmentFromInterview(c1, b1, scenario);
    const net = enrichNet(b1, e);
    const run = createRun(net, enrichScenario(b1, scenario, e));
    while (run.step()) {
      // to the end
    }
    const end = run.end() as NonNullable<ReturnType<typeof run.end>>;
    const prints = run.bundles.flatMap((b) =>
      b.events.flatMap((x) => (x.type === 'start' && x.transition === 't_druck' ? [[b.time, x.until]] : [])),
    );
    // Fourteen prints of 8 hours: 6-14 (2), 14-22 (2), 30-38 (2), 38-46 (2), 54-62 (2), 62-70, 78-86,
    // 91-99, 104-112. The sun shines from 6 to 20 of each day (6-20, 30-44, 54-68, 78-92, 102-116).
    expect(prints).toEqual([
      ...[6, 6, 14, 14, 30, 30, 38, 38, 54, 54, 62, 78, 91, 104].map((from) => [from, from + 8]),
    ]);
    // Outside the sun: 14-22 twice 2 (20-22), 38-46 twice 2 (44-46), 62-70 2 (68-70), 91-99 7 (92-99):
    // 4 + 4 + 2 + 7 = 17 hours at 250 W = 4250. Everything: 14 * 8 * 250 = 28000.
    const { energy } = runFigures({ header: run.header, bundles: run.bundles, end }, net, ['u_sonne'], {
      power: { t_druck: 250 },
      supply: 'u_sonne',
    });
    expect(energy).toEqual({ total: 28000, grid: 4250 });
  });
});

describe('the use of a resource that can only work while an influence holds (H178)', () => {
  it('print shop: the two printers are measured over the hours of the sun, counted by hand', () => {
    const e = enrichmentFromInterview(c1, b1, scenario);
    const net = enrichNet(b1, e);
    const run = createRun(net, enrichScenario(b1, scenario, e));
    while (run.step()) {
      // to the end
    }
    const end = run.end() as NonNullable<ReturnType<typeof run.end>>;
    // Only printing waits for the sun, so only the printers stand behind it.
    expect(gatesOf(net, ['u_sonne'])).toEqual({ r_drucker: 'u_sonne' });
    const { use, time } = runFigures({ header: run.header, bundles: run.bundles, end }, net, ['u_sonne']);
    // The run ends after the fifth day of sun (102-116) and before the sixth (126): five days of 14 hours for
    // two printers are 140 printer hours. Of the fourteen prints above, inside the sun: 6-14 twice 8, 14-22
    // twice 6, 30-38 twice 8, 38-46 twice 6, 54-62 twice 8, 62-70 6, 78-86 8, 91-99 1, 104-112 8: 95 hours.
    expect(time).toBeGreaterThanOrEqual(116);
    expect(time).toBeLessThan(126);
    expect(use.r_drucker).toBeCloseTo(95 / 140, 10);
    // Over the whole clock the same printers would look idle: 14 prints of 8 hours on two printers.
    expect(use.r_drucker).toBeGreaterThan((14 * 8) / (2 * time));
    // The desk works at any hour: it is measured over the whole run, as before (three... orders of 2 hours each).
    const desk = run.bundles.flatMap((b) =>
      b.events.flatMap((x) =>
        x.type === 'start' && x.transition === 't_eingang' ? [(x.until as number) - b.time] : [],
      ),
    );
    expect(use.r_annahme).toBeCloseTo(desk.reduce((a, n) => a + n, 0) / time, 10);
  });

  it('complaints: with working hours the storekeeper is the bottleneck, and a second one relieves it', () => {
    const net = loadExample('reklamation.pnml');
    const base = { ...defaultScenario(net), policy: { name: 'priority' } };
    /** The complaints with working hours from 8 to 17 for every step, and so many storekeepers. */
    const useOf = (stores: number) => {
      let interview = emptyInterview(net);
      const say = (key: string, answer: Parameters<typeof withAnswer>[2]) => {
        interview = withAnswer(interview, key, answer);
      };
      for (const [t, who, count, hours] of [
        ['t_erfassen', 'Sachbearbeitung', 2, 1],
        ['t_ware', 'Lager', stores, 4],
        ['t_kulanz', 'Sachbearbeitung', 2, 2],
        ['t_entscheiden', 'Teamleitung', 1, 1],
      ] as const) {
        say(keyOf('2.3', t), { text: who, count });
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
      const e = enrichmentFromInterview(interview, net, base as never);
      const made = enrichNet(net, e);
      const run = createRun(made, enrichScenario(net, base as never, e));
      while (run.step()) {
        // to the end
      }
      const end = run.end() as NonNullable<ReturnType<typeof run.end>>;
      const stream = { header: run.header, bundles: run.bundles, end };
      return {
        gates: gatesOf(made, ['u_arbeitszeit']),
        gated: runFigures(stream, made, ['u_arbeitszeit']).use,
        // Without a departure in the stream no gate would be known and the whole clock would count; the
        // share of the working hours of a day is the most a resource can then reach, plus what runs on after 17.
        clock: 1 - meanHeld(stream, 'r_lager') / stores,
      };
    };
    /** The tokens a place held on average over the whole run, from the stream. */
    const meanHeld = (stream: Parameters<typeof runFigures>[0], place: string) => {
      const marking = { ...stream.header.initialMarking } as Record<string, number>;
      let [time, held] = [0, 0];
      for (const bundle of stream.bundles) {
        held += (marking[place] ?? 0) * (bundle.time - time);
        time = bundle.time;
        for (const event of bundle.events) {
          const { consumed = {}, produced = {} } = event as {
            consumed?: Record<string, number>;
            produced?: Record<string, number>;
          };
          for (const [p, n] of Object.entries(consumed)) marking[p] = (marking[p] ?? 0) - n;
          for (const [p, n] of Object.entries(produced)) marking[p] = (marking[p] ?? 0) + n;
        }
      }
      return held / time;
    };
    const one = useOf(1);
    const two = useOf(2);
    // Every step waits for the working hours, so every resource stands behind them.
    expect(one.gates).toEqual({
      r_lager: 'u_arbeitszeit',
      r_sachbearbeitung: 'u_arbeitszeit',
      r_teamleitung: 'u_arbeitszeit',
    });
    // Over the whole clock the one storekeeper looks half idle; within the working hours it is the bottleneck.
    expect(one.clock).toBeLessThan(0.6);
    expect(one.gated.r_lager).toBeGreaterThan(0.9);
    expect(one.gated.r_lager).toBeLessThanOrEqual(1);
    expect(two.gated.r_lager).toBeLessThan(one.gated.r_lager);
    for (const share of Object.values(one.gated)) expect(share).toBeGreaterThanOrEqual(0);
  });
});

describe('work that rests while an influence does not hold (H179)', () => {
  const day = providers.get('daylight').create({ period: 24, from: 8, until: 17 } as never);

  it('stretches work over the hours the provider is on', () => {
    // Begun at 16:00, four hours of work: one today, three from 8:00 of the next day, done at 11:00.
    expect(doneAfter(day, 16, 4)).toBe(24 + 11);
    expect(doneAfter(day, 9, 3)).toBe(12);
    // Work that fills the rest of the day is done at its end, not the next morning.
    expect(doneAfter(day, 13, 4)).toBe(17);
    // Twenty hours of work from 8:00: nine, nine, two.
    expect(doneAfter(day, 8, 20)).toBe(48 + 10);
    expect(doneAfter(day, 16, 0)).toBe(16);
    const always = providers.get('daylight').create({ period: 24, from: 0, until: 24 } as never);
    expect(doneAfter(always, 5, 100)).toBe(105);
  });

  it('says how much of a span the provider is on: the work done in it', () => {
    // Begun at 16:00 and done at 11:00 of the next day: one hour today, three tomorrow, as the work was.
    expect(openBetween(day, 16, 35)).toBe(4);
    // Up to midnight only the hour before 17:00 counts; the night adds nothing.
    expect(openBetween(day, 16, 24)).toBe(1);
    expect(openBetween(day, 17, 32)).toBe(0);
    expect(openBetween(day, 8, 58)).toBe(20);
    expect(openBetween(day, 9, 9)).toBe(0);
  });

  /** One clerk, five hours a case, working hours 0 to 6 of every 20; one case at the start, one at 22. */
  const tiny = (rests: boolean) => {
    const net = formats
      .get('wfn')
      .read('start p_a "Eingang"\nend p_c "Fertig"\n\nt_x "Tun" : p_a -> p_c\n', 'tiny');
    const e: Enrichment = {
      format: 'enrichment',
      version: 1,
      net: 'tiny',
      resources: [{ id: 'r_k', name: 'Kraft', count: 1, takenAt: ['t_x'] }],
      durations: [{ transition: 't_x', value: 5 }],
      providers: [
        {
          name: 'daylight',
          id: 'u_zeit',
          label: 'Zeit',
          period: 20,
          from: 0,
          until: 6,
          takenAt: ['t_x'],
          ...(rests ? { rests } : {}),
        },
      ],
      metrics: [{ name: 'energy', power: { t_x: 100 }, supply: 'u_zeit' }],
      cases: { value: 1 },
      arrivals: [{ atTime: 22, count: 1 }],
    };
    const made = enrichNet(net, e);
    const run = createRun(
      made,
      enrichScenario(net, { ...defaultScenario(net), policy: { name: 'priority' } }, e),
    );
    while (run.step()) {
      // to the end
    }
    const end = run.end() as NonNullable<ReturnType<typeof run.end>>;
    const starts = run.bundles.flatMap((b) =>
      b.events.flatMap((x) => (x.type === 'start' ? [{ at: b.time, until: x.until, rests: x.rests }] : [])),
    );
    const figures = runFigures({ header: run.header, bundles: run.bundles, end }, made, ['u_zeit'], {
      power: { t_x: 100 },
      supply: 'u_zeit',
    });
    return { starts, figures, end };
  };

  it('counted by hand: the second case is begun at 22, works four hours, rests, and is done at 41', () => {
    const { starts, figures, end } = tiny(true);
    // The first case: 0 to 5, inside the hours. The second: 22 to 26 (four hours), rest until 40, one more hour.
    expect(starts).toEqual([
      { at: 0, until: 5, rests: 'u_zeit' },
      { at: 22, until: 41, rests: 'u_zeit' },
    ]);
    expect(end.reason).toBe('completed');
    expect(figures.left).toBe(2);
    // Ten hours of work at 100 W, all of it while the hours hold: nothing from the grid.
    expect(figures.energy).toEqual({ total: 1000, grid: 0 });
    // The clerk: ten hours of work in the hours that held until the end at 41 (0-6, 20-26, 40-41: 13 hours).
    expect(figures.time).toBe(41);
    expect(figures.use.r_k).toBeCloseTo(10 / 13, 10);
  });

  it('without `rests` the same case goes on after the hours, as before', () => {
    const { starts, figures } = tiny(false);
    expect(starts).toEqual([
      { at: 0, until: 5, rests: undefined },
      { at: 22, until: 27, rests: undefined },
    ]);
    // Ten hours at 100 W, one of them (26 to 27) outside the hours.
    expect(figures.energy).toEqual({ total: 1000, grid: 100 });
  });

  it('print shop, if printing rested without the sun: a print begun at 14 is done at 32', () => {
    const e = enrichmentFromInterview(withAnswer(c1, keyOf('1.5a', 'rests'), { value: true }), b1, scenario);
    expect(e.providers).toMatchObject([{ id: 'u_sonne', rests: true }]);
    const after = enrichScenario(b1, scenario, e);
    expect(after.providers).toEqual([
      { name: 'daylight', place: 'u_sonne', period: 24, from: 6, until: 20, rests: true },
    ]);
    const run = createRun(enrichNet(b1, e), after);
    while (run.step()) {
      // to the end
    }
    const prints = run.bundles.flatMap((b) =>
      b.events.flatMap((x) => (x.type === 'start' && x.transition === 't_druck' ? [[b.time, x.until]] : [])),
    );
    // Two printers from sunrise: 6 to 14. The next two: six hours until sunset at 20, two more from 30.
    expect(prints.slice(0, 4)).toEqual([
      [6, 14],
      [6, 14],
      [14, 32],
      [14, 32],
    ]);
    // What C1 says, without the answer, is as before: nothing rests.
    expect(enrichmentFromInterview(c1, b1, scenario).providers?.[0]).not.toHaveProperty('rests');
  });

  it('complaints with working hours from 8 to 17: every step ends within them, and every case is done', () => {
    const net = loadExample('reklamation.pnml');
    const base = { ...defaultScenario(net), policy: { name: 'priority' as const } };
    let interview = emptyInterview(net);
    const say = (key: string, answer: Parameters<typeof withAnswer>[2]) => {
      interview = withAnswer(interview, key, answer);
    };
    for (const [t, who, count, hours] of [
      ['t_erfassen', 'Sachbearbeitung', 2, 1],
      ['t_ware', 'Lager', 1, 4],
      ['t_kulanz', 'Sachbearbeitung', 2, 2],
      ['t_entscheiden', 'Teamleitung', 1, 1],
    ] as const) {
      say(keyOf('2.3', t), { text: who, count });
      say(keyOf('2.4', t), { value: hours });
    }
    say(keyOf('2.4', 't_rueckfrage'), { value: 8 });
    say('2.6', { value: 5 });
    say('1.5', { value: true });
    say(keyOf('1.5a', 'name'), { text: 'Arbeitszeit' });
    say(keyOf('1.5a', 'from'), { value: 8 });
    say(keyOf('1.5a', 'until'), { value: 17 });
    say(keyOf('1.5a', 'period'), { value: 24 });
    say(keyOf('1.5a', 'steps'), { value: net.transitions.map((t) => t.id) });
    const ends = (rests: boolean) => {
      const e = enrichmentFromInterview(
        withAnswer(interview, keyOf('1.5a', 'rests'), { value: rests }),
        net,
        base,
      );
      const made = enrichNet(net, e);
      const run = createRun(made, enrichScenario(net, base, e));
      while (run.step()) {
        // to the end
      }
      const end = run.end() as NonNullable<ReturnType<typeof run.end>>;
      const at = run.bundles.flatMap((b) => b.events.flatMap((x) => (x.type === 'end' ? [b.time % 24] : [])));
      const figures = runFigures({ header: run.header, bundles: run.bundles, end }, made, ['u_arbeitszeit']);
      return { at, figures, reason: end.reason };
    };
    const resting = ends(true);
    expect(resting.reason).toBe('completed');
    expect(resting.figures.left).toBe(5);
    // From 8:00 (a step without a duration ends as it begins) to 17:00 at the latest: nothing is done at night.
    for (const hour of resting.at) {
      expect(hour).toBeGreaterThanOrEqual(8);
      expect(hour).toBeLessThanOrEqual(17);
    }
    // Without the rest some step ends at night (the asking of eight hours, or a check begun at 16:00).
    const going = ends(false);
    expect(going.at.some((hour) => hour > 17 || hour < 8)).toBe(true);
    // Resting takes longer, and the storekeeper is busy all of the working hours in which there is work.
    expect(resting.figures.time).toBeGreaterThan(going.figures.time);
    expect(resting.figures.use.r_lager).toBeLessThanOrEqual(1);
  });
});
