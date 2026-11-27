import { DOMParser, type Element, onWarningStopParsing } from '@xmldom/xmldom';

/** A checked picture of a type: nothing but shapes drawn in the colour of the ink. */
export interface PictureNode {
  tag: string;
  attributes: Record<string, string>;
  children: PictureNode[];
}

const NUMBER = /^-?\d*\.?\d+(e-?\d+)?$/i;
const NUMBERS = /^[\d\s,.eE+-]+$/;
const INK = /^(none|currentColor)$/;
/** The elements a picture may contain, and per attribute the values it may have. Everything else rejects it. */
const TAGS = new Set(['svg', 'g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon']);
const ATTRIBUTES: Record<string, RegExp> = {
  viewBox: /^\s*-?[\d.]+[\s,]+-?[\d.]+[\s,]+[\d.]+[\s,]+[\d.]+\s*$/,
  xmlns: /^http:\/\/www\.w3\.org\/2000\/svg$/,
  d: /^[MmLlHhVvCcSsQqTtAaZz\d\s,.eE+-]+$/,
  points: NUMBERS,
  transform: /^[a-zA-Z\d\s,.()eE+-]+$/,
  fill: INK,
  stroke: INK,
  'stroke-linecap': /^(butt|round|square)$/,
  'stroke-linejoin': /^(miter|round|bevel)$/,
  'fill-rule': /^(nonzero|evenodd)$/,
  ...Object.fromEntries(
    [
      'x',
      'y',
      'width',
      'height',
      'rx',
      'ry',
      'cx',
      'cy',
      'r',
      'x1',
      'y1',
      'x2',
      'y2',
      'stroke-width',
      'opacity',
    ].map((name) => [name, NUMBER]),
  ),
};

/**
 * Checks the picture a language brings for a type. A language file comes from outside, later from an LLM,
 * and its pictures are drawn into the page: only an allow-list of shapes and attributes passes. No script,
 * no text, no style, no link and no reference can pass, and colours are `none` or `currentColor`, so that a
 * picture follows the colour scheme. Throws with the reason.
 */
export function checkPicture(svg: string): PictureNode {
  let root: Element | null;
  try {
    root = new DOMParser({ onError: onWarningStopParsing }).parseFromString(
      svg,
      'image/svg+xml',
    ).documentElement;
  } catch {
    throw new Error('the picture is not well-formed SVG');
  }
  const check = (element: Element): PictureNode => {
    const tag = element.localName ?? '';
    if (!TAGS.has(tag)) throw new Error(`the picture contains <${tag}>; only shapes are allowed`);
    const attributes: Record<string, string> = {};
    for (const { name, value } of Array.from(element.attributes)) {
      if (!Object.hasOwn(ATTRIBUTES, name) || !ATTRIBUTES[name].test(value))
        throw new Error(`the picture has the attribute ${name}="${value}" at <${tag}>, which is not allowed`);
      attributes[name] = value;
    }
    const children: PictureNode[] = [];
    for (const child of Array.from(element.childNodes)) {
      if (child.nodeType === 1) children.push(check(child as Element));
      else if (child.nodeType !== 8 && (child.nodeValue ?? '').trim() !== '')
        throw new Error('the picture contains text; only shapes are allowed');
    }
    return { tag, attributes, children };
  };
  if (root?.localName !== 'svg') throw new Error('the picture must be an <svg> element');
  const picture = check(root);
  if (!picture.attributes.viewBox) throw new Error('the picture needs a viewBox');
  return picture;
}
