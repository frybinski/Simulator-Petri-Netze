import { Provenance, violation } from '@petri/model';
import Type, { type Static } from 'typebox';
import type { LlmBlock, LlmOptions, LlmReason, LlmRequest } from './index.ts';

/** The template of the column (RC-7). It changes only with a new version and an H-point: it decides the results. */
export const TEMPLATE = { id: 'sidebar', version: 2 } as const;

/** A choice of texts as the LLM is told it: with `type`, which `Type.Enum` leaves out. */
const choice = <T extends string>(...values: T[]) => Type.Unsafe<T>({ type: 'string', enum: values });

/**
 * What the LLM answers. Kept to what strict modes of the providers take (H152, point 3): closed objects,
 * every property required, no `oneOf`, no limits on numbers or lengths. What the schema cannot say, the check says.
 */
export const Answer = Type.Object(
  {
    kind: choice('proposal', 'question'),
    note: Type.String(),
    question: Type.String(),
    values: Type.Array(
      Type.Object(
        {
          assumption: Type.String(),
          value: Type.Number(),
          quote: Type.String(),
          from: choice('sentence', 'net', 'interview'),
          estimated: Type.Boolean(),
        },
        { additionalProperties: false },
      ),
    ),
  },
  { additionalProperties: false },
);
export type Answer = Static<typeof Answer>;
export type AnswerValue = Answer['values'][number];

/** One turn of the conversation before the latest sentence: what the person said, or what the copilot answered. */
export interface Turn {
  by: 'person' | 'copilot';
  text: string;
}

/** What a request is built from: plain data, so that this package knows nothing of the application. */
export interface SidebarInput {
  sentence: string;
  language: 'de' | 'en';
  assumptions: { id: string; name: string; value?: number }[];
  net: { id: string; labels: string[] };
  interview?: string;
  /** The conversation before the sentence, oldest first (version 2; EC-6 sent only the last question, H167). */
  conversation?: Turn[];
  model: string;
}

const SYSTEM = `You help a person change the assumptions of a process simulation. You see the conversation so far, the person's latest sentence, the assumptions with their current values, the net and maybe an interview. Answer only with JSON that follows the given schema.
1. Propose every change the person asked for in the conversation that the assumptions can express, named by their id. If the person says how many to add or remove ("2 more printers", "one fewer"), compute the new value from the current one.
2. Every value needs \`quote\`: the exact words it comes from, copied character for character, from one of the person's sentences ("from": "sentence"), the net or the interview. Never invent a value.
3. What the assumptions cannot express (a new step, a new kind of resource, a person instead of a machine or the other way round, names or pictures) you do not ask about: leave it out and say in \`note\` that it cannot be changed here yet. Answer with kind "proposal" then, even if no value is left.
4. Ask a question (kind "question") only if a change the assumptions can express lacks a number that the conversation does not give. Ask one short question, and never one the conversation has answered already. If the person agrees or says to go ahead, propose.
5. Write \`note\` and any question in {language}: one or two sentences on what changes and what cannot be changed.
6. Set \`estimated\` to true when the words say the value is not exact (about, roughly, usually).`;

const LANGUAGE = { de: 'German', en: 'English' };

/** The request of the template `sidebar` in the version of `TEMPLATE`. */
export function sidebarRequest(input: SidebarInput): LlmRequest {
  const conversation = input.conversation ?? [];
  const user = [
    ...(conversation.length === 0
      ? []
      : [
          'Conversation so far (oldest first):',
          ...conversation.map((turn) => `- ${turn.by === 'person' ? 'Person' : 'Copilot'}: ${turn.text}`),
        ]),
    `Latest sentence of the person: ${input.sentence}`,
    'Assumptions:',
    ...input.assumptions.map(
      (a) => `- ${a.id} | ${a.name} | current: ${a.value === undefined ? 'from the data' : a.value}`,
    ),
    `Net: ${input.net.id}`,
    `Labels: ${input.net.labels.join(', ')}`,
    ...(input.interview ? ['Interview:', input.interview] : []),
  ].join('\n');
  return {
    system: SYSTEM.replaceAll('{language}', LANGUAGE[input.language]),
    user,
    schema: JSON.parse(JSON.stringify(Answer)),
    model: input.model,
  };
}

