import { z } from 'zod';
import { AppError } from './errors.js';

export function parse<T extends z.ZodType>(schema: T, data: unknown): z.infer<T> {
  const result = schema.safeParse(data);

  if (!result.success) {
    const { fieldErrors } = z.flattenError(result.error) as {
      fieldErrors: Record<string, string[]>;
    };
    throw new AppError(400, 'VALIDATION_ERROR', 'Some fields are invalid', fieldErrors);
  }

  return result.data;
}
