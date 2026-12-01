import { type Finding, violation } from '@petri/model';
import Type, { type Static } from 'typebox';
import Value from 'typebox/value';

/**
 * A picture made of faces: what stands on the footprint of a station or an exit, seen from the front and
 * a little from above. It is a list of simple parts in named tones, so that a person or an LLM can write
 * it and the tool can check all of it. Nothing of it is taken as it stands in a file.
 *
 * The frame: `x` runs from 0 to 124 over the footprint, `y` grows downwards with 0 in the middle of the
 * footprint, whose back edge lies at -38 and whose front edge at 38. What stands rises towards -90.
 */
export const FACES_FRAME = { x: [0, 124], y: [-90, 38] } as const;
/** No picture has more parts than this. */
export const FACES_LIMIT = 40;

const closed = { additionalProperties: false };
const Num = Type.Number();
const Size = Type.Number({ exclusiveMinimum: 0 });
const Point = Type.Tuple([Num, Num]);
/**
 * Every part but a box names a step of a tone: 1 light, 3 dark. There are no other colours; the marker and
 * the colours of the states stay reserved. Written out: a union mapped from a list would lose its members
 * in the type.
 */
const Tone = Type.Union([
  Type.Literal('steel-1'),
  Type.Literal('steel-2'),
  Type.Literal('steel-3'),
  Type.Literal('blue-1'),
  Type.Literal('blue-2'),
  Type.Literal('blue-3'),
  Type.Literal('wood-1'),
  Type.Literal('wood-2'),
  Type.Literal('wood-3'),
  Type.Literal('paper-1'),
  Type.Literal('paper-2'),
  Type.Literal('dark'),
]);
/** A box names a family: its top gets the light step, its front the middle one. */
const Family = Type.Union([
  Type.Literal('steel'),
  Type.Literal('blue'),
  Type.Literal('wood'),
  Type.Literal('paper'),
]);
const Opacity = Type.Optional(Type.Number({ minimum: 0.2, maximum: 1 }));

export const FacePart = Type.Union([
  /** A cuboid: `y` is its front bottom edge, `z` lifts it. Its top is seen above its front. */
  Type.Object(
    {
      kind: Type.Literal('box'),
      x: Num,
      y: Num,
      w: Size,
      d: Size,
      h: Size,
      z: Type.Optional(Type.Number({ minimum: 0 })),
      tone: Family,
    },
    closed,
  ),
  /** A flat face; `x`, `y` is its upper left corner, `r` rounds its corners. */
  Type.Object(
    {
      kind: Type.Literal('rect'),
      x: Num,
      y: Num,
      w: Size,
      h: Size,
      r: Type.Optional(Type.Number({ minimum: 0 })),
      tone: Tone,
      opacity: Opacity,
    },
    closed,
  ),
  Type.Object(
    { kind: Type.Literal('ellipse'), cx: Num, cy: Num, rx: Size, ry: Size, tone: Tone, opacity: Opacity },
    closed,
  ),
  Type.Object(
    {
      kind: Type.Literal('poly'),
      points: Type.Array(Point, { minItems: 3, maxItems: 8 }),
      tone: Tone,
      opacity: Opacity,
    },
    closed,
  ),
  /** A stroke with round ends, for an arm, a pole or a cable. */
  Type.Object(
    {
      kind: Type.Literal('line'),
      points: Type.Array(Point, { minItems: 2, maxItems: 6 }),
      width: Type.Number({ exclusiveMinimum: 0, maximum: 20 }),
      tone: Tone,
    },
    closed,
  ),
]);
export type FacePart = Static<typeof FacePart>;

/** A picture of faces as a type of a language carries it. `seat` is where the object in work is shown. */
export const Faces = Type.Object(
  { seat: Type.Optional(Point), parts: Type.Array(FacePart, { maxItems: FACES_LIMIT }) },
  closed,
);

/** The faces that are drawn, and how far up they reach: the smallest `y` of all parts, at most 0. */
export interface CheckedFaces {
  seat?: [x: number, y: number];
  parts: FacePart[];
  top: number;
}

/** The extent of a part on the screen: left, top, right, bottom. */
function extent(part: FacePart): [number, number, number, number] {
  switch (part.kind) {
    case 'box': {
      const z = part.z ?? 0;
      return [part.x, part.y - z - part.h - part.d, part.x + part.w, part.y - z];
    }
    case 'rect':
      return [part.x, part.y, part.x + part.w, part.y + part.h];
    case 'ellipse':
      return [part.cx - part.rx, part.cy - part.ry, part.cx + part.rx, part.cy + part.ry];
    default: {
      const half = part.kind === 'line' ? part.width / 2 : 0;
      const [xs, ys] = [part.points.map((p) => p[0]), part.points.map((p) => p[1])];
      return [Math.min(...xs) - half, Math.min(...ys) - half, Math.max(...xs) + half, Math.max(...ys) + half];
    }
  }
}

/**
 * Checks the faces of a type part by part (as FA-85 for entries): a part of the wrong form or outside the
 * frame is dropped with a finding, the rest is drawn. `given` has passed the form of a type without its parts.
 */
export function checkFaces(
  type: string,
  given: { seat?: unknown; parts: unknown[] },
): {
  faces: CheckedFaces;
  findings: Finding[];
} {
  const findings: Finding[] = [];
  const say = (de: string, en: string) =>
    findings.push({
      rule: 'language/faces',
      severity: 'warning',
      elements: [],
      message: { de: `Bild des Typs '${type}': ${de}`, en: `Picture of the type '${type}': ${en}` },
    });
  if (given.parts.length > FACES_LIMIT)
    say(
      `Von ${given.parts.length} Teilen werden ${FACES_LIMIT} gezeichnet.`,
      `of ${given.parts.length} parts, ${FACES_LIMIT} are drawn.`,
    );
  const [[left, right], [up, down]] = [FACES_FRAME.x, FACES_FRAME.y];
  const inside = (x: number, y: number) => x >= left && x <= right && y >= up && y <= down;
  const parts: FacePart[] = [];
  let top = 0;
  for (const [index, part] of given.parts.slice(0, FACES_LIMIT).entries()) {
    const fault = violation(FacePart, part);
    if (fault || !Value.Check(FacePart, part)) {
      say(`Teil ${index + 1} verworfen: ${fault}.`, `part ${index + 1} dropped: ${fault}.`);
      continue;
    }
    // One unit of tolerance: a rounded stroke may touch the edge.
    const [x0, y0, x1, y1] = extent(part);
    if (!inside(x0 + 1, y0 + 1) || !inside(x1 - 1, y1 - 1)) {
      say(
        `Teil ${index + 1} (${part.kind}) verworfen: Es liegt außerhalb der Standfläche.`,
        `part ${index + 1} (${part.kind}) dropped: it lies outside the footprint.`,
      );
      continue;
    }
    parts.push(part);
    top = Math.min(top, y0);
  }
  const seat = given.seat as [number, number] | undefined;
  if (seat !== undefined && !inside(seat[0], seat[1]))
    say('Der Platz des Objekts liegt außerhalb.', 'the place of the object lies outside.');
  return { faces: { seat: seat && inside(seat[0], seat[1]) ? seat : undefined, parts, top }, findings };
}
