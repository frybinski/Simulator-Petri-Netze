import type { Net } from '@petri/model';
import {
  analyzeStructure,
  type Fragment,
  fragmentLinks,
  fragmentsOf,
  IDIOMS,
  type StructureReport,
} from '@petri/structure';
import { describe, expect, it } from 'vitest';
import { EXAMPLES, loadExample } from './examples.ts';

function reportOf(net: Net): StructureReport {
  const { report, findings } = analyzeStructure(net);
  if (!report) throw new Error(findings.map((f) => f.message.en).join(' '));
  return report;
}
const example = (file: string) => reportOf(loadExample(file));
const idioms = (report: StructureReport) => Object.fromEntries(report.elements.map((e) => [e.id, e.idiom]));
/** The tree in short: elements by id, fragments as [pattern, ...content]. */
const tree = (f: Fragment): unknown[] => [
  f.pattern,
  ...f.content.map((c) => (typeof c === 'string' ? c : tree(c))),
];
const place = (id: string, initialTokens = 0) => ({ id, initialTokens });
const arc = (source: string, target: string, weight = 1) => ({ source, target, weight });
const net = (
  places: (string | Net['places'][number])[],
  transitions: (string | Net['transitions'][number])[],
  arcs: string[],
): Net => ({
  id: 'n',
  places: places.map((p) => (typeof p === 'string' ? place(p) : p)),
  transitions: transitions.map((t) => (typeof t === 'string' ? { id: t, label: t } : t)),
  arcs: arcs.map((a) => {
    const [source, target, weight] = a.split(' ');
    return arc(source, target, Number(weight ?? 1));
  }),
});

describe('expected structure reports (acceptance of AP5)', () => {
  it.each(EXAMPLES)('%s matches its expected report', async (file) => {
    const text = `${JSON.stringify(example(file), null, 2)}\n`;
    await expect(text).toMatchFileSnapshot(`golden/structure/${file.split('.')[0]}.json`);
  });

  it('B1: entry, exit, merge, waiting area, branch, stations, and the way over t_fehl is a return path', () => {
    const report = example('druckfertigung.wfn');
    expect(idioms(report)).toEqual({
      p_eingang: 'entry',
      p_gut: 'exit',
      p_wartet: 'merge',
      p_gedruckt: 'waiting-area',
      p_entnommen: 'branch',
      t_eingang: 'station',
      t_druck: 'station',
      t_entnahme: 'station',
      t_gut: 'station',
      t_fehl: 'station',
    });
    expect(tree(report.fragments)).toEqual([
      'sequence',
      'p_eingang',
      't_eingang',
      'p_wartet',
      ['conflict', ['sequence', 't_druck', 'p_gedruckt', 't_entnahme'], ['loop', 't_fehl']],
      'p_entnommen',
      't_gut',
      'p_gut',
    ]);
    const back = fragmentsOf(report.fragments).find((f) => f.pattern === 'loop');
    expect(back).toMatchObject({ idiom: 'return-path', entry: 'p_entnommen', exit: 'p_wartet' });
    expect(report.frequencies).toEqual({
      branch: 1,
      entry: 1,
      exit: 1,
      merge: 1,
      'return-path': 1,
      sequence: 2,
      station: 5,
      'waiting-area': 1,
    });
  });

  it('B2: one sequence', () => {
    expect(tree(example('folge.wfn').fragments)).toEqual(['sequence', 'p_a', 't_1', 'p_b', 't_2', 'p_c']);
  });

  it('B3: p_1 is a branch, p_2 a merge', () => {
    const report = example('verzweigung.wfn');
    expect(idioms(report)).toMatchObject({ p_1: 'branch', p_2: 'merge' });
    expect(tree(report.fragments)).toEqual([
      'sequence',
      'p_0',
      't_0',
      'p_1',
      ['conflict', ['sequence', 't_a'], ['sequence', 't_b']],
      'p_2',
      't_z',
      'p_3',
    ]);
  });

  it('B4: t_s is a split, t_j a join', () => {
    const report = example('nebenlaeufigkeit.wfn');
    expect(idioms(report)).toMatchObject({ t_s: 'split', t_j: 'join' });
    expect(tree(report.fragments)[3]).toEqual([
      'split',
      ['sequence', 'p_2', 't_x', 'p_4'],
      ['sequence', 'p_3', 't_y', 'p_5'],
    ]);
  });

  it('B5 and B6: a choice that is joined, a split that is merged, each a rest', () => {
    expect(tree(example('verklemmung.wfn').fragments)).toEqual([
      'sequence',
      'p_1',
      ['rest', ['sequence', 't_a', 'p_2'], ['sequence', 't_b', 'p_3']],
      't_j',
      'p_4',
    ]);
    const b6 = example('doppelte-endmarke.wfn');
    expect(tree(b6.fragments)[3]).toEqual(['rest', ['sequence', 'p_2', 't_a'], ['sequence', 'p_3', 't_b']]);
    expect(fragmentsOf(b6.fragments)[1]).toMatchObject({
      idiom: 'area',
      entry: 't_s',
      exit: 'p_4',
      arcs: [],
    });
  });

  it('B7: the pallets circulate from t_1 to t_3, the machine is occupied at t_2, the case flow is a sequence', () => {
    const report = example('ressourcen.pnml');
    const element = (id: string) => report.elements.find((e) => e.id === id);
    expect(element('r_pal')).toMatchObject({
      kind: 'carrier',
      idiom: 'circulation',
      takenAt: ['t_1'],
      returnedAt: ['t_3'],
    });
    expect(element('r_m')).toMatchObject({ kind: 'capacity', idiom: 'occupancy', transitions: ['t_2'] });
    expect(tree(report.fragments)).toEqual(['sequence', 'p_i', 't_1', 'p_1', 't_2', 'p_2', 't_3', 'p_o']);
  });

  it.each(EXAMPLES)('%s: every element of the case flow lies in exactly one fragment', (file) => {
    const report = example(file);
    const inFragments = fragmentsOf(report.fragments).flatMap((f) =>
      f.content.filter((c) => typeof c === 'string'),
    );
    const caseFlow = report.elements
      .filter((e) => e.idiom !== 'occupancy' && e.idiom !== 'circulation')
      .map((e) => e.id);
    expect([...inFragments].sort()).toEqual(caseFlow.sort());
    expect(report).toMatchObject({ format: 'structure-report', version: 1, net: { id: file.split('.')[0] } });
  });
});

