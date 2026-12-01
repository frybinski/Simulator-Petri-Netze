import { assertValid, canonicalJson, type Finding, sha256, violation } from '@petri/model';
import { fragmentsOf, IDIOMS, type Idiom, type StructureReport } from '@petri/structure';
import Type, { type Static } from 'typebox';
import Value from 'typebox/value';
import { DECOR_LIMIT, Decor } from './decor.ts';
import { type CheckedFaces, checkFaces, Faces } from './faces.ts';
import { checkPicture, type PictureNode } from './picture.ts';
import { isEmoji, SYMBOLS } from './symbols.ts';

const closed = { additionalProperties: false };
const Name = Type.String({ minLength: 1 });
/**
 * Who made a type or an entry. The tool sets it: what is read without an origin gets the origin of the way
 * it came in, `user` for a file. A proposal of an LLM of a later stage is read without this field and
 * stamped `llm`, so that it cannot name itself. This stage creates `user` and `default`.
 */
const Origin = Type.Union([Type.Literal('user'), Type.Literal('llm'), Type.Literal('default')]);
export type Origin = Static<typeof Origin>;

/**
 * A type of a use case over an idiom (FA-83). The form of the picture is that of the idiom; a type may add
 * a picture: one of its own, a built-in symbol, an emoji or faces, at most one of the four. No quantities,
 * times, weights, probabilities, conditions or elements of a net.
 */
export const DomainType = Type.Object(
  {
    id: Name,
    singular: Name,
    plural: Name,
    /** One of the idioms with a picture of its own. */
    idiom: Name,
    /** A picture as SVG: shapes only, drawn in `currentColor`. Shown inside the form of the idiom. */
    picture: Type.Optional(Type.String({ minLength: 1, maxLength: 8192 })),
    /** The id of a built-in symbol: `parcel`, `document`, `person`, `vehicle` or `gear`. */
    symbol: Type.Optional(Name),
    /** Exactly one emoji. It is drawn as the device draws it and does not follow the colours of the tool. */
    emoji: Type.Optional(Type.String({ minLength: 1, maxLength: 32 })),
    /** A picture of faces in named tones, standing on the footprint of a station or an exit. */
    faces: Type.Optional(Faces),
    origin: Type.Optional(Origin),
  },
  closed,
);
export type DomainType = Static<typeof DomainType>;

/** The language of a use case as a file (FA-83), version 1. */
export const LanguageFile = Type.Object(
  { format: Type.Literal('language'), version: Type.Literal(1), id: Name, types: Type.Array(DomainType) },
  closed,
);

export const MappingEntry = Type.Object(
  {
    /** Id of an element or a fragment of the structure report. */
    key: Name,
    /** Id of a type of the language, or the name of an idiom for its standard type. */
    type: Name,
    /** Name of the instance. */
    name: Name,
    /**
     * Only at a place of the case flow: as what its objects appear, the id of a type over the idiom `object`
     * or `object` for the standard object. An object changes its look at the end of a firing.
     */
    shows: Type.Optional(Name),
    origin: Type.Optional(Origin),
  },
  closed,
);
export type MappingEntry = Static<typeof MappingEntry> & { origin: Origin };

const Reference = Type.Object({ id: Name, hash: Name }, closed);

/**
 * The mapping of a net to a language as a file (FA-84), version 1. The pictures of the process have no
 * geometry here: the tool computes it. Scenery (`decor`) is placed by its author.
 */
export const MappingFile = Type.Object(
  {
    format: Type.Literal('mapping'),
    version: Type.Literal(1),
    net: Reference,
    language: Reference,
    entries: Type.Array(MappingEntry),
    decor: Type.Optional(Type.Array(Decor, { maxItems: DECOR_LIMIT })),
  },
  closed,
);

/** A language after the check: its valid types, with the shapes of their picture or symbol and their faces checked. */
export interface Language {
  id: string;
  hash: string;
  types: (Omit<DomainType, 'faces'> & { origin: Origin; shapes?: PictureNode; faces?: CheckedFaces })[];
}

/** The standard language (FA-80): one standard type per idiom with a picture, available to every language. */
export const standardLanguage: Language = { id: 'standard', hash: sha256('standard'), types: [] };

