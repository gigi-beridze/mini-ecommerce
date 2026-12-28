import type { z } from 'zod';
import { ValidationError } from './errors.js';

// Parse untrusted input (params, body, query) with a Zod schema.
// Returns typed data, or throws a 400 listing every invalid field.
export function parse<T extends z.ZodType>(schema: T, data: unknown): z.output<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new ValidationError(
      result.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
    );
  }
  return result.data;
}
