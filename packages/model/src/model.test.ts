import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { analyzeRoles, canonicalJson, checkWellFormed, type Net, netHash, sha256 } from './index.ts';

const arc = (source: string, target: string, weight = 1) => ({ source, target, weight });
const place = (id: string, initialTokens = 0) => ({ id, initialTokens });

/** i -> t1 -> a -> t2 -> o, with a carrier c (t2 back to t1) and a capacity m at t2. */
const net: Net = {
  id: 'n',
  places: [place('i'), place('a'), place('o'), place('c', 2), place('m', 1)],
  transitions: [{ id: 't1', label: 'One' }, { id: 't2' }],
  arcs: [
    arc('i', 't1'),
    arc('t1', 'a'),
    arc('a', 't2'),
    arc('t2', 'o'),
    arc('c', 't1'),
    arc('t2', 'c'),
    arc('m', 't2'),
    arc('t2', 'm'),
  ],
};

describe('sha256', () => {
  it('matches the published test vectors', () => {
    expect(sha256('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(sha256('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('matches the platform for long texts beyond ASCII', () => {
    for (const length of [55, 56, 63, 64, 65, 1000]) {
      const text = 'Stück für Stück – 部件 🙂 '.repeat(length).slice(0, length * 3);
      expect(sha256(text)).toBe(createHash('sha256').update(text, 'utf8').digest('hex'));
    }
  });
});

describe('version of a net', () => {
  it('writes canonical JSON with sorted keys', () => {
    expect(canonicalJson({ b: 1, a: { d: [{ z: 1, y: 2 }], c: null } })).toBe(
      '{"a":{"c":null,"d":[{"y":2,"z":1}]},"b":1}',
    );
  });

  it('depends on the content, not on the order or the name', () => {
    const shuffled = {
      ...net,
      id: 'other',
      places: [...net.places].reverse(),
      arcs: [...net.arcs].reverse(),
    };
    expect(netHash(shuffled)).toBe(netHash(net));
    expect(netHash({ ...net, arcs: [arc('i', 't1', 2), ...net.arcs.slice(1)] })).not.toBe(netHash(net));
  });
});

describe('well-formedness (FA-50)', () => {
  const rules = (n: Net) => checkWellFormed(n).map((f) => `${f.severity} ${f.rule}`);

  it('accepts a well-formed net', () => {
    expect(checkWellFormed(net)).toEqual([]);
  });

  it('reports every kind of violation', () => {
    expect(rules({ ...net, transitions: [...net.transitions, { id: 'a' }] })).toContain(
      'error wellformed/unique-ids',
    );
    expect(rules({ ...net, arcs: [...net.arcs, arc('i', 'a')] })).toContain('error wellformed/arc-ends');
    expect(rules({ ...net, arcs: [...net.arcs, arc('i', 'nowhere')] })).toContain(
      'error wellformed/arc-ends',
    );
    expect(rules({ ...net, arcs: [...net.arcs, arc('i', 't1')] })).toContain(
      'error wellformed/parallel-arcs',
    );
    expect(rules({ ...net, arcs: [arc('i', 't1', 0), ...net.arcs.slice(1)] })).toContain(
      'error wellformed/arc-weight',
    );
    expect(rules({ ...net, places: [...net.places, place('x', 1.5)] })).toContain(
      'error wellformed/initial-tokens',
    );
    expect(rules({ ...net, places: [...net.places, place('toString')] })).toContain(
      'error wellformed/reserved-id',
    );
    expect(rules({ ...net, places: [...net.places, place('x')] })).toEqual(['warning wellformed/isolated']);
  });
});

describe('kinds of places and the workflow-net property', () => {
  it('derives start, end, capacity and carrier from the structure', () => {
    const roles = analyzeRoles(net);
    expect(roles.kinds).toEqual({ i: 'start', a: 'place', o: 'end', c: 'carrier', m: 'capacity' });
    expect(roles).toMatchObject({ start: 'i', end: 'o', offPath: [], isWorkflowNet: true });
  });

  it('takes a place without initial tokens for a place of the case flow', () => {
    const places = net.places.map((p) => ({ ...p, initialTokens: 0 }));
    expect(analyzeRoles({ ...net, places }).kinds).toMatchObject({ c: 'place', m: 'place' });
  });

  it('gives an explicit kind priority over the structure', () => {
    const places = net.places.map((p) => (p.id === 'c' ? { ...p, kind: 'place' as const } : p));
    expect(analyzeRoles({ ...net, places }).kinds.c).toBe('place');
  });

  it('keeps a resource in the case flow if a transition would lose its only input', () => {
    // t1 would have no input left in the case flow, so neither c nor i2 is taken out.
    const places = [...net.places.filter((p) => p.id !== 'i'), place('i2', 1)];
    const arcs = [...net.arcs.filter((a) => a.source !== 'i'), arc('i2', 't1'), arc('t2', 'i2')];
    expect(analyzeRoles({ ...net, places, arcs }).kinds).toMatchObject({
      c: 'place',
      i2: 'place',
      m: 'capacity',
    });
  });

  it('is no workflow net with two start places or a node off the path', () => {
    const two = analyzeRoles({
      ...net,
      places: [...net.places, place('j')],
      arcs: [...net.arcs, arc('j', 't1')],
    });
    expect(two).toMatchObject({ starts: ['i', 'j'], start: undefined, isWorkflowNet: false });
    const off = analyzeRoles({
      ...net,
      places: [...net.places, { id: 'x', kind: 'place', initialTokens: 0 }],
      arcs: [...net.arcs, arc('x', 't1')],
    });
    expect(off).toMatchObject({ offPath: ['x'], isWorkflowNet: false });
  });
});
