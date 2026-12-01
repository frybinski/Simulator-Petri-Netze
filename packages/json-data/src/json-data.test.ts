import { describe, expect, it } from 'vitest';
import {
  concat,
  conflict,
  deepInsert,
  deepRemove,
  env,
  faults,
  filter,
  insert,
  type Json,
  key,
  keyIn,
  order,
  parent,
  parts,
  pathOf,
  remove,
  select,
} from './index.ts';

/**
 * The examples of the source are the tests (FB-06): Fritsch 2025, DOI 10.5445/IR/1000178542, CC BY-SA 4.0,
 * chapter 8. Where an example and its definition disagree, the definition holds (order B, section 12).
 */
const usb = { name: 'USB Cable', price: 4.99, qty: 3 };
const card = { name: 'Graphics Card', price: 299, qty: 1 };
const mouse = { name: 'PC Mouse', price: 10.99, qty: 1 };
/** Figure 8.3: order items in an array. Listing 8.2: the same under keys that read as numbers. */
const d1: Json = [usb, card];
const d2: Json = { '1': card, '0': usb };

describe('path expressions (JSON Pointer, 8.4.1)', () => {
  it('select at most one value of a document', () => {
    expect(select('/0/name', d1)).toBe('USB Cable');
    expect(select('/2/name', d1)).toBeUndefined();
    expect(select('/1', d1)).toEqual(card);
    expect(select('/name', d1)).toBeUndefined();
    expect(select('/1/name', d1)).toBe('Graphics Card');
    expect(select('/1/type', d1)).toBeUndefined();
    // The element after the last does not exist; the empty path expression is the whole document.
    expect(select('/-', d1)).toBeUndefined();
    expect(select('', d1)).toBe(d1);
    // A part that reads as a number is an index in an array and a key in an object.
    expect(select('/1/name', d2)).toBe('Graphics Card');
    expect(select('/01', d1)).toBeUndefined();
    expect(() => select('0/name', d1)).toThrow("starts with '/'");
  });

  it('are taken apart and put together', () => {
    expect([parent('/0/price'), key('/0/price'), env('/0/price')]).toEqual(['/0', 'price', '/0']);
    expect([parent('/0'), key('/0'), env('/0')]).toEqual(['', '0', '/0']);
    expect([parent(''), key(''), env('')]).toEqual(['', '', '']);
    expect(concat(parent('/0/price'), '/price')).toBe('/0/price');
    expect(pathOf(parts('/a~1b/c~0d/'))).toBe('/a~1b/c~0d/');
    expect(parts('/a~1b/c~0d/')).toEqual(['a/b', 'c~d', '']);
    // The key is an index where the parent is an array, and a text where it is an object.
    expect([keyIn('/1', d1), keyIn('/1', d2), keyIn('/0/price', d1)]).toEqual([1, '1', 'price']);
  });

  it('are in conflict if one is a part of the path of the other (Def. 8.4.1)', () => {
    const [w1, w2, w3, v] = ['/items/0', '/items/1', '/name/model', '/items'];
    expect([conflict(w1, w2), conflict(w1, w3), conflict(w2, w3)]).toEqual([false, false, false]);
    expect([conflict(w1, v), conflict(v, w2), conflict(w3, v)]).toEqual([true, true, false]);
    expect(conflict('', '/items')).toBe(true);
    expect(conflict(w1, w1)).toBe(false);
  });

  it('have an order by depth and, in the same array, by index (Def. 8.4.2)', () => {
    // (1) equal, (2) the deeper one is of higher order, whatever the document.
    expect(order('/0/name', '/0/name', d1)).toBe(0);
    expect([order('/0/name', '/0', d1), order('/1/name', '/0', d2), order('/0', '/1/name', d1)]).toEqual([
      1, 1, -1,
    ]);
    // (3) the same depth under different parents: the same order. The example of the source says
    // otherwise for these two; the definition holds.
    expect([order('/1/name', '/0/name', d1), order('/1/name', '/0/name', d2)]).toEqual([0, 0]);
    // (4) the same parent: in an array the higher index, in an object the same order.
    expect([order('/1', '/0', d1), order('/0', '/1', d1), order('/1', '/0', d2)]).toEqual([1, -1, 0]);
    expect(order('/0/name', '/0/price', d1)).toBe(0);
  });
});

