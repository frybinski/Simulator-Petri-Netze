import { addTokens, type Marking, nonEmpty, removeTokens } from '@petri/kernel-api';
import { assertValid } from '@petri/model';
import Type, { type Static } from 'typebox';

const closed = { additionalProperties: false };
/** Tokens per place, in the representation of the kernel named in the header. */
const Tokens = Type.Record(Type.String(), Type.Unknown());
/** Reserved for the case id of a later stage. Not written in this stage (FA-42). */
const Case = Type.Optional(Type.String());

export const StreamEvent = Type.Union([
  Type.Object({ type: Type.Literal('arrival'), place: Type.String(), produced: Tokens, case: Case }, closed),
  Type.Object(
    {
      type: Type.Literal('start'),
      transition: Type.String(),
      consumed: Tokens,
      /** The values of the variables under which the transition fired, if its kernel has variables. */
      binding: Type.Optional(Type.Record(Type.String(), Type.Unknown())),
      /** The time at which what the firing produces is available, if that is later. Its `end` is then in a later bundle. */
      until: Type.Optional(Type.Integer({ minimum: 0 })),
      /**
       * The place of the provider behind which the work of this firing rests while the provider is off
       * (scenario: `rests`). The time until `until` then holds more than the work.
       */
      rests: Type.Optional(Type.String()),
      case: Case,
    },
    closed,
  ),
  /** The mirror of an arrival: the environment takes tokens out of a place (a provider is off). */
  Type.Object(
    { type: Type.Literal('departure'), place: Type.String(), consumed: Tokens, case: Case },
    closed,
  ),
  Type.Object({ type: Type.Literal('end'), transition: Type.String(), produced: Tokens, case: Case }, closed),
]);
export type StreamEvent = Static<typeof StreamEvent>;

export const Header = Type.Object(
  {
    record: Type.Literal('header'),
    format: Type.Literal('event-stream'),
    /** 1: tokens are numbers. 2: tokens are the documents and values of a JSON net (order B, FB-50). */
    version: Type.Union([Type.Literal(1), Type.Literal(2)]),
    net: Type.Object({ id: Type.String(), hash: Type.String() }, closed),
    scenarioHash: Type.String(),
    kernel: Type.String(),
    seed: Type.Integer({ minimum: 0 }),
    initialMarking: Tokens,
  },
  closed,
);
export type Header = Static<typeof Header>;

/** All events of one point in time. */
export const Bundle = Type.Object(
  {
    record: Type.Literal('bundle'),
    seq: Type.Integer({ minimum: 1 }),
    time: Type.Integer({ minimum: 0 }),
    events: Type.Array(StreamEvent),
  },
  closed,
);
export type Bundle = Static<typeof Bundle>;

export const EndReason = Type.Union([
  Type.Literal('completed'),
  Type.Literal('dead'),
  Type.Literal('maxSteps'),
]);
export type EndReason = Static<typeof EndReason>;

export const End = Type.Object(
  { record: Type.Literal('end'), reason: EndReason, bundles: Type.Integer({ minimum: 0 }) },
  closed,
);
export type End = Static<typeof End>;

/** One line of an event stream (FA-40). */
export const StreamRecord = Type.Union([Header, Bundle, End]);

export interface EventStream {
  header: Header;
  bundles: readonly Bundle[];
  end: End;
}

/**
 * The fixed serialization (FA-40): one JSON object per line, fields in the order written here, no white
 * space, whole numbers only, `\n` after every line. Places inside a marking are in ascending order.
 */
export function serializeStream({ header: h, bundles, end }: EventStream): string {
  const tokens = (marking: Marking) =>
    Object.fromEntries(Object.entries(marking).sort(([a], [b]) => (a < b ? -1 : 1)));
  const event = (e: StreamEvent) =>
    e.type === 'arrival'
      ? { type: e.type, place: e.place, produced: tokens(e.produced), case: e.case }
      : e.type === 'departure'
        ? { type: e.type, place: e.place, consumed: tokens(e.consumed), case: e.case }
        : e.type === 'start'
          ? {
              type: e.type,
              transition: e.transition,
              consumed: tokens(e.consumed),
              binding: e.binding,
              until: e.until,
              rests: e.rests,
              case: e.case,
            }
          : { type: e.type, transition: e.transition, produced: tokens(e.produced), case: e.case };
  const records = [
    {
      record: h.record,
      format: h.format,
      version: h.version,
      net: { id: h.net.id, hash: h.net.hash },
      scenarioHash: h.scenarioHash,
      kernel: h.kernel,
      seed: h.seed,
      initialMarking: tokens(h.initialMarking),
    },
    ...bundles.map((b) => ({ record: b.record, seq: b.seq, time: b.time, events: b.events.map(event) })),
    { record: end.record, reason: end.reason, bundles: end.bundles },
  ];
  return records.map((record) => `${JSON.stringify(record)}\n`).join('');
}

/** Reads a stored event stream (FA-45). Throws with the line if it is rejected. */
export function parseStream(text: string): EventStream {
  const lines = text.split('\n');
  if (lines.at(-1) === '') lines.pop();
  const records = lines.map((line, index) => {
    try {
      const record: unknown = JSON.parse(line);
      assertValid(StreamRecord, record, 'record');
      return record;
    } catch (error) {
      throw new Error(`event stream, line ${index + 1}: ${(error as Error).message}`);
    }
  });
  const header = records[0];
  const end = records.at(-1);
  const bundles = records.slice(1, -1);
  if (header?.record !== 'header')
    throw new Error('event stream, line 1: the first record must be the header');
  if (end?.record !== 'end')
    throw new Error(`event stream, line ${records.length}: the last record must be the end`);
  bundles.forEach((bundle, index) => {
    if (bundle.record !== 'bundle' || bundle.seq !== index + 1)
      throw new Error(`event stream, line ${index + 2}: expected the bundle with seq ${index + 1}`);
  });
  if (end.bundles !== bundles.length)
    throw new Error(`event stream: the end names ${end.bundles} bundles, the stream has ${bundles.length}`);
  return { header, bundles: bundles as Bundle[], end };
}

/** Applies one bundle to a marking. Between a start and its end the consumed tokens are in the transition. */
export function applyBundle(marking: Marking, bundle: Bundle): void {
  for (const event of bundle.events) {
    if (event.type === 'start' || event.type === 'departure')
      for (const [place, tokens] of Object.entries(event.consumed))
        marking[place] = removeTokens(marking[place], tokens);
    else
      for (const [place, tokens] of Object.entries(event.produced))
        marking[place] = addTokens(marking[place], tokens);
  }
}

/** The marking after the first `count` bundles, rebuilt from the stream alone, without a kernel (FA-44). */
export function markingAfter(
  stream: Pick<EventStream, 'header' | 'bundles'>,
  count = stream.bundles.length,
): Marking {
  const marking = { ...stream.header.initialMarking };
  for (const bundle of stream.bundles.slice(0, count)) applyBundle(marking, bundle);
  return nonEmpty(marking);
}
