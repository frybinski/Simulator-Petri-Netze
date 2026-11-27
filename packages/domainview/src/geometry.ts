import type { ElementReport, Fragment, StructureReport } from '@petri/structure';

export type Point = [x: number, y: number];

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The place of the picture of an element. A pass-through has no picture and no size, only its place on the line. */
export interface ElementBox extends Box {
  /** y of the line of the flow through the picture. */
  line: number;
  /** Where its objects are drawn: the middle of a zone, the start of a queue, the left edge of a station. */
  anchor: Point;
}

/** The geometry of the domain view (FA-82). It is computed from the structure report alone, never entered. */
export interface Layout {
  width: number;
  height: number;
  elements: Record<string, ElementBox>;
  /** The lines of the flow. `back` marks a return path, which runs from right to left. */
  routes: { points: Point[]; back: boolean }[];
  /** The points where lines part or meet at a place. */
  forks: Point[];
  /** The frames of areas. */
  frames: ({ fragment: string } & Box)[];
  /** The arcs directly inside an area, each with its direction. */
  paths: { source: string; target: string; points: Point[] }[];
  /** Per occupancy: where its fields start at each of its stations. */
  fields: Record<string, { station: string; x: number; y: number }[]>;
  /** Per circulation: its stock at the first station that takes a carrier, and the ways back to it. */
  stocks: Record<string, { x: number; y: number; ways: Point[][] }>;
}

/** Sizes of the pictures: station and zone (width, height), object and field (edge). */
export const SIZE = { station: [104, 48], zone: [56, 36], object: 10, field: 12 } as const;

const GAP = 24; // between two pictures on a line
const DOCK = 14; // between a picture and the point where lines part or meet
const PAD = 16; // between that point and the first picture of a corridor
const CORRIDOR = 16; // between two corridors
const CAPTION = 34; // room for two lines of text under a zone
const MARGIN = 40;

/** A part of the drawing: its width, its extent above and below the line, and how to place it. */
interface Block {
  w: number;
  up: number;
  down: number;
  emit(x: number, y: number): void;
}

type Item = string | Fragment;
const isFragment = (item: Item): item is Fragment => typeof item !== 'string';

