# Petri net simulator (working title)

Reads a place/transition net, checks it, runs it as a token game and writes every run as a deterministic
event stream. This is expansion stage A of the tool: place/transition nets only. Built so far: model,
formats, kernel, engine, checks, structure analysis, commands, the command line and the web application
with the net view and the domain view (work packages AP0 to AP6). `HANDOVER.md` (in German) has the state
per work package.

## Use

Needs Node 22 or later.

```bash
npm install
```

```bash
npm run check
```

`check` runs style, types and tests in one go. The web application runs from the sources while
developing:

```bash
npm run dev
```

`build` builds the command line into one file and the web application into a static package under
`packages/web/dist`, which any file server can serve. Everything is processed in the browser; the page
asks no other server for anything.

```bash
npm run build
```

Every push to the default branch publishes that package with GitHub Pages
(`.github/workflows/pages.yml`), once Pages is switched on in the settings of the repository with the
source "GitHub Actions": <https://frybinski.github.io/Simulator-Petri-Netze/>

On a server of your own it runs as a container behind your ingress; see `docs/DEPLOY.md`.

```bash
node packages/cli/dist/petri.js validate examples/druckfertigung.wfn
```

```bash
node packages/cli/dist/petri.js analyze examples/ressourcen.pnml
```

```bash
node packages/cli/dist/petri.js run examples/druckfertigung.scenario.json -o events.jsonl
```

```bash
node packages/cli/dist/petri.js batch examples/druckfertigung.wfn --runs 1000
```

```bash
node packages/cli/dist/petri.js convert examples/druckfertigung.wfn druckfertigung.pnml
```

`run` takes a scenario file or a net file (then the default scenario applies: one case in the start
place, policy `random`, seed 1, at most 10000 steps). The same net, scenario and seed give the same
bytes on every runtime.

The tests in real browsers (the same bytes as under Node, and the acceptance of the web application) are
a separate run, because they need Playwright's browsers (`npx playwright install`):

```bash
npm run test:browser
```

## Layout

| Path                  | Content                                                                                                          |
| --------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `packages/model`      | Net model, version hash, kinds of places, well-formedness, registry for extension points                         |
| `packages/formats`    | Readers and writers: wfn dialect, PNML, JSON                                                                     |
| `packages/kernel-api` | Interface of a net kernel, contract test                                                                         |
| `packages/kernel-pt`  | Kernel for place/transition nets                                                                                 |
| `packages/scenario`   | Scenario: schema, check, default                                                                                 |
| `packages/engine`     | Run engine, firing policies, random generator, event stream, batch                                               |
| `packages/checks`     | Checks: well-formedness, workflow net, soundness, boundedness; reachability graph                                |
| `packages/structure`  | Structure analysis: kinds of nodes, fragments, idioms, structure report                                          |
| `packages/domainview` | Domain view without drawing: language, mapping, geometry, state picture, animation                               |
| `packages/commands`   | State of the application, commands as data with a directory, undo and redo, change sets                          |
| `packages/cli`        | Command line                                                                                                     |
| `packages/web`        | The web application (React): workspace, domain view, net view, run bar, tabs; design tokens and the design draft |
| `examples/`           | Example nets B1 to B8 and a scenario                                                                             |
| `tests/`              | Tests across packages; `tests/golden/` holds the expected event streams                                          |
| `docs/`               | [Architecture](docs/ARCHITECTURE.md), [formats](docs/FORMATS.md), JSON Schemas, design draft, screenshots        |

## License

Code: MIT, see `LICENSE`. Examples: CC BY 4.0.
