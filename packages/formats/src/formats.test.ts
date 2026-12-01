import { describe, expect, it } from 'vitest';
import { FormatError, formats } from './index.ts';

const wfn = formats.get('wfn');
const pnml = formats.get('pnml');
const json = formats.get('json');

/** The error of a rejected file. */
function rejection(read: () => unknown): FormatError {
  try {
    read();
  } catch (error) {
    if (error instanceof FormatError) return error;
    throw error;
  }
  throw new Error('the file was not rejected');
}

describe('wfn dialect (FA-02)', () => {
  const text = `
    # a comment
    start p_a "Start #1"   # the hash inside the text belongs to the text
    end p_c ""
    place p_b "Middle"
    t_2 "" : p_b -> p_c
    t_1 "Work" : p_a -> p_b
  `;

  it('reads places, transitions and arcs in any order of the lines', () => {
    const net = wfn.read(text, 'sample');
    expect(net.id).toBe('sample');
    expect(net.places).toEqual([
      { id: 'p_a', label: 'Start #1', kind: 'start', initialTokens: 0 },
      { id: 'p_b', label: 'Middle', kind: 'place', initialTokens: 0 },
      { id: 'p_c', label: undefined, kind: 'end', initialTokens: 0 },
    ]);
    // An empty text is no label: t_2 is a silent transition.
    expect(net.transitions).toEqual([
      { id: 't_1', label: 'Work' },
      { id: 't_2', label: undefined },
    ]);
    expect(net.arcs).toHaveLength(4);
    expect(wfn.read(wfn.write(net), 'sample')).toEqual(net);
  });

  it.each([
    ['start p_a "A"\nplace p_b\n', 2, 'cannot read'],
    ['start p_a "A"\nt_1 "T" : p_a => p_a\n', 2, 'cannot read'],
    ['start p_a "A"\nplace p_a "again"\n', 2, 'more than once'],
    ['start p_a "A"\nstart p_b "B"\n', 2, "more than one line with 'start'"],
    ['start p_a "A"\n\nt_1 "T" : p_a -> p_x\n', 3, "'p_x' is not declared"],
    ['start p_a "A"\nt_1 "T" : p_a, p_a -> p_a\n', 2, 'no arc weights'],
    ['start p_a "A"\nt_1 "T" : -> p_a\n', 2, 'not a place id'],
    ['start p_A "A"\n', 1, 'not a valid id'],
    ['start p_a "A"\nx_1 "T" : p_a -> p_a\n', 2, 'not a valid id'],
  ])('rejects %j at line %i', (source, line, message) => {
    const error = rejection(() => wfn.read(source, 'x'));
    expect(error.line).toBe(line);
    expect(error.message).toContain(message);
    expect(error.message).toContain(`line ${line}:`);
  });

  it('requires a start line', () => {
    expect(rejection(() => wfn.read('place p_a "A"\n', 'x')).message).toContain(
      "exactly one line with 'start'",
    );
  });
});

