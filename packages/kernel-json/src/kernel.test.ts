import { readFileSync } from 'node:fs';
import { formats } from '@petri/formats';
import type { Json } from '@petri/json-data';
import { addTokens, removeTokens, tokenCount } from '@petri/kernel-api';
import type { Net } from '@petri/model';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  BINDING_LIMIT,
  checkInscriptions,
  createJsonKernel,
  type JsonBinding,
  prepareJsonKernel,
} from './index.ts';

const file = (path: string) => readFileSync(new URL(path, import.meta.url));
const example = (name: string): Net =>
  formats.get('json-net').read(file(`../../../examples/${name}`).toString('utf8'), name);
const withTransition = (
  net: Net,
  change: (t: Net['transitions'][number]) => Net['transitions'][number],
): Net => ({
  ...net,
  transitions: net.transitions.map(change),
});

beforeAll(async () => {
  await prepareJsonKernel(file('../../jsonnet/wasm/jsonnet.wasm'));
});

/**
 * The net of figures 8.9 and 8.10 of the source: Fritsch 2025, DOI 10.5445/IR/1000178542, CC BY-SA 4.0.
 * The acceptance of the kernel (order B, FB-26), with the readings L-1, L-2 and L-7 of the order.
 */
describe('the example of the source: preparing a delivery', () => {
  const usb = (qty: number) => ({ name: 'USB Cable', price: 4.99, qty });
  const mouse = (qty: number) => ({ name: 'PC Mouse', price: 10.99, qty });
  const card = { name: 'Graphics Card', price: 299, qty: 1 };
  const order = (items: Json[]) => ({ id: 'transaction1', address: 'Kaiserstr. 12, KA', items });
  const shipment = (items: Json[]) => ({ id: 'transaction1', address: 'Kaiserstr. 12, KA', package: items });

  it('has the three bindings of tables 8.2 and 8.3, in their order', () => {
    const bindings = createJsonKernel(example('lieferung.json')).bindings('t') as JsonBinding[];
    // The arcs in the order of the kernel: s1 to t, s2 to t, t to s1, t to s3.
    expect(bindings.map((b) => b.paths)).toEqual([
      ['/0/items/0', '/2', '/0/items', '/0/package'],
      ['/0/items/1', '/0', '/0/items', '/0/package'],
      ['/0/items/1', '/1', '/0/items', '/0/package'],
    ]);
    const before = order([usb(3), mouse(1), card]);
    expect(bindings[0].variables).toEqual({
      orderPos: 0,
      storagePos: 2,
      packagePos: '-',
      orderItemIn: usb(3),
      orderItemOut: usb(2),
      packageItem: 'USB Cable',
      order: before,
      shipment: shipment([]),
      storage: 'USB Cable',
    });
    expect(bindings[1].variables).toMatchObject({
      orderPos: 1,
      storagePos: 0,
      orderItemIn: mouse(1),
      orderItemOut: mouse(0),
      packageItem: 'PC Mouse',
      storage: 'PC Mouse',
    });
    expect(bindings[2].variables).toMatchObject({ orderPos: 1, storagePos: 1, orderItemOut: mouse(0) });
    expect(bindings.map((b) => b.delay)).toEqual([0, 0, 0]);
  });

  it('fires under the first binding to the marking of figure 8.11, and says what it moved', () => {
    const kernel = createJsonKernel(example('lieferung.json'));
    const before = kernel.marking();
    const firing = kernel.fire('t', kernel.bindings('t')[0]);
    const after = {
      s1: [order([usb(2), mouse(1), card])],
      s2: ['PC Mouse', 'PC Mouse'],
      s3: [shipment(['USB Cable'])],
    };
    expect(kernel.marking()).toEqual(after);
    expect(firing.consumed).toEqual({
      s1: { remove: [{ path: '/0/items/0', value: usb(3) }] },
      s2: { remove: [{ path: '/2', value: 'USB Cable' }] },
    });
    expect(firing.produced).toEqual({
      s1: { insert: [{ path: '/0/items', key: 0, value: usb(2) }] },
      s3: { insert: [{ path: '/0/package', key: '-', value: 'USB Cable' }] },
    });
    expect(firing.delay).toBeUndefined();
    expect(firing.binding).toMatchObject({ orderPos: 0, packageItem: 'USB Cable' });
    // One whole token left the storage; the order and the delivery were changed in place.
    expect(Object.values(firing.consumed).map(tokenCount)).toEqual([0, 1]);
    expect(Object.values(firing.produced).map(tokenCount)).toEqual([0, 0]);
    // What the firing reports is enough to come from the marking before to the marking after.
    const replayed = { ...before };
    for (const [place, tokens] of Object.entries(firing.consumed))
      replayed[place] = removeTokens(replayed[place], tokens);
    for (const [place, tokens] of Object.entries(firing.produced))
      replayed[place] = addTokens(replayed[place], tokens);
    expect(replayed).toEqual(after);
  });

  it('runs until nothing in the storage is ordered any more', () => {
    const kernel = createJsonKernel(example('lieferung.json'));
    let fired = 0;
    for (let bindings = kernel.bindings('t'); bindings.length > 0; bindings = kernel.bindings('t')) {
      kernel.fire('t', bindings[0]);
      fired++;
    }
    expect(fired).toBe(2);
    expect(kernel.marking()).toEqual({
      s1: [order([usb(2), mouse(0), card])],
      s2: ['PC Mouse'],
      s3: [shipment(['USB Cable', 'PC Mouse'])],
    });
    expect(kernel.isEnabled('t')).toBe(false);
    expect(() => kernel.fire('t', undefined)).toThrow("transition 't' is not enabled under this binding");
  });

  it('has one binding with the guard as figure 8.10 prints it (reading L-1)', () => {
    const printed = withTransition(example('lieferung.json'), (t) => ({
      ...t,
      inscription: {
        ...t.inscription,
        guard: 'orderItemOut.qty >= 1 && order.id == shipment.id && orderItemIn.name == packageItem',
      },
    }));
    expect((createJsonKernel(printed).bindings('t') as JsonBinding[]).map((b) => b.paths[0])).toEqual([
      '/0/items/0',
    ]);
  });

  it('is not enabled under a binding whose next marking breaks the schema of a place (Def. 8.5.2 (7))', () => {
    const net = example('lieferung.json');
    const strict = JSON.parse(JSON.stringify(net).replace('"minimum":0', '"minimum":1')) as Net;
    expect(JSON.stringify(strict)).not.toBe(JSON.stringify(net));
    // A mouse with the quantity 0 is no longer a valid order item: only the cable is left.
    expect((createJsonKernel(strict).bindings('t') as JsonBinding[]).map((b) => b.paths[0])).toEqual([
      '/0/items/0',
    ]);
  });
});

