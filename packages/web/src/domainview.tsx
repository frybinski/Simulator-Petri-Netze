import {
  animate,
  type Decor,
  type Domain,
  domainView,
  type Language,
  OVERFLOW,
  type Picture,
  type PictureNode,
  view,
} from '@petri/domainview';
import type { Net } from '@petri/model';
import { IDIOMS } from '@petri/structure';
import { createElement, type ReactNode } from 'react';
import Type from 'typebox';
import { lines, rounded } from './draw.ts';
import type { Point } from './netlayout.ts';
import { type ViewProps, views } from './views.ts';

/** From one object to the next on a belt. */
const PITCH = 16;

const cache = new WeakMap<
  Net,
  { language?: Language; mapping: unknown; result: ReturnType<typeof domainView> }
>();

/** The domain view of a net under a language and a mapping, or why it has none. Computed once per input. */
export function domainFor(net: Net, language?: Language, mapping?: unknown): ReturnType<typeof domainView> {
  const known = cache.get(net);
  if (known && known.language === language && known.mapping === mapping) return known.result;
  const result = domainView(net, language, mapping);
  cache.set(net, { language, mapping, result });
  return result;
}

const camel = (name: string) => name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
const attributes = (node: PictureNode) =>
  Object.fromEntries(Object.entries(node.attributes).map(([name, value]) => [camel(name), value]));
const shape = (node: PictureNode, key: number): ReactNode =>
  createElement(node.tag, { key, ...attributes(node) }, ...node.children.map(shape));

/**
 * The picture a type of a language brings, in a square with its middle at (x, y). Drawn from its checked
 * shapes (H51), never from the text of the file.
 */
const Shapes = ({
  node,
  x,
  y,
  size,
  className,
}: {
  node: PictureNode;
  x: number;
  y: number;
  size: number;
  className: string;
}) =>
  createElement(
    'svg',
    { ...attributes(node), className, x: x - size / 2, y: y - size / 2, width: size, height: size },
    ...node.children.map(shape),
  );

const chevron = (x: number, y: number, angle: number, key?: string) => (
  <path
    key={key}
    className="chevron"
    d="M-3 -4 L2 0 L-3 4"
    transform={`translate(${x} ${y}) rotate(${angle})`}
  />
);
/** An arrow tip in the middle of the longest stretch of a line, and one at its end. */
function tip(points: Point[]): ReactNode {
  let best = [points[0], points[1]];
  const length = ([a, b]: Point[]) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  for (let i = 1; i < points.length - 1; i++)
    if (length([points[i], points[i + 1]]) > length(best)) best = [points[i], points[i + 1]];
  const [[ax, ay], [bx, by]] = best;
  return chevron((ax + bx) / 2, (ay + by) / 2, (Math.atan2(by - ay, bx - ax) * 180) / Math.PI);
}
function head(points: Point[]): ReactNode {
  const [[ax, ay], [bx, by]] = points.slice(-2);
  const angle = Math.atan2(by - ay, bx - ax);
  return chevron(bx - 4 * Math.cos(angle), by - 4 * Math.sin(angle), (angle * 180) / Math.PI);
}
const label = (className: string, x: number, y: number, text: string, max: number, middle = false) => {
  const rows = lines(text, max);
  const first = middle ? y - ((rows.length - 1) * 14) / 2 + 4.5 : y;
  return (
    <text className={className}>
      {rows.map((row, i) => (
        <tspan key={row} x={x} y={first + i * 14}>
          {row}
        </tspan>
      ))}
    </text>
  );
};

/** The sign of a state, so that it does not hang on its colour alone: a small shape in a round badge. */
const SIGNS: Record<NonNullable<Picture['state']>, string> = {
  working: 'M-2 -3.2L3.2 0L-2 3.2Z',
  waiting: 'M-2 -3V3M2 -3V3',
  crowded: 'M0 -3.6V0.6M0 3.3v.2',
  stuck: 'M-2.6 -2.6L2.6 2.6M2.6 -2.6L-2.6 2.6',
};

