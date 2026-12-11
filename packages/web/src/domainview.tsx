import { type AppState, streamOf } from '@petri/commands';
import {
  animate,
  type Decor,
  type Domain,
  domainView,
  environmentOf,
  type FacePart,
  itemsAt,
  type Language,
  LIFT,
  OVERFLOW,
  type Picture,
  type PictureNode,
  type Spot,
  slots,
  view,
  waitCauses,
} from '@petri/domainview';
import { type Marking, tokenCount } from '@petri/kernel-api';
import type { Net } from '@petri/model';
import { IDIOMS } from '@petri/structure';
import { type CSSProperties, createElement, type ReactNode } from 'react';
import Type from 'typebox';
import { Bars, doneBy, lightAt } from './bars.tsx';
import { lines, rounded } from './draw.ts';
import type { Point } from './netlayout.ts';
import { type ViewProps, views } from './views.ts';

/** From one object to the next on a belt. */
const PITCH = 16;
/** The place on a belt from which on its objects lie on a stack; behind it on the belt stands their number. */
const STACK = OVERFLOW.belt - 3;
/** A point where an object stands or turns on its way, and the line it travels on there. */
type Stop = { at: Point; line: number; hidden?: boolean };

const cache = new WeakMap<
  Net,
  { language?: Language; mapping: unknown; initial?: Marking; result: ReturnType<typeof domainView> }
>();

/** The domain view of a net under a language and a mapping, or why it has none. Computed once per input. */
export function domainFor(
  net: Net,
  language?: Language,
  mapping?: unknown,
  initial?: Marking,
): ReturnType<typeof domainView> {
  const known = cache.get(net);
  if (known && known.language === language && known.mapping === mapping && known.initial === initial)
    return known.result;
  const result = domainView(net, language, mapping, initial);
  cache.set(net, { language, mapping, initial, result });
  return result;
}

/**
 * The domain view of what is shown, with the capacities its run begins with; or of another net in its
 * place, the one a proposed change would give, with the capacities that net says.
 */
export const domainShown = (state: AppState, net = state.net as Net): ReturnType<typeof domainView> =>
  domainFor(
    net,
    state.language,
    state.mapping,
    net === state.net ? streamOf(state)?.header.initialMarking : undefined,
  );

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

const tone = (name: string) => ({ fill: `var(--${name})` });
/** One part of a picture of faces, in the frame of its footprint. The parts have been checked. */
function face(part: FacePart, key: number): ReactNode {
  switch (part.kind) {
    case 'box': {
      const { x, y, w, d, h, z = 0, tone: family } = part;
      return (
        <g key={key}>
          {z === 0 && <rect className="shadow" x={x + 3} y={y - d + 3} width={w} height={d} rx={5} />}
          <rect x={x} y={y - z - h - d} width={w} height={d + 3} rx={3} style={tone(`${family}-1`)} />
          <rect x={x} y={y - z - h} width={w} height={h} rx={2} style={tone(`${family}-2`)} />
          {family !== 'paper' && (
            <rect x={x} y={y - z - 1.5} width={w} height={1.5} opacity={0.45} style={tone(`${family}-3`)} />
          )}
        </g>
      );
    }
    case 'rect':
      return (
        <rect
          key={key}
          x={part.x}
          y={part.y}
          width={part.w}
          height={part.h}
          rx={part.r}
          opacity={part.opacity}
          style={tone(part.tone)}
        />
      );
    case 'ellipse':
      return (
        <ellipse
          key={key}
          cx={part.cx}
          cy={part.cy}
          rx={part.rx}
          ry={part.ry}
          opacity={part.opacity}
          style={tone(part.tone)}
        />
      );
    case 'poly':
      return (
        <polygon key={key} points={part.points.join(' ')} opacity={part.opacity} style={tone(part.tone)} />
      );
    default:
      return (
        <polyline
          key={key}
          className="stroke"
          points={part.points.join(' ')}
          style={{ stroke: `var(--${part.tone})`, strokeWidth: part.width }}
        />
      );
  }
}
/** What stands on the footprint of a station without a picture of its own: a machine like any other. */
const MACHINE: FacePart[] = [
  { kind: 'box', x: 32, y: 14, w: 60, d: 26, h: 22, tone: 'steel' },
  { kind: 'rect', x: 40, y: -3, w: 20, h: 7, r: 2, tone: 'steel-3' },
  { kind: 'ellipse', cx: 80, cy: 0.5, rx: 3.5, ry: 3.5, tone: 'steel-3' },
];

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
  // A closed gate: two posts and the bar between them. Work that rests: a Z, as in sleep.
  shut: 'M-3.2 0H3.2',
  resting: 'M-2.4 -2.6H2.4L-2.4 2.6H2.4',
};

