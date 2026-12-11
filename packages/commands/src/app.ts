import { checkMappingFile, type Domain, domainView, type Language, readLanguage } from '@petri/domainview';
import {
  type Bundle,
  createRun,
  type End,
  type EventStream,
  type Header,
  isTimed,
  markingAfter,
  parseStream,
  type Run,
  serializeStream,
} from '@petri/engine';
import { formats } from '@petri/formats';
import { type Kernel, kernels, type Marking, noTokens } from '@petri/kernel-api';
import {
  analyzeRoles,
  assertValid,
  type ChangeSet,
  type Finding,
  type Net,
  netHash,
  Provenance,
  type Text,
} from '@petri/model';
import { checkScenario, defaultScenario, Scenario } from '@petri/scenario';
import Type, { type Static, type TSchema } from 'typebox';
import { withVariant } from './assumptions.ts';
import { isCaseData } from './casedata.ts';
import { applyNetChange, diffNets, type NetDiff } from './changes.ts';
import { convert, isConversion, isReplacement } from './conversion.ts';
import { enrichNet, enrichScenario, isEnrichment } from './enrichment.ts';
import { Interview } from './interview.ts';
import { OUTCOME_LIMIT } from './outcome.ts';

/** The state of the application. It changes only through commands (FA-100). */
export interface AppState {
  net?: Net;
  scenario?: Scenario;
  /**
   * The variant that is shown: `scenario` is then its base with the values of the variant set, and `base`
   * is the scenario it was made from. Without it `scenario` is what the person set.
   */
  variant?: { name: string; base: Scenario };
  /** The live run of the net under the scenario. */
  run?: Run;
  /** A loaded event stream that is shown instead of the live run. */
  replay?: EventStream;
  /** The number of bundles before the state that is shown. Bundles after it are kept until the run branches. */
  position: number;
  playing: boolean;
  selection: string[];
  changeSets: ChangeSet[];
  /** The language of the domain view, checked when loaded, with the findings of that check. */
  language?: Language;
  languageFindings?: Finding[];
  /** The mapping file as loaded; its entries are checked against the net by `domainOf`. */
  mapping?: unknown;
  /** The answers of the interview for the loaded net, as set by `interview.set`. */
  interview?: Interview;
  /** How many commands can be undone and redone. */
  history: { undo: number; redo: number };
}

/** A command as data (FA-101). */
export interface Command {
  name: string;
  args?: unknown;
}

interface CommandDef<S extends TSchema = TSchema> {
  name: string;
  description: Text;
  /** JSON Schema of the arguments. */
  args: S;
  /** Part of the sequence of commands that `undo` and `redo` work on (FA-102). */
  undoable: boolean;
  run(state: AppState, args: Static<S>): { state?: Partial<AppState>; result?: unknown };
}

const closed = { additionalProperties: false };
const none = Type.Object({}, closed);
const defs: CommandDef[] = [];
const define = <S extends TSchema>(def: CommandDef<S>) => defs.push(def as unknown as CommandDef);

const empty = (): AppState => ({
  position: 0,
  playing: false,
  selection: [],
  changeSets: [],
  history: { undo: 0, redo: 0 },
});

function loaded(state: AppState): { net: Net; scenario: Scenario } {
  if (!state.net || !state.scenario) throw new Error('no net is loaded');
  return { net: state.net, scenario: state.scenario };
}

function live(state: AppState): Run {
  if (state.replay) throw new Error('a loaded event stream cannot be changed; reset the run to continue');
  if (!state.run) throw new Error('no net is loaded');
  return state.run;
}

/**
 * Why a command that would change the scenario is refused while a variant is shown: its values belong to
 * the variant. Undefined if none is shown.
 */
export const variantShown = (state: AppState): string | undefined =>
  state.variant &&
  `the scenario '${state.variant.name}' is shown, its values belong to it; return to the base first`;

const refuseVariant = (state: AppState) => {
  const reason = variantShown(state);
  if (reason) throw new Error(reason);
};