const PICTURED = new Set<string>(IDIOMS.filter((idiom) => idiom.picture).map((idiom) => idiom.id));
/** The idioms whose picture stands on a footprint: there a type may bring faces. */
const FOOTED = new Set<string>(['station', 'join', 'split', 'exit']);
/** The idioms of the places of the case flow: their pictures hold objects. */
const HOLDING = new Set<string>(['entry', 'exit', 'waiting-area', 'branch', 'merge']);
const finding = (
  rule: string,
  severity: Finding['severity'],
  elements: string[],
  de: string,
  en: string,
): Finding => ({
  rule,
  severity,
  elements,
  message: { de, en },
});

/**
 * Reads a language file (FA-85). A file of the wrong form is rejected; a faulty type is dropped with a
 * finding, and the standard type of the idiom takes its place wherever it was used.
 */
export function readLanguage(
  file: unknown,
  origin: Origin = 'user',
): { language: Language; findings: Finding[] } {
  const types = (file as { types?: unknown } | null)?.types;
  assertValid(LanguageFile, { ...(file as object), types: [] }, 'language');
  if (!Array.isArray(types)) throw new Error('language: /types must be an array');

  const findings: Finding[] = [];
  const valid: Language['types'] = [];
  for (const [index, type] of types.entries()) {
    const id = String((type as { id?: unknown } | null)?.id ?? `#${index + 1}`);
    const drop = (de: string, en: string) =>
      findings.push(
        finding(
          'language/type',
          'error',
          [],
          `Der Typ '${id}' wurde verworfen: ${de}`,
          `The type '${id}' was dropped: ${en}`,
        ),
      );
    // The parts of faces are checked one by one further down: a faulty part is dropped, the type is not.
    const parts = (type as { faces?: { parts?: unknown } } | null)?.faces?.parts;
    const bare = Array.isArray(parts) ? { ...type, faces: { ...type.faces, parts: [] } } : type;
    const fault = violation(DomainType, bare);
    if (fault || !Value.Check(DomainType, bare)) drop(`${fault}.`, `${fault}.`);
    else if (!PICTURED.has(type.idiom))
      drop(
        `'${type.idiom}' ist kein Idiom mit eigenem Bild.`,
        `'${type.idiom}' is no idiom with a picture of its own.`,
      );
    else if (PICTURED.has(type.id) || IDIOMS.some((idiom) => idiom.id === type.id))
      drop(
        'Die Kennung ist der Name eines Idioms und damit einem Standardtyp vorbehalten.',
        'its id is the name of an idiom and so reserved for a standard type.',
      );
    else if (valid.some((other) => other.id === type.id))
      drop('Die Kennung ist schon vergeben.', 'its id is used already.');
    else if (
      [type.picture, type.symbol, type.emoji, type.faces].filter((given) => given !== undefined).length > 1
    )
      drop(
        'Ein Typ hat höchstens eines von eigenem Bild, Symbol, Emoji und Flächen.',
        'a type has at most one of a picture of its own, a symbol, an emoji and faces.',
      );
    else if (type.faces !== undefined && !FOOTED.has(type.idiom))
      drop(
        `Ein Bild aus Flächen steht auf einer Standfläche; das Idiom '${type.idiom}' hat keine.`,
        `a picture of faces stands on a footprint; the idiom '${type.idiom}' has none.`,
      );
    else if (type.symbol !== undefined && !Object.hasOwn(SYMBOLS, type.symbol))
      drop(
        `Das Symbol '${type.symbol}' gibt es nicht (${Object.keys(SYMBOLS).join(', ')}).`,
        `there is no symbol '${type.symbol}' (${Object.keys(SYMBOLS).join(', ')}).`,
      );
    else if (type.emoji !== undefined && !isEmoji(type.emoji))
      drop(`'${type.emoji}' ist nicht genau ein Emoji.`, `'${type.emoji}' is not exactly one emoji.`);
    else {
      try {
        const shapes =
          type.symbol !== undefined
            ? SYMBOLS[type.symbol]
            : type.picture === undefined
              ? undefined
              : checkPicture(type.picture);
        const checked = type.faces && checkFaces(id, { ...type.faces, parts: parts as unknown[] });
        findings.push(...(checked?.findings ?? []));
        valid.push({ ...type, origin: type.origin ?? origin, shapes, faces: checked?.faces });
      } catch (error) {
        drop(`${(error as Error).message}.`, `${(error as Error).message}.`);
      }
    }
  }
  const { id } = file as { id: string };
  return {
    language: { id, hash: sha256(canonicalJson(file)), types: valid },
    findings: [...findings, ...shared(valid)],
  };
}

