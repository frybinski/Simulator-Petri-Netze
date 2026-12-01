// Checks the answers of the probe and writes what the sheet draws.
// Run: node docs/design/probe/pruefen.ts
//
// An answer is what an LLM proposed from the net and the interview in `auftrag.md`, unchanged. The types
// and entries go through the checks of the tool itself; the glossary and the pictures through the checks
// below, which this probe adds: a source for every term, and nothing in a picture but known parts in
// named tones inside its footprint.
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

const FAMILIES = ['steel', 'blue', 'wood', 'paper'];
const STEPS = [
  ...['steel', 'blue', 'wood'].flatMap((f) => [1, 2, 3].map((n) => `${f}-${n}`)),
  'paper-1',
  'paper-2',
  'dark',
];
const FRAME = { x: [0, 124], y: [-90, 38] };
const LIMIT = 40;

type Part = Record<string, unknown> & { kind?: string };
const numbers = (part: Part, fields: string[]) => fields.every((f) => Number.isFinite(part[f]));
const points = (part: Part, min: number, max: number): [number, number][] | undefined => {
  const given = part.points;
  if (!Array.isArray(given) || given.length < min || given.length > max) return undefined;
  return given.every((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))
    ? (given as [number, number][])
    : undefined;
};

/** The extent of a part on the screen, or why it is no part. */
function extent(part: Part): [number, number, number, number] | string {
  const n = (field: string) => part[field] as number;
  switch (part.kind) {
    case 'box': {
      if (!numbers(part, ['x', 'y', 'w', 'd', 'h']) || n('w') <= 0 || n('d') <= 0 || n('h') <= 0)
        return 'its sizes';
      if (part.z !== undefined && !(Number.isFinite(part.z) && n('z') >= 0)) return 'its z';
      if (!FAMILIES.includes(part.tone as string)) return `the tone '${part.tone}' of a box`;
      const z = (part.z as number | undefined) ?? 0;
      return [n('x'), n('y') - z - n('h') - n('d'), n('x') + n('w'), n('y') - z];
    }
    case 'rect':
      if (!numbers(part, ['x', 'y', 'w', 'h']) || n('w') <= 0 || n('h') <= 0) return 'its sizes';
      return [n('x'), n('y'), n('x') + n('w'), n('y') + n('h')];
    case 'ellipse':
      if (!numbers(part, ['cx', 'cy', 'rx', 'ry']) || n('rx') <= 0 || n('ry') <= 0) return 'its sizes';
      return [n('cx') - n('rx'), n('cy') - n('ry'), n('cx') + n('rx'), n('cy') + n('ry')];
    case 'poly':
    case 'line': {
      const line = part.kind === 'line';
      const given = points(part, line ? 2 : 3, line ? 6 : 8);
      if (!given) return 'its points';
      if (line && !(Number.isFinite(part.width) && n('width') > 0 && n('width') <= 20)) return 'its width';
      const half = line ? n('width') / 2 : 0;
      const [xs, ys] = [given.map((p) => p[0]), given.map((p) => p[1])];
      return [Math.min(...xs) - half, Math.min(...ys) - half, Math.max(...xs) + half, Math.max(...ys) + half];
    }
    default:
      return `the kind '${part.kind}'`;
  }
}

/** The parts of a picture that may be drawn, and what was dropped. */
function checkPicture(id: string, picture: unknown) {
  const findings: string[] = [];
  const given = (picture as { parts?: unknown } | null)?.parts;
  if (!Array.isArray(given)) return { parts: [], findings: [`Bild '${id}': keine Liste von Teilen.`] };
  if (given.length > LIMIT) findings.push(`Bild '${id}': ${given.length} Teile, gezeichnet werden ${LIMIT}.`);
  const parts = (given.slice(0, LIMIT) as Part[]).filter((part, i) => {
    const drop = (why: string) => {
      findings.push(`Bild '${id}', Teil ${i + 1} (${part?.kind}) verworfen: ${why}.`);
      return false;
    };
    if (part === null || typeof part !== 'object') return drop('kein Teil');
    const box = extent(part);
    if (typeof box === 'string') return drop(`unbekannt oder unvollständig (${box})`);
    if (part.kind !== 'box' && !STEPS.includes(part.tone as string))
      return drop(`der Ton '${part.tone}' ist nicht erlaubt`);
    const opacity = part.opacity as number | undefined;
    if (
      opacity !== undefined &&
      !(['rect', 'ellipse', 'poly'].includes(part.kind ?? '') && opacity >= 0.2 && opacity <= 1)
    )
      return drop(`die Deckkraft ${opacity} ist nicht erlaubt`);
    // One unit of tolerance: a rounded line may touch the edge.
    if (
      box[0] < FRAME.x[0] - 1 ||
      box[2] > FRAME.x[1] + 1 ||
      box[1] < FRAME.y[0] - 1 ||
      box[3] > FRAME.y[1] + 1
    )
      return drop(`liegt außerhalb der Standfläche (${box.map((v) => Math.round(v)).join(', ')})`);
    return true;
  });
  const seat = (picture as { seat?: unknown }).seat;
  const seated =
    Array.isArray(seat) &&
    seat.length === 2 &&
    seat.every(Number.isFinite) &&
    seat[0] >= FRAME.x[0] &&
    seat[0] <= FRAME.x[1] &&
    seat[1] >= FRAME.y[0] &&
    seat[1] <= FRAME.y[1];
  if (seat !== undefined && !seated) findings.push(`Bild '${id}': der Platz des Objekts liegt außerhalb.`);
  return { parts, seat: seated ? seat : undefined, count: given.length, findings };
}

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
  // The tool stamps what a proposal cannot know: the format, the versions and the origin.
  const file = { format: 'language', version: 1, id: name, types: answer.types ?? [] };
  const { language, findings: fromLanguage } = readLanguage(file, 'llm');
  const mapping = {
    format: 'mapping',
    version: 1,
    net: { id: net.id, hash: report?.net.hash },
    language: { id: language.id, hash: language.hash },
    entries: answer.entries ?? [],
  };
  if (!report) throw new Error('no report');
  const { entries, findings: fromMapping } = resolveMapping(report, language, mapping, 'llm');
  const stations = language.types.filter((type) => type.idiom === 'station');
  const strangers = Object.keys(answer.pictures ?? {}).filter(
    (id) => !stations.some((type) => type.id === id),
  );
  const pictures = stations.map((type) => ({
    id: type.id,
    name: type.singular,
    // Where the type is used: the names of its instances.
    used: Object.values(entries)
      .filter((entry) => entry.type === type.id)
      .map((entry) => entry.name),
    ...checkPicture(type.id, answer.pictures?.[type.id]),
  }));
  return {
    name,
    pictures,
    glossary: (answer.glossary ?? []).length,
    typed: Object.values(entries).filter((entry) => entry.origin === 'llm').length,
    // The brief offers the elements, not the fragments: these are the keys an answer could name.
    carriers: Object.keys(entries).filter((key) => report?.elements.some((element) => element.id === key))
      .length,
    findings: [
      ...[...fromLanguage, ...fromMapping].map((f) => `${f.severity}: ${f.message.de}`),
      ...checkGlossary(answer.glossary),
      ...strangers.map((id) => `Bild '${id}': gehört zu keinem Typ über dem Idiom station.`),
      ...pictures.flatMap((picture) => picture.findings),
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
writeFileSync(join(here, 'daten.js'), `window.PROBE = ${JSON.stringify(results)};\n`);