const freshRun = (net: Net, scenario: Scenario): Partial<AppState> => ({
  run: createRun(net, scenario),
  replay: undefined,
  position: 0,
  playing: false,
});

/** Header and bundles of what is shown: the loaded event stream or the live run. */
export function streamOf(state: AppState): { header: Header; bundles: readonly Bundle[] } | undefined {
  return state.replay ?? state.run;
}

/** The marking at the position that is shown, rebuilt from the event stream (FA-44). */
export function markingOf(state: AppState): Marking {
  const stream = streamOf(state);
  return stream ? markingAfter(stream, state.position) : {};
}

/** The end of the run, if the position shown is its last state. */
export function endOf(state: AppState): End | undefined {
  const stream = streamOf(state);
  if (!stream || state.position < stream.bundles.length) return undefined;
  return state.replay ? state.replay.end : state.run?.end();
}

/**
 * The time of the bundle a step forward would show, or undefined if there is none or the policy leaves the
 * choice to the caller. Looking ahead changes nothing: the run takes the step and takes it back.
 */
export function nextTime(state: AppState): number | undefined {
  const stream = streamOf(state);
  const known = stream?.bundles[state.position];
  if (known || state.replay || !state.run) return known?.time;
  const ahead = state.run.step();
  if (ahead) state.run.back();
  return ahead?.time;
}

/** Whether what is shown counts time: its net or scenario has delays, or a loaded stream names the end of a firing. */
export const countsTime = (state: AppState): boolean =>
  state.replay
    ? state.replay.bundles.some((b) => b.events.some((e) => e.type === 'start' && e.until !== undefined))
    : state.net !== undefined && state.scenario !== undefined && isTimed(state.net, state.scenario);

/** The transitions that are enabled at the position shown. */
export function enabledOf(state: AppState): string[] {
  const stream = streamOf(state);
  if (!stream || !state.net) return [];
  if (state.run && !state.replay && state.position === stream.bundles.length) return state.run.enabled();
  const kernel = kernelAt(state);
  return kernel ? kernel.transitions().filter((t) => kernel.isEnabled(t)) : [];
}

/** A kernel of its own, set to the marking of the position shown: for a past state or a loaded stream. */
function kernelAt(state: AppState): Kernel | undefined {
  const stream = streamOf(state);
  if (!stream || !state.net) return undefined;
  const kernel = kernels.get(stream.header.kernel).create(state.net);
  const marking = markingOf(state);
  const own = kernel.marking();
  for (const place of kernel.places()) kernel.setMarking(place, marking[place] ?? noTokens(own[place]));
  return kernel;
}

/**
 * The ways to fire a transition at the position shown, as the kernel lists them: one for a simple net,
 * the bindings for a JSON net. `run.fire` takes the index of one of them.
 */
export function bindingsOf(state: AppState, transition: string): unknown[] {
  const stream = streamOf(state);
  if (!stream || !state.net) return [];
  if (state.run && !state.replay && state.position === stream.bundles.length)
    return state.run.bindings(transition);
  return kernelAt(state)?.bindings(transition) ?? [];
}

/** The domain view of the loaded net under the loaded language and mapping, or why there is none. */
export function domainOf(state: AppState): { domain?: Domain; findings: Finding[] } {
  if (!state.net) return { findings: [] };
  const initial = streamOf(state)?.header.initialMarking;
  const { domain, findings } = domainView(state.net, state.language, state.mapping, initial);
  return { domain, findings: [...(state.languageFindings ?? []), ...findings] };
}

