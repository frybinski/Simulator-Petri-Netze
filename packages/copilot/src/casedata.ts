import { isVariableName, loadsFromOutside } from '@petri/json-data';
import type { Provenance } from '@petri/model';
import Type, { type Static } from 'typebox';
import type { LlmBlock, LlmOptions, LlmReason, LlmRequest } from './index.ts';
import { choice, parseJson, squash } from './json.ts';

/** The template of the data of the cases (MVP step 3). It changes only with a new version and an H-point: it decides the results. */
export const TEMPLATE_DATA = { id: 'case-data', version: 2 } as const;

const origin = { quote: Type.String(), from: choice('interview', 'net'), estimated: Type.Boolean() };
const closed = { additionalProperties: false };

/**
 * What the LLM answers. Kept to what strict modes of the providers take (H152, point 3): closed objects, every
 * property required, no `oneOf`; the values are texts, and the check reads them as the type of their field.
 */
export const CaseDataAnswer = Type.Object(
  {
    note: Type.String(),
    fields: Type.Array(
      Type.Object(
        {
          name: Type.String(),
          type: choice('integer', 'number', 'string', 'boolean'),
          values: Type.Array(Type.String()),
          ...origin,
        },
        closed,
      ),
    ),
    guards: Type.Array(
      Type.Object({ transition: Type.String(), expression: Type.String(), ...origin }, closed),
    ),
    updates: Type.Array(
      Type.Object(
        { transition: Type.String(), field: Type.String(), expression: Type.String(), ...origin },
        closed,
      ),
    ),
    delays: Type.Array(
      Type.Object({ transition: Type.String(), expression: Type.String(), ...origin }, closed),
    ),
    missing: Type.Array(Type.String()),
  },
  closed,
);
export type CaseDataAnswer = Static<typeof CaseDataAnswer>;

/** What a request is built from: plain data, so that this package knows nothing of the application. */
export interface CaseDataInput {
  language: 'de' | 'en';
  unit?: string;
  /** `resources`: the resources the step uses, by the name under which an expression of that step reads them. */
  steps: {
    id: string;
    name: string;
    reads: string[];
    writes: string[];
    duration?: string;
    resources: string[];
  }[];
  branches: { place: string; name: string; steps: string[] }[];
  cases: { start: number; arriving: number };
  scenarios: { name: string; changes: string[] }[];
  /** The words of the interview, one entry per text or note. */
  interview: { question: string; element?: string; text: string }[];
  net: { id: string; labels: string[] };
  model: string;
}

const SYSTEM = `You help turn a process model into a simulation with data. You see the steps and branches of a net and the answers of an interview about the process. Propose the data every case carries and the rules that use it. Answer only with JSON that follows the given schema.
1. \`fields\`: the data of one case that the rules below need, or that the interview names for a case. Each has a \`name\` (letters, digits and _ only, starting with a letter), a \`type\` (integer, number, string or boolean) and \`values\`: one or more example values as text ("3", "true", "blue"). The cases get the values in turn, so how often a value occurs should match what the interview says about shares ("every fifth": four values of one kind, one of the other). Every case has the field \`case_id\` already, its running number; do not propose it.
2. \`guards\`: for a branch (a place with several steps after it), a condition per step that says which cases take it. Write the case as \`case\` and a field as \`case.<name>\`, with == != < <= > >= && || ! and numbers, true, false or "text". The conditions of the steps after one place must not overlap, and every case must fulfil one of them, or it gets stuck.
3. \`updates\`: if a step changes a field of the case (it counts a repetition, it sets a result), name the step, the field and the expression for the new value, for example \`case.attempts + 1\`.
4. \`delays\`: if the duration of a step depends on the case, an expression for it in the unit of time given, for example \`case.minutes\` or \`if case.large then 4 else 2\`. Leave out steps whose duration does not depend on the case.
5. An expression of a step may read the name of a resource that this step uses (column \`resources\`) as \`<resource>.name\`, for example in an update that notes who did the work.
6. Work that is repeated must end: use a field that an update counts and a guard that compares it.
7. Every entry needs \`quote\`: the exact words of the interview or the net it rests on, copied character for character, and \`from\`. Set \`estimated\` to true if the words give no exact value and you chose one. Use only step ids from the list.
8. \`missing\`: what the interview or its scenarios ask for that fields, guards, updates and delays cannot express (a new step, a new resource). One short sentence each, in {language}. Empty if nothing is missing.
9. \`note\`: one or two sentences in {language} on what you propose.`;