/**
 * A reader tells types apart by picture and name: a symbol stands for one concept and a concept has one
 * symbol (Frank 2013, guidelines 6 and 7). Two types that share one of the two stay, with a warning.
 */
function shared(types: Language['types']): Finding[] {
  const marks = [
    // The checked shapes, not the text of the file: the same drawing written differently is the same.
    [
      'language/picture',
      (type: Language['types'][number]) =>
        type.emoji ??
        (type.shapes && canonicalJson(type.shapes)) ??
        (type.faces && canonicalJson(type.faces.parts)),
      'dasselbe Bild. Ein Bild steht für einen Typ.',
      'the same picture. A picture stands for one type.',
    ],
    [
      'language/name',
      // Not by locale: the same file gives the same findings everywhere (R-4).
      (type: Language['types'][number]) => type.singular.toLowerCase(),
      'denselben Namen. Ein Name steht für einen Typ.',
      'the same name. A name stands for one type.',
    ],
  ] as const;
  const findings: Finding[] = [];
  for (const [rule, markOf, de, en] of marks) {
    const first = new Map<string, string>();
    for (const type of types) {
      const mark = markOf(type);
      const other = mark === undefined ? undefined : first.get(mark);
      if (other !== undefined)
        findings.push(
          finding(
            rule,
            'warning',
            [],
            `Die Typen '${other}' und '${type.id}' haben ${de}`,
            `The types '${other}' and '${type.id}' have ${en}`,
          ),
        );
      else if (mark !== undefined) first.set(mark, type.id);
    }
  }
  return findings;
}

/** As what objects appear where no entry says otherwise: the one type over the idiom `object`, if there is exactly one. */
export const objectType = (language: Language) => {
  const types = language.types.filter((type) => type.idiom === 'object');
  return types.length === 1 ? types[0] : undefined;
};

/** What carries an entry of a mapping: the elements and fragments with a picture, with their idiom and label. */
export function carriers(report: StructureReport): { key: string; idiom: Idiom; label?: string }[] {
  return [
    ...report.elements
      .filter((e) => PICTURED.has(e.idiom))
      .map((e) => ({ key: e.id, idiom: e.idiom, label: e.label })),
    ...fragmentsOf(report.fragments).flatMap((f) =>
      f.idiom ? [{ key: f.id, idiom: f.idiom as Idiom }] : [],
    ),
  ];
}

/** The generic mapping (FA-81): the standard type of the idiom; the name is the label, otherwise the id. */
export const genericMapping = (report: StructureReport): MappingEntry[] =>
  carriers(report).map(({ key, idiom, label }) => ({
    key,
    type: idiom,
    name: label ?? key,
    origin: 'default',
  }));

/** Checks the form of a mapping file without its entries; they are checked one by one against a net. */
export function checkMappingFile(file: unknown): Static<typeof MappingFile> {
  // Entries and scenery are checked one by one later: a faulty one is dropped, the file is not.
  assertValid(MappingFile, { ...(file as object), entries: [], decor: [] }, 'mapping');
  if (!Array.isArray((file as { entries?: unknown } | null)?.entries))
    throw new Error('mapping: /entries must be an array');
  const decor = (file as { decor?: unknown }).decor;
  if (decor !== undefined && !Array.isArray(decor)) throw new Error('mapping: /decor must be an array');
  return file as Static<typeof MappingFile>;
}

/**
 * The mapping that applies (FA-85): one entry per carrier. A faulty entry of the file is dropped and
 * replaced by the generic one, with a finding; a version of net or language that does not fit is a warning.
 */
