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
  /** Where its objects are drawn. A belt: its end, from which they queue against the flow. Otherwise the middle. */
  anchor: Point;
  /** 1: the flow runs from left to right here. -1: from right to left, on a return path. */
  flow: 1 | -1;
}

/**
 * The geometry of the domain view (FA-82). It is computed, never entered: from the structure report, and
 * from how far the pictures of stations and exits rise above their footprints, which a language decides.
 */
export interface Layout {
  width: number;
  height: number;
  elements: Record<string, ElementBox>;
  /** The lines between pictures, each in the direction of the flow. `back` marks a return path. */
  routes: { points: Point[]; back: boolean }[];
  /** The points where lines part or meet at a place. */
  forks: Point[];
  /** The lanes of the branches of a conflict or split, by the id of the branch. */
  lanes: ({ fragment: string } & Box)[];
  /** The frames of areas. */
  frames: ({ fragment: string } & Box)[];
  /** The arcs directly inside an area, each with its direction. */
  paths: { source: string; target: string; points: Point[] }[];
  /** Per occupancy: the upper left corner of each of its fields, in front of each of its stations. */
  fields: Record<string, { station: string; cells: Point[] }[]>;
  /** Per circulation: its stock at the first station that takes a carrier, and the ways back to it. */
  stocks: Record<string, { x: number; y: number; ways: Point[][] }>;
}

/**
 * Sizes of the pictures on the floor: the footprint of a station and of an exit, a belt (a place where
 * objects wait) as width and depth; object and field as edge.
 */
export const SIZE = { station: [124, 76], belt: [96, 26], exit: [124, 76], object: 12, field: 16 } as const;
/** How high the surface of a belt lies above the floor: its objects are drawn that much above its line. */
export const LIFT = 14;

const DOCK = 16; // between a picture and the point where lines part or meet
const PAD = 16; // between that point and the first picture of a corridor
const CORRIDOR = 14; // between two corridors
const LANE = 10; // between a branch and the edge of its lane
const LANE_HEAD = 16; // room for the name of a lane
const CAPTION = 34; // room for two lines of text under a belt
const NAMES = 18; // room for the names of the capacities of a station, in one line
const NAME = 32; // room for the name under a footprint, in two lines
const MARGIN = 40;
const HEAD = 64; // room for the back wall of the hall above everything
const PER_ROW = 4; // fields in one row of a station

/** A part of the drawing: its width, its extent above and below the line, and how to place it. */
interface Block {
  w: number;
  up: number;
  down: number;
  emit(x: number, y: number): void;
}

type Flow = 1 | -1;
type Item = string | Fragment;
const isFragment = (item: Item): item is Fragment => typeof item !== 'string';