describe('entry rule and kinds of nodes (FA-70, FA-71)', () => {
  it('rejects a net with two end places for the domain view and says why', () => {
    const { report, findings } = analyzeStructure(
      net(['a', 'b', 'c'], ['t', 'u'], ['a t', 't b', 'a u', 'u c']),
    );
    expect(report).toBeUndefined();
    expect(findings).toMatchObject([
      {
        rule: 'workflow/end',
        severity: 'error',
        elements: ['b', 'c'],
        message: { de: 'Ein Workflow-Netz hat genau eine Endstelle, dieses Netz hat 2.' },
      },
    ]);
  });

  it('removes a transition without preset; the place behind it becomes the start place', () => {
    const report = reportOf(net(['a', 'b'], ['gen', 't'], ['gen a', 'a t', 't b']));
    expect(report.notes).toMatchObject([
      { rule: 'structure/generator-removed', severity: 'note', elements: ['gen'] },
    ]);
    expect(idioms(report)).toEqual({ a: 'entry', b: 'exit', t: 'station' });
  });

  it('notes an explicit kind that differs from the structure, and a marked place of the case flow', () => {
    const places = [
      place('a'),
      { id: 'b', kind: 'place' as const, initialTokens: 1 },
      place('c'),
      place('d', 2),
      place('e'),
    ];
    // b has the shape of a carrier but is given as a place; d has tokens but neither shape.
    const report = reportOf(
      net(places, ['t', 'u', 'v'], ['a t', 't c', 'c u', 'u e', 'b t', 'u b', 'c v', 'v d', 'd u', 'd v']),
    );
    expect(report.notes.map((n) => [n.rule, n.elements])).toEqual([
      ['structure/kind-differs', ['b']],
      ['structure/marked-place', ['b']],
      ['structure/marked-place', ['d']],
    ]);
  });
});