/** What a proposed change to the net would do (FA-105): the changed net and the elements that differ. */
export function previewChange(state: AppState, id: string): { net: Net } & NetDiff {
  const change = state.changeSets.find((c) => c.id === id);
  if (!state.net || change?.target !== 'net') throw new Error(`no change to the net with the id '${id}'`);
  const net = applyNetChange(state.net, change.content);
  // A conversion changes every element as a file; marked is what its enrichment adds, as for an enrichment alone.
  // Case data is marked where it puts a guard, an update or a delay.
  const marked = isConversion(change.content)
    ? change.content.enrichment
      ? enrichNet(state.net, change.content.enrichment)
      : state.net
    : isCaseData(change.content)
      ? state.net
      : net;
  const data = isConversion(change.content) ? change.content.data : change.content;
  const touched = isCaseData(data)
    ? [...data.guards, ...data.updates, ...data.delays].map((rule) => rule.transition)
    : [];
  const diff = diffNets(state.net, marked);
  return {
    net,
    ...diff,
    changed: [...new Set([...diff.changed, ...touched.filter((id) => !diff.added.includes(id))])],
  };
}

/** Drops the bundles after the position shown: the run branches there. */
function branch(state: AppState, run: Run): void {
  while (run.bundles.length > state.position) run.back();
}

const proposed = (state: AppState, id: string): ChangeSet => {
  const change = state.changeSets.find((c) => c.id === id);
  if (!change) throw new Error(`no change with the id '${id}'`);
  if (change.status !== 'proposed') throw new Error(`the change '${id}' is already ${change.status}`);
  return change;
};

const withStatus = (state: AppState, id: string, status: ChangeSet['status']) =>
  state.changeSets.map((c) => (c.id === id ? { ...c, status } : c));

define({
  name: 'net.load',
  description: {
    de: 'Lädt ein Netz aus dem Text einer Datei. Lauf, Auswahl und Änderungen beginnen neu.',
    en: 'Loads a net from the text of a file. Run, selection and changes start anew.',
  },
  args: Type.Object(
    { name: Type.String({ minLength: 1 }), format: Type.String({ minLength: 1 }), text: Type.String() },
    closed,
  ),
  undoable: true,
  run(state, { name, format, text }) {
    const net = formats.get(format).read(text, name);
    const scenario = defaultScenario(net, name);
    // A language belongs to a use case and stays; a mapping belongs to one net.
    const { language, languageFindings } = state;
    return {
      state: {
        ...empty(),
        language,
        languageFindings,
        mapping: undefined,
        interview: undefined,
        variant: undefined,
        net,
        scenario,
        ...freshRun(net, scenario),
      },
    };
  },
});

define({
  name: 'scenario.set',
  description: {
    de: 'Setzt das Szenario. Der Lauf beginnt neu.',
    en: 'Sets the scenario. The run starts anew.',
  },
  args: Type.Object({ scenario: Scenario }, closed),
  undoable: true,
  run(state, args) {
    refuseVariant(state);
    const scenario = checkScenario(args.scenario);
    return { state: { scenario, ...freshRun(loaded(state).net, scenario) } };
  },
});

define({
  name: 'scenario.variant',
  description: {
    de: 'Zeigt ein Szenario mit Namen: die Basis mit den Werten seiner Änderungen. Ohne Namen zurück zur Basis. Der Lauf beginnt neu.',
    en: 'Shows a named scenario: the base with the values of its changes. Without a name back to the base. The run starts anew.',
  },
  args: Type.Object({ name: Type.Optional(Type.String({ minLength: 1 })) }, closed),
  undoable: true,
  run(state, { name }) {
    const { net, scenario } = loaded(state);
    const base = state.variant?.base ?? scenario;
    if (name === undefined) {
      if (!state.variant) return {};
      return { state: { scenario: base, variant: undefined, ...freshRun(net, base) } };
    }
    const shown = withVariant(state, base, name);
    return { state: { scenario: shown, variant: { name, base }, ...freshRun(net, shown) } };
  },
});

define({
  name: 'run.reset',
  description: {
    de: 'Setzt den Lauf zurück: ein neuer Lauf des Netzes nach dem Szenario.',
    en: 'Resets the run: a new run of the net under the scenario.',
  },
  args: none,
  undoable: false,
  run: (state) => ({ state: freshRun(loaded(state).net, loaded(state).scenario) }),
});