export function layout(report: StructureReport): Layout {
  const out: Layout = {
    width: 0,
    height: 0,
    elements: {},
    routes: [],
    forks: [],
    frames: [],
    paths: [],
    fields: {},
    stocks: {},
  };
  const elements = new Map(report.elements.map((e) => [e.id, e]));
  const idiomOf = (id: string) => elements.get(id)?.idiom;
  const isPlace = (id: string) => elements.get(id)?.type === 'place';
  const occupancies = (station: string) =>
    report.elements.filter((e) => e.idiom === 'occupancy' && e.transitions?.includes(station));
  const stocksAt = (station: string) =>
    report.elements.filter((e) => e.idiom === 'circulation' && e.takenAt?.[0] === station);
  const line = (points: Point[], back = false) => out.routes.push({ points, back });

  /** The picture of one element. */
  function picture(id: string): Block {
    const idiom = idiomOf(id);
    if (idiom === 'pass-through' || idiom === undefined)
      return {
        w: 0,
        up: 0,
        down: 0,
        emit: (x, y) => {
          out.elements[id] = { x, y, w: 0, h: 0, line: y, anchor: [x, y] };
        },
      };
    if (!isPlace(id)) {
      const [w, h] = SIZE.station;
      const rows = occupancies(id);
      const stocks = stocksAt(id);
      return {
        w,
        up: h / 2,
        down: h / 2 + rows.length * 20 + stocks.length * 50,
        emit(x, y) {
          out.elements[id] = { x, y: y - h / 2, w, h, line: y, anchor: [x + 14, y] };
          rows.forEach((row, k) => {
            out.fields[row.id] = [
              ...(out.fields[row.id] ?? []),
              { station: id, x: x + 4, y: y + h / 2 + 8 + k * 20 },
            ];
          });
          stocks.forEach((stock, k) => {
            out.stocks[stock.id] = { x: x + 4, y: y + h / 2 + rows.length * 20 + 21 + k * 50, ways: [] };
          });
        },
      };
    }
    const [zw, zh] = SIZE.zone;
    // A branch has its point behind the zone, a merge has it in front and no zone: its objects queue on the line.
    const w = idiom === 'branch' ? zw + 22 : idiom === 'merge' ? zw + 16 : zw;
    return {
      w,
      up: zh / 2,
      down: zh / 2 + CAPTION,
      emit(x, y) {
        if (idiom === 'merge') {
          out.elements[id] = { x: x + 10, y: y - 10, w: zw + 6, h: 20, line: y, anchor: [x + 21, y] };
          out.forks.push([x, y]);
        } else {
          out.elements[id] = { x, y: y - zh / 2, w: zw, h: zh, line: y, anchor: [x + zw / 2, y] };
          if (idiom === 'branch') out.forks.push([x + w, y]);
        }
      },
    };
  }

  /** The distance between an element and the point where the lines of a fragment beside it part or meet. */
  const dock = (id: string, side: 'in' | 'out') =>
    idiomOf(id) === (side === 'out' ? 'branch' : 'merge') ? 0 : DOCK;

  /** Branches one below the other, each a corridor between the same two points (FA-82). */
  function corridors(branches: Block[]): Block {
    const w = Math.max(0, ...branches.map((b) => b.w)) + 2 * PAD;
    const ys: number[] = [];
    branches.forEach((b, i) => {
      ys.push(i === 0 ? 0 : ys[i - 1] + branches[i - 1].down + CORRIDOR + b.up);
    });
    return {
      w,
      up: branches[0]?.up ?? 0,
      down: branches.length > 0 ? ys[ys.length - 1] + branches[branches.length - 1].down : 0,
      emit(x, y) {
        branches.forEach((b, i) => {
          const by = y + ys[i];
          b.emit(x + PAD, by);
          line(
            i === 0
              ? [
                  [x, y],
                  [x + PAD, y],
                ]
              : [
                  [x, y],
                  [x, by],
                  [x + PAD, by],
                ],
          );
          line(
            i === 0
              ? [
                  [x + PAD + b.w, y],
                  [x + w, y],
                ]
              : [
                  [x + PAD + b.w, by],
                  [x + w, by],
                  [x + w, y],
                ],
          );
        });
      },
    };
  }

  /** A rest (FA-82): a frame, inside it the elements in layers from the entry on the left to the exit on the right. */
  function area(fragment: Fragment): Block {
    const inner = fragment.content.filter((item): item is string => !isFragment(item));
    // A loop that starts and ends at one element of the area stands in it like any other way.
    const inside = fragment.content
      .filter(isFragment)
      .flatMap((f) => (f.entry === f.exit ? f.content.filter(isFragment) : [f]));
    const frame = (block: Block): Block => ({
      w: block.w,
      up: block.up + 26,
      down: block.down + 10,
      emit(x, y) {
        block.emit(x, y);
        out.frames.push({
          fragment: fragment.id,
          x: x - 6,
          y: y - block.up - 26,
          w: block.w + 12,
          h: block.up + block.down + 36,
        });
      },
    });
    // Nothing but ways between the entry and the exit: corridors, as in a conflict or a split.
    if (inner.length === 0 && inside.every((f) => f.entry !== f.exit)) {
      const direct: Block[] = (fragment.arcs ?? []).map(() => ({ w: 0, up: 0, down: 0, emit: () => {} }));
      return frame(corridors([...inside.map((f) => sequence(f.content)), ...direct]));
    }

    const blocks = new Map<string, Block>([
      ...inner.map((id): [string, Block] => [id, picture(id)]),
      ...inside.map((f): [string, Block] => [f.id, isBranch(f) ? sequence(f.content) : sequence([f])]),
    ]);
    const connectors = inside.flatMap((f): [string, string][] => [
      [f.entry, f.id],
      [f.id, f.exit],
    ]);
    const edges = [...(fragment.arcs ?? []), ...connectors];
    // The layer of a node is its distance from the entry.
    const layer = new Map([[fragment.entry, 0]]);
    for (const queue = [fragment.entry]; queue.length > 0; ) {
      const node = queue.shift() as string;
      for (const [from, to] of edges)
        if (from === node && !layer.has(to)) {
          layer.set(to, (layer.get(node) ?? 0) + 1);
          queue.push(to);
        }
    }
    const columns = new Map<number, string[]>();
    for (const id of [...blocks.keys()].sort()) {
      const k = Math.max(1, layer.get(id) ?? 1);
      columns.set(k, [...(columns.get(k) ?? []), id]);
    }
    const at = new Map<string, Box & { line: number }>();
    let x = PAD + 8;
    let half = 0;
    for (const k of [...columns.keys()].sort((a, b) => a - b)) {
      const ids = columns.get(k) ?? [];
      const total =
        ids.reduce((sum, id) => sum + (blocks.get(id)?.up ?? 0) + (blocks.get(id)?.down ?? 0), 0) +
        CORRIDOR * (ids.length - 1);
      let y = -total / 2;
      for (const id of ids) {
        const block = blocks.get(id) as Block;
        at.set(id, { x, y, w: block.w, h: block.up + block.down, line: y + block.up });
        y += block.up + block.down + CORRIDOR;
      }
      x += Math.max(...ids.map((id) => blocks.get(id)?.w ?? 0)) + 40;
      half = Math.max(half, total / 2);
    }
    const w = x - 40 + PAD + 8;
    return frame({
      w,
      up: half,
      down: half,
      emit(x0, y0) {
        for (const [id, box] of at) blocks.get(id)?.emit(x0 + box.x, y0 + box.line);
        for (const [from, to] of edges) {
          const a = at.get(from);
          const b = at.get(to);
          const start: Point = a ? [x0 + a.x + a.w, y0 + a.line] : [from === fragment.exit ? x0 + w : x0, y0];
          const end: Point = b ? [x0 + b.x, y0 + b.line] : [to === fragment.entry ? x0 : x0 + w, y0];
          const middle = (start[0] + end[0]) / 2;
          const points: Point[] = [start, [middle, start[1]], [middle, end[1]], end];
          if (elements.has(from) && elements.has(to)) out.paths.push({ source: from, target: to, points });
          else line(points);
        }
      },
    });
  }

  const isBranch = (f: Fragment) => f.pattern === 'sequence' || f.pattern === 'loop';
  /** A fragment that stands in a line: the branches of a conflict or split, or an area. */
  const nested = (f: Fragment): Block =>
    f.pattern === 'rest'
      ? area(f)
      : corridors(
          f.content
            .filter(isFragment)
            .filter((b) => b.pattern !== 'loop')
            .map((b) => sequence(b.content)),
        );

  /** A sequence (FA-82): its items from left to right on one line; return paths run in corridors below it. */
  function sequence(content: Item[]): Block {
    interface Placed {
      x: number;
      block: Block;
      id?: string;
    }
    const placed: Placed[] = [];
    /** Return paths: between which x they run, below what, and their content. */
    const loops: { left: () => number; right: () => number; below: number; block: Block }[] = [];
    let x = 0;
    let up = 0;
    let down = 0;

    content.forEach((item, i) => {
      const next = content.slice(i + 1).find((other) => !isFragment(other) || other.entry !== other.exit);
      if (!isFragment(item)) {
        const block = picture(item);
        // Loops that start and end at this element run below it and may need more room than it has.
        const own = content
          .slice(i + 1, next === undefined ? undefined : content.indexOf(next, i + 1))
          .filter(isFragment);
        const branches = own
          .flatMap((f) => f.content.filter(isFragment))
          .map((b) => sequence([...b.content].reverse()));
        const reach = idiomOf(item) === 'branch' ? 0 : DOCK;
        const room = Math.max(0, ...branches.map((b) => b.w + 2 * PAD)) - (block.w + DOCK + reach);
        if (room > 0) x += room;
        const at = { x, block, id: item };
        placed.push(at);
        for (const branch of branches)
          loops.push({
            left: () => at.x - DOCK - Math.max(0, room),
            right: () => at.x + block.w + reach,
            below: block.down,
            block: branch,
          });
        x += block.w + (next === undefined ? 0 : isFragment(next) ? dock(item, 'out') : GAP);
      } else if (item.entry !== item.exit) {
        const block = nested(item);
        const at = { x, block };
        placed.push(at);
        // The return paths of a conflict leave at the point behind it and come back to the point in front of it.
        const before = content[i - 1];
        const left = placed.find((p) => p.id === before && idiomOf(before as string) === 'merge');
        const after = typeof next === 'string' ? next : undefined;
        for (const loop of item.content.filter(isFragment).filter((b) => b.pattern === 'loop')) {
          const branch = sequence([...loop.content].reverse());
          loops.push({
            left: () => left?.x ?? at.x,
            right: () => {
              const end = placed.find((p) => p.id === after && idiomOf(after as string) === 'branch');
              return end ? end.x + end.block.w : at.x + block.w;
            },
            below: Math.max(block.down, SIZE.zone[1] / 2 + CAPTION),
            block: branch,
          });
        }
        x += block.w + (next === undefined ? 0 : isFragment(next) ? GAP : dock(next, 'in'));
      }
    });
    for (const { block } of placed) {
      up = Math.max(up, block.up);
      down = Math.max(down, block.down);
    }
    // Return paths lie one below the other.
    const lanes = loops.map((loop) => {
      const y = Math.max(down, loop.below) + CORRIDOR + loop.block.up;
      down = y + loop.block.down;
      return y;
    });
    // A loop may be wider than what it runs under: the sequence then ends further right.
    const w = Math.max(x, ...loops.map((loop) => loop.left() + loop.block.w + 2 * PAD));

    return {
      w,
      up,
      down,
      emit(x0, y) {
        let from = x0;
        for (const { x: px, block, id } of placed) {
          block.emit(x0 + px, y);
          if (id === undefined) {
            // A fragment draws its own lines: the line of the sequence stops in front of it and goes on behind it.
            line([
              [from, y],
              [x0 + px, y],
            ]);
            from = x0 + px + block.w;
          }
        }
        line([
          [from, y],
          [x0 + w, y],
        ]);
        loops.forEach((loop, i) => {
          const [left, right] = [
            x0 + loop.left(),
            x0 + Math.max(loop.right(), loop.left() + loop.block.w + 2 * PAD),
          ];
          const ly = y + lanes[i];
          const start = left + (right - left - loop.block.w) / 2;
          loop.block.emit(start, ly);
          line(
            [
              [right, y],
              [right, ly],
              [start + loop.block.w, ly],
            ],
            true,
          );
          line(
            [
              [start, ly],
              [left, ly],
              [left, y],
            ],
            true,
          );
          for (const point of [left, right])
            if (!out.forks.some(([fx, fy]) => fx === point && fy === y)) out.forks.push([point, y]);
        });
      },
    };
  }

  const root = sequence(report.fragments.content);
  root.emit(MARGIN, MARGIN + root.up);
  out.width = root.w + 2 * MARGIN;
  out.height = root.up + root.down + 2 * MARGIN;

  // Circulation: a way of its own from every station that returns a carrier back to the stock, below everything.
  for (const element of report.elements.filter((e): e is ElementReport => e.id in out.stocks)) {
    const stock = out.stocks[element.id];
    for (const station of element.returnedAt ?? []) {
      const box = out.elements[station];
      if (!box) continue;
      const lane = out.height - MARGIN + 12;
      out.height += 12;
      const sx = box.x + box.w / 2;
      stock.ways.push([
        [sx, box.y + box.h],
        [sx, lane],
        [stock.x - 10, lane],
        [stock.x - 10, stock.y],
        [stock.x, stock.y],
      ]);
    }
  }
  return out;
}
