import '@petri/kernel-pt';
import { type AppState, type Command, createApp } from '@petri/commands';
import { formats } from '@petri/formats';
import { useSyncExternalStore } from 'react';
import type { Lang } from './texts.ts';

/** The one application of the page. Its state changes only through commands (FA-100). */
export const app = createApp();

export const useAppState = (): AppState => useSyncExternalStore(app.subscribe, app.getState, app.getState);

/** What the interface remembers on this computer (NF-06): language, colour scheme, visible views. No nets. */
export interface Prefs {
  lang: Lang;
  /** Without a choice the scheme follows the system. */
  theme?: 'light' | 'dark';
  /** The ids of the views that are switched on; without a choice the first available one. */
  views?: string[];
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

/**
 * The commands that load a file, by what the file is: a net in one of the registered formats, a scenario,
 * an event stream, a language or a mapping. Throws if the file is none of them.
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
  }
  const format = formats.all().find((block) => block.extensions.includes(extension));
  if (!format)
    throw new Error(
      `no format for '${extension}' (${formats
        .all()
        .flatMap((f) => f.extensions)
        .join(', ')})`,
    );
  return [{ name: 'net.load', args: { name, format: format.id, text } }];
}
