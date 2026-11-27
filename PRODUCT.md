# Product

<!-- impeccable:product-schema 1 -->

Derived from the order `Auftrag_Simulator_Ausbaustufe_A_2026-11-27.md` without an interview. Everything
here restates the order; Fabian confirms it together with the design draft (UI-13).

## Platform

web

## Stack

React with Vite and TypeScript, as the order fixes it (R-1, R-7). A static web application without a
backend: all processing happens in the browser, no fonts or scripts from other servers at runtime (R-3).

## Users

- The researcher who builds and examines nets: at a desk, alone, stepping through runs and checks.
- Domain experts without knowledge of Petri nets: they watch the domain view in demonstrations and in
  teaching, usually on a projector or a shared screen, and judge whether the process is theirs.
- Later, readers of the published companion material who open an example and try it on their own.

## Product Purpose

Reads a place/transition net, checks it, runs it as a token game and shows the same run in two views: the
net view for people who read Petri nets, and the domain view, which shows the net as stations, waiting
areas and moving objects for people who do not. Success: a domain expert can follow a run and point at
what is wrong in the process without learning the notation, and nothing on screen differs from what the
net does.

## Positioning

The domain view is computed from the structure of the net alone and is a pure function of the event
stream. It cannot show behaviour the net does not have.

## Operating Context

- Nets come as files (wfn dialect, PNML, JSON); examples are built in. Nets never leave the machine.
- One net and one run at a time: load, step, play, step back, put a case in, fire by hand.
- Checks (well-formedness, workflow net, soundness), the structure report, the scenario and proposed
  changes are secondary to the two views and live in a collapsible area below them.
- Runs are deterministic: the same net, scenario and seed give the same run.

## Capabilities and Constraints

- One page, one workspace: a slim header, the views, a bar for the run, a collapsible area with tabs.
  Nothing else in the run bar than the order lists (UI-04).
- German and English, switchable; light and dark scheme follow the system and are switchable.
- No editor for free drawing, no tour, no placeholders for later functions, no motion except the
  animation of the run and short transitions; both respect the system setting for reduced motion.
- Usable from 400 px width; keyboard operation, visible focus, WCAG AA contrast; severity never by
  colour alone; every view has a text alternative.
- Terminology is fixed by the order: net view (Netzsicht), domain view (Fachsicht), the 17 idioms, bundle,
  scenario, change set.
- Undecided: the name of the tool (working title "Petri-Netz-Simulator"), the licence.

## Brand Commitments

None yet. The order asks for a calm, modern, uncluttered interface: neutral surfaces, one accent colour,
one sans-serif and one monospace face, at most four font sizes, separation by spacing and hairlines
instead of boxes and shadows. Accent, typeface and the standard picture of each idiom are proposed in the
design draft and decided by Fabian.

## Evidence on Hand

- Example nets B1 to B8 under `examples/`, with expected event streams and structure reports.
- No logo, no brand assets, no user quotes. None may be invented.

## Product Principles

1. Correctness before scope: rather report something as unsupported than show it wrongly.
2. The run is the content. Chrome recedes; whatever moves or is marked on screen has exactly one bundle of
   the event stream as its cause.
3. Two readers, one truth: an element selected in one view is marked in the other.
4. When in doubt, a control is left out or moved one level down.

## Accessibility & Inclusion

WCAG AA contrast, full keyboard operation with a visible focus, labels and tooltips for icon buttons, a
text alternative for each view (list of elements with their tokens), reduced motion honoured.
