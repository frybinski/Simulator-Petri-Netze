import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { type Jsonnet, loadJsonnet } from './index.ts';

const wasm = () => readFileSync(fileURLToPath(new URL('../wasm/jsonnet.wasm', import.meta.url)));

/** The examples of the source: Fritsch 2025 (DOI 10.5445/IR/1000178542, CC BY-SA 4.0), section 8.4.2. */
describe('Jsonnet, the official implementation compiled to WebAssembly', () => {
  let jsonnet: Jsonnet;
  beforeAll(async () => {
    jsonnet = await loadJsonnet(wasm());
  });

  it.each([
    ['listing 8.3', 'local a = { "myValue": 100 };\nlocal b = 50;\n\nb < a.myValue', true],
    [
      'listing 8.4',
      '{ "computedNumber": 3 + 5, "computedBoolean": true || false }',
      { computedNumber: 8, computedBoolean: true },
    ],
    [
      'listing 8.5',
      'local objectVar = { "a": 5 };\nlocal arrayVar = [3,8,4];\n{ "b": objectVar.a + arrayVar[0] }',
      { b: 8 },
    ],
    ['listing 8.6', 'local myFunction(x, y) = x || y;\nmyFunction(true, false)', true],
    [
      'the helper of figure 8.10',
      'local orderItemIn = {"name":"USB Cable","price":4.99,"qty":3};\nlocal temp = orderItemIn+{qty: orderItemIn.qty-1};\ntemp',
      { name: 'USB Cable', price: 4.99, qty: 2 },
    ],
    ['the standard library', 'std.length([1,2,3]) + std.max(2, 5)', 8],
  ])('evaluates %s', (_name, code, expected) => {
    expect(jsonnet(code)).toEqual(expected);
  });

  it('evaluates at once, and gives the same result every time (R-4)', () => {
    const first = jsonnet('{ b: 0.1 + 0.2, a: [1.5, "x", null] }');
    expect(first).not.toBeInstanceOf(Promise);
    expect(JSON.stringify(first)).toBe('{"a":[1.5,"x",null],"b":0.30000000000000004}');
    expect(JSON.stringify(jsonnet('{ b: 0.1 + 0.2, a: [1.5, "x", null] }'))).toBe(JSON.stringify(first));
  });

  it('throws with the message of Jsonnet where an expression fails', () => {
    expect(() => jsonnet('local a = {}; a.missing')).toThrow('Field does not exist: missing');
    expect(() => jsonnet('1 +')).toThrow(/inscription:1/);
  });

  it('starts the program once', async () => {
    expect(await loadJsonnet(wasm())).toBe(jsonnet);
  });
});
