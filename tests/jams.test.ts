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
import { jamsOf, waitCauses } from '@petri/domainview';
import { createRun } from '@petri/engine';
import { formats } from '@petri/formats';
import { analyzeRoles, type Net } from '@petri/model';
import { checkScenario, defaultScenario, type Scenario } from '@petri/scenario';
import { describe, expect, it } from 'vitest';
import { loadExample, readExample } from './examples.ts';

const streamOf = (net: Net, scenario: Scenario) => {
  const run = createRun(net, scenario);
  while (run.step()) {
    // to the end
  }
  return { header: run.header, bundles: run.bundles };
};

describe('where objects wait in a run, and why (H181)', () => {
  /** One clerk, five hours a case, working hours 0 to 6 of every 20, work rests; two cases at the start, one at 7. */
  const tiny = () => {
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
          rests: true,
        },
      ],
      cases: { value: 2 },
      arrivals: [{ atTime: 7, count: 1 }],
    };
    const made = enrichNet(net, e);
    return {
      made,
      stream: streamOf(
        made,
        enrichScenario(net, { ...defaultScenario(net), policy: { name: 'priority' } }, e),
      ),
    };
  };

  it('counted by hand: the second case waits for the clerk, the third for the hours and then for the clerk', () => {
    // A works 0 to 5. B waits for the clerk until 5, works 5 to 6, rests, works 20 to 24. C comes at 7: the
    // hours are over, so it is shut until 20, then the clerk is still taken until 24. C is done at 43.
    const { made, stream } = tiny();
    const jams = jamsOf(stream, made, ['u_zeit']);
    expect(jams.until).toBe(43);
    expect(jams.places).toEqual([
      {
        place: 'p_a',
        spans: [
          { from: 0, until: 5, count: 1, cause: 'busy' },
          { from: 7, until: 20, count: 1, cause: 'shut' },
          { from: 20, until: 24, count: 1, cause: 'busy' },
        ],
        wait: 22,
        busy: 9,
        shut: 13,
        other: 0,
        most: 1,
      },
    ]);
    expect(jams.worst).toBe('p_a');
  });

  it('looks back from a position, and says the reason for a marking', () => {
    const { made, stream } = tiny();
    // After the first bundle (A has begun at 0) B lies in the start place and the clerk is taken.
    expect(waitCauses(made, { p_a: 1, u_zeit: 1 }, ['u_zeit'])).toEqual({ p_a: 'busy' });
    expect(waitCauses(made, { p_a: 1, r_k: 1 }, ['u_zeit'])).toEqual({ p_a: 'shut' });
    expect(waitCauses(made, { p_a: 1 }, ['u_zeit'])).toEqual({ p_a: 'shut' });
    expect(waitCauses(made, { p_a: 1, r_k: 1, u_zeit: 1 }, ['u_zeit'])).toEqual({ p_a: 'other' });
    const early = jamsOf(stream, made, ['u_zeit'], 3);
    expect(early.until).toBeLessThanOrEqual(7);
    expect(early.places[0].shut).toBe(0);
  });

  it('print shop with the sun: what waits for a print at night waits because it is shut', () => {
    const b1 = loadExample('druckfertigung.wfn');
    const scenario = checkScenario(JSON.parse(readExample('druckfertigung.scenario.json')));
    const e = enrichmentFromInterview(JSON.parse(readExample('druckfertigung.interview.json')), b1, scenario);
    const made = enrichNet(b1, e);
    const jams = jamsOf(streamOf(made, enrichScenario(b1, scenario, e)), made, ['u_sonne']);
    const before = made.arcs.filter(
      (a) => a.target === 't_druck' && analyzeRoles(made).kinds[a.source] === 'place',
    );
    const queue = jams.places.find((p) => before.some((a) => a.source === p.place));
    expect(queue?.shut).toBeGreaterThan(0);
    // Every span that is shut lies outside the hours of the sun, 6 to 20.
    for (const span of queue?.spans.filter((s) => s.cause === 'shut') ?? []) {
      expect(span.from % 24 >= 20 || span.from % 24 < 6).toBe(true);
    }
    // No resource or environment place is listed, and the end place is not.
    expect(jams.places.map((p) => p.place).some((p) => p.startsWith('r_') || p.startsWith('u_'))).toBe(false);
  });

  it('complaints with working hours: the stock is the bottleneck, and a second storekeeper relieves it', () => {
    const net = loadExample('reklamation.pnml');
    const base = { ...defaultScenario(net), policy: { name: 'priority' } };
    const jamsWith = (stores: number) => {
      let interview = emptyInterview(net);
      const say = (key: string, answer: Parameters<typeof withAnswer>[2]) => {
        interview = withAnswer(interview, key, answer);
      };
      for (const [t, who, n, hours] of [
        ['t_erfassen', 'Sachbearbeitung', 2, 1],
        ['t_ware', 'Lager', stores, 4],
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
      const e = enrichmentFromInterview(interview, net, base as never);
      const made = enrichNet(net, e);
      const jams = jamsOf(streamOf(made, enrichScenario(net, base as never, e)), made, ['u_arbeitszeit']);
      const kinds = analyzeRoles(made).kinds;
      const queue = made.arcs.find(
        (a) => a.target === 't_ware' && kinds[a.source] !== 'capacity' && a.source !== 'u_arbeitszeit',
      )?.source;
      return { jams, queue, at: jams.places.find((p) => p.place === queue) };
    };
    const one = jamsWith(1);
    const two = jamsWith(2);
    expect(one.jams.worst).toBe(one.queue);
    expect(one.at?.shut).toBeGreaterThan(0);
    expect(two.at?.busy).toBeLessThan((one.at?.busy ?? 0) / 2);
    // The parts add up to the whole at every place.
    for (const p of one.jams.places) expect(p.busy + p.shut + p.other).toBeCloseTo(p.wait, 9);
  });
});