export function layout(report: StructureReport, rise: Record<string, number> = {}): Layout {
  const out: Layout = {
    width: 0,
    height: 0,
    elements: {},
    routes: [],
    forks: [],
    lanes: [],
    frames: [],
    paths: [],
    fields: {},
    stocks: {},
  };
  const elements = new Map(report.elements.map((e) => [e.id, e]));
  const idiomOf = (id: string) => elements.get(id)?.idiom;
  const occupancies = (station: string) =>
    report.elements.filter((e) => e.idiom === 'occupancy' && e.transitions?.includes(station));
  const stocksAt = (station: string) =>
    report.elements.filter((e) => e.idiom === 'circulation' && e.takenAt?.[0] === station);
  const line = (points: Point[], back = false) => out.routes.push({ points, back });
  const fork = (x: number, y: number) => {
    if (!out.forks.some(([fx, fy]) => fx === x && fy === y)) out.forks.push([x, y]);
  };

  /** On which side of its picture a branch or merge has its point: a branch behind its belt, a merge in front. */
  const forkSide = (id: string, flow: Flow): 'left' | 'right' | undefined => {
    const idiom = idiomOf(id);
    if (idiom === 'branch') return flow === 1 ? 'right' : 'left';
    return idiom === 'merge' ? (flow === 1 ? 'left' : 'right') : undefined;
  };

  /** The picture of one element. */
  function picture(id: string, flow: Flow): Block {
    const element = elements.get(id);
    if (!element || element.idiom === 'pass-through')
      return {
        w: 0,
        up: 0,
        down: 0,
        emit: (x, y) => {
          out.elements[id] = { x, y, w: 0, h: 0, line: y, anchor: [x, y], flow };
        },
      };
    if (element.type === 'transition') {
      const [w, h] = SIZE.station;
      // The fields of its capacities lie in front of its footprint, four in a row; under them its name.
      const capacities = occupancies(id);
      const rows = capacities.map((c) => Math.max(1, Math.ceil((c.initialTokens ?? 0) / PER_ROW)));
      const fields = capacities.length > 0 ? rows.reduce((sum, n) => sum + n, 0) * 22 + 4 : 0;
      const names = capacities.length > 0 ? NAMES : 0;
      const stocks = stocksAt(id);
      return {
        w,
        up: h / 2 + (rise[id] ?? 0),
        down: h / 2 + fields + NAME + names + stocks.length * 50,
        emit(x, y) {
          out.elements[id] = { x, y: y - h / 2, w, h, line: y, anchor: [x + w / 2, y + 24], flow };
          let row = 0;
          capacities.forEach((capacity, k) => {
            const n = capacity.initialTokens ?? 0;
            const cells = Array.from({ length: n }, (_, i): Point => {
              const inRow = Math.min(PER_ROW, n - Math.floor(i / PER_ROW) * PER_ROW);
              return [
                x + w / 2 - (inRow * 20 - 4) / 2 + (i % PER_ROW) * 20,
                y + h / 2 + 6 + (row + Math.floor(i / PER_ROW)) * 22,
              ];
            });
            out.fields[capacity.id] = [...(out.fields[capacity.id] ?? []), { station: id, cells }];
            row += rows[k];
          });
          stocks.forEach((stock, k) => {
            out.stocks[stock.id] = {
              x: x + 4,
              y: y + h / 2 + fields + NAME + names + 21 + k * 50,
              ways: [],
            };
          });
        },
      };
    }
    if (element.idiom === 'exit') {
      const [w, h] = SIZE.exit;
      return {
        w,
        up: h / 2 + (rise[id] ?? 0),
        down: h / 2 + NAME,
        emit(x, y) {
          out.elements[id] = { x, y: y - h / 2, w, h, line: y, anchor: [x + w / 2, y + 24], flow };
        },
      };
    }
    // A place of the case flow is a belt: its objects queue on it from its end, against the flow.
    const [bw, bh] = SIZE.belt;
    const side = forkSide(id, flow);
    const w = bw + (side ? 22 : 0);
    return {
      w,
      up: bh / 2 + LIFT,
      down: bh / 2 + CAPTION,
      emit(x, y) {
        const bx = side === 'left' ? x + 22 : x;
        out.elements[id] = {
          x: bx,
          y: y - bh / 2,
          w: bw,
          h: bh,
          line: y,
          anchor: [flow === 1 ? bx + bw : bx, y],
          flow,
        };
        if (side) fork(side === 'left' ? x : x + w, y);
      },
    };
  }

  /** Branches one above the other, each a corridor between the same two points, the middle one on the line (FA-82). */
  function corridors(branches: { block: Block; fragment?: Fragment }[]): Block {
    if (branches.length === 0)
      return {
        w: 2 * PAD,
        up: 0,
        down: 0,
        emit: (x, y) =>
          line([
            [x, y],
            [x + 2 * PAD, y],
          ]),
      };
    const head = (b: (typeof branches)[number]) => (b.fragment ? LANE + LANE_HEAD : 0);
    const foot = (b: (typeof branches)[number]) => (b.fragment ? LANE : 0);
    const w = Math.max(...branches.map((b) => b.block.w)) + 2 * PAD;
    const ys: number[] = [];
    let cursor = 0;
    for (const b of branches) {
      ys.push(cursor + head(b) + b.block.up);
      cursor += head(b) + b.block.up + b.block.down + foot(b) + CORRIDOR;
    }
    const middle = ys[Math.floor((branches.length - 1) / 2)];
    return {
      w,
      up: middle,
      down: cursor - CORRIDOR - middle,
      emit(x, y) {
        branches.forEach((b, i) => {
          const by = y - middle + ys[i];
          b.block.emit(x + PAD, by);
          line(
            by === y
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
            by === y
              ? [
                  [x + PAD + b.block.w, y],
                  [x + w, y],
                ]
              : [
                  [x + PAD + b.block.w, by],
                  [x + w, by],
                  [x + w, y],
                ],
          );
          if (b.fragment)
            out.lanes.push({
              fragment: b.fragment.id,
              x: x + PAD - LANE,
              y: by - b.block.up - head(b),
              w: Math.max(b.block.w, w - 2 * PAD) + 2 * LANE,
              h: head(b) + b.block.up + b.block.down + foot(b),
            });
        });
      },
    };
  }

  const isBranch = (f: Fragment) => f.pattern === 'sequence' || f.pattern === 'loop';

  /**
   * A rest (FA-82): a frame, inside it the elements in layers from the entry on the left to the exit on the right.
   *
   * shortcut: an area on a return path is still drawn from left to right, so its ways in and out cross it;
   * mirror its layers when nets with an area inside a loop show up.
   */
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
      const direct = (fragment.arcs ?? []).map(() => ({ block: { w: 0, up: 0, down: 0, emit: () => {} } }));
      return frame(corridors([...inside.map((f) => ({ block: sequence(f.content, 1) })), ...direct]));
    }

    const blocks = new Map<string, Block>([
      ...inner.map((id): [string, Block] => [id, picture(id, 1)]),
      ...inside.map((f): [string, Block] => [f.id, sequence(isBranch(f) ? f.content : [f], 1)]),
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
      const size = (id: string) => (blocks.get(id)?.up ?? 0) + (blocks.get(id)?.down ?? 0);
      const total = ids.reduce((sum, id) => sum + size(id), 0) + CORRIDOR * (ids.length - 1);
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

  /** A fragment that stands in a line: the branches of a conflict or split in lanes, or an area. */
  const nested = (f: Fragment, flow: Flow): Block => (f.pattern === 'rest' ? area(f) : forward(f, flow));
  /** The ways forward through a conflict or split. A lane marks a branch only where there is more than one. */
  function forward(f: Fragment, flow: Flow): Block {
    const branches = f.content.filter(isFragment).filter((b) => b.pattern !== 'loop');
    return corridors(
      branches.map((b) => ({
        block: sequence(b.content, flow),
        fragment: branches.length > 1 ? b : undefined,
      })),
    );
  }

  /**
   * A sequence (FA-82): its items one after the other on one line, from left to right, on a return path
   * from right to left. Return paths run in corridors below it, against its flow.
   */
  function sequence(content: Item[], flow: Flow): Block {
    type Entry = { id: string; own: Fragment[] } | { fragment: Fragment };
    const entries: Entry[] = [];
    for (const item of content) {
      const last = entries.at(-1);
      if (!isFragment(item)) entries.push({ id: item, own: [] });
      else if (item.entry !== item.exit) entries.push({ fragment: item });
      // A loop that starts and ends at one element belongs to that element.
      else if (last && 'id' in last) last.own.push(item);
    }
    if (flow === -1) entries.reverse();

    interface Placed {
      x: number;
      block: Block;
      id?: string;
    }
    const placed: Placed[] = [];
    /** Return paths: between which x they run, below what, and their content. */
    const loops: { left: () => number; right: () => number; below: number; block: Block }[] = [];
    const against = (flow === 1 ? -1 : 1) as Flow;
    let x = 0;

    entries.forEach((entry, i) => {
      const next = entries[i + 1];
      if ('id' in entry) {
        const block = picture(entry.id, flow);
        const side = forkSide(entry.id, flow);
        const branches = entry.own
          .flatMap((f) => f.content.filter(isFragment))
          .map((b) => sequence(b.content, against));
        // Its own loops leave and come back at points beside it; they may need more room than it has.
        const [before, after] =
          branches.length === 0 ? [0, 0] : [side === 'left' ? 0 : DOCK, side === 'right' ? 0 : DOCK];
        const room = Math.max(0, ...branches.map((b) => b.w + 2 * PAD)) - (block.w + before + after);
        x += before + Math.max(0, room);
        const at = { x, block, id: entry.id };
        placed.push(at);
        for (const branch of branches)
          loops.push({
            left: () => at.x - before - Math.max(0, room),
            right: () => at.x + block.w + after,
            below: block.down,
            block: branch,
          });
        x += block.w + after;
        if (next && 'fragment' in next) x += side === 'right' ? 0 : DOCK;
        // Pictures stand side by side. A point where lines part or meet, and an exit, keep their distance.
        else if (
          next &&
          (side === 'right' || forkSide(next.id, flow) === 'left' || idiomOf(next.id) === 'exit')
        )
          x += DOCK;
      } else {
        const block = nested(entry.fragment, flow);
        const at = { x, block };
        placed.push(at);
        // The return paths of a conflict leave at the point behind it and come back to the point in front of it.
        const beside = (other: Entry | undefined, side: 'left' | 'right') =>
          other && 'id' in other && forkSide(other.id, flow) === side ? other.id : undefined;
        const [leftId, rightId] = [beside(entries[i - 1], 'left'), beside(next, 'right')];
        const left = placed.find((p) => p.id !== undefined && p.id === leftId);
        for (const loop of entry.fragment.content.filter(isFragment).filter((b) => b.pattern === 'loop'))
          loops.push({
            left: () => left?.x ?? at.x,
            right: () => {
              const end = placed.find((p) => p.id !== undefined && p.id === rightId);
              return end ? end.x + end.block.w : at.x + block.w;
            },
            below: Math.max(block.down, SIZE.belt[1] / 2 + CAPTION),
            block: sequence(loop.content, against),
          });
        x += block.w;
        if (next && 'id' in next) x += forkSide(next.id, flow) === 'left' ? 0 : DOCK;
      }
    });

    let up = 0;
    let down = 0;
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
        const segments: Point[][] = [];
        let from = x0;
        for (const { x: px, block, id } of placed) {
          block.emit(x0 + px, y);
          if (id === undefined) {
            // A fragment draws its own lines: the line of the sequence stops in front of it and goes on behind it.
            segments.push([
              [from, y],
              [x0 + px, y],
            ]);
            from = x0 + px + block.w;
          }
        }
        segments.push([
          [from, y],
          [x0 + w, y],
        ]);
        for (const segment of segments) line(flow === 1 ? segment : [...segment].reverse());
        loops.forEach((loop, i) => {
          const [left, right] = [
            x0 + loop.left(),
            x0 + Math.max(loop.right(), loop.left() + loop.block.w + 2 * PAD),
          ];
          const ly = y + lanes[i];
          const start = left + (right - left - loop.block.w) / 2;
          loop.block.emit(start, ly);
          // The way out lies behind the loop in the direction of the flow, the way back in front of it.
          const out1: Point[] = [
            [right, y],
            [right, ly],
            [start + loop.block.w, ly],
          ];
          const out2: Point[] = [
            [start, ly],
            [left, ly],
            [left, y],
          ];
          if (flow === 1) {
            line(out1, true);
            line(out2, true);
          } else {
            line([...out2].reverse(), true);
            line([...out1].reverse(), true);
          }
          fork(left, y);
          fork(right, y);
        });
      },
    };
  }

  const root = sequence(report.fragments.content, 1);
  root.emit(MARGIN, MARGIN + HEAD + root.up);
  out.width = root.w + 2 * MARGIN;
  out.height = root.up + root.down + 2 * MARGIN + HEAD;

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
