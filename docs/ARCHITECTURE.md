# Architecture

State: work packages AP0 to AP6. Decisions and deviations from the order are logged as H points in
`HANDOVER.md`; this file describes the structure they led to.

## Packages

One repository, npm workspaces, TypeScript sources consumed directly (no build step per package).

| Package       | Content                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Depends on                                               |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `model`       | `Net` (types and schema), `normalizeNet`, `netHash`, `checkWellFormed`, `analyzeRoles`, `createRegistry`, `assertValid`, `sha256`                                                                                                                                                                                                                                                                                                                         | typebox                                                  |
| `kernel-api`  | `Kernel`, registry `kernels`, token helpers, contract test                                                                                                                                                                                                                                                                                                                                                                                                | model                                                    |
| `kernel-pt`   | kernel `pt`                                                                                                                                                                                                                                                                                                                                                                                                                                               | kernel-api, model                                        |
| `kernel-json` | kernel `json` for JSON nets (Fritsch 2025, Def. 8.5.2 and 8.5.3): `createJsonKernel`, `prepareJsonKernel` (loads Jsonnet, once, before a kernel is created), `checkInscriptions`, `BINDING_LIMIT`                                                                                                                                                                                                                                                         | kernel-api, json-data, jsonnet, model                    |
| `formats`     | registry `formats` with `wfn`, `pnml`, `json`, `json-net`; `formatFor`; `FormatError`; contract test                                                                                                                                                                                                                                                                                                                                                      | model, @xmldom/xmldom                                    |
| `scenario`    | `Scenario` schema, `checkScenario`, `defaultScenario`, `scenarioHash`                                                                                                                                                                                                                                                                                                                                                                                     | model                                                    |
| `engine`      | `createRun`, `runToEnd`, `batch`, registry `policies`, `createRng`, event stream, contract test                                                                                                                                                                                                                                                                                                                                                           | kernel-api, model, scenario                              |
| `checks`      | registry `checks` with `wellformed` (FA-50), `workflow` (FA-51), `soundness` (FA-52, FA-53), `boundedness` (FA-54), `json-net`; `explore` (reachability graph); contract test                                                                                                                                                                                                                                                                             | model                                                    |
| `json-data`   | JSON data for JSON nets after Fritsch 2025, chapter 8: path expressions (`select`, `parent`, `key`, `env`), `conflict`, `order`, `remove`, `insert`, `deepRemove`, `deepInsert`, `filter` (JSONPath), `faults` (JSON Schema); `checkJsonNet`: what can be said about a JSON net without evaluating it                                                                                                                                                     | model, jsonpath-plus, @cfworker/json-schema              |
| `jsonnet`     | `loadJsonnet`: the official Go implementation of Jsonnet as WebAssembly, called without a promise; its Go source, `build.sh` and the built file                                                                                                                                                                                                                                                                                                           | none                                                     |
| `structure`   | `analyzeStructure` (entry rule, kinds, decomposition, idioms, structure report), `IDIOMS`                                                                                                                                                                                                                                                                                                                                                                 | model                                                    |
| `domainview`  | `domainView` (language, mapping, geometry for a net), `view` (state picture), `animate` (motions and record), `transitionFigures`, `placeFigures` and `runFigures` (figures of a run), `readLanguage`, `resolveMapping`, `checkPicture`, `layout`                                                                                                                                                                                                         | engine, kernel-api, model, structure, @xmldom/xmldom     |
| `commands`    | `createApp` (state, `dispatch`, undo and redo), `commandDirectory`, `applyNetChange`, `previewChange`, selectors `markingOf`, `enabledOf`, `endOf`, `assumptionsOf`, `withAssumption` and `withSeed` (what a run assumes, set from the domain view), `enrichNet` and `enrichScenario` (what an interview adds to a simple net), `enrichmentFromInterview` (the interview file turned into one), `outcomeOf` and `outcomeFor` (the figures of a whole run) | domainview, engine, formats, kernel-api, model, scenario |
| `copilot`     | extension point "LLM connection": registry `llms` with `openai` (OpenAI-compatible: the server of the page, Ollama) and `recorded` (fixed answers, for tests); request and result types, reason codes, `llmContract`. No DOM, no Node, no network of its own: the caller brings `fetch`                                                                                                                                                                   | model, typebox                                           |
| `cli`         | `petri validate`, `analyze`, `run`, `batch`, `convert`                                                                                                                                                                                                                                                                                                                                                                                                    | all of the above, Node                                   |
| `web`         | the application: registry `views` with the domain view and the net view, the block `anthropic` of `llms` (the SDK `@anthropic-ai/sdk`, loaded as a chunk of its own when the cloud is used), the copilot column with settings and consent, workspace, run bar, tabs, checks in a worker, all texts in `texts.ts`; contract test                                                                                                                           | all core packages, react, @dagrejs/dagre, the DOM        |

