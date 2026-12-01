// Checks the answers of the probe and writes what the sheet draws.
// Run: node docs/design/probe/pruefen.ts
//
// An answer is what an LLM proposed from the net and the interview in `auftrag.md`, unchanged. Its types,
// entries and pictures go through the checks of the tool itself; the glossary through the check below,
// which this probe adds: a source for every term. An answer is also written as a language and a mapping
// the tool can load.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import '@petri/kernel-pt';
import { readLanguage, resolveMapping } from '@petri/domainview';
import { formats } from '@petri/formats';
import { analyzeStructure } from '@petri/structure';

const here = import.meta.dirname;
const read = (file: string) => readFileSync(join(here, file), 'utf8');
const brief = read('auftrag.md');

const wfn = brief.slice(
  brief.indexOf('```\nstart') + 4,
  brief.indexOf('```', brief.indexOf('```\nstart') + 4),
);
const net = formats.get('wfn').read(wfn, 'druckfertigung');
const { report } = analyzeStructure(net);
if (!report) throw new Error('the net of the probe has no structure report');

interface Answer {
  glossary?: { term?: string; source?: string; decision?: string }[];
  types?: { id: string; singular: string; idiom: string }[];
  entries?: { key: string; type: string; name: string }[];
  pictures?: Record<string, unknown>;
}

const plain = (text: string) => text.replace(/\s+/g, ' ').trim();
/** Every term has a source: an element of the net, or words of the interview as they stand there. */
function checkGlossary(glossary: Answer['glossary']) {
  const findings: string[] = [];
  const keys = new Set([...net.places, ...net.transitions].map((node) => node.id));
  const interview = plain(brief.slice(brief.indexOf('## 3'), brief.indexOf('## 4')).replaceAll('**', ''));
  for (const { term, source = '' } of glossary ?? []) {
    const quote = /^Interview:\s*["„“](.*)["“”]\s*$/s.exec(source)?.[1];
    const key = /^Netz:\s*(\S+)/.exec(source)?.[1];
    if (quote !== undefined ? !interview.includes(plain(quote)) : !(key && keys.has(key)))
      findings.push(
        `Begriff '${term}': die Fundstelle steht so nicht im Netz und nicht im Interview (${source}).`,
      );
  }
  return findings;
}

function check(name: string, answer: Answer) {
  // The tool stamps what a proposal cannot know: the format, the versions and the origin. A picture of the
  // answer becomes the faces of its type: the format of the probe is the format of the tool.
  const pictures = answer.pictures ?? {};
  const types = (answer.types ?? []).map((type) =>
    type.id in pictures ? { ...type, faces: pictures[type.id], origin: 'llm' } : { ...type, origin: 'llm' },
  );
  const file = { format: 'language', version: 1, id: name, types };
  const { language, findings: fromLanguage } = readLanguage(file, 'llm');
  const mapping = {
    format: 'mapping',
    version: 1,
    net: { id: net.id, hash: report?.net.hash },
    language: { id: language.id, hash: language.hash },
    entries: (answer.entries ?? []).map((entry) => ({ ...entry, origin: 'llm' })),
  };
  if (!report) throw new Error('no report');
  const { entries, findings: fromMapping } = resolveMapping(report, language, mapping, 'llm');
  const stations = language.types.filter((type) => type.idiom === 'station');
  const strangers = Object.keys(pictures).filter((id) => !language.types.some((type) => type.id === id));
  return {
    name,
    // What an answer gives the tool to load: a language and a mapping in its formats.
    files: { language: file, mapping },
    pictures: stations.map((type) => ({
      id: type.id,
      name: type.singular,
      // Where the type is used: the names of its instances.
      used: Object.values(entries)
        .filter((entry) => entry.type === type.id)
        .map((entry) => entry.name),
      parts: type.faces?.parts ?? [],
      seat: type.faces?.seat,
      count: (pictures[type.id] as { parts?: unknown[] } | undefined)?.parts?.length ?? 0,
    })),
    glossary: (answer.glossary ?? []).length,
    typed: Object.values(entries).filter((entry) => entry.origin === 'llm').length,
    // The brief offers the elements, not the fragments: these are the keys an answer could name.
    carriers: Object.keys(entries).filter((key) => report?.elements.some((element) => element.id === key))
      .length,
    findings: [
      ...[...fromLanguage, ...fromMapping].map((f) => `${f.severity}: ${f.message.de}`),
      ...checkGlossary(answer.glossary),
      ...strangers.map((id) => `Bild '${id}': gehört zu keinem Typ der Antwort.`),
    ],
  };
}

const sources = [
  ['Von Hand, mit Hinsehen', 'meine.json'],
  ['LLM A, ein Wurf, ungesehen', 'antwort-a.json'],
  ['LLM B, ein Wurf, ungesehen', 'antwort-b.json'],
].filter(([, file]) => existsSync(join(here, file)));
const results = sources.map(([title, file]) => ({
  title,
  file,
  ...check(file.split('.')[0], JSON.parse(read(file))),
}));
for (const result of results) {
  const parts = result.pictures.map((p) => `${p.id} ${p.parts.length}/${p.count ?? 0}`).join(', ');
  console.log(
    `${result.file}: ${result.typed}/${result.carriers} entries, ${result.glossary} terms, parts ${parts}`,
  );
  for (const finding of result.findings) console.log(`  ${finding}`);
}
for (const { file, files } of results.filter((result) => result.file.startsWith('antwort')))
  for (const [kind, content] of Object.entries(files))
    writeFileSync(
      join(here, file.replace('.json', `.${kind}.json`)),
      `${JSON.stringify(content, null, 2)}\n`,
    );
writeFileSync(
  join(here, 'daten.js'),
  `window.PROBE = ${JSON.stringify(results.map(({ files, ...result }) => result))};\n`,
);
