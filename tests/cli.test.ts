import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { main, prepare } from '@petri/cli';
import { formats } from '@petri/formats';
import { netHash } from '@petri/model';
import { describe, expect, it } from 'vitest';
import { EXAMPLES, examplePath, loadExample } from './examples.ts';

// Jsonnet for the kernel of JSON nets and the check of their inscriptions, as the command line loads it.
await prepare();

const dir = mkdtempSync(join(tmpdir(), 'petri-'));
const temp = (name: string) => join(dir, name);
const sha = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex');

/** Runs the command line and collects its output. */
function petri(...args: string[]) {
  let out = '';
  let err = '';
  const code = main(
    args,
    (text) => {
      out += text;
    },
    (text) => {
      err += text;
    },
  );
  return { code, out, err };
}

describe('validate (FA-60)', () => {
  it.each(EXAMPLES)('ends with 0 for the sound examples and with 1 for the others: %s', (file) => {
    const sound = !['verklemmung.wfn', 'doppelte-endmarke.wfn'].includes(file);
    const { code, out, err } = petri('validate', examplePath(file));
    expect({ code, err }).toEqual({ code: sound ? 0 : 1, err: '' });
    expect(out.includes('note    soundness/sound')).toBe(sound);
  });

  it('reports findings as text and as JSON and fails on an error', () => {
    // p_x has no way in, p_y no way out, p_z no arc at all: two start places and two end places.
    const net = `${readFileSync(examplePath('folge.wfn'), 'utf8')}
      place p_x "X"\nplace p_y "Y"\nplace p_z "Z"\nt_3 "Three" : p_x -> p_y\n`;
    writeFileSync(temp('two.wfn'), net);
    const text = petri('validate', temp('two.wfn'));
    expect(text.code).toBe(1);
    expect(text.out).toBe(
      [
        'note    boundedness/bounded  []  The net is bounded (3 reachable markings, at most 1 tokens in a place).',
        'warning boundedness/dead-transition  [t_3]  These transitions fire in no reachable marking: t_3.',
        "warning wellformed/isolated  [p_z]  The node 'p_z' has no arc.",
        'error   workflow/path  [p_x, p_y, p_z, t_3]  Not every node lies on a path from the start place to the end place: p_x, p_y, p_z, t_3.',
        '1 errors, 2 warnings, 1 notes',
        '',
      ].join('\n'),
    );
    const json = petri('validate', temp('two.wfn'), '--json');
    expect(json.code).toBe(1);
    expect(JSON.parse(json.out)).toMatchObject({
      format: 'findings',
      version: 1,
      net: { id: 'two' },
      findings: [
        { rule: 'boundedness/bounded', severity: 'note' },
        { rule: 'boundedness/dead-transition', severity: 'warning', elements: ['t_3'] },
        {
          rule: 'wellformed/isolated',
          severity: 'warning',
          elements: ['p_z'],
          message: { de: "Der Knoten 'p_z' hat keine Kante." },
        },
        { rule: 'workflow/path', severity: 'error', elements: ['p_x', 'p_y', 'p_z', 't_3'] },
      ],
    });
  });

  it('finds two start places in a net without explicit kinds', () => {
    const net = formats.get('wfn').read(readFileSync(examplePath('folge.wfn'), 'utf8'), 'starts');
    const places = [...net.places, { id: 'p_x', initialTokens: 0 }].map(({ kind: _kind, ...place }) => place);
    const arcs = [...net.arcs, { source: 'p_x', target: 't_2', weight: 1 }];
    writeFileSync(temp('starts.json'), formats.get('json').write({ ...net, places, arcs }));
    const result = petri('validate', temp('starts.json'));
    expect(result.code).toBe(1);
    expect(result.out).toContain(
      'error   workflow/start  [p_a, p_x]  A workflow net has exactly one start place, this net has 2.',
    );
  });
});