**Core packages** are all packages except `cli` and `web`. They run in the browser and under Node and
depend on neither. This is enforced, not just intended:

- `tsconfig.core.json` compiles them with `lib: ["ES2022"]` and without any `@types`, so a DOM or Node
  global does not type-check.
- Biome forbids imports of Node modules and the globals `Date` and `performance` in them (`biome.json`).
- `tests/docs.test.ts` fails if a core source contains `Math.random`.

## Extension points

Whatever is meant to be exchangeable is a **block** at an **extension point**. A block is an object
with `id`, `names` (German and English), `optionsSchema` (JSON Schema) and the functions of its point.
It registers itself when its module is imported:

```ts
import { kernels } from '@petri/kernel-api';

kernels.register({ id: 'pt', names: { de: '…', en: '…' }, optionsSchema, create });
```

No package holds a list of blocks. Consumers ask the registry (`get(id)`, `all()`); an application
decides what exists by what it imports. Every extension point has a contract test that every block
passes; `tests/blocks.test.ts` runs it for everything that is registered.

| Extension point | Registry                         | Contract test                | Blocks in this stage                                 |
| --------------- | -------------------------------- | ---------------------------- | ---------------------------------------------------- |
| Kernel          | `kernels` in `@petri/kernel-api` | `@petri/kernel-api/contract` | `pt`                                                 |
| Format          | `formats` in `@petri/formats`    | `@petri/formats/contract`    | `wfn`, `pnml`, `json`                                |
| Firing policy   | `policies` in `@petri/engine`    | `@petri/engine/contract`     | `priority`, `random`, `weighted`, `manual`           |
| Check           | `checks` in `@petri/checks`      | `@petri/checks/contract`     | `wellformed`, `workflow`, `soundness`, `boundedness` |
| View            | `views` in `@petri/web`          | `@petri/web/contract`        | `domain`, `net`                                      |
| LLM connection  | `llms` in `@petri/copilot`       | `@petri/copilot/contract`    | `openai`, `recorded`; `anthropic` in `@petri/web`    |

Provider and metric have no blocks in this stage.

An LLM connection takes a request (`system`, `user`, the JSON Schema of the answer, `model`) and the options
(address, optional key, an injected `fetch`, an abort signal, the time limit) and returns the text of the
answer with the model and the parameters that were set, or a failure with a reason (`unreachable`,
`unauthorized`, `notFound`, `busy`, `timeout`, `aborted`, `refused`, `truncated`, `badResponse`,
`httpError`). It never throws. `openai` asks for JSON by `json_schema`, then `json_object`, then plain,
and moves on only after a 400 or 422. `anthropic` is in `packages/web` because the SDK brings DOM types.

Proof of the seam: `tests/blocks.test.ts` registers a second kernel (`safe`), passes the contract test
with it and runs a scenario on it, without a change to any package. `tests/web.test.ts` does the same
with a second view (`list`).

## Determinism (R-4)

- Chance comes only from `createRng(seed)`: mulberry32, 32-bit integer arithmetic only. Seed 1 yields
  2693262067, 11749833, 2265367787, 4213581821. `int(n)` draws by rejection, without floats.
- Ids are processed in ascending order of their UTF-16 code units everywhere (kernel, policies, files).
  The order of lines or elements in a net file has no effect.
- The event stream has a fixed serialization (`docs/FORMATS.md`).
- A net and a scenario have a version: SHA-256 over their canonical JSON.

`tests/golden/streams` holds the expected stream of every example with every policy. The same code
(`tests/streams.ts`) produces them under Node (`tests/golden.test.ts`) and inside a browser page
(`tests/browser/determinism.test.ts`), and both compare against the same files.

## A run

`createRun(net, scenario)` builds the kernel named by the scenario, sets the initial marking and returns
a `Run`. One call of `step()` produces one bundle:

1. If the next arrival of the scenario is due (its `atTime` is not after the time of the next bundle),
   or no transition is enabled and an arrival is pending, the arrival is the bundle.
2. Otherwise the policy chooses one of the enabled transitions. It fires; the bundle holds a `start`
   event with the consumed tokens and an `end` event with the produced tokens.

