# Formats

All formats are read strictly: what the tool does not support rejects the file with a message that names
the element and, where the format has lines, the line. Nothing is skipped silently; what is skipped by
design is listed here. The JSON Schemas under `docs/schemas/` are generated from the code
(`tests/docs.test.ts` keeps them in step).

Net formats are blocks at the extension point "format" and are chosen by file extension.

## wfn dialect (`.wfn`)

A text format for workflow nets without weights, initial tokens and resources.

```
start p_x "Text"
place p_x "Text"
end   p_x "Text"
t_x "Text" : p_a, p_b -> p_c, p_d
```

- One form per line. Empty lines are allowed; a comment starts at a `#` outside of a quoted text.
- The order of the lines has no meaning.
- Ids: `p_` or `t_`, then one or more of `[a-z0-9_]`. Every id is declared once.
- Exactly one `start` line. Any number of `place` and `end` lines.
- A text is everything between two double quotes; there are no escapes, so a text cannot contain `"`.
  An empty text means no label: `t_x "" : …` is a silent transition.
- Both lists of a transition are not empty, name declared places and name no place twice.
- The keyword is the explicit kind of the place (`start`, `place`, `end`) in the model.

The dialect is not extended. A net with arc weights, initial tokens, resource places, delays, other ids, a `"`
or a line break in a label, a transition without input or output, or not exactly one start place
cannot be written as wfn; `convert` then refuses and says why.

## PNML (`.pnml`)

Place/transition nets. Conventions were checked against the source of pm4py 2.7.23.15
(`pm4py/objects/petri_net/importer|exporter/variants/pnml.py`). The grammar at pnml.org and the source
of ProM were not reachable when this was written (H15 in `HANDOVER.md`).

Read:

| Element                                                        | Meaning                                                                                                                                |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `pnml` > `net`                                                 | exactly one net; its `id` is the id of the net (file name if missing)                                                                  |
| `page`                                                         | grouping, may be nested; nodes may also stand directly in `net`                                                                        |
| `place` `id`, `name/text`, `initialMarking/text`               | place, label, initial tokens (whole number ≥ 0)                                                                                        |
| `transition` `id`, `name/text`                                 | transition, label; without a name it is silent                                                                                         |
| `transition/toolspecific[@tool~"ProM"][@activity~"invisible"]` | silent transition, the convention of ProM and pm4py (`tool="ProM" version="6.4" activity="$invisible$"`); the name is then not a label |
| `arc` `source`, `target`, `inscription/text`                   | arc, weight (whole number ≥ 1, default 1)                                                                                              |
| `place/toolspecific[@tool="petri-simulator"]/kind`             | explicit kind of the place: `start`, `end`, `capacity`, `carrier`, `place`                                                             |

Skipped by design:

- `graphics` anywhere: the tool computes its own layout.
- `toolspecific` of other tools, as the standard intends.
- `finalmarkings` (written by ProM and pm4py): the tool derives the end of a run from the structure.
- The `name` of the net and of pages, the `type` of the net, ids of arcs and pages.

Rejected with element and line: every other element (for example `arctype`, `referencePlace`,
`variables`, labels of high-level nets), a `guard` attribute at a transition, `toolspecific` of
`StochasticPetriNet` (time, priority, weight), more or less than one `net`, numbers that are not whole
or too small, and XML that is not well-formed (warnings of the parser count as errors).

Written: the form pm4py writes and reads. One page, net type `pnmlcoremodel`, no namespace, an
`inscription` only for weights above 1, an `initialMarking` only above 0, the ProM convention for silent
transitions (with the id as name and as `localNodeID`), the kind of a place only if it is explicit.
Control characters in ids or labels cannot be written, and neither can a net with a delay: `convert` then
refuses and says why.

## Net as JSON (`.json`, `"format": "net"`)

The tool's own format, version 1. Schema: `docs/schemas/net.schema.json`. All fields shown are required
except `label`, `kind` and `delay`; other fields reject the file. Errors name the JSON pointer instead of a line.

```json
{
  "format": "net",
  "version": 1,
  "id": "example",
  "places": [
    { "id": "p_a", "label": "Waiting", "kind": "start", "initialTokens": 0 },
    { "id": "r_m", "initialTokens": 1 }
  ],
  "transitions": [{ "id": "t_1", "label": "Work", "delay": 3 }, { "id": "t_2" }],
  "arcs": [{ "source": "p_a", "target": "t_1", "weight": 1 }]
}
```

The model is the same content without `format` and `version`, with places, transitions and arcs in
ascending order. The version of a net is the SHA-256 over the canonical JSON (object keys sorted) of
`{ places, transitions, arcs }`; the id is a name and not part of it.

