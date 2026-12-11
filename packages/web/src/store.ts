import '@petri/kernel-pt';
import { type AppState, type Command, createApp, type Interview, isInterview } from '@petri/commands';
import { formatFor, formats } from '@petri/formats';
import wasm from '@petri/jsonnet/jsonnet.wasm?url';
import { prepareJsonKernel } from '@petri/kernel-json';
import { useSyncExternalStore } from 'react';
import type { Lang } from './texts.ts';

/** The one application of the page. Its state changes only through commands (FA-100). */
export const app = createApp();

export const useAppState = (): AppState => useSyncExternalStore(app.subscribe, app.getState, app.getState);

let jsonnet: Promise<void> | undefined;

/**
 * Loads Jsonnet, which the kernel for JSON nets needs before it is created. Called when a JSON net is
 * opened: the file has 7 MB, and a page that shows simple nets never asks for it. It is part of the page
 * (R-3) and is fetched once.
 */
export function prepareJsonnet(): Promise<void> {
  jsonnet ??= fetch(wasm)
    .then((response) => response.arrayBuffer())
    .then(prepareJsonKernel);
  // A failed attempt is not kept: the next JSON net tries again.
  jsonnet.catch(() => {
    jsonnet = undefined;
  });
  return jsonnet;
}

/** Whether a file is a JSON net, so that Jsonnet is needed before it is loaded. */
export const isJsonNetFile = (file: string, text: string): boolean =>
  formatFor(file, text)?.id === 'json-net';

/** Where the copilot sends its calls: the server of the page, an address of the user's, or the cloud. */
export type Route = 'server' | 'own' | 'cloud';
const ROUTES: Route[] = ['server', 'own', 'cloud'];

/** What is remembered of the settings of the copilot (NF-06). Never a key (EC-2). */
export interface CopilotPrefs {
  route?: Route;
  /** The address of the own route. */
  address?: string;
  models?: Partial<Record<Route, string>>;
}

function readCopilot(stored: unknown): CopilotPrefs {
  const value = (typeof stored === 'object' && stored !== null ? stored : {}) as Record<string, unknown>;
  const models = (typeof value.models === 'object' && value.models !== null ? value.models : {}) as Record<
    string,
    unknown
  >;
  return {
    route: ROUTES.find((route) => route === value.route),
    address: typeof value.address === 'string' ? value.address : undefined,
    models: Object.fromEntries(
      ROUTES.flatMap((r) => (typeof models[r] === 'string' ? [[r, models[r]]] : [])),
    ),
  };
}

/** What the interface remembers on this computer (NF-06): language, colour scheme, visible views, mode. No nets. */
export interface Prefs {
  lang: Lang;
  /** Without a choice the scheme follows the system. */
  theme?: 'light' | 'dark';
  /** The ids of the views that are switched on; without a choice the first available one. */
  views?: string[];
  /**
   * The basic mode, for a user of the domain view: one view, the assumptions and the run. Without it the
   * page shows everything: the net view, the tabs below, the data of an element, the seed.
   */
  basic?: boolean;
  /** The band with the outcome of the run is folded away. */
  resultFolded?: boolean;
  /** The timeline under the views is folded away or not; without a choice it is open in a tall window. */
  timelineFolded?: boolean;
  /** The runs per scenario of the page of the result; without a choice ten. */
  runs?: number;
  copilot?: CopilotPrefs;
}

const KEY = 'petri-simulator';

export function readPrefs(): Prefs {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return {
      lang: stored.lang === 'en' ? 'en' : 'de',
      theme: stored.theme === 'light' || stored.theme === 'dark' ? stored.theme : undefined,
      views: Array.isArray(stored.views)
        ? stored.views.filter((id: unknown) => typeof id === 'string')
        : undefined,
      basic: stored.basic === true,
      resultFolded: stored.resultFolded === true,
      timelineFolded: typeof stored.timelineFolded === 'boolean' ? stored.timelineFolded : undefined,
      runs: [1, 10, 30, 100].includes(stored.runs) ? stored.runs : undefined,
      copilot: readCopilot(stored.copilot),
    };
  } catch {
    return { lang: 'de' };
  }
}

export function writePrefs(prefs: Prefs): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    // Without storage (private mode) nothing is remembered; the page works all the same.
  }
}

const DRAFT = 'petri-simulator.interview.';

/**
 * The answers typed so far for a net, kept on this computer by the hash of the net, so that a reload does
 * not lose them. shortcut: drafts of nets that are not opened again stay, a few kilobytes each; clean up
 * once someone works with many nets.
 */
export function readDraft(hash: string): Interview | undefined {
  try {
    const draft = JSON.parse(localStorage.getItem(DRAFT + hash) ?? 'null');
    return isInterview(draft) && draft.net.hash === hash ? draft : undefined;
  } catch {
    return undefined;
  }
}

export function writeDraft(interview: Interview): void {
  try {
    localStorage.setItem(DRAFT + interview.net.hash, JSON.stringify(interview));
  } catch {
    // Without storage the answers live in the page only; they can still be saved as a file.
  }
}

/** Whether a file is a saved proposal of the copilot: the column answers it from the file (FC-15). */
export function isProposalFile(text: string): boolean {
  try {
    return (JSON.parse(text) as { format?: unknown } | null)?.format === 'copilot-proposal';
  } catch {
    return false;
  }
}

/**
 * The commands that load a file, by what the file is: a net in one of the registered formats, a scenario,
 * an event stream, a language, a mapping or an interview. Throws if the file is none of them.
 */
export function commandsFor(file: string, text: string): Command[] {
  const dot = file.lastIndexOf('.');
  const [name, extension] = [file.slice(0, dot), file.slice(dot).toLowerCase()];
  if (extension === '.jsonl') return [{ name: 'events.load', args: { text } }];
  if (extension === '.json') {
    const kind = (JSON.parse(text) as { format?: unknown } | null)?.format;
    if (kind === 'scenario') return [{ name: 'scenario.set', args: { scenario: JSON.parse(text) } }];
    if (kind === 'language') return [{ name: 'language.load', args: { text } }];
    if (kind === 'mapping') return [{ name: 'mapping.load', args: { text } }];
    // What an interview adds to the net is proposed: it changes the net only when it is confirmed.
    if (kind === 'interview') return [{ name: 'interview.set', args: { interview: JSON.parse(text) } }];
    // A saved proposal changes nothing by itself: the copilot column runs it through its pipeline, so no command.
    if (kind === 'copilot-proposal') return [];
    if (kind === 'enrichment')
      return [{ name: 'change.propose', args: { target: 'net', content: JSON.parse(text), note: file } }];
  }
  const format = formatFor(file, text);
  if (!format)
    throw new Error(
      `no format for '${extension}' (${[...new Set(formats.all().flatMap((f) => f.extensions))].join(', ')})`,
    );
  return [{ name: 'net.load', args: { name, format: format.id, text } }];
}