const LANGUAGE = { de: 'German', en: 'English' };

/** The request of the template `case-data` in the version of `TEMPLATE_DATA`. */
export function caseDataRequest(input: CaseDataInput): LlmRequest {
  const user = [
    `Unit of time: ${input.unit ?? 'not given'}`,
    'Steps (id | name | reads | writes | duration | resources):',
    ...input.steps.map(
      (s) =>
        `${s.id} | ${s.name} | ${s.reads.join(', ')} | ${s.writes.join(', ')} | ${s.duration ?? '-'} | ${s.resources.join(', ') || '-'}`,
    ),
    'Branches (place (name): steps after it):',
    ...(input.branches.length === 0
      ? ['none']
      : input.branches.map((b) => `${b.place} (${b.name}): ${b.steps.join(', ')}`)),
    `Cases at the start: ${input.cases.start}. Cases arriving later: ${input.cases.arriving}.`,
    'Scenarios to compare:',
    ...(input.scenarios.length === 0
      ? ['none']
      : input.scenarios.map((s) => `- ${s.name}: ${s.changes.join(', ')}`)),
    `Net: ${input.net.id}`,
    'Interview:',
    ...(input.interview.length === 0
      ? ['none']
      : input.interview.map((a) => `- ${a.question}${a.element ? ` ${a.element}` : ''}: ${a.text}`)),
  ].join('\n');
  return {
    system: SYSTEM.replaceAll('{language}', LANGUAGE[input.language]),
    user,
    schema: JSON.parse(JSON.stringify(CaseDataAnswer)),
    model: input.model,
  };
}

/** The running number of a case: the tool gives it, so an answer may read it and not propose it. */
const CASE_ID = 'case_id';

type Origin = { quote: string; from: 'interview' | 'net'; estimated: boolean };
/** A field as it is kept: its values read as the type. */
export type KeptField = Omit<CaseDataAnswer['fields'][number], 'values'> & {
  values: (number | string | boolean)[];
};
export type KeptGuard = CaseDataAnswer['guards'][number];
export type KeptUpdate = CaseDataAnswer['updates'][number];
export type KeptDelay = CaseDataAnswer['delays'][number];

/** What was kept of an answer, as plain data from which the application builds the case data (`quote` becomes `source`). */
export interface KeptData {
  fields: KeptField[];
  guards: KeptGuard[];
  updates: KeptUpdate[];
  delays: KeptDelay[];
}

/** An entry that was not kept, with where it stood and why: the quote is not in its source, a value does not read as its type, the name is no name or is there twice, the expression loads something, or it uses a field that is not kept. */
export interface DiscardedEntry {
  part: keyof KeptData;
  entry: CaseDataAnswer['fields'][number] | KeptGuard | KeptUpdate | KeptDelay;
  reason: 'quote' | 'value' | 'name' | 'expression' | 'field';
}

/** A text as the value of its type, or undefined if it does not read as one. */
function readValue(type: KeptField['type'], text: string): number | string | boolean | undefined {
  const t = text.trim();
  if (type === 'string') return text;
  if (type === 'boolean') return t === 'true' ? true : t === 'false' ? false : undefined;
  const number = /^-?\d+(?:\.\d+)?$/.test(t) ? Number(t) : undefined;
  return type === 'integer' && !Number.isInteger(number) ? undefined : number;
}

/**
 * Checks the entries of an answer (FC-11, FC-12). A step id outside the list rejects the whole answer. Each
 * other entry is kept or discarded with a reason; what rests on a discarded field (a rule that reads or sets
 * it) goes with it. A quote must stand in the source it names, white space collapsed.
 */