`delay` of a transition is a whole number of units of time, at least 0. It is the time until what a firing
of the transition produces is available. Firing itself takes no time: the time is at the tokens, as in
timed nets with data at tokens, where a firing gives its tokens the time from which they can be used. A
net with a delay at one of its transitions counts time (see "Scenario"). Of the three formats only this
one carries a delay.

## JSON net (`.json`, `"format": "json-net"`)

A JSON net after Fritsch, A.: Nachhaltiges Geschäftsprozessmanagement mit JSON-Netzen, 2025
(DOI 10.5445/IR/1000178542), Def. 8.5.1, version 1. Schema: `docs/schemas/json-net.schema.json`. A file
with the extension `.json` is read as the format its field `format` names. The source defines no file
format; this one is the tool's own.

```json
{
  "format": "json-net",
  "version": 1,
  "id": "example",
  "places": [
    { "id": "s1", "label": "Order", "schema": { "type": "array" }, "marking": [{ "qty": 2 }] },
    { "id": "s2", "schema": { "type": "array", "items": { "type": "object" } } }
  ],
  "transitions": [
    {
      "id": "t",
      "label": "Pick",
      "preface": "local less = order + { qty: order.qty - 1 };",
      "outputs": { "picked": "less" },
      "guard": "order.qty >= 1",
      "delay": 3
    }
  ],
  "arcs": [
    { "source": "s1", "target": "t", "filter": "$.*", "key": "at", "value": "order", "document": "whole" },
    { "source": "t", "target": "s2", "value": "picked" }
  ]
}
```

- A place has a `schema` (JSON Schema, draft 2020-12) and its initial `marking`, an array, empty if not
  given. The schema is for the marking, the array, not for one token (Def. 8.5.1 (6)). The tokens of the
  place are the children of the array.
- An arc has the filter tuple of the source: `filter` (JSONPath) and the names of the variables for the
  `key`, the `value` and the `document` around the value. A variable that is not named is not used. If
  `filter` is not given it is `$.*` at an input arc, a whole token, and `$` at an output arc, the root:
  the presets of the editor of the source (9.4.4). An arc has no weight.
- A transition has its inscription in the form that can be run (9.4.4), all in Jsonnet: `preface`,
  helpers that end with `;`; `outputs`, an expression per key or value variable of the output arcs;
  `guard`, `true` if not given. The variables of the incident arcs are in scope. `delay` is a number of
  units of time or a Jsonnet expression for it.
- The same name at several arcs means the same value. A key or value variable of an output arc that is
  also at an input arc has its value from there and takes no expression.

Rejected when read, with the element: a place without a schema, an initial marking that is not valid to
the schema, a filter expression that cannot be read, a name that cannot stand as a variable, a named key
or value variable of an output arc without a value, an expression for a variable that no output arc names
or that the binding already gives, and a delay at a transition that inserts into an existing token (an
output arc with a filter other than `$`): what is produced with a delay comes later, and the path chosen
in a token may have moved by then. Whether the Jsonnet expressions can be translated is checked when the
net is run.

Limits of this stage: a schema is only checked to be an object or a boolean, not against the meta-schema.
A filter expression is read on the initial marking of its place; one that fails later counts as a
transition that is not enabled. `convert --to json-net` writes a simple net as a JSON net: every place
takes any array, a token is `{}`, an arc moves a whole token. The formats for simple nets refuse a JSON
net.

## Scenario (`"format": "scenario"`)

Everything that determines a run and is not in the net, version 1. Schema:
`docs/schemas/scenario.schema.json`.

