import { type Finding, violation } from '@petri/model';
import Type, { type Static } from 'typebox';
import Value from 'typebox/value';
import type { Box, Layout } from './geometry.ts';

const closed = { additionalProperties: false };
const Name = Type.String({ minLength: 1, maxLength: 80 });
const At = Type.Tuple([Type.Number(), Type.Number()]);
/** x, y, width, height. */
const Rect = Type.Tuple([
  Type.Number(),
  Type.Number(),
  Type.Number({ exclusiveMinimum: 0 }),
  Type.Number({ exclusiveMinimum: 0 }),
]);

/**
 * Scenery of a mapping: what stands around the process and takes no part in it. A zone is a named area of
 * the floor, furniture something that stands there (shelves), a label a text, a scale a bar with a length
 * in words. Coordinates are those of the computed plan: the origin is its upper left corner, and scenery
 * may lie outside of it; the hall grows around it. Nothing here says what the net does.
 */
export const Decor = Type.Union([
  Type.Object({ kind: Type.Literal('zone'), box: Rect, name: Type.Optional(Name) }, closed),
  Type.Object({ kind: Type.Literal('furniture'), box: Rect, name: Type.Optional(Name) }, closed),
  Type.Object({ kind: Type.Literal('label'), at: At, text: Name }, closed),
  Type.Object(
    { kind: Type.Literal('scale'), at: At, length: Type.Number({ exclusiveMinimum: 0 }), text: Name },
    closed,
  ),
]);
export type Decor = Static<typeof Decor>;

/** More scenery than this in one mapping is cut off: a picture with thousands of shapes helps nobody. */
export const DECOR_LIMIT = 200;

const overlap = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** The area a piece of scenery takes. */
export const decorBox = (item: Decor): Box =>
  item.kind === 'zone' || item.kind === 'furniture'
    ? { x: item.box[0], y: item.box[1], w: item.box[2], h: item.box[3] }
    : item.kind === 'scale'
      ? { x: item.at[0], y: item.at[1] - 16, w: item.length, h: 22 }
      : { x: item.at[0], y: item.at[1] - 12, w: item.text.length * 7, h: 16 };

/**
 * The scenery that applies (as FA-85 for entries): a piece of the wrong form is dropped with a finding, and
 * so is furniture that would stand on a picture of the process. Also the area of plan and scenery together.
 */
export function resolveDecor(
  given: unknown,
  layout: Layout,
): { decor: Decor[]; bounds: Box; findings: Finding[] } {
  const findings: Finding[] = [];
  const drop = (index: number, severity: Finding['severity'], de: string, en: string) =>
    findings.push({
      rule: 'mapping/decor',
      severity,
      elements: [],
      message: {
        de: `Das Stück Szenerie Nr. ${index + 1} wurde verworfen: ${de}`,
        en: `The piece of scenery no. ${index + 1} was dropped: ${en}`,
      },
    });
  const pictures: Box[] = [
    ...Object.values(layout.elements).filter((box) => box.w > 0),
    ...Object.values(layout.stocks).map((stock) => ({ x: stock.x, y: stock.y - 13, w: 60, h: 26 })),
  ];
  const decor: Decor[] = [];
  for (const [index, item] of (Array.isArray(given) ? given : []).entries()) {
    const fault = violation(Decor, item);
    if (index >= DECOR_LIMIT) {
      drop(
        index,
        'warning',
        `Mehr als ${DECOR_LIMIT} Stücke werden nicht gezeichnet.`,
        `more than ${DECOR_LIMIT} pieces are not drawn.`,
      );
      break;
    }
    if (fault || !Value.Check(Decor, item)) drop(index, 'error', `${fault}.`, `${fault}.`);
    else if (item.kind === 'furniture' && pictures.some((box) => overlap(box, decorBox(item))))
      drop(
        index,
        'warning',
        'Es stünde auf einem Bild des Ablaufs.',
        'it would stand on a picture of the process.',
      );
    else decor.push(item);
  }
  const boxes = [{ x: 0, y: 0, w: layout.width, h: layout.height }, ...decor.map(decorBox)];
  const x = Math.min(...boxes.map((b) => b.x - (b.x < 0 ? 28 : 0)));
  const y = Math.min(...boxes.map((b) => b.y - (b.y < 0 ? 28 : 0)));
  const right = Math.max(...boxes.map((b) => b.x + b.w + (b.x + b.w > layout.width ? 28 : 0)));
  const bottom = Math.max(...boxes.map((b) => b.y + b.h + (b.y + b.h > layout.height ? 28 : 0)));
  return { decor, bounds: { x, y, w: right - x, h: bottom - y }, findings };
}
