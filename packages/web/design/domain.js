// The domain view of the design draft, as SVG text. It draws what `layout` and `view` of @petri/domainview
// computed and places nothing itself: a hall seen from above, with belts on which objects wait, stations
// that work, lanes around the branches of a choice and a ground around everything.
import { chevron, esc, rounded, text } from './draw.js';

const PITCH = 16; // from one object to the next on a belt

/** The picture a type of a language brings (checked SVG), placed in a square with its middle at (x, y). */
const placed = (picture, x, y, size, cls) =>
  picture.replace(
    '<svg ',
    `<svg class="${cls}" x="${x - size / 2}" y="${y - size / 2}" width="${size}" height="${size}" `,
  );

/** An arrow tip in the middle of the longest stretch of a line, pointing along it. */
function tip(points) {
  let best = [points[0], points[1]];
  for (let i = 1; i < points.length - 1; i++) {
    const length = ([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length([points[i], points[i + 1]]) > length(best)) best = [points[i], points[i + 1]];
  }
  const [[ax, ay], [bx, by]] = best;
  return chevron((ax + bx) / 2, (ay + by) / 2, (Math.atan2(by - ay, bx - ax) * 180) / Math.PI);
}

/** An arrow tip at the end of a line. */
function head(points) {
  const [[ax, ay], [bx, by]] = points.slice(-2);
  const angle = Math.atan2(by - ay, bx - ax);
  return chevron(bx - 4 * Math.cos(angle), by - 4 * Math.sin(angle), (angle * 180) / Math.PI);
}

/**
 * The domain view of a scene: `layout` (FA-82), `pictures` (FA-91), the mapping `entries` and the `types`
 * of the language. `focus`: the keys of the pictures to show in full; the others step back.
 * `viewBox`: the part to show, otherwise everything.
 */
export function drawDomain(scene, { focus, viewBox } = {}) {
  const { layout, pictures, entries, types, overflow } = scene;
  const byKey = Object.fromEntries(pictures.map((p) => [p.key, p]));
  const pictureOf = (type) => types.find((t) => t.id === type)?.picture;
  /** A fragment shows its name only if the mapping gives it one. */
  const named = (key) => (entries[key] && entries[key].origin !== 'default' ? entries[key].name : undefined);
  const group = (key, cls, content) =>
    `<g class="${cls}${focus && !focus.includes(key) ? ' dim' : ''}"><title>${esc(byKey[key]?.name ?? key)}</title>${content}</g>`;

  const object = (x, y, shows) =>
    pictureOf(shows)
      ? placed(pictureOf(shows), x, y, 15, 'object-picture')
      : `<rect class="object" x="${x - 6}" y="${y - 6}" width="12" height="12" rx="3"/>`;

  /** The fields of the capacities of a station, by station. */
  const cellsAt = {};
  for (const [capacity, stations] of Object.entries(layout.fields))
    for (const { station, cells } of stations)
      cellsAt[station] = [...(cellsAt[station] ?? []), { capacity, cells }];

  /** A belt: objects wait on it, queued from its end against the flow. */
  function belt(p) {
    const { x, y, w, h, line, anchor, flow } = p.box;
    const n = p.objects;
    const queue =
      n >= overflow.belt
        ? `${object(anchor[0] - flow * 12, line, p.shows)}<text class="counter" x="${anchor[0] - flow * 36}" y="${line + 5.5}">${n}</text>`
        : Array.from({ length: n }, (_, i) =>
            object(anchor[0] - flow * (12 + i * PITCH), line, p.shows),
          ).join('');
    const start = flow === 1 ? x : x + w;
    // An entry has a threshold on the outside: objects appear behind it.
    const threshold =
      p.idiom === 'entry'
        ? `<path class="threshold" d="M${start - flow * 4} ${line - 18}V${line + 18}"/>${chevron(start - flow * 14, line, flow === 1 ? 0 : 180)}`
        : '';
    const sign = pictureOf(p.type) ? placed(pictureOf(p.type), x + w / 2, y - 12, 16, 'type-picture') : '';
    return group(
      p.key,
      'waiting',
      `<rect class="belt" x="${x}" y="${y}" width="${w}" height="${h}" rx="4"/><path class="belt-mark" d="M-2 -4 L2 0 L-2 4" transform="translate(${start + flow * 8} ${line}) rotate(${flow === 1 ? 0 : 180})"/>${threshold}${queue}${sign}${text('caption', x + w / 2, y + h + 15, p.name, { max: 16, lineHeight: 14 })}`,
    );
  }

  /** A station: its name on top, below it its fields; what it works on sits in a field, or in its middle. */
  function station(p) {
    const { x, y, w, h, line, anchor, flow } = p.box;
    const own = cellsAt[p.key] ?? [];
    let free = p.busy;
    const fields = own
      .map(({ capacity, cells }) => {
        const used = byKey[capacity].total - byKey[capacity].available;
        return cells
          .map(([cx, cy], i) => {
            const holds = i < used && free-- > 0;
            return `<rect class="slot${i < used ? ' used' : ''}" x="${cx}" y="${cy}" width="16" height="16" rx="4"/>${holds ? object(cx + 8, cy + 8, p.shows) : ''}`;
          })
          .join('');
      })
      .join('');
    const working =
      own.length > 0 || p.busy === 0
        ? ''
        : p.busy >= overflow.station
          ? `${object(anchor[0] - 12, anchor[1], p.shows)}<text class="counter" x="${anchor[0] + 10}" y="${anchor[1] + 5.5}">${p.busy}</text>`
          : Array.from({ length: p.busy }, (_, i) =>
              object(anchor[0] + (i - (p.busy - 1) / 2) * PITCH, anchor[1], p.shows),
            ).join('');
    // A join waits for all its ways in, a split serves all its ways out: a bar on that side.
    const side =
      p.idiom === 'join'
        ? flow === 1
          ? x
          : x + w
        : p.idiom === 'split'
          ? flow === 1
            ? x + w
            : x
          : undefined;
    const comb =
      side === undefined
        ? ''
        : `<rect class="comb" x="${side - 3}" y="${y}" width="6" height="${h}" rx="2"/>`;
    const sign = pictureOf(p.type);
    const names = own.map(({ capacity }) => byKey[capacity].name).join(' · ');
    return group(
      p.key,
      `station${p.busy > 0 ? ' active' : ''}`,
      `<rect class="box" x="${x}" y="${y}" width="${w}" height="${h}" rx="8"/>${comb}${sign ? placed(sign, x + 16, line - 15, 18, 'type-picture') : ''}${text('label', x + w / 2 + (sign ? 10 : 0), line - 14.5, p.name, { max: sign ? 10 : 12, lineHeight: 14, middle: true })}${fields}${working}${names ? text('caption', x + w / 2, y + h + 13, names, { max: 18 }) : ''}`,
    );
  }

  /** An exit: where objects leave, with a threshold on the outside and the number that have left. */
  function exit(p) {
    const { x, y, w, h, line, flow } = p.box;
    const end = flow === 1 ? x + w : x;
    return group(
      p.key,
      'exit',
      `<rect class="dock" x="${x}" y="${y}" width="${w}" height="${h}" rx="8"/>${text('label', x + w / 2, line - 14.5, p.name, { max: 13, lineHeight: 14, middle: true })}<text class="counter" x="${x + w / 2}" y="${line + 22}">${p.count}</text><path class="threshold" d="M${end + flow * 4} ${line - 18}V${line + 18}"/>${chevron(end + flow * 14, line, flow === 1 ? 0 : 180)}`,
    );
  }

  /** A circulation: the stock of its carriers where they are taken, and the ways on which they come back. */
  function stock(p) {
    const { x, y, ways } = layout.stocks[p.key];
    const w = p.total * 16 + 12;
    const carriers = Array.from({ length: p.total }, (_, i) =>
      i < p.available
        ? `<rect class="carrier" x="${x + 8 + i * 16}" y="${y - 6}" width="12" height="12" rx="3"/>`
        : `<circle class="junction" cx="${x + 14 + i * 16}" cy="${y}" r="1.5"/>`,
    );
    return group(
      p.key,
      'stock',
      `${ways.map((way) => `<path class="link way" d="${rounded(way, 8)}"/>${tip(way)}${head(way)}`).join('')}<rect class="store" x="${x}" y="${y - 13}" width="${w}" height="26" rx="6"/>${carriers.join('')}${text('caption', x + w / 2, y + 28, p.name, { max: 18, most: 1 })}`,
    );
  }

  const draw = (p) =>
    p.idiom === 'exit'
      ? exit(p)
      : p.idiom === 'circulation'
        ? stock(p)
        : p.idiom === 'occupancy'
          ? '' // drawn with its stations
          : p.busy !== undefined
            ? station(p)
            : belt(p);

  const { width, height } = layout;
  return `<svg class="plan" width="${width}" height="${height}" viewBox="${viewBox ?? `0 0 ${width} ${height}`}" role="img" aria-label="Fachsicht des Netzes ${esc(scene.id)}">
    <rect class="ground" x="12" y="12" width="${width - 24}" height="${height - 24}" rx="12"/>
    <text class="lane-name net-name" x="28" y="36">${esc(scene.id)}</text>
    ${layout.lanes.map((lane) => `<rect class="lane" x="${lane.x}" y="${lane.y}" width="${lane.w}" height="${lane.h}" rx="8"/>${named(lane.fragment) ? `<text class="lane-name" x="${lane.x + 12}" y="${lane.y + 18}">${esc(named(lane.fragment))}</text>` : ''}`).join('')}
    ${layout.frames.map((frame) => `<rect class="frame" x="${frame.x}" y="${frame.y}" width="${frame.w}" height="${frame.h}" rx="8"/>${named(frame.fragment) ? `<text class="lane-name" x="${frame.x + 12}" y="${frame.y + 18}">${esc(named(frame.fragment))}</text>` : ''}`).join('')}
    ${layout.routes.map((route) => `<path class="link${route.back ? ' back' : ''}" d="${rounded(route.points)}"/>${route.back ? tip(route.points) : ''}`).join('')}
    ${layout.paths.map((path) => `<path class="link" d="${rounded(path.points, 6)}"/>${head(path.points)}`).join('')}
    ${layout.forks.map(([x, y]) => `<circle class="junction" cx="${x}" cy="${y}" r="4"/>`).join('')}
    ${pictures.map(draw).join('')}
  </svg>`;
}
