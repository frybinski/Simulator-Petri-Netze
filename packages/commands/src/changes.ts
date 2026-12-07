import { formats } from '@petri/formats';
import { canonicalJson, isJsonNet, type Net } from '@petri/model';
import { convertNet, isReplacement } from './conversion.ts';
import { enrichNet, isEnrichment } from './enrichment.ts';

const LINE = /^\s*(ADD|MOD|DEL)\s+(.+?)\s*$/;
/** The key of a line of the wfn dialect: the id of its place or transition. */
const KEY = /^(?:(?:start|place|end)\s+)?([pt]_[a-z0-9_]+)(?=\s|$)/;
const keyOf = (line: string) => KEY.exec(line.trim())?.[1];

/**
 * A change to a JSON net, which the wfn dialect does not carry: a part of a file in the format `json-net`,
 * as an object or as its text. Every place and transition in it replaces the one with the same id, every
 * arc the one between the same two nodes. The result is read like a file, so it is checked like one.
 */
function replaceEntries(net: Net, content: unknown): Net {
  const format = formats.get('json-net');
  const file = JSON.parse(format.write(net)) as Record<string, Record<string, unknown>[]>;
  const keyOf = (entry: Record<string, unknown> | null) =>
    entry?.id ?? `${entry?.source} -> ${entry?.target}`;
  let count = 0;
  try {
    const part: unknown = typeof content === 'string' ? JSON.parse(content) : content;
    if (typeof part !== 'object' || part === null || Array.isArray(part))
      throw new Error("expected an object with 'places', 'transitions' or 'arcs'");
    for (const [list, entries] of Object.entries(part)) {
      if (!['places', 'transitions', 'arcs'].includes(list) || !Array.isArray(entries))
        throw new Error(`'${list}' is not a list of places, transitions or arcs`);
      for (const entry of entries) {
        const at = file[list].findIndex((old) => keyOf(old) === keyOf(entry));
        if (at < 0) throw new Error(`'${keyOf(entry)}' does not exist in '${list}'`);
        file[list][at] = entry;
        count++;
      }
    }
    if (count === 0) throw new Error('no place, transition or arc');
    return format.read(JSON.stringify(file), net.id);
  } catch (error) {
    throw new Error(`change: ${(error as Error).message}`);
  }
}

/**
 * Applies a change to a net (FA-104): lines `ADD line`, `MOD line` and `DEL key` on the text of the net in
 * the wfn dialect. `ADD` needs a new key, `MOD` replaces the line with the same key, `DEL` removes it.
 * A JSON net takes a part of its file instead (`replaceEntries`). An enrichment is a change of its own:
 * it adds the resources and durations of an interview (`enrichNet`). A conversion writes a simple net as
 * a JSON net (`convertNet`); case data gives the cases of a JSON net fields and rules.
 * Throws with the reason, and without any effect, if the change or its result is not valid.
 */
export function applyNetChange(net: Net, content: unknown): Net {
  if (isEnrichment(content)) return enrichNet(net, content);
  if (isReplacement(content)) return convertNet(net, content);
  if (isJsonNet(net)) return replaceEntries(net, content);
  if (typeof content !== 'string')
    throw new Error('change: a change to the net is a text with lines ADD, MOD and DEL');
  const wfn = formats.get('wfn');
  let text: string;
  try {
    text = wfn.write(net);
  } catch (error) {
    throw new Error(`change: ${(error as Error).message}`);
  }
  const lines = new Map(
    text.split('\n').flatMap((line) => (keyOf(line) ? [[keyOf(line) as string, line]] : [])),
  );

  let count = 0;
  content.split(/\r?\n/).forEach((raw, index) => {
    if (raw.trim() === '') return;
    const problem = (reason: string) => new Error(`change, line ${index + 1}: ${reason}`);
    const match = LINE.exec(raw);
    if (!match) throw problem(`expected 'ADD line', 'MOD line' or 'DEL key', found '${raw.trim()}'`);
    const [, operation, rest] = match;
    const key = operation === 'DEL' ? rest : keyOf(rest);
    if (!key) throw problem(`'${rest}' does not start with a place or a transition of the wfn dialect`);
    if (operation === 'ADD' && lines.has(key)) throw problem(`'${key}' exists already`);
    if (operation !== 'ADD' && !lines.has(key)) throw problem(`'${key}' does not exist`);
    if (operation === 'DEL') lines.delete(key);
    else lines.set(key, rest);
    count++;
  });
  if (count === 0) throw new Error('change: no line with ADD, MOD or DEL');

  try {
    return wfn.read([...lines.values()].join('\n'), net.id);
  } catch (error) {
    // The line numbers of the reader count in the assembled text and would mislead here.
    throw new Error(`change: ${(error as Error).message.replace(/^line \d+: /, '')}`);
  }
}

export interface NetDiff {
  added: string[];
  changed: string[];
  removed: string[];
}

/** The places and transitions that differ between two nets. A transition includes its arcs. */
export function diffNets(before: Net, after: Net): NetDiff {
  const describe = (net: Net) =>
    new Map([
      ...net.places.map((p): [string, string] => [p.id, canonicalJson(p)]),
      ...net.transitions.map((t): [string, string] => [
        t.id,
        canonicalJson([t, net.arcs.filter((a) => a.source === t.id || a.target === t.id)]),
      ]),
    ]);
  const [old, now] = [describe(before), describe(after)];
  return {
    added: [...now.keys()].filter((id) => !old.has(id)),
    changed: [...now.keys()].filter((id) => old.has(id) && old.get(id) !== now.get(id)),
    removed: [...old.keys()].filter((id) => !now.has(id)),
  };
}
