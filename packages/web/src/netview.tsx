import { enabledOf } from '@petri/commands';
import { tokenCount } from '@petri/kernel-api';
import type { Net } from '@petri/model';
import Type from 'typebox';
import { layoutNet, type Point, SHAPE } from './netlayout.ts';
import { type ViewProps, views } from './views.ts';

/** From this number of tokens on, a place shows the number instead of dots (UI-05). */
export const TOKEN_LIMIT = 5;

const DOTS: Record<number, Point[]> = {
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
};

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

/** The net a preview shows (FA-105): the changed net, and with it what the change removes. */
function union(before: Net, after: Net): Net {
  const missing = <T,>(old: T[], now: T[], key: (item: T) => string) => {
    const kept = new Set(now.map(key));
    return old.filter((item) => !kept.has(key(item)));
  };
  return {
    id: after.id,
    places: [...after.places, ...missing(before.places, after.places, (p) => p.id)],
    transitions: [...after.transitions, ...missing(before.transitions, after.transitions, (t) => t.id)],
    arcs: [...after.arcs, ...missing(before.arcs, after.arcs, (a) => `${a.source} ${a.target}`)],
  };
}
const unions = new WeakMap<Net, Net>();

function draw({ state, shown, moving, preview, t, send }: ViewProps) {
  const current = state.net as Net;
  let net = current;
  if (preview) {
    net = unions.get(preview.net) ?? union(current, preview.net);
    unions.set(preview.net, net);
  }
  const { width, height, nodes, arcs } = layoutNet(net);
  const enabled = new Set(enabledOf(state));
  const firing = new Set(moving?.events.flatMap((e) => (e.type === 'start' ? [e.transition] : [])));
  const selected = new Set(state.selection);
  /** How a proposed change touches an element. The sign says it without colour. */
  const mark = (id: string) =>
    preview?.added.includes(id)
      ? ' added'
      : preview?.removed.includes(id)
        ? ' removed'
        : preview?.changed.includes(id)
          ? ' changed'
          : '';
  const sign = (id: string, x: number, y: number) => {
    const kind = mark(id).trim();
    return kind ? (
      <text className="sign" x={x} y={y}>
        <title>{t[kind as 'added' | 'changed' | 'removed']}</title>
        {{ added: '+', changed: '~', removed: '−' }[kind]}
      </text>
    ) : null;
  };
  const old = new Set(current.arcs.map((a) => `${a.source} ${a.target}`));
  const kept = new Set((preview?.net ?? current).arcs.map((a) => `${a.source} ${a.target}`));
  const path = (source: string, target: string) =>
    rounded(
      arcs.find((a) => a.source === source && a.target === target)?.points ?? [nodes[source], nodes[target]],
    );

  const content = (
    <g className="net">
      {arcs.map(({ source, target, weight, points }) => {
        const key = `${source} ${target}`;
        const [[ax, ay], [bx, by]] = points.slice(-2);
        const middle = points[Math.floor((points.length - 1) / 2)];
        const next = points[Math.floor((points.length - 1) / 2) + 1];
        return (
          <g key={key} className={kept.has(key) ? (old.has(key) ? '' : 'added') : 'removed'}>
            <path className="arc" d={rounded(points)} />
            <path
              className="head"
              d="M0 0 L-7 -3.2 L-7 3.2 Z"
              transform={`translate(${bx} ${by}) rotate(${(Math.atan2(by - ay, bx - ax) * 180) / Math.PI})`}
            />
            {weight > 1 && (
              <text
                className="caption strong"
                x={(middle[0] + next[0]) / 2}
                y={(middle[1] + next[1]) / 2 - 5}
              >
                <title>{t.weight}</title>
                {weight}
              </text>
            )}
          </g>
        );
      })}
      {net.places.map((place) => {
        const [x, y] = nodes[place.id];
        const tokens = tokenCount(shown.marking[place.id]);
        const label = place.label ?? place.id;
        return (
          // biome-ignore lint/a11y/useSemanticElements: an SVG has no button element
          <g
            key={place.id}
            className={`place${selected.has(place.id) ? ' selected' : ''}${mark(place.id)}`}
            role="button"
            tabIndex={0}
            aria-pressed={selected.has(place.id)}
            aria-label={`${t.place} ${label}, ${t.tokens(tokens)}`}
            onClick={() => send('select', { elements: selected.has(place.id) ? [] : [place.id] })}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' && event.key !== ' ') return;
              event.preventDefault();
              send('select', { elements: selected.has(place.id) ? [] : [place.id] });
            }}
          >
            <circle className="shape" cx={x} cy={y} r={SHAPE.place} />
            {tokens >= TOKEN_LIMIT ? (
              <text className="count" x={x} y={y + 4.5}>
                {tokens}
              </text>
            ) : (
              DOTS[tokens]?.map(([dx, dy]) => (
                <circle key={`${dx} ${dy}`} className="token" cx={x + dx} cy={y + dy} r={3.2} />
              ))
            )}
            {lines(label, 14).map((line, i) => (
              <text key={line} className="caption" x={x} y={y + 30 + i * 13}>
                {line}
              </text>
            ))}
            {sign(place.id, x + 17, y - 12)}
          </g>
        );
      })}
      {net.transitions.map((transition) => {
        const [x, y] = nodes[transition.id];
        const [w, h] = SHAPE.transition;
        const can = enabled.has(transition.id) && !preview;
        const label = transition.label ?? transition.id;
        const text = lines(label, 12);
        const act = () =>
          can
            ? send('run.fire', { transition: transition.id })
            : send('select', { elements: selected.has(transition.id) ? [] : [transition.id] });
        return (
          // biome-ignore lint/a11y/useSemanticElements: an SVG has no button element
          <g
            key={transition.id}
            className={`transition${can ? ' enabled' : ''}${firing.has(transition.id) ? ' firing' : ''}${
              selected.has(transition.id) ? ' selected' : ''
            }${transition.label === undefined ? ' silent' : ''}${mark(transition.id)}`}
            role="button"
            tabIndex={0}
            aria-label={can ? `${t.fire(label)} (${t.enabled})` : `${t.transition} ${label}, ${t.notEnabled}`}
            onClick={act}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' && event.key !== ' ') return;
              event.preventDefault();
              act();
            }}
          >
            <rect className="shape" x={x - w} y={y - h} width={2 * w} height={2 * h} rx={2} />
            {text.map((line, i) => (
              <text key={line} className="caption strong" x={x} y={y - h - 9 - (text.length - 1 - i) * 13}>
                {line}
              </text>
            ))}
            {sign(transition.id, x + 12, y - h + 4)}
          </g>
        );
      })}
      {/* The tokens of the bundle that is animated: first to the transition, then on to the places behind it. */}
      {moving?.events.flatMap((event, index) =>
        event.type === 'arrival'
          ? []
          : Object.keys(event.type === 'start' ? event.consumed : event.produced)
              .filter((place) => nodes[place] && nodes[event.transition])
              .map((place) => (
                <circle
                  // biome-ignore lint/suspicious/noArrayIndexKey: the place of an event in its bundle is its identity
                  key={`${moving.seq} ${index} ${place}`}
                  className={`token fly ${event.type}`}
                  r={3.2}
                  style={{
                    offsetPath: `path('${
                      event.type === 'start' ? path(place, event.transition) : path(event.transition, place)
                    }')`,
                  }}
                />
              )),
      )}
    </g>
  );
  return { width, height, content };
}

/** The elements of the net with their tokens, one line each. */
function describe({ state, shown, t }: ViewProps): string[] {
  const enabled = new Set(enabledOf(state));
  return [
    ...(state.net?.places ?? []).map(
      (p) => `${t.place} ${p.label ?? p.id}: ${t.tokens(tokenCount(shown.marking[p.id]))}`,
    ),
    ...(state.net?.transitions ?? []).map(
      (tr) =>
        `${t.transition} ${tr.label ?? `${tr.id} (${t.silent})`}: ${enabled.has(tr.id) ? t.enabled : t.notEnabled}`,
    ),
  ];
}

views.register({
  id: 'net',
  names: { de: 'Netzsicht', en: 'Net view' },
  optionsSchema: Type.Object({}, { additionalProperties: false }),
  rank: 2,
  available: (state) => state.net !== undefined,
  draw,
  describe,
});