/** The domain a view draws: of the net that a proposed change would give, if that has one (FA-105). */
function shownDomain({ state, preview }: ViewProps): { domain: Domain; changed: boolean; net: Net } {
  const current = state.net as Net;
  const after = preview && domainFor(preview.net, state.language, state.mapping).domain;
  return after
    ? { domain: after, changed: true, net: preview.net }
    : {
        domain: domainFor(current, state.language, state.mapping).domain as Domain,
        changed: false,
        net: current,
      };
}

/** What a picture is and shows, in words: the line of the text alternative and the name read out. */
function inWords(domain: Domain, p: Picture, { lang, t }: ViewProps): string {
  const kind =
    domain.language.types.find((type) => type.id === p.type)?.singular ??
    IDIOMS.find((idiom) => idiom.id === p.idiom)?.names[lang] ??
    p.idiom;
  if (p.count !== undefined) return `${kind} ${p.name}: ${t.left(p.count)}`;
  if (p.available !== undefined)
    return `${kind} ${p.name}: ${(p.idiom === 'occupancy' ? t.free : t.inStock)(p.available, p.total ?? 0)}`;
  // A station says what it does; a belt says how many wait, and whether that is a jam.
  if (p.busy !== undefined)
    return `${kind} ${p.name}: ${p.state && p.state !== 'working' ? t.states[p.state] : t.working(p.busy)}`;
  return `${kind} ${p.name}: ${t.objects(p.objects ?? 0)}${p.state ? `, ${t.states[p.state]}` : ''}`;
}

/** Scenery of the mapping: floor and furniture around the process. It is not part of the net and takes no clicks. */
function scenery(item: Decor, key: number): ReactNode {
  if (item.kind === 'label')
    return (
      <text key={key} className="decor-label" x={item.at[0]} y={item.at[1]}>
        {item.text}
      </text>
    );
  if (item.kind === 'scale') {
    const [x, y] = item.at;
    return (
      <g key={key} className="decor">
        <path className="scale" d={`M${x} ${y - 5}V${y}H${x + item.length}V${y - 5}`} />
        <text className="caption" x={x + item.length / 2} y={y - 8}>
          {item.text}
        </text>
      </g>
    );
  }
  const [x, y, w, h] = item.box;
  if (item.kind === 'zone')
    return (
      <g key={key} className="decor">
        <rect className="zone" x={x} y={y} width={w} height={h} rx={6} />
        {item.name && (
          <text className="lane-name" x={x + 10} y={y + 16}>
            {item.name}
          </text>
        )}
      </g>
    );
  // Furniture: a block with compartments, as shelves look from above.
  const parts = Math.max(1, Math.round(w / 38));
  return (
    <g key={key} className="decor">
      {item.name && <title>{item.name}</title>}
      <rect className="furniture" x={x} y={y} width={w} height={h} rx={3} />
      <path
        className="furniture-lines"
        d={Array.from({ length: parts - 1 }, (_, i) => `M${x + ((i + 1) * w) / parts} ${y}v${h}`).join('')}
      />
    </g>
  );
}