describe('substructures of a token (source, 11.2.3)', () => {
  it('removes a part of a token and leaves the token in its place', () => {
    const kernel = createJsonKernel(example('substruktur-entfernen.json'));
    const [binding] = kernel.bindings('t_streichen') as JsonBinding[];
    expect(binding.paths).toEqual(['/0/items/0']);
    const { consumed, produced } = kernel.fire('t_streichen', binding);
    expect((kernel.marking().s_auftrag as { items: Json[] }[])[0].items).toEqual([
      { name: 'PC Mouse', price: 10.99, qty: 2 },
    ]);
    expect([tokenCount(kernel.marking().s_auftrag), tokenCount(consumed.s_auftrag), produced]).toEqual([
      1,
      0,
      {},
    ]);
    expect(kernel.isEnabled('t_streichen')).toBe(false);
  });

  it('inserts a value into a token: the note leaves its place, the order stays', () => {
    const kernel = createJsonKernel(example('substruktur-einfuegen.json'));
    const { consumed, produced } = kernel.fire('t_vermerken', kernel.bindings('t_vermerken')[0]);
    expect(kernel.marking().s_notiz).toEqual([]);
    expect((kernel.marking().s_auftrag as { notes: Json[] }[])[0].notes).toEqual([
      'Kunde wünscht Lieferung am Vormittag',
    ]);
    expect([tokenCount(consumed.s_notiz), tokenCount(produced.s_auftrag)]).toEqual([1, 0]);
  });

  /** A place whose tokens are worked on in place: one is removed while another gets a value. */
  const queue = (path: string): Net => ({
    id: 'queue',
    places: [
      {
        id: 's',
        initialTokens: 3,
        schema: { type: 'array' },
        marking: [
          { id: 'a', list: [] },
          { id: 'b', list: [] },
          { id: 'c', list: [] },
        ],
      },
    ],
    transitions: [
      { id: 't', inscription: { guard: 'gone.id == "b" && kept.id == keep', outputs: { note: '"x"' } } },
    ],
    arcs: [
      { source: 's', target: 't', weight: 1, filter: { path: '$.*', value: 'gone' } },
      { source: 't', target: 's', weight: 1, filter: { path, value: 'note', document: 'kept' } },
    ],
  });
  const keep = (net: Net, id: string) =>
    withTransition(net, (t) => ({
      ...t,
      inscription: { ...t.inscription, preface: `local keep = "${id}";` },
    }));

  it('removes and inserts in one place in the order of the path expressions (Def. 8.5.3)', () => {
    // The list of 'c' lies deeper than the token 'b': it is filled first, then 'b' is removed.
    const kernel = createJsonKernel(keep(queue('$.*.list'), 'c'));
    const before = kernel.marking();
    const [binding] = kernel.bindings('t') as JsonBinding[];
    expect(binding.paths).toEqual(['/1', '/2/list']);
    const { consumed, produced } = kernel.fire('t', binding);
    const after = [
      { id: 'a', list: [] },
      { id: 'c', list: ['x'] },
    ];
    expect(kernel.marking().s).toEqual(after);
    // Recorded as it holds once 'b' is gone: 'c' is then the token at index 1.
    expect(produced.s).toEqual({ insert: [{ path: '/1/list', key: '-', value: 'x' }] });
    expect(addTokens(removeTokens(before.s, consumed.s), produced.s)).toEqual(after);
  });

  it('is not enabled where the value inserted would lie in the value removed (reading L-7)', () => {
    expect(createJsonKernel(keep(queue('$.*.list'), 'b')).bindings('t')).toEqual([]);
    // Into a token before the removed one: nothing moves, the path is recorded as it is.
    const kernel = createJsonKernel(keep(queue('$.*.list'), 'a'));
    expect(kernel.fire('t', kernel.bindings('t')[0]).produced.s).toEqual({
      insert: [{ path: '/0/list', key: '-', value: 'x' }],
    });
  });
});