define({
  name: 'run.step',
  description: { de: 'Ein Schritt vor: das nächste Bündel.', en: 'One step forward: the next bundle.' },
  args: none,
  undoable: false,
  run(state) {
    const stream = streamOf(state);
    if (!stream) throw new Error('no net is loaded');
    // Bundles after the position are shown again; a new bundle comes only from the live run at its end.
    const bundle = stream.bundles[state.position] ?? (state.replay ? undefined : state.run?.step());
    return bundle
      ? { state: { position: state.position + 1 }, result: bundle }
      : { state: { playing: false } };
  },
});

define({
  name: 'run.back',
  description: {
    de: 'Ein Schritt zurück: der Zustand vor dem letzten gezeigten Bündel.',
    en: 'One step back: the state before the last bundle shown.',
  },
  args: none,
  undoable: false,
  run: (state) => ({ state: { position: Math.max(0, state.position - 1), playing: false } }),
});

define({
  name: 'run.goto',
  description: {
    de: 'Springt zum Zustand nach der genannten Zahl von Bündeln; 0 ist der Anfang.',
    en: 'Jumps to the state after the given number of bundles; 0 is the beginning.',
  },
  args: Type.Object({ position: Type.Integer({ minimum: 0 }) }, closed),
  undoable: false,
  run(state, { position }) {
    const length = streamOf(state)?.bundles.length ?? 0;
    if (position > length) throw new Error(`the run has only ${length} bundles`);
    return { state: { position, playing: false } };
  },
});

define({
  name: 'run.play',
  description: {
    de: 'Lauf: Der Lauf wird bis zu seinem Ende gerechnet; die Oberfläche zeigt ihn Schritt für Schritt, bis er endet oder pausiert.',
    en: 'Play: the run is reckoned to its end; the interface shows it step by step until it ends or is paused.',
  },
  args: none,
  undoable: false,
  run(state) {
    // The whole run is known while it is shown, so the timeline has its end (H183). The seed makes the
    // bundles the same as stepping would; the position stays, and a step by hand still drops what follows.
    for (let i = 0; !state.replay && i < OUTCOME_LIMIT && state.run?.step(); i++);
    return { state: { playing: streamOf(state) !== undefined } };
  },
});

define({
  name: 'run.pause',
  description: { de: 'Pause: hält den Lauf an.', en: 'Pause: holds the run.' },
  args: none,
  undoable: false,
  run: () => ({ state: { playing: false } }),
});

define({
  name: 'run.finish',
  description: {
    de: 'Bis zum Ende: Der Lauf geht ohne Animation bis zu seinem Ende, die Ansicht steht danach dort.',
    en: 'To the end: the run goes on without animation to its end, and the view stands there.',
  },
  args: none,
  undoable: false,
  run(state) {
    if (!streamOf(state)) throw new Error('no net is loaded');
    // As far as the outcome reckons (H141); a run that waits for a choice by hand stops there.
    for (let i = 0; !state.replay && i < OUTCOME_LIMIT && state.run?.step(); i++);
    return { state: { position: streamOf(state)?.bundles.length ?? 0, playing: false } };
  },
});

define({
  name: 'run.fire',
  description: {
    de: 'Schaltet eine aktivierte Transition von Hand, bei mehreren Belegungen unter der genannten. Spätere Bündel entfallen.',
    en: 'Fires an enabled transition by hand, among several bindings under the one named. Later bundles are dropped.',
  },
  args: Type.Object(
    {
      transition: Type.String({ minLength: 1 }),
      /** The index of the binding in the list of the kernel; the first if not given. */
      binding: Type.Optional(Type.Integer({ minimum: 0 })),
    },
    closed,
  ),
  undoable: false,
  run(state, { transition, binding }) {
    const run = live(state);
    if (!enabledOf(state).includes(transition)) throw new Error(`transition '${transition}' is not enabled`);
    branch(state, run);
    return { state: { position: state.position + 1 }, result: run.step(transition, binding) };
  },
});

