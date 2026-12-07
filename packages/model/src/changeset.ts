import Type, { type Static } from 'typebox';

/** Where a change set from the copilot comes from, and how to repeat it (RC-6). */
export const Provenance = Type.Object(
  {
    /** The route of the call: `server`, `own` or `cloud`. */
    route: Type.String(),
    model: Type.String(),
    /** What was set for the call, as the route reports it. */
    params: Type.Record(Type.String(), Type.Unknown()),
    template: Type.Object({ id: Type.String(), version: Type.Integer() }, { additionalProperties: false }),
    request: Type.Object({ system: Type.String(), user: Type.String() }, { additionalProperties: false }),
    /** The answer as text, unchanged. */
    answer: Type.String(),
    /** The time of the call as an ISO string. The interface sets it; no core package reads a clock (R-4). */
    at: Type.String(),
  },
  { additionalProperties: false },
);
export type Provenance = Static<typeof Provenance>;

/** A proposed change to the net or the scenario, with origin and status (FA-103). */
export const ChangeSet = Type.Object(
  {
    id: Type.String({ minLength: 1 }),
    target: Type.Union([Type.Literal('net'), Type.Literal('scenario')]),
    /**
     * Net: lines of the forms `ADD line`, `MOD line` and `DEL key` on the text in the wfn dialect (FA-104).
     * JSON net: a part of its file, whose places, transitions and arcs replace those with the same key.
     * Either, also: an enrichment, the resources, durations and load of an interview, with the load
     * going to the scenario when the change is confirmed. It is made for simple nets.
     * Or a conversion `{ format: 'conversion', to: 'json-net', enrichment? }`: a simple net written as a JSON net,
     * with the enrichment applied first, and the scenario written for it (docs/FORMATS.md).
     * Scenario: the complete new scenario.
     */
    content: Type.Unknown(),
    /** Who proposed the change: `user`, or `llm` with its provenance. */
    origin: Type.Union([
      Type.Literal('user'),
      Type.Literal('llm'),
      Type.Literal('default'),
      Type.Literal('net'),
    ]),
    status: Type.Union([Type.Literal('proposed'), Type.Literal('confirmed'), Type.Literal('rejected')]),
    note: Type.String(),
    /** For `origin: 'llm'`: how the proposal came about (RC-6). */
    llm: Type.Optional(Provenance),
  },
  { additionalProperties: false },
);
export type ChangeSet = Static<typeof ChangeSet>;
