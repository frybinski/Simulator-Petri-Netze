import type { Bundle, Header } from '@petri/engine';
import { tokenCount } from '@petri/kernel-api';
import { fragmentLinks, IDIOMS } from '@petri/structure';
import type { Domain } from './view.ts';

type Stream = { header: Header; bundles: readonly Bundle[] };

/** Where one object is: at a place of the case flow (its place in the queue) or in work at a transition (its field). */
export interface Spot {
  at: string;
  index: number;
}

/**
 * One object of the case flow, followed from bundle to bundle (H184): the order of a print shop, the
 * complaint of a customer. Objects are not part of the net; this is a matter of display.
 */
export interface Item extends Spot {
  /** Counted from 1 in the order in which the objects appear in the run. */
  id: number;
  /** Where it was after `from` bundles; undefined if it came later. */
  was?: Spot;
  /** The pictures it went through after `from` without staying, in order: stations, and places it only crossed. */
  via: string[];
  /** It left the case flow after `from` (taken in at a join, taken out by the environment): `at` is where. */
  gone?: boolean;
}

const PICTURED = new Set<string>(IDIOMS.filter((idiom) => idiom.picture).map((idiom) => idiom.id));
/** The index of a whole token in a path expression of a JSON net: `/3`. Deeper paths change a token in place. */
const whole = (path: string) => /^\/([^/]*)$/.exec(path)?.[1];
/** `k` as an index from 0 to `end`, as the JSON kernel reads it; else undefined. */
const indexIn = (k: string | number, end: number) => {
  const i = typeof k === 'number' ? k : /^(0|[1-9][0-9]*)$/.test(k) ? Number(k) : undefined;
  return i !== undefined && i <= end ? i : undefined;
};

/**
 * The objects of the case flow after the first `count` bundles, one by one, from the event stream alone.
 * A queue is first in, first out where tokens are numbers. In a JSON net the objects follow the tokens:
 * the events name which token leaves and where one comes in. A firing hands its objects on in the order
 * of its places: one in, one out keeps the number; what it makes more is new, what it takes in is gone.
 * `from` (at most `count`) says where each object was before: for the motion of a beat.
 */
export function itemsAt(stream: Stream, domain: Domain, count: number, from = count): Item[] {
  const idioms = new Map(domain.report.elements.map((e) => [e.id, e.idiom]));
  const flow = new Set(fragmentLinks(domain.report.fragments).flat());
  const carries = (place: string) => flow.has(place) && idioms.get(place) !== undefined;
  const queues = new Map<string, number[]>();
  const queue = (place: string) => queues.get(place) ?? (queues.set(place, []).get(place) as number[]);
  const firings = new Map<string, { ids: number[]; until: number; slot: number }[]>();
  const items = new Map<number, Item>();
  let last = 0;
  const born = (spot: Spot) => {
    const item: Item = { id: ++last, ...spot, via: [] };
    items.set(item.id, item);
    return item.id;
  };

  /** Takes the objects a place gives: the first ones, or the tokens a JSON net names. */
  function take(place: string, tokens: unknown): number[] {
    const ids = queue(place);
    if (typeof tokens === 'number') return ids.splice(0, tokens);
    const removed = (tokens as { remove?: { path: string }[] }).remove ?? [];
    return removed.flatMap(({ path }) => {
      const k = whole(path);
      if (k === undefined || ids.length === 0) return [];
      return ids.splice(indexIn(k, ids.length - 1) ?? ids.length - 1, 1);
    });
  }
  /** Puts objects into a place, where the tokens come in; `next` gives the object for each. */
  function put(place: string, tokens: unknown, next: () => number): void {
    const ids = queue(place);
    // A number of tokens, or the tokens of a JSON net as the marking holds them: appended in order.
    if (typeof tokens === 'number' || Array.isArray(tokens)) {
      for (let i = 0; i < tokenCount(tokens); i++) ids.push(next());
      return;
    }
    for (const { path, key } of (tokens as { insert?: { path: string; key: string | number }[] }).insert ??
      [])
      if (path === '') ids.splice(indexIn(key, ids.length) ?? ids.length, 0, next());
  }

  for (const element of domain.report.elements)
    if (element.type === 'place' && carries(element.id))
      put(element.id, stream.header.initialMarking[element.id] ?? 0, () =>
        born({ at: element.id, index: 0 }),
      );

  /** Every object where it is now, with its index. */
  const settle = () => {
    for (const [place, ids] of queues)
      for (const [index, id] of ids.entries()) Object.assign(items.get(id) ?? {}, { at: place, index });
    for (const [transition, running] of firings)
      for (const { ids, slot } of running)
        for (const id of ids) Object.assign(items.get(id) ?? {}, { at: transition, index: slot });
  };
  const snapshot = () => {
    settle();
    for (const item of items.values()) if (!item.gone) item.was = { at: item.at, index: item.index };
  };
  if (from === 0) snapshot();

  stream.bundles.slice(0, count).forEach((bundle, n) => {
    const after = n >= from;
    for (const event of bundle.events) {
      if (event.type === 'arrival')
        for (const [place, tokens] of Object.entries(event.produced)) {
          if (carries(place)) put(place, tokens, () => born({ at: place, index: 0 }));
        }
      else if (event.type === 'departure')
        for (const [place, tokens] of Object.entries(event.consumed)) {
          if (!carries(place)) continue;
          for (const id of take(place, tokens)) Object.assign(items.get(id) ?? {}, { at: place, gone: true });
        }
      else if (event.type === 'start') {
        const ids = Object.entries(event.consumed).flatMap(([place, tokens]) =>
          carries(place) ? take(place, tokens) : [],
        );
        const running = firings.get(event.transition) ?? [];
        let slot = 0;
        while (running.some((f) => f.slot === slot)) slot++;
        running.push({ ids, until: event.until ?? bundle.time, slot });
        firings.set(event.transition, running);
        if (after && PICTURED.has(idioms.get(event.transition) ?? ''))
          for (const id of ids) items.get(id)?.via.push(event.transition);
      } else if (event.type === 'end') {
        const running = firings.get(event.transition) ?? [];
        // The firing that ends is the one that planned to end now; a stream names no other link.
        const at = Math.max(
          0,
          running.findIndex((f) => f.until === bundle.time),
        );
        const [firing] = running.splice(at, 1);
        const ids = [...(firing?.ids ?? [])];
        for (const [place, tokens] of Object.entries(event.produced))
          if (carries(place))
            put(place, tokens, () => {
              const id = ids.shift();
              if (id === undefined) return born({ at: place, index: 0 });
              if (after) items.get(id)?.via.push(place);
              return id;
            });
        for (const id of ids) Object.assign(items.get(id) ?? {}, { at: event.transition, gone: true });
      }
    }
    if (n + 1 === from) snapshot();
  });
  settle();
  return [...items.values()].flatMap((item) => {
    if (item.gone && !item.was) return [];
    // A station where it stays is where it is, not one it went through.
    const via = item.via.at(-1) === item.at && !item.gone ? item.via.slice(0, -1) : item.via;
    return [{ ...item, via }];
  });
}