define({
  name: 'run.arrive',
  description: {
    de: 'Legt einen Fall ein: Marken in eine Stelle, ohne Angabe eine Marke in die Startstelle. Spätere Bündel entfallen.',
    en: 'Puts a case in: tokens into a place, by default one token into the start place. Later bundles are dropped.',
  },
  args: Type.Object(
    {
      place: Type.Optional(Type.String({ minLength: 1 })),
      count: Type.Optional(Type.Integer({ minimum: 1 })),
    },
    closed,
  ),
  undoable: false,
  run(state, { place, count = 1 }) {
    const run = live(state);
    const { net } = loaded(state);
    const target = place ?? analyzeRoles(net).start;
    if (target === undefined) throw new Error('the net has no unique start place; name the place');
    if (!net.places.some((p) => p.id === target)) throw new Error(`unknown place '${target}'`);
    branch(state, run);
    return { state: { position: state.position + 1 }, result: run.arrive(target, count) };
  },
});

define({
  name: 'events.load',
  description: {
    de: 'Lädt einen gespeicherten Ereignisstrom des geladenen Netzes zum Abspielen.',
    en: 'Loads a stored event stream of the loaded net for replay.',
  },
  args: Type.Object({ text: Type.String() }, closed),
  undoable: false,
  run(state, { text }) {
    const replay = parseStream(text);
    if (replay.header.net.hash !== netHash(loaded(state).net))
      throw new Error(
        `the event stream belongs to another net or another version of it ('${replay.header.net.id}')`,
      );
    return { state: { replay, position: 0, playing: false } };
  },
});

define({
  name: 'select',
  description: {
    de: 'Wählt Stellen und Transitionen aus; eine leere Liste hebt die Auswahl auf.',
    en: 'Selects places and transitions; an empty list clears the selection.',
  },
  args: Type.Object({ elements: Type.Array(Type.String()) }, closed),
  undoable: false,
  run(state, { elements }) {
    const ids = new Set(
      [...(state.net?.places ?? []), ...(state.net?.transitions ?? [])].map((node) => node.id),
    );
    const unknown = elements.find((id) => !ids.has(id));
    if (unknown !== undefined) throw new Error(`unknown element '${unknown}'`);
    return { state: { selection: elements } };
  },
});

define({
  name: 'change.propose',
  description: {
    de: 'Schlägt eine Änderung an Netz oder Szenario vor. Sie wirkt erst nach der Bestätigung.',
    en: 'Proposes a change to the net or the scenario. It takes effect only when confirmed.',
  },
  args: Type.Object(
    {
      target: Type.Union([Type.Literal('net'), Type.Literal('scenario')]),
      content: Type.Unknown(),
      note: Type.Optional(Type.String()),
      /** From the copilot: the provenance. With it the change set has the origin `llm`. */
      llm: Type.Optional(Provenance),
    },
    closed,
  ),
  undoable: true,
  run(state, { target, content, note = '', llm }) {
    const { net, scenario } = loaded(state);
    // A change that cannot be applied is not recorded: it changes nothing and the error names the reason.
    if (target === 'scenario') createRun(net, checkScenario(content));
    else {
      const changed = applyNetChange(net, content);
      // An enrichment or a conversion brings its scenario along: the run it gives must start.
      if (isEnrichment(content)) createRun(changed, enrichScenario(net, scenario, content));
      if (isReplacement(content)) {
        const converted = convert(net, scenario, content);
        createRun(converted.net, converted.scenario);
      }
    }
    const id = `c${state.changeSets.length + 1}`;
    const change: ChangeSet = llm
      ? { id, target, content, origin: 'llm', status: 'proposed', note, llm }
      : { id, target, content, origin: 'user', status: 'proposed', note };
    return { state: { changeSets: [...state.changeSets, change] }, result: id };
  },
});