A run counts time instead of steps if the net has a delay or the scenario sets one (`isTimed`). The
definition follows timed nets with data at tokens: firing is atomic and takes no time, the time is at the
tokens. A delay is the time until what a firing produces is available. The state of a run is therefore
always a marking, of tokens that are available and tokens that wait, and nothing is "in" a transition.
This holds unchanged for a kernel with data at tokens, where one transition stands for many: the delay of
a firing is named by the kernel (`Firing.delay`), which can compute it from the binding. The kernel for
place/transition nets returns the `delay` of the transition; the delays of a scenario reach it as a net
with those delays in place. The kernel still knows nothing of the time of the run: it fires at once, and
the engine takes what was produced out again and keeps it until it is due. One call of `step()` still
gives one bundle: what is due now comes first, tokens that become available before an arrival; then the
policy fires one of the enabled transitions; if nothing can happen now, time passes to the next of the
two. A `start` names the time from which its tokens are available (`until`), the `end` is that moment,
and bundles may share a time. `stateAfter` lists the
firings whose tokens wait, with the time of the firing and the time from which they are available
(`ViewState.running`), and the time shown. The views draw them as work in progress at the transition.

### The kernel for JSON nets

A scenario selects it with `"kernel": "json"`. Jsonnet has to be loaded before a kernel is created:
`prepareJsonKernel(bytes)` once, by the command line before `main`, by a test before its runs, by a page
before it opens a JSON net.

The marking of a place is an array, its children are the tokens. What a firing moves is a `Removal` or an
`Insertion`: values at path expressions. `tokenCount`, `addTokens` and `removeTokens` of `kernel-api` know
both representations, the number of a simple net and these, so that the engine, the event stream and the
views compute markings without a kernel, as before.

A binding is a path expression per arc of the transition. The kernel tries the combinations the filter
expressions give, input arcs by place, then output arcs by place, the last turning fastest, at most
`BINDING_LIMIT` of them. A combination in which a name at several arcs would get two values is dropped at
once. The inscriptions of all others are evaluated in one call of Jsonnet: the expressions of the
transition become a function of the variables, called once per combination; if that call fails, they are
evaluated one by one, so that a binding whose expression fails counts for itself (`failures()`). Then the
markings of Def. 8.5.3 are built and checked against the schemas. The bindings of a transition are kept
until the marking of one of its places changes.

Where a place is in the preset and the postset, the definition orders removing and inserting by the order
of the two path expressions. What the kernel reports is always "remove, then insert": where the
definition inserts first, the path of the insertion is rewritten to what it is after the removal, and the
kernel refuses the binding if that would not give the same marking.

`step(transition)` fires a transition by hand instead, whatever the policy says. `arrive(place, count)`
puts tokens in from outside as a bundle of its own. `back()` restores the state before the last bundle
(kernel snapshot, generator state, pending arrivals, the time and the tokens that wait), any number of
times.

A provider ("Geber", extension point `providers` in `providers.ts`) fills a place of the environment: it
says whether it is `on` at a time, when that changes next (`next`) and after which time it repeats
(`period`). It holds no state and no clock. The run resolves `scenario.providers` and needs a run that
counts time. While a provider is on, its place holds the tokens the initial marking gave it; while it is
off, the place is empty. A firing only reads that place: the engine sets it back after `kernel.fire` and
leaves it out of `consumed` and `produced`, so a transition is enabled only while the place has tokens
(the gate) and several firings can use it at once. A change is due like an arrival, after tokens that
become available and before an arrival, and is a bundle of its own: sunrise is an `arrival`, sunset is a
`departure` (the mirror of an arrival, FA-23). Time passes to the next change as well. A run is not
`dead` while its cases wait for a change that comes within one period of the last bundle that was no
change; it is `completed` when its cases are done, whatever the provider does after that.

`end()` is derived from the current state: `maxSteps` if a transition is enabled and the number of
firings has reached the limit; `completed` if nothing is enabled, no arrival is pending and all tokens
of the case flow are in the end place of a workflow net; `dead` if nothing is enabled otherwise.

Views do not read the kernel. `markingAfter(stream, n)` rebuilds every marking of a run from the header
and the bundles alone.

## Seams for later stages

Provided and typed, not built.

