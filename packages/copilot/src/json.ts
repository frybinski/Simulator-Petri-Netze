import { violation } from '@petri/model';
import Type, { type TSchema } from 'typebox';

/** A choice of texts as the LLM is told it: with `type`, which `Type.Enum` leaves out. */
export const choice = <T extends string>(...values: T[]) => Type.Unsafe<T>({ type: 'string', enum: values });

/** The answer in the text: plain JSON, JSON in a fence, or the first `{…}` block (modes without a schema may wrap it). */
export function parseJson(
  text: string,
  schema: TSchema,
): { ok: true; value: unknown } | { ok: false; detail: string } {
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
    const problem = violation(schema, value);
    if (problem !== undefined) return { ok: false, detail: problem };
    return { ok: true, value };
  }
  return { ok: false, detail: 'the answer holds no JSON' };
}

/** The text with runs of white space made one space: a quote is looked up in it. */
export const squash = (text: string) => text.replace(/\s+/g, ' ').trim();
