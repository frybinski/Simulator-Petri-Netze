import '@petri/kernel-pt';
import {
  emptyInterview,
  enrichmentFromInterview,
  enrichNet,
  enrichScenario,
  keyOf,
  withAnswer,
} from '@petri/commands';
import { gatesOf, runFigures } from '@petri/domainview';
import { createRun } from '@petri/engine';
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