| Later                            | Seam                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kernel for JSON nets             | `Tokens` and `Binding` are `unknown` outside the kernel. Only `tokenCount`, `addTokens`, `removeTokens` in `kernel-api` know the representation in markings and events; a new representation is added there. `Kernel.bindings` may return several bindings; the engine takes the first and marks the place where a rule for the choice belongs (`fire` in `run.ts`). `Kernel.setMarking` sets a place from outside.                                                                         |
| Time and duration                | Built for one fixed delay per transition, in the net or replaced by the scenario (see "A run"). The seam for higher nets is `Firing.delay`: a kernel names the delay of each firing. Still seams: `Clock.timeOf(seq)` gives the time of a bundle of a run that does not count time, `Kernel.wakeTimes()` exists and is unused. Not built: a kernel with data at tokens, a delay per output arc, delays drawn from a distribution, figures such as waiting and throughput times (`metrics`). |
| Providers                        | Built: `providers` in the scenario, resolved against the registry `providers` (`@petri/engine`, block `daylight`). `RunOptions.afterFiring(kernel, events)` stays as a seam for steps after a firing.                                                                                                                                                                                                                                                                                       |
| Metrics, variants, experiments   | `variants` in the scenario (named changes of assumptions, H170; a change to the net is to follow); `metrics` knows only `energy`. Optional `case` field in every event.                                                                                                                                                                                                                                                                                                                     |
| Language and mapping from an LLM | `origin` per type and per entry (`user`, `llm`, `default`). The tool stamps it by the way a file came in (`readLanguage(file, origin)`, `resolveMapping(report, language, file, origin)`), so a proposal cannot name itself.                                                                                                                                                                                                                                                                |
| Copilot                          | Commands as data with a schema each and a directory (`commandDirectory`). Change sets with origin and status (`ChangeSet`), shown as a preview before they are confirmed. A place in the layout of the application (`.workspace`, UI-07). No code for an LLM.                                                                                                                                                                                                                               |

## Structure analysis

`analyzeStructure(net)` is the basis of the domain view and is computed without any model or language:

1. Entry rule: a transition without preset is removed; the place behind it becomes the start place.
2. A net that is then no workflow net is rejected for the domain view; the findings say why.
3. Kinds of the places (`analyzeRoles`); capacity and carrier places leave the case flow.
4. Decomposition of the case flow by complete reduction (`decompose`): a node with one way in and one way
   out joins a sequence; several ways between two places are a conflict, between two transitions a split,
   ways back between places a loop; what cannot be reduced is a rest.
5. Idioms of elements, fragments and arcs by table 1 of the order.

A fragment has an entry and an exit, which belong to the fragment around it, and `content`: elements and
child fragments in the order of the flow. So every element of the case flow lies in exactly one fragment.

## Commands and state

The state of the application (`AppState` in `@petri/commands`) changes only through commands. A command is
data: a name and JSON arguments, checked against the schema of the command before it runs. The directory
`commandDirectory` lists every command with a description in German and English and the schema of its
arguments; `docs/schemas/commands.json` is generated from it. A rejected command throws with the reason
and leaves the state as it was.

- The state holds the net, the scenario, the live run (or a loaded event stream), the position shown, the
  selection and the change sets. Views read the marking through `markingOf`, which rebuilds it from the
  event stream.
- Stepping back moves the position; the bundles stay. Firing by hand or putting a case in from a past
  state drops the later bundles and branches the run there.
- `undo` and `redo` work on the sequence of the commands that concern net, scenario, changes, language and
  mapping: the state is rebuilt by replaying the sequence.
- A change set to the net is a text with lines `ADD line`, `MOD line` and `DEL key` on the net in the wfn
  dialect. It is checked when proposed, shown through `previewChange`, and applied only when confirmed.
- The wfn dialect does not carry a JSON net. A change set to a JSON net is a part of its file in the format
  `json-net`, as an object or as its text: lists `places`, `transitions` and `arcs`, whose entries replace
  those with the same id, or between the same two nodes. The result is read like a file, so it is checked
  like one. Entries are replaced only; nothing is added or removed this way.
- An enrichment (`"format": "enrichment"`, see `docs/FORMATS.md`) is a third content of a change set to
  the net: what an interview adds to a simple net. `enrichNet` adds a place with tokens and arcs per
  resource and sets the delays; `enrichScenario` writes the cases and arrivals. `change.propose` checks
  both, `change.confirm` applies both in one step that can be undone. A mapping that belonged to the net
  before follows it: its ids stay, so its hash is set to that of the enriched net. No command is new.
  A simple net is the input the method expects. A JSON net is not refused: `enrichNet` adds to its file
  a place of named documents per resource with an arc there and back, and reads the file again, so the
  result is checked like one. The load of a JSON net is documents and stays with its scenario.
- An interview (`"format": "interview"`) is the answers to the guide of `docs/INTERVIEW.md`, bound to the net by
  its hash. `interview.set` holds it in the state (not undoable; loading a net clears it), and the pure
  `enrichmentFromInterview` turns its structured answers into an enrichment, which is proposed as any other.
  The page keeps a draft per net hash in the browser; the questions are data in `interview.ts`.

- The copilot (CP3, CP4) produces the same commands and change sets, with the origin `llm`. `change.propose`
  takes an optional `llm`, the provenance (`Provenance` in `@petri/model`): route, model, parameters set,
  template with version, request, answer as text and the time, which the interface sets. With it the change
  set has the origin `llm`; without it `user`.