export function checkCaseData(
  answer: CaseDataAnswer,
  input: Pick<CaseDataInput, 'steps' | 'interview' | 'net'>,
): { unknown: string } | { kept: KeptData; discarded: DiscardedEntry[] } {
  const ids = new Set(input.steps.map((s) => s.id));
  const unknown = [...answer.guards, ...answer.updates, ...answer.delays].find((e) => !ids.has(e.transition));
  if (unknown) return { unknown: unknown.transition };
  const source = {
    // An entry may rest on one answer of the interview, not on words from two of them.
    interview: squash(input.interview.map((a) => a.text).join(' ¶ ')),
    net: squash([input.net.id, ...input.net.labels].join(' ')),
  };
  const quoted = ({ quote, from }: Origin) => squash(quote) !== '' && source[from].includes(squash(quote));
  const discarded: DiscardedEntry[] = [];
  const kept: KeptData = { fields: [], guards: [], updates: [], delays: [] };

  const names = new Set<string>();
  for (const field of answer.fields) {
    const values = field.values.map((text) => readValue(field.type, text));
    const reason = !quoted(field)
      ? 'quote'
      : !isVariableName(field.name) || names.has(field.name) || field.name === CASE_ID
        ? 'name'
        : values.length === 0 || values.includes(undefined)
          ? 'value'
          : undefined;
    if (reason) discarded.push({ part: 'fields', entry: field, reason });
    else {
      names.add(field.name);
      kept.fields.push({ ...field, values: values as KeptField['values'] });
    }
  }

  // The fields an expression reads as `case.<name>` must be kept ones.
  const reads = (expression: string) =>
    [...expression.matchAll(/\bcase\.([A-Za-z_][A-Za-z0-9_]*)/g)].map((m) => m[1]);
  // A resource is read under its id, and only by a step that uses it.
  const resources = new Map(input.steps.map((s) => [s.id, new Set(s.resources)]));
  const foreign = (expression: string, step: string) =>
    input.steps
      .flatMap((s) => s.resources)
      .some((r) => !resources.get(step)?.has(r) && new RegExp(`\\b${r}\\b`).test(expression));
  const seen = new Set<string>();
  for (const part of ['guards', 'updates', 'delays'] as const) {
    for (const entry of answer[part] as (KeptGuard & Partial<KeptUpdate>)[]) {
      const key = `${part}/${entry.transition}/${entry.field ?? ''}`;
      const reason = !quoted(entry)
        ? 'quote'
        : seen.has(key)
          ? 'name'
          : loadsFromOutside(entry.expression)
            ? 'expression'
            : (entry.field !== undefined && !names.has(entry.field)) ||
                !reads(entry.expression).every((n) => names.has(n) || n === CASE_ID) ||
                foreign(entry.expression, entry.transition)
              ? 'field'
              : undefined;
      if (reason) discarded.push({ part, entry, reason });
      else {
        seen.add(key);
        (kept[part] as (typeof entry)[]).push(entry);
      }
    }
  }
  return { kept, discarded };
}

/** What asking for the data of the cases comes to: a failure, or the note and what was kept and what was not. */
export type CaseDataReply =
  | { ok: false; reason: LlmReason; detail?: string }
  | {
      ok: true;
      note: string;
      /** What the interview or its scenarios ask for that the data cannot express. */
      missing: string[];
      kept: KeptData;
      discarded: DiscardedEntry[];
      llm: Omit<Provenance, 'at'>;
    };

/**
 * One call and its check: request, call, parse, check. Nothing is proposed from an answer that fails a step.
 * `route` is only noted in the provenance. There is no question and no conversation for this template.
 */
export async function askCaseData(
  input: CaseDataInput,
  block: LlmBlock,
  options: LlmOptions,
  route: string,
): Promise<CaseDataReply> {
  const request = caseDataRequest(input);
  const got = await block.call(request, options);
  if (!got.ok) return got;
  const llm = {
    route,
    model: got.model,
    params: got.params,
    template: { ...TEMPLATE_DATA },
    request: { system: request.system, user: request.user },
    answer: got.text,
  };
  const parsed = parseJson(got.text, CaseDataAnswer);
  if (!parsed.ok) return { ok: false, reason: 'badResponse', detail: parsed.detail };
  const answer = parsed.value as CaseDataAnswer;
  const checked = checkCaseData(answer, input);
  if ('unknown' in checked) return { ok: false, reason: 'unknownAssumption', detail: `'${checked.unknown}'` };
  return { ok: true, note: answer.note, missing: answer.missing, ...checked, llm };
}
