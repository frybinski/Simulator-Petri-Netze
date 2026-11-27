import { checks } from '@petri/checks';
import type { Finding, Net } from '@petri/model';
import { describe, expect, it } from 'vitest';
import { loadExample } from './examples.ts';

const run = (check: string, net: Net, options = {}) => checks.get(check).run(net, options as never);
const rules = (findings: Finding[]) => findings.map((f) => `${f.severity} ${f.rule}`);
const place = (id: string, initialTokens = 0) => ({ id, initialTokens });
const arc = (source: string, target: string, weight = 1) => ({ source, target, weight });

describe('soundness (FA-52, FA-53)', () => {
  it.each(['druckfertigung.wfn', 'folge.wfn', 'verzweigung.wfn', 'nebenlaeufigkeit.wfn', 'ressourcen.pnml'])(
    '%s is sound',
    (file) => {
      expect(rules(run('soundness', loadExample(file)))).toEqual(['note soundness/sound']);
    },
  );

  it('B5 is not sound: a deadlock, with the marking and the way to it', () => {
    const findings = run('soundness', loadExample('verklemmung.wfn'));
    expect(rules(findings)).toEqual([
      'error soundness/option-to-complete',
      'error soundness/dead-transition',
    ]);
    expect(findings[0]).toMatchObject({
      elements: ['p_2'],
      message: {
        de: 'Verklemmung: In der Markierung {p_2: 1} ist keine Transition aktiviert, und sie ist keine Endmarkierung. Weg dorthin: t_a.',
      },
    });
    expect(findings[1].elements).toEqual(['t_j']);
  });

  it('B6 is not sound: two tokens in the end place', () => {
    const findings = run('soundness', loadExample('doppelte-endmarke.wfn'));
    expect(rules(findings)).toEqual([
      'error soundness/option-to-complete',
      'error soundness/proper-completion',
    ]);
    expect(findings[1].message.de).toBe(
      'In der Markierung {p_4: 2} liegen 2 Marken in der Endstelle. Weg dorthin: t_s, t_a, t_b.',
    );
  });

  it('B8 is not decided: the number of markings exceeds the limit', () => {
    const findings = run('soundness', loadExample('zwanzig-zweige.wfn'));
    expect(rules(findings)).toEqual(['warning soundness/undecided']);
    expect(findings[0].message.de).toBe(
      'Soundness ist nicht entschieden: Es gibt mehr als 100000 erreichbare Markierungen.',
    );
  });

  it('takes the limits as options', () => {
    const states = run('soundness', loadExample('nebenlaeufigkeit.wfn'), { maxStates: 3 });
    expect(states[0].message.en).toBe('Soundness is not decided: there are more than 3 reachable markings.');
    const tokens = run('soundness', loadExample('ressourcen.pnml'), { maxTokens: 1 });
    expect(tokens[0].message.en).toContain("more than 1 tokens in the place 'r_pal'");
  });

  it('finds a marking that cannot complete although no marking is dead', () => {
    // After t_2 the case circles between q and q2 for ever; t_6 would need z, which only t_1 produces.
    const net: Net = {
      id: 'livelock',
      places: ['s', 'p', 'z', 'q', 'q2', 'e'].map((id) => place(id)),
      transitions: ['t_1', 't_2', 't_3', 't_4', 't_5', 't_6'].map((id) => ({ id, label: id })),
      arcs: [
        arc('s', 't_1'),
        arc('t_1', 'p'),
        arc('t_1', 'z'),
        arc('p', 't_3'),
        arc('z', 't_3'),
        arc('t_3', 'e'),
        arc('s', 't_2'),
        arc('t_2', 'q'),
        arc('q', 't_4'),
        arc('t_4', 'q2'),
        arc('q2', 't_5'),
        arc('t_5', 'q'),
        arc('q', 't_6'),
        arc('z', 't_6'),
        arc('t_6', 'e'),
      ],
    };
    const findings = run('soundness', net);
    expect(rules(findings)).toEqual([
      'error soundness/option-to-complete',
      'error soundness/dead-transition',
    ]);
    expect(findings[0].message.en).toBe(
      'No end marking is reachable from the marking {q: 1}. Path to it: t_2.',
    );
  });

  it('says nothing about a net that is no workflow net', () => {
    const net = loadExample('folge.wfn');
    expect(run('soundness', { ...net, places: [...net.places, place('p_x')] })).toEqual([]);
    expect(run('boundedness', net)).toEqual([]);
  });
});

describe('boundedness and dead transitions of other nets (FA-54)', () => {
  /** One token circles between a and b; t_3 would need two. */
  const cycle: Net = {
    id: 'cycle',
    places: [place('a', 1), place('b')],
    transitions: [{ id: 't_1' }, { id: 't_2' }, { id: 't_3' }],
    arcs: [
      arc('a', 't_1'),
      arc('t_1', 'b'),
      arc('b', 't_2'),
      arc('t_2', 'a'),
      arc('a', 't_3', 2),
      arc('t_3', 'b'),
    ],
  };
  /** A transition without preset fills p without end. */
  const generator: Net = {
    id: 'gen',
    places: [place('p')],
    transitions: [{ id: 't_g' }],
    arcs: [arc('t_g', 'p')],
  };

  it('bounded: yes, with the dead transitions', () => {
    const findings = run('boundedness', cycle);
    expect(rules(findings)).toEqual(['note boundedness/bounded', 'warning boundedness/dead-transition']);
    expect(findings[0].message.en).toBe(
      'The net is bounded (2 reachable markings, at most 1 tokens in a place).',
    );
    expect(findings[1].elements).toEqual(['t_3']);
  });

  it('bounded: no, with a marking that covers an earlier one', () => {
    const findings = run('boundedness', generator, { maxTokens: 3 });
    expect(rules(findings)).toEqual(['warning boundedness/unbounded']);
    expect(findings[0].message.de).toBe(
      'Das Netz ist nicht beschränkt: Die Markierung {p: 4} überdeckt die Markierung {p: 3}, die auf dem Weg zu ihr liegt. Weg dorthin: t_g, t_g, t_g, t_g.',
    );
  });

  it('bounded: not decided, if a limit is reached without such a marking', () => {
    const findings = run('boundedness', cycle, { maxStates: 1 });
    expect(rules(findings)).toEqual(['warning boundedness/undecided']);
  });
});