/** The answer in the text: plain JSON, JSON in a fence, or the first `{…}` block (modes without a schema may wrap it). */
export function parseAnswer(text: string): { ok: true; answer: Answer } | { ok: false; detail: string } {
  const trimmed = text.trim();
  const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(trimmed)?.[1];
  const braces = trimmed.slice(trimmed.indexOf('{'), trimmed.lastIndexOf('}') + 1);
  for (const candidate of [trimmed, fenced, braces]) {
    if (candidate === undefined) continue;
    let value: unknown;
    try {
      value = JSON.parse(candidate);
    } catch {
      continue;
    }
    const problem = violation(Answer, value);
    if (problem !== undefined) return { ok: false, detail: problem };
    const answer = value as Answer;
    if (answer.kind === 'question' && answer.question.trim() === '')
      return { ok: false, detail: '/question is empty for kind "question"' };
    return { ok: true, answer };
  }
  return { ok: false, detail: 'the answer holds no JSON' };
}

export interface Discarded {
  value: AnswerValue;
  reason: 'quote' | 'value';
}

const squash = (text: string) => text.replace(/\s+/g, ' ').trim();

/**
 * Checks the values of a proposal (FC-11, FC-12, EC-5). An id outside the list rejects the whole answer.
 * A quote must stand in the source it names, whitespace collapsed; a value must be an integer of 0 or more.
 */
export function checkValues(
  answer: Answer,
  input: Pick<SidebarInput, 'sentence' | 'assumptions' | 'net' | 'interview' | 'conversation'>,
): { unknown: string } | { kept: AnswerValue[]; discarded: Discarded[] } {
  const ids = new Set(input.assumptions.map((a) => a.id));
  const unknown = answer.values.find((v) => !ids.has(v.assumption));
  if (unknown) return { unknown: unknown.assumption };
  const source = {
    // A value may come from any sentence of the person in the conversation, not from the copilot's words.
    sentence: squash(
      [
        ...(input.conversation ?? []).filter((turn) => turn.by === 'person').map((turn) => turn.text),
        input.sentence,
      ].join(' ¶ '),
    ),
    net: squash([input.net.id, ...input.net.labels].join(' ')),
    interview: squash(input.interview ?? ''),
  };
  const kept: AnswerValue[] = [];
  const discarded: Discarded[] = [];
  for (const value of answer.values) {
    const quote = squash(value.quote);
    if (quote === '' || !source[value.from].includes(quote)) discarded.push({ value, reason: 'quote' });
    else if (!Number.isInteger(value.value) || value.value < 0) discarded.push({ value, reason: 'value' });
    else kept.push(value);
  }
  return { kept, discarded };
}

/** What asking the column comes to: a failure, a question, or a proposal with what was kept and what was not. */
export type Reply =
  | { ok: false; reason: LlmReason; detail?: string }
  | { ok: true; kind: 'question'; question: string; llm: Omit<Provenance, 'at'> }
  | {
      ok: true;
      kind: 'proposal';
      note: string;
      kept: AnswerValue[];
      discarded: Discarded[];
      llm: Omit<Provenance, 'at'>;
    };

/**
 * One call and its check: request, call, parse, check. Nothing is proposed from an answer that fails a step.
 * `route` is only noted in the provenance.
 */
export async function ask(
  input: SidebarInput,
  block: LlmBlock,
  options: LlmOptions,
  route: string,
): Promise<Reply> {
  const request = sidebarRequest(input);
  const got = await block.call(request, options);
  if (!got.ok) return got;
  const llm = {
    route,
    model: got.model,
    params: got.params,
    template: { ...TEMPLATE },
    request: { system: request.system, user: request.user },
    answer: got.text,
  };
  const parsed = parseAnswer(got.text);
  if (!parsed.ok) return { ok: false, reason: 'badResponse', detail: parsed.detail };
  const { answer } = parsed;
  if (answer.kind === 'question') return { ok: true, kind: 'question', question: answer.question, llm };
  const checked = checkValues(answer, input);
  if ('unknown' in checked) return { ok: false, reason: 'unknownAssumption', detail: `'${checked.unknown}'` };
  return { ok: true, kind: 'proposal', note: answer.note, ...checked, llm };
}

/** The file of a saved proposal (FC-15). It carries the provenance with the answer as it came. */
export const ProposalFile = Type.Object(
  {
    format: Type.Literal('copilot-proposal'),
    version: Type.Literal(1),
    net: Type.Object({ id: Type.String(), hash: Type.String() }, { additionalProperties: false }),
    sentence: Type.String(),
    /** The conversation before the sentence (template version 2). */
    conversation: Type.Optional(
      Type.Array(
        Type.Object(
          { by: Type.Union([Type.Literal('person'), Type.Literal('copilot')]), text: Type.String() },
          { additionalProperties: false },
        ),
      ),
    ),
    /** The question before the sentence, in files of template version 1. */
    previous: Type.Optional(Type.String()),
    llm: Provenance,
  },
  { additionalProperties: false },
);
export type ProposalFile = Static<typeof ProposalFile>;
