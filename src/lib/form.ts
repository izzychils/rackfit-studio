import type { ZodType } from 'zod';
import { ApiFailure, messageOf } from './api';

/** What is wrong with a form: one message per box, and `form` for what belongs to none of them. */
export type Mistakes = Partial<Record<string, string>>;

/** The rules, checked here first so that a typing mistake needs no trip. */
export function mistakesIn(schema: ZodType, input: unknown): Mistakes {
  const found: Mistakes = {};
  for (const issue of schema.safeParse(input).error?.issues ?? []) found[String(issue.path.at(-1) ?? 'form')] ??= issue.message;
  return found;
}

/** The same, for what the server did not like. A box inside an address is known by its own name. */
export function mistakesFrom(error: unknown): Mistakes {
  if (!(error instanceof ApiFailure) || error.fields.length === 0) return { form: messageOf(error) };
  return Object.fromEntries(
    error.fields.map((f) => [f.field.split('.').at(-1) || 'form', f.message.replace(/^Value error, /, '')]),
  );
}

export const isClean = (mistakes: Mistakes): boolean => Object.values(mistakes).every((m) => !m);