### The copilot pipeline

Everything but the call is in core packages without DOM and network; the LLM never runs a net (RC-3) and
never acts: its answer becomes a change set that a person confirms or rejects as a whole.

1. `copilotContext(state)` (`@petri/commands`) reads the state as plain data: the assumptions of
   `assumptionsOf` with the id `<kind>:<element>` and their names in the domain view, the labels of the net,
   the words of the interview. A sentence changes assumptions only; a change of the structure gets a question back.
2. `sidebarRequest` (`@petri/copilot`, template `sidebar` version 1, in English) builds the request from that and
   the sentence, and the previous question if the sentence answers it. The schema `Answer` goes along.
3. A block of `llms` makes the call (the interface brings `fetch`, the consent and the time limit).
4. `parseAnswer` reads plain JSON, JSON in a fence or the first `{…}` block and validates it; failing that,
   `badResponse` with the path of the error. `checkValues` rejects an answer that names an unknown assumption
   (`unknownAssumption`) and discards a value whose quote is not word for word in the source it names
   (whitespace collapsed) or that is not an integer of 0 or more. `ask` does all of it and returns a failure,
   a question, or a proposal with what was kept and what was discarded.
5. `withAssumptions` (`@petri/commands`) applies the kept values one after the other to a copy of the state;
   the new scenario goes through `change.propose` with the provenance, and is confirmed or rejected as a whole.
6. A saved proposal (`copilot-proposal`, `docs/FORMATS.md`) is loaded through the same steps 4 and 5, with the
   block `recorded` answering from the saved text: no call.

The column in `@petri/web` (`copilot.tsx`) does the call part: consent for routes that need it, abort, the time
limit, and the memory of the answer format that worked for an address and model (`localStorage`).

## Domain view

`domainView(net, language?, mapping?)` puts together what does not change during a run:

- the structure report (`analyzeStructure`);
- the geometry (`layout`): a sequence runs from left to right as belts (places, on which objects queue)
  and stations, the branches of a conflict or split lie in corridors one above the other, each in a lane,
  a return path in a corridor below with its flow from right to left, the fields of an occupancy in
  front of its stations, the stock of a circulation at the station that takes a carrier, a rest in a
  frame. A station and an exit stand on a footprint; a belt lies above the floor (`LIFT`). The plan is a
  function of the structure report and of one more thing a language decides: how far the picture of a
  station or an exit rises above its footprint. That much room the plan keeps over it;
- the language (`readLanguage`) and the mapping that applies (`resolveMapping`). Without them the standard
  language and the generic mapping apply, so every net of the input class has a domain view.

A mapping may also carry scenery (`decor`: zones, furniture, labels, a scale), placed by its author in the
coordinates of the computed plan. `resolveDecor` drops faulty pieces and furniture on top of the process;
`Domain.bounds` is the area of plan and scenery together. The plan itself never depends on the scenery.
A type of a language shows a picture of its own, a built-in symbol (`SYMBOLS`), one emoji, or faces.

Faces (`faces.ts`) are the picture of what stands on a footprint: a list of at most 40 simple parts (box,
rect, ellipse, poly, line) in twelve named tones, in the frame of the footprint, seen from the front and a
little from above. A person or an LLM can write them, and `checkFaces` checks all of them: a part of the
wrong form or outside the frame is dropped with a finding, the rest is drawn. `seat` says where the object
in work is shown. The tones are named in `tokens.css`; marker and state colours are not among them.

The web application draws a hall: a floor, a back wall, low walls with a gate where objects come in and
one where they leave. A belt is a conveyor on legs, a way between pictures a track painted on the floor,
a point where ways part or meet a turntable. On the footprint of a station stand the faces of its type, or
its picture in lines, or without a language a machine like any other. Under the footprint lie the fields
of its capacities and then its name, in up to two lines. The footprint carries the state.

`view(domain, state)` is the state picture: a pure function without state of its own. Besides the numbers
it gives each picture a `state` where there is one: a station is `working` or `waiting` (objects in front
of it, but not everything in `Domain.needs`), a belt `crowded`, and after a run that ended with objects
left over, what holds them is `stuck`. `stateAfter(stream,
n)` rebuilds the state from the event stream. `animate(domain, bundle)` gives the motions of one bundle,
one group per event, and the record of the handled events. Start and end of a firing may lie in different
bundles; a station is then occupied in between.