define({
  name: 'change.confirm',
  description: {
    de: 'Bestätigt eine vorgeschlagene Änderung. Netz oder Szenario ändern sich, der Lauf beginnt neu.',
    en: 'Confirms a proposed change. The net or the scenario changes, the run starts anew.',
  },
  args: Type.Object({ id: Type.String({ minLength: 1 }) }, closed),
  undoable: true,
  run(state, { id }) {
    const change = proposed(state, id);
    refuseVariant(state);
    const current = loaded(state);
    const converted = isReplacement(change.content)
      ? convert(current.net, current.scenario, change.content)
      : undefined;
    const net = converted
      ? converted.net
      : change.target === 'net'
        ? applyNetChange(current.net, change.content)
        : current.net;
    const scenario = converted
      ? converted.scenario
      : change.target === 'scenario'
        ? checkScenario(change.content)
        : isEnrichment(change.content)
          ? enrichScenario(current.net, current.scenario, change.content)
          : current.scenario;
    // Mapping and interview follow a net that keeps its elements: the ids do not change.
    const follows = isEnrichment(change.content) || converted !== undefined;
    const ids = new Set([...net.places, ...net.transitions].map((node) => node.id));
    // A mapping made for the net before its enrichment follows the net: every element it names is still
    // there, and it would belong to another version of the net otherwise.
    const made = (state.mapping as { net?: { hash?: string } } | undefined)?.net?.hash;
    const mapping =
      follows && made === netHash(current.net)
        ? { ...(state.mapping as object), net: { id: net.id, hash: netHash(net) } }
        : state.mapping;
    return {
      state: {
        net,
        scenario,
        mapping,
        // An interview made for the net before its enrichment follows the net, like the mapping.
        interview:
          follows && state.interview?.net.hash === netHash(current.net)
            ? { ...state.interview, net: { id: net.id, hash: netHash(net) } }
            : state.interview,
        ...freshRun(net, scenario),
        selection: state.selection.filter((element) => ids.has(element)),
        // A change that replaces the net is confirmed once: the other proposals that replace it can no longer be
        // confirmed (the net is a JSON net now) and are rejected with it. Undo brings them back with the net.
        changeSets: withStatus(state, id, 'confirmed').map((c) =>
          converted && c.id !== id && c.status === 'proposed' && isReplacement(c.content)
            ? { ...c, status: 'rejected' as const }
            : c,
        ),
      },
      // So that who confirms can tell a confirmed change from a rejected command.
      result: id,
    };
  },
});

define({
  name: 'change.reject',
  description: { de: 'Verwirft eine vorgeschlagene Änderung.', en: 'Rejects a proposed change.' },
  args: Type.Object({ id: Type.String({ minLength: 1 }) }, closed),
  undoable: true,
  run: (state, { id }) => ({ state: { changeSets: withStatus(state, proposed(state, id).id, 'rejected') } }),
});

define({
  name: 'interview.set',
  description: {
    de: 'Setzt die Antworten des Interviews zum geladenen Netz. Sie müssen zu diesem Netz gehören.',
    en: 'Sets the answers of the interview for the loaded net. They must belong to this net.',
  },
  args: Type.Object({ interview: Interview }, closed),
  // Typing sets it often; it is no step of the work that undo should take back.
  undoable: false,
  run(state, { interview }) {
    if (interview.net.hash !== netHash(loaded(state).net))
      throw new Error(
        `the interview belongs to another net or another version of it ('${interview.net.id}')`,
      );
    return { state: { interview } };
  },
});

define({
  name: 'undo',
  description: {
    de: 'Nimmt den letzten Befehl zurück, der Netz, Szenario, Änderungen, Sprache oder Abbildung betrifft.',
    en: 'Undoes the last command that concerns net, scenario, changes, language or mapping.',
  },
  args: none,
  undoable: false,
  run: () => ({}),
});

define({
  name: 'redo',
  description: {
    de: 'Wiederholt den zuletzt zurückgenommenen Befehl.',
    en: 'Redoes the command that was undone last.',
  },
  args: none,
  undoable: false,
  run: () => ({}),
});

const json = (text: string, what: string): unknown => {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`${what}: ${(error as Error).message}`);
  }
};