| Field            | Content                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `net`            | file name of the net, relative to the scenario file                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `kernel`         | id of a registered kernel (`pt`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `cases`          | number of tokens in the start place; all other places keep the initial tokens of the net. For simple nets only                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `initialMarking` | instead of `cases`: the complete marking, per place a number of tokens or, for a JSON net, the array of its documents; a place not named is empty                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `policy`         | `{ "name": … }` with the options of the policy next to the name                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `seed`           | whole number from 0 to 4294967295                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `unit`           | optional `"minutes"`, `"hours"` or `"days"`: what one unit of time is called. Display only, it changes nothing in a run and is not part of the scenario hash (the stream header). Time 0 is day 1, 0:00                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `end`            | `{ "maxSteps": n }`: the run ends when n transitions have fired and one more could                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `arrivals`       | optional list of `{ "atTime", "place", "count" }` or, for a JSON net, `{ "atTime", "place", "documents" }`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `delays`         | optional: whole units of time per transition that replace the delays of the net                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `providers`      | optional list of `{ "name", "place", … }` with the options of the provider next to them, e.g. `{ "name": "daylight", "place": "u_sonne", "period": 24, "from": 6, "until": 20 }`: the place is on from `from` until `until` of every `period` (0 <= from < until <= period). Needs a run that counts time and tokens in the place in the initial marking. With `"rests": true` the work of a transition that reads the place also rests while the provider is off: its delay is work, done only while the provider is on (begun at 16:00 with four hours of work and hours from 8 to 17, it is done at 11:00 of the next day); without it, what was begun goes on |
| `metrics`        | optional list; only `{ "name": "energy", "power": { "<transition>": watts }, "supply": "<place>" }` is known: watts of a transition while it fires (integers >= 0), and the optional place of the environment whose tokens stand for the cheap source (what is used while it is empty counts as grid power). Read in the key figures as kWh if the unit of time is hours                                                                                                                                                                                                                                                                                          |
| `variants`       | optional list of scenarios with a name, `{ "name", "note"?, "changes": [ … ] }`; see below. Not part of the scenario hash                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

### Variants

A variant is a scenario with a name that differs from this one (its base) in some assumptions: `name` (unique,
not empty), `note` (the person's words, optional) and `changes`. A change is today
`{ "assumption": "<kind>:<element>", "value": n }`: the id is the one the assumptions of the net have
(`count:r_drucker`, `cases:p_eingang`, `delay:t_druck`; the list is the column of assumptions), the value is
absolute, not a difference. The application shows a variant by setting those assumptions on the base
(command `scenario.variant`); a variant that names an assumption the net does not have is refused there, with
its name. `variants` stays in the scenario that runs and is left out of the scenario hash, like `unit`: a run is
the same whether or not variants are listed. (An empty list does count, as before: it was part of the
hash of the expected runs.) Example: `examples/sortierung.scenario.json`.

`changes` is a union with one member today. A member for a change to the net, the content of a change set
(FA-103, FA-104), is meant to follow, so that a scenario can change the net as well as the assumptions.
Nothing of it is built: such a member is refused by the schema.

At most one of `cases` and `initialMarking` is given; without both the net starts in its own initial
marking. `cases` needs a net with exactly one start place. Without a scenario the default applies: `cases`
1, policy `random`, seed 1, `maxSteps` 10000; for a net without a unique start place the net's own initial
tokens instead of `cases`; for a JSON net the kernel `json` and its own initial marking.

For a JSON net `cases` is refused: its tokens are documents. An arrival names the `documents` that come
into the place; they are added at the end of its array, and the place must take them by its schema. Among
several bindings of the transition the policy has chosen, the generator draws under `random` and
`weighted`, and the first is taken under `priority`. A transition with one binding takes no number from
the generator, so the runs of simple nets are what they were. A delay of `delays` also replaces an
expression for the delay in the net.

A run counts time if a transition of the net has a `delay` or the scenario has `delays`, even an empty
object. Otherwise every bundle is one step: its time is its number, and a firing starts and ends in it.

In a run that counts time a transition fires at once: it takes its tokens, and what it produces is
available after its delay. The delay is the one of the net unless `delays` names the transition; a
transition without a delay produces at once. Tokens that are not yet available are in no place. So a
transition that is enabled again fires again while tokens of its earlier firings still wait. How many
firings wait at once is decided by the net alone: by a place with one token per server, taken by the
firing and produced again with its delay, by the same transition or by a later one. At every point in
time what is due comes first: tokens that become available, in the order of their firings, before an
arrival. Then the policy fires what is enabled, one firing per bundle. If nothing can happen now, time
passes to the next tokens or arrival. `atTime` of an arrival is then a time, and tokens that wait always
become available, even when `maxSteps` firings have been made.

Options of the policies:

| Policy     | Options                                                                                             |
| ---------- | --------------------------------------------------------------------------------------------------- |
| `priority` | `order`: list of transitions, highest rank first; the others follow in ascending order of their ids |
| `random`   | none                                                                                                |
| `weighted` | `weights`: whole number from 1 to 1000000 per transition; default 1                                 |
| `manual`   | none; the caller chooses every transition                                                           |

## Event stream (`.jsonl`, `"format": "event-stream"`)

A run as JSON lines: one header, one line per bundle, one end. Schema of a line:
`docs/schemas/event-stream-record.schema.json`. The header names the version: 1 for a simple net, whose
tokens are numbers, 2 for a JSON net (see below).

```json
{"record":"header","format":"event-stream","version":1,"net":{"id":"druckfertigung","hash":"…"},"scenarioHash":"…","kernel":"pt","seed":1,"initialMarking":{"p_eingang":3}}
{"record":"bundle","seq":1,"time":1,"events":[{"type":"start","transition":"t_eingang","consumed":{"p_eingang":1}},{"type":"end","transition":"t_eingang","produced":{"p_wartet":1}}]}
{"record":"bundle","seq":5,"time":5,"events":[{"type":"arrival","place":"p_eingang","produced":{"p_eingang":2}}]}
{"record":"end","reason":"completed","bundles":17}
```

A provider takes tokens out of its place with a `departure` event, the mirror of an `arrival`:
`{"type":"departure","place":"u_sonne","consumed":{"u_sonne":[…]}}` (a number of tokens in version 1,
`remove` of the documents in version 2). It has no transition and is no firing.
The serialization is fixed, so that equal runs are equal files:

- UTF-8, one JSON object per line, `\n` after every line including the last, no other white space.
- Fields in the order shown above. An event has `type`, then `transition` or `place`, then `consumed`
  or `produced`. A `start` whose firing has a delay then has `until`, the time from which what it produces is available. If its work rests behind a provider (`rests` in the scenario), it also has `rests`, the place of that provider; `until` then holds more than the work. The
  optional `case` field is reserved for a later stage and is not written.
- Whole numbers only in version 1.
- Markings (`initialMarking`, `consumed`, `produced`) name only places with tokens. Their places are in
  ascending order of the UTF-16 code units of the id; ids that are canonical array indices (`"0"`,
  `"17"`) come first in numeric order, as ECMAScript orders object keys.
- `seq` counts the bundles from 1. `time` is the time of the bundle: in a run that does not count time it
  equals `seq`, otherwise it is the time of the run, and several bundles may share it.
- `reason` is `completed`, `dead` or `maxSteps`; `bundles` is the number of bundles.

In this stage the tokens of a place are a whole number. Start and end of a firing are in the same
bundle if it has no delay. Otherwise the `start` is the firing, and the `end` is a bundle of its own at the
time `until` names: the moment at which what was produced becomes available. Every marking of the run follows from the header and the bundles
alone: start with `initialMarking`, subtract `consumed` at a `start` or `departure`, add `produced` at an `end` or
`arrival` (`markingAfter` in `@petri/engine`).

Version 2, the run of a JSON net (kernel `json`):

```json
{"record":"header","format":"event-stream","version":2,"net":{"id":"lieferung","hash":"…"},"scenarioHash":"…","kernel":"json","seed":1,"initialMarking":{"s2":["PC Mouse","PC Mouse","USB Cable"]}}
{"record":"bundle","seq":1,"time":1,"events":[{"type":"start","transition":"t","consumed":{"s2":{"remove":[{"path":"/2","value":"USB Cable"}]}},"binding":{"packageItem":"USB Cable","storagePos":2}},{"type":"end","transition":"t","produced":{"s3":{"insert":[{"path":"/0/package","key":"-","value":"USB Cable"}]}}}]}
```

- In a marking a place has its array of documents. `consumed` has per place `{ "remove": [...] }`, the
  values a firing took out with their path expressions (JSON Pointer) in that array. `produced` has per
  place `{ "insert": [...] }`: the values put in, each at the node of a path expression under a key or
  index; `-` appends to an array. A place named in `consumed` or `produced` need not gain or lose a
  token: a value may be a part of a token.
- A `start` has the `binding` after `consumed`: the values of the variables under which the transition
  fired.
- A marking follows as before: at a `start` the values of `remove` are removed in their order, at an
  `end` or `arrival` the values of `insert` are inserted in theirs. Where a place is in the preset and
  the postset of the transition, the paths are those that hold for removing first and inserting then.
- Numbers are those of the documents and may have a fraction. They are written as ECMAScript writes a
  number. The keys of an object keep the order they have in the document; what Jsonnet computed has its
  keys in ascending order.

## Batch result (`"format": "batch-result"`)

Output of `petri batch`, version 1: `net` (id and hash), `runs`, `firstSeed`, `firings` (number of
firings per transition over all runs), `endReasons` (share of the runs per reason, 0 to 1) and `steps`
(`min`, `mean`, `max` of the firings per run). Run i uses the seed `firstSeed + i`, modulo 2^32.

## Findings (`"format": "findings"`)

Output of `petri validate --json`, version 1: `net` (id and hash) and `findings`. A finding has `rule`
(the id of the check, a slash, the rule), `severity` (`error`, `warning` or `note`), `elements` (ids of
the places and transitions concerned) and `message` with one sentence in German (`de`) and English
(`en`). Without `--json` the findings are printed as one line each, in English.

## Structure report (`"format": "structure-report"`)

Output of `petri analyze`, version 1. The basis of the domain view; it holds no names of a language, no
pictures and no geometry.

| Field         | Content                                                                                                                                                                                                |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `net`         | id and hash of the net as it was read                                                                                                                                                                  |
| `notes`       | findings of the entry rule (a removed transition without preset) and notes on kinds of nodes                                                                                                           |
| `elements`    | per place and transition: `id`, `type`, `label`, `kind`, `idiom`; an occupancy names its `transitions`, a circulation the transitions where a carrier is taken (`takenAt`) and returned (`returnedAt`) |
| `arcs`        | the arcs that have an idiom: `group` (weight above 1) or `path` (directly inside a rest)                                                                                                               |
| `fragments`   | the root of the tree of fragments                                                                                                                                                                      |
| `frequencies` | how often each idiom occurs                                                                                                                                                                            |

A fragment has `id` (`f1`, `f2`, … in the order of the tree), `pattern` (`sequence`, `conflict`, `split`,
`loop`, `rest`), `idiom` (`sequence`, `return-path` or `area`; none for a conflict or split), `entry`,
`exit` and `content`: element ids and fragments in the order of the flow; for a conflict or split its
branches, return paths last; for a rest its inner elements and fragments, with its remaining arcs in
`arcs`. Entry and exit are elements of the fragment around it.

## Language (`"format": "language"`)

The types of a use case over the idioms, version 1. Schema: `docs/schemas/language.schema.json`.

```json
{
  "format": "language",
  "version": 1,
  "id": "druckfertigung",
  "types": [
    {
      "id": "drucker",
      "singular": "Drucker",
      "plural": "Drucker",
      "idiom": "station",
      "picture": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\">…</svg>"
    }
  ]
}
```

- `idiom` is one of the 15 idioms with a picture of its own. The form of the picture is that of the idiom.
- `picture` is optional: SVG that is shown inside that form. Allowed are `svg`, `g`, `path`, `rect`,
  `circle`, `ellipse`, `line`, `polyline` and `polygon` with geometric attributes, `fill` and `stroke` only
  as `none` or `currentColor`, at most 8192 characters, with a `viewBox`. Anything else drops the type.
- Instead of a picture a type may name a built-in `symbol` (`parcel`, `document`, `person`, `vehicle`,
  `gear`) or an `emoji`: exactly one, as a reader sees it. An emoji is drawn as the device draws it and
  does not follow the colours of the tool.
- A type over `station`, `join`, `split` or `exit` may bring `faces` instead: what stands on its footprint,
  see below. A type has at most one of `picture`, `symbol`, `emoji` and `faces`.
- `origin` (`user`, `llm` or `default`) is set by the tool: a type read without it is `user`. A file the
  tool wrote keeps what it states.
- The id of a type must not be the name of an idiom: those name the standard types, which every language
  has without listing them.
- A language holds no quantities, times, weights, probabilities, conditions or elements of a net.

A file of the wrong form is rejected. A faulty type is dropped with a finding.

### Faces

```json
"faces": {
  "seat": [62, -8],
  "parts": [
    { "kind": "box", "x": 37, "y": 22, "w": 50, "d": 30, "h": 28, "tone": "wood" },
    { "kind": "rect", "x": 52, "y": 2, "w": 20, "h": 12, "r": 2, "tone": "paper-1" }
  ]
}
```

A picture of faces stands on a footprint and is seen from the front and a little from above. The footprint
is 124 wide and 76 deep. `x` runs from 0 to 124. `y` grows downwards with 0 in the middle of the footprint;
its back edge lies at -38, its front edge at 38. What stands rises towards -90, and the plan keeps room for
what rises above the footprint. The parts are drawn in their order, later ones over earlier ones, at most
40 of them.

| Part      | Fields                              | Meaning                                                                                |
| --------- | ----------------------------------- | -------------------------------------------------------------------------------------- |
| `box`     | `x, y, w, d, h, tone`, optional `z` | A cuboid: `y` is its front bottom edge, `z` lifts it. Its top is seen above its front. |
| `rect`    | `x, y, w, h, tone`, optional `r`    | A flat face; `x, y` is its upper left corner, `r` rounds its corners.                  |
| `ellipse` | `cx, cy, rx, ry, tone`              | An ellipse around its middle.                                                          |
| `poly`    | `points, tone`                      | A filled polygon of 3 to 8 points `[x, y]`.                                            |
| `line`    | `points, width, tone`               | A stroke with round ends through 2 to 6 points, at most 20 wide.                       |

`rect`, `ellipse` and `poly` may carry an `opacity` from 0.2 to 1. A `box` names a family of tones (`steel`,
`blue`, `wood`, `paper`): its top gets the light step, its front the middle one. Every other part names a
step: `steel-1` to `steel-3`, `blue-1` to `blue-3`, `wood-1` to `wood-3` (1 light, 3 dark), `paper-1`,
`paper-2` or `dark`. There are no other colours: the marker and the colours of the states stay reserved.
`seat` is optional: the point where the object is shown that the station works on.

A part of the wrong form or outside the frame is dropped with a warning (`language/faces`); the rest of the
picture is drawn. Faces on a type over another idiom drop the type.

Two types that share a picture (the same symbol, the same emoji or the same drawing) or a name
(`singular`, without regard to case) stay, each pair with a warning: a reader tells types apart by
picture and name. Where these rules come from is said in `docs/ARCHITECTURE.md`.

## Mapping (`"format": "mapping"`)

The assignment of a net to a language, version 1. Schema: `docs/schemas/mapping.schema.json`. The pictures
of the process have no geometry in it: the tool computes where they stand. Only scenery is placed by hand.

```json
{
  "format": "mapping",
  "version": 1,
  "net": { "id": "druckfertigung", "hash": "…" },
  "language": { "id": "druckfertigung", "hash": "…" },
  "entries": [
    { "key": "t_druck", "type": "drucker", "name": "Drucker" },
    { "key": "p_gedruckt", "type": "ablage", "name": "Ablage am Drucker", "shows": "teil" }
  ]
}
```

`key` is the id of an element or a fragment with a picture in the structure report. `type` is the id of a
type of the language, or the name of an idiom for its standard type. `origin` is set by the tool, as in a
language.

`shows` is allowed at a place of the case flow and says as what its objects appear: the id of a type over
the idiom `object`, or `object` for the standard object. An object changes its look at the end of a firing;
in work at a station it still looks as at the place it came from. Without `shows` the one type of the
language over `object` applies, if there is exactly one, otherwise the standard object.

An entry is dropped and replaced by the generic one (standard type, the label or id as name), with a
finding, if its key is unknown or occurs twice, its type is unknown or has another idiom than its carrier,
or its `shows` is at the wrong carrier or names no object type. A hash of the net or the language that does
not fit is a warning. The hash of a language is the SHA-256 over the canonical JSON of its file.

A type of the language that no entry uses, neither as `type` nor in `shows`, is a note. The one type over
`object` that applies by itself counts as used.

`decor` is optional scenery: what stands around the process and takes no part in it.

```json
"decor": [
  { "kind": "zone", "box": [40, 440, 720, 36], "name": "Gehweg" },
  { "kind": "furniture", "box": [60, 70, 150, 26], "name": "Regal 1" },
  { "kind": "label", "at": [60, 30], "text": "Halle 2" },
  { "kind": "scale", "at": [820, 470], "length": 100, "text": "5 m" }
]
```

- A `zone` is a named area of the floor, `furniture` something that stands on it, a `label` a text, a
  `scale` a bar of a length with what that length stands for. `name` is optional.
- Coordinates are those of the computed plan, in its units: the origin is the upper left corner of the
  plan, `box` is x, y, width and height. Scenery may lie outside of the plan; the hall grows around it.
- Scenery holds no quantities, times or conditions and changes nothing a net does. The plan of the
  process stays the computed one, whatever the scenery.
- A piece of the wrong form is dropped with a finding, and so is furniture that would stand on a picture
  of the process. A zone may lie under pictures. At most 200 pieces are drawn.
- The plan follows the net: after a change to the net, scenery may no longer fit. The warning about the
  hash of the net says when a mapping belongs to another version.

## Enrichment (`"format": "enrichment"`)

What an interview adds to a simple net so that its runs say something, version 1. Schema:
`docs/schemas/enrichment.schema.json`. A simple net has no resources, no durations and no load; they are
said in the interview. Example: `examples/druckfertigung.enrichment.json`.

```json
{
  "format": "enrichment",
  "version": 1,
  "net": "druckfertigung.wfn",
  "resources": [
    {
      "id": "r_drucker",
      "name": "Drucker",
      "count": 2,
      "takenAt": ["t_druck"],
      "source": "Wir haben zwei Drucker, die laufen nebeneinander."
    }
  ],
  "durations": [
    { "transition": "t_druck", "value": 8, "source": "Ein Druck läuft im Schnitt acht Stunden." },
    { "transition": "t_entnahme", "value": 3, "estimated": true }
  ],
  "cases": { "value": 4, "source": "Morgens liegen meistens vier Aufträge da." },
  "arrivals": [{ "atTime": 6, "count": 2, "source": "Gegen Mittag kommen noch einmal zwei dazu." }],
  "providers": [
    {
      "name": "daylight",
      "id": "u_sonne",
      "label": "Sonne",
      "period": 24,
      "from": 6,
      "until": 20,
      "takenAt": ["t_druck"]
    }
  ],
  "metrics": [{ "name": "energy", "power": { "t_druck": 250 }, "supply": "u_sonne" }]
}
```

- The file is no net and no scenario. Loaded, it is a change set to the net that is proposed
  (`change.propose`): the views show the net it would give, and nothing changes until it is confirmed as a
  whole, or rejected.
- A resource becomes a place with the id `id`, the label `name` and `count` tokens, with an arc to every
  transition of `takenAt` and an arc back from every transition of `returnedAt`; without that field the
  transitions that take it free it again. The id must be new in the net, and the structure must take the
  place for a resource (a capacity or a carrier); otherwise the file is refused with the reason.
- A duration becomes the delay of its transition, in units of time, so the run counts time.
- `cases` are the cases at the start, `arrivals` those that come later; both go to the scenario, at the
  start place. A net without exactly one start place takes neither.
- A provider (only `daylight`) becomes a place `id` with the label `label` and one token, with an arc in and
  an arc out for every transition of `takenAt` (a self-loop, so the place lies on the structure and the
  steps read it), and an entry of `providers` in the scenario (`place`, `period`, `from`, `until`, and `rests` if the
  enrichment says so: the work of those steps then rests while the provider is off).
  It needs `0 <= from < until <= period`. The id must be new and the structure must take the place for a
  capacity. A scenario that has a provider already refuses it.
- A metric (only `energy`) becomes an entry of `metrics` in the scenario: `power` in watts per transition,
  `supply` the place that stands for the cheap source (absent if no provider is proposed). A scenario that
  has a metric already refuses it. Both kinds of net take it.
- `unit` (`{ "value": "hours", "source": … }`, value `minutes`, `hours` or `days`) becomes `unit` of the scenario,
  unless the scenario has a unit already; then nothing of it is proposed.
- `source` holds the words of the interview a value comes from, `estimated` says that its number is an
  estimate. Neither changes a run. Both are shown next to the value, before and after it is confirmed.
- `variants` is a list of scenarios with a name, as the scenario says them (`name`, `note`, `changes`) and a
  `source`. The ids of the assumptions are those the net has once the enrichment is confirmed. They are written
  to `variants` of the scenario: a variant of the same name is replaced, the others stay. An enrichment that
  holds only variants is a proposal as well.
- `net` names the file the enrichment was made for. It is not compared with the loaded net: an
  enrichment that names a transition the net does not have is refused.
- The format is made for simple nets: they are the input the method expects, and the example is one.
  A JSON net takes resources and durations as well, built on its file and checked like one:
  - A resource becomes a place whose tokens are documents with a name each (`{ "name": "Drucker 1" }`,
    `{ "name": "Drucker 2" }`). Each transition of `takenAt` takes one document and puts it back; the
    variable of the two arcs is the `id` of the resource. So the id must be a name for a variable that
    the transition does not use yet. `returnedAt` is refused: a document that is held over steps would
    have to travel with the case, and the file does not say how.
  - A duration is a whole number and stands in place of an expression the transition had as its delay.
  - `providers` are refused: a JSON net says its influence in its own places and its scenario.
  - `cases` and `arrivals` are refused: they say a number, and the cases of a JSON net are documents,
    which come with its scenario.

## Conversion (`"format": "conversion"`)

The content of a change to the net, never a file of its own: it is made in the interface (the button "JSON-Netz
bilden" of the interview page, H171) and has no schema file, since the content of a change set is open
(`docs/schemas/commands.json`). It writes a simple net as a JSON net, together with its scenario:

```json
{
  "format": "conversion",
  "to": "json-net",
  "enrichment": { "format": "enrichment", "version": 1, "net": "..." }
}
```

- `to` is `json-net`, the only target. `enrichment` is optional: an enrichment in the form above.
- Applied to a simple net, the enrichment comes first, on the simple net, exactly as an enrichment alone is
  applied (net and scenario); then both are converted. The net goes through `formats.get('json-net').write`
  (`fromSimple`, FB-15): every token is an empty document `{}`, every arc moves a whole document, every guard
  is open. A net the format refuses (an arc with a weight above 1) is refused with its message.
- The scenario gets the kernel `json`. `cases` and the numbers of `initialMarking` (or the marking of the
  net) become one complete `initialMarking` of documents `{}`, the start place with as many as the cases; an
  arrival with `count` arrives with that many `documents`. `delays`, `providers`, `metrics`, `unit`,
  `variants`, `policy`, `seed` and `end` stay. A resource is a place of `{}` like every token; it has no name.
- A JSON net is refused: "conversion: the net is a JSON net already". `change.propose` checks that the run
  starts; `change.confirm` sets net and scenario in one step, the mapping and the interview follow the net
  (the ids do not change), undo gives the simple net and its scenario back. It is refused while a variant is shown.

## Interview (`"format": "interview"`)

The answers of the interview page (`docs/INTERVIEW.md`), bound to the net they were given for. Schema:
`docs/schemas/interview.schema.json`.

```json
{
  "format": "interview",
  "version": 1,
  "net": { "id": "druckfertigung", "hash": "..." },
  "answers": {
    "1.4": { "value": "hours" },
    "2.3:t_druck": { "text": "Drucker", "count": 2, "note": "Wir haben zwei Drucker." },
    "2.4:t_druck": { "value": 8, "estimated": true },
    "3.2:arrivals": { "value": 6 }
  }
}
```

- The key of an answer is the id of its question; a question about an element has `"<id>:<element>"`. The
  rate of question 3.2 is four answers: `3.2:arrivals`, `3.2:period`, `3.2:periods`, `3.2:random`. The
  influence of 1.5 is five: `1.5a:name` (`text`), `1.5a:from`, `1.5a:until`, `1.5a:period` (`value`, whole
  numbers) and `1.5a:steps` (`value`, a list of transition ids). The power of 3.3 is `3.3a:<transition>`,
  a number in watts. The scenarios of 3.4a are `3.4a:1` to `3.4a:5`: `text` is the name, `note` the words of
  the person, `changes` a list of `{ "assumption", "value" }` as in the scenario. Example:
  `examples/druckfertigung.interview.json`.
- An answer has only the fields its question uses: `text` (words, a resource name, the "other" of 3.1), `value`
  (number, yes/no, the id of an option, or a list of ids), `count`, `estimated`, `changes` (3.4a only) and `note`, the person's own
  words, which become the `source` of a value proposed from the answer (else `Interview <id>`).
- `net.hash` is the hash of the net. The command `interview.set` refuses an interview of another net or
  another version of it. Loading a net clears the interview; confirming an enrichment moves it to the new net.
- Questions of text and choice kinds are not turned into values; they are kept for the copilot.

## Saved proposal of the copilot (`"format": "copilot-proposal"`)

A proposal of the copilot column with its sentence and provenance, saved as `<net>.proposal.json` from the
card and loaded again with "Laden" (schema: `docs/schemas/copilot-proposal.schema.json`). Loaded, it makes no
call: the saved answer goes through the same check as a live one and leads to the same card and change set.

```json
{
  "format": "copilot-proposal",
  "version": 1,
  "net": { "id": "druckerei-daten", "hash": "…" },
  "sentence": "jeder Druck braucht 300 Watt",
  "conversation": [{ "by": "person", "text": "…" }, { "by": "copilot", "text": "asked: …" }],
  "llm": {
    "route": "server",
    "model": "gemma4:26b",
    "params": { "stream": false, "response_format": "json_schema" },
    "template": { "id": "sidebar", "version": 2 },
    "request": { "system": "…", "user": "…" },
    "answer": "{\"kind\":\"proposal\", … }",
    "at": "2026-12-07T10:00:00.000Z"
  }
}
```

- `net` is the net it was made for. A file for another net or another version of it (another hash) is refused.
- `conversation` is the conversation before the sentence, at most its last 12 turns (template version 2): what
  the person said, what the copilot asked (`asked: …`) or proposed (`proposed (<status>): <note>`). Files of
  version 1 of the template have `previous` instead, the last question; they are read as a conversation of it.
- `from: "sentence"` means any sentence of the person in the conversation, not the words of the copilot.
- `llm` is the provenance of a change set from the copilot (RC-6): the `llm` field of a change set has the
  same form. `answer` is the text as it came, `at` an ISO time set by the interface. The request holds the
  system and the user text of the template; the schema of the answer belongs to the template version.
- The answer is JSON `{ kind, note, question, values }` (`kind` is `proposal` or `question`); each value has
  `assumption` (`<kind>:<element>`), `value`, `quote` (word for word from the source), `from` (`sentence`,
  `net` or `interview`) and `estimated`.
- For the data of the cases (template `case-data`, H173) `llm.template.id` is `case-data`, `sentence` is empty and the answer is
  `{ note, fields, guards, updates, delays, missing }`; loading it makes no call and builds the same card and change set.
  The content of that change set is `{ format: "case-data", version: 1, fields, guards, updates, delays }` (a JSON net), or a
  conversion with it as `data`. Applying it also gives every case the field `case_id`, its running number (a field of that name
  cannot be proposed; where branches join, only parts with the same number meet), and every document of a capacity a `name`
  ("Drucker 1"), which a rule of a step that uses the capacity reads as `<place id>.name` (H174).
- A change set from the copilot has `origin: "llm"` and the field `llm`; a change set without it is `user`.
