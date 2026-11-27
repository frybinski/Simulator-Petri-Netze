// Design draft, comparison: a sorting hall (entry, scanner, sorter, three lanes with a gate each, loading),
// once in the picture language of the draft ("plan") and once as a variant closer to a hall ("hall").
// Everything the variant draws can be computed from the structure: a belt is the line of a sequence, a
// lane is a branch, the frame is the outline of the net. It adds no scenery and no second colour.
import { chevron, entry, exit, junction, object, route, slots, station, text, zone } from './draw.js';

const LANES = [
  ['Zone A', 'Tor 1', 9],
  ['Zone B', 'Tor 2', 0],
  ['Express', 'Tor Express', 1],
];

/** The scene in the picture language of the draft. */
function plan() {
  const y = 210;
  const ys = [100, 210, 320];
  return `<svg class="plan" viewBox="0 30 960 380" role="img" aria-label="Fachsicht des Netzes sortierung">
    ${route([
      [14, y],
      [556, y],
    ])}
    ${ys
      .map((ly) =>
        route([
          [556, y],
          [556, ly],
          [830, ly],
          [830, y],
        ]),
      )
      .join('')}
    ${route([
      [830, y],
      [930, y],
    ])}
    ${entry(28, y, { n: 2, label: 'Eingangspuffer' })}
    ${station(118, y, 'Scanner', { active: true, holding: true })}${slots(122, y + 32, 2, 1)}
    ${zone(250, y, { n: 1, label: 'Gescannt' })}
    ${station(334, y, 'Sortierer', { active: true, holding: true })}
    ${zone(466, y, { n: 1, label: 'Sortiert' })}${junction(556, y)}
    ${LANES.map(([name, gate, n], i) => `${zone(600, ys[i], { n, label: name })}${station(690, ys[i], gate, { active: i === 2, holding: i === 2 })}`).join('')}
    ${junction(830, y)}
    ${exit(858, y, { count: 447, label: 'Verladen' })}
  </svg>`;
}

/** A belt: the line of a sequence with a width, so that objects can queue on it. */
const belt = (x1, x2, y) =>
  `<rect class="belt" x="${x1}" y="${y - 11}" width="${x2 - x1}" height="22" rx="4"/>`;
const link = (points) => `<path class="belt-link" d="M${points.map((p) => p.join(' ')).join(' L')}"/>`;
/** Objects queue on a belt from its end backwards; beyond what fits, one object and the number. */
function queue(xEnd, y, n, room) {
  const fit = Math.floor(room / 15);
  if (n > fit)
    return `${object(xEnd - 12, y)}<text class="counter" x="${xEnd - 36}" y="${y + 5.5}">${n}</text>`;
  return Array.from({ length: n }, (_, i) => object(xEnd - 12 - i * 15, y)).join('');
}
const caption = (x, y, label) => text('caption', x, y + 30, label, { max: 20 });
/** A station with its fields inside: the objects in work sit in them. */
function work(x, y, label, { fields = 1, used = 0, w = 104 } = {}) {
  const cells = Array.from({ length: fields }, (_, i) => {
    const cx = x + w / 2 + (i - (fields - 1) / 2) * 24;
    return `<rect class="slot${i < used ? ' used' : ''}" x="${cx - 9}" y="${y - 1}" width="18" height="18" rx="4"/>${i < used ? object(cx, y + 8) : ''}`;
  });
  return `<g class="station${used > 0 ? ' active' : ''}"><rect class="box" x="${x}" y="${y - 32}" width="${w}" height="64" rx="8"/><text class="label" x="${x + w / 2}" y="${y - 12}">${label}</text>${cells.join('')}</g>`;
}

/** The same scene as a hall. */
function hall() {
  const y = 220;
  const ys = [100, 220, 340];
  return `<svg class="plan hall" viewBox="0 14 1180 400" role="img" aria-label="Fachsicht des Netzes sortierung">
    <rect class="ground" x="14" y="28" width="1152" height="372" rx="12"/>
    <text class="caption" style="text-anchor:start" x="32" y="54">Sortierung</text>
    ${ys.map((ly, i) => `<rect class="lane" x="684" y="${ly - 42}" width="342" height="78" rx="8"/><text class="lane-name" x="696" y="${ly - 24}">${LANES[i][0]}</text>`).join('')}
    ${link([
      [640, y],
      [662, y],
    ])}
    ${ys
      .map((ly) =>
        link([
          [662, y],
          [662, ly],
          [700, ly],
        ]),
      )
      .join('')}
    ${ys
      .map((ly) =>
        link([
          [1010, ly],
          [1046, ly],
          [1046, y],
        ]),
      )
      .join('')}
    ${link([
      [1046, y],
      [1070, y],
    ])}
    <path class="threshold" d="M44 ${y - 20}V${y + 20}"/>${chevron(32, y)}
    ${belt(48, 190, y)}${queue(190, y, 2, 130)}${caption(119, y, 'Eingangspuffer')}
    ${work(190, y, 'Scanner', { fields: 2, used: 1 })}
    ${belt(294, 420, y)}${queue(420, y, 1, 120)}${caption(357, y, 'Gescannt')}
    ${work(420, y, 'Sortierer', { used: 1 })}
    ${belt(524, 640, y)}${queue(640, y, 1, 110)}${caption(582, y, 'Sortiert')}
    <circle class="junction" cx="662" cy="${y}" r="4"/>
    ${LANES.map(([, gate, n], i) => `${belt(700, 906, ys[i])}${queue(906, ys[i], n, 200)}${work(906, ys[i], gate, { used: i === 2 ? 1 : 0 })}`).join('')}
    <circle class="junction" cx="1046" cy="${y}" r="4"/>
    <g class="station"><rect class="box" x="1070" y="${y - 32}" width="76" height="64" rx="8"/><text class="label" x="1108" y="${y - 12}">Verladen</text><text class="counter" x="1108" y="${y + 16}">447</text></g>
    <path class="threshold" d="M1146 ${y - 20}V${y + 20}"/>
  </svg>`;
}

export const sorting = (style) => (style === 'hall' ? hall() : plan());
