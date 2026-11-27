// The standard picture of each idiom of the domain view, and the shapes of the net view, as SVG text.
// The design draft draws with these functions; the views of the application follow the same geometry.

const esc = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** Station 104 x 48, zone 56 x 36, object 10. `x` is a left edge, `y` the line of the flow. */
export const SIZE = { station: [104, 48], zone: [56, 36], object: 10 };

function wrap(text, max) {
  const lines = [];
  for (const word of String(text).split(' ')) {
    const last = lines.at(-1);
    if (last !== undefined && `${last} ${word}`.length <= max) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

/** Text in lines. `middle` centres the block on y, otherwise y is the first baseline. */
export function text(cls, x, y, content, { max = 14, lineHeight = 15, middle = false, start = false } = {}) {
  const lines = wrap(content, max);
  const first = middle ? y - ((lines.length - 1) * lineHeight) / 2 + 4.5 : y;
  const spans = lines.map((line, i) => `<tspan x="${x}" y="${first + i * lineHeight}">${esc(line)}</tspan>`);
  return `<text class="${cls}"${start ? ' style="text-anchor:start"' : ''}>${spans.join('')}</text>`;
}

/** A line through points with rounded corners. */
function rounded(points, radius = 10) {
  let d = `M${points[0][0]} ${points[0][1]}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [px, py] = points[i - 1];
    const [x, y] = points[i];
    const [nx, ny] = points[i + 1];
    const cut = (ax, ay) => {
      const length = Math.hypot(ax - x, ay - y);
      const r = Math.min(radius, length / 2);
      return [x + ((ax - x) * r) / length, y + ((ay - y) * r) / length];
    };
    const [inX, inY] = cut(px, py);
    const [outX, outY] = cut(nx, ny);
    d += ` L${inX} ${inY} Q${x} ${y} ${outX} ${outY}`;
  }
  const [endX, endY] = points.at(-1);
  return `${d} L${endX} ${endY}`;
}

/** A small arrow tip on a line at (x, y), pointing along the angle in degrees. */
export const chevron = (x, y, angle = 0) =>
  `<path class="chevron" d="M-3 -4 L2 0 L-3 4" transform="translate(${x} ${y}) rotate(${angle})"/>`;

/** Sequence: the line of the flow. Return path: the same line, dotted, with its direction marked. */
export const route = (points, { back = false } = {}) =>
  `<path class="route${back ? ' back' : ''}" d="${rounded(points)}"/>`;

/** Object: what a token stands for. */
/** The picture a type of a language brings (checked SVG), placed in a square at (x, y). */
const placed = (picture, x, y, size, cls) =>
  picture.replace('<svg ', `<svg class="${cls}" x="${x}" y="${y}" width="${size}" height="${size}" `);

/** The picture of the type over the idiom object, if the language has one; otherwise objects are squares. */
let objectPicture;
export const setObjectPicture = (picture) => {
  objectPicture = picture;
};
const pitch = () => (objectPicture ? 17 : 14);

export const object = (x, y) =>
  objectPicture
    ? placed(objectPicture, x - 8, y - 8, 16, 'object-picture')
    : `<rect class="object" x="${x - 5}" y="${y - 5}" width="10" height="10" rx="2.5"/>`;

/** Up to six objects in a grid around (cx, cy); beyond that one object and the number. */
export function objects(cx, cy, n) {
  if (n > 6) return `${object(cx - 12, cy)}<text class="counter" x="${cx + 8}" y="${cy + 5.5}">${n}</text>`;
  const columns = Math.min(n, 3);
  const rows = Math.ceil(n / 3);
  return Array.from({ length: n }, (_, i) =>
    object(cx + ((i % 3) - (columns - 1) / 2) * pitch(), cy + (Math.floor(i / 3) - (rows - 1) / 2) * pitch()),
  ).join('');
}

/** Station: where a transition works. `comb` marks a join (lines dock on the left) or a split (on the right). */
export function station(
  x,
  y,
  label,
  { active = false, holding = false, comb, selected = false, w = SIZE.station[0], picture } = {},
) {
  const h = SIZE.station[1];
  const bar = comb
    ? `<rect class="comb" x="${comb === 'in' ? x - 3 : x + w - 3}" y="${y - h / 2}" width="6" height="${h}" rx="2"/>`
    : '';
  const cls = `station${active ? ' active' : ''}${selected ? ' selected' : ''}`;
  // While a station works on an object, the object sits at its left edge.
  return `<g class="${cls}"><rect class="box" x="${x}" y="${y - h / 2}" width="${w}" height="${h}" rx="6"/>${bar}${text('label', x + w / 2 + (holding ? 6 : 0) + (picture ? 12 : 0), y, label, { middle: true, max: picture ? 10 : 14 })}${holding ? object(x + 14, y) : ''}${picture ? placed(picture, x + 9, y - 10, 20, 'type-picture') : ''}</g>`;
}

const caption = (cx, y, content) =>
  content ? text('caption', cx, y + 34, content, { max: 16, lineHeight: 14 }) : '';

/** Waiting area: a marked floor zone that holds the objects of a place. */
export function zone(x, y, { n = 0, label, picture } = {}) {
  const [w, h] = SIZE.zone;
  // The picture of a type stands above the zone like a sign, so that the objects keep their room.
  return `<g class="zone"><rect class="pad" x="${x}" y="${y - h / 2}" width="${w}" height="${h}" rx="5"/>${objects(x + w / 2, y, n)}${caption(x + w / 2, y, label)}${picture ? placed(picture, x + w / 2 - 9, y - h / 2 - 22, 18, 'type-picture') : ''}</g>`;
}

/** Entry: the zone where objects appear, with a threshold on the outside. */
export function entry(x, y, options = {}) {
  return `${zone(x, y, options)}<path class="threshold" d="M${x} ${y - 18}V${y + 18}"/>${chevron(x - 11, y)}`;
}

/** Exit: the zone where objects leave, with a threshold and the number that have left. */
export function exit(x, y, { count = 0, label } = {}) {
  const [w, h] = SIZE.zone;
  return `<g class="zone"><rect class="pad" x="${x}" y="${y - h / 2}" width="${w}" height="${h}" rx="5"/><text class="counter" x="${x + w / 2}" y="${y + 5.5}">${count}</text>${caption(x + w / 2, y, label)}</g><path class="threshold" d="M${x + w} ${y - 18}V${y + 18}"/>${chevron(x + w + 13, y)}`;
}

/** Branch and merge: the point where lines part or meet. A merge has no zone; its objects queue on the line. */
export const junction = (x, y) => `<circle class="junction" cx="${x}" cy="${y}" r="3.5"/>`;

export function queue(x, y, n, label) {
  const shown =
    n > 4
      ? `${object(x, y)}<text class="counter" x="${x + 20}" y="${y - 10}">${n}</text>`
      : Array.from({ length: n }, (_, i) => object(x + i * pitch(), y)).join('');
  return `${shown}${label ? text('caption', x - 6, y + 34, label, { max: 16, lineHeight: 14, start: true }) : ''}`;
}

/** Occupancy: one field per unit of a capacity, next to its station. */
export function slots(x, y, total, used, label) {
  const fields = Array.from(
    { length: total },
    (_, i) =>
      `<rect class="slot${i < used ? ' used' : ''}" x="${x + i * 16}" y="${y}" width="12" height="12" rx="2"/>`,
  );
  return `${fields.join('')}${label ? `<text class="caption" style="text-anchor:start" x="${x + total * 16 + 4}" y="${y + 10}">${esc(label)}</text>` : ''}`;
}

/** Circulation: the stock of carriers where they are taken. */
export function stock(x, y, total, available, label) {
  const w = total * 16 + 8;
  const carriers = Array.from({ length: total }, (_, i) =>
    i < available
      ? `<rect class="carrier" x="${x + 6 + i * 16}" y="${y - 6}" width="12" height="12" rx="3"/>`
      : `<circle class="junction" cx="${x + 12 + i * 16}" cy="${y}" r="1.5"/>`,
  );
  return `<rect class="frame" x="${x}" y="${y - 13}" width="${w + 4}" height="26" rx="5"/>${carriers.join('')}${label ? text('caption', x + w / 2 + 2, y + 30, label, { max: 16 }) : ''}`;
}

/** Area: the frame around what could not be reduced, with its elements inside. */
export const frame = (x, y, w, h, label) =>
  `<rect class="frame" x="${x}" y="${y}" width="${w}" height="${h}" rx="8"/>${label ? `<text class="caption" style="text-anchor:start" x="${x + 10}" y="${y + 18}">${esc(label)}</text>` : ''}`;

/** Path: an arc inside an area, with its direction. */
export function path(points) {
  const [[ax, ay], [bx, by]] = points.slice(-2);
  const angle = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
  return `<path class="mark-line" d="${rounded(points, 6)}"/>${chevron(bx - 3 * Math.cos((angle * Math.PI) / 180), by - 3 * Math.sin((angle * Math.PI) / 180), angle)}`;
}

// The net view.

export function place(x, y, { tokens = 0, label, selected = false, beside = false } = {}) {
  const spots = {
    1: [[0, 0]],
    2: [
      [-5, 0],
      [5, 0],
    ],
    3: [
      [-5, 4],
      [5, 4],
      [0, -5],
    ],
    4: [
      [-5, -5],
      [5, -5],
      [-5, 5],
      [5, 5],
    ],
  }[tokens];
  const marks = spots
    ? spots.map(([dx, dy]) => `<circle class="token" cx="${x + dx}" cy="${y + dy}" r="3.2"/>`).join('')
    : tokens > 4
      ? `<text class="caption strong" x="${x}" y="${y + 4}" style="font-size:13px">${tokens}</text>`
      : '';
  return `<g class="${selected ? 'selected' : ''}"><circle class="shape" cx="${x}" cy="${y}" r="15"/>${marks}${label ? text('caption', beside ? x + 8 : x, y + 32, label, { max: 14, lineHeight: 13, start: beside }) : ''}</g>`;
}

export function transition(x, y, { label, state = '', selected = false } = {}) {
  const lines = wrap(label ?? '', 12).length;
  return `<g class="${state}${selected ? ' selected' : ''}"><rect class="shape" x="${x - 7}" y="${y - 19}" width="14" height="38" rx="2"/>${label ? text('caption strong', x, y - 28 - (lines - 1) * 13, label, { max: 12, lineHeight: 13 }) : ''}</g>`;
}

export function arc(points) {
  const [[ax, ay], [bx, by]] = points.slice(-2);
  const angle = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
  return `<path class="arc" d="${rounded(points, 14)}"/><path class="head" d="M0 0 L-7 -3.2 L-7 3.2 Z" transform="translate(${bx} ${by}) rotate(${angle})"/>`;
}