Where objects wait and why comes from the event stream alone (`jams.ts`). `jamsOf(stream, net, provided)`
gives, for each place of the case flow, the spans of time in which objects lay there, with their number and
the cause: `busy` (a resource is missing), `shut` (a place of the environment that the next step reads is
empty, a break or the night) or `other`. `waitCauses(net, marking, provided)` says the same for one moment,
and `emptySpans` says when a place of the environment was empty. `view(domain, state, causes)` takes these
causes: a waiting belt carries its cause, a station is `shut` when everything in front of it is shut out,
and `resting` when the work it has begun stands still (`rests` at a provider). The web application draws
this as a timeline under the hall (`timeline.tsx`): a track of the run to drag, one row per place of the
environment, and, folded behind one sentence, one row per place where objects waited.

While a run plays, the picture is in motion and the run behind it is whole: `run.play` reckons the run to
its end and keeps the position, so the track has its end and its mark runs on with the clock between two
beats. An object rides for a good part of the wait to the next beat, the bars of the firings fill, and the
sun or the moon crosses the windows over its stretch of the day (`lightAt`). All of this is display: the
state shown is still a function of the event stream and the position.

The objects of the case flow are followed one by one (`items.ts`). `itemsAt(stream, domain, count, from)`
gives each object a number, the picture it is at and its place there, where it was after `from` bundles and
what it only passed in between. A queue of numbers is first in, first out; in a JSON net the objects follow
the tokens the events name. The hall draws each object once and, in the beat that is animated, lets it ride
from where it was to where it is along the lines of the plan. This too is display: the tokens of the net
have no identity, and the run does not depend on it.

A type of a language has the form of its idiom and may bring a picture of its own. A language file comes
from outside, later from an LLM, so `checkPicture` lets nothing through but an allow-list of shapes drawn
in `currentColor`. An LLM of a later stage fills the same files: types, their assignment and names. Idiom,
structure, geometry and behaviour are not in those files and so not in its reach.

## Where the rules of a language come from

The tool does not design a language from scratch. Per use case it specialises a fixed family: the net, the
idioms and the schema of a language give structure and behaviour, a language adds names and pictures, and
a mapping names the instances. The rules for that follow the requirements (P) and the guidelines for a
graphical notation (G) that Frank gives for domain-specific modelling languages [1].

| Frank 2013                              | In the tool                                                                  | Kept by                       |
| --------------------------------------- | ---------------------------------------------------------------------------- | ----------------------------- |
| P2 invariant semantics                  | An idiom means the same in every use case; a type only names and depicts     | construction                  |
| P4 types and instances apart            | A language holds types, a mapping named instances, tokens appear as objects  | construction                  |
| P5 clear mapping to the target          | Every entry points at an element or a fragment of the structure report       | check `mapping/entry`         |
| G1, G2 categories with a generic symbol | Footprint, belt and dock belong to the idiom, a type adds what stands on it  | construction                  |
| G3, G6 no symbol for two concepts       | Two types do not share a picture                                             | warning `language/picture`    |
| G7 no concept with two symbols          | Two types do not share a name                                                | warning `language/name`       |
| G5 shape, colour and text               | Form for idiom, picture for type, text for instance, state colours for state | construction, except an emoji |
| G8 composition                          | Form, picture, sign of the state and name are put together                   | construction                  |
| Relevance of a concept (p. 146)         | A type that no entry uses is said                                            | note `mapping/unused-type`    |

P1, terms and symbols the users know, is not checked: the tool cannot know them. [1] is about languages for
drawing diagrams by hand. It says nothing about motion and the colours of states, and nothing about a
language proposed by an LLM.

[1] U. Frank: Domain-Specific Modeling Languages: Requirements Analysis and Design Guidelines. In:
I. Reinhartz-Berger et al. (eds.): Domain Engineering. Springer 2013, pp. 133–157.
doi:10.1007/978-3-642-36654-3_6

## Web application

`packages/web` is the only package that knows React and the DOM. It is a static page (R-3): the examples,
the typeface and the worker are part of the build, and the page asks no other server for anything.

- **State.** There is one application (`createApp` in `store.ts`). Components read its state with
  `useSyncExternalStore` and change it only by `send(name, args)`, which is `dispatch` with the message
  bar for rejected commands (FA-100). `tests/web.test.ts` checks that every name sent is in the command
  directory and that no component runs or changes a net by itself. What is not state of the application
  stays in the components: language, colour scheme, visible views and the mode (remembered in
  `localStorage`, NF-06), the open tab, the speed, zoom and position of a picture.
- **Examples.** The menu offers, and the page opens with, what `offeredExamples` (`examples.ts`)
  returns: the print shop with data alone, or with `?examples=all` in the address every entry of
  `EXAMPLES`, the first of which is the print shop as a simple net. The tests in the browser and the
  screenshots use the address with all of them.