/** The domain a view draws: of the net that a proposed change would give, if that has one (FA-105). */
function shownDomain({ state, preview }: ViewProps): { domain: Domain; changed: boolean; net: Net } {
  const current = state.net as Net;
  const after = preview && domainShown(state, preview.net).domain;
  return after
    ? { domain: after, changed: true, net: preview.net }
    : {
        domain: domainShown(state).domain as Domain,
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
  // Furniture: a block with compartments on top, as high as shelves.
  const parts = Math.max(1, Math.round(w / 38));
  return (
    <g key={key} className="decor">
      {item.name && <title>{item.name}</title>}
      <rect className="shadow" x={x + 3} y={y + 3} width={w} height={h} rx={4} />
      <rect className="furniture" x={x} y={y - 12} width={w} height={h} rx={3} />
      <path
        className="furniture-lines"
        d={Array.from({ length: parts - 1 }, (_, i) => `M${x + ((i + 1) * w) / parts} ${y - 12}v${h}`).join(
          '',
        )}
      />
      <rect className="furniture-front" x={x} y={y + h - 14} width={w} height={14} rx={2} />
    </g>
  );
}

/** The places of the environment of the run shown, by the stream: counted again only when it has grown. */
const environments = new WeakMap<object, { length: number; places: Set<string> }>();
export function environmentShown(state: AppState): Set<string> {
  const stream = streamOf(state);
  const provided = (state.scenario?.providers ?? []).map((p) => p.place);
  if (!stream) return new Set(provided);
  const known = environments.get(stream);
  if (known?.length === stream.bundles.length) return known.places;
  const places = environmentOf(stream, provided);
  environments.set(stream, { length: stream.bundles.length, places });
  return places;
}

/** The pictures of the state shown, with why objects wait where they do. */
const picturesOf = (props: ViewProps, domain: Domain, net: Net) =>
  view(domain, props.shown, waitCauses(net, props.shown.marking, environmentShown(props.state)));

function draw(props: ViewProps) {
  const { state, shown, moving, progress, preview, t, send } = props;
  const { domain, changed, net } = shownDomain(props);
  const { layout, bounds } = domain;
  const pictures = picturesOf(props, domain, net);
  const done = doneBy(state.scenario?.providers);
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
  /** An object: as its type says, otherwise a small box with a top and a front. */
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
        <rect className="top" x={x - 6.5} y={y - 11} width={13} height={10} rx={2} />
        <rect x={x - 6.5} y={y - 3} width={13} height={9} rx={1.5} />
      </g>
    );
  };
  const badge = (p: Picture, cx: number, cy: number) =>
    p.state && (
      <g className={`badge ${p.state}`}>
        <title>{t.states[p.state]}</title>
        <circle cx={cx} cy={cy} r={8.5} />
        <path d={SIGNS[p.state]} transform={`translate(${cx} ${cy})`} />
      </g>
    );

  // The animation (FA-92): what moves in the bundle that is shown in its middle.
  const motions = moving ? animate(domain, moving).motions : [];
  // When an event of the beat moves: its slot of the slots of the beat.
  const beat = slots(moving?.events ?? []);
  const timing = (slot: number) => ({ '--slot': slot, '--slots': beat.count }) as CSSProperties;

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

  /**
   * A belt: a conveyor on which objects wait, queued from its end against the flow. Its surface lies
   * above the floor; its box in the plan is where it stands.
   */
  function belt(p: Picture) {
    const { x, y, w, h, line, flow } = p.box;
    const top = y - LIFT;
    return picture(
      p,
      // `queue`, not `waiting`: that word names a state of a station.
      `queue${p.state ? ` ${p.state}` : ''}`,
      <>
        <rect className="shadow" x={x + 4} y={y + 5} width={w} height={h} rx={4} />
        <path
          className="legs"
          d={Array.from(
            { length: Math.ceil((w - 18) / 34) },
            (_, i) => `M${x + 12 + i * 34} ${line + 4}v9`,
          ).join('')}
        />
        <rect className="rail" x={x} y={line - 2} width={w} height={7} rx={2} />
        <rect className="belt" x={x} y={top} width={w} height={h} rx={4} />
        {/* The slats of the belt as the dashes of one wide line: they can run along it without end. */}
        <path
          className={`belt-ticks${flow === 1 ? '' : ' back'}`}
          d={`M${x + 4} ${top + h / 2}H${x + w - 4}`}
          strokeWidth={h - 8}
        />
        <path
          className="belt-rim"
          d={`M${x + 2} ${top + 1.5}H${x + w - 2}M${x + 2} ${top + h - 1.5}H${x + w - 2}`}
        />
        {sign(p.type, x + w / 2, top - 12, 16, 'type-picture')}
        {label('caption', x + w / 2, y + h + 16, p.name, 16)}
        {badge(p, flow === 1 ? x + 12 : x + w - 12, top - 3)}
      </>,
    );
  }

  // The places a provider fills ("Geber") are the environment, not a capacity of a station: the sun is
  // drawn in the window. It is night while one of them is empty.
  // shortcut: without a scenario (a loaded event stream) it is always day, until a stream names its providers.
  const environment = new Set((state.scenario?.providers ?? []).map((p) => p.place));
  const night = [...environment].some((place) => tokenCount(shown.marking[place]) === 0);
  /** The fields of the capacities of a station, by station. */
  const cellsAt: Record<string, { capacity: string; cells: Point[] }[]> = {};
  for (const [capacity, stations] of Object.entries(layout.fields).filter(([c]) => !environment.has(c)))
    for (const { station, cells } of stations)
      cellsAt[station] = [...(cellsAt[station] ?? []), { capacity, cells }];
  const used = (capacity: string) => (byKey[capacity]?.total ?? 0) - (byKey[capacity]?.available ?? 0);

  const pictured = (type: string) => typeOf(type)?.shapes !== undefined || typeOf(type)?.emoji !== undefined;
  /** Where a station holds what it works on: where its picture says, otherwise in front of what stands on it. */
  const seat = (p: Picture): Point => {
    const given = typeOf(p.type)?.faces?.seat;
    return given ? [p.box.x + given[0], p.box.line + given[1]] : p.box.anchor;
  };
  /** Where the name of a station stands: under its footprint, and under the fields in front of it. */
  const nameAt = (p: Picture) =>
    Math.max(
      p.box.y + p.box.h,
      ...(cellsAt[p.key] ?? []).flatMap(({ cells }) => cells.map(([, cy]) => cy + 18)),
    ) + 15;
  /** What stands on a footprint: the faces of the type, its picture in lines, or the machine of the idiom. */
  const standing = (p: Picture, machine: FacePart[]) => {
    const faces = typeOf(p.type)?.faces;
    const { x, w, line } = p.box;
    return faces || !pictured(p.type) ? (
      <g className="faces" transform={`translate(${x} ${line})`}>
        {(faces?.parts ?? machine).map(face)}
      </g>
    ) : (
      sign(p.type, x + w / 2, line - 6, 40, 'type-picture')
    );
  };

  /** A station: what stands on its footprint, and its name under it. The footprint carries its state. */
  function station(p: Picture) {
    const { x, y, w, h, flow } = p.box;
    // A join waits for all its ways in, a split serves all its ways out: a bar on that side.
    const side =
      p.idiom === 'join'
        ? flow === 1
          ? x + 1
          : x + w - 7
        : p.idiom === 'split'
          ? flow === 1
            ? x + w - 7
            : x + 1
          : undefined;
    const names = (cellsAt[p.key] ?? []).map(({ capacity }) => byKey[capacity]?.name).join(' · ');
    return picture(
      p,
      `station${p.state ? ` ${p.state}` : ''}`,
      <>
        <rect className="box" x={x + 3} y={y + 3} width={w - 6} height={h - 6} rx={11} />
        {side !== undefined && <rect className="comb" x={side} y={y + 12} width={6} height={h - 24} rx={3} />}
        {standing(p, MACHINE)}
        <Bars
          firings={shown.running?.[p.key]}
          x={x + 14}
          y={y + h - 13}
          w={w - 28}
          h={6}
          progress={progress ?? { from: shown.time ?? 0, to: shown.time ?? 0, ms: 0, step: 0 }}
          done={done}
        />
        {label('name', x + w / 2, nameAt(p), p.name, 19)}
        {names && label('caption', x + w / 2, nameAt(p) + lines(p.name, 19).length * 14 + 1, names, 20)}
        {badge(p, x + w - 9, y + 9)}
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

  /** An exit: a dock at the wall of the hall, with the number of objects that have left through it. */
  function exit(p: Picture) {
    const { x, y, w, h } = p.box;
    return picture(
      p,
      'exit',
      <>
        <rect className="dock" x={x + 3} y={y + 3} width={w - 6} height={h - 6} rx={11} />
        <path
          className="dock-stripes"
          d={Array.from({ length: 5 }, (_, i) => `M${x + 22 + i * 20} ${y + h - 9}l14 -12`).join('')}
        />
        {standing(p, [])}
        <g className="count">
          <rect x={x + w - 42} y={y - 15} width={40} height={24} rx={12} />
          <text className="counter" x={x + w - 22} y={y + 2.5}>
            {p.count}
          </text>
        </g>
        {label('name', x + w / 2, y + h + 15, p.name, 19)}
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

  /** A leg of a way between two pictures along the lines of the plan: onto the line, level, across, level, and in. */
  const leg = (from: Stop, to: Stop) =>
    `V${from.line}H${(from.at[0] + to.at[0]) / 2}V${to.line}H${to.at[0]}V${to.at[1]}`;
  // The objects of the case flow one by one (H184): each where it is, and in the beat that is animated on
  // its way there from where it was, through the stations it passed, at the speed of the hall.
  const stream = streamOf(state);
  const tracked = stream ? itemsAt(stream, domain, state.position, moving ? props.from : undefined) : [];
  const [after, before] = [new Map<string, number>(), new Map<string, number>()];
  for (const item of tracked) {
    if (!item.gone) after.set(item.at, (after.get(item.at) ?? 0) + 1);
    if (item.was) before.set(item.was.at, (before.get(item.was.at) ?? 0) + 1);
  }
  /** Where an object stands at a spot, among `n` there. `hidden`: it is drawn there only while on its way. */
  const stop = ({ at, index }: Spot, n: number): Stop | undefined => {
    const p = byKey[at];
    const box = layout.elements[at];
    if (!p || !box) return undefined;
    // Objects travel at the height of the belts.
    const line = box.line - LIFT;
    if (p.idiom === 'exit') return { at: seat(p), line, hidden: true };
    if (p.busy !== undefined) {
      const cells = (cellsAt[at] ?? []).flatMap(({ cells }) => cells);
      const cell = cells[index];
      if (cell) return { at: [cell[0] + 8, cell[1] + 8], line };
      const [ax, ay] = seat(p);
      if (n >= OVERFLOW.station) return { at: [ax - 12, ay], line, hidden: index > 0 };
      return { at: [ax + (index - (n - 1) / 2) * PITCH, ay], line };
    }
    // A belt shows its first objects one by one; from the last place on they lie on a stack.
    const slot = n < OVERFLOW.belt ? index : Math.min(index, STACK);
    return {
      at: [box.anchor[0] - box.flow * (12 + slot * PITCH), line],
      line,
      hidden: n >= OVERFLOW.belt && index > STACK,
    };
  };
  const items = (
    <g className="items">
      {tracked.flatMap((item) => {
        const to = stop(item, after.get(item.at) ?? 0);
        const from = item.was && stop(item.was, before.get(item.was.at) ?? 0);
        // It looks as the place it reaches says, and at a station as what the station takes.
        const shows = byKey[item.at]?.shows ?? (item.was && byKey[item.was.at]?.shows);
        // A station it passes it goes through at its seat, a belt it only crosses at its head.
        const through = item.via.flatMap((key): Stop[] => {
          const box = layout.elements[key];
          if (!byKey[key] || !box) return [];
          const at = byKey[key].busy !== undefined ? seat(byKey[key]) : stop({ at: key, index: 0 }, 1)?.at;
          return at ? [{ at, line: box.line - LIFT }] : [];
        });
        const stops = from && to ? [from, ...through, to] : [];
        const still = stops.length === 2 && from?.at[0] === to?.at[0] && from?.at[1] === to?.at[1];
        if (moving && from && to && !still) {
          const legs = stops.slice(1).map((next, i) => leg(stops[i], next));
          const length = stops
            .slice(1)
            .reduce(
              (sum, b, i) =>
                sum +
                Math.abs(stops[i].at[1] - stops[i].line) +
                Math.abs(b.at[0] - stops[i].at[0]) +
                Math.abs(b.line - stops[i].line) +
                Math.abs(b.at[1] - b.line),
              0,
            );
          return [
            <g
              key={`${item.id} ${props.from}`}
              className={`item travel${item.gone || to.hidden ? ' leaving' : ''}`}
              style={
                {
                  offsetPath: `path('M${from.at[0]} ${from.at[1]}${legs.join('')}')`,
                  '--length': Math.round(length),
                } as CSSProperties
              }
            >
              {object(0, 0, shows)}
            </g>,
          ];
        }
        if (item.gone || !to || to.hidden) return [];
        return [
          <g
            key={item.id}
            className={`item${moving && !item.was ? ' new' : ''}`}
            transform={`translate(${to.at[0]} ${to.at[1]})`}
          >
            {object(0, 0, shows)}
          </g>,
        ];
      })}
      {[...after].flatMap(([key, n]) => {
        const p = byKey[key];
        if (!p || p.idiom === 'exit') return [];
        // A crowded belt and a station with more than it shows say how many objects they hold, beside the
        // stack: on a belt behind it, at a station after it.
        const crowded = p.busy === undefined ? n >= OVERFLOW.belt : n >= OVERFLOW.station && !cellsAt[key];
        const at = crowded && stop({ at: key, index: p.busy === undefined ? STACK : 0 }, n);
        if (!at) return [];
        const beside = p.busy === undefined ? -p.box.flow * 22 : 22;
        return [
          <text key={key} className="counter" x={at.at[0] + beside} y={at.at[1] + 5.5}>
            {n}
          </text>,
        ];
      })}
    </g>
  );

  // Carriers that come back fly in the slot of their event (FA-92); objects are the items below.
  const flights = motions.flatMap((m) => {
    const when = timing(beat.of[m.event]);
    if (m.kind === 'return') {
      const element = domain.report.elements.find((e) => e.id === m.to);
      const back =
        m.to && m.from ? layout.stocks[m.to]?.ways[element?.returnedAt?.indexOf(m.from) ?? -1] : undefined;
      return back
        ? [
            <rect
              key={`${m.event} ${m.to}`}
              className="carrier fly"
              x={-6}
              y={-6}
              width={12}
              height={12}
              rx={3}
              style={{ ...when, offsetPath: `path('${rounded(back, 8)}')` }}
            />,
          ]
        : [];
    }
    return [];
  });

  // The hall: a floor under plan and scenery, a back wall, low walls at the sides and in front. A gate is a
  // gap between two pillars, where objects come in and where they leave. The walls stand in from the edge of
  // the picture: the arrows of the gates point at them from outside.
  const wall = { x: bounds.x + 22, y: bounds.y + 8, w: bounds.w - 44, h: bounds.h - 20 };
  const [floor, right, bottom] = [wall.y + 56, wall.x + wall.w, wall.y + wall.h];
  const board = Math.min(net.id.length * 8.5 + 30, wall.w / 3);
  const windows = Array.from(
    { length: Math.max(0, Math.floor((wall.w - board - 150) / 150)) },
    (_, i) => wall.x + board + 80 + i * 150,
  );
  // The sun by day and the moon by night cross the windows over their stretch of the day (H183): window by
  // window, in each from its left pane to its right one. Where the picture stands the sky is in a window,
  // never behind the wall between two.
  const pace = progress ?? { from: shown.time ?? 0, to: shown.time ?? 0, ms: 0, step: 0 };
  const light = lightAt(state.scenario?.providers, pace.from);
  const along = (time: number) => {
    if (!light || windows.length === 0) return 0;
    const gone = Math.min(1, Math.max(0, (time - light.from) / (light.until - light.from))) * windows.length;
    const pane = Math.min(windows.length - 1, Math.floor(gone));
    return windows[pane] - windows[0] + (gone - pane) * 48;
  };
  const entry = pictures.find((p) => p.idiom === 'entry')?.box;
  const out = pictures.find((p) => p.idiom === 'exit')?.box;
  const gates = [
    ...(entry ? [{ x: wall.x, line: entry.line, to: entry.x, outside: -1 }] : []),
    ...(out ? [{ x: right - 12, line: out.line, to: out.x + out.w, outside: 1 }] : []),
  ];
  const pillar = (x: number, y: number, key: string) => (
    <g key={key} className="pillar">
      <rect className="shadow" x={x} y={y - 9} width={18} height={12} rx={4} />
      <rect className="wall-top" x={x - 3} y={y - 52} width={18} height={15} rx={2} />
      <rect className="wall-face" x={x - 3} y={y - 40} width={18} height={40} rx={2} />
    </g>
  );
  /** The sun by day, with its rays, or the moon by night, in a window. */
  const sky = (cx: number, cy: number, dark: boolean) => (
    <g className={`sky ${dark ? 'night' : 'day'}`}>
      {dark ? (
        <path
          className="moon"
          d={`M${cx + 1} ${cy - 8}A8 8 0 0 0 ${cx + 1} ${cy + 8}A22 22 0 0 1 ${cx + 1} ${cy - 8}Z`}
        />
      ) : (
        <>
          <circle className="sun" cx={cx} cy={cy} r={5.5} />
          <path
            className="rays"
            d={Array.from({ length: 8 }, (_, i) => {
              const [dx, dy] = [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)];
              return `M${cx + 8 * dx} ${cy + 8 * dy}L${cx + 11 * dx} ${cy + 11 * dy}`;
            }).join('')}
          />
        </>
      )}
    </g>
  );
  /** A turntable where ways part or meet, at the height of the belts. */
  const turntable = ([x, y]: Point) => (
    <g key={`${x} ${y}`} className="switch">
      <rect className="turn-foot" x={x - 8} y={y - 2} width={16} height={14} rx={2} />
      <ellipse className="turn-side" cx={x} cy={y - LIFT + 1.5} rx={13} ry={11} />
      <ellipse className="turn-top" cx={x} cy={y - LIFT} rx={13} ry={11} />
      <circle className="junction" cx={x} cy={y - LIFT} r={2.5} />
    </g>
  );

  const content = (
    <g
      className={`plan${night ? ' night' : ''}${state.playing ? ' playing' : ''}`}
      transform={`translate(${-bounds.x} ${-bounds.y})`}
    >
      <rect className="shadow" x={wall.x + 6} y={floor + 10} width={wall.w} height={bottom - floor} rx={6} />
      <rect className="floor" x={wall.x} y={floor} width={wall.w} height={bottom - floor - 12} />
      <path
        className="floor-lines"
        d={[
          ...Array.from(
            { length: Math.max(0, Math.ceil(wall.w / 72) - 1) },
            (_, i) => `M${wall.x + 72 * (i + 1)} ${floor}V${bottom - 12}`,
          ),
          ...Array.from(
            { length: Math.max(0, Math.ceil((bottom - 12 - floor) / 72) - 1) },
            (_, i) => `M${wall.x} ${floor + 72 * (i + 1)}H${right}`,
          ),
        ].join('')}
      />
      <rect className="wall-top" x={wall.x} y={wall.y} width={wall.w} height={14} rx={2} />
      <rect className="wall-face" x={wall.x} y={wall.y + 12} width={wall.w} height={44} />
      <rect className="wall-foot" x={wall.x} y={floor - 3} width={wall.w} height={3} />
      {windows.map((x, i) => {
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: the windows of a wall are alike; their place is their identity
          <rect key={i} className="window" x={x} y={wall.y + 22} width={92} height={24} rx={3} />
        );
      })}
      {environment.size > 0 &&
        windows.map((x) => (
          // The sky is seen through the windows alone: each one is a view of its own onto the same way.
          <svg
            key={x}
            x={x}
            y={wall.y + 22}
            width={92}
            height={24}
            viewBox={`${x} ${wall.y + 22} 92 24`}
            aria-hidden={x !== windows[0]}
          >
            <title>{night ? t.night : t.day}</title>
            {/* A new step, or a new stretch of the day, starts the way anew from where the sky stands. */}
            <g
              key={`${pace.step} ${light?.from}`}
              className="sky-travel"
              style={
                {
                  '--from': `${along(pace.from)}px`,
                  '--to': `${along(pace.to)}px`,
                  '--ms': `${pace.ms}ms`,
                } as CSSProperties
              }
            >
              {sky(windows[0] + 22, wall.y + 34, night)}
            </g>
          </svg>
        ))}
      {windows.map((x) => (
        <rect key={x} className="wall-face" x={x + 45} y={wall.y + 22} width={2} height={24} />
      ))}
      <rect className="wall-top" x={wall.x + 24} y={wall.y + 22} width={board} height={24} rx={4} />
      <text className="hall-name" x={wall.x + 24 + board / 2} y={wall.y + 38.5}>
        {net.id}
      </text>
      <rect className="wall-top" x={wall.x} y={floor} width={12} height={bottom - floor - 12} />
      <rect className="wall-top" x={right - 12} y={floor} width={12} height={bottom - floor - 12} />
      <rect className="wall-top" x={wall.x} y={bottom - 12} width={wall.w} height={5} />
      <rect className="wall-face" x={wall.x} y={bottom - 7} width={wall.w} height={7} />
      {gates.map(({ x, line, to, outside }) => (
        <g key={x} className="door">
          <rect className="floor" x={x} y={line - 36} width={12} height={76} />
          <path className="track" d={`M${x + 6} ${line}H${to}`} />
          {pillar(x, line - 36, 'back')}
          {chevron(outside === 1 ? x + 26 : x - 14, line, 0)}
        </g>
      ))}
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
      {layout.routes.map((route) => (
        <g key={route.points.join(' ')}>
          <path className="track" d={rounded(route.points, 10)} />
          {route.back && <path className="link back" d={rounded(route.points, 10)} />}
          {route.back && tip(route.points)}
        </g>
      ))}
      {layout.paths.map((path) => (
        <g key={`${path.source} ${path.target}`}>
          <path className="track" d={rounded(path.points, 6)} />
          {head(path.points)}
        </g>
      ))}
      {layout.forks.map(turntable)}
      {/* What stands further back is drawn first: a picture may rise over what lies behind it. */}
      {[...pictures]
        .sort((a, b) => a.box.line - b.box.line)
        .map((p) =>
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
      {pictures.filter((p) => p.idiom === 'occupancy' && !environment.has(p.key)).flatMap(fields)}
      {flights}
      {items}
      {gates.map(({ x, line }) => pillar(x, line + 52, `front ${x}`))}
    </g>
  );
  return { width: bounds.w, height: bounds.h, content };
}

/** The pictures with what they show, one line each. */
function describe(props: ViewProps): string[] {
  const { domain, net } = shownDomain(props);
  return picturesOf(props, domain, net).map((p) => inWords(domain, p, props));
}

views.register({
  id: 'domain',
  names: { de: 'Fachsicht', en: 'Domain view' },
  optionsSchema: Type.Object({}, { additionalProperties: false }),
  rank: 1,
  available: (state) => state.net !== undefined && domainShown(state).domain !== undefined,
  draw,
  describe,
});