describe('PNML (FA-03)', () => {
  /** The form pm4py writes: one page, a silent transition marked for ProM, final markings, layout. */
  const pm4py = `<?xml version='1.0' encoding='UTF-8'?>
<pnml>
  <net id="net1" type="http://www.pnml.org/version-2009/grammar/pnmlcoremodel">
    <name><text>net1</text></name>
    <page id="n0">
      <place id="source"><name><text>source</text></name><initialMarking><text>1</text></initialMarking>
        <graphics><position x="1" y="2"/><dimension x="3" y="4"/></graphics></place>
      <place id="sink"><name><text>sink</text></name></place>
      <place id="p_1"><name><text>p_1</text></name></place>
      <transition id="skip_1"><name><text>skip_1</text></name>
        <toolspecific tool="ProM" version="6.4" activity="$invisible$" localNodeID="8a6f"/></transition>
      <transition id="t1"><name><text>Check &amp; file</text></name></transition>
      <arc id="1" source="source" target="t1"/>
      <arc id="2" source="t1" target="p_1"><inscription><text>2</text></inscription></arc>
      <arc id="3" source="p_1" target="skip_1"><inscription><text>2</text></inscription></arc>
      <arc id="4" source="skip_1" target="sink"/>
    </page>
    <finalmarkings><marking><place idref="sink"><text>1</text></place></marking></finalmarkings>
  </net>
</pnml>`;

  it('reads names, initial marking, weights and silent transitions by the convention of ProM and pm4py', () => {
    const net = pnml.read(pm4py, 'fallback');
    expect(net.id).toBe('net1');
    expect(net.places).toEqual([
      { id: 'p_1', label: 'p_1', initialTokens: 0 },
      { id: 'sink', label: 'sink', initialTokens: 0 },
      { id: 'source', label: 'source', initialTokens: 1 },
    ]);
    expect(net.transitions).toEqual([
      { id: 'skip_1', label: undefined },
      { id: 't1', label: 'Check & file' },
    ]);
    expect(net.arcs.map((a) => a.weight)).toEqual([2, 1, 1, 2]);
  });

  it('writes a silent transition and the kind of a place so that it reads them back', () => {
    const net = pnml.read(pm4py, 'x');
    net.places[0].kind = 'capacity';
    const text = pnml.write(net);
    expect(text).toContain(
      '<transition id="skip_1"><name><text>skip_1</text></name><toolspecific tool="ProM" version="6.4" activity="$invisible$" localNodeID="skip_1"/></transition>',
    );
    expect(text).toContain(
      '<toolspecific tool="petri-simulator" version="1"><kind>capacity</kind></toolspecific>',
    );
    expect(pnml.read(text, 'x')).toEqual(net);
  });

  const inNet = (content: string) => `<pnml>\n<net id="n">\n${content}\n</net>\n</pnml>`;

  it.each([
    [
      inNet(
        '<place id="p"/>\n<arc id="a" source="p" target="t"><arctype><text>inhibitor</text></arctype></arc>',
      ),
      4,
      'arctype',
    ],
    [inNet('<page id="g">\n<referencePlace id="r" ref="p"/>\n</page>'), 4, 'referencePlace'],
    [inNet('<place id="p"><type>dot</type></place>'), 3, 'type'],
    [inNet('<variables/>'), 3, 'variables'],
  ])('rejects an unsupported element and names it with its line (FA-05)', (source, line, element) => {
    const error = rejection(() => pnml.read(source, 'x'));
    expect(error).toMatchObject({ line, element });
    expect(error.message).toBe(`line ${line}: unsupported element <${element}>`);
  });

  it.each([
    [inNet('<transition id="t" guard="x &gt; 1"/>'), 3, 'guards are not supported'],
    [
      inNet('<transition id="t"><toolspecific tool="StochasticPetriNet" version="0.2"/></transition>'),
      3,
      'stochastic',
    ],
    [inNet('<place id="p"><initialMarking><text>many</text></initialMarking></place>'), 3, 'whole number'],
    [
      inNet('<arc id="a" source="p" target="t"><inscription><text>0</text></inscription></arc>'),
      3,
      'at least 1',
    ],
    [inNet('<place/>'), 3, "needs the attribute 'id'"],
    [
      inNet(
        '<place id="p"><toolspecific tool="petri-simulator" version="1"><kind>buffer</kind></toolspecific></place>',
      ),
      3,
      'unknown kind',
    ],
    ['<pnml>\n<net id="a"/>\n<net id="b"/>\n</pnml>', 3, 'exactly one <net>'],
    ['<pnml>\n<net id="a">\n<place id="p">\n</net>\n</pnml>', 3, 'not well-formed XML'],
    ['<workflow/>', 1, 'expected <pnml>'],
  ])('rejects %j at line %i', (source, line, message) => {
    const error = rejection(() => pnml.read(source, 'x'));
    expect(error.line).toBe(line);
    expect(error.message).toContain(message);
  });

  it('skips layout and the data of other tools', () => {
    const net = pnml.read(
      inNet(
        '<toolspecific tool="WoPeD" version="1.0"><anything/></toolspecific>\n<place id="p"><graphics><position x="0" y="0"/></graphics></place>',
      ),
      'x',
    );
    expect(net.places).toEqual([{ id: 'p', initialTokens: 0 }]);
  });

  it('refuses to write what XML cannot carry', () => {
    const net = {
      id: 'n',
      places: [{ id: 'p', label: 'a\u0001b', initialTokens: 0 }],
      transitions: [],
      arcs: [],
    };
    expect(() => pnml.write(net)).toThrow('control character');
    const timed = { id: 'n', places: [], transitions: [{ id: 't', delay: 2 }], arcs: [] };
    expect(() => pnml.write(timed)).toThrow("transition 't' has a delay");
  });
});