describe('the print shop with data', () => {
  it('accepts an order, prints it on a printer and takes the time of the order', () => {
    const kernel = createJsonKernel(example('druckerei-daten.json'));
    // Four orders wait for the one desk; nothing else can happen.
    expect(kernel.transitions().filter((t) => kernel.isEnabled(t))).toEqual(['t_eingang']);
    expect(kernel.bindings('t_eingang')).toHaveLength(4);
    const accepted = kernel.fire('t_eingang', kernel.bindings('t_eingang')[0]);
    expect(accepted.delay).toBe(2);
    expect(accepted.produced.p_wartet).toEqual({
      insert: [
        {
          path: '',
          key: '-',
          value: { auftrag: 'A-1', teil: 'Halter', fehldrucke: 0, druckzeit: 8, drucke: 0 },
        },
      ],
    });
    expect(tokenCount(accepted.produced.p_wartet)).toBe(1);
    // Two printers: two bindings. The delay comes from the order, the result names the printer.
    const printing = kernel.bindings('t_druck') as JsonBinding[];
    expect(printing.map((b) => [b.variables.drucker, b.delay])).toEqual([
      [{ name: 'Drucker 1' }, 8],
      [{ name: 'Drucker 2' }, 8],
    ]);
    const printed = kernel.fire('t_druck', printing[1]);
    expect(printed.delay).toBe(8);
    expect(kernel.marking().p_gedruckt).toEqual([
      { auftrag: 'A-1', teil: 'Halter', fehldrucke: 0, druckzeit: 8, drucke: 1, drucker: 'Drucker 2' },
    ]);
    expect(kernel.marking().r_drucker).toEqual([{ name: 'Drucker 1' }, { name: 'Drucker 2' }]);
  });

  it('decides the check by the data of the part, not by chance', () => {
    const kernel = createJsonKernel(example('druckerei-daten.json'));
    const part = (drucke: number) => ({
      auftrag: 'A-2',
      teil: 'Gehäuse',
      fehldrucke: 1,
      druckzeit: 6,
      drucke,
    });
    const enabled = () => ['t_fehl', 't_gut'].filter((t) => kernel.isEnabled(t));
    kernel.setMarking('p_entnommen', [part(1)]);
    expect(enabled()).toEqual(['t_fehl']);
    kernel.setMarking('p_entnommen', [part(2)]);
    expect(enabled()).toEqual(['t_gut']);
    // A marking from outside is checked against the schema of its place.
    expect(() => kernel.setMarking('p_entnommen', [{ auftrag: 7 }])).toThrow('not valid to its schema');
    expect(() => kernel.setMarking('p_entnommen', 1)).toThrow('needs an array');
  });
});