- **Basic and expert mode.** A button of the header switches between them (`basic` in `Prefs`). The
  expert mode is the page with everything and is what it opens with. The basic mode is for a user of
  the domain view: the workspace offers the first available view only (the domain view, or the net view
  for a net that has none), the column treats every element as chosen in the domain view (the run and
  the assumptions, no data of a JSON net), the bar of the run has no seed, and the tabs below are not
  there. Nothing else differs: the same state, the same commands. The views that were chosen in the
  expert mode are kept and come back with it.
- **Views (UI-03).** A view is a block: `available(state)`, `draw(props)` (size and SVG content in the
  picture's own coordinates) and `describe(props)` (the text alternative, NF-05). The workspace reads the
  registry, shows the first available view by rank and offers the others; it holds no list of views.
  `Canvas` zooms, moves and fits every picture the same way.
- **Net view.** `layoutNet` arranges a net in layers from left to right with dagre; nodes and arcs go in
  in ascending order, so the same net gives the same arrangement. Arcs end at the shapes, and two arcs
  in opposite directions between the same nodes bow apart.
- **Domain view.** `domainview.tsx` draws what `layout` and `view` of the package `domainview` compute and
  places nothing itself: a hall with a wall and two doors, conveyor belts, stations, lanes, the scenery of
  the mapping underneath. A state shows as a colour and a sign; these three colours exist in the domain
  view only. The picture of a type is drawn from its checked shapes, never from the text of
  the language file. A click on a picture selects its element of the net; both views mark the selection
  of the application (FA-96). For a proposed change it shows the picture of the changed net.
- **Animation.** A beat that has just been added is first shown in its middle (`stateWithin` of
  `domainview`: firings started, nothing produced yet), then in the state after it. A beat is one bundle,
  or the bundles of one point in time of a run that counts time: what happens at the same time moves
  together. In the middle, what moves travels in the slot of its event (`slots`): a firing alone in two
  halves, to the transition or station, then on to what lies behind it. In a beat of several bundles,
  what becomes available moves first, then what fires (`animate` gives the motions of the domain view).
  The modes of display (FA-93) only decide whether the middle is shown: not with reduced motion, and not
  with more than 200 tokens in the net. Play sets a mark in the state; the interface gives the beat with
  `run.step`, and takes the steps that follow at the same time with it. The step button takes one bundle.
- **JSON nets.** The page loads Jsonnet when the first JSON net is opened (`prepareJsonnet` in `store.ts`):
  the file has 7 MB, is part of the page and is fetched once; a page that shows simple nets never asks
  for it. The worker of the checks loads it for itself. The data of the selected element stands in the
  column beside the views (below). In the net view a click on a transition of a JSON net selects it,
  enabled or not: it fires under a binding chosen in the column, where a transition of a simple net
  fires by the click (UI-05). The list of events names, under a firing, its binding and the values
  removed and inserted. The button for a new case is not shown: a case of a JSON net is a document and
  comes with the scenario.
- **Checks (NF-02).** All registered checks run in a worker, anew for every net and for the preview of a
  proposed change. Ending the worker cancels them.
- **Texts (R-6).** Every text of the interface is in `texts.ts`, in German and English. Reasons of
  rejected commands and files come from the core packages and are English.
- **Colours.** The tokens are OKLCH, and some are mixed from others. The build keeps them as written
  (`cssTarget` in `vite.config.ts`); rewritten for older browsers the mixed ones change their hue.
- **The column for the selected element (UI-07).** `.workspace` is a grid of the views and one more
  column. `Side` fills it while an element is selected: what happened at it in the run, up to the position
  shown, computed from the event stream alone (`transitionFigures`, `placeFigures` in `domainview`). For a
  transition: how often it fired, the time it was at work (the sum of the delays that have passed), how
  many firings were at work on average and at most at once, and its firings, each a step to the state
  after it. For a place: its tokens now, at most, and on average over the time, or over the steps in a run
  that does not count time. For an element of a JSON net a second part shows its data: the tokens of a
  place as they lie at the position shown; what the file of the net says about the element, a transition
  with its arcs, as text that can be changed; and the bindings of a transition, each with a button that
  fires under it (`run.fire` with the index of the binding, `bindingsOf`). The text is the content of a
  change set to the net. "Übernehmen" proposes and confirms it in one go (`change.propose`,
  `change.confirm`), so the change is checked like a file, stands in the list of change sets, and the run
  starts anew. Both parts fold. The view an element was chosen in decides what the column shows: chosen
  in the domain view, the run and no data; chosen in the net view, the data of a JSON net, with the run
  folded away; chosen elsewhere, for example by a finding, both. The interface remembers the view
  (`origin` in `App.tsx`), the state of the application does not. An element that is selected and
  clicked in the other view stays selected and is seen from there. On a narrow screen the column lies
  below the views. A later panel, for
  example a conversation, would be a further child of the grid.
- **Assumptions of a run, set from the domain view.** A user of the domain view sets what a run assumes
  without a look at the net or its file. `assumptionsOf` (package `commands`) derives the assumptions
  from the net; none is declared: the cases at the start (simple nets with a start place), how many there
  are of each capacity and carrier, and how long each pictured step takes (where the run counts time).
  They carry the names of the domain view and stand in the order of its picture. `withAssumption` returns
  the scenario with one of them set, and the interface sends it with `scenario.set`: the net does not
  change, the run starts anew, and the step can be undone. A duration goes to `delays`. A number of tokens
  needs the complete `initialMarking`; `cases` are written there then, as the tokens of the start place.
  For a JSON net more tokens are documents: those the run has, then those of the net, then copies of the
  last one with a number at the end of a text counted on. The domain view draws as many fields of a
  capacity as the run begins with (`domainView` takes the initial marking of the run), while its report
  stays that of the net, so a mapping still belongs to it. In the column the assumptions of the selected
  element stand above what happened at it, unless it was chosen in the net view; the button "Annahmen" of
  the header lists all of them while nothing is selected. A whole number that is typed applies at once.
  Where the run counts time, the load has four more assumptions, about the cases that arrive at the
  start place during the run, said as a rate: how many per period, how many units of time a period has,
  for how many periods they arrive, and whether at random. They are no generator inside the run:
  `withAssumption` computes the times and writes them as the `arrivals` of the scenario, so the scenario
  still says every arrival and the engine is as it was. Rate times periods is the number of cases, period
  times periods the time of the last one. At even distances case i of n arrives at ceil(i * until / n).
  At random the last case arrives at `until` and the others at times drawn from those before it, with
  the seed of the scenario (R-4): the number is fixed, how many fall into each period varies. Which of
  the two holds is read from the times. The scenario has no field for the period, so it is kept beside
  the scenario object (`periodOf` in `assumptions.ts`) and follows it through other assumptions and
  through undo; a scenario that is loaded or changed as text says its arrivals as one period. `withSeed`
  returns the scenario with another seed and draws such arrivals anew; the field for the seed in the
  bar of the run uses it. Arrivals at other places stay.
  The cases of a JSON net are documents. Its start place has the same assumptions if there is a
  document to copy: more cases at the start, and the cases that arrive, are those the run has already
  and then copies of the documents the net has at its start place, in turn, with a number at the end of
  a text counted on. The run of a JSON net takes its time, so the outcome below waits until the
  assumptions have rested for a moment, and says so.
  Where a confirmed enrichment gave a value, the column shows the words of the interview or "geschätzt"
  under its field, and the cases go back to the number of the interview. While an enrichment is proposed
  and nothing is selected, the column shows it instead, to read and to confirm or reject as a whole.
- **The outcome of a run, to compare assumptions by.** Under the list of all assumptions the column
  shows the figures of the whole run under them: `runFigures` (package `domainview`) computes them from
  an event stream that has ended, `outcomeFor` (package `commands`) runs a net under a scenario to its
  end for them, whatever position is shown, and keeps the result per scenario. This is a second run
  next to the one that is shown; the state of the application and the commands are as they were. The
  figures: the cases that left of those that entered, the time of the last bundle (the number of steps
  where time is not counted), and where the run counts time the mean time from entering to leaving, the
  cases that left per unit of time, per resource the share of its tokens that was in use, and of the
  places where cases wait the three that held the most on average. Tokens have no identity, so the mean
  time of a case is the difference of the sums of the times of leaving and entering, divided by the
  number of cases, and only given when all cases left. Cases are counted where the net has exactly one
  start and one end place and the end place is empty at the beginning. A run whose policy leaves the
  choice to the caller has no outcome, and a run is computed ahead for at most `OUTCOME_LIMIT` bundles.
  The interface (`base` in `App.tsx`, not the state of the application) keeps the scenario from before
  the first assumption that was changed in the column; next to each figure that differs stands what it
  was under that scenario. A button keeps the present scenario as the comparison instead. It is one run
  per scenario: with a policy that draws, a figure can differ by the draw alone. The field `variants`
  of the scenario holds named scenarios (FA-31, H170). `metrics` knows one entry, `energy`: the engine only checks its
  names against the net; `runFigures` sums power times delay over the starts of the firings and, with a
  supply place, the part of it while that place holds no tokens, and the assumption `power` sets the watts.