describe('JSON net (FA-04)', () => {
  const file = {
    format: 'net',
    version: 1,
    id: 'n',
    places: [{ id: 'p', initialTokens: 0 }],
    transitions: [],
    arcs: [],
  };

  it('reads a valid file and names what it rejects', () => {
    expect(json.read(JSON.stringify(file), 'x')).toEqual({
      id: 'n',
      places: file.places,
      transitions: [],
      arcs: [],
    });
    const place = { id: 'p', initialTokens: 0, inhibitor: true };
    expect(rejection(() => json.read(JSON.stringify({ ...file, places: [place] }), 'x')).message).toBe(
      "net: unsupported field 'inhibitor' at /places/0",
    );
    expect(rejection(() => json.read(JSON.stringify({ ...file, version: 2 }), 'x')).message).toContain(
      '/version',
    );
    expect(rejection(() => json.read('{', 'x')).message).toMatch(/JSON/);
  });

  it('carries the delay of a transition', () => {
    const net = { id: 'n', places: [], transitions: [{ id: 't', delay: 2 }, { id: 'u' }], arcs: [] };
    expect(json.read(json.write(net), 'x')).toEqual(net);
    const half = { ...file, transitions: [{ id: 't', delay: 0.5 }] };
    expect(rejection(() => json.read(JSON.stringify(half), 'x')).message).toContain('/transitions/0/delay');
  });
});

describe('what the wfn dialect cannot carry (FA-64)', () => {
  const net = wfn.read('start p_a "A"\nend p_b "B"\nt_1 "T" : p_a -> p_b\n', 'n');
  const n7 = (id: string) => (id === 't_1' ? 'n7' : id);
  const renamed = {
    ...net,
    transitions: [{ id: 'n7' }],
    arcs: net.arcs.map((a) => ({ ...a, source: n7(a.source), target: n7(a.target) })),
  };

  it.each([
    ['an arc weight', { ...net, arcs: net.arcs.map((a) => ({ ...a, weight: 2 })) }, 'has weight 2'],
    [
      'initial tokens',
      { ...net, places: net.places.map((p) => ({ ...p, initialTokens: 1 })) },
      'has initial tokens',
    ],
    ['a foreign id', renamed, "transition id 'n7'"],
    ['a quote in a label', { ...net, transitions: [{ id: 't_1', label: 'say "hi"' }] }, 'contains a quote'],
    ['a transition without input', { ...net, arcs: net.arcs.slice(1) }, 'no input place or no output place'],
    [
      'a delay',
      { ...net, transitions: [{ id: 't_1', label: 'T', delay: 2 }] },
      "transition 't_1' has a delay",
    ],
  ])('refuses %s', (_what, changed, message) => {
    const error = rejection(() => wfn.write(changed));
    expect(error.message).toContain('the wfn dialect cannot carry this net: ');
    expect(error.message).toContain(message);
  });
});