describe('what the kernel refuses and what it counts', () => {
  const delivery = () => example('lieferung.json');
  const guarded = (guard: string) =>
    withTransition(delivery(), (t) => ({ ...t, inscription: { ...t.inscription, guard } }));

  it('refuses a net whose inscription cannot be translated, and names the transition (FB-14)', () => {
    expect(() => createJsonKernel(guarded('orderItemIn.qty >='))).toThrow(
      "net 'lieferung' cannot be run: The inscription of 't' cannot be translated",
    );
    expect(() => createJsonKernel(guarded('unknownVariable == 1'))).toThrow(
      'Unknown variable: unknownVariable',
    );
    expect(checkInscriptions(guarded('unknownVariable == 1')).map((f) => [f.rule, f.elements])).toEqual([
      ['json-net/inscription', ['t']],
    ]);
    expect(checkInscriptions(delivery())).toEqual([]);
  });

  it('counts an expression that fails under a binding as not enabled, and says so (FB-25)', () => {
    const kernel = createJsonKernel(guarded('order.priority > 1'));
    expect(kernel.bindings('t')).toEqual([]);
    // Three items and three products, one node for each output arc: nine combinations, all failed.
    expect(kernel.failures()).toEqual([
      { transition: 't', count: 9, message: 'RUNTIME ERROR: Field does not exist: priority' },
    ]);
    expect(createJsonKernel(delivery()).failures()).toEqual([]);
  });

  it('stops the search for bindings at its limit and says so (FB-21)', () => {
    const numbers = Array.from({ length: 101 }, (_, i) => i);
    const place = (id: string) => ({ id, initialTokens: 101, schema: { type: 'array' }, marking: numbers });
    const arc = (source: string) => ({ source, target: 't', weight: 1, filter: { path: '$.*', value: 'n' } });
    // Both arcs name the same variable: only pairs of equal numbers are bindings, the others cost little.
    const kernel = createJsonKernel({
      id: 'many',
      places: [place('a'), place('b')],
      transitions: [{ id: 't', inscription: {} }],
      arcs: [arc('a'), arc('b')],
    });
    // 101 times 101 combinations are more than the limit. The pair of n is combination 102 n: the pairs
    // up to 98 are reached, the last two are not.
    expect(kernel.bindings('t').length).toBe(Math.floor((BINDING_LIMIT - 1) / 102) + 1);
    expect(kernel.failures()).toEqual([
      {
        transition: 't',
        count: 1,
        message: `the search for bindings stopped after ${BINDING_LIMIT} combinations`,
      },
    ]);
  });
});