function draw(props: ViewProps) {
  const { state, shown, moving, preview, t, send } = props;
  const { domain, changed, net } = shownDomain(props);
  const { layout, bounds } = domain;
  const pictures = view(domain, shown);
  const byKey = Object.fromEntries(pictures.map((p) => [p.key, p]));
  const selected = new Set(state.selection);
  const typeOf = (id: string | undefined) => domain.language.types.find((type) => type.id === id);
  /** A fragment shows its name only if the mapping gives it one. */
  const named = (key: string) =>
    domain.entries[key]?.origin !== 'default' ? domain.entries[key]?.name : undefined;
  const mark = (key: string) =>
    !changed
      ? ''
      : preview?.added.includes(key)
        ? ' added'
        : preview?.changed.includes(key)
          ? ' changed'
          : '';

  /** The picture of a type: its checked shapes, or its emoji as the device draws it. */
  const sign = (type: string | undefined, x: number, y: number, size: number, className: string) => {
    const found = typeOf(type);
    if (found?.shapes) return <Shapes node={found.shapes} x={x} y={y} size={size} className={className} />;
    return found?.emoji ? (
      <text className="emoji" x={x} y={y} style={{ fontSize: size * 0.85 }}>
        {found.emoji}
      </text>
    ) : null;
  };
  /** An object: as its type says, otherwise a small box. */
  const object = (x: number, y: number, shows: string | undefined, key?: string | number, more = '') => {
    const type = typeOf(shows);
    if (type?.shapes)
      return (
        <Shapes key={key} node={type.shapes} x={x} y={y} size={15} className={`object-picture ${more}`} />
      );
    if (type?.emoji)
      return (
        <text key={key} className={`emoji ${more}`} x={x} y={y} style={{ fontSize: 13 }}>
          {type.emoji}
        </text>
      );
    return (
      <g key={key} className={`object ${more}`}>
        <rect x={x - 6} y={y - 6} width={12} height={12} rx={2.5} />
        <path className="tape" d={`M${x - 6} ${y - 1.5}H${x + 6}`} />
      </g>
    );
  };
  const badge = (p: Picture, cx: number, cy: number) =>
    p.state && (
      <g className={`badge ${p.state}`}>
        <title>{t.states[p.state]}</title>
        <circle cx={cx} cy={cy} r={7} />
        <path d={SIGNS[p.state]} transform={`translate(${cx} ${cy})`} />
      </g>
    );

  // The animation (FA-92): what moves in the bundle that is shown in its middle.
  const motions = moving ? animate(domain, moving).motions : [];
  const isStation = (key: string | undefined) => key !== undefined && byKey[key]?.busy !== undefined;
  const arriving = new Set(motions.flatMap((m) => (m.kind === 'move' && isStation(m.to) ? [m.to] : [])));
  const leaving = new Set(motions.flatMap((m) => (m.kind === 'move' && isStation(m.from) ? [m.from] : [])));
  const appeared = new Map(motions.flatMap((m) => (m.kind === 'appear' && m.to ? [[m.to, m.count]] : [])));

  /** A picture as a control: a click or key selects its element of the net (FA-96). */
  const picture = (p: Picture, className: string, content: ReactNode, key = p.key) => {
    const toggle = () => send('select', { elements: selected.has(p.key) ? [] : [p.key] });
    const { x, y, w } = p.box;
    const kind = mark(p.key).trim();
    return (
      // biome-ignore lint/a11y/useSemanticElements: an SVG has no button element
      <g
        key={key}
        className={`${className}${selected.has(p.key) ? ' selected' : ''}${mark(p.key)}`}
        role="button"
        tabIndex={0}
        aria-pressed={selected.has(p.key)}
        aria-label={inWords(domain, p, props)}
        onClick={toggle}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault();
          toggle();
        }}
      >
        {content}
        {kind && (
          <text className="sign" x={x + w + 2} y={y - 2}>
            <title>{t[kind as 'added' | 'changed']}</title>
            {kind === 'added' ? '+' : '~'}
          </text>
        )}
      </g>
    );
  };

  /** A belt: a conveyor on which objects wait, queued from its end against the flow. */
  function belt(p: Picture) {
    const { x, y, w, h, line, anchor, flow } = p.box;
    const n = p.objects ?? 0;
    const first = anchor[0] - flow * 12;
    const fresh = appeared.get(p.key) ?? 0;
    return picture(
      p,
      // `queue`, not `waiting`: that word names a state of a station.
      `queue${p.state ? ` ${p.state}` : ''}`,
      <>
        <rect className="belt" x={x} y={y} width={w} height={h} rx={4} />
        <path
          className="belt-ticks"
          d={Array.from(
            { length: Math.floor(w / 8) - 1 },
            (_, i) => `M${x + 8 * (i + 1)} ${y + 4}V${y + h - 4}`,
          ).join('')}
        />
        {n >= OVERFLOW.belt ? (
          <>
            {object(first, line, p.shows, 'first', fresh > 0 ? 'new' : '')}
            <text className="counter" x={anchor[0] - flow * 36} y={line + 5.5}>
              {n}
            </text>
          </>
        ) : (
          Array.from({ length: n }, (_, i) =>
            object(first - flow * i * PITCH, line, p.shows, i, i >= n - fresh ? 'new' : ''),
          )
        )}
        {sign(p.type, x + w / 2, y - 12, 16, 'type-picture')}
        {label('caption', x + w / 2, y + h + 15, p.name, 16)}
        {badge(p, flow === 1 ? x + 12 : x + w - 12, y - 3)}
      </>,
    );
  }

  /** The fields of the capacities of a station, by station. */
  const cellsAt: Record<string, { capacity: string; cells: Point[] }[]> = {};
  for (const [capacity, stations] of Object.entries(layout.fields))
    for (const { station, cells } of stations)
      cellsAt[station] = [...(cellsAt[station] ?? []), { capacity, cells }];
  const used = (capacity: string) => (byKey[capacity]?.total ?? 0) - (byKey[capacity]?.available ?? 0);

  const pictured = (type: string) => typeOf(type)?.shapes !== undefined || typeOf(type)?.emoji !== undefined;
  /**
   * A station whose type has a picture is that picture: large, with its name under the box. Only where
   * nothing else stands under or in the box: no fields of an occupancy, no stock of a circulation.
   */
  const big = (p: Picture) =>
    p.busy !== undefined &&
    pictured(p.type) &&
    cellsAt[p.key] === undefined &&
    !Object.values(layout.stocks).some((stock) => stock.x === p.box.x + 4 && stock.y > p.box.y);
  /** Where a station holds what it works on: under its large picture, otherwise in its lower half. */
  const seat = (p: Picture): Point => [p.box.anchor[0], p.box.anchor[1] + (big(p) ? 8 : 0)];

  /** A station: its name on top; its fields and what it works on are drawn over it. Its colour is its state. */
  function station(p: Picture) {
    const { x, y, w, h, line, flow } = p.box;
    const own = cellsAt[p.key] ?? [];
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
    const typed = pictured(p.type);
    const names = own.map(({ capacity }) => byKey[capacity]?.name).join(' · ');
    return picture(
      p,
      `station${p.state ? ` ${p.state}` : ''}`,
      <>
        <rect className="box" x={x} y={y} width={w} height={h} rx={8} />
        {side !== undefined && <rect className="comb" x={side - 3} y={y} width={6} height={h} rx={2} />}
        {big(p) ? (
          <>
            {sign(p.type, x + w / 2, line - 7, 38, 'type-picture')}
            {/* One line: under a station there is room for no more (the plan knows no names). */}
            <text className="name" x={x + w / 2} y={y + h + 13}>
              {p.name.length > 16 ? `${p.name.slice(0, 15)}…` : p.name}
            </text>
          </>
        ) : (
          <>
            {sign(p.type, x + 21, line - 12, 28, 'type-picture')}
            {label('label', x + w / 2 + (typed ? 17 : 0), line - 14.5, p.name, typed ? 9 : 12, true)}
          </>
        )}
        {names && label('caption', x + w / 2, y + h + 13, names, 18)}
        {badge(p, x + w - 3, y + 3)}
      </>,
    );
  }

  /** The fields of an occupancy, in each of its stations: used ones are marked. */
  const fields = (p: Picture) =>
    (layout.fields[p.key] ?? []).map(({ station: at, cells }) =>
      picture(
        p,
        'fields',
        cells.map(([cx, cy], i) => (
          <rect
            key={`${cx} ${cy}`}
            className={`slot${i < used(p.key) ? ' used' : ''}`}
            x={cx}
            y={cy}
            width={16}
            height={16}
            rx={4}
          />
        )),
        `${p.key} ${at}`,
      ),
    );

  /**
   * What a station works on: in its used fields, without fields in its middle. In the bundle that is
   * animated the objects come in during its first half and leave during its second.
   */
  function work(p: Picture) {
    const busy = p.busy ?? 0;
    if (busy === 0 || (arriving.has(p.key) && leaving.has(p.key))) return null;
    const phase = arriving.has(p.key) ? 'arrive' : leaving.has(p.key) ? 'leave' : '';
    const [ax, ay] = seat(p);
    const places = (cellsAt[p.key] ?? []).flatMap(({ capacity, cells }) => cells.slice(0, used(capacity)));
    return (
      <g key={p.key} className={`work ${phase}`}>
        {places.length > 0 ? (
          places.slice(0, busy).map(([cx, cy]) => object(cx + 8, cy + 8, p.shows, `${cx} ${cy}`))
        ) : busy >= OVERFLOW.station ? (
          <>
            {object(ax - 12, ay, p.shows)}
            <text className="counter" x={ax + 10} y={ay + 5.5}>
              {busy}
            </text>
          </>
        ) : (
          Array.from({ length: busy }, (_, i) => object(ax + (i - (busy - 1) / 2) * PITCH, ay, p.shows, i))
        )}
      </g>
    );
  }

  /** An exit: a dock at the wall of the hall, with the number of objects that have left through it. */
  function exit(p: Picture) {
    const { x, y, w, h, line } = p.box;
    const typed = pictured(p.type);
    return picture(
      p,
      'exit',
      <>
        <rect className="dock" x={x} y={y} width={w} height={h} rx={8} />
        {label('label', x + w / 2, line - 14.5, p.name, 13, true)}
        {sign(p.type, x + w / 2 - 18, line + 15, 28, 'type-picture')}
        <text className="counter" x={x + w / 2 + (typed ? 16 : 0)} y={line + 22}>
          {p.count}
        </text>
      </>,
    );
  }

  /** A circulation: the stock of its carriers where they are taken, and the ways on which they come back. */
  function stock(p: Picture) {
    const { x, y, ways } = layout.stocks[p.key];
    const total = p.total ?? 0;
    const w = total * 16 + 12;
    return picture(
      p,
      'stock',
      <>
        {ways.map((way) => (
          <g key={way.join(' ')}>
            <path className="link way" d={rounded(way, 8)} />
            {tip(way)}
            {head(way)}
          </g>
        ))}
        <rect className="store" x={x} y={y - 13} width={w} height={26} rx={6} />
        {Array.from({ length: total }, (_, i) =>
          i < (p.available ?? 0) ? (
            // biome-ignore lint/suspicious/noArrayIndexKey: the carriers of a stock are alike; their place is their identity
            <rect key={i} className="carrier" x={x + 8 + i * 16} y={y - 6} width={12} height={12} rx={3} />
          ) : (
            // biome-ignore lint/suspicious/noArrayIndexKey: as above
            <circle key={i} className="junction" cx={x + 14 + i * 16} cy={y} r={1.5} />
          ),
        )}
        {label('caption', x + w / 2, y + 28, p.name, 18)}
      </>,
    );
  }

  /**
   * Where an object leaves or reaches a picture, and the line it travels on there: the head of a belt's
   * queue, its next free place, or the middle of a station or exit.
   */
  const point = (key: string | undefined, reaching: boolean): { at: Point; line: number } | undefined => {
    const box = key === undefined ? undefined : layout.elements[key];
    if (!box) return undefined;
    const p = key === undefined ? undefined : byKey[key];
    if (p?.objects === undefined) return { at: p ? seat(p) : box.anchor, line: box.line };
    const place = reaching && p.objects < OVERFLOW.belt - 1 ? p.objects : 0;
    return { at: [box.anchor[0] - box.flow * (12 + place * PITCH), box.line], line: box.line };
  };
  /** A way between two pictures along the lines of the plan: onto the line, level, across, level, and in. */
  const way = (from: { at: Point; line: number }, to: { at: Point; line: number }) =>
    `M${from.at[0]} ${from.at[1]}V${from.line}H${(from.at[0] + to.at[0]) / 2}V${to.line}H${to.at[0]}V${to.at[1]}`;
  const flights = motions.flatMap((m) => {
    // A group moves together (FA-92): first to the station, then on to the belts behind it.
    const phase =
      isStation(m.from) || (m.from !== undefined && byKey[m.from] === undefined) ? 'end' : 'start';
    if (m.kind === 'return') {
      const element = domain.report.elements.find((e) => e.id === m.to);
      const back =
        m.to && m.from ? layout.stocks[m.to]?.ways[element?.returnedAt?.indexOf(m.from) ?? -1] : undefined;
      return back
        ? [
            <rect
              key={`${m.event} ${m.to}`}
              className="carrier fly end"
              x={-6}
              y={-6}
              width={12}
              height={12}
              rx={3}
              style={{ offsetPath: `path('${rounded(back, 8)}')` }}
            />,
          ]
        : [];
    }
    const [from, to] = [point(m.from, false), point(m.to, true)];
    if (m.kind !== 'move' || !from || !to) return [];
    return [
      <g
        key={`${m.event} ${m.from} ${m.to}`}
        className={`fly ${phase}`}
        style={{ offsetPath: `path('${way(from, to)}')` }}
      >
        {m.count > 4 ? (
          <>
            {object(0, 0, m.shows)}
            <text className="counter" x={0} y={-10}>
              {m.count}
            </text>
          </>
        ) : (
          Array.from({ length: m.count }, (_, i) => object(-i * PITCH, 0, m.shows, i))
        )}
      </g>,
    ];
  });

  // The hall: a wall around plan and scenery, with a door where objects come in and one where they leave.
  // The wall stands in from the edge of the picture: the arrows of its doors point at it from outside.
  const wall = { x: bounds.x + 22, y: bounds.y + 12, w: bounds.w - 44, h: bounds.h - 24 };
  const door = (x: number, y: number, outside: 1 | -1, to: number) => (
    <g className="door">
      <path className="link" d={`M${x} ${y}H${to}`} />
      <rect className="gap" x={x - 3} y={y - 14} width={6} height={28} />
      <path className="jamb" d={`M${x - 6} ${y - 14}h12M${x - 6} ${y + 14}h12`} />
      {chevron(x + outside * 13, y, 0)}
    </g>
  );
  const entry = pictures.find((p) => p.idiom === 'entry')?.box;
  const out = pictures.find((p) => p.idiom === 'exit')?.box;

  const content = (
    <g className="plan" transform={`translate(${-bounds.x} ${-bounds.y})`}>
      <rect className="ground" x={wall.x} y={wall.y} width={wall.w} height={wall.h} rx={8} />
      <text className="lane-name" x={wall.x + 16} y={wall.y + 24}>
        {net.id}
      </text>
      {domain.decor.map(scenery)}
      {layout.lanes.map((lane) => (
        <g key={lane.fragment}>
          <rect className="lane" x={lane.x} y={lane.y} width={lane.w} height={lane.h} rx={8} />
          <text className="lane-name" x={lane.x + 12} y={lane.y + 18}>
            {named(lane.fragment)}
          </text>
        </g>
      ))}
      {layout.frames.map((frame) => (
        <g key={frame.fragment}>
          <rect className="frame" x={frame.x} y={frame.y} width={frame.w} height={frame.h} rx={8} />
          <text className="lane-name" x={frame.x + 12} y={frame.y + 18}>
            {named(frame.fragment)}
          </text>
        </g>
      ))}
      {entry && door(wall.x, entry.line, -1, entry.x)}
      {out && door(wall.x + wall.w, out.line, 1, out.x + out.w)}
      {layout.routes.map((route) => (
        <g key={route.points.join(' ')}>
          <path className={`link${route.back ? ' back' : ''}`} d={rounded(route.points, 10)} />
          {route.back && tip(route.points)}
        </g>
      ))}
      {layout.paths.map((path) => (
        <g key={`${path.source} ${path.target}`}>
          <path className="link" d={rounded(path.points, 6)} />
          {head(path.points)}
        </g>
      ))}
      {layout.forks.map(([x, y]) => (
        <g key={`${x} ${y}`} className="switch">
          <circle className="ring" cx={x} cy={y} r={6} />
          <circle className="junction" cx={x} cy={y} r={2.25} />
        </g>
      ))}
      {pictures.map((p) =>
        p.idiom === 'exit'
          ? exit(p)
          : p.idiom === 'circulation'
            ? stock(p)
            : p.idiom === 'occupancy'
              ? null
              : p.busy !== undefined
                ? station(p)
                : belt(p),
      )}
      {pictures.filter((p) => p.idiom === 'occupancy').flatMap(fields)}
      {pictures.map(work)}
      {flights}
    </g>
  );
  return { width: bounds.w, height: bounds.h, content };
}

/** The pictures with what they show, one line each. */
function describe(props: ViewProps): string[] {
  const { domain } = shownDomain(props);
  return view(domain, props.shown).map((p) => inWords(domain, p, props));
}

views.register({
  id: 'domain',
  names: { de: 'Fachsicht', en: 'Domain view' },
  optionsSchema: Type.Object({}, { additionalProperties: false }),
  rank: 1,
  available: (state) =>
    state.net !== undefined && domainFor(state.net, state.language, state.mapping).domain !== undefined,
  draw,
  describe,
});