describe('run (FA-61)', () => {
  it.each([...EXAMPLES, 'druckfertigung.scenario.json'])('writes the expected stream for %s', (file) => {
    expect(petri('run', examplePath(file), '-o', temp('a.jsonl'))).toEqual({ code: 0, out: '', err: '' });
    expect(readFileSync(temp('a.jsonl'), 'utf8')).toMatch(
      /^\{"record":"header".*\n(.*\n)*\{"record":"end".*\n$/,
    );
  });

  it('writes identical files for identical input, compared by checksum', () => {
    const scenario = examplePath('druckfertigung.scenario.json');
    petri('run', scenario, '-o', temp('first.jsonl'));
    petri('run', scenario, '-o', temp('second.jsonl'));
    expect(sha(temp('first.jsonl'))).toBe(sha(temp('second.jsonl')));
    // The same bytes as the expected stream that the browser test compares against.
    expect(sha(temp('first.jsonl'))).toBe(
      sha(join(import.meta.dirname, 'golden/streams/druckfertigung.scenario.jsonl')),
    );
    expect(petri('run', scenario).out).toBe(readFileSync(temp('first.jsonl'), 'utf8'));
  });

  it('rejects a scenario with two variants of one name', () => {
    const scenario = JSON.parse(readFileSync(examplePath('druckfertigung.scenario.json'), 'utf8'));
    writeFileSync(
      temp('variants.json'),
      JSON.stringify({
        ...scenario,
        variants: [
          { name: 'clock', changes: [] },
          { name: 'clock', changes: [] },
        ],
      }),
    );
    expect(petri('run', temp('variants.json'))).toEqual({
      code: 1,
      out: '',
      err: "error: scenario: two variants are called 'clock'\n",
    });
  });

  it('rejects a file with an unsupported element and names element and line (FA-05)', () => {
    const pnml = readFileSync(examplePath('ressourcen.pnml'), 'utf8');
    writeFileSync(
      temp('inhibitor.pnml'),
      pnml.replace(
        '<arc id="a5" source="r_m" target="t_2"/>',
        '<arc id="a5" source="r_m" target="t_2">\n<arctype><text>inhibitor</text></arctype></arc>',
      ),
    );
    const result = petri('run', temp('inhibitor.pnml'));
    expect(result.code).toBe(1);
    expect(result.err).toBe(`error: ${temp('inhibitor.pnml')}: line 20: unsupported element <arctype>\n`);
  });

  it('names what is wrong with the call or the file', () => {
    expect(petri('run').code).toBe(2);
    expect(petri('run').err).toContain('Usage:');
    expect(petri('--help')).toMatchObject({ code: 0, err: '' });
    expect(petri('run', temp('missing.wfn')).err).toContain('cannot read the file (ENOENT)');
    expect(petri('run', examplePath('README.md')).err).toContain(
      "no net format for the extension '.md' (known: .json, .pnml, .wfn)",
    );
  });
});

describe('analyze (FA-63)', () => {
  it('writes the structure report as JSON', () => {
    const { code, out } = petri('analyze', examplePath('ressourcen.pnml'));
    expect(code).toBe(0);
    expect(out).toBe(readFileSync(join(import.meta.dirname, 'golden/structure/ressourcen.json'), 'utf8'));
  });

  it('says why a net has no domain view', () => {
    writeFileSync(
      temp('ends.wfn'),
      'start p_a "A"\nend p_b "B"\nend p_c "C"\nt_1 "T" : p_a -> p_b\nt_2 "U" : p_a -> p_c\n',
    );
    expect(petri('analyze', temp('ends.wfn'))).toEqual({
      code: 1,
      out: '',
      err: 'error: no domain view for this net: A workflow net has exactly one end place, this net has 2.\n',
    });
  });
});

describe('convert (FA-64)', () => {
  it.each(EXAMPLES)('takes %s to JSON and back to the same net', (file) => {
    const extension = file.slice(file.lastIndexOf('.'));
    const net = loadExample(file);
    expect(petri('convert', examplePath(file), temp('net.json')).code).toBe(0);
    expect(petri('convert', temp('net.json'), temp(`back${extension}`)).code).toBe(0);
    const back = formats.get(extension.slice(1)).read(readFileSync(temp(`back${extension}`), 'utf8'), net.id);
    expect(back).toEqual(net);
    expect(netHash(back)).toBe(netHash(net));
  });

  it('takes a net of the dialect to PNML and back', () => {
    petri('convert', examplePath('druckfertigung.wfn'), temp('b1.pnml'));
    petri('convert', temp('b1.pnml'), temp('b1.wfn'));
    expect(formats.get('wfn').read(readFileSync(temp('b1.wfn'), 'utf8'), 'druckfertigung')).toEqual(
      loadExample('druckfertigung.wfn'),
    );
  });

  it('writes a simple net as a JSON net on request, and keeps a JSON net a JSON net (FB-15)', () => {
    expect(petri('convert', examplePath('folge.wfn'), temp('folge.json'), '--to', 'json-net').code).toBe(0);
    expect(JSON.parse(readFileSync(temp('folge.json'), 'utf8'))).toMatchObject({
      format: 'json-net',
      places: [{ id: 'p_a', schema: { type: 'array' }, marking: [] }, { id: 'p_b' }, { id: 'p_c' }],
      arcs: [{ source: 'p_a', target: 't_1', filter: '$.*' }, {}, {}, {}],
    });
    // A file with the extension '.json' is read as the format it names; written back it stays one.
    expect(petri('convert', examplePath('lieferung.json'), temp('copy.json')).code).toBe(0);
    expect(JSON.parse(readFileSync(temp('copy.json'), 'utf8'))).toEqual(
      JSON.parse(readFileSync(examplePath('lieferung.json'), 'utf8')),
    );
    expect(petri('convert', examplePath('lieferung.json'), temp('lieferung.pnml')).err).toBe(
      'error: PNML cannot carry this net: it is a JSON net\n',
    );
    expect(petri('validate', examplePath('lieferung.json')).code).toBe(0);
  });

  it('runs a JSON net to the expected stream and checks its inscriptions (order B, FB-62)', () => {
    const { code, out } = petri('run', examplePath('druckerei-daten.scenario.json'));
    expect(code).toBe(0);
    expect(out).toBe(
      readFileSync(join(import.meta.dirname, 'golden/streams/druckerei-daten.scenario.jsonl'), 'utf8'),
    );
    const counted = JSON.parse(
      petri('batch', examplePath('druckerei-daten.scenario.json'), '--runs', '3').out,
    );
    // Every run completes, and the misprints are those the orders name, whatever the seed: four per run.
    expect(counted).toMatchObject({ runs: 3, endReasons: { completed: 1, dead: 0, maxSteps: 0 } });
    expect(counted.firings).toMatchObject({ t_fehl: 12, t_gut: 18, t_eingang: 18 });
    // Without a scenario a JSON net runs from its own marking.
    expect(JSON.parse(petri('run', examplePath('lieferung.json')).out.split('\n')[2])).toMatchObject({
      seq: 2,
    });
    const net = JSON.parse(readFileSync(examplePath('lieferung.json'), 'utf8'));
    net.transitions[0].guard = 'orderItemIn.qty >=';
    writeFileSync(temp('broken.json'), JSON.stringify(net));
    const validated = petri('validate', temp('broken.json'));
    expect(validated.code).toBe(1);
    expect(validated.out).toContain("The inscription of 't' cannot be translated");
    expect(petri('run', temp('broken.json')).err).toContain("net 'lieferung' cannot be run");
  });

  it('refuses a target format that cannot carry the net', () => {
    expect(petri('convert', examplePath('ressourcen.pnml'), temp('b7.wfn'))).toEqual({
      code: 1,
      out: '',
      err: "error: the wfn dialect cannot carry this net: place id 'r_m' does not have the form p_[a-z0-9_]+\n",
    });
  });
});

describe('batch (FA-62)', () => {
  it('counts firings, ends and steps over runs with consecutive seeds', () => {
    const { code, out } = petri('batch', examplePath('druckfertigung.wfn'), '--runs', '200');
    expect(code).toBe(0);
    const result = JSON.parse(out);
    expect(result).toMatchObject({ format: 'batch-result', version: 1, runs: 200, firstSeed: 1 });
    expect(result.endReasons).toEqual({ completed: 1, dead: 0, maxSteps: 0 });
    // Every run prints once more than it fails and ends with exactly one good part.
    expect(result.firings).toMatchObject({ t_eingang: 200, t_gut: 200 });
    expect(result.firings.t_druck).toBe(200 + result.firings.t_fehl);
    expect(result.steps.min).toBe(4);
    expect(result.steps.mean).toBe(Object.values<number>(result.firings).reduce((a, b) => a + b) / 200);
    expect(result.steps.max).toBeGreaterThan(result.steps.mean);
    expect(petri('batch', examplePath('druckfertigung.wfn'), '--runs', '200').out).toBe(out);
  });

  it('shares the runs between the ends (B5 always deadlocks)', () => {
    const result = JSON.parse(petri('batch', examplePath('verklemmung.wfn'), '--runs', '10').out);
    expect(result.endReasons).toEqual({ completed: 0, dead: 1, maxSteps: 0 });
    expect(petri('batch', examplePath('folge.wfn'), '--runs', 'many').err).toContain('at least one run');
  });
});
