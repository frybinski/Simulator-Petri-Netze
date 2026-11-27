// What both views of the design draft draw with: text in lines, rounded lines, arrow tips; and the shapes
// of the net view, as SVG text. The domain view is drawn in domain.js from its computed geometry.

export const esc = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** Breaks a text into lines of at most `max` characters; a longer word and what does not fit in `most` lines end in an ellipsis. */
function wrap(text, max, most = 2) {
  const lines = [];
  for (const whole of String(text).split(' ')) {
    const word = whole.length > max ? `${whole.slice(0, max - 1)}…` : whole;
    const last = lines.at(-1);
    if (last !== undefined && `${last} ${word}`.length <= max) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines.length > most ? [...lines.slice(0, most - 1), `${lines[most - 1]} …`] : lines;
}

/** Text in lines. `middle` centres the block on y, otherwise y is the first baseline. */
export function text(cls, x, y, content, { max = 14, lineHeight = 15, middle = false, start = false } = {}) {
  const lines = wrap(content, max);
  const first = middle ? y - ((lines.length - 1) * lineHeight) / 2 + 4.5 : y;
  const spans = lines.map((line, i) => `<tspan x="${x}" y="${first + i * lineHeight}">${esc(line)}</tspan>`);
  return `<text class="${cls}"${start ? ' style="text-anchor:start"' : ''}>${spans.join('')}</text>`;
}

/** A line through points with rounded corners. */
export function rounded(points, radius = 10) {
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
