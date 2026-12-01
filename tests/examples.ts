import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readNet } from './streams.ts';

/** The example nets B1 to B7 of the acceptance, by file name. */
export const EXAMPLES = [
  'druckfertigung.wfn',
  'folge.wfn',
  'verzweigung.wfn',
  'nebenlaeufigkeit.wfn',
  'verklemmung.wfn',
  'doppelte-endmarke.wfn',
  'ressourcen.pnml',
];

/** The example scenarios. */
export const SCENARIOS = [
  'druckfertigung.scenario.json',
  // Runs that count time: firings take as long as the scenario says.
  'druckerei.scenario.json',
  'sortierung.scenario.json',
];

export const examplePath = (file: string) => fileURLToPath(new URL(`../examples/${file}`, import.meta.url));

export const readExample = (file: string) => readFileSync(examplePath(file), 'utf8');

/**
 * A language and a mapping for B1 that name only a part of it: the printer, the shelf and two objects.
 * The tests work on these; the files under `examples` are the showcase and name everything.
 */
export const readFixture = (file: string) =>
  readFileSync(fileURLToPath(new URL(`./fixtures/${file}`, import.meta.url)), 'utf8');

export const loadExample = (file: string) => readNet(file, readExample(file));

/** The text of all example files by file name. */
export const exampleFiles = () =>
  Object.fromEntries(
    // The print shop and the sorting hall are no examples of the acceptance, but scenarios run on them.
    [...EXAMPLES, 'druckerei.json', 'sortierung.json', ...SCENARIOS].map((file) => [file, readExample(file)]),
  );
