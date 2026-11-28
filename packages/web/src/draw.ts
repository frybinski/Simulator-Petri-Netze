// What both views draw with.
import type { Point } from './netlayout.ts';

/** Breaks a label into at most two lines; what does not fit ends in an ellipsis. */
export function lines(label: string, max: number): string[] {
  const out: string[] = [];
  for (const whole of label.split(' ')) {
    const word = whole.length > max ? `${whole.slice(0, max - 1)}…` : whole;
    const last = out.at(-1);
    if (last !== undefined && `${last} ${word}`.length <= max) out[out.length - 1] = `${last} ${word}`;
    else out.push(word);
  }
  return out.length > 2 ? [out[0], `${out[1]} …`] : out;
}

/** A line through points with rounded corners, as the path of an SVG. */
export function rounded(points: Point[], radius = 12): string {
  let d = `M${points[0][0]} ${points[0][1]}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i];
    const cut = ([ax, ay]: Point): Point => {
      const length = Math.hypot(ax - x, ay - y) || 1;
      const r = Math.min(radius, length / 2);
      return [x + ((ax - x) * r) / length, y + ((ay - y) * r) / length];
    };
    const [a, b] = [cut(points[i - 1]), cut(points[i + 1])];
    d += ` L${a[0]} ${a[1]} Q${x} ${y} ${b[0]} ${b[1]}`;
  }
  const end = points.at(-1) as Point;
  return `${d} L${end[0]} ${end[1]}`;
}
