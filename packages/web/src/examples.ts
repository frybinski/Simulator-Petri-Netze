// The examples are part of the page (R-3): nothing is fetched when one is opened.
const files = import.meta.glob<string>('../../../examples/*.{wfn,pnml,json}', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** The examples of the menu: a net and the files that are loaded with it. The first one opens with the page. */
export const EXAMPLES: { net: string; with?: string[] }[] = [
  {
    net: 'druckfertigung.wfn',
    with: [
      'druckfertigung.dauer.scenario.json',
      'druckfertigung.language.json',
      'druckfertigung.mapping.json',
    ],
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
];

export const exampleText = (file: string): string => files[`../../../examples/${file}`];
