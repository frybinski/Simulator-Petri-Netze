# Architecture

State: work packages AP0 to AP3, AP5 and the core of AP6. Decisions and deviations from the order are logged as H points in
`HANDOVER.md`; this file describes the structure they led to.

## Packages

One repository, npm workspaces, TypeScript sources consumed directly (no build step per package).

| Package      | Content                                                                                                                                                                  | Depends on                                           |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------- |
| `model`      | `Net` (types and schema), `normalizeNet`, `netHash`, `checkWellFormed`, `analyzeRoles`, `createRegistry`, `assertValid`, `sha256`                                        | typebox                                              |
| `kernel-api` | `Kernel`, registry `kernels`, token helpers, contract test                                                                                                               | model                                                |
| `kernel-pt`  | kernel `pt`                                                                                                                                                              | kernel-api, model                                    |
| `formats`    | registry `formats` with `wfn`, `pnml`, `json`; `FormatError`; contract test                                                                                              | model, @xmldom/xmldom                                |
| `scenario`   | `Scenario` schema, `checkScenario`, `defaultScenario`, `scenarioHash`                                                                                                    | model                                                |
| `engine`     | `createRun`, `runToEnd`, `batch`, registry `policies`, `createRng`, event stream, contract test                                                                          | kernel-api, model, scenario                          |
| `checks`     | registry `checks` with `wellformed` (FA-50), `workflow` (FA-51), `soundness` (FA-52, FA-53), `boundedness` (FA-54); `explore` (reachability graph); contract test        | model                                                |
| `structure`  | `analyzeStructure` (entry rule, kinds, decomposition, idioms, structure report), `IDIOMS`                                                                                | model                                                |
| `domainview` | `domainView` (language, mapping, geometry for a net), `view` (state picture), `animate` (motions and record), `readLanguage`, `resolveMapping`, `checkPicture`, `layout` | engine, kernel-api, model, structure, @xmldom/xmldom |
| `commands`   | `createApp` (state, `dispatch`, undo and redo), `commandDirectory`, `applyNetChange`, `previewChange`, selectors `markingOf`, `enabledOf`, `endOf`                       | engine, formats, kernel-api, model, scenario         |
| `cli`        | `petri validate`, `analyze`, `run`, `batch`, `convert`                                                                                                                   | all of the above, Node                               |

Still to come: `web` (AP4) and the drawing of the domain view in it (AP6).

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

The view gets its registry with AP4. Provider and metric have no blocks in this stage.

Proof of the seam: `tests/blocks.test.ts` registers a second kernel (`safe`), passes the contract test
with it and runs a scenario on it, without a change to any package.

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

`step(transition)` fires a transition by hand instead, whatever the policy says. `arrive(place, count)`
puts tokens in from outside as a bundle of its own. `back()` restores the state before the last bundle
(kernel snapshot, generator state, pending arrivals), any number of times.

`end()` is derived from the current state: `maxSteps` if a transition is enabled and the number of
firings has reached the limit; `completed` if nothing is enabled, no arrival is pending and all tokens
of the case flow are in the end place of a workflow net; `dead` if nothing is enabled otherwise.

Views do not read the kernel. `markingAfter(stream, n)` rebuilds every marking of a run from the header
and the bundles alone.

## Seams for later stages

Provided and typed, not built.

| Later                            | Seam                                                                                                                                                                                                                                                                                                                                                                                                                |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kernel for JSON nets             | `Tokens` and `Binding` are `unknown` outside the kernel. Only `tokenCount`, `addTokens`, `removeTokens` in `kernel-api` know the representation in markings and events; a new representation is added there. `Kernel.bindings` may return several bindings; the engine takes the first and marks the place where a rule for the choice belongs (`fire` in `run.ts`). `Kernel.setMarking` sets a place from outside. |
| Time and duration                | `Clock.timeOf(seq)` gives the time of a bundle; the engine never computes with step numbers. `Kernel.wakeTimes()` exists and is unused. Start and end of a firing are separate events and need not share a bundle.                                                                                                                                                                                                  |
| Providers                        | `providers` in the scenario (must be empty). `RunOptions.afterFiring(kernel, events)` is called after a firing and before the clock is asked for the time of its bundle.                                                                                                                                                                                                                                            |
| Metrics, variants, experiments   | `metrics` and `variants` in the scenario (must be empty). Optional `case` field in every event.                                                                                                                                                                                                                                                                                                                     |
| Language and mapping from an LLM | Origin per type and per entry comes with AP6.                                                                                                                                                                                                                                                                                                                                                                       |
| Copilot                          | Commands as data and change sets come with AP3.                                                                                                                                                                                                                                                                                                                                                                     |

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

This is also the seam for a copilot of a later stage: it would produce the same commands and change sets,
with another origin.

## Domain view

`domainView(net, language?, mapping?)` puts together what does not change during a run:

- the structure report (`analyzeStructure`);
- the geometry (`layout`): a sequence runs from left to right as belts (places, on which objects queue)
  and stations, the branches of a conflict or split lie in corridors one above the other, each in a lane,
  a return path in a corridor below with its flow from right to left, the fields of an occupancy inside
  its stations, the stock of a circulation at the station that takes a carrier, a rest in a frame. It is
  a function of the structure report alone;
- the language (`readLanguage`) and the mapping that applies (`resolveMapping`). Without them the standard
  language and the generic mapping apply, so every net of the input class has a domain view.

`view(domain, state)` is the state picture: a pure function without state of its own. `stateAfter(stream,
n)` rebuilds the state from the event stream. `animate(domain, bundle)` gives the motions of one bundle,
one group per event, and the record of the handled events. Start and end of a firing may lie in different
bundles; a station is then occupied in between.

A type of a language has the form of its idiom and may bring a picture of its own. A language file comes
from outside, later from an LLM, so `checkPicture` lets nothing through but an allow-list of shapes drawn
in `currentColor`. An LLM of a later stage fills the same files: types, their assignment and names. Idiom,
structure, geometry and behaviour are not in those files and so not in its reach.