describe('idioms by table 1 (FA-73)', () => {
  it('gives the first matching row: branch before merge, join before split, pass-through only for one in and one out', () => {
    const silent = (id: string) => ({ id });
    const report = reportOf(
      net(
        ['i', 'x', 'y', 'z', 'o'],
        ['a', 'b', silent('s'), silent('j'), 'k'],
        // x has two ways in and two ways out; j is silent and has two inputs; s is silent with one in, one out.
        ['i a', 'a x', 'x b', 'b x', 'x s', 's y', 'y j', 'i k', 'k z', 'z j', 'j o'],
      ),
    );
    expect(idioms(report)).toMatchObject({ x: 'branch', s: 'pass-through', j: 'join', i: 'entry' });
    expect(report.elements.find((e) => e.id === 's')?.kind).toBe('silent');
  });

  it('calls an arc with a weight above 1 a group, and an arc directly inside a rest a path', () => {
    // i -> a -> x, and from x one arc straight to j and a way over b and y: a choice that is joined.
    const report = reportOf(
      net(['i', 'x', 'y', 'o'], ['a', 'b', 'j'], ['i a', 'a x 2', 'x j', 'x b', 'b y', 'y j', 'j o']),
    );
    expect(report.arcs).toEqual([
      { source: 'a', target: 'x', weight: 2, idiom: 'group' },
      { source: 'x', target: 'j', weight: 1, idiom: 'path' },
    ]);
    expect(report.frequencies).toMatchObject({ group: 1, path: 1, area: 1 });
  });

  it('knows 17 idioms, 15 of them with a picture', () => {
    expect(IDIOMS).toHaveLength(17);
    expect(IDIOMS.filter((i) => !i.picture).map((i) => i.id)).toEqual(['pass-through', 'group']);
  });
});

describe('decomposition (FA-72)', () => {
  it('nests a choice inside a concurrent branch', () => {
    const report = reportOf(
      net(
        ['i', 'p', 'q', 'r', 'u', 'o'],
        ['s', 'a', 'b', 'c', 'j'],
        ['i s', 's p', 'p a', 'a q', 'p b', 'b q', 'q j', 's r', 'r c', 'c u', 'u j', 'j o'],
      ),
    );
    expect(tree(report.fragments)).toEqual([
      'sequence',
      'i',
      's',
      [
        'split',
        ['sequence', 'p', ['conflict', ['sequence', 'a'], ['sequence', 'b']], 'q'],
        ['sequence', 'r', 'c', 'u'],
      ],
      'j',
      'o',
    ]);
  });

  it('attaches a loop that starts and ends at the same place to that place', () => {
    const report = reportOf(
      net(['i', 'p', 'o'], ['a', 'again', 'b'], ['i a', 'a p', 'p again', 'again p', 'p b', 'b o']),
    );
    expect(tree(report.fragments)).toEqual([
      'sequence',
      'i',
      'a',
      'p',
      ['conflict', ['loop', 'again']],
      'b',
      'o',
    ]);
    expect(idioms(report).p).toBe('branch');
  });

  it('makes one rest of what cannot be reduced and keeps the way in and out in the sequence around it', () => {
    // A bridge: tA feeds tB over p5, so the two branches between t0 and tJ are not independent.
    const report = reportOf(
      net(
        ['s', 'p1', 'p2', 'p3', 'p4', 'p5', 'e'],
        ['t0', 'tA', 'tB', 'tJ'],
        [
          's t0',
          't0 p1',
          't0 p2',
          'p1 tA',
          'p2 tB',
          'tA p3',
          'tA p5',
          'p5 tB',
          'tB p4',
          'p3 tJ',
          'p4 tJ',
          'tJ e',
        ],
      ),
    );
    expect(tree(report.fragments)).toEqual([
      'sequence',
      's',
      't0',
      [
        'rest',
        'tA',
        'tB',
        ['sequence', 'p1'],
        ['sequence', 'p2'],
        ['sequence', 'p3'],
        ['sequence', 'p4'],
        ['sequence', 'p5'],
      ],
      'tJ',
      'e',
    ]);
    expect(fragmentsOf(report.fragments)[1]).toMatchObject({ idiom: 'area', entry: 't0', exit: 'tJ' });
  });

  it('gives the same report whatever the order of the net', () => {
    const b1 = loadExample('druckfertigung.wfn');
    const shuffled = {
      ...b1,
      places: [...b1.places].reverse(),
      transitions: [...b1.transitions].reverse(),
      arcs: [...b1.arcs].reverse(),
    };
    expect(analyzeStructure(shuffled)).toEqual(analyzeStructure(b1));
  });
});

describe('fidelity of the structure', () => {
  it.each(EXAMPLES)('%s: the fragments stand for exactly the arcs of the case flow', (file) => {
    const net = loadExample(file);
    const report = example(file);
    const resources = new Set(
      report.elements.filter((e) => e.idiom === 'occupancy' || e.idiom === 'circulation').map((e) => e.id),
    );
    const arcs = net.arcs
      .filter((a) => !resources.has(a.source) && !resources.has(a.target))
      .map((a) => `${a.source} ${a.target}`);
    expect(
      fragmentLinks(report.fragments)
        .map((link) => link.join(' '))
        .sort(),
    ).toEqual(arcs.sort());
  });
});