define({
  name: 'language.load',
  description: {
    de: 'Lädt eine Sprache der Fachsicht aus dem Text einer Datei.',
    en: 'Loads a language of the domain view from the text of a file.',
  },
  args: Type.Object({ text: Type.String() }, closed),
  undoable: true,
  run(_state, { text }) {
    const { language, findings } = readLanguage(json(text, 'language'));
    return { state: { language, languageFindings: findings } };
  },
});

define({
  name: 'mapping.load',
  description: {
    de: 'Lädt eine Abbildung der Fachsicht aus dem Text einer Datei.',
    en: 'Loads a mapping of the domain view from the text of a file.',
  },
  args: Type.Object({ text: Type.String() }, closed),
  undoable: true,
  run(_state, { text }) {
    const mapping = json(text, 'mapping');
    checkMappingFile(mapping);
    return { state: { mapping } };
  },
});

define({
  name: 'export',
  description: {
    de: 'Gibt Netz, Szenario oder Ereignisstrom als Datei zurück: Name, Medientyp und Text.',
    en: 'Returns the net, the scenario or the event stream as a file: name, media type and text.',
  },
  args: Type.Object(
    {
      artifact: Type.Union([Type.Literal('net'), Type.Literal('scenario'), Type.Literal('events')]),
      format: Type.Optional(Type.String({ minLength: 1 })),
    },
    closed,
  ),
  undoable: false,
  run(state, { artifact, format = 'json' }) {
    const { net, scenario } = loaded(state);
    if (artifact === 'net') {
      const block = formats.get(format);
      return {
        result: { name: `${net.id}${block.extensions[0]}`, mediaType: 'text/plain', text: block.write(net) },
      };
    }
    if (artifact === 'scenario')
      return {
        result: {
          name: `${net.id}.scenario.json`,
          mediaType: 'application/json',
          text: `${JSON.stringify(scenario, null, 2)}\n`,
        },
      };
    const end = state.replay ? state.replay.end : state.run?.end();
    const stream = streamOf(state);
    if (!stream || !end) throw new Error('the run has not ended; an event stream is exported with its end');
    return {
      result: {
        name: `${net.id}.events.jsonl`,
        mediaType: 'application/jsonl',
        text: serializeStream({ ...stream, end }),
      },
    };
  },
});

/** The directory of all commands (FA-101): name, description in both languages, schema of the arguments. */
export const commandDirectory: readonly Omit<CommandDef, 'run'>[] = defs.map(
  ({ run: _run, ...entry }) => entry,
);

export interface App {
  getState(): AppState;
  /** Runs a command and returns its result. Throws with the reason, and without any effect, if it is rejected. */
  dispatch(command: Command): unknown;
  /** Calls the listener after every command; returns the function that ends the subscription. */
  subscribe(listener: () => void): () => void;
}

export function createApp(): App {
  let state = empty();
  /** The undoable commands that led to the state (FA-102), and those undone. */
  const done: Command[] = [];
  const undone: Command[] = [];
  const listeners = new Set<() => void>();

  const apply = (command: Command): { undoable: boolean; result: unknown } => {
    const def = defs.find((d) => d.name === command.name);
    if (!def) throw new Error(`unknown command '${command.name}'`);
    const args = command.args ?? {};
    assertValid(def.args, args, `command '${def.name}'`);
    const { state: changes, result } = def.run(state, args as never);
    state = { ...state, ...changes };
    return { undoable: def.undoable, result };
  };

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    dispatch(command) {
      let result: unknown;
      if (command.name === 'undo') {
        const last = done.pop();
        if (!last) throw new Error('nothing to undo');
        undone.push(last);
        // The state is a function of the sequence of commands: replay what remains.
        state = empty();
        for (const earlier of done) apply(earlier);
      } else if (command.name === 'redo') {
        const next = undone.pop();
        if (!next) throw new Error('nothing to redo');
        apply(next);
        done.push(next);
      } else {
        const applied = apply(command);
        result = applied.result;
        if (applied.undoable) {
          done.push(command);
          undone.length = 0;
        }
      }
      state = { ...state, history: { undo: done.length, redo: undone.length } };
      for (const listener of listeners) listener();
      return result;
    },
  };
}