describe('operations on JSON data (8.4.4)', () => {
  const y1: Json = ['abc', true, null];
  const y2: Json = { '0': 'abc', '1': true, '2': null };

  it('remove a value from an array or an object (Def. 8.4.3, figure 8.5)', () => {
    expect(remove(1, y1)).toEqual(['abc', null]);
    expect(remove('1', y1)).toEqual(['abc', null]);
    expect(remove('1', y2)).toEqual({ '0': 'abc', '2': null });
    expect(remove(1, y2)).toEqual({ '0': 'abc', '2': null });
    // Where the key is no index in the array, the last element goes.
    expect([remove(7, y1), remove('-', y1), remove('x', y1)]).toEqual([
      ['abc', true],
      ['abc', true],
      ['abc', true],
    ]);
    expect(remove(0, [])).toEqual([]);
    expect(remove('9', y2)).toEqual(y2);
    expect(() => remove(0, 'text')).toThrow('needs an object or an array');
    // The document that was given is not changed.
    expect(y1).toEqual(['abc', true, null]);
  });

  it('insert a value into an array or an object (Def. 8.4.4, figure 8.6)', () => {
    expect(insert(true, 1, ['abc', null])).toEqual(y1);
    expect(insert(true, '1', { '0': 'abc', '2': null })).toEqual(y2);
    expect(insert('x', 0, y1)).toEqual(['x', 'abc', true, null]);
    // The index after the last appends; so does every key that is no index in the array.
    expect([insert('x', 3, y1), insert('x', '-', y1), insert('x', 9, y1)]).toEqual([
      ['abc', true, null, 'x'],
      ['abc', true, null, 'x'],
      ['abc', true, null, 'x'],
    ]);
    expect(insert('x', '-', [])).toEqual(['x']);
    // In an object a pair with the key is replaced; a number is read as a text.
    expect(insert(false, 1, y2)).toEqual({ '0': 'abc', '1': false, '2': null });
    // A value of a simple type is replaced.
    expect(insert('x', 'k', 5)).toBe('x');
  });

  it('remove and insert deep in a document (Def. 8.4.5 and 8.4.6, figures 8.7 and 8.8)', () => {
    const j: Json = { id: 'transaction1', items: [usb, mouse, card] };
    const without = deepRemove('/items/1', j);
    expect(without).toEqual({ id: 'transaction1', items: [usb, card] });
    expect(deepInsert(mouse, '/items', 1, without)).toEqual(j);
    expect(deepInsert('x', '', 'note', j)).toEqual({ ...j, note: 'x' });
    expect(deepInsert(mouse, '/items', '-', without)).toEqual({
      id: 'transaction1',
      items: [usb, card, mouse],
    });
    // Where the path is not in the document, nothing is guessed.
    expect(() => deepRemove('/items/7', j)).toThrow("no value at '/items/7'");
    expect(() => deepInsert('x', '/nothing', 0, j)).toThrow("no value at '/nothing'");
    expect(j).toEqual({ id: 'transaction1', items: [usb, mouse, card] });
  });
});

describe('filter expressions (JSONPath, 8.4.1)', () => {
  const d: Json = { items: [usb, card, mouse] };
  const order1: Json = { id: 'transaction1', address: 'Kaiserstr. 12, KA', items: [usb, mouse, card] };

  it.each([
    ['figure 8.4', '$.items[?(@.price > 5)]', d, ['/items/1', '/items/2']],
    ['a filter', '$.items[?(@.price > 100)]', d, ['/items/1']],
    ['the placeholder', '$.items.*', d, ['/items/0', '/items/1', '/items/2']],
    ['an index after a dot', '$.hobbies.0', { hobbies: ['a', 'b'] }, ['/hobbies/0']],
    ['figure 8.10, items of orders', '$.*.items.*', [order1], ['/0/items/0', '/0/items/1', '/0/items/2']],
    ['figure 8.10, the items', '$.*.items', [order1], ['/0/items']],
    ['figure 8.10, tokens', '$.*', ['PC Mouse', 'PC Mouse', 'USB Cable'], ['/0', '/1', '/2']],
    ['figure 8.10, the package', '$.*.package', [{ id: 'transaction1', package: [] }], ['/0/package']],
    ['the root', '$', [1], ['']],
    ['an empty marking', '$.*', [], []],
  ] as [string, string, Json, string[]][])(
    'give path expressions: %s',
    (_name, expression, document, expected) => {
      expect(filter(expression, document)).toEqual(expected);
      for (const path of expected) expect(select(path, document)).not.toBeUndefined();
    },
  );

  it('do not run code of the page and do not change the document', () => {
    const document: Json = { items: [{ a: 1 }] };
    expect(() => filter('$.items[?(@.a = 5)]', document)).toThrow();
    expect(() => filter('$.items[?(@.constructor.constructor("return 1")())]', document)).toThrow();
    expect(() => filter('$.items[?(@.a >]', document)).toThrow();
    expect(document).toEqual({ items: [{ a: 1 }] });
  });
});

describe('schemas (JSON Schema, 8.4.3)', () => {
  const student = {
    type: 'object',
    properties: {
      studentId: { type: 'string' },
      level: { type: 'string', enum: ['Bachelor', 'Master'] },
      studyProgram: { type: 'string' },
      email: { type: 'string', format: 'email' },
    },
  };
  const number = { type: 'number', maximum: 100 };
  const object = { type: 'object', properties: { myValue: number } };

  it.each([
    [
      'listing 8.7',
      student,
      {
        studentId: 'student-1',
        level: 'Master',
        studyProgram: 'Information Systems',
        email: 'student@uni.edu',
      },
      true,
    ],
    ['listing 8.7, a level that is not listed', student, { level: 'PhD' }, false],
    ['listing 8.7, no e-mail address', student, { email: 'no address' }, false],
    ['listing 8.8', number, 50, true],
    ['listing 8.8, above the maximum', number, 101, false],
    ['listing 8.9', object, { myValue: 50 }, true],
    ['listing 8.10', { type: 'array', items: { type: 'number' } }, [1, 5, 3, 100], true],
    ['listing 8.10, a text among numbers', { type: 'array', items: { type: 'number' } }, [1, 'x'], false],
    ['listing 8.11', { type: 'array', items: object }, [{ myValue: 100 }, { myValue: 50 }], true],
  ] as [string, Json, Json, boolean][])(
    'say whether a document is valid: %s',
    (_name, schema, document, valid) => {
      expect(faults(document, schema).length === 0).toBe(valid);
    },
  );

  it('name the place of a fault', () => {
    const found = faults([{ myValue: 100 }, { myValue: 500 }], { type: 'array', items: object });
    expect(found.join('\n')).toMatch(/#\/1\/myValue: /);
  });
});