export function resolveMapping(
  report: StructureReport,
  language: Language,
  file?: unknown,
  origin: Origin = 'user',
): { entries: Record<string, MappingEntry>; findings: Finding[] } {
  const entries = Object.fromEntries(genericMapping(report).map((entry) => [entry.key, entry]));
  if (file === undefined) return { entries, findings: [] };
  const head = checkMappingFile(file);
  const given = (file as { entries: unknown[] }).entries;

  const findings: Finding[] = [];
  if (head.net.hash !== report.net.hash)
    findings.push(
      finding(
        'mapping/net-version',
        'warning',
        [],
        'Die Abbildung gehört zu einer anderen Fassung des Netzes.',
        'The mapping belongs to another version of the net.',
      ),
    );
  if (head.language.hash !== language.hash)
    findings.push(
      finding(
        'mapping/language-version',
        'warning',
        [],
        'Die Abbildung gehört zu einer anderen Fassung der Sprache.',
        'The mapping belongs to another version of the language.',
      ),
    );

  const idioms = new Map(carriers(report).map((carrier) => [carrier.key, carrier.idiom]));
  const seen = new Set<string>();
  for (const [index, entry] of given.entries()) {
    const key = String((entry as { key?: unknown } | null)?.key ?? `#${index + 1}`);
    const drop = (de: string, en: string) =>
      findings.push(
        finding(
          'mapping/entry',
          'error',
          idioms.has(key) ? [key] : [],
          `Der Eintrag '${key}' wurde verworfen und generisch ersetzt: ${de}`,
          `The entry '${key}' was dropped and replaced by the generic one: ${en}`,
        ),
      );
    const fault = violation(MappingEntry, entry);
    if (fault || !Value.Check(MappingEntry, entry)) drop(`${fault}.`, `${fault}.`);
    else if (!idioms.has(entry.key))
      drop(
        'Der Schlüssel ist kein Element und kein Fragment mit Bild im Strukturbericht.',
        'its key is no element and no fragment with a picture in the structure report.',
      );
    else if (seen.has(entry.key)) drop('Der Schlüssel kommt mehrfach vor.', 'its key occurs more than once.');
    else {
      const idiom = PICTURED.has(entry.type)
        ? entry.type
        : language.types.find((type) => type.id === entry.type)?.idiom;
      if (idiom === undefined)
        drop(`Die Sprache kennt den Typ '${entry.type}' nicht.`, `the language has no type '${entry.type}'.`);
      else if (idiom !== idioms.get(entry.key))
        drop(
          `Der Typ '${entry.type}' hat das Idiom '${idiom}', der Träger das Idiom '${idioms.get(entry.key)}'.`,
          `the type '${entry.type}' has the idiom '${idiom}', its carrier the idiom '${idioms.get(entry.key)}'.`,
        );
      else if (entry.shows !== undefined && !HOLDING.has(idiom))
        drop(
          `Nur eine Stelle des Fallflusses legt fest, wie Objekte aussehen ('shows').`,
          `only a place of the case flow says what objects look like ('shows').`,
        );
      else if (
        entry.shows !== undefined &&
        entry.shows !== 'object' &&
        !language.types.some((type) => type.id === entry.shows && type.idiom === 'object')
      )
        drop(
          `'${entry.shows}' ist kein Typ der Sprache über dem Idiom 'object'.`,
          `'${entry.shows}' is no type of the language over the idiom 'object'.`,
        );
      else {
        seen.add(entry.key);
        entries[entry.key] = { ...entry, origin: entry.origin ?? origin };
      }
    }
  }
  // A language holds only what its use case needs (Frank 2013, p. 146). The one object type applies by itself.
  const used = new Set(Object.values(entries).flatMap((entry) => [entry.type, entry.shows]));
  used.add(objectType(language)?.id);
  for (const type of language.types)
    if (!used.has(type.id))
      findings.push(
        finding(
          'mapping/unused-type',
          'note',
          [],
          `Der Typ '${type.id}' der Sprache kommt in der Abbildung nicht vor.`,
          `The type '${type.id}' of the language does not occur in the mapping.`,
        ),
      );
  return { entries, findings };
}
