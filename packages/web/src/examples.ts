// The examples are part of the page (R-3): nothing is fetched when one is opened.
const files = import.meta.glob<string>('../../../examples/*.{wfn,pnml,json}', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/**
 * The examples of the menu: a net and the files that are loaded with it. The first one opens with the page.
 * An example of a net that another one shows too has a `title` of its own.
 */
export const EXAMPLES: { net: string; with?: string[]; title?: string }[] = [
  // B1 with a place that holds one token per printer, and a scenario in which printing takes time.
  {
    net: 'druckerei.json',
    with: ['druckerei.scenario.json', 'druckfertigung.language.json', 'druckerei.mapping.json'],
  },
  {
    net: 'druckfertigung.wfn',
    with: ['druckfertigung.scenario.json', 'druckfertigung.language.json', 'druckfertigung.mapping.json'],
  },
  // The input of the method: the simple net B1, and what an interview adds to it, proposed and not yet
  // confirmed.
  {
    net: 'druckfertigung.wfn',
    title: 'interview',
    with: ['druckfertigung.language.json', 'druckfertigung.mapping.json', 'druckfertigung.enrichment.json'],
  },
  { net: 'folge.wfn' },
  { net: 'verzweigung.wfn' },
  { net: 'nebenlaeufigkeit.wfn' },
  { net: 'verklemmung.wfn' },
  { net: 'doppelte-endmarke.wfn' },
  { net: 'ressourcen.pnml' },
  { net: 'zwanzig-zweige.wfn' },
  {
    net: 'sortierung.json',
    with: ['sortierung.scenario.json', 'sortierung.language.json', 'sortierung.mapping.json'],
  },
  // JSON nets, the examples J1 to J3 of the order for stage B. Opening one loads Jsonnet.
  {
    net: 'druckerei-daten.json',
    with: ['druckerei-daten.scenario.json', 'druckfertigung.language.json', 'druckerei-daten.mapping.json'],
  },
  { net: 'lieferung.json', with: ['lieferung.scenario.json'] },
  { net: 'substruktur-entfernen.json', with: ['substruktur-entfernen.scenario.json'] },
  { net: 'substruktur-einfuegen.json', with: ['substruktur-einfuegen.scenario.json'] },
];

/**
 * The examples the page offers and opens with. Fabian wants the print shop with data alone (H144). The
 * others stay for the tests and the acceptance: `?examples=all` in the address offers all of them.
 */
export const offeredExamples = (search = globalThis.location?.search ?? ''): typeof EXAMPLES =>
  new URLSearchParams(search).get('examples') === 'all'
    ? EXAMPLES
    : EXAMPLES.filter((example) => example.net === 'druckerei-daten.json');

/** Whether the address asks for the examples of the tests and the acceptance: the page then opens with one. */
export const opensWithExample = (search = globalThis.location?.search ?? ''): boolean =>
  new URLSearchParams(search).has('examples');

/**
 * B1 before the interview: the simple net with the names and pictures of the print shop, and nothing an
 * interview adds. The interview page offers it, not the menu of the simulation (H149).
 */
export const INTERVIEW_EXAMPLE: (typeof EXAMPLES)[number] = {
  net: 'druckfertigung.wfn',
  with: ['druckfertigung.language.json', 'druckfertigung.mapping.json'],
};

export const exampleText = (file: string): string => files[`../../../examples/${file}`];
